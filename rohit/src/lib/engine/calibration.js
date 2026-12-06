// Outcome-driven calibration. Fitted only on real (confidence, outcome) pairs;
// with too little history the engine reports insufficiency instead of pretending.

const clamp = (v, lo = 1e-6, hi = 1 - 1e-6) => Math.min(hi, Math.max(lo, v));
const logit = (p) => Math.log(clamp(p) / (1 - clamp(p)));
const sigmoid = (z) => 1 / (1 + Math.exp(-z));
const r4 = (v) => Math.round(v * 10000) / 10000;

export const MIN_SAMPLES = 25;

export function fitPlatt(samples) {
  let a = 1;
  let b = 0;
  const lr = 0.3;
  const l2 = 0.001;
  for (let it = 0; it < 600; it++) {
    let ga = 0;
    let gb = 0;
    for (const s of samples) {
      const x = logit(s.p);
      const err = sigmoid(a * x + b) - s.y;
      ga += err * x;
      gb += err;
    }
    ga = ga / samples.length + l2 * a;
    gb = gb / samples.length;
    a -= lr * ga;
    b -= lr * gb;
  }
  return { a: r4(a), b: r4(b) };
}

export function fitIsotonic(samples) {
  const sorted = [...samples].sort((x, y) => x.p - y.p);
  const stack = [];
  for (const s of sorted) {
    stack.push({ x: s.p, sum: s.y, n: 1 });
    while (stack.length > 1) {
      const last = stack[stack.length - 1];
      const prev = stack[stack.length - 2];
      if (prev.sum / prev.n <= last.sum / last.n) break;
      stack.pop();
      stack.pop();
      stack.push({ x: prev.x, sum: prev.sum + last.sum, n: prev.n + last.n });
    }
  }
  return stack.map((b) => ({ x: r4(b.x), y: r4(b.sum / b.n) }));
}

function applyIsotonic(breakpoints, p) {
  if (!breakpoints?.length) return p;
  let y = breakpoints[0].y;
  for (const bp of breakpoints) if (p >= bp.x) y = bp.y;
  return y;
}

export function makeCalibrator(model) {
  if (!model?.params) return null;
  const params = model.params;
  const apply =
    model.method === "isotonic"
      ? (p) => applyIsotonic(params.breakpoints || [], p)
      : model.method === "platt"
        ? (p) => sigmoid((params.a ?? 1) * logit(p) + (params.b ?? 0))
        : (p) => p;
  return {
    active: true,
    version: model.version,
    method: model.method,
    ece: model.metrics?.ece ?? 0.15,
    apply,
  };
}

export function metrics(pairs) {
  if (!pairs.length) return null;
  const n = pairs.length;
  const bins = Array.from({ length: 10 }, () => ({ n: 0, sumP: 0, sumY: 0 }));
  let brier = 0;
  let logLoss = 0;
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (const { p, y } of pairs) {
    brier += (p - y) ** 2;
    logLoss += -(y * Math.log(clamp(p)) + (1 - y) * Math.log(clamp(1 - p)));
    const i = Math.min(9, Math.max(0, Math.floor(p * 10)));
    bins[i].n += 1;
    bins[i].sumP += p;
    bins[i].sumY += y;
    if (p >= 0.5 && y === 1) tp++;
    else if (p >= 0.5 && y === 0) fp++;
    else if (p < 0.5 && y === 0) tn++;
    else fn++;
  }

  const ece = bins.reduce(
    (acc, b) => (b.n ? acc + (b.n / n) * Math.abs(b.sumP / b.n - b.sumY / b.n) : acc),
    0
  );
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;

  return {
    n,
    brier: r4(brier / n),
    log_loss: r4(logLoss / n),
    ece: r4(ece),
    accuracy: r4((tp + tn) / n),
    precision: r4(precision),
    recall: r4(recall),
    f1: r4(precision + recall ? (2 * precision * recall) / (precision + recall) : 0),
    bins: bins.map((b, i) => ({
      bucket: `${i * 10}–${i * 10 + 10}`,
      n: b.n,
      predicted: r4(b.n ? b.sumP / b.n : 0),
      observed: r4(b.n ? b.sumY / b.n : 0),
    })),
  };
}

export function applyModel(model, p) {
  if (!model?.params) return p;
  const params = model.params;
  if (model.method === "isotonic") return applyIsotonic(params.breakpoints || [], p);
  if (model.method === "platt") return sigmoid((params.a ?? 1) * logit(p) + (params.b ?? 0));
  return p;
}