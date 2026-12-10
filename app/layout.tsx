import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import "@fontsource-variable/mona-sans/wdth.css";
import "@fontsource-variable/mona-sans/wdth-italic.css";
import "@fontsource-variable/instrument-sans/wdth.css";
import "@fontsource/monaspace-neon/400.css";
import "./globals.css";
import { SITE_NAME, siteUrl } from "@/lib/site";
import { CookieBanner } from "@/components/CookieChoice";
import { getConsent } from "@/lib/consent";

const description = "Sign in with GitHub and see your year of code as a story: contributions, streaks, top languages, your peak coding hour and a card to share.";

export const metadata: Metadata = {
  // Absolute base for the link preview image (opengraph-image.tsx) and other metadata URLs.
  metadataBase: siteUrl(),
  title: SITE_NAME,
  description,
  openGraph: { title: SITE_NAME, description, siteName: SITE_NAME, type: "website" },
  twitter: { card: "summary_large_image", title: SITE_NAME, description },
};

export const viewport: Viewport = { themeColor: "#0d1117", colorScheme: "dark" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const consent = await getConsent();
  return (
    <html lang="en">
      <body>
        {children}
        {/* Page-view counts only: no cookies, nothing that identifies a visitor. Listed on the privacy page. */}
        <Analytics />
        <CookieBanner consent={consent} />
      </body>
    </html>
  );
}
