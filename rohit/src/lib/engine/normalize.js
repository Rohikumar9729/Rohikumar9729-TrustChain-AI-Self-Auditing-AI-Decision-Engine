// Value normalization, unit handling and entity resolution.
// Extraction confidence lives on the claim; nothing here asserts factual truth.

const CURRENCY_HINT = /(rs\.?|inr|usd|\$|€|£|¥|₹)/i;

export function slug(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function entityKey(subject) {
  return slug(subject).toUpperCase() || "UNKNOWN_ENTITY";
}

export function parseAmount(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const cleaned = String(raw)
    .replace(CURRENCY_HINT, "")
    .replace(/[,\s]/g, "")
    .replace(/[^\d.-]/g, "");
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function parseDate(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return null;
}

export function inferDataType(attribute, value) {
  const a = String(attribute || "").toLowerCase();
  if (/(date|dob|admitted|discharged|incident|issued|expiry|expires)/.test(a)) return "date";
  if (/(amount|income|premium|total|sum|cost|value|charge|coverage)/.test(a)) return "currency";
  if (/(count|days|age|quantity|qty)/.test(a)) return "number";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  return "string";
}

export function normalizeValue(value, dataType) {
  switch (dataType) {
    case "currency":
    case "number":
      return parseAmount(value);
    case "date":
      return parseDate(value);
    case "boolean":
      if (typeof value === "boolean") return value;
      return /^(true|yes|y|1)$/i.test(String(value));
    default:
      return value === null || value === undefined ? null : String(value).trim();
  }
}

export function normalizeClaim(input) {
  const attribute = slug(input.attribute);
  const dataType = input.data_type || inferDataType(attribute, input.value);
  return {
    ...input,
    attribute,
    subject: entityKey(input.subject),
    data_type: dataType,
    normalized_value: normalizeValue(input.value, dataType),
  };
}

/** Two values refer to the same fact when normalized equality holds. */
export function valuesAgree(a, b, dataType) {
  if (a === null || b === null || a === undefined || b === undefined) return null;
  if (dataType === "currency" || dataType === "number") {
    const na = parseAmount(a);
    const nb = parseAmount(b);
    if (na === null || nb === null) return false;
    const base = Math.max(Math.abs(na), Math.abs(nb), 1);
    return Math.abs(na - nb) / base <= 0.001;
  }
  if (dataType === "date") {
    const da = parseDate(a);
    const db = parseDate(b);
    if (!da || !db) return false;
    return da === db;
  }
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}

export function numericGap(a, b) {
  const x = parseAmount(a);
  const z = parseAmount(b);
  if (x === null || z === null) return null;
  const base = Math.max(Math.abs(x), Math.abs(z), 1);
  return Math.abs(x - z) / base;
}

export function daysBetween(a, b) {
  const d1 = new Date(a).getTime();
  const d2 = new Date(b).getTime();
  if (Number.isNaN(d1) || Number.isNaN(d2)) return null;
  return Math.abs(d1 - d2) / 86400000;
}