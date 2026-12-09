import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fetchWrapped, getGitHubToken, parseYear } from "@/lib/github";
import {
  WEEKDAYS, capitalize, clockPersona, compareLabel, computeStats, formatHour, localHours, peakHour, safeTimeZone,
} from "@/lib/stats";
import { demoExtras, demoRaw } from "@/lib/demo";

export const runtime = "nodejs";

const fontFile = (pkg: string, file: string) => readFile(path.join(process.cwd(), "node_modules/@fontsource", pkg, "files", file));
const fonts = Promise.all([
  fontFile("mona-sans", "mona-sans-latin-400-normal.woff"),
  fontFile("mona-sans", "mona-sans-latin-800-normal.woff"),
]);
// No Monaspace here: Satori can't parse its contextual-alternates tables ("lookupType 6").

// GitHub dark palette, same tokens as globals.css.
const C = {
  canvas: "#0d1117", subtle: "#161b22", border: "#30363d", borderMuted: "#21262d", fg: "#e6edf3", muted: "#8d96a0",
  green: "#3fb950", attention: "#d29922", done: "#ab7df8", accent: "#4493f8",
};
const LEVEL = ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"];

// Fetch the avatar ourselves so a slow or failed image never breaks the card.
async function loadAvatar(src: string) {
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/png";
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

const fmt = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const year = parseYear(url.searchParams.get("year"));
  const demo = url.searchParams.get("demo") === "1";
  // Commit times come back in UTC; the browser tells us the viewer's zone so the peak hour matches the story.
  const timeZone = safeTimeZone(url.searchParams.get("tz"));

  let s;
  if (demo) s = computeStats(demoRaw(year), year, demoExtras(year));
  else {
    const token = await getGitHubToken(req);
    if (!token) return new Response("Sign in first", { status: 401 });
    try {
      const { raw, extras } = await fetchWrapped(token, year);
      s = computeStats(raw, year, extras);
    } catch (e) {
      const expired = e instanceof Error && e.message === "SESSION_EXPIRED";
      return new Response(expired ? "Sign in again" : "GitHub did not answer", { status: expired ? 401 : 502 });
    }
  }
  const [[regular, bold], avatar] = await Promise.all([fonts, loadAvatar(s.avatarUrl)]);

  // Group days into week columns for the graph.
  const firstWeek = s.days[0]?.week ?? 0;
  const weeks: (number | null)[][] = [];
  for (const d of s.days) {
    const w = (weeks[d.week - firstWeek] ??= Array(7).fill(null));
    w[d.weekday] = d.level;
  }
  // Fit 53 or 54 week columns inside the graph box (936px content width, minus box padding and border).
  const GAP = 3;
  const INNER = 936 - 2 * 24 - 2;
  const cell = Math.min(15, (INNER + GAP) / Math.max(weeks.length, 1) - GAP);

  // ---------- What goes on the card ----------
  const vs = compareLabel(s);
  const hasClock = s.hourSample >= 20;
  const peak = hasClock ? peakHour(localHours(s.commitTimes, timeZone)) : null;
  const topDay = s.total > 0 ? s.weekdayTotals.indexOf(Math.max(...s.weekdayTotals)) : null;

  // Tags: who you were this year. Colors follow the slides (purple personality, orange clock).
  const tags: [string, string][] = [[s.persona.title, C.done]];
  if (peak !== null) tags.push([capitalize(clockPersona(peak).title.replace(/^an? /, "")), C.attention]);
  if (s.languageCount > 1) tags.push([plural(s.languageCount, "language"), C.accent]);
  if (s.repoCount > 0) tags.push([plural(s.repoCount, "repo"), C.green]);

  // Six stats, in order of interest; fall back to commits/issues when one isn't available.
  const facts: [string, string][] = [
    ["Longest streak", plural(s.longestStreak.length, "day")],
    ["Top language", s.languages[0]?.name ?? "None"],
    ...(peak !== null ? [["Peak hour", formatHour(peak)] as [string, string]] : []),
    ...(topDay !== null ? [["Best day", `${WEEKDAYS[topDay]}s`] as [string, string]] : []),
    ["Pull requests", fmt(s.prs)],
    ["Active days", fmt(s.activeDays)],
    ["Commits", fmt(s.commits)],
    ["Issues", fmt(s.issues)],
  ];
  const grid = facts.slice(0, 6);

  const stat = ([label, value]: [string, string], k: number) => (
    <div
      key={label}
      style={{
        display: "flex", flexDirection: "column", width: "33.333%", padding: "22px 24px",
        borderLeft: k % 3 ? `1px solid ${C.borderMuted}` : "none",
        borderTop: k >= 3 ? `1px solid ${C.borderMuted}` : "none",
      }}
    >
      <div style={{ fontSize: 22, color: C.muted }}>{label}</div>
      <div style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.15, letterSpacing: -0.5 }}>{value}</div>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.canvas, color: C.fg, padding: 72, fontFamily: "Mona Sans" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} width={88} height={88} style={{ borderRadius: 44, border: `2px solid ${C.border}` }} alt="" />
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 40, fontWeight: 800 }}>{s.name}</div>
            <div style={{ fontSize: 28, color: C.muted }}>{s.login}</div>
          </div>
        </div>

        <div style={{ fontSize: 44, fontWeight: 800, marginTop: 48, letterSpacing: -0.5 }}>{`My ${s.year} on GitHub`}</div>
        <div style={{ fontSize: 184, fontWeight: 800, lineHeight: 0.95, letterSpacing: -6, marginTop: 4 }}>{fmt(s.total)}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 26 }}>
          <span style={{ fontSize: 32, color: C.muted }}>contributions</span>
          {vs && (
            <span style={{ fontSize: 26, fontWeight: 800, color: vs.up ? C.green : C.attention, border: `2px solid ${vs.up ? C.green : C.attention}`, borderRadius: 999, padding: "4px 16px" }}>
              {vs.text}
            </span>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 36, padding: 24, paddingBottom: 16, border: `1px solid ${C.border}`, borderRadius: 12, gap: 14 }}>
          <div style={{ display: "flex", gap: GAP }}>
            {weeks.map((w, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", gap: GAP }}>
                {w.map((lvl, j) => (
                  <div key={j} style={{ width: cell, height: cell, borderRadius: 3, background: lvl === null ? "transparent" : LEVEL[lvl] }} />
                ))}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 5, fontSize: 20, color: C.muted }}>
            <span style={{ marginRight: 6 }}>Less</span>
            {LEVEL.map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 3, background: c }} />)}
            <span style={{ marginLeft: 6 }}>More</span>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 28 }}>
          {tags.map(([text, color]) => (
            <span key={text} style={{ fontSize: 26, fontWeight: 800, color, border: `2px solid ${color}`, borderRadius: 999, padding: "6px 20px" }}>
              {text}
            </span>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", marginTop: 28, border: `1px solid ${C.border}`, borderRadius: 12 }}>
          {grid.map(stat)}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "auto", fontSize: 22, color: C.muted }}>
          <span>Made with GitHub Wrapped</span>
          <span>Not affiliated with GitHub</span>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts: [
        { name: "Mona Sans", data: regular, weight: 400, style: "normal" },
        { name: "Mona Sans", data: bold, weight: 800, style: "normal" },
      ],
      // Real cards hold personal data: never cache. Demo cards are the same for everyone, so let the CDN keep them.
      headers: { "Cache-Control": demo ? "public, max-age=3600, s-maxage=86400" : "private, no-store" },
    },
  );
}
