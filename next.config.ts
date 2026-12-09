import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The share card reads font files from disk, so ship them with that route.
  outputFileTracingIncludes: {
    "/api/card": ["./node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-{400,800}-normal.woff"],
  },
};

export default nextConfig;
