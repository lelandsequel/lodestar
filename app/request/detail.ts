// Request detail — derive plain UI props from an engine PipelineResult.
//
// SHOW RESULTS FIRST: the decision (score / rank / verdict) leads; the proof — the
// priority receipt (formula · inputs · fingerprints · sha · chain), the duplicate-
// cluster evidence (which requests cluster with it, by meaning, and how strongly),
// and (when it can't score) the honest REVIEW/REFUSE reason — lives in detail
// sections, reachable but never forced.
//
// This is a PURE mapping over an already-computed corpus run. It joins three
// engine outputs the detail view needs together — the request's PipelineResult,
// the cluster's full ClusterRecord, and the corpus ranking — plus the raw corpus
// (for the submitter's plain text + filing team). No engine call here. 🐦‍⬛ + 🔑

import type {
  PipelineResult,
  ClusterRecord,
  RawRequest,
} from "../engine";

// ── humanizers (kept in step with derive.ts; the glass stays plain) ───────────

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
const INTENT_LABEL: Record<string, string> = {
  add_capability: "Add a capability", enable_capability: "Enable a capability",
  improve_performance: "Improve performance", fix_defect: "Fix a defect", enhance: "Enhance",
};
// The governed concept tokens, spelled out for humans (the dedup vocabulary).
const CONCEPT_LABEL: Record<string, string> = {
  export: "export", import: "import", schedule: "scheduling", csv: "CSV",
  invoice: "invoices", billing: "billing", report: "reporting", sso: "SSO / SAML",
  mfa: "MFA / 2FA", rbac: "role-based access", audit_log: "audit log", compliance: "compliance",
  dark_mode: "dark mode", mobile: "mobile", api: "API", webhook: "webhooks", email: "email",
  push: "push", alert: "alerts", search: "search", onboarding: "onboarding",
  performance: "performance", admin_console: "admin console", warehouse: "data warehouse",
};

const titleize = (s: string | null | undefined) =>
  !s ? "—" : String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const conceptLabel = (c: string) => CONCEPT_LABEL[c] ?? c.replace(/_/g, " ");

// ── view shape ────────────────────────────────────────────────────────────────

export type DetailStatus = "SCORED" | "REVIEW" | "REFUSE";

export interface DetailView {
  request_id: string;
  status: DetailStatus;
  verdictLabel: string;
  verdictClass: "scored" | "review" | "refuse";
  verdictNote: string;

  // the request itself
  text: string;
  submittingTeam: string | null;

  // lead — the decision
  score: number | null;
  rank: { position: number; outOf: number } | null;
  tier: { label: string; className: string } | null;

  // grounded structure (what the engine understood)
  structure: { label: string; value: string; muted?: boolean }[];
  concepts: { token: string; label: string }[];
  regulatory: { flagged: boolean; hits: string[] };

  // the honest part — when it can't score
  refuse: {
    kind: "missing" | "ambiguous";
    headline: string;
    items: { field: string; detail: string; candidates?: string[] }[];
    recovery: string[];
  } | null;

  // priority receipt — the proof, made provable
  receipt: {
    formula: string;
    // ordered scoring inputs actually used, with their governed weight/value
    inputs: { label: string; value: string; note?: string }[];
    // the named metric outputs that feed the score
    metrics: { label: string; value: string; sub: string }[];
    rawPriority: string | null;
    fingerprints: { label: string; value: string }[];
    chain: { ledgerSeq: number | null; ledgerSha: string | null; head: string | null; verdict: string };
    inputsDefaulted: string[];
  };

  // duplicate-cluster evidence — by meaning
  cluster: {
    inCluster: boolean;
    role: "primary" | "duplicate" | "unique";
    clusterId: string | null;
    density: number;
    sharedAcross: { token: string; label: string }[];
    roleNote: string;
    // sibling members, with how strongly each matches THIS request
    siblings: {
      request_id: string;
      text: string;
      role: "primary" | "duplicate";
      isPrimaryOfCluster: boolean;
      overlapPct: number | null;       // concept overlap coefficient → %
      structuralPct: number | null;    // intent+area+persona agreement → %
      shared: { token: string; label: string }[];
    }[];
  };
}

