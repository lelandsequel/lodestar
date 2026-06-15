// PROOF — Dedup clusters by MEANING, not keywords.
//
// The claim that makes this more than a spreadsheet: two requests that MEAN the
// same thing cluster even when their words differ, and two requests that share
// surface words but mean different things do NOT. These tests pin the intended
// near-duplicate sets (CSV/billing export, SSO, dark mode, bulk import), prove a
// low raw-word-overlap pair still clusters on its grounded structure, prove a
// same-area-but-different-feature pair stays separate, and check the cluster
// receipt is deterministic. node:test, zero deps.

import { test } from "node:test";
import assert from "node:assert/strict";

import { ground, cluster, similarity, runCorpus, FR_MODEL_V0 } from "../lib/engine/index.mjs";
import { SYNTHETIC_REQUESTS } from "../lib/corpus/requests.mjs";

const OUT = runCorpus(SYNTHETIC_REQUESTS);

/** cluster_id that a given request_id landed in. */
function clusterOf(id) {
  const c = OUT.clusters.find((c) => c.members.includes(id));
  return c ? c.cluster_id : null;
}
/** assert a set of ids all share one cluster. */
function assertMerged(name, ids) {
  const cids = ids.map(clusterOf);
  assert.equal(new Set(cids).size, 1, `${name} did not merge into one cluster: ${ids.map((id, i) => `${id}->${cids[i]}`).join(", ")}`);
  const c = OUT.clusters.find((c) => c.cluster_id === cids[0]);
  assert.equal(c.size, ids.length, `${name} cluster has unexpected size`);
}

test("CSV/billing export near-dups merge despite different wording", () => {
  // REQ-001 says "download invoices as CSV"; REQ-002 "export billing statements";
  // REQ-003 "export invoice data to CSV"; REQ-004 "export billing invoices as csv".
  assertMerged("CSV-billing", ["REQ-001", "REQ-002", "REQ-003", "REQ-004"]);
});

test("SSO / SAML near-dups merge (single high-signal concept)", () => {
  // "SSO via SAML", "single sign-on support (SAML)", "SAML single sign-on".
  assertMerged("SSO", ["REQ-010", "REQ-011", "REQ-012"]);
});

test("dark-mode near-dups merge across iOS/Android/phone phrasings", () => {
  assertMerged("dark-mode", ["REQ-020", "REQ-021", "REQ-022"]);
});

test("bulk user import near-dups merge", () => {
  assertMerged("bulk-import", ["REQ-030", "REQ-031"]);
});

test("a low raw-word-overlap pair STILL clusters on grounded meaning", () => {
  // REQ-001 vs REQ-002 share few literal words, but ground to the same meaning.
  const g1 = ground(SYNTHETIC_REQUESTS.find((r) => r.request_id === "REQ-001"), FR_MODEL_V0).grounding;
  const g2 = ground(SYNTHETIC_REQUESTS.find((r) => r.request_id === "REQ-002"), FR_MODEL_V0).grounding;
  const s = similarity(g1, g2);
  // raw-word jaccard on the distilled key-concepts is modest, but the meaning
  // overlap (coefficient) and structural agreement are strong — that's the point.
  assert.ok(s.sameArea === 1, "should agree on product area");
  assert.ok(s.conceptOverlap >= 0.6, "grounded key-concepts should overlap strongly");
  assert.ok(s.sharedConcepts.includes("csv") && s.sharedConcepts.includes("export"));
  assert.equal(clusterOf("REQ-001"), clusterOf("REQ-002"));
});

test("same area, DIFFERENT feature → does NOT cluster (precision)", () => {
  // REQ-053 (MFA enforcement) and REQ-057 (audit log) are both access_security +
  // account_admin, but they are different features — must stay separate.
  assert.notEqual(clusterOf("REQ-053"), clusterOf("REQ-057"), "MFA and audit-log wrongly merged");
  // REQ-041 (GDPR delete) is also access_security but a different feature again.
  assert.notEqual(clusterOf("REQ-041"), clusterOf("REQ-053"));
});

test("an ambiguous (REVIEW-bound) request is NOT pulled into a duplicate cluster", () => {
  // REQ-904 grounds to area=search but has an ambiguous persona → it must pass
  // through as `unique`, never flagged as a duplicate of the real search requests.
  const r904 = OUT.results.find((r) => r.request_id === "REQ-904");
  assert.equal(r904.status, "REVIEW");
  assert.equal(r904.cluster.duplicate_status, "unique");
  const c = OUT.clusters.find((c) => c.members.includes("REQ-904"));
  assert.equal(c.size, 1, "a REVIEW request must be its own singleton, not a cluster duplicate");
});

test("there are at least 4 real duplicate clusters and the receipt is deterministic", () => {
  const dupClusters = OUT.clusters.filter((c) => c.size > 1);
  assert.ok(dupClusters.length >= 4, `expected ≥4 duplicate clusters, got ${dupClusters.length}`);

  // Every duplicate cluster names exactly one primary and the rest as duplicates.
  for (const c of dupClusters) {
    const dupes = c.members.filter((id) => OUT.results.find((r) => r.request_id === id).cluster.duplicate_status === "duplicate");
    const prims = c.members.filter((id) => OUT.results.find((r) => r.request_id === id).cluster.duplicate_status === "primary");
    assert.equal(prims.length, 1, `cluster ${c.cluster_id} should have exactly one primary`);
    assert.equal(dupes.length, c.size - 1, `cluster ${c.cluster_id} duplicate count mismatch`);
    assert.ok(c.evidence.length >= 1, `cluster ${c.cluster_id} should carry pairwise evidence`);
  }

  // The cluster receipt is reproducible.
  const again = runCorpus(SYNTHETIC_REQUESTS);
  assert.equal(OUT.clusterReceipt.receiptHash, again.clusterReceipt.receiptHash);
  assert.match(OUT.clusterReceipt.receiptHash, /^[0-9a-f]{64}$/);
});
