import { ImageResponse } from "next/og";
import { demoRaw } from "@/lib/demo";
import { imageFonts } from "@/lib/fonts";
import { SITE_NAME, siteHost } from "@/lib/site";
import { computeStats } from "@/lib/stats";

// The link preview (Discord, iMessage, Slack, LinkedIn, X). Drawn once at build time from the demo data.
export const alt = `${SITE_NAME}: your year on GitHub, told as a story`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const C = { canvas: "#0d1117", border: "#30363d", fg: "#e6edf3", muted: "#8d96a0", green: "#39d353" };
const LEVEL = ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"];

export default async function OpenGraphImage() {
  const year = new Date().getUTCFullYear() - 1; // a full sample year
  const s = computeStats(demoRaw(year), year);

  const firstWeek = s.days[0]?.week ?? 0;
  const weeks: (number | null)[][] = [];
  for (const d of s.days) (weeks[d.week - firstWeek] ??= Array(7).fill(null))[d.weekday] = d.level;
  const GAP = 4;
  const INNER = 1200 - 2 * 64 - 2 * 28 - 2;
  const cell = (INNER + GAP) / weeks.length - GAP;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.canvas, color: C.fg, padding: 64, fontFamily: "Mona Sans" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", width: 34, gap: 4 }}>
            {[LEVEL[4], LEVEL[2], LEVEL[3], LEVEL[4]].map((c, k) => <div key={k} style={{ width: 15, height: 15, borderRadius: 3, background: c }} />)}
          </div>
          <span style={{ fontFamily: "Instrument Sans", fontSize: 30, fontWeight: 700 }}>{SITE_NAME}</span>
        </div>

        <div style={{ fontFamily: "Instrument Sans", fontSize: 76, fontWeight: 700, lineHeight: 1.04, letterSpacing: -1, marginTop: 36, maxWidth: 960 }}>
          Your year on GitHub, told as a story.
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", padding: 28, border: `1px solid ${C.border}`, borderRadius: 14 }}>
          <div style={{ display: "flex", gap: GAP }}>
            {weeks.map((w, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", gap: GAP }}>
                {w.map((lvl, j) => <div key={j} style={{ width: cell, height: cell, borderRadius: 3, background: lvl === null ? "transparent" : LEVEL[lvl] }} />)}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 22, fontSize: 24, color: C.muted }}>
          <span>Streaks, top languages, peak coding hour and a card to share.</span>
          <span style={{ color: C.fg, fontWeight: 800 }}>{siteHost()}</span>
        </div>
      </div>
    ),
    { ...size, fonts: await imageFonts() },
  );
}
