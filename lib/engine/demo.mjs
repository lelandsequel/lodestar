// Feature-Request Engine — CLI proof. `node lib/engine/demo.mjs`
//
// Runs the whole synthetic corpus through the pipeline and prints the proof the
// product rests on: the governed model fingerprint, the ranked top of the board,
// the duplicate clusters it found, the REVIEW/REFUSE cases it refused to score,
// a determinism check (same request twice → identical sha), and the LUNA ledger
// verdict. No keys, no network, fully reproducible. 🐦‍⬛ + 🔑

import { runCorpus, scoreOne, FR_MODEL_V0 } from "./index.mjs";
import { SYNTHETIC_REQUESTS } from "../corpus/requests.mjs";

const out = runCorpus(SYNTHETIC_REQUESTS);

const line = (s = "") => process.stdout.write(s + "\n");

line("─".repeat(72));
line("  LODESTAR — feature-request engine · proof run (synthetic data)");
line("─".repeat(72));
line(`  model fingerprint : ${FR_MODEL_V0.modelFingerprint}`);
line(`  corpus size       : ${out.stats.total}`);
line(`  scored / review / refuse : ${out.stats.scored} / ${out.stats.review} / ${out.stats.refused}`);
line(`  duplicate clusters: ${out.stats.duplicateClusters}  (held duplicates: ${out.stats.duplicatesHeld})`);
line(`  ledger            : ${out.verify.verdict}  (${out.verify.entries_total} entries)`);

line("");
line("  TOP OF THE BOARD");
for (const r of out.ranking.slice(0, 8)) {
  const dup = r.cluster.duplicate_status !== "unique" ? `  [${r.cluster.duplicate_status}]` : "";
  line(`    ${String(r.score).padStart(3)}  ${r.request_id}  ${pad(r.grounding.slots.product_area, 18)}${dup}`);
}

line("");
line("  DUPLICATE CLUSTERS (by meaning)");
for (const c of out.clusters.filter((c) => c.size > 1)) {
  line(`    ${c.cluster_id}  ${pad(c.product_area, 16)}  {${c.sharedConcepts.join(", ")}}`);
  line(`        ${c.members.join(", ")}  → keep ${c.primary}, hold ${c.size - 1}`);
}

line("");
line("  REFUSED / REVIEW (no fabricated score)");
for (const r of out.results.filter((r) => r.status !== "SCORED")) {
  line(`    ${r.status.padEnd(6)} ${r.request_id}  ${r.refusal.code}`);
  line(`        ${r.refusal.why[0]}`);
}

line("");
line("  DETERMINISM (REQ-010 scored twice)");
const a = scoreOne(SYNTHETIC_REQUESTS.find((r) => r.request_id === "REQ-010"));
const b = scoreOne(SYNTHETIC_REQUESTS.find((r) => r.request_id === "REQ-010"));
line(`    run 1 : score=${a.score}  sha=${a.receipt.receiptHash}`);
line(`    run 2 : score=${b.score}  sha=${b.receipt.receiptHash}`);
line(`    identical: ${a.score === b.score && a.receipt.receiptHash === b.receipt.receiptHash}`);
line("─".repeat(72));

function pad(s, n) {
  return String(s ?? "").padEnd(n);
}
