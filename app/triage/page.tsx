// /triage — the ranked board. The hero screen of the product.
//
// Server component: runs the WHOLE synthetic corpus through the SAME isomorphic
// engine the browser uses (ground → dedup → prioritize → attest → ledger →
// verify), derives a plain board view, and hands it to the client triage tool.
// So the page renders a real, ranked, dup-collapsed, receipted board on load —
// no server action, no API key. The shell (left rail + reading column) renders
// the screen registry; this page owns the Triage surface. 🐦‍⬛ + 🔑

import { Shell } from "../Shell";
import TriageScreen from "../TriageScreen";
import { deriveTriage } from "../triage-derive";
import { runWholeCorpus, CORPUS } from "../engine";
import { screenById } from "../registry";

export const metadata = { title: "Triage board" };

export default function TriagePage() {
  // Real run — every score, cluster, and hash below is produced here, deterministically.
  const run = runWholeCorpus(CORPUS);
  const view = deriveTriage(run, CORPUS);
  const screen = screenById("triage-list")!;

  return (
    <Shell activeId="triage-list" ledgerVerdict={run.verify.verdict} ledgerEntries={run.verify.entries_total}>
      <div className="page-head">
        <div className="page-kicker">Triage board · synthetic data · live</div>
        <h1 className="page-title">Ranked by priority, with a receipt</h1>
        <p className="page-sub">{screen.purpose}</p>
      </div>

      <TriageScreen view={view} />
    </Shell>
  );
}
