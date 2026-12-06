// Decision generation. Deterministic rules own the outcome; the explanation is a
// template over recorded facts, so it is reproducible byte for byte.

import { REASON_LABELS } from "./domain";

export function decide({ confidence, conflicts, missing, policyEvaluations, domain }) {
  const reasons = [];
  const t = domain.thresholds;
  const openConflicts = conflicts.filter((c) => c.resolution_status === "open");
  const openCritical = openConflicts.filter((c) => c.severity === "CRITICAL");
  const integrityIssue = openConflicts.some((c) => c.category === "source_metadata_anomaly");
  const hardFail = policyEvaluations.find((p) => p.enforcement === "hard" && p.result === "FAIL");
  const escalated = policyEvaluations.find((p) => p.result === "REVIEW_REQUIRED");

  let code;
  let rationale;

  if (hardFail) {
    code = "REJECT";
    reasons.push("POLICY_VIOLATION");
    rationale = `Hard constraint "${hardFail.name}" failed, which overrides any confidence score.`;
  } else if (missing.critical.length) {
    code = "INSUFFICIENT_INFORMATION";
    const docGap = missing.critical.some((m) => m.kind === "source_category");
    reasons.push(docGap ? "MISSING_MANDATORY_DOCUMENT" : "MISSING_MANDATORY_ATTRIBUTE");
    rationale = `${missing.critical.length} critical requirement(s) are unmet, so no evidence-based verdict can be issued.`;
  } else if (openCritical.length) {
    code = "MANUAL_REVIEW";
    reasons.push("CRITICAL_CONFLICT");
    rationale = `An unresolved ${openCritical[0].category.replace(/_/g, " ")} prevents automatic approval.`;
  } else if (integrityIssue) {
    code = "MANUAL_REVIEW";
    reasons.push("INTEGRITY_SUSPECTED");
    rationale = "Document integrity checks raised an anomaly that a reviewer must confirm.";
  } else if (escalated) {
    code = "MANUAL_REVIEW";
    reasons.push("REVIEW_ESCALATED");
    rationale = `Policy "${escalated.name}" requires a human decision before this claim can proceed.`;
  } else if (confidence.score < t.reject_below) {
    code = "REJECT";
    reasons.push("LOW_CONFIDENCE");
    rationale = `Composite confidence of ${confidence.score} sits below the rejection floor of ${t.reject_below}.`;
  } else if (confidence.score >= t.approve) {
    code = "APPROVE";
    reasons.push("EVIDENCE_SUFFICIENT");
    if (openConflicts.length) reasons.push("CONFLICT_PRESENT");
    rationale = `Composite confidence of ${confidence.score} clears the auto-approval threshold of ${t.approve} with no blocking contradiction.`;
  } else {
    code = "MANUAL_REVIEW";
    reasons.push("BELOW_APPROVAL_THRESHOLD");
    if (openConflicts.length) reasons.push("CONFLICT_PRESENT");
    rationale = `Confidence of ${confidence.score} is below the ${t.approve} auto-approval threshold but above the rejection floor.`;
  }

  if (!confidence.factors.find((f) => f.key === "V")?.value) {
    if (!reasons.includes("VERIFICATION_REQUIRED")) reasons.push("VERIFICATION_REQUIRED");
  }
  if (confidence.factors.find((f) => f.key === "R")?.value < 0.5) {
    if (!reasons.includes("LOW_SOURCE_RELIABILITY")) reasons.push("LOW_SOURCE_RELIABILITY");
  }

  const explanation = buildExplanation({ code, rationale, confidence, reasons, conflicts: openConflicts, missing });

  return { decision_code: code, reason_codes: reasons, explanation, rationale };
}

function buildExplanation({ code, rationale, confidence, reasons, conflicts, missing }) {
  const parts = [rationale];
  const top = [...confidence.factors].sort((a, b) => b.contribution - a.contribution)[0];
  if (top) {
    parts.push(`Strongest factor: ${top.label.toLowerCase()} contributing ${top.contribution.toFixed(1)} of 100.`);
  }
  if (confidence.caps.length) {
    parts.push(
      `Score capped at ${confidence.score} by ${confidence.caps.map((c) => c.code.toLowerCase().replace(/_/g, " ")).join(", ")}.`
    );
  }
  if (conflicts.length) {
    parts.push(`${conflicts.length} open contradiction(s) remain, the most severe rated ${conflicts[0].severity}.`);
  }
  if (missing.critical.length) {
    parts.push(`Missing: ${missing.critical.map((m) => m.label).join(", ")}.`);
  }
  parts.push(`Reason codes: ${reasons.map((r) => REASON_LABELS[r] || r).join("; ")}.`);
  void code;
  return parts.join(" ");
}