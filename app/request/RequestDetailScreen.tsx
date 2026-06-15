"use client";

// Request detail — one request, deep.
//
// SHOW RESULTS FIRST: the decision leads — the verdict, the score, where it ranks,
// its tier. Then the request as grounded structure. Then the duplicate-cluster
// evidence (which requests mean the same thing, and how strongly). The PRIORITY
// RECEIPT — formula · the exact inputs used · model + request fingerprints ·
// payload/receipt sha · the chain entry — lives behind a "How it scored" detail:
// reachable, not forced. When a request can't be scored honestly, the verdict and
// the exact missing/ambiguous fields lead instead — never a fabricated number.
//
// Runs the SAME isomorphic engine the rest of the app uses, client-side, keyless,
// deterministic. Reads ?id= from the URL (the static export has no server query),
// defaults to the top-ranked request, and lets you jump to any request — including
// a known REVIEW and a known REFUSE — so every state is reachable. 🐦‍⬛ + 🔑

import { useEffect, useMemo, useState } from "react";

import { runWholeCorpus, CORPUS, type PipelineResult } from "../engine";
import { deriveDetail, type DetailView } from "./detail";

// ── one corpus run, memoized: results + clusters + ranking + ledger verdict ───
function useCorpusRun() {
  return useMemo(() => {
    const run = runWholeCorpus();
    const byId = new Map(run.results.map((r) => [r.request_id, r]));
    const clusterOf = new Map<string, (typeof run.clusters)[number]>();
    for (const c of run.clusters) for (const m of c.members) clusterOf.set(m, c);
    return { run, byId, clusterOf };
  }, []);
}

const DEFAULT_ID = "REQ-010"; // top of the board — and a duplicate, so evidence shows immediately

export default function RequestDetailScreen() {
  const { run, byId, clusterOf } = useCorpusRun();

  // Resolve the active id from ?id= (client-only; falls back to the default).
  const [activeId, setActiveId] = useState<string>(DEFAULT_ID);
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("id");
    if (fromUrl && byId.has(fromUrl)) setActiveId(fromUrl);
  }, [byId]);

  function select(id: string) {
    setActiveId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("id", id);
    window.history.replaceState(null, "", url.toString());
  }

  const result = byId.get(activeId) ?? byId.get(DEFAULT_ID)!;
  const view: DetailView = useMemo(
    () =>
      deriveDetail(result, {
        clusterRecord: clusterOf.get(result.request_id) ?? null,
        ranking: run.ranking,
        corpus: CORPUS,
        verifyHead: run.verify.head,
        verifyVerdict: run.verify.verdict,
      }),
    [result, clusterOf, run]
  );

  // Sorted id list for the picker (groups REVIEW/REFUSE visibly at the end).
  const picker = useMemo(() => buildPicker(run.results), [run.results]);

  return (
    <div className="detail">
      <RequestPicker active={view.request_id} picker={picker} onPick={select} />

      {/* ── LEAD: the decision ───────────────────────────────────────────── */}
      <Lead view={view} />

      {/* ── the request, as grounded structure ───────────────────────────── */}
      <Structure view={view} />

      {/* ── honest part first when it can't score ────────────────────────── */}
      {view.refuse && <RefusePanel view={view} />}

      {/* ── duplicate-cluster evidence (by meaning) ──────────────────────── */}
      <ClusterEvidence view={view} onPick={select} />

      {/* ── PRIORITY RECEIPT — the proof, reachable but not forced ────────── */}
      <ReceiptPanel view={view} />
    </div>
  );
}

// ── picker ─────────────────────────────────────────────────────────────────

interface PickerGroup { label: string; items: { id: string; score: number | null; status: string }[]; }
function buildPicker(results: PipelineResult[]): PickerGroup[] {
  const scored = results
    .filter((r) => r.status === "SCORED")
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.request_id.localeCompare(b.request_id))
    .map((r) => ({ id: r.request_id, score: r.score, status: r.status }));
  const review = results.filter((r) => r.status === "REVIEW").map((r) => ({ id: r.request_id, score: null, status: r.status }));
  const refuse = results.filter((r) => r.status === "REFUSE").map((r) => ({ id: r.request_id, score: null, status: r.status }));
  const groups: PickerGroup[] = [{ label: "Scored — by priority", items: scored }];
  if (review.length) groups.push({ label: "Needs review", items: review });
  if (refuse.length) groups.push({ label: "Can't score", items: refuse });
  return groups;
}

