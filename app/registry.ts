// SCREEN REGISTRY — the modular contract for the Screen agents.
//
// The app shell (left rail + reading column) renders entirely from THIS registry,
// so the screen agents can each build their surface without colliding. Each screen
// declares: a stable id, its route, nav label + monoline icon, a one-line purpose,
// and whether it is `ready` (built) or a `placeholder` (a clean stub the agent
// fills). The shell shows ready screens as live links and placeholders as
// disabled "coming soon" rows — nothing dangles, every screen is pre-referenced.
//
// FILL ORDER for the screen agents (do not rename ids; the shell binds to them):
//   • intake        — DONE (this foundation). The calm type-a-request screen.
//   • triage-list   — TODO. The ranked board: every request, score, tier, dup flag.
//   • request-detail— TODO. One request deep: grounding, breakdown, receipt, chain.
//   • guided-tour    — TODO. The opt-in "how it scored" walkthrough of the pipeline.
//
// Each placeholder file already exists under app/(screens)/<id>/ with a TODO
// banner + the engine import wired, so an agent drops their UI in and the route
// lights up. 🐦‍⬛ + 🔑

export type ScreenStatus = "ready" | "placeholder";

export interface ScreenDef {
  id: string;
  route: string;
  label: string;
  /** Monoline SVG path data (24×24 viewbox, stroke, no fill) — never an emoji. */
  icon: string;
  purpose: string;
  status: ScreenStatus;
  /** Which agent owns filling this screen (for the handoff). */
  owner: string;
}

export const SCREENS: ScreenDef[] = [
  {
    id: "intake",
    route: "/",
    label: "Intake",
    // pencil-in-square
    icon: "M4 20h4L18.5 9.5a2.121 2.121 0 0 0-3-3L5 17v3z M13.5 6.5l3 3",
    purpose: "Type a plain-language request — it grounds, dedups, scores, and receipts it live.",
    status: "ready",
    owner: "foundation",
  },
  {
    id: "triage-list",
    route: "/triage",
    label: "Triage board",
    // stacked rows / list
    icon: "M4 6h16 M4 12h16 M4 18h10",
    purpose: "The ranked board — every request with its score, tier, and duplicate flag.",
    status: "ready",
    owner: "screen-agent:triage-list",
  },
  {
    id: "request-detail",
    route: "/request",
    label: "Request detail",
    // document with magnifier
    icon: "M7 4h7l4 4v9a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z M10.5 12.5a2 2 0 1 0 0-0.01 M13 15l2 2",
    purpose: "One request, deep — grounding, score breakdown, cluster evidence, the receipt + chain.",
    status: "ready",
    owner: "screen-agent:request-detail",
  },
  {
    id: "guided-tour",
    route: "/tour",
    label: "How it scores",
    // route / waypoints
    icon: "M6 19a2 2 0 1 0 0-0.01 M18 7a2 2 0 1 0 0-0.01 M8 17.5C12 16 16 14 16 9",
    purpose: "An opt-in walkthrough of the pipeline: ground → dedup → prioritize → attest → ledger.",
    status: "ready",
    owner: "screen-agent:guided-tour",
  },
];

/** The single product name + tagline (zero engine jargon on the glass). */
export const PRODUCT = {
  name: "LODESTAR",
  tagline: "Feature requests, prioritized with a receipt.",
  sub: "Type what a customer or team is asking for. It gets shaped, de-duplicated against everything already in flight, scored on reach, impact, effort, and urgency — and every score comes with a receipt you can re-run. When a request is too vague to score honestly, it says so instead of guessing.",
  // The signature stays — the chamber holds. (Not shown as engine jargon; it's a quiet mark.)
  mark: "🐦‍⬛ + 🔑",
};

export function screenById(id: string): ScreenDef | undefined {
  return SCREENS.find((s) => s.id === id);
}
