// Triage board — derive the ranked board view from a whole-corpus run.
//
// SHOW RESULTS FIRST: this maps the engine's CorpusRun (ranking + clusters +
// results + stats) into a flat, already-plain shape the triage view renders
// top-down — a board of rows, each led by its priority_score and a tier, with
// near-duplicates COLLAPSED into one row ("N requests · cluster"). The honest
// REVIEW / REFUSE items are a separate list (no score — that's the point).
//
// No engine call here — pure mapping over an already-computed run. The engine's
// vocabulary (formula, fingerprints, cluster evidence, hashes) is carried in the
// per-row receipt detail; the row lead stays human. 🐦‍⬛ + 🔑

import type { CorpusRun, PipelineResult, ClusterRecord, RawRequest } from "./engine";

// ── Humanizing maps (shared shape with the intake screen's derive) ───────────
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
const TEAM_LABEL: Record<string, string> = {
  sales: "Sales", customer_success: "Customer success", support: "Support",
  product: "Product", compliance: "Compliance", partnerships: "Partnerships",
};
const titleize = (s: string | null | undefined) =>
  !s ? "—" : String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const areaLabel = (s: unknown) => AREA_LABEL[String(s)] ?? titleize(s as string);
const personaLabel = (s: unknown) => PERSONA_LABEL[String(s)] ?? titleize(s as string);
const teamLabel = (s: unknown) => (s == null ? "—" : TEAM_LABEL[String(s)] ?? titleize(s as string));

// ── Tier — a display LENS over the real priority_score, not a second score ───
// The number leads; the tier is a humane bucket so the board reads like a plan
// (Now / Next / Later / Backlog) without inventing anything. Pure function of the
// engine's score; thresholds are disclosed in the page's "how the board works".
export type Tier = "now" | "next" | "later" | "backlog";
export const TIER_LABEL: Record<Tier, string> = { now: "Now", next: "Next", later: "Later", backlog: "Backlog" };
export function tierFor(score: number): Tier {
  if (score >= 70) return "now";
  if (score >= 55) return "next";
  if (score >= 40) return "later";
  return "backlog";
}

/** A short, human one-line title for a request, distilled from its raw text. */
function summarize(text: string): string {
  const t = text.trim().replace(/\s+/g, " ");
  // First sentence, capped — the raw text is the source of truth (kept on the row).
  const firstSentence = t.split(/(?<=[.!?])\s/)[0];
  const pick = firstSentence.length >= 24 ? firstSentence : t;
  return pick.length > 96 ? pick.slice(0, 95).trimEnd() + "…" : pick.replace(/\.$/, "");
}

// ── Public derived shapes ────────────────────────────────────────────────────

export interface DupMember {
  request_id: string;
  title: string;
  team: string;
  score: number | null;
  role: "primary" | "duplicate";
  /** The engine's call for this member: keep (primary) or hold (duplicate). */
  roleLabel: string;
}

export interface ReceiptView {
  receiptHash: string;
  payloadHash: string;
  requestFingerprint: string;
  modelFingerprint: string;
  ledgerSha: string | null;
}

export interface BoardRow {
  /** Stable key — the representative request id (cluster lead or singleton). */
  key: string;
  request_id: string;
  title: string;
  rawText: string;
  team: string;

  // lead
  score: number;
  tier: Tier;
  tierLabel: string;

  // grounding, humanized
  area: string;
  persona: string;
  segment: string;
  urgency: string;
  impact: string;
  effort: string;
  reachLabel: string;
  regulatory: boolean;

  // duplicate collapse
  isCluster: boolean;
  clusterSize: number;
  clusterId: string | null;
  /** Concepts that made the cluster the same meaning (for the dup evidence). */
  sharedConcepts: string[];
  members: DupMember[];
  heldCount: number; // duplicates parked behind the primary

  // the "how it scored" receipt detail (reachable, not forced)
  factors: { label: string; value: string }[];
  formula: string;
  priorityRaw: string;
  receipt: ReceiptView;
}

export interface HeldItem {
  request_id: string;
  title: string;
  team: string;
  status: "REVIEW" | "REFUSE";
  verdictClass: "review" | "refuse";
  verdictLabel: string;
  reason: string; // the lead human reason
  gaps: { field: string; kind: string; detail: string }[];
  recovery: string[];
  area: string | null;
  receipt: ReceiptView;
}

export interface TriageView {
  rows: BoardRow[]; // ranked, dups collapsed
  held: HeldItem[]; // REVIEW + REFUSE, no score
  stats: {
    total: number;
    scored: number;
    review: number;
    refused: number;
    duplicateClusters: number;
    duplicatesHeld: number;
    boardRows: number; // collapsed, scored rows on the board
  };
  ledger: { verdict: string; entries: number; head: string | null };
  modelFingerprint: string;
}

