import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

import { PRODUCT } from "./registry";

// Editorial type: Inter, real hierarchy. The shell (left rail + reading column)
// renders inside each page, so the root layout is intentionally minimal — just
// the font + the token sheet. 🐦‍⬛ + 🔑
const inter = Inter({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: {
    default: `${PRODUCT.name} — ${PRODUCT.tagline}`,
    template: `%s · ${PRODUCT.name}`,
  },
  description: PRODUCT.sub,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.className}>
      <body>{children}</body>
    </html>
  );
}
