// Deterministic serialization + hash chaining for the append-only audit trail.

export function canonicalize(value) {
  if (value === null || value === undefined) return "null";
  const t = typeof value;
  if (t === "number") return Number.isFinite(value) ? JSON.stringify(value) : "null";
  if (t === "boolean") return value ? "true" : "false";
  if (t === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalize).join(",") + "]";
  if (t === "object") {
    const keys = Object.keys(value)
      .filter((k) => value[k] !== undefined)
      .sort();
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalize(value[k])).join(",") + "}";
  }
  return "null";
}

export async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const GENESIS_HASH = "0".repeat(64);

/**
 * Append-only chain: each event hashes its canonical payload together with the
 * previous event's hash, so editing any historical record breaks every later link.
 */
export async function appendEvent(prevHash, event) {
  const body = {
    seq: event.seq,
    decision_id: event.decision_id,
    case_id: event.case_id,
    event_type: event.event_type,
    payload: event.payload ?? {},
    recorded_at: event.recorded_at,
  };
  const hash = await sha256Hex(prevHash + "|" + canonicalize(body));
  return { ...body, prev_hash: prevHash, hash };
}

export async function buildChain(events, startHash = GENESIS_HASH) {
  const out = [];
  let prev = startHash;
  for (const e of events) {
    const chained = await appendEvent(prev, e);
    out.push(chained);
    prev = chained.hash;
  }
  return out;
}

export async function verifyChain(events, startHash = GENESIS_HASH) {
  let prev = startHash;
  const breaks = [];
  const sorted = [...events].sort((a, b) => a.seq - b.seq);
  for (const e of sorted) {
    if (e.prev_hash !== prev) breaks.push({ seq: e.seq, issue: "prev_hash_mismatch" });
    const recomputed = await sha256Hex(
      prev + "|" + canonicalize({
        seq: e.seq,
        decision_id: e.decision_id,
        case_id: e.case_id,
        event_type: e.event_type,
        payload: e.payload ?? {},
        recorded_at: e.recorded_at,
      })
    );
    if (recomputed !== e.hash) breaks.push({ seq: e.seq, issue: "hash_mismatch" });
    prev = e.hash;
  }
  return { valid: breaks.length === 0, breaks, head: prev, count: sorted.length };
}