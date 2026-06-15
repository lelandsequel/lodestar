"use client";

// Guided tour — the opt-in, auto-launching "how it scores" walkthrough.
//
// One real request (the spine) is followed all the way down the pipeline. The
// tour opens on a cover (Play / Skip), then steps through the value in seven
// beats — the problem → type it → ground → dedup → score → receipt → ledger —
// each rendering the ACTUAL engine output for that stage. Plain language leads;
// the engine names (STRATA / Agility / LUNA) live in the step copy, where it's
// honest to name the parts.
//
// Pattern mirrors the chamber's existing GuidedTour: a cover, a stepper with a
// progress rail, Back / Next / click-anywhere advance, Esc to leave, and a quiet
// finish. Monoline SVG icons only, never emoji. Littlebird tokens throughout.
// 🐦‍⬛ + 🔑

import { useCallback, useEffect, useState } from "react";

import type { TourData, ReceiptField } from "./tourData";

// ── Monoline icons (stroke-only, 24×24) — never emoji ─────────────────────────
type IconName =
  | "problem" | "intake" | "ground" | "dedup" | "score" | "receipt" | "ledger"
  | "play" | "arrowR" | "arrowL" | "check" | "replay" | "x" | "dot" | "spark";

const ICONS: Record<IconName, string> = {
  // an overflowing inbox / pile (the graveyard)
  problem: "M4 13h4l1 2h6l1-2h4 M4 13l2-7h12l2 7 M4 13v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5",
  // pencil in a square (type a request)
  intake: "M4 20h4L18.5 9.5a2.121 2.121 0 0 0-3-3L5 17v3z M13.5 6.5l3 3",
  // sliders / shape into slots (ground)
  ground: "M4 7h10 M18 7h2 M4 12h4 M12 12h8 M4 17h12 M18 17h2 M14 5v4 M8 10v4 M16 15v4",
  // overlapping circles (dedup by meaning)
  dedup: "M9 12a4 4 0 1 0 0-0.01 M15 12a4 4 0 1 0 0-0.01",
  // gauge / score
  score: "M5 18a8 8 0 1 1 14 0 M12 14l4-4 M12 14a1 1 0 1 0 0-0.01",
  // document with a seal (receipt)
  receipt: "M7 3h7l4 4v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M9 9h4 M9 13h6 M9 17h6",
  // chain links (ledger)
  ledger: "M9 13a3 3 0 0 1 0-4l1-1a3 3 0 0 1 4 0 M15 11a3 3 0 0 1 0 4l-1 1a3 3 0 0 1-4 0 M10 14l4-4",
  play: "M7 5l11 7-11 7z",
  arrowR: "M5 12h14 M13 6l6 6-6 6",
  arrowL: "M19 12H5 M11 18l-6-6 6-6",
  check: "M5 12.5l4.5 4.5L19 7",
  replay: "M4 12a8 8 0 1 1 2.4 5.7 M4 18v-4h4",
  x: "M6 6l12 12 M18 6l-12 12",
  dot: "M12 12a1 1 0 1 0 0-0.01",
  spark: "M12 3v4 M12 17v4 M3 12h4 M17 12h4 M6 6l2.5 2.5 M15.5 15.5L18 18 M6 18l2.5-2.5 M15.5 8.5L18 6",
};

function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d={ICONS[name]} />
    </svg>
  );
}

// ── Step model ────────────────────────────────────────────────────────────────
interface Step {
  key: string;
  icon: IconName;
  /** plain stage name on the glass */
  kicker: string;
  /** the engine name(s) — allowed here, in the tour copy */
  engine: string;
  title: string;
  /** short lead-in, plain language */
  lead: string;
  render: (d: TourData) => React.ReactNode;
}

function Hash({ f }: { f: ReceiptField }) {
  return (
    <div className="tr-hash-row">
      <span className="tr-hash-k">{f.k}</span>
      <code className="hash">{f.full}</code>
    </div>
  );
}

