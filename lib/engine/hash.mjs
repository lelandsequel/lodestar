// Feature-Request Engine — canonical hashing primitive.
//
// The whole engine's determinism rests here. `hashCanonical` serializes any
// JSON-able value with SORTED keys at every level, then SHA-256s it. Two values
// that are deeply equal — regardless of key insertion order — produce the SAME
// hash, on any machine, forever. That is what makes a fingerprint a fingerprint
// and a receipt a receipt: byte-identical inputs ⇒ byte-identical sha.
//
// This mirrors the STRATA/LUNA `hashCanonical` pattern (re-built self-contained;
// nothing is imported from the proprietary Codex engine). The hash primitive is a
// pure-JS synchronous SHA-256 (./sha256.mjs) so the WHOLE engine is isomorphic:
// byte-identical in Node tests and in the browser static-export, no `node:crypto`,
// no async WebCrypto. Verified equal to node:crypto in tests/sha256.test.mjs.

import { sha256Hex } from "./sha256.mjs";

/** Stable JSON: object keys sorted recursively so serialization is canonical. */
export function canonicalize(value) {
  return JSON.stringify(sortDeep(value));
}

function sortDeep(value) {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      const v = value[key];
      if (v === undefined) continue; // undefined is not JSON; drop it deterministically
      out[key] = sortDeep(v);
    }
    return out;
  }
  return value;
}

/** SHA-256 over the canonical serialization. Full 64-hex digest. */
export function hashCanonical(value) {
  return sha256Hex(canonicalize(value));
}

/** Short 12-hex prefix — for human-facing receipt ids. Never used for verification. */
export function shortHash(value) {
  return hashCanonical(value).slice(0, 12);
}

/** SHA-256 over a raw string (used by the LUNA ledger over its line bodies). */
export function sha256(str) {
  return sha256Hex(str);
}
