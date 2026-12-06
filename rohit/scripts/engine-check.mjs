// Deterministic engine self-check. Run with:
//   npx esbuild scripts/engine-check.mjs --bundle --format=esm --platform=node --outfile=/tmp/check.mjs && node /tmp/check.mjs
import assert from "node:assert/strict";
import { runPipeline } from "../src/lib/engine/pipeline.js";
import { buildChain, verifyChain, sha256Hex } from "../src/lib/engine/canonical.js";
import { fitPlatt, fitIsotonic, metrics, applyModel } from "../src/lib/engine/calibration.js";
import { psi, ksTest } from "../src/lib/engine/drift.js";
import { getDomain } from "../src/lib/engine/domain.js";

const NOW = "2026-12-05T00:00:00.000Z";
const domain = getDomain("insurance_claim");

const kase = {
  id: "case1",
  case_number: "CLM-1",
  domain_id: "insurance_claim",
  title: "Test",
  context: { policy_start_date: "2025-04-01", policy_end_date: "2027-03-31" },
};

const sources = [
  { id: "s1", source_id: "SRC-001", case_id: "case1", category: "policy_document", filename: "policy", verification_status: "verified", reliability: 0.95, content_hash: "h1", document_date: "2026-10-18" },
  { id: "s2", source_id: "SRC-002", case_id: "case1", category: "invoice", filename: "invoice", verification_status: "verified", reliability: 0.86, content_hash: "h2", document_date: "2026-10-18" },
  { id: "s3", source_id: "SRC-003", case_id: "case1", category: "medical_record", filename: "record", verification_status: "verified", reliability: 0.9, content_hash: "h3", document_date: "2026-10-18" },
  { id: "s4", source_id: "SRC-004", case_id: "case1", category: "identity_document", filename: "id", verification_status: "verified", reliability: 0.92, content_hash: "h4", document_date: "2026-10-18" },
];

const claim = (id, src, attribute, value, type, conf = 0.95) => ({
  id,
  claim_id: id,
  case_id: "case1",
  source_id: src,
  subject: "APPLICANT_101",
  attribute,
  value: String(value),
  normalized_value: String(value),
  data_type: type,
  extraction_confidence: conf,
  location: { page: 1 },
});

const cleanClaims = [
  claim("C1", "SRC-001", "claimant_name", "Rahul Sharma", "string"),
  claim("C2", "SRC-001", "policy_number", "HSP-4471-22", "string"),
  claim("C3", "SRC-001", "policy_status", "active", "string"),
  claim("C4", "SRC-002", "claim_amount", "186400", "currency"),
  claim("C5", "SRC-002", "incident_date", "2026-10-11", "date"),
  claim("C6", "SRC-002", "diagnosis_code", "K35.80", "string"),
  claim("C7", "SRC-003", "claimant_name", "Rahul Sharma", "string"),
  claim("C8", "SRC-003", "diagnosis_code", "K35.80", "string"),
  claim("C9", "SRC-004", "claimant_name", "Rahul Sharma", "string"),
];

const base = runPipeline({ kase, sources, claims: cleanClaims, policies: domain.policies, now: NOW });
assert.equal(base.decision.decision_code, "APPROVE", "clean case should approve, got " + base.decision.decision_code);
assert.ok(base.confidence.score >= 82, "confidence should clear threshold");
assert.equal(base.confidence.caps.length, 0, "no caps expected");
assert.equal(base.missing.critical.length, 0, "no critical gaps");
console.log("✓ clean case approves with confidence", base.confidence.score);

// 1. Contradictory amount
const withConflict = [
  ...cleanClaims,
  claim("C10", "SRC-003", "claim_amount", "241500", "currency"),
];
const conflicted = runPipeline({ kase, sources, claims: withConflict, policies: domain.policies, now: NOW });
const amountConflict = conflicted.conflicts.find((c) => c.attribute === "claim_amount");
assert.ok(amountConflict, "amount conflict must be detected");
assert.ok(["MEDIUM", "HIGH", "CRITICAL"].includes(amountConflict.severity), "severity set");
assert.ok(conflicted.decision.reason_codes.includes("CONFLICT_PRESENT") || conflicted.decision.decision_code !== "APPROVE");
console.log("✓ contradiction detected:", amountConflict.severity, amountConflict.category);

// 2. Critical identity conflict blocks approval
const identity = [...cleanClaims, claim("C11", "SRC-004", "claimant_name", "Arun Verma", "string")];
const idCase = runPipeline({ kase, sources, claims: identity, policies: domain.policies, now: NOW });
assert.equal(idCase.decision.decision_code, "MANUAL_REVIEW");
assert.ok(idCase.decision.reason_codes.includes("CRITICAL_CONFLICT"));
assert.ok(idCase.confidence.score <= 45, "critical conflict caps confidence");
console.log("✓ identity conflict forces review, capped at", idCase.confidence.score);

