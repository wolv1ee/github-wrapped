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
  // next/image only resizes the homepage's prebuilt demo cards (app/fan), with no query strings, at one quality.
  images: {
    localPatterns: [{ pathname: "/fan/**", search: "" }],
    qualities: [75],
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
