// Domain configuration. The core engine contains no insurance-specific logic:
// everything below is data, and another domain is another object of the same shape.

export const INSURANCE_DOMAIN = {
  domain_id: "insurance_claim",
  name: "Insurance Claim Verification",
  version: "1.0.0",
  weights: { R: 0.25, E: 0.2, A: 0.15, F: 0.1, K: 0.15, V: 0.15 },
  thresholds: { approve: 82, reject_below: 35, review_floor: 50 },
  freshness: { max_age_days: 365 },
  conflict_tolerance: { numeric_relative: 0.01, date_days: 1 },
  required_attributes: [
    { attribute: "claimant_name", label: "Claimant name", critical: true },
    { attribute: "policy_number", label: "Policy number", critical: true },
    { attribute: "incident_date", label: "Incident date", critical: true },
    { attribute: "claim_amount", label: "Claim amount", critical: true },
    { attribute: "diagnosis_code", label: "Diagnosis code", critical: false },
  ],
  required_source_categories: [
    { category: "policy_document", label: "Policy document", critical: true },
    { category: "invoice", label: "Hospital invoice", critical: true },
    { category: "medical_record", label: "Medical record", critical: true },
    { category: "identity_document", label: "Identity document", critical: false },
  ],
  source_reliability: {
    policy_document: 0.95,
    invoice: 0.86,
    medical_record: 0.9,
    identity_document: 0.92,
    statement: 0.55,
    api_record: 0.78,
    other: 0.5,
  },
  identity_attributes: ["claimant_name", "patient_name", "policy_number", "identity_number", "date_of_birth"],
  numeric_attributes: ["claim_amount", "invoice_total", "coverage_limit", "premium", "monthly_income"],
  date_attributes: ["incident_date", "admission_date", "discharge_date", "policy_start_date", "policy_end_date"],
  policies: [
    {
      policy_key: "POL_COVERAGE_ACTIVE",
      name: "Policy must be in force",
      description: "Coverage status on the policy document must be active at the time of the incident.",
      priority: 100,
      enforcement: "hard",
      on_fail: "REJECT",
      conditions: [{ attribute: "policy_status", op: "eq", value: "active", label: "Policy status is active" }],
    },
    {
      policy_key: "POL_INCIDENT_IN_TERM",
      name: "Incident inside policy term",
      description: "The incident date must fall inside the policy period.",
      priority: 95,
      enforcement: "hard",
      on_fail: "REJECT",
      conditions: [{ attribute: "incident_in_term", op: "eq", value: true, label: "Incident date within policy term" }],
    },
    {
      policy_key: "POL_CLAIM_CEILING",
      name: "Claim within auto-approval ceiling",
      description: "Claims above the ceiling cannot be auto-approved and are escalated to a human reviewer.",
      priority: 80,
      enforcement: "escalation",
      on_fail: "REVIEW_REQUIRED",
      conditions: [{ attribute: "claim_amount", op: "lte", value: 250000, label: "Claim amount ≤ 250,000" }],
    },
    {
      policy_key: "POL_DOCUMENT_INTEGRITY",
      name: "Documents pass integrity checks",
      description: "Suspicious or modified documents are never auto-rejected; they are routed to a reviewer.",
      priority: 90,
      enforcement: "hard",
      on_fail: "REVIEW_REQUIRED",
      conditions: [{ attribute: "document_integrity_ok", op: "eq", value: true, label: "No integrity anomalies" }],
    },
    {
      policy_key: "POL_INDEPENDENT_VERIFICATION",
      name: "Independent verification present",
      description: "At least one source must be independently verified before automatic approval.",
      priority: 70,
      enforcement: "escalation",
      on_fail: "REVIEW_REQUIRED",
      conditions: [{ attribute: "verified_source_ratio", op: "gte", value: 0.5, label: "Verified source ratio ≥ 50%" }],
    },
  ],
};

export const DOMAINS = [INSURANCE_DOMAIN];

export function getDomain(domainId) {
  return DOMAINS.find((d) => d.domain_id === domainId) || INSURANCE_DOMAIN;
}

export const REASON_LABELS = {
  EVIDENCE_SUFFICIENT: "Evidence sufficient and independently corroborated",
  LOW_SOURCE_RELIABILITY: "Source reliability below the floor",
  CRITICAL_CONFLICT: "Unresolved critical contradiction",
  MISSING_MANDATORY_DOCUMENT: "Mandatory document missing",
  MISSING_MANDATORY_ATTRIBUTE: "Mandatory attribute missing",
  POLICY_VIOLATION: "Hard policy constraint violated",
  LOW_CONFIDENCE: "Confidence below the rejection floor",
  VERIFICATION_REQUIRED: "Independent verification required",
  INTEGRITY_SUSPECTED: "Document integrity anomaly detected",
  REVIEW_ESCALATED: "Policy escalation requires a human decision",
  BELOW_APPROVAL_THRESHOLD: "Confidence below the auto-approval threshold",
  CONFLICT_PRESENT: "Non-critical contradiction present",
};