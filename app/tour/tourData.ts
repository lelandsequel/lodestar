// Guided-tour data — derive the walkthrough's plain props from one real run.
//
// The tour walks ONE real request all the way down the pipeline, showing the
// ACTUAL engine output at each stage. This file is the pure mapping layer (the
// same discipline as derive.ts): it takes an already-computed PipelineResult +
// the whole-corpus run and flattens them into a flat, already-plain shape the
// tour view renders top-down. No engine call here — the page computes the run in
// the same isomorphic engine the browser uses and hands the result in.
//
// Engine vocabulary (STRATA / Agility / LUNA) is allowed in tour COPY — the tour
// is the one place that names the parts. The numbers below are engine-true. 🐦‍⬛ + 🔑

import type { PipelineResult, CorpusRun, ClusterRecord } from "../engine";

// ── Humanizers (shared shape with derive.ts; the tour stays plain on the glass) ─
const AREA_LABEL: Record<string, string> = {
  billing: "Billing", onboarding: "Onboarding", reporting_analytics: "Reporting & analytics",
  notifications: "Notifications", access_security: "Access & security", search: "Search",
  integrations_api: "Integrations / API", mobile_app: "Mobile app", admin_console: "Admin console",
  data_export: "Data export",
};
const PERSONA_LABEL: Record<string, string> = {
  end_customer: "End customer", account_admin: "Account admin", finance_team: "Finance team",
  support_agent: "Support agent", developer_partner: "Developer / partner", internal_operator: "Internal operator",
};
const INTENT_LABEL: Record<string, string> = {
  add_capability: "Add a capability", enable_capability: "Enable a capability",
  improve_performance: "Improve performance", fix_defect: "Fix a defect", enhance: "Enhance",
};
const titleize = (s: string | null | undefined) =>
  !s ? "—" : String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const num = (n: unknown) => (n == null ? "—" : Number(n).toLocaleString());
const short = (h: string, n = 12) => (h ? `${h.slice(0, n)}…` : "—");

export interface GroundSlot { label: string; value: string; from: "typed" | "read" }
export interface ClusterMember { id: string; text: string; role: "primary" | "duplicate"; self: boolean }
export interface ClusterEdge { a: string; b: string; overlap: string; shared: string[] }
export interface ScoreFactor { label: string; value: string; note?: string }
export interface ReceiptField { k: string; full: string; shortened: string }

/** The full flattened shape the 7-step tour renders. */
export interface TourData {
  // the spine request
  request: { id: string; text: string };

  // corpus framing (the problem step, made concrete from the real run)
  corpus: { total: number; scored: number; review: number; refused: number; dupClusters: number; held: number };

  // verdict + headline score
  verdict: { label: string; klass: "scored" | "review" | "refuse" };
  score: number | null;

  // STAGE 2 — ground
  ground: {
    intent: string;
    slots: GroundSlot[];
    concepts: string[];
    requestFingerprint: ReceiptField;
  };

  // STAGE 3 — dedup
  dedup: {
    inCluster: boolean;
    clusterId: string;
    density: number;
    role: "primary" | "duplicate";
    sharedConcepts: string[];
    members: ClusterMember[];
    edges: ClusterEdge[];
    line: string;
  };

  // STAGE 4 — prioritize (Agility)
  prioritize: {
    formula: string;
    factors: ScoreFactor[];
    raw: string;
  };

  // STAGE 5 — attest (the receipt)
  receipt: {
    fields: ReceiptField[];
    payloadHash: ReceiptField;
    receiptHash: ReceiptField;
  };

  // STAGE 6 — LUNA (the chain)
  ledger: {
    verdict: string;
    ok: boolean;
    entries: number;
    seq: number | null;
    entrySha: ReceiptField;
    head: ReceiptField;
  };
}

function field(k: string, full: string): ReceiptField {
  return { k, full, shortened: short(full) };
}

