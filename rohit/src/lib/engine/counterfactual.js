// Counterfactual and what-if analysis. Every scenario re-runs the deterministic
// pipeline with modified assumptions; nothing is written to the live decision.

import { runPipeline } from "./pipeline";

export function counterfactualScenarios({ kase, sources, claims, policies, now, calibration, base }) {
  const scenarios = [];

  const suspicious = sources.find((s) => s.verification_status === "suspicious");
  if (suspicious) {
    scenariosPush(scenarios, "CF_INTEGRITY_CLEARED", `If ${suspicious.filename || suspicious.source_id} were confirmed authentic`, {
      reliabilityOverrides: { [suspicious.source_id]: 0.95 },
    });
  }

  const criticalConflict = (base.conflicts || []).find(
    (c) => c.severity === "CRITICAL" && c.resolution_status === "open"
  );
  if (criticalConflict) {
    scenariosPush(
      scenarios,
      "CF_CONFLICT_VERIFIED",
      `If the contradiction on ${String(criticalConflict.attribute).replace(/_/g, " ")} were resolved by verification`,
      { verifyClaimIds: criticalConflict.claim_ids }
    );
  }

  const missingCritical = (base.missing?.critical || [])[0];
  if (missingCritical && sources.length) {
    scenariosPush(
      scenarios,
      "CF_INFO_PROVIDED",
      `If ${missingCritical.label} were supplied and verified`,
      {
        addClaims: [
          {
            claim_id: `CLM-SIM-${String(scenarios.length + 1).padStart(2, "0")}`,
            case_id: kase.id,
            source_id: sources[0].source_id,
            subject: claims[0]?.subject || "APPLICANT",
            attribute: missingCritical.key,
            value: "provided",
            normalized_value: "provided",
            data_type: "string",
            extraction_confidence: 0.95,
            location: { simulated: true },
            created_date: now,
          },
        ],
      }
    );
  }

  const removable = [...sources].sort((a, b) => (b.reliability || 0) - (a.reliability || 0)).slice(0, 2);
  removable.forEach((s, i) => {
    scenariosPush(scenarios, `CF_SOURCE_${i + 1}_UNAVAILABLE`, `If ${s.filename || s.source_id} were unavailable`, {
      removeSourceIds: [s.source_id],
    });
  });

  scenariosPush(scenarios, "CF_THRESHOLD_STRICTER", "If the auto-approval threshold were raised by 8 points", {
    thresholds: { approve: (base.domain?.thresholds?.approve ?? 82) + 8 },
  });

  const results = scenarios.map((s) => {
    const out = runPipeline({ kase, sources, claims, policies, now, overrides: s.overrides, calibration });
    return {
      scenario_id: s.scenario_id,
      description: s.description,
      assumptions: s.overrides,
      predicted_decision: out.decision.decision_code,
      confidence: out.confidence.score,
      delta_confidence: out.confidence.score - base.confidence.score,
      changed: out.decision.decision_code !== base.decision.decision_code,
      reason_codes: out.decision.reason_codes,
      policy_changes: diffPolicies(base.policyEvaluations, out.policyEvaluations),
      caps: out.confidence.caps,
    };
  });

  return results;
}

function scenariosPush(list, id, description, overrides) {
  list.push({ scenario_id: id, description, overrides });
}

function diffPolicies(before, after) {
  const out = [];
  for (const b of before || []) {
    const a = (after || []).find((x) => x.policy_key === b.policy_key);
    if (a && a.result !== b.result) out.push({ policy_key: b.policy_key, from: b.result, to: a.result });
  }
  return out;
}