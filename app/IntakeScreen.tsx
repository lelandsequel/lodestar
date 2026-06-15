"use client";

// Intake — the calm, type-a-request screen.
//
// An operator types a plain-language request, hits Score, and watches the engine
// work on THEIR words: it grounds the sentence, checks it for duplicates against
// everything already in flight (the synthetic corpus), scores it, and shows the
// receipt — all client-side, keyless, deterministic. Results lead; the receipt
// (formula, inputs, hashes, ledger sha) lives behind a "How it scored" toggle.
//
// When the request is too vague to score honestly, the screen shows the REVIEW /
// REFUSE verdict and the exact gaps — never a guessed number. 🐦‍⬛ + 🔑

import { useMemo, useState, useTransition } from "react";

import { scoreRequest, runWholeCorpus, CORPUS, type RawRequest } from "./engine";
import { deriveView, type DerivedView } from "./derive";

// Example prompts wired to the engine's known behaviors (scored / dup / refuse).
const EXAMPLES: { label: string; req: RawRequest }[] = [
  {
    label: "Clean request",
    req: {
      request_id: "LIVE-DEMO",
      text: "Enterprise accounts need SSO via SAML so their admins can enforce single sign-on for all users.",
      fields: {
        product_area: "access_security", persona: "account_admin", customer_segment: "enterprise",
        urgency: "critical", impact_band: "transformational", effort_band: "l",
        reach_users_per_quarter: 5200, delivery_confidence: 0.8, value_confidence: 1.0,
      },
    },
  },
  {
    label: "Likely duplicate",
    req: {
      request_id: "LIVE-DEMO",
      text: "Add CSV export of billing invoices so the finance team can reconcile statements in their spreadsheets.",
      fields: {
        product_area: "billing", persona: "finance_team", customer_segment: "enterprise",
        urgency: "high", impact_band: "major", effort_band: "m",
        reach_users_per_quarter: 1800, delivery_confidence: 0.8, value_confidence: 1.0,
      },
    },
  },
  {
    label: "Too vague → refuse",
    req: {
      request_id: "LIVE-DEMO",
      text: "Make the dashboard better.",
      fields: { product_area: "reporting_analytics", persona: "internal_operator" },
    },
  },
  {
    label: "Ambiguous → review",
    req: {
      request_id: "LIVE-DEMO",
      text: "Send an email alert when an invoice payment fails so the finance team knows about the billing problem.",
      fields: {
        persona: "finance_team", customer_segment: "mid_market", urgency: "high",
        impact_band: "moderate", effort_band: "s", reach_users_per_quarter: 1500,
        delivery_confidence: 0.8, value_confidence: 0.8,
      },
    },
  },
];

/** Score the typed request IN the context of the corpus, so dedup fires against in-flight work. */
function scoreInContext(req: RawRequest): DerivedView {
  // Run the corpus + the new request together so the clustering sees everything.
  const withNew = [...CORPUS.filter((r) => r.request_id !== req.request_id), req];
  const run = runWholeCorpus(withNew);
  const mine = run.results.find((r) => r.request_id === req.request_id);
  if (mine) return deriveView(mine);
  // Fallback: solo score (no corpus context) — still fully valid.
  return deriveView(scoreRequest(req));
}

export default function IntakeScreen({ initial }: { initial: DerivedView }) {
  const [text, setText] = useState(EXAMPLES[0].req.text);
  const [fields, setFields] = useState<RawRequest["fields"]>(EXAMPLES[0].req.fields);
  const [view, setView] = useState<DerivedView>(initial);
  const [pending, start] = useTransition();

  const current: RawRequest = useMemo(
    () => ({ request_id: "LIVE-DEMO", text, fields }),
    [text, fields]
  );

  function run() {
    start(() => setView(scoreInContext(current)));
  }
  function pick(ex: (typeof EXAMPLES)[number]) {
    setText(ex.req.text);
    setFields(ex.req.fields);
    start(() => setView(scoreInContext(ex.req)));
  }

  return (
    <div>
      {/* ── Input ─────────────────────────────────────────────────────────── */}
      <div className="card">
        <label htmlFor="req" className="label">A plain-language feature request</label>
        <textarea
          id="req"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="e.g. Let account admins export their billing invoices as a CSV…"
        />
        <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", marginTop: "0.9rem", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={run} disabled={pending}>
            {pending ? "Scoring…" : "Score it"}
          </button>
          <span className="muted" style={{ fontSize: "0.8rem" }}>
            Deterministic · keyless · receipted — same words, same score.
          </span>
        </div>
        <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", marginTop: "1rem", flexWrap: "wrap" }}>
          <span className="label" style={{ margin: 0 }}>Try</span>
          {EXAMPLES.map((ex) => (
            <button key={ex.label} type="button" className={`chip${text === ex.req.text ? " active" : ""}`} onClick={() => pick(ex)}>
              {ex.label}
            </button>
          ))}
        </div>
        <p className="muted" style={{ fontSize: "0.78rem", marginTop: "0.85rem", lineHeight: 1.5 }}>
          The structured fields (area, persona, impact, effort, reach, confidence) come from the intake form a
          real submitter fills. Leave them off and the engine will tell you what it needs rather than guess.
        </p>
      </div>

      {/* ── Result (results-first) ────────────────────────────────────────── */}
      <Result view={view} pending={pending} />
    </div>
  );
}

