// Deterministic policy evaluation. A model never decides whether a policy passed.

const OPS = {
  eq: (a, b) => String(a).toLowerCase() === String(b).toLowerCase(),
  neq: (a, b) => String(a).toLowerCase() !== String(b).toLowerCase(),
  gt: (a, b) => Number(a) > Number(b),
  gte: (a, b) => Number(a) >= Number(b),
  lt: (a, b) => Number(a) < Number(b),
  lte: (a, b) => Number(a) <= Number(b),
  in: (a, b) => (Array.isArray(b) ? b.map((x) => String(x).toLowerCase()).includes(String(a).toLowerCase()) : false),
  not_in: (a, b) =>
    Array.isArray(b) ? !b.map((x) => String(x).toLowerCase()).includes(String(a).toLowerCase()) : true,
  exists: (a) => a !== undefined && a !== null && a !== "",
  missing: (a) => a === undefined || a === null || a === "",
};

function evaluateOne(policy, evidence, now) {
  const checks = [];
  let failed = false;
  let unevaluable = false;

  for (const cond of policy.conditions || []) {
    const hit = evidence[cond.attribute];
    if (!hit || hit.value === undefined || hit.value === null) {
      unevaluable = true;
      checks.push({
        attribute: cond.attribute,
        label: cond.label || cond.attribute,
        op: cond.op,
        expected: cond.value,
        actual: null,
        pass: null,
        claim_id: null,
        source_id: null,
      });
      continue;
    }
    const fn = OPS[cond.op] || (() => false);
    const pass = !!fn(hit.value, cond.value);
    if (!pass) failed = true;
    checks.push({
      attribute: cond.attribute,
      label: cond.label || cond.attribute,
      op: cond.op,
      expected: cond.value,
      actual: hit.value,
      pass,
      claim_id: hit.claim_id || null,
      source_id: hit.source_id || null,
    });
  }

  let result;
  if (failed) result = policy.on_fail === "REJECT" ? "FAIL" : "REVIEW_REQUIRED";
  else if (unevaluable) result = "NOT_EVALUABLE";
  else result = "PASS";

  const failedChecks = checks.filter((c) => c.pass === false);

  return {
    policy_key: policy.policy_key,
    policy_id: policy.id || null,
    policy_version: policy.version ?? 1,
    name: policy.name,
    description: policy.description || "",
    priority: policy.priority ?? 100,
    enforcement: policy.enforcement || "soft",
    result,
    conditions_checked: checks,
    failure_reason: failed
      ? failedChecks
          .map((c) => `${c.label}: expected ${c.op} ${JSON.stringify(c.expected)}, observed ${JSON.stringify(c.actual)}`)
          .join(" · ")
      : unevaluable
        ? "Insufficient evidence to evaluate this policy"
        : null,
    evidence_refs: checks.map((c) => c.claim_id).filter(Boolean),
    evaluated_at: now,
  };
}

export function evaluatePolicies({ policies, evidence, now }) {
  const evaluations = [];

  for (const policy of policies || []) {
    const effective = !policy.effective_from || policy.effective_from <= now;
    if (policy.active === false || !effective) {
      evaluations.push({
        policy_key: policy.policy_key,
        policy_id: policy.id || null,
        policy_version: policy.version ?? 1,
        name: policy.name,
        description: policy.description || "",
        priority: policy.priority ?? 100,
        enforcement: policy.enforcement || "soft",
        result: "NOT_APPLICABLE",
        conditions_checked: [],
        failure_reason: effective ? "Policy inactive" : "Not yet effective",
        evidence_refs: [],
        evaluated_at: now,
      });
      continue;
    }
    evaluations.push(evaluateOne(policy, evidence, now));
  }

  return evaluations.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}