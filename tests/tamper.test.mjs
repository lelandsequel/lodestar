// PROOF — Tamper-detection (the LUNA hash-chain catches mutation).
//
// Every scored request and every refusal lands on an append-only, hash-chained
// ledger. The promise: you cannot quietly change a past decision. These tests
// write a real JSONL ledger to a temp dir, confirm it verifies PASS, then mutate
// it three ways — change a score, swap a sha, reorder a link — and assert the
// chain catches each with the right verdict (SHA_MISMATCH / BROKEN_LINK). If
// verify() ever returns PASS on a mutated ledger, the "system of record" claim is
// a lie, so these are load-bearing. node:test, zero deps.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { LunaLedger } from "../lib/engine/luna.mjs";
import { verifyLedgerFile, readLedger, writeCorpusLedger } from "../lib/engine/luna-file.mjs";
import { sha256, hashCanonical } from "../lib/engine/hash.mjs";
import { SYNTHETIC_REQUESTS } from "../lib/corpus/requests.mjs";

function freshLedgerFile() {
  const dir = mkdtempSync(join(tmpdir(), "fr-luna-"));
  const path = join(dir, "fr-luna.jsonl");
  writeCorpusLedger(path, SYNTHETIC_REQUESTS); // runs the corpus + writes the JSONL chain
  return { dir, path };
}

test("an untouched ledger verifies PASS", () => {
  const { dir, path } = freshLedgerFile();
  try {
    const v = verifyLedgerFile(path);
    assert.equal(v.verdict, "PASS");
    assert.ok(v.ok);
    assert.ok(v.entries_total > 0);
    assert.match(v.head, /^[0-9a-f]{64}$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("mutating an entry's payload (a score) is caught → SHA_MISMATCH", () => {
  const { dir, path } = freshLedgerFile();
  try {
    const lines = readFileSync(path, "utf8").trim().split("\n");
    // Find a SCORED entry and bump its score by 1 — without recomputing its sha.
    const idx = lines.findIndex((l) => {
      const e = JSON.parse(l);
      return e.event.event_type === "REQUEST_SCORED" && typeof e.event.score === "number";
    });
    assert.ok(idx >= 0, "no scored entry to tamper with");
    const entry = JSON.parse(lines[idx]);
    entry.event.score = entry.event.score + 1; // the silent edit
    lines[idx] = JSON.stringify(entry);
    writeFileSync(path, lines.join("\n") + "\n");

    const v = verifyLedgerFile(path);
    assert.equal(v.verdict, "SHA_MISMATCH", "mutated payload not caught");
    assert.equal(v.ok, false);
    assert.equal(v.brokeAt, idx, "did not point at the tampered entry");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("forging a sha to match the mutation still breaks the NEXT link → BROKEN_LINK", () => {
  const { dir, path } = freshLedgerFile();
  try {
    const entries = readLedger(path);
    assert.ok(entries.length >= 3);
    // Recompute the tampered entry's sha so IT passes, but leave the next entry's
    // parent_sha pointing at the OLD sha → the chain link is now broken.
    const i = 1;
    entries[i].event.score = (entries[i].event.score ?? 0) + 1;
    // forge a self-consistent sha for entry i (so IT passes), leaving the next link stale
    entries[i].sha = sha256(hashCanonical({ seq: entries[i].seq, parent_sha: entries[i].parent_sha, event: entries[i].event }));
    writeFileSync(path, entries.map((e) => JSON.stringify(e)).join("\n") + "\n");

    const v = verifyLedgerFile(path);
    assert.equal(v.ok, false, "forged-sha tamper slipped through");
    assert.equal(v.verdict, "BROKEN_LINK", "forging a sha should break the next parent link");
    assert.equal(v.brokeAt, i + 1, "the break should surface at the following entry");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a genesis with a non-zero parent is caught → BAD_GENESIS", () => {
  const { dir, path } = freshLedgerFile();
  try {
    const entries = readLedger(path);
    entries[0].parent_sha = "f".repeat(64); // genesis must point at the zero hash
    writeFileSync(path, entries.map((e) => JSON.stringify(e)).join("\n") + "\n");
    const v = verifyLedgerFile(path);
    assert.equal(v.ok, false);
    assert.equal(v.verdict, "BAD_GENESIS");
    assert.equal(v.brokeAt, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("in-memory ledger catches a mutated entry too", () => {
  const led = new LunaLedger();
  led.append({ event_type: "REQUEST_SCORED", request_id: "A", score: 50 });
  led.append({ event_type: "REQUEST_SCORED", request_id: "B", score: 60 });
  led.append({ event_type: "REQUEST_REFUSED", request_id: "C", score: null });
  assert.equal(led.verify().verdict, "PASS");
  // Reach in and tamper directly.
  led.entries[1].event.score = 999;
  const v = led.verify();
  assert.equal(v.ok, false);
  assert.equal(v.verdict, "SHA_MISMATCH");
  assert.equal(v.brokeAt, 1);
});
