export function Image({ fittingType: _fittingType, ...props }) {
  return <img loading="lazy" decoding="async" {...props} />;
}