function Result({ view, pending }: { view: DerivedView; pending: boolean }) {
  if (pending) {
    return (
      <div className="card" style={{ marginTop: "1.4rem" }}>
        <span className="muted">Reading the request…</span>
      </div>
    );
  }

  return (
    <div className="card" style={{ marginTop: "1.4rem" }}>
      {/* lead: verdict + score */}
      <div className="verdict-row">
        <span className={`verdict ${view.verdictClass}`}>
          <Dot className={view.verdictClass} /> {view.verdictLabel}
        </span>
        {view.duplicate.density > 1 && (
          <span className="tag warn">in a {view.duplicate.density}-request cluster</span>
        )}
      </div>

      <div className="score-hero">
        <span className={`score-num${view.score == null ? " muted" : ""}`}>
          {view.score == null ? "—" : view.score}
        </span>
        <span className="score-cap">{view.scoreCaption}</span>
      </div>

      {/* honest part: gaps + recovery when not scored */}
      {view.status !== "SCORED" && (
        <div className="inset" style={{ marginTop: "1rem" }}>
          <div className="label" style={{ color: "var(--review)" }}>Why it didn’t score</div>
          <ul className="list-clean">
            {view.gaps.map((g, i) => (
              <li key={i}>
                <span className="b">›</span>
                <span><strong>{g.field.replace(/_/g, " ")}</strong> — {g.detail}</span>
              </li>
            ))}
          </ul>
          {view.recovery.length > 0 && (
            <ul className="list-clean" style={{ marginTop: "0.6rem" }}>
              {view.recovery.map((r, i) => (
                <li key={i} className="muted"><span className="b">→</span> {r}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* duplicate check */}
      <div className="section">
        <div className="section-label">Duplicate check (by meaning)</div>
        <div className="inset">
          <p style={{ fontSize: "0.92rem", color: "var(--ink)", lineHeight: 1.5 }}>{view.duplicate.line}</p>
          {view.duplicate.sharedConcepts.length > 0 && (
            <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", marginTop: "0.6rem" }}>
              <span className="muted" style={{ fontSize: "0.74rem" }}>shared meaning:</span>
              {view.duplicate.sharedConcepts.map((c) => (
                <span key={c} className="tag">{c.replace(/_/g, " ")}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* what it understood */}
      <div className="section">
        <div className="section-label">What it understood</div>
        <div className="kv-grid">
          {view.understood.map((u) => (
            <div key={u.label} className="kv">
              <span className="k">{u.label}</span>
              <span className="v" style={{ fontSize: "0.95rem" }}>{u.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* the receipt — behind a toggle, reachable but not forced */}
      <div className="section">
        <details className="receipt">
          <summary>
            <Chevron /> How it scored — the receipt
          </summary>
          <div className="receipt-body">
            {view.factors && (
              <div>
                <div className="label">Score breakdown</div>
                <div className="kv-grid">
                  {view.factors.map((f) => (
                    <div key={f.label} className="kv">
                      <span className="k">{f.label}</span>
                      <span className="v mono">{f.value}</span>
                    </div>
                  ))}
                </div>
                {view.formula && (
                  <p className="mono" style={{ fontSize: "0.74rem", color: "var(--ink-3)", marginTop: "0.7rem", lineHeight: 1.5 }}>
                    {view.formula}
                  </p>
                )}
              </div>
            )}
            <div>
              <div className="label">Signed record</div>
              <Field k="receipt sha" v={view.receipt.receiptHash} />
              <Field k="payload sha" v={view.receipt.payloadHash} />
              <Field k="request fingerprint" v={view.receipt.requestFingerprint} />
              <Field k="model fingerprint" v={view.receipt.modelFingerprint} />
              {view.receipt.ledgerSha && <Field k="ledger entry sha" v={view.receipt.ledgerSha} />}
              <p className="muted" style={{ fontSize: "0.76rem", marginTop: "0.6rem", lineHeight: 1.5 }}>
                Re-run the same request and every hash above is identical. Each entry is hash-chained to the one
                before it — change a past decision and the chain breaks.
              </p>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ display: "grid", gap: "0.25rem", marginBottom: "0.5rem" }}>
      <span className="mono" style={{ fontSize: "0.64rem", letterSpacing: "0.05em", textTransform: "uppercase", color: "var(--ink-3)" }}>{k}</span>
      <span className="hash">{v}</span>
    </div>
  );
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
