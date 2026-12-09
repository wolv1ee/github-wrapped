import type { Metadata, Viewport } from "next";
import "@fontsource-variable/mona-sans/wdth.css";
import "@fontsource/monaspace-neon/400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "GitHub Wrapped",
  description: "Sign in with GitHub and see your year of code as a story.",
};

export const viewport: Viewport = { themeColor: "#0d1117", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
