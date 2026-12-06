// Error attribution: maps a disagreement between prediction and outcome onto the
// pipeline stage most likely responsible. Hypotheses, not verdicts.

export function attributeErrors({ decision, trace, outcome, claims, sources }) {
  const findings = [];
  const adverse = outcome?.actual_result === "adverse";
  const favorable = outcome?.actual_result === "favorable";
  const predictedApprove = decision.decision_code === "APPROVE";

  const push = (category, stage, hypothesis, observations, severity, confidence, action) =>
    findings.push({
      category,
      stage,
      hypothesis,
      observations,
      severity,
      attribution_confidence: confidence,
      verified: false,
      recommended_action: action,
    });

  if (!adverse && !favorable) {
    push(
      "OUTCOME_LABEL_ERROR",
      "outcome_collection",
      "The recorded outcome is inconclusive, so no pipeline stage can be blamed.",
      [`outcome classification: ${outcome?.classification || "unknown"}`],
      "low",
      0.4,
      "Collect a verified outcome before attributing an error"
    );
    return findings;
  }

  const wrong = (predictedApprove && adverse) || (decision.decision_code === "REJECT" && favorable);
  if (!wrong) return findings;

  const lowExtraction = (claims || []).filter((c) => (c.extraction_confidence ?? 1) < 0.7);
  const unverified = (sources || []).filter((s) => s.verification_status === "unverified");
  const suspicious = (sources || []).filter((s) => s.verification_status === "suspicious");
  const openConflicts = (trace?.conflicts || []).filter((c) => c.resolution_status === "open");
  const missing = trace?.missing?.critical || [];
  const ece = trace?.confidence?.calibration_applied ? trace?.calibration_ece : null;

  if (lowExtraction.length) {
    push(
      "EXTRACTION_ERROR",
      "extraction",
      "Low-confidence extractions fed the decision, so a value may have been read incorrectly.",
      lowExtraction.slice(0, 5).map((c) => `${c.claim_id}: ${c.attribute} (conf ${c.extraction_confidence})`),
      "high",
      0.72,
      "Re-run extraction on the flagged claims and compare against the source document"
    );
  }

  if (suspicious.length) {
    push(
      "SOURCE_RELIABILITY_ERROR",
      "provenance",
      "A source later shown to be unreliable was weighted as if it were trustworthy.",
      suspicious.map((s) => `${s.source_id}: ${s.filename || "document"}`),
      "high",
      0.8,
      "Downgrade the source reliability profile and re-score the case"
    );
  } else if (unverified.length && predictedApprove) {
    push(
      "SOURCE_RELIABILITY_ERROR",
      "provenance",
      "The approval rested on sources that were never independently verified.",
      unverified.map((s) => `${s.source_id}: ${s.verification_status}`),
      "medium",
      0.6,
      "Require at least one verified source before automatic approval in this segment"
    );
  }

  if (openConflicts.length) {
    push(
      "CONFLICT_DETECTION_ERROR",
      "conflict_detection",
      "Contradictions were present but did not block the outcome.",
      openConflicts.map((c) => `${c.conflict_id}: ${c.category} (${c.severity})`),
      "medium",
      0.55,
      "Review the conflict thresholds for this attribute and severity class"
    );
  }

  if (missing.length) {
    push(
      "MISSING_INFORMATION_ERROR",
      "missing_information",
      "The case was decided while a required piece of evidence was still absent.",
      missing.map((m) => `${m.kind}: ${m.label}`),
      "high",
      0.68,
      "Promote the missing requirement to a hard blocker for this decision category"
    );
  }

  if (ece !== null && ece !== undefined && ece > 0.1) {
    push(
      "CONFIDENCE_CALIBRATION_ERROR",
      "calibration",
      "Confidence was systematically miscalibrated for this band of scores.",
      [`expected calibration error: ${ece}`],
      "medium",
      0.65,
      "Refit the calibration model on the latest outcomes and compare on a held-out window"
    );
  }

  if (!findings.length) {
    push(
      adverse ? "EXTERNAL_UNPREDICTABLE_EVENT" : "REASONING_ERROR",
      adverse ? "external" : "decision",
      adverse
        ? "Evidence was consistent and complete at decision time; the adverse outcome was not foreseeable from the record."
        : "The rejection was driven by rule interaction rather than a data defect.",
      ["no extraction, provenance or conflict defect detected in the trace"],
      "low",
      0.4,
      "Record the event for calibration but do not change policy on a single case"
    );
  }

  return findings;
}