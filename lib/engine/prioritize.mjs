// Feature-Request Engine — PRIORITIZE (the Agility engine, adapted).
//
// The provable score. This reuses the chamber's Agility RICE shape —
//
//   priorityRaw = (reach_score × impact_score × confidence_score) / effort_score
//                 × urgency_weight
//   priority_score = DISPLAY(priorityRaw)  // order-preserving log map → 0..100
//
// — but every term is bound to the GOVERNED FR_MODEL_V0 metrics + weights, and
// every input is sourced from the deterministic Grounding (never from a model's
// guess). The §0 rule from CIPHER/GAVEL is enforced here: if ANY required input
// is missing or not a governed value, PRIORITIZE returns REVIEW/REFUSE with the
// blocking gaps and recovery — it does NOT emit a partial or guessed number.
//
// Pure + keyless: same grounding + same model + same cluster density ⇒
// byte-identical score AND breakdown. Adapted from lib/agility/score.mjs. 🐦‍⬛ + 🔑

import { FR_MODEL_V0, EFFORT_BANDS, IMPACT_BANDS, URGENCY_BANDS, inVocab } from "./model.mjs";

export const FR_STATUS = Object.freeze({ SCORED: "SCORED", REVIEW: "REVIEW", REFUSE: "REFUSE" });

// Required-to-score slots. Absent/invalid ⇒ no score (REVIEW/REFUSE).
const REQUIRED_SLOTS = Object.freeze([
  "product_area",
  "persona",
  "impact_band",
  "effort_band",
  "reach_users_per_quarter",
  "delivery_confidence",
  "value_confidence",
]);

/**
 * Score one grounded request. Pure.
 *
 * @param {object} grounding  output of ground() (carries slots, gaps, concepts…)
 * @param {object} [opts]
 * @param {number} [opts.density=1]  duplicate_density from the cluster step
 * @param {string} [opts.duplicate_status="unique"]
 * @param {object} [opts.model=FR_MODEL_V0]
 * @returns {{ status, score, priorityRaw, breakdown, refusal }}
 *   on SCORED: refusal=null; on REVIEW/REFUSE: score=null, priorityRaw=null.
 */
