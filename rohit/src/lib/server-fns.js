// Case-side server functions: intake, provenance registration, extraction and
// the full evidence-to-decision evaluation.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { buildChain, sha256Hex } from "@/lib/engine/canonical";
import { getDomain } from "@/lib/engine/domain";
import { makeCalibrator } from "@/lib/engine/calibration";
import { runPipeline } from "@/lib/engine/pipeline";
import { extractSourceClaims } from "@/lib/server/extract.server";
import { getDatabase } from "@/lib/database.server";

const page = (x) => (Array.isArray(x) ? x : x?.items || []);

export async function loadBundle(db, caseId) {
  const kase = await db.entities.Case.get(caseId);
  const sources = page(await db.entities.Source.filter({ case_id: caseId }, { limit: 200 }));
  const claims = page(await db.entities.Claim.filter({ case_id: caseId }, { limit: 500 }));
  const custom = page(await db.entities.Policy.filter({ domain_id: kase.domain_id }, { limit: 100 }));
  const domain = getDomain(kase.domain_id);
  const policies = custom.length ? custom : domain.policies.map((p) => ({ ...p, version: 1, active: true }));
  return { kase, sources, claims, policies, domain };
}

export async function activeCalibrator(db) {
  const models = page(await db.entities.CalibrationModel.filter({ status: "active" }, { limit: 5 }));
  return models[0] ? makeCalibrator(models[0]) : null;
}

export const createCase = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      title: z.string().min(2).max(200),
      subject_ref: z.string().max(120).optional(),
      case_number: z.string().max(60).optional(),
      domain_id: z.string().max(60).optional(),
      summary: z.string().max(1000).optional(),
      context: z.record(z.string(), z.any()).optional(),
    })
  )
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const count = await db.entities.Case.count({});
    const case_number = data.case_number || `CLM-${2041 + Number(count || 0)}`;
    const record = await db.entities.Case.create({
      case_number,
      domain_id: data.domain_id || "insurance_claim",
      title: data.title,
      subject_ref: data.subject_ref || "",
      summary: data.summary || "",
      context: data.context || {},
      status: "intake",
      decision_count: 0,
    });
    return { id: record.id, case_number: record.case_number };
  });

export const addSource = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      case_id: z.string().min(1),
      category: z.string().max(60),
      filename: z.string().max(200),
      text: z.string().min(1).max(40000),
      mime_type: z.string().max(120).optional(),
      origin: z.string().max(120).optional(),
      verification_status: z.string().max(40).optional(),
      document_date: z.string().max(40).optional(),
      storage_uri: z.string().max(400).optional(),
    })
  )
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const kase = await db.entities.Case.get(data.case_id);
    const domain = getDomain(kase.domain_id);
    const existing = page(await db.entities.Source.filter({ case_id: data.case_id }, { limit: 200 }));
    const content_hash = await sha256Hex(data.text);

    const duplicates = existing.filter((s) => s.content_hash === content_hash);
    const anomalies = [];
    if (data.text.length < 40) anomalies.push("document text unusually short");
    if (/\b(edited|modified|copy of)\b/i.test(data.text.slice(0, 400))) {
      anomalies.push("document self-identifies as an edited copy");
    }

    const record = await db.entities.Source.create({
      case_id: data.case_id,
      source_id: `SRC-${String(existing.length + 1).padStart(3, "0")}`,
      category: data.category,
      filename: data.filename,
      mime_type: data.mime_type || "text/plain",
      content_hash,
      origin: data.origin || "upload",
      origin_root: duplicates[0]?.origin_root || null,
      version: duplicates.length ? duplicates.length + 1 : 1,
      verification_status: data.verification_status || "unverified",
      reliability: domain.source_reliability?.[data.category] ?? 0.5,
      extraction_status: "pending",
      extracted_text: data.text,
      storage_uri: data.storage_uri || "",
      document_date: data.document_date || "",
      metadata: {
        anomalies,
        duplicate_of: duplicates.map((d) => d.source_id),
        characters: data.text.length,
      },
      ingested_at: new Date().toISOString(),
    });

    return { id: record.id, source_id: record.source_id, content_hash, duplicates: duplicates.map((d) => d.source_id) };
  });

