# LODESTAR — feature requests, prioritized with a receipt

A chamber-reimagined feature-request product. Type a plain-language request; it gets
**grounded** into a governed model, **de-duplicated by meaning** against everything in
flight, **scored** on reach × impact × effort + urgency, and **receipted** — and every
score re-runs identically. When a request is too vague to score honestly, it returns
**REVIEW / REFUSE** instead of a guessed number.

Deterministic · keyless · clone-and-run. The whole engine is isomorphic (same code in
Node tests and the browser), with a pure-JS SHA-256 so there's no `node:crypto`, no
async WebCrypto, no API key anywhere.

## The engine (the load-bearing layer)

Instantiates the proven STRATA v0 pattern for the feature-request domain:

```
INTAKE → STRATA GROUND → DEDUP/CLUSTER → PRIORITIZE (Agility) → STRATA ATTEST → LUNA
```

| File | Stage |
|---|---|
| `lib/engine/model.mjs` | Governed semantic model `FR_MODEL_V0`, content-hashed to a `modelFingerprint` |
| `lib/engine/ground.mjs` | Shape a plain-language request into the model's typed slots; surface missing/ambiguous fields |
| `lib/engine/dedup.mjs` | Cluster near-duplicates by **grounded meaning** (structural + key-concept overlap), keyless |
| `lib/engine/prioritize.mjs` | The Agility score (RICE × urgency), §0-gated: REVIEW/REFUSE instead of a fabricated number |
| `lib/engine/attest.mjs` | STRATA receipt: model fingerprint · formula · inputs · cluster evidence · receipt hash |
| `lib/engine/luna.mjs` | Tamper-evident hash-chain ledger + `verify()` (browser-safe, in-memory) |
| `lib/engine/luna-file.mjs` | Node-only durable JSONL ledger (the only `node:fs` in the engine) |
| `lib/engine/index.mjs` | Orchestrator: `scoreOne()` and `runCorpus()` |
| `lib/corpus/requests.mjs` | 37 **fictional** synthetic requests (6 duplicate clusters + ambiguous cases) |

## Run it

```bash
npm install
npm test            # 26/26 — determinism, refusal, tamper-detection, dedup, sha256-equivalence
npm run engine:demo # CLI proof: clusters, refusals, ranking, determinism, ledger PASS
npm run build       # static export → ./out
npm run dev         # http://localhost:3000
```

## Proof (all test-gated)

- **Determinism** — same request twice → identical `priority_score` **and** receipt sha; whole-corpus run reproducible (ranking, receipts, ledger head). `tests/determinism.test.mjs`
- **Refusal (§0)** — missing fields → `REFUSE`; ambiguous grounding → `REVIEW`; no refused/review item ever carries a score. `tests/refusal.test.mjs`
- **Tamper-detection** — mutate a ledger entry → `SHA_MISMATCH`; forge a sha → `BROKEN_LINK`; bad genesis → `BAD_GENESIS`. `tests/tamper.test.mjs`
- **Dedup by meaning** — the 4 intended near-dup sets merge across different wordings; same-area-different-feature stays separate. `tests/dedup.test.mjs`

## The app (foundation + intake)

A calm left-rail app shell rendered from a **screen registry** (`app/registry.ts`).
The **Intake** screen is built; `triage-list`, `request-detail`, and `guided-tour` are
clean placeholders with the engine hooks wired, for the Screen agents to fill without
collisions.

- `app/Shell.tsx` — left rail + reading column, monoline icons, standing proof block
- `app/engine.ts` — the typed app ↔ engine bridge (the only seam the screens bind to)
- `app/IntakeScreen.tsx` + `app/derive.ts` — the live, type-a-request screen (results first)
- `app/globals.css` — Littlebird tokens (warm-neutral base, near-black ink, one restrained purple accent)

**Synthetic data only.** Zero real product names, people, or internal data — a fictional
B2B SaaS corpus, by design.

🐦‍⬛ + 🔑