// ── helpers ─────────────────────────────────────────────────────────────────

/** Display tier from the 0..100 score — quiet labels, never loud. (Reuses the
 *  shared `.tier` base from the triage board; modifier names match: now/next/later,
 *  plus `soon` defined alongside.) */
function tierFor(score: number): { label: string; className: string } {
  if (score >= 70) return { label: "Now", className: "now" };
  if (score >= 55) return { label: "Next", className: "next" };
  if (score >= 40) return { label: "Soon", className: "soon" };
  return { label: "Later", className: "later" };
}

const pct = (n: number | null | undefined) =>
  n == null ? null : Math.round(n * 100);

const fmtNum = (n: unknown) =>
  typeof n === "number" ? n.toLocaleString() : String(n ?? "—");

/**
 * Build the detail view for ONE request.
 *
 * @param r        the request's PipelineResult (from runWholeCorpus().results)
 * @param ctx      corpus context the detail surface joins in
 *   - clusterRecord:  the full ClusterRecord this request belongs to (members + evidence)
 *   - ranking:        the scored ranking (for the request's position)
 *   - corpus:         raw requests (for sibling text + submitting_team)
 *   - verifyHead/Verdict: the ledger head + verdict for the chain section
 */
export function deriveDetail(
  r: PipelineResult,
  ctx: {
    clusterRecord: ClusterRecord | null;
    ranking: PipelineResult[];
    corpus: RawRequest[];
    verifyHead: string | null;
    verifyVerdict: string;
  }
): DetailView {
  const slots = r.grounding.slots;
  const b = r.breakdown;
  const f = b?.factors;

  const verdictClass = r.status === "SCORED" ? "scored" : r.status === "REVIEW" ? "review" : "refuse";
  const verdictLabel = r.status === "SCORED" ? "Scored" : r.status === "REVIEW" ? "Needs review" : "Can't score yet";
  const verdictNote =
    r.status === "SCORED"
      ? "Every input below was sourced from the request — nothing was guessed."
      : r.status === "REVIEW"
      ? "The request is ambiguous on a material field. Held for a human rather than scored on a guess."
      : "The request is missing material fields. Refused a number rather than fabricate one.";

  const raw = ctx.corpus.find((c) => c.request_id === r.request_id);
  const submittingTeam = raw?.submitting_team
    ? TEAM_LABEL[raw.submitting_team] ?? titleize(raw.submitting_team)
    : null;

  // ── rank position (scored only) ──────────────────────────────────────────
  const rankIdx = ctx.ranking.findIndex((x) => x.request_id === r.request_id);
  const rank =
    r.status === "SCORED" && rankIdx >= 0
      ? { position: rankIdx + 1, outOf: ctx.ranking.length }
      : null;

  // ── grounded structure ────────────────────────────────────────────────────
  const structure: { label: string; value: string; muted?: boolean }[] = [
    { label: "Intent", value: INTENT_LABEL[r.grounding.intent] ?? titleize(r.grounding.intent) },
    {
      label: "Product area",
      value: slots.product_area
        ? AREA_LABEL[String(slots.product_area)] ?? titleize(slots.product_area as string)
        : "Unresolved",
      muted: slots.product_area == null,
    },
    {
      label: "Who it serves",
      value: slots.persona
        ? PERSONA_LABEL[String(slots.persona)] ?? titleize(slots.persona as string)
        : "Unresolved",
      muted: slots.persona == null,
    },
    { label: "Segment", value: titleize((slots.customer_segment as string) ?? null), muted: slots.customer_segment == null },
    {
      label: "Urgency",
      value: slots.urgency ? titleize(slots.urgency as string) : "Medium",
      muted: slots.urgency == null,
    },
    { label: "Impact", value: titleize(slots.impact_band as string), muted: slots.impact_band == null },
    { label: "Effort", value: (slots.effort_band as string)?.toUpperCase?.() ?? "—", muted: slots.effort_band == null },
    {
      label: "Reach / quarter",
      value: slots.reach_users_per_quarter != null ? Number(slots.reach_users_per_quarter).toLocaleString() : "—",
      muted: slots.reach_users_per_quarter == null,
    },
  ];

  const concepts = (r.grounding.keyConcepts ?? []).map((c) => ({ token: c, label: conceptLabel(c) }));
  const regulatory = {
    flagged: slots.regulatory_flag === "regulatory",
    hits: (r.grounding.regulatoryHits ?? []).map((h) => h.toUpperCase()),
  };

  // ── honest REVIEW/REFUSE ──────────────────────────────────────────────────
  let refuse: DetailView["refuse"] = null;
  if (r.status !== "SCORED" && r.refusal) {
    const isReview = r.status === "REVIEW";
    const items = isReview
      ? (r.refusal.ambiguous ?? []).map((a) => ({
          field: a.field,
          detail: a.detail,
          candidates: a.candidates,
        }))
      : (r.refusal.blocking ?? []).map((bl) => {
          const gap = (r.gaps ?? []).find((g) => g.field === bl.field);
          return { field: bl.field, detail: gap?.detail ?? `Required input is ${bl.reason}.` };
        });
    refuse = {
      kind: isReview ? "ambiguous" : "missing",
      headline: isReview
        ? "Ambiguous on a field that can't be guessed"
        : "Missing inputs the score can't be computed without",
      items,
      recovery: r.refusal.recovery ?? [],
    };
  }

  // ── priority receipt (the proof) ──────────────────────────────────────────
  // Inputs are listed in the order they enter the formula, each paired with the
  // governed weight it resolved to — so the number is fully reconstructable.
  const inputs: { label: string; value: string; note?: string }[] = [];
  const metrics: { label: string; value: string; sub: string }[] = [];
  const inputsDefaulted: string[] = [];

  if (b && f) {
    inputs.push(
      { label: "Reach / quarter", value: fmtNum(f.reach_users_per_quarter), note: "→ √reach" },
      {
        label: "Impact band",
        value: titleize(String(f.impact_band)),
        note: `weight ×${f.impact_band_weight}`,
      },
      {
        label: "Customer segment",
        value: titleize(String(f.customer_segment)),
        note: f.segment_defaulted ? `×${f.customer_segment_weight} · default` : `weight ×${f.customer_segment_weight}`,
      },
      {
        label: "Regulatory",
        value: f.regulatory_flag === "regulatory" ? "Regulatory" : "None",
        note: f.regulatory_flag === "regulatory" ? `+${Math.round(Number(f.regulatory_bonus) * 100)}% impact` : "no bonus",
      },
      {
        label: "Effort band",
        value: String(f.effort_band).toUpperCase(),
        note: `${f.effort_band_weeks} team-weeks · divisor`,
      },
      {
        label: "Delivery confidence",
        value: String(f.delivery_confidence),
        note: "× value confidence",
      },
      {
        label: "Value confidence",
        value: String(f.value_confidence),
      },
      {
        label: "Urgency",
        value: titleize(String(f.urgency)),
        note: f.urgency_defaulted ? `×${f.urgency_weight} · default` : `weight ×${f.urgency_weight}`,
      }
    );
    if (f.segment_defaulted) inputsDefaulted.push("customer_segment");
    if (f.urgency_defaulted) inputsDefaulted.push("urgency");

    const m = b.metrics;
    metrics.push(
      { label: "Reach", value: String(m.reach_score), sub: "√(reach/qtr)" },
      { label: "Impact", value: String(m.impact_score), sub: "band × segment × reg" },
      { label: "Effort", value: `${m.effort_score} wk`, sub: "the divisor" },
      { label: "Confidence", value: String(m.confidence_score), sub: "delivery × value" }
    );
  }

  const fingerprints: { label: string; value: string }[] = [
    { label: "Request fingerprint", value: r.receipt.requestFingerprint },
    { label: "Model fingerprint", value: r.receipt.modelFingerprint },
    { label: "Payload sha", value: r.receipt.payloadHash },
    { label: "Receipt sha", value: r.receipt.receiptHash },
  ];

  // ── duplicate-cluster evidence ────────────────────────────────────────────
  const role: "primary" | "duplicate" | "unique" =
    r.cluster.duplicate_status === "primary"
      ? "primary"
      : r.cluster.duplicate_status === "duplicate"
      ? "duplicate"
      : "unique";
  const inCluster = r.cluster.density > 1 && role !== "unique";

  const rec = ctx.clusterRecord;
  const sharedAcross = (rec?.sharedConcepts ?? []).map((c) => ({ token: c, label: conceptLabel(c) }));

  // For each OTHER member, pull the pairwise edge to THIS request from the cluster
  // evidence so we can say not just "these cluster together" but how strongly.
  const siblings: DetailView["cluster"]["siblings"] = [];
  if (inCluster && rec) {
    const others = rec.members.filter((id) => id !== r.request_id);
    for (const id of others) {
      const edge = (rec.evidence ?? []).find(
        (e) => (e.a === r.request_id && e.b === id) || (e.b === r.request_id && e.a === id)
      );
      const sib = ctx.corpus.find((c) => c.request_id === id);
      siblings.push({
        request_id: id,
        text: sib?.text ?? "",
        role: id === rec.primary ? "primary" : "duplicate",
        isPrimaryOfCluster: id === rec.primary,
        overlapPct: edge ? pct(edge.overlap) : null,
        structuralPct: edge ? pct(edge.structural) : null,
        shared: (edge?.sharedConcepts ?? sharedAcross.map((s) => s.token)).map((c) => ({ token: c, label: conceptLabel(c) })),
      });
    }
    // Primary first, then by id — stable + sensible reading order.
    siblings.sort((a, b2) => {
      if (a.isPrimaryOfCluster !== b2.isPrimaryOfCluster) return a.isPrimaryOfCluster ? -1 : 1;
      return a.request_id.localeCompare(b2.request_id);
    });
  }

  const roleNote =
    role === "primary"
      ? `This is the primary of a ${r.cluster.density}-request cluster — the others are held behind it.`
      : role === "duplicate"
      ? `This is held as a duplicate of ${rec?.primary ?? "the cluster primary"} — same meaning, already in flight.`
      : "No duplicate found — this reads as a distinct request.";

  return {
    request_id: r.request_id,
    status: r.status,
    verdictLabel,
    verdictClass,
    verdictNote,
    text: r.grounding.text,
    submittingTeam,
    score: r.score,
    rank,
    tier: r.status === "SCORED" && r.score != null ? tierFor(r.score) : null,
    structure,
    concepts,
    regulatory,
    refuse,
    receipt: {
      formula: b?.formula ?? (r.receipt.payload?.formula as string | undefined) ?? "",
      inputs,
      metrics,
      rawPriority: b ? String(b.priorityRaw) : null,
      fingerprints,
      chain: {
        ledgerSeq: r.ledgerEntry?.seq ?? null,
        ledgerSha: r.ledgerEntry?.sha ?? null,
        head: ctx.verifyHead,
        verdict: ctx.verifyVerdict,
      },
      inputsDefaulted,
    },
    cluster: {
      inCluster,
      role,
      clusterId: r.cluster.cluster_id,
      density: r.cluster.density,
      sharedAcross,
      roleNote,
      siblings,
    },
  };
}
