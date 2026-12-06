// The pipeline. Pure and deterministic: the same inputs, domain version and
// clock produce the same decision, which is what makes reconstruction possible.

import { getDomain } from "./domain";
import { detectConflicts } from "./conflicts";
import { detectMissing, buildUncertainty } from "./missing";
import { computeConfidence } from "./confidence";
import { evaluatePolicies } from "./policies";
import { decide } from "./decision";
import { buildGraph } from "./graph";

export const PIPELINE_VERSION = "1.4.0";
export const MODEL_VERSION = "trustchain-reasoner-2026.11";
export const PROMPT_VERSION = "extract-v7";

const scoreOf = (x) => (x.verified ? 1 : 0) + x.confidence + x.reliability * 0.2;

export function runPipeline({ kase, sources, claims, policies, now, overrides = {}, calibration }) {
  const baseDomain = getDomain(overrides.domain_id || kase.domain_id);
  const domain = overrides.thresholds
    ? { ...baseDomain, thresholds: { ...baseDomain.thresholds, ...overrides.thresholds } }
    : baseDomain;

  const removed = new Set(overrides.removeSourceIds || []);
  const verifiedClaims = new Set(overrides.verifyClaimIds || []);

  let useSources = sources
    .filter((s) => !removed.has(s.source_id))
    .map((s) => {
      const rel = overrides.reliabilityOverrides?.[s.source_id];
      return rel === undefined ? s : { ...s, reliability: rel };
    });

  let useClaims = claims.filter((c) => !removed.has(c.source_id));
  if (overrides.addClaims?.length) useClaims = [...useClaims, ...overrides.addClaims];

  // Correlated documents share one origin root, so copies never double-count.
  const hashRoot = new Map();
  for (const s of useSources) {
    if (s.content_hash && !hashRoot.has(s.content_hash)) {
      hashRoot.set(s.content_hash, `origin:${String(s.content_hash).slice(0, 12)}`);
    }
  }
  useSources = useSources.map((s) => ({
    ...s,
    origin_root: s.origin_root || (s.content_hash ? hashRoot.get(s.content_hash) : s.source_id),
  }));
  const rootBySource = new Map(useSources.map((s) => [s.source_id, s.origin_root]));
  useClaims = useClaims.map((c) => ({ ...c, origin_root: rootBySource.get(c.source_id) || c.source_id }));

  if (verifiedClaims.size) {
    const verifiedSources = new Set(useClaims.filter((c) => verifiedClaims.has(c.claim_id)).map((c) => c.source_id));
    useSources = useSources.map((s) =>
      verifiedSources.has(s.source_id) ? { ...s, verification_status: "verified" } : s
    );
  }

  const conflicts = detectConflicts({ claims: useClaims, sources: useSources, domain, now });
  const missing = detectMissing({ claims: useClaims, sources: useSources, conflicts, domain });

  // One best evidence item per attribute.
  const evidence = {};
  for (const c of useClaims) {
    const s = useSources.find((x) => x.source_id === c.source_id);
    const candidate = {
      value: c.normalized_value ?? c.value,
      claim_id: c.claim_id,
      source_id: c.source_id,
      confidence: c.extraction_confidence ?? 0.7,
      verified: s?.verification_status === "verified",
      reliability: s?.reliability ?? 0,
    };
    const existing = evidence[c.attribute];
    if (!existing || scoreOf(candidate) > scoreOf(existing)) evidence[c.attribute] = candidate;
  }

  const verifiedRatio = useSources.length
    ? useSources.filter((s) => s.verification_status === "verified").length / useSources.length
    : 0;
  evidence.verified_source_ratio = { value: verifiedRatio, claim_id: null, source_id: null };
  evidence.document_integrity_ok = {
    value: !conflicts.some((c) => c.category === "source_metadata_anomaly" && c.resolution_status === "open"),
    claim_id: null,
    source_id: null,
  };

  const ctx = kase.context || {};
  const termStart = evidence.policy_start_date?.value || ctx.policy_start_date;
  const termEnd = evidence.policy_end_date?.value || ctx.policy_end_date;
  const incident = evidence.incident_date?.value || ctx.incident_date;
  if (termStart && termEnd && incident) {
    evidence.incident_in_term = {
      value: incident >= termStart && incident <= termEnd,
      claim_id: evidence.incident_date?.claim_id || null,
      source_id: evidence.incident_date?.source_id || null,
    };
  }

  const activePolicies = overrides.policyOverrides || policies;
  const policyEvaluations = evaluatePolicies({ policies: activePolicies, evidence, now });

  const confidence = computeConfidence({
    claims: useClaims,
    sources: useSources,
    conflicts,
    missing,
    policyEvaluations,
    domain,
    now,
    calibration,
  });

  const decision = decide({ confidence, conflicts, missing, policyEvaluations, domain });
  const uncertainty = buildUncertainty({ claims: useClaims, sources: useSources, conflicts, missing, calibration });

  const openConflictClaimIds = new Set(
    conflicts.filter((c) => c.resolution_status === "open").flatMap((c) => c.claim_ids || [])
  );
  const excluded = useClaims
    .filter((c) => (c.extraction_confidence ?? 1) < 0.35)
    .map((c) => ({ claim_id: c.claim_id, attribute: c.attribute, reason: "Extraction confidence below 0.35" }));
  const excludedIds = new Set(excluded.map((e) => e.claim_id));

  const evidenceView = {
    supporting: useClaims
      .filter((c) => !openConflictClaimIds.has(c.claim_id) && !excludedIds.has(c.claim_id))
      .map(shapeClaim(useSources)),
    contradicting: useClaims.filter((c) => openConflictClaimIds.has(c.claim_id)).map(shapeClaim(useSources)),
    excluded,
    total: useClaims.length,
  };

  const graph = buildGraph({
    kase,
    sources: useSources,
    claims: useClaims,
    conflicts,
    policyEvaluations,
    decision,
  });

  const stages = [
    { stage: "ingestion", status: "ok", detail: `${useSources.length} source(s)` },
    { stage: "extraction", status: useSources.some((s) => s.extraction_status === "failed") ? "degraded" : "ok", detail: `${useClaims.length} claim(s)` },
    { stage: "provenance", status: "ok", detail: `${new Set(useSources.map((s) => s.origin_root)).size} independent origin(s)` },
    { stage: "conflicts", status: conflicts.length ? "attention" : "ok", detail: `${conflicts.length} detected` },
    { stage: "missing_information", status: missing.critical.length ? "attention" : "ok", detail: `${missing.critical.length} critical gap(s)` },
    { stage: "confidence", status: confidence.caps.length ? "constrained" : "ok", detail: `score ${confidence.score}` },
    { stage: "policy", status: policyEvaluations.some((p) => p.result === "FAIL") ? "failed" : "ok", detail: `${policyEvaluations.filter((p) => p.result === "PASS").length} passed` },
    { stage: "decision", status: "ok", detail: decision.decision_code },
  ];

  return {
    domain,
    sources: useSources,
    claims: useClaims,
    evidence,
    conflicts,
    missing,
    confidence,
    policyEvaluations,
    decision,
    uncertainty,
    evidence_view: evidenceView,
    graph,
    stages,
    meta: {
      pipeline_version: PIPELINE_VERSION,
      model_version: MODEL_VERSION,
      prompt_version: PROMPT_VERSION,
      domain_version: domain.version,
      policy_version: policyEvaluations.map((p) => `${p.policy_key}@${p.policy_version}`).join(","),
      generated_at: now,
    },
  };
}

function shapeClaim(sources) {
  return (c) => {
    const s = sources.find((x) => x.source_id === c.source_id);
    return {
      claim_id: c.claim_id,
      subject: c.subject,
      attribute: c.attribute,
      value: c.value,
      normalized_value: c.normalized_value,
      data_type: c.data_type,
      source_id: c.source_id,
      source_category: s?.category,
      source_reliability: s?.reliability,
      verification: s?.verification_status,
      extraction_confidence: c.extraction_confidence,
      location: c.location || {},
    };
  };
}