function RequestPicker({
  active, picker, onPick,
}: { active: string; picker: PickerGroup[]; onPick: (id: string) => void }) {
  return (
    <div className="picker">
      <div className="picker-head">
        <IconList />
        <span>Open a request</span>
        <span className="muted picker-hint">synthetic corpus · 37 requests</span>
      </div>
      <div className="picker-scroll">
        {picker.map((g) => (
          <div key={g.label} className="picker-group">
            <span className="picker-group-label">{g.label}</span>
            <div className="picker-chips">
              {g.items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  className={`pick${it.id === active ? " active" : ""} ${it.status.toLowerCase()}`}
                  onClick={() => onPick(it.id)}
                  title={it.id}
                >
                  <span className="pick-id">{it.id.replace("REQ-", "")}</span>
                  <span className="pick-score">
                    {it.status === "SCORED" ? it.score : it.status === "REVIEW" ? "rev" : "—"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── lead: verdict + score + rank + tier ──────────────────────────────────────

function Lead({ view }: { view: DetailView }) {
  return (
    <div className="card lead-card">
      <div className="lead-top">
        <div className="lead-id">
          <span className="mono lead-req">{view.request_id}</span>
          {view.submittingTeam && <span className="muted lead-team">filed by {view.submittingTeam}</span>}
        </div>
        <span className={`verdict ${view.verdictClass}`}>
          <Dot className={view.verdictClass} /> {view.verdictLabel}
        </span>
      </div>

      <p className="lead-text">{view.text}</p>

      {view.status === "SCORED" ? (
        <div className="lead-decision">
          <div className="score-block">
            <span className="score-num">{view.score}</span>
            <span className="score-cap">priority score</span>
          </div>
          <div className="lead-meta">
            {view.tier && (
              <div className="meta-pill">
                <span className={`tier ${view.tier.className}`}>{view.tier.label}</span>
                <span className="meta-cap">tier</span>
              </div>
            )}
            {view.rank && (
              <div className="meta-pill">
                <span className="meta-big">#{view.rank.position}</span>
                <span className="meta-cap">of {view.rank.outOf} scored</span>
              </div>
            )}
            {view.cluster.inCluster && (
              <div className="meta-pill">
                <span className="meta-big">{view.cluster.density}×</span>
                <span className="meta-cap">{view.cluster.role === "primary" ? "cluster primary" : "duplicate"}</span>
              </div>
            )}
            {view.regulatory.flagged && (
              <div className="meta-pill">
                <span className="tag">regulatory</span>
                <span className="meta-cap">+50% impact</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="lead-decision held">
          <div className="score-block">
            <span className="score-num muted">—</span>
            <span className="score-cap">{view.verdictNote}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ── grounded structure ───────────────────────────────────────────────────────

function Structure({ view }: { view: DetailView }) {
  return (
    <div className="section">
      <SectionHead title="What it understood" sub="The request, shaped into the governed model — deterministically, no LLM." />
      <div className="card">
        <div className="struct-grid">
          {view.structure.map((s) => (
            <div key={s.label} className="struct">
              <span className="struct-k">{s.label}</span>
              <span className={`struct-v${s.muted ? " muted" : ""}`}>{s.value}</span>
            </div>
          ))}
        </div>
        {view.concepts.length > 0 && (
          <div className="struct-concepts">
            <span className="struct-k">Meaning concepts</span>
            <div className="concept-row">
              {view.concepts.map((c) => (
                <span key={c.token} className="concept">{c.label}</span>
              ))}
            </div>
            <span className="muted concept-note">
              The governed concept tokens dedup matches on — meaning, not raw words.
            </span>
          </div>
        )}
        {view.regulatory.flagged && (
          <div className="reg-line">
            <IconShield />
            <span>
              Regulatory obligation detected{view.regulatory.hits.length ? ` (${view.regulatory.hits.join(", ")})` : ""} — impact carries a governed +50% bonus.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── REVIEW / REFUSE — the honest reason (never fake confidence) ───────────────

function RefusePanel({ view }: { view: DetailView }) {
  if (!view.refuse) return null;
  const isReview = view.refuse.kind === "ambiguous";
  return (
    <div className="section">
      <SectionHead
        title={isReview ? "Why it's held for review" : "Why it can't be scored"}
        sub={isReview
          ? "Ambiguous on a field that can't be guessed — the score waits for a human, not a fabricated number."
          : "Material inputs are missing — refused a number rather than estimate one."}
      />
      <div className={`card refuse-card ${isReview ? "review" : "refuse"}`}>
        <div className="refuse-head">
          <span className={`verdict ${isReview ? "review" : "refuse"}`}>
            <Dot className={isReview ? "review" : "refuse"} /> {view.refuse.headline}
          </span>
        </div>
        <ul className="refuse-list">
          {view.refuse.items.map((it) => (
            <li key={it.field}>
              <span className="refuse-field">{it.field.replace(/_/g, " ")}</span>
              <span className="refuse-detail">{it.detail}</span>
              {it.candidates && it.candidates.length > 0 && (
                <span className="refuse-cands">
                  read as: {it.candidates.map((c) => (
                    <span key={c} className="concept sm">{c.replace(/_/g, " ")}</span>
                  ))}
                </span>
              )}
            </li>
          ))}
        </ul>
        {view.refuse.recovery.length > 0 && (
          <div className="refuse-recovery">
            <span className="struct-k">To resolve</span>
            <ul className="list-clean">
              {view.refuse.recovery.map((rcv, i) => (
                <li key={i} className="muted"><span className="b">→</span> {rcv}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

// ── duplicate-cluster evidence ────────────────────────────────────────────────

function ClusterEvidence({ view, onPick }: { view: DetailView; onPick: (id: string) => void }) {
  const c = view.cluster;
  return (
    <div className="section">
      <SectionHead
        title="Duplicate cluster — by meaning"
        sub="Two requests cluster when their grounded structure agrees and their meaning concepts overlap — even with different words."
      />
      <div className="card">
        <div className="cluster-status">
          <ClusterGlyph role={c.role} />
          <p className="cluster-note">{c.roleNote}</p>
        </div>

        {c.inCluster ? (
          <>
            {c.sharedAcross.length > 0 && (
              <div className="cluster-shared">
                <span className="muted">whole cluster shares</span>
                {c.sharedAcross.map((s) => (
                  <span key={s.token} className="concept">{s.label}</span>
                ))}
              </div>
            )}
            <div className="sibling-list">
              {c.siblings.map((sib) => (
                <button key={sib.request_id} type="button" className="sibling" onClick={() => onPick(sib.request_id)}>
                  <div className="sibling-top">
                    <span className="mono sibling-id">{sib.request_id}</span>
                    {sib.isPrimaryOfCluster && <span className="tag sm">kept · primary</span>}
                    {!sib.isPrimaryOfCluster && <span className="tag sm warn">held · duplicate</span>}
                    <IconArrow />
                  </div>
                  <p className="sibling-text">{sib.text}</p>
                  <div className="sibling-evidence">
                    {sib.overlapPct != null && (
                      <Meter label="concept overlap" pct={sib.overlapPct} />
                    )}
                    {sib.structuralPct != null && (
                      <Meter label="structural match" pct={sib.structuralPct} />
                    )}
                    {sib.shared.length > 0 && (
                      <div className="shared-via">
                        <span className="muted">via</span>
                        {sib.shared.map((s) => (
                          <span key={s.token} className="concept sm">{s.label}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="cluster-empty muted">
            No other request grounds to the same meaning. Scored on its own merits.
          </div>
        )}
      </div>
    </div>
  );
}

function Meter({ label, pct }: { label: string; pct: number }) {
  return (
    <div className="meter">
      <div className="meter-head">
        <span className="meter-label">{label}</span>
        <span className="mono meter-val">{pct}%</span>
      </div>
      <div className="meter-track">
        <div className="meter-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// ── priority receipt (the proof) ──────────────────────────────────────────────

function ReceiptPanel({ view }: { view: DetailView }) {
  const r = view.receipt;
  return (
    <div className="section">
      <details className="receipt" open={view.status === "SCORED" ? undefined : false}>
        <summary>
          <Chevron />
          <span className="receipt-summary-text">
            {view.status === "SCORED" ? "How it scored — the priority receipt" : "The signed record"}
          </span>
          <span className="muted receipt-summary-sub">made provable · re-run for the same sha</span>
        </summary>
        <div className="receipt-body">
          {view.status === "SCORED" && r.inputs.length > 0 && (
            <>
              <div className="receipt-block">
                <div className="struct-k">Formula</div>
                <code className="formula">{r.formula}</code>
              </div>

              <div className="receipt-block">
                <div className="struct-k">Inputs used — each sourced, none guessed</div>
                <div className="inputs-table">
                  {r.inputs.map((inp) => (
                    <div key={inp.label} className="inp-row">
                      <span className="inp-k">{inp.label}</span>
                      <span className="inp-v mono">{inp.value}</span>
                      {inp.note && <span className="inp-note muted">{inp.note}</span>}
                    </div>
                  ))}
                </div>
                {r.inputsDefaulted.length > 0 && (
                  <span className="muted defaulted-note">
                    {r.inputsDefaulted.map((d) => d.replace(/_/g, " ")).join(" + ")} unstated → governed neutral default applied (disclosed, not guessed).
                  </span>
                )}
              </div>

              <div className="receipt-block">
                <div className="struct-k">Metric outputs → raw priority</div>
                <div className="metric-row">
                  {r.metrics.map((m) => (
                    <div key={m.label} className="metric">
                      <span className="metric-v mono">{m.value}</span>
                      <span className="metric-l">{m.label}</span>
                      <span className="metric-sub muted">{m.sub}</span>
                    </div>
                  ))}
                  {r.rawPriority && (
                    <div className="metric raw">
                      <span className="metric-v mono">{r.rawPriority}</span>
                      <span className="metric-l">raw priority</span>
                      <span className="metric-sub muted">→ score {view.score}</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="receipt-block">
            <div className="struct-k">Signed fingerprints</div>
            <div className="fp-list">
              {r.fingerprints.map((fp) => (
                <Hashed key={fp.label} k={fp.label} v={fp.value} />
              ))}
            </div>
          </div>

          <div className="receipt-block">
            <div className="struct-k">Ledger chain</div>
            <div className="chain">
              <div className="chain-row">
                <span className="chain-k">entry</span>
                <span className="chain-v mono">{r.chain.ledgerSeq != null ? `#${r.chain.ledgerSeq}` : "—"}</span>
              </div>
              {r.chain.ledgerSha && <Hashed k="entry sha" v={r.chain.ledgerSha} />}
              {r.chain.head && <Hashed k="chain head" v={r.chain.head} />}
              <div className="chain-row">
                <span className="chain-k">verify</span>
                <span className="chain-v ok mono">{r.chain.verdict}</span>
              </div>
            </div>
            <p className="muted chain-note">
              Every outcome — scored, review, or refused — is hash-chained to the one before it. Change a past decision and the chain breaks.
            </p>
          </div>
        </div>
      </details>
    </div>
  );
}

// ── small shared bits ─────────────────────────────────────────────────────────

function SectionHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="sec-head">
      <h2 className="sec-title">{title}</h2>
      <p className="sec-sub muted">{sub}</p>
    </div>
  );
}

function Hashed({ k, v }: { k: string; v: string }) {
  return (
    <div className="hash-row">
      <span className="hash-k">{k}</span>
      <span className="hash">{v}</span>
    </div>
  );
}

function Dot({ className }: { className: string }) {
  const color = className === "scored" ? "var(--ok)" : className === "review" ? "var(--review)" : "var(--refuse)";
  return <span style={{ width: 7, height: 7, borderRadius: 999, background: color, display: "inline-block" }} />;
}

// ── monoline icons (never emoji) ──────────────────────────────────────────────

function I({ d, size = 16, sw = 1.6 }: { d: string; size?: number; sw?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
function Chevron() {
  return <I d="M9 6l6 6-6 6" size={14} sw={2} />;
}
function IconArrow() {
  return <I d="M5 12h14 M13 6l6 6-6 6" size={15} />;
}
function IconList() {
  return <I d="M8 6h12 M8 12h12 M8 18h12 M3.5 6h.01 M3.5 12h.01 M3.5 18h.01" size={15} />;
}
function IconShield() {
  return <I d="M12 3l7 3v5c0 4.2-2.9 7.4-7 8.5C7.9 18.4 5 15.2 5 11V6l7-3z M9 12l2 2 4-4" size={15} />;
}

/** A duplicate-cluster role glyph — drawn, never an emoji. */
function ClusterGlyph({ role }: { role: "primary" | "duplicate" | "unique" }) {
  if (role === "unique") {
    // single node
    return (
      <span className="cluster-glyph unique">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="4" />
        </svg>
      </span>
    );
  }
  // overlapping nodes (a cluster)
  return (
    <span className={`cluster-glyph ${role}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="8.5" cy="9" r="4" />
        <circle cx="15.5" cy="15" r="4" />
        <path d="M11 11.5l2 1" />
      </svg>
    </span>
  );
}
