// Explainable, deterministic confidence scoring.
// No factor is produced by asking a model for a number.

import { daysBetween } from "./normalize";

const round = (v) => Math.round(v * 1000) / 1000;

export function computeConfidence({ claims, sources, conflicts, missing, policyEvaluations, domain, now, calibration }) {
  const bySource = new Map(sources.map((s) => [s.source_id, s]));
  const w = domain.weights;
  const maxAge = domain.freshness?.max_age_days ?? 365;

  const reliabilityOf = (s) => {
    if (!s) return 0.3;
    const base = s.reliability ?? domain.source_reliability?.[s.category] ?? 0.5;
    if (s.verification_status === "suspicious") return base * 0.35;
    if (s.verification_status === "unverified") return base * 0.85;
    return base;
  };

  // R — source reliability, weighted by how much each source contributes.
  let rNum = 0;
  let rDen = 0;
  for (const c of claims) {
    const s = bySource.get(c.source_id);
    const weight = c.extraction_confidence ?? 0.7;
    rNum += reliabilityOf(s) * weight;
    rDen += weight;
  }
  const R = rDen ? rNum / rDen : 0;

  // E — evidence quality: extraction confidence and traceable location.
  let eNum = 0;
  for (const c of claims) {
    const conf = c.extraction_confidence ?? 0.7;
    const located = c.location && Object.keys(c.location).length > 0 ? 1 : 0.92;
    eNum += conf * located;
  }
  const E = claims.length ? eNum / claims.length : 0;

  // A — independent agreement, de-duplicated by origin root so a copied
  // document cannot masquerade as a second opinion.
  const byAttr = new Map();
  for (const c of claims) {
    if (!byAttr.has(c.attribute)) byAttr.set(c.attribute, new Map());
    const origins = byAttr.get(c.attribute);
    const root = c.origin_root || bySource.get(c.source_id)?.origin_root || c.source_id;
    const val = String(c.normalized_value ?? c.value ?? "").toLowerCase().trim();
    if (!origins.has(root)) origins.set(root, []);
    origins.get(root).push(val);
  }
  let aNum = 0;
  let aDen = 0;
  for (const [, origins] of byAttr) {
    aDen += 1;
    if (origins.size < 2) {
      aNum += 0.5;
      continue;
    }
    const counts = new Map();
    for (const [root, vals] of origins) {
      const v = vals[0];
      counts.set(v, (counts.get(v) || 0) + 1);
      void root;
    }
    const modal = Math.max(...counts.values());
    aNum += modal / origins.size;
  }
  const A = aDen ? aNum / aDen : 0;

  // F — freshness of the underlying documents.
  let fNum = 0;
  let fDen = 0;
  for (const c of claims) {
    const s = bySource.get(c.source_id);
    const ref = s?.document_date || c.created_date;
    if (!ref) continue;
    const age = daysBetween(ref, now) ?? 0;
    fNum += 1 / (1 + age / maxAge);
    fDen += 1;
  }
  const F = fDen ? fNum / fDen : 0;

  // K — completeness against the domain's requirements.
  const K = missing.completeness ?? 0;

  // V — verification strength.
  let vNum = 0;
  for (const c of claims) {
    const s = bySource.get(c.source_id);
    const status = s?.verification_status;
    vNum += status === "verified" ? 1 : status === "partially_verified" ? 0.5 : 0;
  }
  const V = claims.length ? vNum / claims.length : 0;

  const factors = [
    { key: "R", label: "Source reliability", value: round(R), weight: w.R, contribution: round(w.R * R * 100) },
    { key: "E", label: "Evidence quality", value: round(E), weight: w.E, contribution: round(w.E * E * 100) },
    { key: "A", label: "Independent agreement", value: round(A), weight: w.A, contribution: round(w.A * A * 100) },
    { key: "F", label: "Freshness", value: round(F), weight: w.F, contribution: round(w.F * F * 100) },
    { key: "K", label: "Completeness", value: round(K), weight: w.K, contribution: round(w.K * K * 100) },
    { key: "V", label: "Verification strength", value: round(V), weight: w.V, contribution: round(w.V * V * 100) },
  ];

  const raw = factors.reduce((a, f) => a + f.contribution, 0);
  const caps = [];

  if (missing.critical.length) {
    caps.push({
      code: "MISSING_CRITICAL_INFORMATION",
      cap: 58,
      detail: `${missing.critical.length} critical requirement(s) unmet`,
    });
  }
  const openCritical = conflicts.filter((c) => c.severity === "CRITICAL" && c.resolution_status === "open");
  if (openCritical.length) {
    caps.push({ code: "CRITICAL_CONFLICT_CAP", cap: 45, detail: "Unresolved critical contradiction" });
  }
  if (sources.some((s) => s.verification_status === "suspicious")) {
    caps.push({ code: "INTEGRITY_SUSPECTED", cap: 55, detail: "A source is flagged suspicious" });
  }
  const hardFail = (policyEvaluations || []).some((p) => p.enforcement === "hard" && p.result === "FAIL");
  if (hardFail) {
    caps.push({ code: "POLICY_VIOLATION_CAP", cap: 25, detail: "Hard policy constraint failed" });
  }

  const cap = caps.length ? Math.min(...caps.map((c) => c.cap)) : 100;
  const score = round(Math.min(raw, cap));

  const calibrated =
    calibration && calibration.active && typeof calibration.apply === "function"
      ? round(calibration.apply(score / 100) * 100)
      : null;

  return {
    score,
    raw_score: round(raw),
    factors,
    caps,
    calibrated_probability: calibrated === null ? null : round(calibrated / 100),
    calibration_applied: calibrated !== null,
    calibration_version: calibration?.version || null,
  };
}