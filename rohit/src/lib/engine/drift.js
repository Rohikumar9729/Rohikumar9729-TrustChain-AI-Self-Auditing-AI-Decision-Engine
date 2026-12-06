// Distribution drift detection: PSI and a two-sample Kolmogorov–Smirnov test.
// A drift signal opens an investigation. It never edits a policy or threshold.

const r4 = (v) => Math.round(v * 10000) / 10000;

export function psi(reference, current, buckets = 10) {
  if (!reference.length || !current.length) return null;
  const min = Math.min(...reference, ...current);
  const max = Math.max(...reference, ...current);
  if (max === min) return 0;
  const width = (max - min) / buckets;
  const refBins = new Array(buckets).fill(0);
  const curBins = new Array(buckets).fill(0);
  for (const v of reference) refBins[Math.min(buckets - 1, Math.floor((v - min) / width))]++;
  for (const v of current) curBins[Math.min(buckets - 1, Math.floor((v - min) / width))]++;

  let total = 0;
  for (let i = 0; i < buckets; i++) {
    const r = Math.max(refBins[i] / reference.length, 0.0001);
    const c = Math.max(curBins[i] / current.length, 0.0001);
    total += (c - r) * Math.log(c / r);
  }
  return r4(total);
}

export function ksTest(a, b) {
  if (!a.length || !b.length) return null;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  let i = 0;
  let j = 0;
  let d = 0;
  while (i < sa.length && j < sb.length) {
    if (sa[i] <= sb[j]) i++;
    else j++;
    d = Math.max(d, Math.abs(i / sa.length - j / sb.length));
  }
  const en = Math.sqrt((sa.length * sb.length) / (sa.length + sb.length));
  const lambda = (en + 0.12 + 0.11 / en) * d;
  let p = 0;
  for (let k = 1; k <= 100; k++) {
    p += 2 * (-1) ** (k - 1) * Math.exp(-2 * k * k * lambda * lambda);
  }
  return { statistic: r4(d), p_value: r4(Math.min(1, Math.max(0, p))) };
}

export function levelFor(value, metric) {
  if (metric === "PSI") {
    if (value >= 0.25) return "alert";
    if (value >= 0.1) return "watch";
    return "stable";
  }
  if (value <= 0.01) return "alert";
  if (value <= 0.05) return "watch";
  return "stable";
}