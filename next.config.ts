import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The share card reads font files from disk, so ship them with that route.
  outputFileTracingIncludes: {
    "/api/card": [
      "./node_modules/@fontsource/mona-sans/files/mona-sans-latin-{400,800}-normal.woff",
      "./node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-700-normal.woff",
    ],
    "/opengraph-image": [
      "./node_modules/@fontsource/mona-sans/files/mona-sans-latin-{400,800}-normal.woff",
      "./node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-700-normal.woff",
    ],
  },
  // The demo's "See 2025" links use /demo?year=2025; serve them from the prebuilt /demo/2025 page.
  // "beforeFiles": a plain rewrite only runs when no page matches, and /demo itself is a page.
  async rewrites() {
    return {
      beforeFiles: [{ source: "/demo", has: [{ type: "query", key: "year", value: "(?<year>\\d{4})" }], destination: "/demo/:year" }],
      afterFiles: [],
      fallback: [],
    };
  },
  // Basic hardening for every page: no framing (stops clickjacking on the sign-in button),
  // no MIME sniffing, and no full URLs leaked to other sites.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://github.com" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