const STEPS: Step[] = [
  // ── 1 · The problem ─────────────────────────────────────────────────────────
  {
    key: "problem",
    icon: "problem",
    kicker: "The problem",
    engine: "why this exists",
    title: "88,000 requests. Ranked by who shouted loudest.",
    lead:
      "Most feature backlogs are a graveyard — tens of thousands of requests, sorted by upvotes, with “real prioritization” forever promised and never shipped. Loud beats important. Duplicates pile up under five different titles. Nobody can say why anything is where it is.",
    render: (d) => (
      <div className="tr-stat-band">
        <div className="tr-stat">
          <span className="tr-stat-num">88k+</span>
          <span className="tr-stat-cap">requests in a typical graveyard, upvote-ranked</span>
        </div>
        <div className="tr-stat-divider" />
        <div className="tr-stat">
          <span className="tr-stat-num">{d.corpus.total}</span>
          <span className="tr-stat-cap">in this live demo corpus — every number ahead is real</span>
        </div>
        <div className="tr-stat-note">
          This walkthrough follows one request through the whole pipeline. No upvotes. A score you can re-run,
          and a reason for it you can read.
        </div>
      </div>
    ),
  },

  // ── 2 · Type a request (INTAKE) ─────────────────────────────────────────────
  {
    key: "intake",
    icon: "intake",
    kicker: "Type a request",
    engine: "INTAKE",
    title: "It starts as a plain sentence.",
    lead:
      "No template gymnastics. Someone types what a customer or team is asking for, in their own words. Here’s the one we’ll follow the whole way down:",
    render: (d) => (
      <div className="tr-typewriter">
        <div className="tr-tw-head">
          <Icon name="intake" size={15} />
          <span>new request · {d.request.id}</span>
        </div>
        <p className="tr-tw-text">“{d.request.text}”</p>
        <div className="tr-tw-foot">
          Plain English in. The engine does the rest — and tells you when it can’t.
        </div>
      </div>
    ),
  },

  // ── 3 · Watch it ground (STRATA GROUND) ─────────────────────────────────────
  {
    key: "ground",
    icon: "ground",
    kicker: "Watch it take shape",
    engine: "STRATA · ground",
    title: "The sentence becomes structured meaning.",
    lead:
      "First the request is grounded — shaped into a governed set of fields, deterministically, with no model guessing. Same sentence, same shape, every time. The blue tags are the meaning it distilled (what dedup will match on).",
    render: (d) => (
      <div>
        <div className="tr-slot-grid">
          {d.ground.slots.map((s) => (
            <div key={s.label} className="tr-slot">
              <span className="tr-slot-k">{s.label}</span>
              <span className="tr-slot-v">{s.value}</span>
              <span className={`tr-slot-src ${s.from}`}>{s.from === "typed" ? "from form" : "read"}</span>
            </div>
          ))}
        </div>
        <div className="tr-concepts">
          <span className="tr-concepts-label">distilled meaning</span>
          {d.ground.concepts.map((c) => (
            <span key={c} className="tag">{c.replace(/_/g, " ")}</span>
          ))}
        </div>
      </div>
    ),
  },

  // ── 4 · Watch it dedup (DEDUP / cluster) ────────────────────────────────────
  {
    key: "dedup",
    icon: "dedup",
    kicker: "Checked against everything in flight",
    engine: "STRATA · dedup",
    title: "Is this the same ask, filed again?",
    lead:
      "Before it competes for priority, the request is clustered by meaning against everything already in flight — not by keywords. Different wordings of one ask collapse into a single cluster, so the same thing isn’t counted five times.",
    render: (d) => (
      <div>
        <div className="tr-cluster-head">
          <span className={`verdict ${d.dedup.inCluster ? "review" : "scored"}`}>
            <Icon name="dedup" size={13} />
            {d.dedup.inCluster ? `${d.dedup.density}-request cluster` : "distinct request"}
          </span>
          {d.dedup.sharedConcepts.map((c) => (
            <span key={c} className="tag">shared: {c.replace(/_/g, " ")}</span>
          ))}
        </div>
        <ul className="tr-cluster-list">
          {d.dedup.members.map((m) => (
            <li key={m.id} className={`tr-member${m.self ? " self" : ""}`}>
              <span className={`tr-member-role ${m.role}`}>{m.role}</span>
              <span className="tr-member-text">“{m.text}”</span>
              {m.self && <span className="tr-member-you">you</span>}
            </li>
          ))}
        </ul>
        <p className="tr-cluster-line">{d.dedup.line}</p>
      </div>
    ),
  },

  // ── 5 · Watch it score (PRIORITIZE / Agility) ───────────────────────────────
  {
    key: "score",
    icon: "score",
    kicker: "Now it gets a priority",
    engine: "Agility · prioritize",
    title: "A deterministic score — not a vibe.",
    lead:
      "Only now, with every input verified, does it score: reach × impact × confidence ÷ effort, weighted by urgency. Every term is bound to the governed model. Type the same request tomorrow and you get the same number.",
    render: (d) => (
      <div>
        <div className="tr-score-hero">
          <span className={`tr-score-num ${d.verdict.klass}`}>{d.score == null ? "—" : d.score}</span>
          <div className="tr-score-side">
            <span className={`verdict ${d.verdict.klass}`}>
              <Icon name="check" size={13} /> {d.verdict.label}
            </span>
            <span className="tr-score-cap">priority · 0–100</span>
          </div>
        </div>
        <div className="tr-factor-row">
          {d.prioritize.factors.map((f) => (
            <div key={f.label} className="tr-factor">
              <span className="tr-factor-k">{f.label}</span>
              <span className="tr-factor-v">{f.value}</span>
              {f.note && <span className="tr-factor-note">{f.note}</span>}
            </div>
          ))}
        </div>
        <p className="tr-formula mono">{d.prioritize.formula}</p>
      </div>
    ),
  },

  // ── 6 · The receipt (STRATA ATTEST) ─────────────────────────────────────────
  {
    key: "receipt",
    icon: "receipt",
    kicker: "Provable, not vibes",
    engine: "STRATA · attest",
    title: "Every score ships with a receipt.",
    lead:
      "The score comes wrapped in a receipt: the model it was scored against, the exact inputs, the formula, and a hash over all of it. Anyone can re-run the request and check the receipt hash matches — the work is shown, and signed.",
    render: (d) => (
      <div className="tr-receipt">
        {d.receipt.fields.map((f) => (
          <Hash key={f.k} f={f} />
        ))}
        <Hash f={d.receipt.payloadHash} />
        <div className="tr-receipt-seal">
          <Hash f={d.receipt.receiptHash} />
          <span className="tr-seal-note">
            <Icon name="check" size={13} /> re-run the request → this hash is identical, byte for byte.
          </span>
        </div>
      </div>
    ),
  },

  // ── 7 · The ledger (LUNA) ───────────────────────────────────────────────────
  {
    key: "ledger",
    icon: "ledger",
    kicker: "Tamper-evident by design",
    engine: "LUNA · ledger",
    title: "And it’s written to a chain that can’t be quietly edited.",
    lead:
      "Every decision — scored, held, or refused — is appended to a hash-chained ledger. Each entry commits to the one before it. Change a past decision and the chain visibly breaks. This is how the backlog stays honest over time.",
    render: (d) => (
      <div>
        <div className="tr-ledger-verdict">
          <span className={`verdict ${d.ledger.ok ? "scored" : "refuse"}`}>
            <Icon name="check" size={13} /> chain {d.ledger.verdict}
          </span>
          <span className="tr-ledger-count">{d.ledger.entries} entries · all linked</span>
        </div>
        <div className="tr-chain">
          <div className="tr-chain-entry">
            <span className="tr-chain-seq">#{d.ledger.seq}</span>
            <span className="tr-chain-label">this request’s entry</span>
          </div>
          <Hash f={d.ledger.entrySha} />
          <div className="tr-chain-link"><Icon name="ledger" size={14} /> links to</div>
          <Hash f={d.ledger.head} />
        </div>
        <p className="tr-ledger-closer">The chain holds.</p>
      </div>
    ),
  },
];

