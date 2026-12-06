// Conflict and contradiction detection.
// Deterministic comparison for structured values; severity is a function of the
// size and nature of the mismatch, never of a model's opinion.

import { daysBetween, normalizeValue, parseAmount } from "./normalize";

const IDENTITY = new Set(["claimant_name", "patient_name", "policy_number", "identity_number", "date_of_birth"]);

function groupKey(c) {
  return `${c.subject}::${c.attribute}`;
}

function distinctValues(claims) {
  const seen = new Map();
  for (const c of claims) {
    const key = String(c.normalized_value ?? c.value ?? "").toLowerCase().trim();
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key).push(c);
  }
  return seen;
}

function severityForNumeric(rel) {
  if (rel === null) return "MEDIUM";
  if (rel <= 0.1) return "LOW";
  if (rel <= 0.5) return "MEDIUM";
  if (rel <= 1.0) return "HIGH";
  return "CRITICAL";
}

function severityForDate(days) {
  if (days === null) return "MEDIUM";
  if (days <= 7) return "LOW";
  if (days <= 90) return "MEDIUM";
  if (days <= 365) return "HIGH";
  return "CRITICAL";
}

/**
 * @returns {Array} conflicts with claim/source references, severity and status
 */
export function detectConflicts({ claims, sources, domain, now }) {
  const conflicts = [];
  const byId = new Map(sources.map((s) => [s.id, s]));
  const groups = new Map();

  for (const claim of claims) {
    const k = groupKey(claim);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(claim);
  }

  let n = 0;
  for (const [key, group] of groups) {
    const [subject, attribute] = key.split("::");
    const values = distinctValues(group);
    if (values.size < 2) continue;

    const dataType = group[0].data_type || "string";
    const isIdentity = IDENTITY.has(attribute);
    let severity = "MEDIUM";
    let category = "value_mismatch";
    let explanation = "";
    const context = { values: [...values.keys()], attribute, subject };

    if (dataType === "currency" || dataType === "number") {
      const nums = [...values.keys()].map((v) => parseAmount(v)).filter((v) => v !== null);
      const spread = nums.length > 1 ? (Math.max(...nums) - Math.min(...nums)) / Math.max(Math.max(...nums), 1) : 0;
      severity = severityForNumeric(spread);
      category = "numeric_discrepancy";
      explanation = `Reported ${attribute.replace(/_/g, " ")} differs by ${(spread * 100).toFixed(1)}% across sources.`;
      context.relative_spread = Number(spread.toFixed(4));
    } else if (dataType === "date") {
      const dates = [...values.keys()].map((v) => normalizeValue(v, "date")).filter(Boolean);
      const span = dates.length > 1 ? Math.max(...dates.map((d) => daysBetween(d, dates[0]))) : 0;
      severity = isIdentity ? "CRITICAL" : severityForDate(span);
      category = isIdentity ? "identity_mismatch" : "date_inconsistency";
      explanation = `Reported ${attribute.replace(/_/g, " ")} spans ${Math.round(span)} day(s) across sources.`;
      context.span_days = Math.round(span);
    } else if (isIdentity) {
      severity = "CRITICAL";
      category = "identity_mismatch";
      explanation = `Identity attribute ${attribute.replace(/_/g, " ")} does not match across sources.`;
    } else {
      severity = "MEDIUM";
      category = "contradictory_statement";
      explanation = `Sources disagree on ${attribute.replace(/_/g, " ")}.`;
    }

    // A legitimate difference can come from two different validity periods.
    const windows = group.map((c) => [c.valid_from, c.valid_to]).filter(([a, b]) => a || b);
    let status = "open";
    if (windows.length >= 2) {
      const overlap = windows.some(([a1, b1], i) =>
        windows.some(([a2, b2], j) => i !== j && (!b1 || !a2 || b1 >= a2) && (!b2 || !a1 || b2 >= a1))
      );
      if (!overlap) {
        status = "resolved_legitimate";
        explanation += " Values fall in non-overlapping validity periods, so they are treated as legitimate differences.";
      }
    }

    conflicts.push({
      conflict_id: `CFL-${String(++n).padStart(3, "0")}`,
      case_id: group[0].case_id,
      category,
      severity,
      explanation,
      detection_method: "deterministic",
      supporting_context: context,
      resolution_status: status,
      claim_ids: group.map((c) => c.claim_id),
      source_ids: [...new Set(group.map((c) => c.source_id))],
      subject,
      attribute,
      evidence_quality: group.map((c) => ({
        claim_id: c.claim_id,
        source_id: c.source_id,
        value: c.value,
        extraction_confidence: c.extraction_confidence,
        source_reliability: byId.get(c.source_id)?.reliability ?? null,
        verification: byId.get(c.source_id)?.verification_status ?? "unverified",
      })),
    });
  }

  // Duplicate / correlated documents are not confirmations.
  const byHash = new Map();
  for (const s of sources) {
    if (!s.content_hash) continue;
    if (!byHash.has(s.content_hash)) byHash.set(s.content_hash, []);
    byHash.get(s.content_hash).push(s);
  }
  for (const [, dupes] of byHash) {
    if (dupes.length < 2) continue;
    conflicts.push({
      conflict_id: `CFL-${String(++n).padStart(3, "0")}`,
      case_id: dupes[0].case_id,
      category: "duplicate_evidence",
      severity: "LOW",
      explanation: `${dupes.length} documents share an identical content hash and are treated as one source, not independent confirmation.`,
      detection_method: "deterministic",
      supporting_context: { content_hash: dupes[0].content_hash, source_ids: dupes.map((d) => d.source_id) },
      resolution_status: "resolved_legitimate",
      claim_ids: [],
      source_ids: dupes.map((d) => d.source_id),
      subject: null,
      attribute: null,
      evidence_quality: [],
      correlated: true,
    });
  }

  // Stale evidence.
  const maxAge = domain.freshness?.max_age_days ?? 365;
  for (const s of sources) {
    const ref = s.document_date || s.created_date;
    if (!ref) continue;
    const age = daysBetween(ref, now);
    if (age !== null && age > maxAge) {
      conflicts.push({
        conflict_id: `CFL-${String(++n).padStart(3, "0")}`,
        case_id: s.case_id,
        category: "stale_evidence",
        severity: "MEDIUM",
        explanation: `Document is ${Math.round(age)} days old, beyond the ${maxAge}-day validity window.`,
        detection_method: "deterministic",
        supporting_context: { age_days: Math.round(age), max_age_days: maxAge },
        resolution_status: "open",
        claim_ids: [],
        source_ids: [s.source_id],
        subject: null,
        attribute: null,
        evidence_quality: [],
      });
    }
  }

  // Metadata anomalies (modification signals, not proof of fraud).
  for (const s of sources) {
    const anomalies = s.metadata?.anomalies;
    if (Array.isArray(anomalies) && anomalies.length) {
      conflicts.push({
        conflict_id: `CFL-${String(++n).padStart(3, "0")}`,
        case_id: s.case_id,
        category: "source_metadata_anomaly",
        severity: "HIGH",
        explanation: `Integrity check flagged ${anomalies.length} metadata anomaly(ies): ${anomalies.join("; ")}.`,
        detection_method: "deterministic",
        supporting_context: { anomalies },
        resolution_status: "open",
        claim_ids: [],
        source_ids: [s.source_id],
        subject: null,
        attribute: null,
        evidence_quality: [],
      });
    }
  }

  return conflicts;
}