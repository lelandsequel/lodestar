// PROOF — Refusal (§0: the engine refuses to fabricate a score).
//
// The discipline that makes this product trustworthy: when a request is missing
// material fields or is ambiguous, the engine returns REVIEW/REFUSE with reasons
// and recovery — it never emits a guessed priority_score. These tests are the
// adversarial ones (the §0 Pan will try to break): they assert that NO numeric
// score leaks out of an unprovable request, and that REVIEW (recoverable) and
// REFUSE (hard-missing) are correctly distinguished. node:test, zero deps.

import { test } from "node:test";
import assert from "node:assert/strict";

import { scoreOne, runCorpus, FR_STATUS } from "../lib/engine/index.mjs";
import { SYNTHETIC_REQUESTS } from "../lib/corpus/requests.mjs";

test("missing required fields → REFUSE, score is null, reasons given", () => {
  const r = scoreOne({
    request_id: "REQ-900",
    text: "Make the dashboard better.",
    fields: { product_area: "reporting_analytics", persona: "internal_operator" },
  });
  assert.equal(r.status, FR_STATUS.REFUSE);
  assert.equal(r.score, null, "a refused request must not carry a score");
  assert.equal(r.breakdown, null);
  assert.ok(r.refusal, "refusal payload missing");
  assert.equal(r.refusal.code, "MISSING_REQUIRED_INPUT");
  assert.ok(r.refusal.why.length > 0, "refusal must explain why");
  assert.ok(r.refusal.recovery.length > 0, "refusal must offer recovery");
  // The receipt still exists (refusals are ledgered honestly) and is a real sha.
  assert.match(r.receipt.receiptHash, /^[0-9a-f]{64}$/);
  assert.equal(r.receipt.status, "REFUSE");
  assert.equal(r.receipt.score, null);
});

test("ambiguous product area (two areas at once) → REVIEW, not a guess", () => {
  const r = scoreOne({
    request_id: "REQ-901",
    text: "Send an email alert when an invoice payment fails so the finance team knows about the billing problem.",
    fields: {
      persona: "finance_team", customer_segment: "mid_market", urgency: "high",
      impact_band: "moderate", effort_band: "s", reach_users_per_quarter: 1500,
      delivery_confidence: 0.8, value_confidence: 0.8,
    },
  });
  assert.equal(r.status, FR_STATUS.REVIEW, "ambiguous grounding should be REVIEW (human-recoverable)");
  assert.equal(r.score, null, "a request in REVIEW must not carry a score");
  assert.equal(r.refusal.code, "AMBIGUOUS_GROUNDING");
  const ambiguousFields = r.refusal.ambiguous.map((a) => a.field);
  assert.ok(ambiguousFields.includes("product_area"), "the ambiguous field should be named");
});

test("ambiguous persona (two personas named) → REVIEW", () => {
  const r = scoreOne({
    request_id: "REQ-904",
    text: "Search should be faster for both the support agent and the developer partner using the lookup.",
    fields: {
      product_area: "search", customer_segment: "all", urgency: "high",
      impact_band: "moderate", effort_band: "m", reach_users_per_quarter: 5000,
      delivery_confidence: 0.8, value_confidence: 0.8,
    },
  });
  assert.equal(r.status, FR_STATUS.REVIEW);
  assert.equal(r.score, null);
  assert.ok(r.refusal.ambiguous.some((a) => a.field === "persona"));
});

test("no required field can be silently defaulted into a score", () => {
  // Drop reach only — everything else present. Must REFUSE (reach is required).
  const r = scoreOne({
    request_id: "REQ-XREACH",
    text: "Add a weekly email digest of key reporting metrics for finance teams.",
    fields: {
      product_area: "notifications", persona: "finance_team", customer_segment: "mid_market",
      urgency: "low", impact_band: "minor", effort_band: "s",
      delivery_confidence: 1.0, value_confidence: 0.5,
      // reach_users_per_quarter intentionally absent
    },
  });
  assert.equal(r.status, FR_STATUS.REFUSE);
  assert.equal(r.score, null);
  assert.ok(r.refusal.blocking.some((b) => b.field === "reach_users_per_quarter"));
});

test("a non-governed band value is refused (not coerced)", () => {
  const r = scoreOne({
    request_id: "REQ-BADBAND",
    text: "Add saved search filters for support agents.",
    fields: {
      product_area: "search", persona: "support_agent", customer_segment: "all",
      urgency: "medium", impact_band: "ENORMOUS" /* not a governed band */, effort_band: "s",
      reach_users_per_quarter: 3900, delivery_confidence: 1.0, value_confidence: 0.8,
    },
  });
  assert.equal(r.status, FR_STATUS.REFUSE);
  assert.equal(r.score, null);
});

test("across the whole corpus, NO refused/review item carries a score", () => {
  const out = runCorpus(SYNTHETIC_REQUESTS);
  const leaks = out.results.filter((r) => r.status !== "SCORED" && r.score !== null);
  assert.equal(leaks.length, 0, `fabricated scores leaked: ${leaks.map((l) => l.request_id).join(", ")}`);

  // And there is at least one of each kind, so the gate is demonstrably firing.
  assert.ok(out.stats.refused >= 1, "expected at least one REFUSE in the corpus");
  assert.ok(out.stats.review >= 1, "expected at least one REVIEW in the corpus");
});
