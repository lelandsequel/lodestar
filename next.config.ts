import type { NextConfig } from "next";

// Feature-Request app — static export, clone-and-run (matches the LOOPER /
// NORTH POLE stack). The feature-request engine is isomorphic + client-side
// (node:crypto → WebCrypto-free SHA via a tiny pure JS sha256 shim is NOT needed;
// the browser bridge uses the SubtleCrypto-free synchronous path through a
// bundled sha256). output:'export' emits a fully static ./out so the app needs
// no running Node server. images.unoptimized because the export target has no
// Next image optimizer. 🐦‍⬛ + 🔑
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
