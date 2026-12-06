// Learning-side server functions: outcomes, attribution, calibration, drift,
// simulation and human review. Nothing here weakens a policy automatically.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { verifyChain } from "@/lib/engine/canonical";
import { attributeErrors } from "@/lib/engine/attribution";
import { applyModel, fitIsotonic, fitPlatt, metrics, MIN_SAMPLES } from "@/lib/engine/calibration";
import { counterfactualScenarios } from "@/lib/engine/counterfactual";
import { ksTest, levelFor, psi } from "@/lib/engine/drift";
import { runPipeline } from "@/lib/engine/pipeline";
import { activeCalibrator, loadBundle } from "@/lib/server-fns";
import { getDatabase } from "@/lib/database.server";

const page = (x) => (Array.isArray(x) ? x : x?.items || []);

export const recordOutcome = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      decision_id: z.string().min(1),
      actual_result: z.enum(["favorable", "adverse", "inconclusive"]),
      classification: z.string().max(120).optional(),
      reliability: z.number().min(0).max(1).optional(),
      note: z.string().max(2000).optional(),
      source_ref: z.string().max(200).optional(),
    })
  )
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const decision = await db.entities.Decision.get(data.decision_id);
    const prior = page(await db.entities.Outcome.filter({ decision_id: data.decision_id }, { limit: 50 }));

    const record = await db.entities.Outcome.create({
      decision_id: data.decision_id,
      case_id: decision.case_id,
      actual_result: data.actual_result,
      classification: data.classification || "",
      reliability: data.reliability ?? 0.8,
      note: data.note || "",
      source_ref: data.source_ref || "",
      observed_at: new Date().toISOString(),
    });

    await db.entities.Decision.update(data.decision_id, { outcome_status: data.actual_result });
    return { id: record.id, sequence: prior.length + 1 };
  });

export const attributeDecisionErrors = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ decision_id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const decision = await db.entities.Decision.get(data.decision_id);
    const outcomes = page(await db.entities.Outcome.filter({ decision_id: data.decision_id }, { limit: 20 }));
    if (!outcomes.length) return { error: "Record an outcome before attributing errors." };

    const { sources, claims } = await loadBundle(db, decision.case_id);
    const findings = attributeErrors({
      decision,
      trace: { ...decision.trace, calibration_ece: decision.trace?.confidence?.calibration_applied ? 0.05 : null },
      outcome: outcomes[0],
      claims,
      sources,
    });

    await db.entities.ErrorAttribution.deleteMany({ decision_id: data.decision_id });
    const created = await db.entities.ErrorAttribution.bulkCreate(
      findings.map((f) => ({ ...f, decision_id: data.decision_id, case_id: decision.case_id }))
    );
    return { count: created.length, findings };
  });