// 3. Missing mandatory document
const noPolicy = cleanClaims.filter((c) => c.source_id !== "SRC-001");
const missing = runPipeline({ kase, sources: sources.slice(1), claims: noPolicy, policies: domain.policies, now: NOW });
assert.equal(missing.decision.decision_code, "INSUFFICIENT_INFORMATION");
assert.ok(missing.decision.reason_codes.includes("MISSING_MANDATORY_DOCUMENT") || missing.decision.reason_codes.includes("MISSING_MANDATORY_ATTRIBUTE"));
console.log("✓ missing evidence yields INSUFFICIENT_INFORMATION");

// 4. Hard policy violation overrides confidence
const cancelled = cleanClaims.map((c) => (c.attribute === "policy_status" ? { ...c, value: "cancelled", normalized_value: "cancelled" } : c));
const violated = runPipeline({ kase, sources, claims: cancelled, policies: domain.policies, now: NOW });
assert.equal(violated.decision.decision_code, "REJECT");
assert.ok(violated.decision.reason_codes.includes("POLICY_VIOLATION"));
assert.ok(violated.confidence.score <= 25);
console.log("✓ hard policy violation rejects regardless of evidence");

// 5. Duplicate documents do not double-count
const dupSources = [...sources, { ...sources[1], id: "s5", source_id: "SRC-005", content_hash: "h2" }];
const dupClaims = [...cleanClaims, claim("C12", "SRC-005", "claim_amount", "186400", "currency")];
const dup = runPipeline({ kase, sources: dupSources, claims: dupClaims, policies: domain.policies, now: NOW });
const agreement = dup.confidence.factors.find((f) => f.key === "A").value;
const singleAgreement = base.confidence.factors.find((f) => f.key === "A").value;
assert.ok(agreement <= singleAgreement + 0.001, "correlated copies must not raise agreement");
console.log("✓ duplicate source does not inflate agreement", singleAgreement, "->", agreement);

// 6. Reproducibility
const again = runPipeline({ kase, sources, claims: cleanClaims, policies: domain.policies, now: NOW });
assert.equal(again.confidence.score, base.confidence.score);
assert.equal(again.decision.explanation, base.decision.explanation);
console.log("✓ identical inputs reproduce the decision exactly");

// 7. Audit chain
const events = await buildChain([
  { seq: 1, decision_id: "d1", case_id: "case1", event_type: "a", payload: { x: 1 }, recorded_at: NOW },
  { seq: 2, decision_id: "d1", case_id: "case1", event_type: "b", payload: { y: 2 }, recorded_at: NOW },
]);
const ok = await verifyChain(events);
assert.equal(ok.valid, true);
const tampered = [{ ...events[0], payload: { x: 99 } }, events[1]];
const broken = await verifyChain(tampered);
assert.equal(broken.valid, false);
console.log("✓ audit chain verifies and detects tampering");

// 8. Calibration
const samples = [];
for (let i = 0; i < 120; i++) {
  const p = 0.05 + (i % 20) * 0.045;
  samples.push({ p, y: Math.random() < p * 0.8 + 0.1 ? 1 : 0 });
}
const platt = fitPlatt(samples);
const iso = fitIsotonic(samples);
const plattMetrics = metrics(samples.map((s) => ({ p: applyModel({ method: "platt", params: platt }, s.p), y: s.y })));
const rawMetrics = metrics(samples.map((s) => ({ p: s.p, y: s.y })));
assert.ok(plattMetrics.brier <= rawMetrics.brier + 0.05, "platt should not be much worse than raw");
assert.ok(Array.isArray(iso) && iso.length > 0, "isotonic returns breakpoints");
console.log("✓ calibration fits: platt brier", plattMetrics.brier, "raw", rawMetrics.brier);

// 9. Drift
const a = Array.from({ length: 200 }, (_, i) => (i % 100) / 100);
const b = Array.from({ length: 200 }, (_, i) => ((i % 100) / 100) ** 2);
assert.ok(psi(a, b) > 0.1, "PSI should detect shift");
assert.ok(ksTest(a, b).statistic > 0, "KS statistic computed");
console.log("✓ drift metrics computed: PSI", psi(a, b));

const hash = await sha256Hex("trustchain");
assert.equal(hash.length, 64);
console.log("\nAll engine checks passed.");