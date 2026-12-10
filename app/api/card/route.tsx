import { ImageResponse } from "next/og";
import { getGitHubLogin, parseYear } from "@/lib/github";
import {
  type Stats, WEEKDAYS, capitalize, clockPersona, compareLabel, computeStats, formatHour, localHours, peakHour, safeTimeZone,
} from "@/lib/stats";
import { demoExtras, demoRaw } from "@/lib/demo";
import { imageFonts } from "@/lib/fonts";
import { SITE_NAME, siteHost } from "@/lib/site";

export const runtime = "nodejs";

// The share card, in two sizes:
//   ?format=post  (default) 1080x1350, for feeds
//   ?format=story           1080x1920, for Instagram and TikTok stories
// GET draws the demo card. POST draws the signed-in user's card from the stats their browser
// already has (so making a card never refetches GitHub). `tz` is the viewer's time zone for the peak hour.

// GitHub dark palette, same tokens as globals.css.
const C = {
  canvas: "#0d1117", subtle: "#161b22", border: "#30363d", borderMuted: "#21262d", fg: "#e6edf3", muted: "#8d96a0",
  green: "#3fb950", attention: "#d29922", done: "#ab7df8", accent: "#4493f8",
};
const LEVEL = ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"];

// Only ever fetch avatars from GitHub's own hosts: the URL can come from a request body.
const AVATAR_HOSTS = /^https:\/\/(avatars\.githubusercontent\.com\/|github\.com\/identicons\/)/;

async function loadAvatar(src: string) {
  if (!AVATAR_HOSTS.test(src)) return null;
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(3000), redirect: "error" });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/png";
    if (!type.startsWith("image/")) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

const fmt = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
const options = (url: URL) => ({
  story: url.searchParams.get("format") === "story",
  timeZone: safeTimeZone(url.searchParams.get("tz")),
  host: siteHost(url.host),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get("demo") !== "1") {
    return new Response("Real cards are made with POST from your story", { status: 405, headers: { Allow: "POST" } });
  }
  const year = parseYear(url.searchParams.get("year"));
  return render(computeStats(demoRaw(year), year, demoExtras(year)), { ...options(url), demo: true });
}