export const trainCalibration = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ method: z.enum(["auto", "platt", "isotonic"]).optional() }))
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const decisions = page(await db.entities.Decision.list({ sort: "created_date", limit: 500 }));
    const labeled = decisions
      .filter((d) => d.outcome_status === "favorable" || d.outcome_status === "adverse")
      .map((d) => ({
        p: Math.max(0.01, Math.min(0.99, Number(d.confidence || 0) / 100)),
        y: d.outcome_status === "favorable" ? 1 : 0,
        at: d.created_date,
      }))
      .sort((a, b) => String(a.at).localeCompare(String(b.at)));

    if (labeled.length < MIN_SAMPLES) {
      return {
        insufficient: true,
        n: labeled.length,
        required: MIN_SAMPLES,
        message: `Only ${labeled.length} labelled decision(s). At least ${MIN_SAMPLES} are needed before fitting a calibration model.`,
      };
    }

    const splitAt = Math.floor(labeled.length * 0.7);
    const train = labeled.slice(0, splitAt);
    const evalSet = labeled.slice(splitAt);

    const plattParams = fitPlatt(train);
    const isotonicParams = { breakpoints: fitIsotonic(train) };

    const candidates = [
      { method: "identity", params: {}, apply: (p) => p },
      { method: "platt", params: plattParams, apply: (p) => applyModel({ method: "platt", params: plattParams }, p) },
      {
        method: "isotonic",
        params: isotonicParams,
        apply: (p) => applyModel({ method: "isotonic", params: isotonicParams }, p),
      },
    ].filter((c) => data.method === "auto" || !data.method || c.method === data.method);

    const scored = candidates.map((c) => ({
      ...c,
      metrics: metrics(evalSet.map((s) => ({ p: c.apply(s.p), y: s.y }))),
      baseline: metrics(evalSet.map((s) => ({ p: s.p, y: s.y }))),
    }));

    const best = scored.reduce((a, b) => ((a.metrics?.brier ?? 9) <= (b.metrics?.brier ?? 9) ? a : b));

    const existing = page(await db.entities.CalibrationModel.list({ sort: "-created_date", limit: 100 }));
    const version = `cal-v${existing.length + 1}`;
    const current = existing.find((m) => m.status === "active");

    const improved = !current || (best.metrics?.brier ?? 9) <= (current.metrics?.brier ?? 9);
    const status = improved ? "active" : "candidate";

    if (improved && current) {
      await db.entities.CalibrationModel.update(current.id, { status: "rolled_back" });
    }

    const record = await db.entities.CalibrationModel.create({
      version,
      method: best.method,
      status,
      domain_id: "insurance_claim",
      sample_size: labeled.length,
      metrics: {
        ...best.metrics,
        baseline: best.baseline,
        train_size: train.length,
        eval_size: evalSet.length,
        comparison: scored.map((s) => ({ method: s.method, brier: s.metrics?.brier, ece: s.metrics?.ece })),
      },
      params: best.params,
      train_window: `${train[0]?.at || ""} → ${train[train.length - 1]?.at || ""}`,
      eval_window: `${evalSet[0]?.at || ""} → ${evalSet[evalSet.length - 1]?.at || ""}`,
      notes: improved
        ? "Promoted: held-out Brier score is at least as good as the model it replaces."
        : "Held as candidate: no measurable improvement on held-out data.",
    });

    return {
      insufficient: false,
      version,
      method: best.method,
      status,
      metrics: best.metrics,
      baseline: best.baseline,
      comparison: scored.map((s) => ({ method: s.method, brier: s.metrics?.brier, ece: s.metrics?.ece })),
    };
  });

export const rollbackCalibration = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ model_id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const models = page(await db.entities.CalibrationModel.list({ sort: "-created_date", limit: 100 }));
    const active = models.find((m) => m.status === "active");
    if (active) await db.entities.CalibrationModel.update(active.id, { status: "rolled_back" });
    await db.entities.CalibrationModel.update(data.model_id, { status: "active" });
    return { active: data.model_id };
  });

export const computeDrift = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const db = getDatabase();
    const decisions = page(await db.entities.Decision.list({ sort: "created_date", limit: 500 }));
    if (decisions.length < 10) {
      return { insufficient: true, n: decisions.length, message: "At least 10 decisions are needed to compare windows." };
    }
    const mid = Math.floor(decisions.length / 2);
    const ref = decisions.slice(0, mid);
    const cur = decisions.slice(mid);

    const refConf = ref.map((d) => Number(d.confidence || 0));
    const curConf = cur.map((d) => Number(d.confidence || 0));
    const psiValue = psi(refConf, curConf) ?? 0;
    const ks = ksTest(refConf, curConf) || { statistic: 0, p_value: 1 };

    const rate = (list) => {
      const labeled = list.filter((d) => d.outcome_status === "favorable" || d.outcome_status === "adverse");
      if (!labeled.length) return null;
      return labeled.filter((d) => d.outcome_status === "favorable").length / labeled.length;
    };
    const refRate = rate(ref);
    const curRate = rate(cur);

    const events = [
      {
        signal: "Confidence distribution",
        metric: "PSI",
        value: psiValue,
        threshold: 0.25,
        level: levelFor(psiValue, "PSI"),
        window_label: `first ${mid} vs last ${decisions.length - mid}`,
        note: "Compares the shape of the confidence score distribution between windows.",
      },
      {
        signal: "Confidence distribution",
        metric: "KS",
        value: ks.statistic,
        threshold: 0.05,
        level: levelFor(ks.p_value, "KS_P"),
        window_label: `first ${mid} vs last ${decisions.length - mid}`,
        note: `Two-sample KS p-value ${ks.p_value}.`,
      },
    ];

    if (refRate !== null && curRate !== null) {
      const delta = Math.abs(curRate - refRate);
      events.push({
        signal: "Outcome rate",
        metric: "RATE_DELTA",
        value: Math.round(delta * 10000) / 10000,
        threshold: 0.1,
        level: delta >= 0.2 ? "alert" : delta >= 0.1 ? "watch" : "stable",
        window_label: "favorable rate, first vs second window",
        note: `${Math.round(refRate * 100)}% → ${Math.round(curRate * 100)}% favorable.`,
      });
    }

    await db.entities.DriftEvent.deleteMany({});
    const created = await db.entities.DriftEvent.bulkCreate(events);
    return { events: created };
  });