export const extractEvidence = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ case_id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const { kase, sources, domain } = await loadBundle(db, data.case_id);
    if (!sources.length) return { claims: 0, sources: 0, failures: [] };

    const subject = kase.subject_ref || "APPLICANT";
    const existing = page(await db.entities.Claim.filter({ case_id: data.case_id }, { limit: 500 }));
    if (existing.length) await db.entities.Claim.deleteMany({ case_id: data.case_id });

    const created = [];
    const failures = [];
    for (let i = 0; i < sources.length; i++) {
      const source = sources[i];
      const result = await extractSourceClaims({ domain, source, index: i, subject });
      if (result.claims.length) created.push(...result.claims);
      if (result.error || result.method === "fallback_parser") {
        failures.push({ source_id: source.source_id, method: result.method, error: result.error });
      }
      await db.entities.Source.update(source.id, {
        extraction_status: result.claims.length ? "extracted" : "failed",
      });
    }

    if (created.length) await db.entities.Claim.bulkCreate(created);
    await db.entities.Case.update(data.case_id, { status: "extracting" });
    return { claims: created.length, sources: sources.length, failures };
  });

export const evaluateCase = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ case_id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const { kase, sources, claims, policies } = await loadBundle(db, data.case_id);
    if (!claims.length) return { error: "No extracted evidence. Run extraction first." };

    const calibration = await activeCalibrator(db);
    const now = new Date().toISOString();
    const result = runPipeline({ kase, sources, claims, policies, now, calibration });

    await db.entities.Conflict.deleteMany({ case_id: data.case_id });
    if (result.conflicts.length) {
      await db.entities.Conflict.bulkCreate(
        result.conflicts.map((c) => ({
          case_id: data.case_id,
          category: c.category,
          severity: c.severity,
          explanation: c.explanation,
          detection_method: c.detection_method,
          supporting_context: {
            ...c.supporting_context,
            conflict_id: c.conflict_id,
            claim_ids: c.claim_ids,
            source_ids: c.source_ids,
            evidence_quality: c.evidence_quality,
          },
          resolution_status: c.resolution_status,
        }))
      );
    }

    const trace = {
      meta: result.meta,
      domain: {
        id: result.domain.domain_id,
        version: result.domain.version,
        thresholds: result.domain.thresholds,
        weights: result.domain.weights,
      },
      stages: result.stages,
      conflicts: result.conflicts,
      missing: result.missing,
      confidence: result.confidence,
      policy_evaluations: result.policyEvaluations,
      decision: result.decision,
      uncertainty: result.uncertainty,
      evidence_view: result.evidence_view,
      graph: result.graph,
      inputs: {
        source_ids: result.sources.map((s) => s.source_id),
        claim_ids: result.claims.map((c) => c.claim_id),
        policy_versions: result.policyEvaluations.map((p) => `${p.policy_key}@${p.policy_version}`),
      },
    };

    const eventDefs = [
      { seq: 1, case_id: data.case_id, event_type: "evidence_registered", payload: { sources: result.sources.length, claims: result.claims.length }, recorded_at: now },
      { seq: 2, case_id: data.case_id, event_type: "conflicts_detected", payload: { count: result.conflicts.length, critical: result.conflicts.filter((c) => c.severity === "CRITICAL").length }, recorded_at: now },
      { seq: 3, case_id: data.case_id, event_type: "confidence_computed", payload: { score: result.confidence.score, factors: result.confidence.factors.map((f) => ({ k: f.key, v: f.value })) }, recorded_at: now },
      { seq: 4, case_id: data.case_id, event_type: "policies_evaluated", payload: { results: result.policyEvaluations.map((p) => ({ k: p.policy_key, v: p.policy_version, r: p.result })) }, recorded_at: now },
      { seq: 5, case_id: data.case_id, event_type: "decision_generated", payload: { decision: result.decision.decision_code, reasons: result.decision.reason_codes }, recorded_at: now },
    ];

    const decision = await db.entities.Decision.create({
      case_id: data.case_id,
      case_number: kase.case_number,
      domain_id: kase.domain_id,
      decision_code: result.decision.decision_code,
      confidence: result.confidence.score,
      factors: { factors: result.confidence.factors, caps: result.confidence.caps },
      reason_codes: result.decision.reason_codes,
      explanation: result.decision.explanation,
      trace,
      model_version: result.meta.model_version,
      policy_version: result.meta.policy_version,
      pipeline_version: result.meta.pipeline_version,
      outcome_status: "pending",
      review_status: result.decision.decision_code === "MANUAL_REVIEW" ? "requested" : "none",
      audit_head: null,
    });

    const events = await buildChain(eventDefs.map((e) => ({ ...e, decision_id: decision.id })));
    await db.entities.AuditEvent.bulkCreate(events);
    await db.entities.Decision.update(decision.id, { audit_head: events[events.length - 1].hash });
    await db.entities.Case.update(data.case_id, {
      status: result.decision.decision_code === "MANUAL_REVIEW" ? "reviewed" : "evaluated",
      last_evaluated_at: now,
      decision_count: (kase.decision_count || 0) + 1,
    });

    return {
      decision_id: decision.id,
      decision_code: result.decision.decision_code,
      confidence: result.confidence.score,
      audit_head: events[events.length - 1].hash,
    };
  });

