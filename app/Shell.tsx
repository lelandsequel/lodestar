// The app shell — a calm left rail + a clean reading column.
//
// Renders entirely from the SCREEN REGISTRY (app/registry.ts): ready screens are
// live nav links, placeholder screens show a quiet "soon" pill (disabled). The
// rail also carries a small standing proof block — the governed model fingerprint
// and the ledger verdict — so the trust posture is always in view, quietly.
// Monoline SVG icons only, never emoji. 🐦‍⬛ + 🔑

import Link from "next/link";
import type { ReactNode } from "react";

import { SCREENS, PRODUCT, type ScreenDef } from "./registry";
import { MODEL_FINGERPRINT } from "./engine";

/** A monoline (stroke-only) icon from registry path data. */
function Icon({ d, size = 17 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function NavRow({ screen, active }: { screen: ScreenDef; active: boolean }) {
  if (screen.status === "placeholder") {
    return (
      <span className="nav-item disabled" title={screen.purpose}>
        <Icon d={screen.icon} />
        {screen.label}
        <span className="soon">soon</span>
      </span>
    );
  }
  return (
    <Link href={screen.route} className={`nav-item${active ? " active" : ""}`} title={screen.purpose}>
      <Icon d={screen.icon} />
      {screen.label}
    </Link>
  );
}

export function Shell({
  children,
  activeId,
  ledgerVerdict = "PASS",
  ledgerEntries,
}: {
  children: ReactNode;
  activeId: string;
  ledgerVerdict?: string;
  ledgerEntries?: number;
}) {
  return (
    <div className="shell">
      <aside className="rail">
        <div className="rail-brand">
          <span className="glyph">
            {/* lodestar / guiding-star mark (monoline) */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 2.5 L13.7 10.3 L21.5 12 L13.7 13.7 L12 21.5 L10.3 13.7 L2.5 12 L10.3 10.3 Z" />
            </svg>
          </span>
          <span className="name">
            {PRODUCT.name}
            <small>Request prioritization</small>
          </span>
        </div>

        <nav className="rail-nav">
          <div className="rail-section-label">Workspace</div>
          {SCREENS.map((s) => (
            <NavRow key={s.id} screen={s} active={s.id === activeId} />
          ))}
        </nav>

        <div className="rail-foot">
          <div className="rail-proof">
            <div className="row">
              <span className="k">Model</span>
              <span className="v" title={MODEL_FINGERPRINT}>{MODEL_FINGERPRINT.slice(0, 10)}</span>
            </div>
            <div className="row">
              <span className="k">Ledger</span>
              <span className="v ok">{ledgerVerdict}{typeof ledgerEntries === "number" ? ` · ${ledgerEntries}` : ""}</span>
            </div>
            <div className="row">
              <span className="k">Data</span>
              <span className="v">synthetic</span>
            </div>
          </div>
          <div className="rail-mark">{PRODUCT.mark}</div>
        </div>
      </aside>

      <main className="column">{children}</main>
    </div>
  );
}

export { Icon };