export const runSimulation = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      decision_id: z.string().min(1),
      kind: z.enum(["counterfactual", "what_if"]),
      label: z.string().max(200).optional(),
      assumptions: z.record(z.string(), z.any()).optional(),
    })
  )
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const decision = await db.entities.Decision.get(data.decision_id);
    const { kase, sources, claims, policies } = await loadBundle(db, decision.case_id);
    const calibration = await activeCalibrator(db);
    const now = new Date().toISOString();
    const base = decision.trace;

    let scenarios = counterfactualScenarios({ kase, sources, claims, policies, now, calibration, base });

    if (data.kind === "what_if" && data.assumptions && Object.keys(data.assumptions).length) {
      const out = runPipeline({
        kase,
        sources,
        claims,
        policies,
        now,
        overrides: data.assumptions,
        calibration,
      });
      scenarios = [
        {
          scenario_id: "WHAT_IF_CUSTOM",
          description: data.label || "Custom what-if scenario",
          assumptions: data.assumptions,
          predicted_decision: out.decision.decision_code,
          confidence: out.confidence.score,
          delta_confidence: out.confidence.score - (base?.confidence?.score ?? 0),
          changed: out.decision.decision_code !== base?.decision?.decision_code,
          reason_codes: out.decision.reason_codes,
          policy_changes: [],
          caps: out.confidence.caps,
        },
        ...scenarios,
      ];
    }

    const record = await db.entities.Simulation.create({
      kind: data.kind,
      base_decision_id: data.decision_id,
      case_id: decision.case_id,
      label: data.label || (data.kind === "counterfactual" ? "Counterfactual analysis" : "What-if simulation"),
      assumptions: data.assumptions || {},
      scenarios,
      note: "Simulated only. These outcomes are not historical records and are not causal proof.",
    });

    return { id: record.id, scenarios };
  });

export const submitReview = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      decision_id: z.string().min(1),
      action: z.enum(["APPROVE", "REJECT", "REQUEST_MORE_INFORMATION", "ESCALATE"]),
      comments: z.string().max(2000).optional(),
      reason: z.string().max(500).optional(),
      evidence_refs: z.array(z.string()).max(50).optional(),
    })
  )
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const decision = await db.entities.Decision.get(data.decision_id);
    const revised =
      data.action === "APPROVE" ? "APPROVE" : data.action === "REJECT" ? "REJECT" : decision.decision_code;

    const review = await db.entities.HumanReview.create({
      decision_id: data.decision_id,
      case_id: decision.case_id,
      reviewer_name: context.user?.full_name || context.user?.email || "Reviewer",
      reason: data.reason || "Routed for human confirmation",
      action: data.action,
      revised_decision: revised,
      comments: data.comments || "",
      evidence_refs: data.evidence_refs || [],
      reviewed_at: new Date().toISOString(),
    });

    await db.entities.Decision.update(data.decision_id, { review_status: "reviewed" });
    return { id: review.id, revised_decision: revised, original_decision: decision.decision_code };
  });

export const verifyAuditTrail = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ decision_id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const db = getDatabase();
    const events = page(await db.entities.AuditEvent.filter({ decision_id: data.decision_id }, { limit: 200 }));
    const result = await verifyChain(events);
    return result;
  });