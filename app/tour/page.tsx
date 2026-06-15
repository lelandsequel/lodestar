// /tour — "How it scores": the opt-in, auto-launching guided walkthrough.
//
// Server component: runs the WHOLE corpus through the same isomorphic engine the
// browser uses (ground → dedup → prioritize → attest → ledger → verify), pulls
// out one real request as the tour's spine, derives the flat tour data, and hands
// it to the client tour. Every number the tour shows is engine-true and computed
// at build/render time — no API key, no server action, no mocks.
//
// The spine is REQ-010 (a clean, fully-specified SSO request that scores AND
// lands in a real 3-request near-duplicate cluster) — so the tour can honestly
// show grounding, a live dedup merge, a deterministic score, the receipt, and the
// chain, all on the same request. 🐦‍⬛ + 🔑

import { Shell } from "../Shell";
import { runWholeCorpus } from "../engine";
import { buildTourData } from "./tourData";
import GuidedTour from "./GuidedTour";
import "./tour.css";

export const metadata = { title: "How it scores" };

// The request we follow the whole way down. Picked because it exercises every
// stage on one request: scored (not refused), and a genuine duplicate cluster.
const SPINE_ID = "REQ-010";

export default function TourPage() {
  const run = runWholeCorpus();
  const spine =
    run.results.find((r) => r.request_id === SPINE_ID) ??
    // Fallback: the top-ranked scored request, so the tour is robust if the
    // corpus ever changes ids out from under it.
    run.ranking[0] ??
    run.results[0];

  const data = buildTourData(spine, run);

  return (
    <Shell activeId="guided-tour" ledgerVerdict={run.verify.verdict} ledgerEntries={run.verify.entries_total}>
      <div className="page-head">
        <div className="page-kicker">How it scores · guided</div>
        <h1 className="page-title">From a plain sentence to a priority you can prove.</h1>
        <p className="page-sub">
          A short walkthrough of what happens to a single feature request — grounded, de-duplicated, scored,
          and receipted — on real, live engine output. It starts on its own; you can replay or skip anytime.
        </p>
      </div>

      <GuidedTour data={data} />
    </Shell>
  );
}
