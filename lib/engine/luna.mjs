// Feature-Request Engine — LUNA, the tamper-evident hash-chain ledger.
//
// Every scored request AND every refusal/review lands here as an append-only,
// hash-chained event. Each entry's `sha` is computed over { seq, parent_sha,
// event } — so each line commits to the one before it. Change any past entry's
// content and its sha no longer matches; change a sha and the NEXT entry's
// parent link breaks. verify() walks the chain and returns PASS, or the exact
// failure (SHA_MISMATCH / BROKEN_LINK / BAD_GENESIS) and where.
//
// Two modes, same chain math:
//   • in-memory  (LunaLedger class)  — for the app/runtime; no disk needed.
//   • JSONL file (append/verify fns) — for durable proof + the tamper test.
//
// This re-instantiates the STRATA/LUNA ledger pattern self-contained. The
// closure grammar when a chain is whole: the chain holds.
//
// BROWSER-SAFE: this module imports NO node builtins — only the pure hash. The
// in-memory LunaLedger + verifyEntries run identically in the browser app. The
// durable JSONL-file path (readLedger/appendLedgerEvent/verifyLedgerFile) lives in
// the sibling ./luna-file.mjs, which is the ONLY place node:fs is touched, so it
// is imported solely by Node-side callers (tests, CLI). 🐦‍⬛ + 🔑

import { sha256, hashCanonical } from "./hash.mjs";

export const GENESIS_PARENT = "0".repeat(64);

/** The body whose sha is the entry's commitment. Canonicalized for determinism. */
function entryBody(seq, parent_sha, event) {
  return hashCanonical({ seq, parent_sha, event });
}

function computeSha(seq, parent_sha, event) {
  // sha over the canonical body string (so key order can never change the hash).
  return sha256(entryBody(seq, parent_sha, event));
}

// ─────────────────────────────────────────────────────────────────────────────
// In-memory ledger (runtime / app bridge).
// ─────────────────────────────────────────────────────────────────────────────
export class LunaLedger {
  constructor() {
    /** @type {Array<{seq:number,parent_sha:string,event:object,sha:string}>} */
    this.entries = [];
  }

  get head() {
    return this.entries.length ? this.entries[this.entries.length - 1] : null;
  }

  /** Append an event; returns the full entry (with its sha). */
  append(event) {
    const seq = this.entries.length;
    const parent_sha = this.head ? this.head.sha : GENESIS_PARENT;
    const sha = computeSha(seq, parent_sha, event);
    const entry = { seq, parent_sha, event, sha };
    this.entries.push(entry);
    return entry;
  }

  /** Walk the chain; tamper-evident. */
  verify() {
    return verifyEntries(this.entries);
  }

  /** Serialize to JSONL (one entry per line). */
  toJSONL() {
    return this.entries.map((e) => JSON.stringify(e)).join("\n") + (this.entries.length ? "\n" : "");
  }

  /** All entries for one request_id (short receipts). */
  receiptsFor(request_id) {
    return this.entries
      .filter((e) => e.event && e.event.request_id === request_id)
      .map((e) => ({ seq: e.seq, type: e.event.event_type, sha: e.sha, short: e.sha.slice(0, 12) }));
  }
}

/** Pure chain verification over an array of entries. */
export function verifyEntries(entries) {
  let parent = GENESIS_PARENT;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.seq !== i) {
      return { verdict: "BROKEN_LINK", ok: false, brokeAt: i, reason: `seq out of order (expected ${i}, got ${e.seq})`, entries_total: entries.length };
    }
    if (e.parent_sha !== parent) {
      const reason = i === 0 ? "genesis parent is not the zero hash" : "parent_sha does not match previous entry sha";
      return { verdict: i === 0 ? "BAD_GENESIS" : "BROKEN_LINK", ok: false, brokeAt: i, reason, entries_total: entries.length };
    }
    const expected = computeSha(e.seq, e.parent_sha, e.event);
    if (expected !== e.sha) {
      return { verdict: "SHA_MISMATCH", ok: false, brokeAt: i, reason: "recomputed sha does not match stored sha (entry mutated)", entries_total: entries.length };
    }
    parent = e.sha;
  }
  return { verdict: "PASS", ok: true, brokeAt: -1, reason: "chain holds", entries_total: entries.length, head: entries.length ? entries[entries.length - 1].sha : null };
}

// The chain-body helper + genesis constant are re-exported for the file-ledger
// module (./luna-file.mjs), which is the ONLY place node:fs is imported.
export { computeSha };
