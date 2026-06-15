// Intake screen — derive plain UI props from an engine PipelineResult.
//
// SHOW RESULTS FIRST: this maps the engine's typed result into a flat, already-
// plain shape the intake view renders top-down — the verdict + score lead, then
// what it understood, then the duplicate check, then (behind a details toggle)
// the receipt. The engine's vocabulary stays in the receipt detail; the lead is
// human. No engine call here — pure mapping over an already-computed result.

import type { PipelineResult } from "./engine";

export interface DerivedView {
  request_id: string;
  status: "SCORED" | "REVIEW" | "REFUSE";
  verdictLabel: string;
  verdictClass: "scored" | "review" | "refuse";

  // lead
  score: number | null;
  scoreCaption: string;

  // what it understood (grounding, humanized)
  understood: { label: string; value: string }[];

  // duplicate check
  duplicate: {
    isDup: boolean;
    status: string;
    density: number;
    cluster_id: string | null;
    sharedConcepts: string[];
    line: string;
  };

  // the honest part — gaps / why it couldn't score
  gaps: { field: string; kind: string; detail: string }[];
  recovery: string[];

  // score breakdown (only when SCORED)
  factors: { label: string; value: string }[] | null;
  formula: string | null;

  // the receipt (always present)
  receipt: {
    receiptHash: string;
    payloadHash: string;
    modelFingerprint: string;
    requestFingerprint: string;
    ledgerSha: string | null;
  };
}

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
const titleize = (s: string | null | undefined) =>
  !s ? "—" : String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function deriveView(r: PipelineResult): DerivedView {
  const slots = r.grounding.slots;
  const verdictClass = r.status === "SCORED" ? "scored" : r.status === "REVIEW" ? "review" : "refuse";
  const verdictLabel = r.status === "SCORED" ? "Scored" : r.status === "REVIEW" ? "Needs review" : "Can't score yet";

  const scoreCaption =
    r.status === "SCORED"
      ? "priority — reach × impact × confidence ÷ effort, weighted by urgency"
      : r.status === "REVIEW"
      ? "held for a human — the request is ambiguous, not scored on a guess"
      : "refused — material fields are missing; no fabricated number";

  const understood: { label: string; value: string }[] = [
    { label: "Intent", value: titleize(r.grounding.intent) },
    { label: "Product area", value: AREA_LABEL[String(slots.product_area)] ?? titleize(slots.product_area as string) },
    { label: "Who it serves", value: PERSONA_LABEL[String(slots.persona)] ?? titleize(slots.persona as string) },
    { label: "Segment", value: titleize((slots.customer_segment as string) ?? "—") },
    { label: "Urgency", value: titleize((slots.urgency as string) ?? "(default) medium") },
    { label: "Impact", value: titleize(slots.impact_band as string) },
    { label: "Effort", value: (slots.effort_band as string)?.toUpperCase?.() ?? "—" },
    { label: "Reach / quarter", value: slots.reach_users_per_quarter != null ? Number(slots.reach_users_per_quarter).toLocaleString() : "—" },
    { label: "Regulatory", value: slots.regulatory_flag === "regulatory" ? "Yes — flagged" : "None" },
  ];

  const isDup = r.cluster.duplicate_status === "duplicate" || r.cluster.duplicate_status === "primary";
  const density = r.cluster.density ?? 1;
  const sharedConcepts =
    (r.receipt.payload?.duplicate as { evidence?: { sharedConcepts: string[] }[] })?.evidence?.[0]?.sharedConcepts ?? [];
  const dupLine =
    density > 1
      ? r.cluster.duplicate_status === "primary"
        ? `This is the primary of a ${density}-request cluster that means the same thing.`
        : `Looks like a duplicate — it lands in a ${density}-request cluster already in flight.`
      : "No duplicate found — this reads as a distinct request.";

  const factors =
    r.status === "SCORED" && r.breakdown
      ? [
          { label: "Reach score", value: String(r.breakdown.metrics.reach_score) },
          { label: "Impact score", value: String(r.breakdown.metrics.impact_score) },
          { label: "Effort (wks)", value: String(r.breakdown.metrics.effort_score) },
          { label: "Confidence", value: String(r.breakdown.metrics.confidence_score) },
          { label: "Urgency ×", value: String(r.breakdown.factors.urgency_weight) },
          { label: "Raw priority", value: String(r.breakdown.priorityRaw) },
        ]
      : null;

  return {
    request_id: r.request_id,
    status: r.status,
    verdictLabel,
    verdictClass,
    score: r.score,
    scoreCaption,
    understood,
    duplicate: {
      isDup,
      status: r.cluster.duplicate_status,
      density,
      cluster_id: r.cluster.cluster_id,
      sharedConcepts,
      line: dupLine,
    },
    gaps: (r.gaps ?? []).map((g) => ({ field: g.field, kind: g.kind, detail: g.detail })),
    recovery: r.refusal?.recovery ?? [],
    factors,
    formula: r.status === "SCORED" && r.breakdown ? r.breakdown.formula : null,
    receipt: {
      receiptHash: r.receipt.receiptHash,
      payloadHash: r.receipt.payloadHash,
      modelFingerprint: r.receipt.modelFingerprint,
      requestFingerprint: r.receipt.requestFingerprint,
      ledgerSha: r.ledgerEntry?.sha ?? null,
    },
  };
}
