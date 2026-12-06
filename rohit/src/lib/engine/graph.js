// Evidence graph construction. The same shape is used by the Neo4j-style
// traversal view and by the lineage / impact queries in the UI.

export function buildGraph({ kase, sources, claims, conflicts, policyEvaluations, decision }) {
  const nodes = [];
  const edges = [];
  const add = (n) => nodes.push(n);

  add({ id: `case:${kase.id}`, type: "DecisionCase", label: kase.case_number, sub: kase.title });

  for (const s of sources) {
    add({
      id: `src:${s.source_id}`,
      type: "Source",
      label: s.filename || s.source_id,
      sub: `${s.category} · ${s.verification_status}`,
      meta: { reliability: s.reliability, hash: s.content_hash },
    });
  }

  for (const c of claims) {
    add({
      id: `clm:${c.claim_id}`,
      type: "Claim",
      label: `${c.attribute} = ${c.value}`,
      sub: `${c.source_id} · conf ${Math.round((c.extraction_confidence ?? 0) * 100)}%`,
    });
    edges.push({ from: `clm:${c.claim_id}`, to: `src:${c.source_id}`, type: "EXTRACTED_FROM" });
    edges.push({ from: `clm:${c.claim_id}`, to: `case:${kase.id}`, type: "USED_IN" });
    if (c.subject) {
      const entId = `ent:${c.subject}`;
      if (!nodes.some((n) => n.id === entId)) add({ id: entId, type: "Entity", label: c.subject });
      edges.push({ from: `clm:${c.claim_id}`, to: entId, type: "APPLIES_TO" });
    }
  }

  for (const cf of conflicts) {
    if (cf.claim_ids?.length >= 2) {
      for (let i = 1; i < cf.claim_ids.length; i++) {
        edges.push({
          from: `clm:${cf.claim_ids[0]}`,
          to: `clm:${cf.claim_ids[i]}`,
          type: "CONTRADICTS",
          meta: { severity: cf.severity, conflict_id: cf.conflict_id },
        });
      }
    }
  }

  for (const p of policyEvaluations) {
    const id = `pol:${p.policy_key}`;
    if (!nodes.some((n) => n.id === id)) add({ id, type: "Policy", label: p.name, sub: p.result });
    for (const ref of p.evidence_refs || []) {
      edges.push({ from: id, to: `clm:${ref}`, type: "VALIDATED_BY" });
    }
    if (p.result === "FAIL") edges.push({ from: id, to: `dec:${decision?.decision_id || "new"}`, type: "VIOLATES" });
  }

  if (decision) {
    add({
      id: `dec:${decision.decision_id}`,
      type: "Decision",
      label: decision.decision_code,
      sub: `confidence ${decision.confidence}`,
    });
    for (const c of claims) edges.push({ from: `clm:${c.claim_id}`, to: `dec:${decision.decision_id}`, type: "PRODUCED" });
    for (const p of policyEvaluations) {
      edges.push({ from: `pol:${p.policy_key}`, to: `dec:${decision.decision_id}`, type: "VALIDATED_BY" });
    }
  }

  return { nodes, edges };
}

export function lineageFor(graph, claimId) {
  const seen = new Set();
  const out = [];
  const walk = (id) => {
    for (const e of edgesFrom(graph, id)) {
      if (seen.has(e.to)) continue;
      seen.add(e.to);
      const node = graph.nodes.find((n) => n.id === e.to);
      if (node) out.push({ ...node, via: e.type });
      if (e.type === "EXTRACTED_FROM" || e.type === "DERIVED_FROM") walk(e.to);
    }
  };
  walk(`clm:${claimId}`);
  return out;
}

function edgesFrom(graph, id) {
  return (graph.edges || []).filter((e) => e.from === id);
}

export function evidencePath({ graph, decisionId }) {
  return (graph.edges || []).filter((e) => e.to === `dec:${decisionId}` || e.type === "PRODUCED");
}