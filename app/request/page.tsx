// /request — one request, deep.
//
// The detail surface: the grounded structure, the duplicate-cluster evidence, and
// the PRIORITY RECEIPT (score · formula · inputs used · model + request
// fingerprints · payload/receipt sha · the chain entry) — show-results-first, the
// proof reachable behind a "how it scored" detail. When a request can't be scored
// honestly, the verdict + exact missing/ambiguous fields lead instead of a guess.
//
// Server component: pre-runs the corpus through the SAME isomorphic engine so the
// rail's standing proof (model fingerprint + ledger verdict) is honest on load,
// then hands rendering to the client screen (which reads ?id= and re-runs client-
// side). Static-export safe — no server query params needed. 🐦‍⬛ + 🔑

import { Shell } from "../Shell";
import { screenById } from "../registry";
import { runWholeCorpus } from "../engine";
import RequestDetailScreen from "./RequestDetailScreen";

export const metadata = { title: "Request detail" };

export default function RequestDetailPage() {
  const screen = screenById("request-detail")!;
  const run = runWholeCorpus();

  return (
    <Shell activeId="request-detail" ledgerVerdict={run.verify.verdict} ledgerEntries={run.verify.entries_total}>
      <div className="page-head">
        <div className="page-kicker">Request detail · synthetic data · live</div>
        <h1 className="page-title">One request, deep — with its receipt</h1>
        <p className="page-sub">{screen.purpose}</p>
      </div>

      <RequestDetailScreen />
    </Shell>
  );
}
