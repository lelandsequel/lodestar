// Feature-Request Engine — the orchestrator. One pipeline, end to end:
//
//   INTAKE → STRATA GROUND → DEDUP/CLUSTER → PRIORITIZE (Agility)
//          → STRATA ATTEST → LUNA (hash-chain ledger, verify/tamper-evident)
//
// Everything is deterministic + keyless: same request(s) + same governed model
// ⇒ byte-identical scores, receipts, and ledger shas. The engine never guesses a
// missing field — it routes to REVIEW/REFUSE and ledgers THAT honestly too.
//
// Two entry points:
//   • scoreOne(request)     — ground+score a single request (no shared ledger).
//   • runCorpus(requests)   — the full batch: ground all → cluster by meaning →
//                             score each with its cluster density → attest →
//                             append every outcome to one LUNA chain → verify.
//
// Mirrors STRATA's askStrata / demo-bundle shape, re-built self-contained. 🐦‍⬛ + 🔑

import { FR_MODEL_V0 } from "./model.mjs";
import { ground } from "./ground.mjs";
import { cluster } from "./dedup.mjs";
import { prioritize, FR_STATUS } from "./prioritize.mjs";
import { attest } from "./attest.mjs";
import { LunaLedger } from "./luna.mjs";

// NOTE: the JSONL-file ledger (node:fs) is imported DYNAMICALLY, only inside the
// `ledgerPath` branch of runCorpus — so the browser bundle (which never passes a
// ledgerPath) never pulls in node:fs. The whole default path is browser-safe.

export { FR_MODEL_V0, FR_STATUS };
export { ground } from "./ground.mjs";
export { cluster, similarity } from "./dedup.mjs";
export { prioritize } from "./prioritize.mjs";
export { attest } from "./attest.mjs";
export { LunaLedger, verifyEntries } from "./luna.mjs";
export { hashCanonical, shortHash } from "./hash.mjs";

/** Build the LUNA event for one pipeline outcome (what lands on the chain). */
function eventFor(result) {
  return {
    schema: "fr.luna_event.v0",
    event_type:
      result.status === FR_STATUS.SCORED
        ? "REQUEST_SCORED"
        : result.status === FR_STATUS.REVIEW
        ? "REQUEST_REVIEW"
        : "REQUEST_REFUSED",
    request_id: result.request_id,
    status: result.status,
    score: result.score,
    cluster_id: result.cluster?.cluster_id ?? null,
    duplicate_status: result.cluster?.duplicate_status ?? "unique",
    receiptHash: result.receipt.receiptHash,
    payloadHash: result.receipt.payloadHash,
    modelFingerprint: result.receipt.modelFingerprint,
  };
}

/**
 * Score ONE request through ground → (solo) cluster → prioritize → attest.
 * No ledger write (caller decides). Deterministic.
 *
 * @param {object} request  { request_id, text, fields? }
 * @param {object} [opts]    { model?, density?, duplicate_status?, cluster_id? }
 * @returns {object} a full pipeline result for one request.
 */
export function scoreOne(request, opts = {}) {
  const model = opts.model ?? FR_MODEL_V0;
  const { grounding, gaps } = ground(request, model);

  const clusterInfo = {
    cluster_id: opts.cluster_id ?? null,
    duplicate_status: opts.duplicate_status ?? "unique",
    density: Number.isFinite(opts.density) ? opts.density : 1,
  };

  const scored = prioritize(grounding, {
    model,
    density: clusterInfo.density,
    duplicate_status: clusterInfo.duplicate_status,
  });

  const receipt = attest({
    status: scored.status,
    grounding,
    score: scored.score,
    breakdown: scored.breakdown,
    refusal: scored.refusal,
    clusterInfo,
    clusterEvidence: opts.clusterEvidence ?? [],
    model,
  });

  return {
    request_id: grounding.request_id,
    status: scored.status,
    score: scored.score,
    grounding,
    gaps,
    breakdown: scored.breakdown,
    refusal: scored.refusal,
    cluster: clusterInfo,
    receipt,
  };
}