export async function POST(req: Request) {
  const login = await getGitHubLogin(req);
  if (!login) return new Response("Sign in first", { status: 401 });

  const text = await req.text();
  if (text.length > 400_000) return new Response("Too large", { status: 413 });
  let s: Stats;
  try {
    s = JSON.parse(text);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (!looksLikeStats(s)) return new Response("Bad request", { status: 400 });
  // You can only make a card for yourself.
  if (s.login.toLowerCase() !== login.toLowerCase()) return new Response("Not your year", { status: 403 });
  return render(s, { ...options(new URL(req.url)), demo: false });
}

// Shape check for stats sent by the browser. Values are the user's own; this keeps the renderer safe.
function looksLikeStats(s: unknown): s is Stats {
  const v = s as Stats;
  const num = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 1e7;
  const str = (t: unknown, max: number) => typeof t === "string" && t.length <= max;
  return (
    !!v && typeof v === "object" &&
    num(v.year) && str(v.login, 39) && str(v.name, 100) && str(v.avatarUrl, 300) &&
    [v.total, v.commits, v.prs, v.issues, v.activeDays, v.repoCount, v.languageCount, v.hourSample].every(num) &&
    (v.prevTotal === null || num(v.prevTotal)) && num(v.prevYear) &&
    Array.isArray(v.days) && v.days.length <= 372 &&
    v.days.every((d) => num(d.week) && num(d.weekday) && d.weekday < 7 && [0, 1, 2, 3, 4].includes(d.level)) &&
    Array.isArray(v.weekdayTotals) && v.weekdayTotals.length === 7 && v.weekdayTotals.every(num) &&
    Array.isArray(v.commitTimes) && v.commitTimes.length <= 1000 && v.commitTimes.every((t) => str(t, 40)) &&
    Array.isArray(v.languages) && v.languages.length <= 5 && v.languages.every((l) => str(l.name, 60)) &&
    !!v.longestStreak && num(v.longestStreak.length) &&
    !!v.persona && str(v.persona.title, 40)
  );
}

async function render(s: Stats, o: { story: boolean; timeZone?: string; host: string; demo: boolean }) {
  const W = 1080;
  const H = o.story ? 1920 : 1350;
  const PAD = o.story ? 84 : 72;
  const CONTENT = W - 2 * PAD;

  const [fonts, avatar] = await Promise.all([imageFonts(), loadAvatar(s.avatarUrl)]);

  // Group days into week columns for the graph, sized to fit 53 or 54 columns.
  const firstWeek = s.days[0]?.week ?? 0;
  const weeks: (number | null)[][] = [];
  for (const d of s.days) (weeks[d.week - firstWeek] ??= Array(7).fill(null))[d.weekday] = d.level;
  const GAP = 3;
  const BOX_PAD = 24;
  const cell = Math.min(16, (CONTENT - 2 * BOX_PAD - 2 + GAP) / Math.max(weeks.length, 1) - GAP);

  // ---------- What goes on the card ----------
  const vs = compareLabel(s);
  const peak = s.hourSample >= 20 ? peakHour(localHours(s.commitTimes, o.timeZone)) : null;
  const topDay = s.total > 0 ? s.weekdayTotals.indexOf(Math.max(...s.weekdayTotals)) : null;

  // Tags: who you were this year. Colors follow the slides (purple personality, orange clock).
  const tags: [string, string][] = [[s.persona.title, C.done]];
  if (peak !== null) tags.push([capitalize(clockPersona(peak).title.replace(/^an? /, "")), C.attention]);
  if (s.languageCount > 1) tags.push([plural(s.languageCount, "language"), C.accent]);
  if (s.repoCount > 0) tags.push([plural(s.repoCount, "repo"), C.green]);

  // Six stats, in order of interest; the next one moves up when one isn't available.
  const pr = s.prHighlights;
  const facts: [string, string][] = [
    ["Longest streak", plural(s.longestStreak.length, "day")],
    ["Top language", s.languages[0]?.name ?? "None"],
    ...(peak !== null ? [["Peak hour", formatHour(peak)] as [string, string]] : []),
    ...(topDay !== null ? [["Best day", `${WEEKDAYS[topDay]}s`] as [string, string]] : []),
    pr && pr.opened > 0 ? ["PRs merged", `${fmt(pr.merged)} of ${fmt(pr.opened)}`] : ["Pull requests", fmt(s.prs)],
    ["Active days", fmt(s.activeDays)],
    ...(s.starsGained ? [["Stars gained", fmt(s.starsGained)] as [string, string]] : []),
    ["Commits", fmt(s.commits)],
  ];
  // Post: 3 columns x 2 rows. Story: 2 columns x 3 rows with bigger type, keeping clear of the
  // top and bottom of the frame, where Instagram and TikTok draw their own buttons.
  const cols = o.story ? 2 : 3;
  const grid = facts.slice(0, 6);

  const stat = ([label, value]: [string, string], k: number) => (
    <div
      key={label}
      style={{
        display: "flex", flexDirection: "column", width: `${100 / cols}%`, padding: o.story ? "26px 28px" : "22px 24px",
        borderLeft: k % cols ? `1px solid ${C.borderMuted}` : "none",
        borderTop: k >= cols ? `1px solid ${C.borderMuted}` : "none",
      }}
    >
      <div style={{ fontSize: o.story ? 26 : 22, color: C.muted }}>{label}</div>
      <div style={{ fontSize: o.story ? 48 : 38, fontWeight: 800, lineHeight: 1.15, letterSpacing: -0.5 }}>{value}</div>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.canvas, color: C.fg, padding: PAD, paddingTop: o.story ? 170 : PAD, paddingBottom: o.story ? 180 : PAD, fontFamily: "Mona Sans" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} width={o.story ? 104 : 88} height={o.story ? 104 : 88} style={{ borderRadius: 999, border: `2px solid ${C.border}` }} alt="" />
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: o.story ? 46 : 40, fontWeight: 800 }}>{s.name}</div>
            <div style={{ fontSize: o.story ? 32 : 28, color: C.muted }}>{s.login}</div>
          </div>
        </div>

        <div style={{ fontSize: o.story ? 52 : 44, fontWeight: 800, marginTop: o.story ? 56 : 48, letterSpacing: -0.5 }}>{`My ${s.year} on GitHub`}</div>
        <div style={{ fontSize: o.story ? 230 : 184, fontWeight: 800, lineHeight: 0.95, letterSpacing: -7, marginTop: 4 }}>{fmt(s.total)}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 26 }}>
          <span style={{ fontSize: o.story ? 38 : 32, color: C.muted }}>contributions</span>
          {vs && (
            <span style={{ fontSize: o.story ? 30 : 26, fontWeight: 800, color: vs.up ? C.green : C.attention, border: `2px solid ${vs.up ? C.green : C.attention}`, borderRadius: 999, padding: "4px 16px" }}>
              {vs.text}
            </span>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: o.story ? 44 : 36, padding: BOX_PAD, paddingBottom: 16, border: `1px solid ${C.border}`, borderRadius: 12, gap: 14 }}>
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

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: o.story ? 44 : 28 }}>
          {tags.map(([text, color]) => (
            <span key={text} style={{ fontSize: o.story ? 30 : 26, fontWeight: 800, color, border: `2px solid ${color}`, borderRadius: 999, padding: "6px 20px" }}>
              {text}
            </span>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", marginTop: o.story ? 44 : 28, border: `1px solid ${C.border}`, borderRadius: 12 }}>
          {grid.map(stat)}
        </div>

        {/* Story: stack the disclaimer under the address so a long host never squeezes it.
            Post: side by side, with the address kept whole and a gap between them. */}
        <div
          style={{
            display: "flex", flexDirection: o.story ? "column" : "row", gap: o.story ? 20 : 32,
            justifyContent: "space-between", alignItems: o.story ? "flex-start" : "flex-end",
            marginTop: "auto", paddingTop: o.story ? 48 : 0,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
            <span style={{ fontSize: o.story ? 26 : 22, color: C.muted }}>Get yours at</span>
            <span style={{ fontSize: o.story ? 36 : 30, fontWeight: 800, color: C.fg }}>{o.host}</span>
          </div>
          <span style={{ fontSize: o.story ? 22 : 20, color: C.muted, textAlign: o.story ? "left" : "right" }}>
            {`${SITE_NAME}. Not affiliated with GitHub.`}
          </span>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts,
      // Real cards hold personal data: never cache. Demo cards are the same for everyone, so let the CDN keep them.
      headers: { "Cache-Control": o.demo ? "public, max-age=3600, s-maxage=86400" : "private, no-store" },
    },
  );
}