// ── Mapping helpers ──────────────────────────────────────────────────────────

function receiptOf(r: PipelineResult): ReceiptView {
  return {
    receiptHash: r.receipt.receiptHash,
    payloadHash: r.receipt.payloadHash,
    requestFingerprint: r.receipt.requestFingerprint,
    modelFingerprint: r.receipt.modelFingerprint,
    ledgerSha: r.ledgerEntry?.sha ?? null,
  };
}

function factorsOf(r: PipelineResult): { label: string; value: string }[] {
  if (!r.breakdown) return [];
  const m = r.breakdown.metrics;
  const f = r.breakdown.factors;
  return [
    { label: "Reach score", value: String(m.reach_score) },
    { label: "Impact score", value: String(m.impact_score) },
    { label: "Effort (wks)", value: String(m.effort_score) },
    { label: "Confidence", value: String(m.confidence_score) },
    { label: "Urgency ×", value: String(f.urgency_weight) },
    { label: "Raw priority", value: String(r.breakdown.priorityRaw) },
  ];
}

function memberRow(r: PipelineResult, raw: RawRequest | undefined): DupMember {
  const role = r.cluster.duplicate_status === "primary" ? "primary" : "duplicate";
  return {
    request_id: r.request_id,
    title: summarize(raw?.text ?? r.grounding.text ?? r.request_id),
    team: teamLabel(raw?.submitting_team),
    score: r.score,
    role,
    roleLabel: role === "primary" ? "keep" : "hold as dup",
  };
}

/**
 * Build the triage board view from a whole-corpus run.
 *
 * Collapse: each duplicate CLUSTER becomes ONE board row, represented by its
 * highest-scoring member (the strongest priority signal in the set) — so the
 * board still ranks by the real priority_score and never buries the top item.
 * The row carries every member (with the engine's keep/hold roles) behind the
 * expand, so nothing is hidden — the dedup is visible, not silent.
 *
 * @param run    runWholeCorpus() output (the real engine, deterministic)
 * @param corpus the raw requests (to recover submitting_team + source text)
 */
export function deriveTriage(run: CorpusRun, corpus: RawRequest[]): TriageView {
  const rawById = new Map(corpus.map((r) => [r.request_id, r]));
  const resultById = new Map(run.results.map((r) => [r.request_id, r]));

  // Cluster membership: which cluster (size>1) a request belongs to.
  const clusterByMember = new Map<string, ClusterRecord>();
  for (const c of run.clusters) {
    if (c.size > 1) for (const id of c.members) clusterByMember.set(id, c);
  }

  // Walk the ranking (scored, sorted desc, deterministic) and collapse clusters.
  const seenClusters = new Set<string>();
  const rows: BoardRow[] = [];

  for (const r of run.ranking) {
    const cl = clusterByMember.get(r.request_id);

    if (!cl) {
      // Singleton scored request → its own board row.
      rows.push(singletonRow(r, rawById.get(r.request_id)));
      continue;
    }
    // Cluster row — emit ONCE, at the rank of its highest-scoring member. Because
    // we walk the ranking top-down, the first member we hit IS the highest-scoring
    // one, so the cluster lands at the correct (best) rank.
    if (seenClusters.has(cl.cluster_id)) continue;
    seenClusters.add(cl.cluster_id);
    rows.push(clusterRow(r, cl, run, rawById, resultById));
  }

  // REVIEW + REFUSE — surfaced honestly, no score. Stable order: REVIEW first
  // (a human can resolve it), then REFUSE; deterministic id tiebreak within.
  const held: HeldItem[] = run.results
    .filter((r) => r.status !== "SCORED")
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "REVIEW" ? -1 : 1;
      return String(a.request_id).localeCompare(String(b.request_id));
    })
    .map((r) => heldItem(r, rawById.get(r.request_id)));

  return {
    rows,
    held,
    stats: {
      total: run.stats.total,
      scored: run.stats.scored,
      review: run.stats.review,
      refused: run.stats.refused,
      duplicateClusters: run.stats.duplicateClusters,
      duplicatesHeld: run.stats.duplicatesHeld,
      boardRows: rows.length,
    },
    ledger: { verdict: run.verify.verdict, entries: run.verify.entries_total, head: run.verify.head },
    modelFingerprint: run.model.modelFingerprint,
  };
}

