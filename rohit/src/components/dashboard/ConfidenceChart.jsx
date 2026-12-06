import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// A warm, graduated ramp: clay → sand → ink.
const FILLS = [
  "hsl(12 34% 52%)",
  "hsl(24 30% 56%)",
  "hsl(38 28% 62%)",
  "hsl(40 12% 52%)",
  "hsl(38 9% 26%)",
];

const SAMPLE = [
  { range: "0–20", count: 18, fill: FILLS[0] },
  { range: "20–40", count: 46, fill: FILLS[1] },
  { range: "40–60", count: 132, fill: FILLS[2] },
  { range: "60–80", count: 348, fill: FILLS[3] },
  { range: "80–100", count: 512, fill: FILLS[4] },
];

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-sm border border-border bg-popover px-3 py-2 text-[11px] shadow-sm">
      <div className="text-muted-foreground">Confidence {label}</div>
      <div className="mt-0.5 font-medium text-foreground">{payload[0].value} decisions</div>
    </div>
  );
}

export function bucketsFrom(decisions) {
  if (!decisions?.length) return null;
  const buckets = [0, 0, 0, 0, 0];
  for (const d of decisions) {
    const i = Math.min(4, Math.max(0, Math.floor((Number(d.confidence) || 0) / 20)));
    buckets[i] += 1;
  }
  return ["0–20", "20–40", "40–60", "60–80", "80–100"].map((range, i) => ({
    range,
    count: buckets[i],
    fill: FILLS[i],
  }));
}

export default function ConfidenceChart({ buckets, sampleSize }) {
  const data = buckets || SAMPLE;
  const n = sampleSize ?? data.reduce((a, b) => a + b.count, 0);

  return (
    <div className="rounded-sm border border-border bg-card p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <div className="tc-label">Confidence distribution</div>
          <div className="mt-1.5 text-[12.5px] text-muted-foreground">Score computed from six weighted factors</div>
        </div>
        <span className="tc-mono shrink-0 text-[11px] text-muted-foreground">n={n}</span>
      </div>
      <div className="mt-5 h-[176px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -22 }} barCategoryGap="28%">
            <XAxis dataKey="range" tickLine={false} axisLine={false} tick={{ fill: "hsl(36 8% 45%)", fontSize: 10 }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fill: "hsl(36 8% 50%)", fontSize: 10 }} />
            <Tooltip cursor={{ fill: "hsl(38 20% 88% / 0.7)" }} content={<Tip />} />
            <Bar dataKey="count" radius={[2, 2, 0, 0]}>
              {data.map((b) => (
                <Cell key={b.range} fill={b.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}