// PROOF — Determinism.
//
// The core claim of the engine: the same request, scored twice, produces a
// byte-identical priority_score AND a byte-identical receipt sha. And the
// governed model is content-addressed — its fingerprint is stable. If any of
// this drifts, the "provable prioritization" claim is dead, so these assertions
// are the floor. node:test, zero deps.

import { test } from "node:test";
import assert from "node:assert/strict";

import { FR_MODEL_V0, scoreOne, runCorpus } from "../lib/engine/index.mjs";
import { SYNTHETIC_REQUESTS } from "../lib/corpus/requests.mjs";

const REQ = {
  request_id: "REQ-001",
  text: "Let account admins download their invoices as a CSV file from the billing page.",
  fields: {
    product_area: "billing", persona: "account_admin", customer_segment: "mid_market",
    urgency: "high", impact_band: "moderate", effort_band: "s",
    reach_users_per_quarter: 4200, delivery_confidence: 1.0, value_confidence: 0.8,
  },
};

test("governed model fingerprint is stable + content-addressed", () => {
  assert.match(FR_MODEL_V0.modelFingerprint, /^[0-9a-f]{64}$/);
  // Two independent scores carry the SAME model fingerprint (the model is fixed).
  const a = scoreOne(REQ);
  const b = scoreOne(REQ);
  assert.equal(a.receipt.modelFingerprint, FR_MODEL_V0.modelFingerprint);
  assert.equal(b.receipt.modelFingerprint, FR_MODEL_V0.modelFingerprint);
});

test("same request, scored twice → identical score + identical receipt sha", () => {
  const a = scoreOne(REQ);
  const b = scoreOne(REQ);

  assert.equal(a.status, "SCORED");
  assert.equal(a.score, b.score, "scores diverged");
  assert.equal(a.receipt.receiptHash, b.receipt.receiptHash, "receipt shas diverged");
  assert.equal(a.receipt.payloadHash, b.receipt.payloadHash, "payload shas diverged");
  assert.equal(a.grounding.requestFingerprint, b.grounding.requestFingerprint, "request fingerprints diverged");
  // sha is a real 64-hex digest.
  assert.match(a.receipt.receiptHash, /^[0-9a-f]{64}$/);
});

test("key insertion order in fields does not change the score or sha", () => {
  // Build the same request with the field object in a DIFFERENT key order.
  const reordered = {
    request_id: REQ.request_id,
    text: REQ.text,
    fields: {
      value_confidence: 0.8, reach_users_per_quarter: 4200, effort_band: "s",
      urgency: "high", impact_band: "moderate", customer_segment: "mid_market",
      persona: "account_admin", product_area: "billing", delivery_confidence: 1.0,
    },
  };
  const a = scoreOne(REQ);
  const b = scoreOne(reordered);
  assert.equal(a.receipt.receiptHash, b.receipt.receiptHash, "canonical hashing is not order-independent");
});

test("whole-corpus run is reproducible: identical ranking, receipts, ledger head", () => {
  const a = runCorpus(SYNTHETIC_REQUESTS);
  const b = runCorpus(SYNTHETIC_REQUESTS);

  assert.deepEqual(
    a.ranking.map((r) => [r.request_id, r.score, r.receipt.receiptHash]),
    b.ranking.map((r) => [r.request_id, r.score, r.receipt.receiptHash]),
    "ranking / receipts not reproducible across runs"
  );
  assert.equal(a.verify.head, b.verify.head, "ledger head sha not reproducible");
  assert.equal(a.clusterReceipt.receiptHash, b.clusterReceipt.receiptHash, "cluster receipt not reproducible");
  assert.equal(a.verify.verdict, "PASS");
});

test("ranking is a strict, deterministic order (no ties without a tiebreak)", () => {
  const out = runCorpus(SYNTHETIC_REQUESTS);
  const ids = out.ranking.map((r) => r.request_id);
  // Re-running keeps the exact same id order.
  const out2 = runCorpus(SYNTHETIC_REQUESTS);
  assert.deepEqual(ids, out2.ranking.map((r) => r.request_id));
  // Scores are monotone non-increasing down the ranking.
  for (let i = 1; i < out.ranking.length; i++) {
    assert.ok(out.ranking[i - 1].score >= out.ranking[i].score, "ranking not sorted by score desc");
  }
});