export function prioritize(grounding, opts = {}) {
  const model = opts.model ?? FR_MODEL_V0;
  const w = model.weights;
  const density = Number.isFinite(opts.density) ? opts.density : 1;
  const duplicate_status = opts.duplicate_status ?? "unique";
  const slots = grounding?.slots ?? {};

  // ── §0 gate: every required input must be present + governed ───────────────
  // A field that is null *because grounding flagged it ambiguous* is NOT a hard
  // miss — a human can disambiguate it. Those route to REVIEW. A field that is
  // simply absent (no signal at all) is a hard miss → REFUSE. We separate the two
  // so the gate is honest about which kind of "not provable" it hit.
  const ambiguous = (grounding?.gaps ?? []).filter((g) => g.kind === "ambiguous");
  const ambiguousFields = new Set(ambiguous.map((g) => g.field));

  const blocking = [];
  for (const f of REQUIRED_SLOTS) {
    const v = slots[f];
    if ((v === null || v === undefined || v === "") && !ambiguousFields.has(f)) {
      blocking.push({ field: f, reason: "missing" });
    }
  }
  // Validate enumerated bands actually belong to the governed vocab.
  if (slots.impact_band != null && !inVocab(slots.impact_band, IMPACT_BANDS))
    blocking.push({ field: "impact_band", reason: "not a governed band" });
  if (slots.effort_band != null && !inVocab(slots.effort_band, EFFORT_BANDS))
    blocking.push({ field: "effort_band", reason: "not a governed band" });
  if (slots.urgency != null && !inVocab(slots.urgency, URGENCY_BANDS))
    blocking.push({ field: "urgency", reason: "not a governed band" });

  if (blocking.length > 0 || ambiguous.length > 0) {
    // hard-missing ⇒ REFUSE (cannot proceed); ambiguous-only ⇒ REVIEW (human can resolve).
    const status = blocking.length === 0 ? FR_STATUS.REVIEW : FR_STATUS.REFUSE;
    return {
      status,
      score: null,
      priorityRaw: null,
      breakdown: null,
      refusal: buildRefusal(status, blocking, ambiguous, grounding),
    };
  }

  // ── all inputs verified — compute the governed metrics ─────────────────────
  // Defaults applied here are GOVERNED defaults (recorded), not guesses about
  // the request's substance: an unstated segment is treated as mid_market (1.0),
  // an unstated urgency as medium (1.0). Both are neutral and disclosed.
  const segment = slots.customer_segment ?? "mid_market";
  const urgency = slots.urgency ?? "medium";
  const segmentDefaulted = slots.customer_segment == null;
  const urgencyDefaulted = slots.urgency == null;

  const reachUsers = Number(slots.reach_users_per_quarter);
  const reach_score = reachUsers > 0 ? Math.sqrt(reachUsers) : 0;

  const impactBandWeight = w.impact_band[slots.impact_band];
  const segmentWeight = w.customer_segment[segment] ?? 1.0;
  const regulatoryBonus = slots.regulatory_flag === "regulatory" ? w.regulatory_bonus : 0;
  const impact_score = impactBandWeight * segmentWeight * (1 + regulatoryBonus);

  const effort_score = w.effort_band_weeks[slots.effort_band]; // team-weeks, ≥ 1
  const confidence_score = Number(slots.delivery_confidence) * Number(slots.value_confidence);
  const urgencyWeight = w.urgency_weight[urgency] ?? 1.0;

  const priorityRaw =
    (reach_score * impact_score * confidence_score) / effort_score * urgencyWeight;

  const score = toDisplay(priorityRaw, w);

  const breakdown = {
    schema: "fr.priority_breakdown.v0",
    modelFingerprint: model.modelFingerprint,
    score,
    priorityRaw: round4(priorityRaw),
    formula: model.metrics.priority_score.formula,
    metrics: {
      reach_score: round4(reach_score),
      impact_score: round4(impact_score),
      effort_score,
      confidence_score: round4(confidence_score),
      duplicate_density: density,
    },
    factors: {
      reach_users_per_quarter: reachUsers,
      impact_band: slots.impact_band,
      impact_band_weight: impactBandWeight,
      customer_segment: segment,
      customer_segment_weight: segmentWeight,
      segment_defaulted: segmentDefaulted,
      regulatory_flag: slots.regulatory_flag,
      regulatory_bonus: regulatoryBonus,
      effort_band: slots.effort_band,
      effort_band_weeks: effort_score,
      delivery_confidence: Number(slots.delivery_confidence),
      value_confidence: Number(slots.value_confidence),
      urgency,
      urgency_weight: urgencyWeight,
      urgency_defaulted: urgencyDefaulted,
    },
    inputsUsed: REQUIRED_SLOTS.concat(["customer_segment", "urgency", "regulatory_flag"]).sort(),
    duplicate_status,
    display: { knee: w.display_knee, span: w.display_span },
  };

  return { status: FR_STATUS.SCORED, score, priorityRaw, breakdown, refusal: null };
}

/** Monotone log-compression of raw priority → 0..100 (order-preserving). */
export function toDisplay(priorityRaw, weights = FR_MODEL_V0.weights) {
  if (!(priorityRaw > 0)) return 0;
  const v = 50 + weights.display_span * Math.log10(priorityRaw / weights.display_knee);
  return Math.round(clamp(v, 0, 100));
}

function buildRefusal(status, blocking, ambiguous, grounding) {
  const why = [];
  for (const b of blocking) why.push(`Required input "${b.field}" is ${b.reason}.`);
  for (const a of ambiguous)
    why.push(`Field "${a.field}" is ambiguous: ${a.detail}${a.candidates ? ` (${a.candidates.join(", ")})` : ""}.`);

  const recovery =
    status === FR_STATUS.REVIEW
      ? ["A human reviewer can disambiguate the flagged field(s); re-ground once a single value is chosen."]
      : [
          "Provide the missing field(s) on the request, then re-run.",
          "Do not estimate the missing value — source it or leave the request in REVIEW.",
        ];

  return {
    schema: "fr.refusal.v0",
    code: status === FR_STATUS.REVIEW ? "AMBIGUOUS_GROUNDING" : "MISSING_REQUIRED_INPUT",
    status,
    message:
      status === FR_STATUS.REVIEW
        ? "Request grounded with ambiguity — sent to REVIEW instead of a guessed score."
        : "Request is missing material fields — REFUSED a score rather than fabricate one.",
    why: why.sort(),
    recovery,
    blocking: [...blocking].sort((a, b) => a.field.localeCompare(b.field)),
    ambiguous: [...ambiguous].sort((a, b) => a.field.localeCompare(b.field)),
    request_id: grounding?.request_id ?? null,
  };
}

// ── tiny deterministic helpers ───────────────────────────────────────────────
function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}
function round4(n) {
  return Math.round(n * 10000) / 10000;
}
