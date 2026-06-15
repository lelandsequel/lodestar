// Feature-Request Engine — the governed semantic model (FR_MODEL_V0).
//
// This is the STRATA move, instantiated for the feature-request domain: one
// governed meaning model, defined ONCE as plain data, then content-hashed into a
// `modelFingerprint`. Every receipt the engine ever emits carries that
// fingerprint — so anyone can prove which exact governed definition produced a
// given score, and a silent change to the model is a different fingerprint.
//
// Entities · Dimensions · Metrics · Receipts are all declared here, in the open.
// Nothing about how a request is shaped, deduped, or scored is a model's opinion;
// it is THIS data structure, fingerprinted and provable.
//
// Re-built self-contained from the STRATA_MODEL_V0 pattern. node:crypto only.

import { hashCanonical } from "./hash.mjs";

// ── Controlled vocabularies (the dimensions' allowed values) ─────────────────
// These are the governed slots. Grounding maps a free-text request INTO these;
// anything it cannot bind becomes an ambiguity, not a guess.

export const PRODUCT_AREAS = Object.freeze([
  "billing",
  "onboarding",
  "reporting_analytics",
  "notifications",
  "access_security",
  "search",
  "integrations_api",
  "mobile_app",
  "admin_console",
  "data_export",
]);

export const PERSONAS = Object.freeze([
  "end_customer",
  "account_admin",
  "finance_team",
  "support_agent",
  "developer_partner",
  "internal_operator",
]);

export const SUBMITTING_TEAMS = Object.freeze([
  "sales",
  "customer_success",
  "support",
  "product",
  "compliance",
  "partnerships",
]);

export const URGENCY_BANDS = Object.freeze(["low", "medium", "high", "critical"]);
export const EFFORT_BANDS = Object.freeze(["xs", "s", "m", "l", "xl"]);
export const IMPACT_BANDS = Object.freeze(["minor", "moderate", "major", "transformational"]);
export const CUSTOMER_SEGMENTS = Object.freeze(["smb", "mid_market", "enterprise", "all"]);
export const DUPLICATE_STATUSES = Object.freeze(["unique", "primary", "duplicate"]);

// ── The model definition (pre-fingerprint) ───────────────────────────────────
const FR_MODEL_BASE = Object.freeze({
  schema: "fr.model.v0",

  entities: [
    { id: "request", key: "request_id", description: "One submitted feature request — the fact row of the model." },
    { id: "product_area", key: "product_area", description: "The owning product surface a request lands in." },
    { id: "stakeholder_group", key: "persona", description: "The affected user / persona a request serves." },
    { id: "submitting_team", key: "submitting_team", description: "The internal team that filed the request." },
    { id: "duplicate_cluster", key: "cluster_id", description: "A set of requests that mean the same thing (dedup output)." },
  ],

  dimensions: {
    product_area: { id: "product_area", label: "Product area", values: PRODUCT_AREAS },
    urgency: { id: "urgency", label: "Urgency", values: URGENCY_BANDS },
    effort_band: { id: "effort_band", label: "Effort band", values: EFFORT_BANDS },
    impact_band: { id: "impact_band", label: "Impact band", values: IMPACT_BANDS },
    regulatory_flag: { id: "regulatory_flag", label: "Regulatory", values: ["none", "regulatory"] },
    duplicate_status: { id: "duplicate_status", label: "Duplicate status", values: DUPLICATE_STATUSES },
    customer_segment: { id: "customer_segment", label: "Customer segment", values: CUSTOMER_SEGMENTS },
  },

  // Every metric declares its formula + the exact inputs it requires. If a
  // required input is missing/unverifiable, the engine REFUSES rather than guess.
  metrics: {
    reach_score: {
      id: "reach_score",
      label: "Reach",
      formula: "sqrt(reach_users_per_quarter) — sub-linear so a huge population can't bury a high-value niche",
      inputRefs: ["reach_users_per_quarter"],
      outputUnit: "points",
      refusalRules: ["Refuse if reach_users_per_quarter is missing or non-numeric."],
    },
    impact_score: {
      id: "impact_score",
      label: "Impact",
      formula: "impact_band_weight × segment_weight × (1 + regulatory_bonus)",
      inputRefs: ["impact_band", "customer_segment", "regulatory_flag"],
      outputUnit: "points",
      refusalRules: ["Refuse if impact_band is missing or not a governed band."],
    },
    effort_score: {
      id: "effort_score",
      label: "Effort",
      formula: "effort_band_weeks (xs=1, s=2, m=4, l=8, xl=16) — the divisor in priority",
      inputRefs: ["effort_band"],
      outputUnit: "team_weeks",
      refusalRules: ["Refuse if effort_band is missing or not a governed band."],
    },
    confidence_score: {
      id: "confidence_score",
      label: "Confidence",
      formula: "delivery_confidence × value_confidence (each ∈ {0.5,0.8,1.0})",
      inputRefs: ["delivery_confidence", "value_confidence"],
      outputUnit: "ratio",
      refusalRules: ["Refuse if either confidence is missing or not one of 0.5 / 0.8 / 1.0."],
    },
    duplicate_density: {
      id: "duplicate_density",
      label: "Duplicate density",
      formula: "count(requests in this request's grounded cluster)",
      inputRefs: ["cluster_id"],
      outputUnit: "count",
      refusalRules: [],
    },
    priority_score: {
      id: "priority_score",
      label: "Priority",
      formula:
        "DISPLAY( (reach_score × impact_score × confidence_score) / effort_score × urgency_weight ) → 0..100, order-preserving log map",
      inputRefs: ["reach_score", "impact_score", "confidence_score", "effort_score", "urgency"],
      outputUnit: "score_0_100",
      refusalRules: ["Refuse if any contributing metric refused (no partial scores)."],
    },
  },

  // Receipt shapes the model promises to emit.
  receipts: ["request_fingerprint", "model_fingerprint", "priority_receipt", "cluster_receipt"],

  // ── Scoring weights (governed constants — part of the fingerprinted model) ──
  weights: {
    impact_band: { minor: 1.0, moderate: 2.0, major: 4.0, transformational: 7.0 },
    customer_segment: { smb: 0.85, mid_market: 1.0, enterprise: 1.35, all: 1.2 },
    regulatory_bonus: 0.5, // +50% impact when a hard regulatory obligation is cited
    effort_band_weeks: { xs: 1, s: 2, m: 4, l: 8, xl: 16 },
    urgency_weight: { low: 0.7, medium: 1.0, high: 1.3, critical: 1.7 },
    confidence_levels: [0.5, 0.8, 1.0],
    // Display-map constants — monotone log compression of raw priority → 0..100.
    display_knee: 12, // raw priority that maps to ~score 50
    display_span: 26, // larger = flatter curve
  },
});

/** The governed model + its content-addressed fingerprint. Frozen, provable. */
export const FR_MODEL_V0 = Object.freeze({
  ...FR_MODEL_BASE,
  modelFingerprint: hashCanonical(FR_MODEL_BASE),
});

/** Convenience: is `value` a member of a governed vocabulary? */
export function inVocab(value, vocab) {
  return typeof value === "string" && vocab.includes(value);
}