// ── The tour component ────────────────────────────────────────────────────────
type Phase = "cover" | "running" | "done";

export default function GuidedTour({ data, autoStart = true }: { data: TourData; autoStart?: boolean }) {
  // Auto-launch: open on the cover, then a beat later slide into step 1, so the
  // tour "starts itself" without yanking the reader straight past the cover.
  const [phase, setPhase] = useState<Phase>("cover");
  const [i, setI] = useState(0);

  useEffect(() => {
    if (!autoStart) return;
    const t = setTimeout(() => setPhase((p) => (p === "cover" ? "running" : p)), 1100);
    return () => clearTimeout(t);
  }, [autoStart]);

  const total = STEPS.length;
  const start = useCallback(() => { setI(0); setPhase("running"); }, []);
  const next = useCallback(() => {
    setI((n) => {
      if (n + 1 >= total) { setPhase("done"); return n; }
      return n + 1;
    });
  }, [total]);
  const back = useCallback(() => setI((n) => Math.max(0, n - 1)), []);
  const skip = useCallback(() => setPhase("done"), []);
  const restart = useCallback(() => { setI(0); setPhase("running"); }, []);

  // Keyboard: → / Enter / Space advance · ← back · Esc skip.
  useEffect(() => {
    if (phase !== "running") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); back(); }
      else if (e.key === "Escape") { e.preventDefault(); skip(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, next, back, skip]);

  if (phase === "cover") return <Cover data={data} onPlay={start} onSkip={skip} />;
  if (phase === "done") return <Done data={data} onReplay={restart} />;

  const step = STEPS[i];
  return (
    <div className="tr">
      {/* progress rail */}
      <div className="tr-rail" role="list" aria-label="Tour progress">
        {STEPS.map((s, idx) => (
          <button
            key={s.key}
            type="button"
            role="listitem"
            className={`tr-rail-step${idx === i ? " current" : ""}${idx < i ? " done" : ""}`}
            onClick={() => setI(idx)}
            aria-current={idx === i ? "step" : undefined}
            title={`${idx + 1}. ${s.kicker}`}
          >
            <span className="tr-rail-dot">
              {idx < i ? <Icon name="check" size={12} /> : <Icon name={s.icon} size={13} />}
            </span>
            <span className="tr-rail-label">{s.kicker}</span>
          </button>
        ))}
      </div>

      {/* the stage — click anywhere on the body to advance */}
      <div
        className="tr-stage"
        onClick={(e) => {
          // don't hijack clicks on the real controls / interactive rail
          const el = e.target as HTMLElement;
          if (el.closest("button") || el.closest("a") || el.closest("details")) return;
          next();
        }}
      >
        <div className="tr-stage-head">
          <span className="tr-stage-glyph"><Icon name={step.icon} size={20} /></span>
          <div className="tr-stage-heading">
            <div className="tr-stage-kicker">
              <span>{step.kicker}</span>
              <span className="tr-stage-engine">{step.engine}</span>
            </div>
            <h2 className="tr-stage-title">{step.title}</h2>
          </div>
          <span className="tr-stage-count mono">{i + 1} / {total}</span>
        </div>

        <p className="tr-stage-lead">{step.lead}</p>

        <div className="tr-stage-body">{step.render(data)}</div>

        <div className="tr-hint">click anywhere to continue · or use ← →</div>
      </div>

      {/* controls */}
      <div className="tr-controls">
        <button type="button" className="btn btn-ghost" onClick={skip}>
          Skip the tour
        </button>
        <div className="tr-controls-right">
          <button type="button" className="btn btn-ghost" onClick={back} disabled={i === 0}>
            <Icon name="arrowL" size={15} /> Back
          </button>
          <button type="button" className="btn btn-primary" onClick={next}>
            {i + 1 >= total ? "Finish" : "Next"} <Icon name="arrowR" size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Cover ─────────────────────────────────────────────────────────────────────
function Cover({ data, onPlay, onSkip }: { data: TourData; onPlay: () => void; onSkip: () => void }) {
  return (
    <div className="tr-cover">
      <div className="tr-cover-glyphs" aria-hidden>
        {(["intake", "ground", "dedup", "score", "receipt", "ledger"] as IconName[]).map((n, idx) => (
          <span key={n} className="tr-cover-glyph" style={{ animationDelay: `${idx * 90}ms` }}>
            <Icon name={n} size={20} />
          </span>
        ))}
      </div>
      <div className="tr-cover-kicker">
        <Icon name="spark" size={14} /> a two-minute walkthrough
      </div>
      <h2 className="tr-cover-title">See how one request gets a priority — and a receipt.</h2>
      <p className="tr-cover-sub">
        We’ll follow a single real request through the whole pipeline: typed in plain English, shaped into
        meaning, de-duplicated against everything in flight, scored deterministically, and written to a
        tamper-evident ledger. Every number you’ll see is computed live, right here.
      </p>
      <div className="tr-cover-meta">
        <span><strong>{data.corpus.total}</strong> requests live</span>
        <span className="tr-cover-meta-dot" />
        <span><strong>{STEPS.length}</strong> steps</span>
        <span className="tr-cover-meta-dot" />
        <span>chain <strong>{data.ledger.verdict}</strong></span>
      </div>
      <div className="tr-cover-actions">
        <button type="button" className="btn btn-primary tr-play" onClick={onPlay}>
          <Icon name="play" size={15} /> Play the tour
        </button>
        <button type="button" className="btn btn-ghost" onClick={onSkip}>
          Skip
        </button>
      </div>
      <p className="tr-cover-auto">starting automatically…</p>
    </div>
  );
}

// ── Done ──────────────────────────────────────────────────────────────────────
function Done({ data, onReplay }: { data: TourData; onReplay: () => void }) {
  const recap: { icon: IconName; label: string; value: string }[] = [
    { icon: "ground", label: "Grounded", value: data.ground.intent },
    { icon: "dedup", label: "Clustered", value: data.dedup.inCluster ? `${data.dedup.density}-request set` : "distinct" },
    { icon: "score", label: "Scored", value: data.score == null ? "—" : String(data.score) },
    { icon: "receipt", label: "Receipt", value: data.receipt.receiptHash.shortened },
    { icon: "ledger", label: "Ledger", value: `${data.ledger.verdict} · ${data.ledger.entries}` },
  ];
  return (
    <div className="tr-done">
      <span className="tr-done-glyph"><Icon name="check" size={26} /></span>
      <h2 className="tr-done-title">That’s the whole loop.</h2>
      <p className="tr-done-sub">
        A plain sentence in; a priority out — with the reasoning shown, the duplicates merged, and a signed
        record on a chain that can’t be quietly rewritten. No upvotes, no guessing, no black box.
      </p>
      <div className="tr-done-recap">
        {recap.map((r) => (
          <div key={r.label} className="tr-done-item">
            <span className="tr-done-item-glyph"><Icon name={r.icon} size={16} /></span>
            <span className="tr-done-item-k">{r.label}</span>
            <span className="tr-done-item-v mono">{r.value}</span>
          </div>
        ))}
      </div>
      <div className="tr-done-actions">
        <a className="btn btn-primary" href="/">Try it yourself <Icon name="arrowR" size={15} /></a>
        <button type="button" className="btn btn-ghost" onClick={onReplay}>
          <Icon name="replay" size={15} /> Replay
        </button>
      </div>
    </div>
  );
}
