// Clean placeholder for a screen an agent will fill.
//
// Renders inside the app shell so the route is real and navigable immediately.
// Carries a quiet "to be built" banner naming the owning agent and the engine
// hooks already available — so a Screen agent drops their UI in with zero
// scaffolding work and zero collision with the foundation. 🐦‍⬛ + 🔑

import { Shell } from "./Shell";
import { screenById } from "./registry";
import { runWholeCorpus } from "./engine";

export function ScreenPlaceholder({ id, hooks }: { id: string; hooks: string[] }) {
  const screen = screenById(id)!;
  // Compute the ledger verdict so the rail proof block is honest on every screen.
  const run = runWholeCorpus();

  return (
    <Shell activeId={id} ledgerVerdict={run.verify.verdict} ledgerEntries={run.verify.entries_total}>
      <div className="page-head">
        <div className="page-kicker">{screen.label}</div>
        <h1 className="page-title">{screen.label}</h1>
        <p className="page-sub">{screen.purpose}</p>
      </div>

      <div className="placeholder-wrap">
        <div className="placeholder-card">
          <div className="tag" style={{ marginBottom: "0.9rem" }}>to be built</div>
          <p style={{ fontSize: "0.95rem", color: "var(--ink-2)", lineHeight: 1.6 }}>
            This screen is reserved for <strong style={{ color: "var(--ink)" }}>{screen.owner}</strong>. The app
            shell, routing, and design tokens are already in place — drop the UI into{" "}
            <code style={{ fontSize: "0.82rem" }}>app/(screens)/{id}/</code> and it lights up.
          </p>
          <div style={{ marginTop: "1.1rem", textAlign: "left" }}>
            <div className="label">Engine hooks available</div>
            <ul className="list-clean">
              {hooks.map((h) => (
                <li key={h}><span className="b">›</span> <code style={{ fontSize: "0.8rem" }}>{h}</code></li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Shell>
  );
}