function singletonRow(r: PipelineResult, raw: RawRequest | undefined): BoardRow {
  const slots = r.grounding.slots;
  const score = r.score as number;
  return {
    key: r.request_id,
    request_id: r.request_id,
    title: summarize(raw?.text ?? r.grounding.text ?? r.request_id),
    rawText: raw?.text ?? r.grounding.text ?? "",
    team: teamLabel(raw?.submitting_team),
    score,
    tier: tierFor(score),
    tierLabel: TIER_LABEL[tierFor(score)],
    area: areaLabel(slots.product_area),
    persona: personaLabel(slots.persona),
    segment: titleize((slots.customer_segment as string) ?? "—"),
    urgency: titleize((slots.urgency as string) ?? "(default) medium"),
    impact: titleize(slots.impact_band as string),
    effort: (slots.effort_band as string)?.toUpperCase?.() ?? "—",
    reachLabel: slots.reach_users_per_quarter != null ? Number(slots.reach_users_per_quarter).toLocaleString() : "—",
    regulatory: slots.regulatory_flag === "regulatory",
    isCluster: false,
    clusterSize: 1,
    clusterId: r.cluster.cluster_id,
    sharedConcepts: [],
    members: [],
    heldCount: 0,
    factors: factorsOf(r),
    formula: r.breakdown?.formula ?? "",
    priorityRaw: String(r.breakdown?.priorityRaw ?? "—"),
    receipt: receiptOf(r),
  };
}

function clusterRow(
  lead: PipelineResult,
  cl: ClusterRecord,
  run: CorpusRun,
  rawById: Map<string, RawRequest>,
  resultById: Map<string, PipelineResult>
): BoardRow {
  const slots = lead.grounding.slots;
  const score = lead.score as number;

  // All members, ranked by score desc (deterministic id tiebreak) for the expand.
  const members: DupMember[] = cl.members
    .map((id) => resultById.get(id))
    .filter((r): r is PipelineResult => !!r)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || String(a.request_id).localeCompare(String(b.request_id)))
    .map((r) => memberRow(r, rawById.get(r.request_id)));

  const heldCount = members.filter((m) => m.role === "duplicate").length;

  return {
    key: cl.cluster_id,
    request_id: lead.request_id,
    title: summarize(rawById.get(lead.request_id)?.text ?? lead.grounding.text ?? lead.request_id),
    rawText: rawById.get(lead.request_id)?.text ?? lead.grounding.text ?? "",
    team: teamLabel(rawById.get(lead.request_id)?.submitting_team),
    score,
    tier: tierFor(score),
    tierLabel: TIER_LABEL[tierFor(score)],
    area: areaLabel(slots.product_area ?? cl.product_area),
    persona: personaLabel(slots.persona),
    segment: titleize((slots.customer_segment as string) ?? "—"),
    urgency: titleize((slots.urgency as string) ?? "(default) medium"),
    impact: titleize(slots.impact_band as string),
    effort: (slots.effort_band as string)?.toUpperCase?.() ?? "—",
    reachLabel: slots.reach_users_per_quarter != null ? Number(slots.reach_users_per_quarter).toLocaleString() : "—",
    regulatory: slots.regulatory_flag === "regulatory",
    isCluster: true,
    clusterSize: cl.size,
    clusterId: cl.cluster_id,
    sharedConcepts: cl.sharedConcepts ?? [],
    members,
    heldCount,
    factors: factorsOf(lead),
    formula: lead.breakdown?.formula ?? "",
    priorityRaw: String(lead.breakdown?.priorityRaw ?? "—"),
    receipt: receiptOf(lead),
  };
}

function heldItem(r: PipelineResult, raw: RawRequest | undefined): HeldItem {
  const status = r.status === "REVIEW" ? "REVIEW" : "REFUSE";
  const gaps = (r.gaps ?? []).map((g) => ({ field: g.field, kind: g.kind, detail: g.detail }));
  const reason =
    status === "REVIEW"
      ? "Grounded with ambiguity — held for a human, not scored on a guess."
      : `Missing ${gaps.length} required field${gaps.length === 1 ? "" : "s"} — refused a score rather than fabricate one.`;
  const area =
    r.grounding.slots.product_area != null ? areaLabel(r.grounding.slots.product_area) : null;
  return {
    request_id: r.request_id,
    title: summarize(raw?.text ?? r.grounding.text ?? r.request_id),
    team: teamLabel(raw?.submitting_team),
    status,
    verdictClass: status === "REVIEW" ? "review" : "refuse",
    verdictLabel: status === "REVIEW" ? "Needs review" : "Can't score yet",
    reason,
    gaps,
    recovery: r.refusal?.recovery ?? [],
    area,
    receipt: receiptOf(r),
  };
}
