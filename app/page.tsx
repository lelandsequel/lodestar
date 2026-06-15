// Intake — the home page (the product IS this screen).
//
// Server component: pre-runs the first example through the SAME isomorphic engine
// the browser uses (no server action), so the page already shows a working,
// receipted result on load, then hands it to the client intake tool. The shell
// (left rail + reading column) renders the screen registry; this page owns the
// Intake surface. Zero engine jargon on the lead — the receipt detail carries the
// formula + hashes. 🐦‍⬛ + 🔑

import { Shell } from "./Shell";
import IntakeScreen from "./IntakeScreen";
import { deriveView } from "./derive";
import { runWholeCorpus, CORPUS, type RawRequest } from "./engine";
import { PRODUCT } from "./registry";

const FIRST_EXAMPLE: RawRequest = {
  request_id: "LIVE-DEMO",
  text: "Enterprise accounts need SSO via SAML so their admins can enforce single sign-on for all users.",
  fields: {
    product_area: "access_security", persona: "account_admin", customer_segment: "enterprise",
    urgency: "critical", impact_band: "transformational", effort_band: "l",
    reach_users_per_quarter: 5200, delivery_confidence: 0.8, value_confidence: 1.0,
  },
};

export const metadata = { title: "Intake" };

export default function IntakePage() {
  // Pre-run: score the example in the context of the corpus (so the page's first
  // render already shows a real, dup-aware, receipted result). Same engine the
  // browser re-runs on every keystroke-submit.
  const run = runWholeCorpus([...CORPUS.filter((r) => r.request_id !== FIRST_EXAMPLE.request_id), FIRST_EXAMPLE]);
  const mine = run.results.find((r) => r.request_id === FIRST_EXAMPLE.request_id)!;
  const initial = deriveView(mine);

  return (
    <Shell activeId="intake" ledgerVerdict={run.verify.verdict} ledgerEntries={run.verify.entries_total}>
      <div className="page-head">
        <div className="page-kicker">Intake · synthetic data · live</div>
        <h1 className="page-title">{PRODUCT.tagline}</h1>
        <p className="page-sub">{PRODUCT.sub}</p>
      </div>

      <IntakeScreen initial={initial} />
    </Shell>
  );
}