export const seedSampleCase = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const db = getDatabase();
    const count = await db.entities.Case.count({});
    const kase = await db.entities.Case.create({
      case_number: `CLM-${2100 + Number(count || 0)}`,
      domain_id: "insurance_claim",
      title: "Hospitalisation claim — R. Sharma",
      subject_ref: "APPLICANT_101",
      summary: "Six-day hospitalisation claim with policy, invoice, discharge summary and identity documents.",
      context: { policy_start_date: "2025-04-01", policy_end_date: "2027-03-31" },
      status: "intake",
      decision_count: 0,
    });

    const docs = [
      {
        category: "policy_document",
        filename: "policy_schedule.txt",
        verification_status: "verified",
        text: [
          "Health Shield Policy Schedule",
          "Policy Number: HSP-4471-22",
          "Policy Status: active",
          "Policy Start: 2025-04-01",
          "Policy End: 2027-03-31",
          "Coverage Limit: 500000",
          "Claimant Name: Rahul Sharma",
        ].join("\n"),
      },
      {
        category: "invoice",
        filename: "hospital_invoice.txt",
        verification_status: "verified",
        text: [
          "Sunrise Multispeciality Hospital - Invoice",
          "Claimant Name: Rahul Sharma",
          "Incident Date: 2026-10-11",
          "Admission Date: 2026-10-12",
          "Discharge Date: 2026-10-18",
          "Invoice Total: 186400",
          "Diagnosis: Acute appendicitis",
          "Diagnosis Code: K35.80",
          "Provider: Sunrise Multispeciality Hospital",
        ].join("\n"),
      },
      {
        category: "medical_record",
        filename: "discharge_summary.txt",
        verification_status: "unverified",
        text: [
          "Discharge Summary",
          "Patient Name: Rahul Sharma",
          "Incident Date: 2026-10-11",
          "Admission Date: 2026-10-12",
          "Discharge Date: 2026-10-18",
          "Diagnosis Code: K35.80",
          "Invoice Total: 241500",
          "Claim Amount: 214500",
        ].join("\n"),
      },
      {
        category: "identity_document",
        filename: "identity_card.txt",
        verification_status: "verified",
        text: [
          "Government Identity Card",
          "Claimant Name: Rahul Sharma",
          "Identity Number: XXXX-4471",
          "Date of Birth: 1991-02-14",
        ].join("\n"),
      },
    ];

    const domain = getDomain("insurance_claim");
    const created = [];
    for (let i = 0; i < docs.length; i++) {
      const d = docs[i];
      const content_hash = await sha256Hex(d.text);
      created.push({
        case_id: kase.id,
        source_id: `SRC-${String(i + 1).padStart(3, "0")}`,
        category: d.category,
        filename: d.filename,
        mime_type: "text/plain",
        content_hash,
        origin: "sample_seed",
        version: 1,
        verification_status: d.verification_status,
        reliability: domain.source_reliability[d.category] ?? 0.5,
        extraction_status: "pending",
        extracted_text: d.text,
        document_date: "2026-10-18",
        metadata: { anomalies: [], characters: d.text.length },
        ingested_at: new Date().toISOString(),
      });
    }
    await db.entities.Source.bulkCreate(created);

    return { case_id: kase.id, case_number: kase.case_number };
  });