// Feature-Request Engine — STRATA ATTEST (the receipt).
//
// Wrap a priority result into a tamper-evident receipt that lets anyone re-prove
// it: the governed model fingerprint, the scoring formula, the exact inputs used,
// the duplicate-cluster evidence, the refusal/review flags, and a payload hash +
// receipt hash over all of it. This is the "show your work, signed" artifact —
// the same shape STRATA emits per answer (StrataReceipt), instantiated for the
// feature-request score. The receipt hash IS what the LUNA chain commits to.
//
// Pure + deterministic: same result ⇒ same receipt sha. node:crypto only. 🐦‍⬛ + 🔑

import { hashCanonical } from "./hash.mjs";

/**
 * Build the STRATA-style receipt for one request's pipeline outcome.
 *
 * @param {object} input
 * @param {string} input.status                 SCORED | REVIEW | REFUSE
 * @param {object} input.grounding              ground() output (carries requestFingerprint, gaps)
 * @param {number|null} input.score             0..100 or null
 * @param {object|null} input.breakdown         prioritize() breakdown or null
 * @param {object|null} input.refusal           prioritize() refusal or null
 * @param {object} input.clusterInfo            { cluster_id, duplicate_status, density }
 * @param {Array}  [input.clusterEvidence]      the matched edges for this request's cluster
 * @param {object} input.model                  FR_MODEL_V0
 * @returns {object} fr.receipt.v0
 */
export function attest(input) {
  const {
    status,
    grounding,
    score = null,
    breakdown = null,
    refusal = null,
    clusterInfo,
    clusterEvidence = [],
    model,
  } = input;

  // The payload is the full, replayable evidence bundle.
  const payload = {
    schema: "fr.receipt_payload.v0",
    status,
    request_id: grounding.request_id,
    requestFingerprint: grounding.requestFingerprint,
    modelFingerprint: model.modelFingerprint,
    formula: model.metrics.priority_score.formula,
    score,
    metrics: breakdown ? breakdown.metrics : null,
    factors: breakdown ? breakdown.factors : null,
    inputsUsed: breakdown ? breakdown.inputsUsed : (refusal ? refusal.blocking.map((b) => b.field).sort() : []),
    duplicate: {
      cluster_id: clusterInfo?.cluster_id ?? null,
      duplicate_status: clusterInfo?.duplicate_status ?? "unique",
      density: clusterInfo?.density ?? 1,
      evidence: [...clusterEvidence].sort((a, b) => `${a.a}|${a.b}`.localeCompare(`${b.a}|${b.b}`)),
    },
    flags: {
      refused: status === "REFUSE",
      review: status === "REVIEW",
      gaps: (grounding.gaps ?? []).map((g) => ({ field: g.field, kind: g.kind })),
    },
    refusal: refusal
      ? { code: refusal.code, message: refusal.message, why: refusal.why, recovery: refusal.recovery }
      : null,
  };

  const payloadHash = hashCanonical(payload);

  const receiptSansHash = {
    schema: "fr.receipt.v0",
    status,
    request_id: grounding.request_id,
    requestFingerprint: grounding.requestFingerprint,
    modelFingerprint: model.modelFingerprint,
    score,
    cluster_id: clusterInfo?.cluster_id ?? null,
    duplicate_status: clusterInfo?.duplicate_status ?? "unique",
    payloadHash,
  };

  return {
    ...receiptSansHash,
    receiptHash: hashCanonical(receiptSansHash),
    payload,
  };
}
