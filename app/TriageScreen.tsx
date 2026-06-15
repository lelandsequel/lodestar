"use client";

// Triage board — the hero screen.
//
// The whole synthetic corpus, RANKED by the real deterministic priority_score
// (never upvotes), with near-duplicates COLLAPSED into one row ("N requests ·
// cluster"). Each row leads with its score + tier — SHOW RESULTS FIRST — and the
// "how it scored" receipt (formula, inputs, cluster evidence, the hashes) lives
// behind a quiet expand, reachable but never forced.
//
// REVIEW / REFUSE requests are surfaced honestly in their own section: no score,
// not hidden, not faked — the exact missing/ambiguous fields, straight from the
// engine. All values come from runWholeCorpus(); this screen only renders. 🐦‍⬛ + 🔑

import { useMemo, useState } from "react";

import type { TriageView, BoardRow, HeldItem, Tier } from "./triage-derive";
import { TIER_LABEL } from "./triage-derive";

const TIER_ORDER: Tier[] = ["now", "next", "later", "backlog"];

export default function TriageScreen({ view }: { view: TriageView }) {
  const [filter, setFilter] = useState<Tier | "all">("all");
  const [openRow, setOpenRow] = useState<string | null>(null);

  const maxScore = useMemo(
    () => view.rows.reduce((m, r) => Math.max(m, r.score), 1),
    [view.rows]
  );

  const visibleRows = useMemo(
    () => (filter === "all" ? view.rows : view.rows.filter((r) => r.tier === filter)),
    [view.rows, filter]
  );

  // Group the (already-ranked) rows under their tier, preserving rank order.
  const groups = useMemo(() => {
    const out: { tier: Tier; rows: BoardRow[] }[] = [];
    for (const t of TIER_ORDER) {
      const rs = visibleRows.filter((r) => r.tier === t);
      if (rs.length) out.push({ tier: t, rows: rs });
    }
    return out;
  }, [visibleRows]);

  const tierCounts = useMemo(() => {
    const c: Record<Tier, number> = { now: 0, next: 0, later: 0, backlog: 0 };
    for (const r of view.rows) c[r.tier]++;
    return c;
  }, [view.rows]);

  // running rank index across groups (so the rank reflects the full board order)
  let rank = 0;

  return (
    <div className="board">
      {/* ── Summary strip — quiet counts, the trust posture in view ──────────── */}
      <div className="board-summary">
        <span className="stat-pill">
          <span className="n">{view.stats.boardRows}</span>
          <span className="l">ranked rows</span>
        </span>
        <span className="stat-pill accent">
          <span className="n">{view.stats.duplicateClusters}</span>
          <span className="l">duplicate clusters · {view.stats.duplicatesHeld} held</span>
        </span>
        <span className="stat-pill">
          <span className="n">{view.stats.review + view.stats.refused}</span>
          <span className="l">held for review / refused</span>
        </span>
        <span className="stat-pill">
          <span className="n">{view.stats.total}</span>
          <span className="l">requests in flight</span>
        </span>
      </div>

      {/* ── Tier filter — a lens, the score still leads each row ──────────────── */}
      <div className="board-controls">
        <span className="label" style={{ margin: 0 }}>Tier</span>
        <button
          type="button"
          className={`chip${filter === "all" ? " active" : ""}`}
          onClick={() => setFilter("all")}
        >
          All · {view.rows.length}
        </button>
        {TIER_ORDER.map((t) => (
          <button
            key={t}
            type="button"
            className={`chip${filter === t ? " active" : ""}`}
            onClick={() => setFilter(t)}
            disabled={tierCounts[t] === 0}
          >
            {TIER_LABEL[t]} · {tierCounts[t]}
          </button>
        ))}
        <span className="muted" style={{ fontSize: "0.78rem", marginLeft: "auto" }}>
          Ranked by priority_score — not upvotes. Duplicates collapsed.
        </span>
      </div>

      {/* ── The ranked board ─────────────────────────────────────────────────── */}
      <div className="board-list">
        {groups.map((g) => (
          <div key={g.tier} style={{ display: "contents" }}>
            <div className="board-group-label">
              <TierPip tier={g.tier} />
              {TIER_LABEL[g.tier]}
              <span className="count">· {g.rows.length}</span>
            </div>
            {g.rows.map((r) => {
              rank += 1;
              return (
                <Row
                  key={r.key}
                  row={r}
                  rank={rank}
                  pct={Math.round((r.score / maxScore) * 100)}
                  open={openRow === r.key}
                  onToggle={() => setOpenRow(openRow === r.key ? null : r.key)}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* ── Held: REVIEW / REFUSE — honest, no score ─────────────────────────── */}
      {view.held.length > 0 && (
        <div className="section" style={{ marginTop: "2.4rem" }}>
          <div className="section-label">Held for review &amp; refused — no fabricated score</div>
          <p className="muted" style={{ fontSize: "0.85rem", lineHeight: 1.55, margin: "0 0 1rem", maxWidth: 620 }}>
            These requests can&apos;t be honestly scored yet — they&apos;re missing material fields or ground to more
            than one meaning. The engine returns <strong style={{ color: "var(--ink-2)" }}>REVIEW</strong> or{" "}
            <strong style={{ color: "var(--ink-2)" }}>REFUSE</strong> with the exact gaps, instead of guessing a number.
          </p>
          <div className="held-list">
            {view.held.map((h) => (
              <HeldCard key={h.request_id} item={h} />
            ))}
          </div>
        </div>
      )}

      {/* ── How the board works — disclosed lens, not a hidden formula ───────── */}
      <div className="section" style={{ marginTop: "2.4rem" }}>
        <details className="receipt">
          <summary>
            <Chevron /> How this board is built
          </summary>
          <div className="receipt-body">
            <p style={{ fontSize: "0.88rem", color: "var(--ink-2)", lineHeight: 1.6 }}>
              Every row is ranked by the deterministic <code>priority_score</code> — a 0–100 log-map of{" "}
              <span className="mono" style={{ fontSize: "0.82rem" }}>
                reach × impact × confidence ÷ effort, weighted by urgency
              </span>{" "}
              — computed by the governed model, not by votes. Near-duplicates are collapsed by{" "}
              <em>meaning</em> into one cluster row, represented by the highest-scoring member; expand a clustered
              row to see every member and the engine&apos;s keep / hold call. The tier buckets are a reading lens
              over the same score:
            </p>
            <div className="kv-grid">
              <div className="kv"><span className="k">Now</span><span className="v mono">score ≥ 70</span></div>
              <div className="kv"><span className="k">Next</span><span className="v mono">55–69</span></div>
              <div className="kv"><span className="k">Later</span><span className="v mono">40–54</span></div>
              <div className="kv"><span className="k">Backlog</span><span className="v mono">&lt; 40</span></div>
            </div>
            <div>
              <div className="label">Provenance</div>
              <Field k="governed model fingerprint" v={view.modelFingerprint} />
              {view.ledger.head && <Field k="ledger head sha" v={view.ledger.head} />}
              <p className="muted" style={{ fontSize: "0.76rem", marginTop: "0.6rem", lineHeight: 1.5 }}>
                The ledger verdict is <strong style={{ color: "var(--ok)" }}>{view.ledger.verdict}</strong> across{" "}
                {view.ledger.entries} entries — every scored, reviewed, and refused outcome is hash-chained. Re-run
                the corpus and every score, cluster, and hash on this board is identical.
              </p>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}

// ── A single ranked board row ─────────────────────────────────────────────────
function Row({
  row,
  rank,
  pct,
  open,
  onToggle,
}: {
  row: BoardRow;
  rank: number;
  pct: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="board-row-wrap" style={{ display: "contents" }}>
      <div className="board-row">
        <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
          <span className="row-rank">{rank}</span>
          <div className="row-score">
            <span className="num">{row.score}</span>
            <span className="cap">score</span>
            <div className="row-meter"><span style={{ width: `${pct}%` }} /></div>
          </div>
        </div>

        <div className="row-main">
          <div className="row-title">{row.title}</div>
          <div className="row-meta">
            <span className="area">{row.area}</span>
            <span className="dot" />
            <span>{row.persona}</span>
            <span className="dot" />
            <span>{row.team}</span>
            <span className="dot" />
            <span>{row.reachLabel} reach/q</span>
            {row.isCluster && (
              <span className="flag cluster" title="Near-duplicates collapsed by meaning">
                <ClusterIcon /> {row.clusterSize} requests · cluster
              </span>
            )}
            {row.regulatory && (
              <span className="flag reg" title="Cites a hard regulatory obligation">
                <ShieldIcon /> regulatory
              </span>
            )}
          </div>
        </div>

        <div className="row-right">
          <span className={`tier ${row.tier}`}>
            <span className="pip" /> {row.tierLabel}
          </span>
          <button
            type="button"
            className="row-disclose"
            aria-expanded={open}
            aria-label={open ? "Hide how it scored" : "Show how it scored"}
            title="How it scored"
            onClick={onToggle}
          >
            <Chevron />
          </button>
        </div>
      </div>

      {open && <RowDetail row={row} />}
    </div>
  );
}

// ── The expand: members (if a cluster), what it understood, the receipt ───────
function RowDetail({ row }: { row: BoardRow }) {
  return (
    <div className="row-detail">
      {/* the source text — the row title is a summary; show the real request */}
      <div>
        <div className="sub-head">The request</div>
        <p style={{ fontSize: "0.9rem", color: "var(--ink)", lineHeight: 1.55 }}>
          <span className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-3)" }}>{row.request_id}</span>{" "}
          — {row.rawText}
        </p>
      </div>

      {/* cluster members — the dedup made visible (keep / hold) */}
      {row.isCluster && (
        <div>
          <div className="sub-head">
            Collapsed cluster — {row.clusterSize} requests mean the same thing ({row.heldCount} held as duplicates)
          </div>
          <div className="members">
            {row.members.map((m) => (
              <div className="member" key={m.request_id}>
                <span className="m-id">{m.request_id}</span>
                <span className="m-title">{m.title}</span>
                <span className="m-right">
                  <span className="m-score">{m.score ?? "—"}</span>
                  <span className={`role ${m.role}`}>{m.roleLabel}</span>
                </span>
              </div>
            ))}
          </div>
          {row.sharedConcepts.length > 0 && (
            <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", marginTop: "0.7rem", alignItems: "center" }}>
              <span className="muted" style={{ fontSize: "0.74rem" }}>shared meaning:</span>
              {row.sharedConcepts.map((c) => (
                <span key={c} className="tag">{c.replace(/_/g, " ")}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* what it understood */}
      <div>
        <div className="sub-head">What it understood</div>
        <div className="kv-grid">
          <div className="kv"><span className="k">Product area</span><span className="v" style={{ fontSize: "0.95rem" }}>{row.area}</span></div>
          <div className="kv"><span className="k">Who it serves</span><span className="v" style={{ fontSize: "0.95rem" }}>{row.persona}</span></div>
          <div className="kv"><span className="k">Segment</span><span className="v" style={{ fontSize: "0.95rem" }}>{row.segment}</span></div>
          <div className="kv"><span className="k">Urgency</span><span className="v" style={{ fontSize: "0.95rem" }}>{row.urgency}</span></div>
          <div className="kv"><span className="k">Impact</span><span className="v" style={{ fontSize: "0.95rem" }}>{row.impact}</span></div>
          <div className="kv"><span className="k">Effort</span><span className="v" style={{ fontSize: "0.95rem" }}>{row.effort}</span></div>
          <div className="kv"><span className="k">Reach / quarter</span><span className="v" style={{ fontSize: "0.95rem" }}>{row.reachLabel}</span></div>
          <div className="kv"><span className="k">Submitting team</span><span className="v" style={{ fontSize: "0.95rem" }}>{row.team}</span></div>
          <div className="kv"><span className="k">Regulatory</span><span className="v" style={{ fontSize: "0.95rem" }}>{row.regulatory ? "Yes — flagged" : "None"}</span></div>
        </div>
      </div>

      {/* the receipt — formula, breakdown, signed hashes */}
      <div>
        <details className="receipt">
          <summary>
            <Chevron /> How it scored — the receipt
          </summary>
          <div className="receipt-body">
            <div>
              <div className="label">Score breakdown</div>
              <div className="kv-grid">
                {row.factors.map((f) => (
                  <div key={f.label} className="kv">
                    <span className="k">{f.label}</span>
                    <span className="v mono">{f.value}</span>
                  </div>
                ))}
              </div>
              {row.formula && (
                <p className="mono" style={{ fontSize: "0.74rem", color: "var(--ink-3)", marginTop: "0.7rem", lineHeight: 1.5 }}>
                  {row.formula}
                </p>
              )}
            </div>
            <div>
              <div className="label">Signed record</div>
              <Field k="receipt sha" v={row.receipt.receiptHash} />
              <Field k="payload sha" v={row.receipt.payloadHash} />
              <Field k="request fingerprint" v={row.receipt.requestFingerprint} />
              <Field k="model fingerprint" v={row.receipt.modelFingerprint} />
              {row.receipt.ledgerSha && <Field k="ledger entry sha" v={row.receipt.ledgerSha} />}
              <p className="muted" style={{ fontSize: "0.76rem", marginTop: "0.6rem", lineHeight: 1.5 }}>
                Re-run the same corpus and every hash above is identical. Each entry is hash-chained to the one
                before it — change a past decision and the chain breaks.
              </p>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}

// ── A held (REVIEW / REFUSE) card — no score, the exact gaps ──────────────────
function HeldCard({ item }: { item: HeldItem }) {
  return (
    <div className={`held-card ${item.verdictClass}`}>
      <div className="held-head">
        <span className={`verdict ${item.verdictClass}`}>
          <Dot className={item.verdictClass} /> {item.verdictLabel}
        </span>
        <span className="score-num muted" style={{ fontSize: "1.4rem", lineHeight: 1 }}>—</span>
        {item.area && <span className="flag" style={{ marginLeft: "auto" }}>{item.area}</span>}
      </div>
      <div className="held-title">{item.title}</div>
      <div className="held-reason">{item.reason}</div>

      <div style={{ marginTop: "0.85rem" }}>
        <div className="label" style={{ color: item.verdictClass === "review" ? "var(--review)" : "var(--refuse)" }}>
          {item.status === "REVIEW" ? "What needs disambiguating" : "What's missing"}
        </div>
        <ul className="list-clean">
          {item.gaps.map((g, i) => (
            <li key={i}>
              <span className="b">›</span>
              <span><strong>{g.field.replace(/_/g, " ")}</strong> — {g.detail}</span>
            </li>
          ))}
        </ul>
        {item.recovery.length > 0 && (
          <ul className="list-clean" style={{ marginTop: "0.55rem" }}>
            {item.recovery.map((r, i) => (
              <li key={i} className="muted"><span className="b">→</span> {r}</li>
            ))}
          </ul>
        )}
      </div>

      <details className="receipt" style={{ marginTop: "0.9rem" }}>
        <summary>
          <Chevron /> The refusal is receipted too
        </summary>
        <div className="receipt-body">
          <div className="label">Signed record</div>
          <Field k="receipt sha" v={item.receipt.receiptHash} />
          <Field k="payload sha" v={item.receipt.payloadHash} />
          <Field k="request fingerprint" v={item.receipt.requestFingerprint} />
          <Field k="model fingerprint" v={item.receipt.modelFingerprint} />
          {item.receipt.ledgerSha && <Field k="ledger entry sha" v={item.receipt.ledgerSha} />}
          <p className="muted" style={{ fontSize: "0.76rem", marginTop: "0.6rem", lineHeight: 1.5 }}>
            A refusal is a first-class, hash-chained outcome — the decision not to fabricate a score is itself on
            the ledger, re-provable byte-for-byte.
          </p>
        </div>
      </details>
    </div>
  );
}

// ── Small primitives (monoline SVG only — never emoji) ────────────────────────
function Field({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ display: "grid", gap: "0.25rem", marginBottom: "0.5rem" }}>
      <span className="mono" style={{ fontSize: "0.64rem", letterSpacing: "0.05em", textTransform: "uppercase", color: "var(--ink-3)" }}>{k}</span>
      <span className="hash">{v}</span>
    </div>
  );
}

function TierPip({ tier }: { tier: Tier }) {
  const color =
    tier === "now" ? "var(--accent)" : tier === "next" ? "var(--ok)" : tier === "later" ? "var(--review)" : "var(--ink-3)";
  return <span style={{ width: 7, height: 7, borderRadius: 999, background: color, display: "inline-block" }} />;
}

function Dot({ className }: { className: string }) {
  const color = className === "scored" ? "var(--ok)" : className === "review" ? "var(--review)" : "var(--refuse)";
  return <span style={{ width: 7, height: 7, borderRadius: 999, background: color, display: "inline-block" }} />;
}

function Chevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function ClusterIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="7" cy="7" r="3" />
      <circle cx="17" cy="17" r="3" />
      <path d="M10 7h4a3 3 0 0 1 3 3v4" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
    </svg>
  );
}
