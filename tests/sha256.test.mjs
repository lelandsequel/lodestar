// PROOF — the pure-JS SHA-256 equals node:crypto (so browser == Node, exactly).
//
// The engine ships its own synchronous SHA-256 so it runs identically in the
// browser and in Node. That only holds if the pure-JS digest is bit-for-bit the
// real SHA-256. This pins it against node:crypto over empty, ASCII, unicode, and
// long inputs — plus the engine's own canonical hashes. If these ever diverge,
// every receipt sha in the browser would differ from the tests, so this is the
// guardrail under the "isomorphic engine" claim.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import { sha256Hex } from "../lib/engine/sha256.mjs";
import { hashCanonical } from "../lib/engine/hash.mjs";

const ref = (s) => createHash("sha256").update(s, "utf8").digest("hex");

test("pure-JS sha256Hex matches node:crypto across input shapes", () => {
  const cases = [
    "",
    "a",
    "abc",
    "The quick brown fox jumps over the lazy dog",
    "feature-request",
    "ünïcödé — 🐦‍⬛ + 🔑 — naïve façade",
    "x".repeat(55), // just under a block
    "y".repeat(56), // forces an extra padding block
    "z".repeat(64), // exactly one block of payload
    "w".repeat(1000),
    JSON.stringify({ a: 1, b: [2, 3], c: { d: "e" } }),
  ];
  for (const c of cases) {
    assert.equal(sha256Hex(c), ref(c), `digest mismatch for input length ${c.length}`);
  }
});

test("hashCanonical produces a real 64-hex SHA-256 and is order-independent", () => {
  const a = hashCanonical({ x: 1, y: 2, z: [3, 4] });
  const b = hashCanonical({ z: [3, 4], y: 2, x: 1 });
  assert.equal(a, b, "canonical hash must be key-order independent");
  assert.match(a, /^[0-9a-f]{64}$/);
  // It equals node:crypto over the canonical (sorted) JSON.
  assert.equal(a, ref(JSON.stringify({ x: 1, y: 2, z: [3, 4] })));
});