export function buildTourData(spine: PipelineResult, run: CorpusRun): TourData {
  const g = spine.grounding;
  const slots = g.slots;
  const b = spine.breakdown;

  // Which slots came from the typed intake form vs were read from the sentence.
  // For the spine we know the form supplied these; regulatory + intent are derived.
  const TYPED = new Set([
    "product_area", "persona", "customer_segment", "urgency",
    "impact_band", "effort_band", "reach_users_per_quarter",
    "delivery_confidence", "value_confidence",
  ]);
  const slotRow = (key: string, label: string, value: string): GroundSlot => ({
    label, value, from: TYPED.has(key) ? "typed" : "read",
  });

  const groundSlots: GroundSlot[] = [
    slotRow("intent", "Intent", INTENT_LABEL[g.intent] ?? titleize(g.intent)),
    slotRow("product_area", "Product area", AREA_LABEL[String(slots.product_area)] ?? titleize(slots.product_area as string)),
    slotRow("persona", "Who it serves", PERSONA_LABEL[String(slots.persona)] ?? titleize(slots.persona as string)),
    slotRow("customer_segment", "Segment", titleize(slots.customer_segment as string)),
    slotRow("urgency", "Urgency", titleize(slots.urgency as string)),
    slotRow("impact_band", "Impact", titleize(slots.impact_band as string)),
    slotRow("effort_band", "Effort", (slots.effort_band as string)?.toUpperCase?.() ?? "—"),
    slotRow("reach_users_per_quarter", "Reach / quarter", num(slots.reach_users_per_quarter)),
    slotRow("regulatory_flag", "Regulatory", slots.regulatory_flag === "regulatory" ? "Flagged" : "None"),
  ];
  // The `intent` row is derived, not typed — mark it as read.
  groundSlots[0].from = "read";

  // Find the spine's cluster record + map every member to its real request text.
  const cluster: ClusterRecord | undefined = run.clusters.find((c) => c.members.includes(spine.request_id));
  const byId = new Map(run.results.map((r) => [r.request_id, r.grounding.text]));
  const members: ClusterMember[] = (cluster?.members ?? [spine.request_id]).map((id) => ({
    id,
    text: byId.get(id) ?? "",
    role: id === cluster?.primary ? "primary" : "duplicate",
    self: id === spine.request_id,
  }));
  const edges: ClusterEdge[] = (cluster?.evidence ?? []).map((e) => ({
    a: e.a, b: e.b,
    overlap: `${Math.round(e.overlap * 100)}%`,
    shared: e.sharedConcepts,
  }));
  const density = spine.cluster.density ?? 1;
  const role = spine.cluster.duplicate_status === "primary" ? "primary" : "duplicate";
  const dupLine =
    density > 1
      ? `This is the ${members.findIndex((m) => m.self) + 1} of ${density} ways the same ask was filed. It parks behind one primary instead of competing as ${density} separate line items.`
      : "No duplicate found — this reads as a distinct request.";

  // Score factors — the Agility breakdown, plain-labelled, engine-true.
  const factors: ScoreFactor[] = b
    ? [
        { label: "Reach", value: String(b.metrics.reach_score), note: `√(${num(b.factors.reach_users_per_quarter)} users)` },
        { label: "Impact", value: String(b.metrics.impact_score), note: `${titleize(b.factors.impact_band as string)} × ${b.factors.customer_segment} segment` },
        { label: "Effort", value: `${b.metrics.effort_score} wk`, note: `${(b.factors.effort_band as string)?.toUpperCase?.()} build` },
        { label: "Confidence", value: String(b.metrics.confidence_score), note: `delivery ${b.factors.delivery_confidence} × value ${b.factors.value_confidence}` },
        { label: "Urgency ×", value: String(b.factors.urgency_weight), note: titleize(b.factors.urgency as string) },
      ]
    : [];

  return {
    request: { id: spine.request_id, text: g.text },

    corpus: {
      total: run.stats.total,
      scored: run.stats.scored,
      review: run.stats.review,
      refused: run.stats.refused,
      dupClusters: run.stats.duplicateClusters,
      held: run.stats.duplicatesHeld,
    },

    verdict: {
      label: spine.status === "SCORED" ? "Scored" : spine.status === "REVIEW" ? "Needs review" : "Can't score yet",
      klass: spine.status === "SCORED" ? "scored" : spine.status === "REVIEW" ? "review" : "refuse",
    },
    score: spine.score,

    ground: {
      intent: INTENT_LABEL[g.intent] ?? titleize(g.intent),
      slots: groundSlots,
      concepts: g.keyConcepts,
      requestFingerprint: field("request fingerprint", g.requestFingerprint),
    },

    dedup: {
      inCluster: density > 1,
      clusterId: spine.cluster.cluster_id ?? "—",
      density,
      role,
      sharedConcepts: cluster?.sharedConcepts ?? [],
      members,
      edges,
      line: dupLine,
    },

    prioritize: {
      formula: b?.formula ?? "—",
      factors,
      raw: b ? String(b.priorityRaw) : "—",
    },

    receipt: {
      fields: [
        field("model fingerprint", spine.receipt.modelFingerprint),
        field("request fingerprint", spine.receipt.requestFingerprint),
      ],
      payloadHash: field("payload sha", spine.receipt.payloadHash),
      receiptHash: field("receipt sha", spine.receipt.receiptHash),
    },

    ledger: {
      verdict: run.verify.verdict,
      ok: run.verify.ok,
      entries: run.verify.entries_total,
      seq: spine.ledgerEntry?.seq ?? null,
      entrySha: field("this entry's sha", spine.ledgerEntry?.sha ?? ""),
      head: field("chain head", run.verify.head ?? ""),
    },
  };
}
