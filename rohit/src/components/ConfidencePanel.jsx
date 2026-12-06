export default function ConfidencePanel({ confidence }) {
  if (!confidence) return null;
  const factors = confidence.factors || [];
  const caps = confidence.caps || [];

  return (
    <div>
      <div className="flex items-start justify-between">
        <div>
          <div className="tc-display text-[40px] leading-none">{confidence.score}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">composite confidence / 100</div>
        </div>
        <div className="text-right">
          <div className="tc-mono text-[11px] text-muted-foreground">raw {confidence.raw_score}</div>
          {confidence.calibrated_probability !== null && confidence.calibrated_probability !== undefined ? (
            <div className="mt-1 text-[11px] text-info">
              calibrated {(confidence.calibrated_probability * 100).toFixed(1)}%
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {factors.map((f) => (
          <div key={f.key}>
            <div className="flex items-baseline justify-between text-[11px]">
              <span className="text-foreground/85">
                {f.label}
                <span className="ml-1.5 tc-mono text-[10px] text-muted-foreground">w={f.weight}</span>
              </span>
              <span className="tc-mono text-[10px] text-muted-foreground">+{f.contribution.toFixed(1)}</span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary/75"
                style={{ width: Math.max(2, Math.round(f.value * 100)) + "%" }}
              />
            </div>
          </div>
        ))}
      </div>

      {caps.length > 0 && (
        <div className="mt-4 space-y-1.5">
          <div className="tc-label">Constraints</div>
          {caps.map((cap) => (
            <div
              key={cap.code}
              className="flex items-center justify-between gap-2 rounded-sm bg-warn-soft px-2.5 py-1.5 text-[11px] text-warn"
            >
              <span className="tc-mono">{cap.code}</span>
              <span className="tc-mono">cap {cap.cap}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}