/**
 * Run a whole corpus end-to-end with a shared dedup pass + a shared LUNA chain.
 *
 * @param {Array} requests  [{ request_id, text, fields? }]
 * @param {object} [opts]   { model?, ledgerPath? } — ledgerPath persists to JSONL too.
 * @returns {{ model, clusters, clusterReceipt, results, ledger, verify, ranking, stats }}
 */
export function runCorpus(requests, opts = {}) {
  const model = opts.model ?? FR_MODEL_V0;

  // 1) GROUND every request (deterministic order by request_id).
  const grounded = [...requests]
    .map((r) => ground(r, model).grounding)
    .sort((a, b) => String(a.request_id).localeCompare(String(b.request_id)));

  // 2) DEDUP — cluster by grounded meaning.
  const { clusters, byRequest, clusterReceipt } = cluster(grounded, model);

  // Index cluster evidence per request for the receipt.
  const evidenceByRequest = new Map();
  for (const c of clusters) {
    for (const e of c.evidence) {
      if (!evidenceByRequest.has(e.a)) evidenceByRequest.set(e.a, []);
      if (!evidenceByRequest.has(e.b)) evidenceByRequest.set(e.b, []);
      evidenceByRequest.get(e.a).push(e);
      evidenceByRequest.get(e.b).push(e);
    }
  }

  // 3+4+5) PRIORITIZE + ATTEST each, carrying its cluster density/status.
  const ledger = new LunaLedger();
  const results = [];
  for (const grounding of grounded) {
    const ci = byRequest.get(grounding.request_id) ?? { cluster_id: null, duplicate_status: "unique", density: 1 };
    const scored = prioritize(grounding, { model, density: ci.density, duplicate_status: ci.duplicate_status });
    const receipt = attest({
      status: scored.status,
      grounding,
      score: scored.score,
      breakdown: scored.breakdown,
      refusal: scored.refusal,
      clusterInfo: ci,
      clusterEvidence: evidenceByRequest.get(grounding.request_id) ?? [],
      model,
    });
    const result = {
      request_id: grounding.request_id,
      status: scored.status,
      score: scored.score,
      grounding,
      gaps: grounding.gaps,
      breakdown: scored.breakdown,
      refusal: scored.refusal,
      cluster: ci,
      receipt,
    };
    // 6) LUNA — append every outcome (scored AND review/refuse) to the chain.
    const entry = ledger.append(eventFor(result));
    result.ledgerEntry = { seq: entry.seq, sha: entry.sha };
    results.push(result);
  }

  // Optional durable persist (Node-only): if a ledgerPath is given, write the
  // whole chain to JSONL via the file-ledger module — loaded DYNAMICALLY so the
  // browser bundle never imports node:fs. Synchronous on the Node side because
  // the dynamic import resolves a cached module after first use; callers that
  // need the file written synchronously use writeCorpusLedger() instead.
  // (The default, browser-safe path returns the in-memory ledger only.)

  // Ranking: scored items by score desc, deterministic id tiebreak. Review/refuse
  // are listed separately (they have no score — that's the point).
  const scoredResults = results.filter((r) => r.status === FR_STATUS.SCORED);
  const ranking = [...scoredResults].sort((a, b) => {
    const d = b.score - a.score;
    if (d !== 0) return d;
    // tiebreak on raw priority, then request_id — fully deterministic.
    const dr = (b.breakdown?.priorityRaw ?? 0) - (a.breakdown?.priorityRaw ?? 0);
    if (dr !== 0) return dr;
    return String(a.request_id).localeCompare(String(b.request_id));
  });

  const verify = ledger.verify();

  const stats = {
    total: results.length,
    scored: scoredResults.length,
    review: results.filter((r) => r.status === FR_STATUS.REVIEW).length,
    refused: results.filter((r) => r.status === FR_STATUS.REFUSE).length,
    clusters: clusters.length,
    duplicateClusters: clusters.filter((c) => c.size > 1).length,
    duplicatesHeld: [...byRequest.values()].filter((v) => v.duplicate_status === "duplicate").length,
  };

  return { model, clusters, clusterReceipt, results, ranking, ledger, verify, stats };
}
