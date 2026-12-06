// Deterministic fallback extraction. Used when a model response is malformed so
// a document is never silently dropped from the evidence base.

import { inferDataType, normalizeClaim, parseAmount, parseDate, slug } from "./normalize";

const LINE = /^\s*([A-Za-z][A-Za-z0-9 _/-]{2,40})\s*[:=]\s*(.+?)\s*$/;

const ALIASES = {
  "claimant name": "claimant_name",
  "patient name": "claimant_name",
  name: "claimant_name",
  "policy number": "policy_number",
  "policy no": "policy_number",
  "policy status": "policy_status",
  status: "policy_status",
  "incident date": "incident_date",
  "date of incident": "incident_date",
  "claim amount": "claim_amount",
  amount: "claim_amount",
  "invoice total": "invoice_total",
  total: "invoice_total",
  "diagnosis code": "diagnosis_code",
  diagnosis: "diagnosis_code",
  "admission date": "admission_date",
  "discharge date": "discharge_date",
  "policy start": "policy_start_date",
  "policy end": "policy_end_date",
  provider: "provider_name",
  hospital: "provider_name",
};

export function fallbackExtract(text, sourceId, subject = "APPLICANT") {
  const claims = [];
  const lines = String(text || "").split(/\r?\n/);
  lines.forEach((line, idx) => {
    const m = LINE.exec(line);
    if (!m) return;
    const label = slug(m[1]).replace(/_/g, " ");
    const attribute = ALIASES[label] || slug(m[1]);
    const raw = m[2].trim();
    if (!raw || raw.length > 240) return;
    const dataType = inferDataType(attribute, raw);
    const normalized = dataType === "currency" ? parseAmount(raw) : dataType === "date" ? parseDate(raw) : raw;
    if (normalized === null || normalized === undefined || normalized === "") return;
    claims.push(
      normalizeClaim({
        claim_id: `CLM-${sourceId.slice(-4)}-${idx + 1}`,
        case_id: null,
        subject,
        attribute,
        value: raw,
        normalized_value: normalized,
        data_type: dataType,
        source_id: sourceId,
        location: { line: idx + 1 },
        extraction_confidence: 0.72,
        extraction_method: "deterministic_parser",
      })
    );
  });
  return claims;
}