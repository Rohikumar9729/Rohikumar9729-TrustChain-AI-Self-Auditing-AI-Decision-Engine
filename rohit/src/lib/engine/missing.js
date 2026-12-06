// Requirements-based missing information detection.

export function detectMissing({ claims, sources, conflicts, domain }) {
  const attributesPresent = new Set(claims.map((c) => c.attribute));
  const categoriesPresent = new Set(sources.map((s) => s.category));
  const critical = [];
  const optional = [];

  for (const req of domain.required_attributes || []) {
    if (!attributesPresent.has(req.attribute)) {
      const item = {
        kind: "attribute",
        key: req.attribute,
        label: req.label,
        critical: !!req.critical,
        reason: "No evidence extracted for a required attribute",
      };
      (req.critical ? critical : optional).push(item);
    }
  }

  for (const req of domain.required_source_categories || []) {
    if (!categoriesPresent.has(req.category)) {
      const item = {
        kind: "source_category",
        key: req.category,
        label: req.label,
        critical: !!req.critical,
        reason: "Required document type not present in the case",
      };
      (req.critical ? critical : optional).push(item);
    }
  }

  const verifiedSources = sources.filter((s) => s.verification_status === "verified");
  if (sources.length > 0 && verifiedSources.length === 0) {
    optional.push({
      kind: "verification",
      key: "independent_verification",
      label: "Independent verification",
      critical: false,
      reason: "No source in this case is independently verified",
    });
  }

  const failed = sources.filter((s) => s.extraction_status === "failed");
  for (const s of failed) {
    critical.push({
      kind: "extraction_failure",
      key: s.source_id,
      label: s.filename || s.source_id,
      critical: true,
      reason: "Document could not be parsed; content is missing from the evidence base",
    });
  }

  const ambiguous = claims.filter((c) => (c.extraction_confidence ?? 1) < 0.6);
  if (ambiguous.length) {
    optional.push({
      kind: "ambiguous_extraction",
      key: "low_extraction_confidence",
      label: `${ambiguous.length} low-confidence extraction(s)`,
      critical: false,
      reason: "Extraction confidence below 0.6 for some claims",
    });
  }

  const openCriticalConflicts = conflicts.filter(
    (c) => c.severity === "CRITICAL" && c.resolution_status === "open"
  );

  const totalRequired = (domain.required_attributes?.length || 0) + (domain.required_source_categories?.length || 0);
  const satisfied =
    (domain.required_attributes || []).filter((r) => attributesPresent.has(r.attribute)).length +
    (domain.required_source_categories || []).filter((r) => categoriesPresent.has(r.category)).length;

  return {
    critical,
    optional,
    completeness: totalRequired ? satisfied / totalRequired : 0,
    open_critical_conflicts: openCriticalConflicts.length,
    ambiguous_count: ambiguous.length,
  };
}

export function buildUncertainty({ claims, sources, conflicts, missing, calibration }) {
  const meanExtraction = claims.length
    ? claims.reduce((a, c) => a + (c.extraction_confidence ?? 0.7), 0) / claims.length
    : 0;
  const unverified = sources.filter((s) => s.verification_status !== "verified").length;
  const openConflicts = conflicts.filter((c) => c.resolution_status === "open");
  const criticalOpen = openConflicts.filter((c) => c.severity === "CRITICAL").length;

  const data = Math.min(1, missing.critical.length * 0.35 + (1 - missing.completeness) * 0.4);
  const source = sources.length ? Math.min(1, unverified / sources.length) : 1;
  const extraction = Math.min(1, 1 - meanExtraction);
  const conflict = Math.min(1, criticalOpen * 0.5 + openConflicts.length * 0.08);
  const model = calibration?.active ? Math.min(0.6, calibration.ece ?? 0.15) : 0.35;
  const policy = 0;

  const parts = [
    { key: "data", label: "Data uncertainty", value: round(data) },
    { key: "source", label: "Source uncertainty", value: round(source) },
    { key: "extraction", label: "Extraction uncertainty", value: round(extraction) },
    { key: "conflict", label: "Conflict uncertainty", value: round(conflict) },
    { key: "model", label: "Model uncertainty", value: round(model) },
    { key: "policy", label: "Policy uncertainty", value: round(policy) },
  ];
  const total = parts.reduce((a, p) => a + p.value, 0) / parts.length;
  return { parts, total: round(total), measurable: true };
}

function round(v) {
  return Math.round(v * 1000) / 1000;
}