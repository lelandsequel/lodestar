// Feature-Request Engine — LUNA durable JSONL-file ledger (Node-only).
//
// The ONLY module in the engine that touches node:fs. It is imported solely by
// Node-side callers (the tests, the CLI) — never by the browser app, which uses
// the in-memory LunaLedger from ./luna.mjs. Keeping the file-IO here is what lets
// the rest of the engine stay browser-safe for the static-export app.
//
// Same chain math as the in-memory ledger: each entry's sha commits to
// { seq, parent_sha, event } and to the previous entry's sha. 🐦‍⬛ + 🔑

import { readFileSync, writeFileSync, existsSync, appendFileSync } from "node:fs";
import { GENESIS_PARENT, verifyEntries, computeSha } from "./luna.mjs";
import { runCorpus } from "./index.mjs";

/** Node-only: run a corpus and persist its LUNA chain to a JSONL file. */
export function writeCorpusLedger(path, requests) {
  const out = runCorpus(requests);
  writeFileSync(path, out.ledger.toJSONL());
  return out;
}

/** Read a JSONL ledger file into entries (skips blank lines). */
export function readLedger(path) {
  if (!existsSync(path)) return [];
  const text = readFileSync(path, "utf8");
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line));
}

/** Append one event to a JSONL ledger file; returns the appended entry. */
export function appendLedgerEvent(path, event) {
  const existing = readLedger(path);
  const seq = existing.length;
  const parent_sha = existing.length ? existing[existing.length - 1].sha : GENESIS_PARENT;
  const sha = computeSha(seq, parent_sha, event);
  const entry = { seq, parent_sha, event, sha };
  appendFileSync(path, JSON.stringify(entry) + "\n");
  return entry;
}

/** Verify a JSONL ledger file on disk. */
export function verifyLedgerFile(path) {
  return verifyEntries(readLedger(path));
}

/** Overwrite a JSONL ledger file from an in-memory ledger (used by the runtime to persist). */
export function writeLedgerFile(path, ledger) {
  writeFileSync(path, ledger.toJSONL());
}
