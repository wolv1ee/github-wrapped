import { ImageResponse } from "next/og";
import { getGitHubLogin, parseYear } from "@/lib/github";
import {
  type Stats, WEEKDAYS, capitalize, prMergedFact, clockPersona, compareLabel, computeStats, formatHour, localHours, peakHour, safeTimeZone,
} from "@/lib/stats";
import { demoExtras, demoRaw } from "@/lib/demo";
import { imageFonts } from "@/lib/fonts";
import { SITE_NAME, siteHost } from "@/lib/site";
import { type CardBackground, type CardSize, type CardTheme, alpha, backgroundLayers, isLight, pickBackground, pickLook, pickSize } from "@/lib/card";

export const runtime = "nodejs";

// The share card. Sizes and designs live in lib/card.ts:
//   ?size=post (default) | story | square | link | wide   (?format=story still works)
//   ?squares=green (default) | halloween | ocean | grape | candy | mint   (graph colors only)
//   ?color=rrggbb   background, default GitHub dark   (?theme= from older links still works)
//   ?bg=plain (default) | glow | dots | squares | gradient
// GET draws the demo card. POST draws the signed-in user's card from the stats their browser
// already has (so making a card never refetches GitHub). `tz` is the viewer's time zone for the peak hour.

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

// Display text: Hubot Sans for letters, Mona Sans for digits (Hubot's zero has a bar through it, which
// reads like code). The parent must be display: flex (with flexWrap: wrap); spaces are kept, and text still
// wraps, with whiteSpace: pre-wrap. Plain "pre" would run long names and languages off the card.
function D({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\d+)/).filter(Boolean).map((part, k) => (
        <span key={k} style={{ whiteSpace: "pre-wrap", ...(/^\d/.test(part) ? { fontFamily: "Mona Sans", fontWeight: 800 } : {}) }}>{part}</span>
      ))}
    </>
  );
}
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
const options = (url: URL) => ({
  size: pickSize(url.searchParams.get("size") ?? url.searchParams.get("format")),
  theme: pickLook({ squares: url.searchParams.get("squares"), color: url.searchParams.get("color"), theme: url.searchParams.get("theme") }),
  bg: pickBackground(url.searchParams.get("bg")),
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
    v.days.every((d) => num(d.week) && d.week < 60 && num(d.weekday) && d.weekday < 7 && [0, 1, 2, 3, 4].includes(d.level)) &&
    Array.isArray(v.weekdayTotals) && v.weekdayTotals.length === 7 && v.weekdayTotals.every(num) &&
    Array.isArray(v.commitTimes) && v.commitTimes.length <= 1000 && v.commitTimes.every((t) => str(t, 40)) &&
    Array.isArray(v.languages) && v.languages.length <= 5 && v.languages.every((l) => str(l.name, 60)) &&
    !!v.longestStreak && num(v.longestStreak.length) &&
    !!v.persona && str(v.persona.title, 40)
  );
}

type Options = { size: CardSize; theme: CardTheme; bg: CardBackground; timeZone?: string; host: string; demo: boolean };
type Fact = [string, string];

// What goes on the card, whatever its shape.
function content(s: Stats, o: Options) {
  const C = o.theme;
  const vs = compareLabel(s);
  const peak = s.hourSample >= 20 ? peakHour(localHours(s.commitTimes, o.timeZone)) : null;
  const topDay = s.total > 0 ? s.weekdayTotals.indexOf(Math.max(...s.weekdayTotals)) : null;

  // Tags: who you were this year. Colors follow the slides (purple personality, orange clock).
  const tags: [string, string][] = [[s.persona.title, C.done]];
  if (peak !== null) tags.push([capitalize(clockPersona(peak).title.replace(/^an? /, "")), C.attention]);
  if (s.languageCount > 1) tags.push([plural(s.languageCount, "language"), C.accent]);
  if (s.repoCount > 0) tags.push([plural(s.repoCount, "repo"), C.green]);

  // Stats in order of interest; the next one moves up when one isn't available.
  const facts: Fact[] = [
    ["Longest streak", plural(s.longestStreak.length, "day")],
    ["Top language", s.languages[0]?.name ?? "None"],
    ...(peak !== null ? [["Peak hour", formatHour(peak)] as Fact] : []),
    ...(topDay !== null ? [["Best day", `${WEEKDAYS[topDay]}s`] as Fact] : []),
    prMergedFact(s.prHighlights, s.prs),
    ["Active days", fmt(s.activeDays)],
    ...(s.starsGained ? [["Stars gained", `${fmt(s.starsGained)}${s.starsAtLeast ? "+" : ""}`] as Fact] : []),
    ["Commits", fmt(s.commits)],
  ];

  // Group days into week columns for the graph.
  const firstWeek = s.days[0]?.week ?? 0;
  const weeks: (number | null)[][] = [];
  for (const d of s.days) (weeks[d.week - firstWeek] ??= Array(7).fill(null))[d.weekday] = d.level;

  // Panels get a near-solid fill over a patterned background, so the text never sits on the pattern.
  const fill = o.bg.id === "plain" ? "transparent" : alpha(C.canvas, 0.86);

  return { vs, tags, facts, weeks, fill };
}

function Graph({ weeks, theme, width, pad, legend, legendSize = 20, fill }: {
  weeks: (number | null)[][]; theme: CardTheme; width: number; pad: number; legend: boolean; legendSize?: number; fill: string;
}) {
  const GAP = 3;
  // Sized to fit 53 or 54 columns inside the box.
  const cell = Math.min(16 * (width / 936), (width - 2 * pad - 2 + GAP) / Math.max(weeks.length, 1) - GAP);
  return (
    <div style={{ display: "flex", flexDirection: "column", padding: pad, paddingBottom: legend ? 16 : pad, border: `1px solid ${theme.border}`, borderRadius: 12, gap: 14, background: fill }}>
      <div style={{ display: "flex", gap: GAP }}>
        {weeks.map((w, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: GAP }}>
            {w.map((lvl, j) => (
              <div key={j} style={{ width: cell, height: cell, borderRadius: 3, background: lvl === null ? "transparent" : theme.levels[lvl] }} />
            ))}
          </div>
        ))}
      </div>
      {legend && (
        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 5, fontSize: legendSize, color: theme.muted }}>
          <span style={{ marginRight: 6 }}>Less</span>
          {theme.levels.map((c, k) => <div key={k} style={{ width: 14, height: 14, borderRadius: 3, background: c }} />)}
          <span style={{ marginLeft: 6 }}>More</span>
        </div>
      )}
    </div>
  );
}

function StatGrid({ facts, cols, theme, label, value, pad, fill }: { facts: Fact[]; cols: number; theme: CardTheme; label: number; value: number; pad: string; fill: string }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", border: `1px solid ${theme.border}`, borderRadius: 12, background: fill }}>
      {facts.map(([l, v], k) => (
        <div
          key={l}
          style={{
            display: "flex", flexDirection: "column", width: `${100 / cols}%`, padding: pad,
            borderLeft: k % cols ? `1px solid ${theme.borderMuted}` : "none",
            borderTop: k >= cols ? `1px solid ${theme.borderMuted}` : "none",
          }}
        >
          <div style={{ fontSize: label, color: theme.muted }}>{l}</div>
          <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Hubot Sans", fontSize: value, fontWeight: 800, lineHeight: 1.15, letterSpacing: -0.3 }}><D text={v} /></div>
        </div>
      ))}
    </div>
  );
}

function Tags({ tags, size, gap = 12, fill }: { tags: [string, string][]; size: number; gap?: number; fill: string }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap }}>
      {tags.map(([text, color]) => (
        <span key={text} style={{ fontSize: size, fontWeight: 800, color, border: `2px solid ${color}`, borderRadius: 999, padding: `${size * 0.23}px ${size * 0.77}px`, background: fill }}>
          {text}
        </span>
      ))}
    </div>
  );
}

function Who({ s, avatar, theme, a, name, login }: { s: Stats; avatar: string | null; theme: CardTheme; a: number; name: number; login: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: a * 0.27 }}>
      {avatar && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar} width={a} height={a} style={{ borderRadius: 999, border: `2px solid ${theme.border}` }} alt="" />
      )}
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Hubot Sans", fontSize: name, fontWeight: 800 }}><D text={s.name} /></div>
        <div style={{ fontSize: login, color: theme.muted }}>{s.login}</div>
      </div>
    </div>
  );
}

// Fills the whole card behind the content (absolutely placed, so it never moves the layout).
function Backdrop({ weeks, o }: { weeks: (number | null)[][]; o: Options }) {
  const { theme: C, size, bg } = o;
  const box = { position: "absolute", top: 0, left: 0, width: size.width, height: size.height, display: "flex" } as const;
  if (bg.id === "squares") return <BigSquares weeks={weeks} o={o} box={box} />;
  const { image, size: tile } = backgroundLayers(bg.id, C);
  if (!image) return null;
  // Satori fails on an undefined backgroundSize, so only set the tiling for patterns that tile.
  const tiling = tile ? { backgroundSize: tile, backgroundRepeat: "repeat" } : { backgroundRepeat: "no-repeat" };
  return <div style={{ ...box, backgroundImage: image, ...tiling }} />;
}

// Your own year, blown up: each 7-row band carries on where the one above stopped, then a fade keeps it quiet.
function BigSquares({ weeks, o, box }: { weeks: (number | null)[][]; o: Options; box: Record<string, unknown> }) {
  const { theme: C, size } = o;
  const PITCH = Math.round(size.width / 18);
  const GAP = Math.round(PITCH * 0.14);
  const cols = Math.ceil(size.width / PITCH) + 1;
  const rows = Math.ceil(size.height / PITCH) + 1;
  const n = Math.max(weeks.length, 1);
  const light = isLight(C);
  return (
    <>
    <div style={{ ...box, flexDirection: "column", gap: GAP, padding: GAP / 2 }}>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} style={{ display: "flex", gap: GAP }}>
          {Array.from({ length: cols }, (_, c) => {
            const lvl = weeks[(c + Math.floor(r / 7) * cols) % n]?.[r % 7] ?? 0;
            return <div key={c} style={{ width: PITCH - GAP, height: PITCH - GAP, borderRadius: PITCH * 0.14, background: alpha(C.levels[lvl], lvl ? 0.55 : light ? 0.6 : 0.8) }} />;
          })}
        </div>
      ))}
    </div>
    {/* A sibling, not a child: Satori lays out absolute children of a flex column in the flow. */}
    <div
      style={{
        ...box,
        backgroundImage: `linear-gradient(180deg, ${alpha(C.canvas, 0.62)} 0%, ${alpha(C.canvas, 0.85)} 40%, ${alpha(C.canvas, 0.95)} 100%)`,
      }}
    />
    </>
  );
}

// Post, story and square: one column, top to bottom.
function Tall({ s, o, avatar }: { s: Stats; o: Options; avatar: string | null }) {
  const C = o.theme;
  const { vs, tags, facts, weeks, fill } = content(s, o);
  const story = o.size.id === "story";
  const square = o.size.id === "square";
  const PAD = story ? 84 : square ? 64 : 72;
  const gapY = story ? 44 : square ? 24 : 28;
  // Post: 3 columns x 2 rows. Square: one row of 3. Story: 2 columns x 3 rows with bigger type,
  // keeping clear of the top and bottom of the frame, where Instagram and TikTok draw their own buttons.
  const cols = story ? 2 : 3;
  const grid = facts.slice(0, square ? 3 : 6);

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.canvas, color: C.fg, padding: PAD, paddingTop: story ? 170 : PAD, paddingBottom: story ? 180 : PAD, fontFamily: "Mona Sans" }}>
      <Backdrop weeks={weeks} o={o} />
      <Who s={s} avatar={avatar} theme={C} a={story ? 104 : 88} name={story ? 46 : 40} login={story ? 32 : 28} />

      <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Hubot Sans", fontSize: story ? 52 : square ? 40 : 44, fontWeight: 800, marginTop: story ? 56 : square ? 36 : 48, letterSpacing: -0.5 }}><D text={`My ${s.year} on GitHub`} /></div>
      <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Hubot Sans", fontSize: story ? 230 : square ? 150 : 184, fontWeight: 800, lineHeight: 0.95, letterSpacing: -4, marginTop: 4 }}><D text={fmt(s.total)} /></div>
      <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: square ? 18 : 26 }}>
        <span style={{ fontSize: story ? 38 : 32, color: C.muted }}>contributions</span>
        {vs && (
          <span style={{ fontSize: story ? 30 : 26, fontWeight: 800, color: vs.up ? C.green : C.attention, border: `2px solid ${vs.up ? C.green : C.attention}`, borderRadius: 999, padding: "4px 16px", background: fill }}>
            {vs.text}
          </span>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 44 : square ? 28 : 36 }}>
        <Graph weeks={weeks} theme={C} width={o.size.width - 2 * PAD} pad={24} legend fill={fill} />
      </div>

      <div style={{ display: "flex", marginTop: gapY }}>
        <Tags tags={tags} size={story ? 30 : 26} fill={fill} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", marginTop: gapY }}>
        <StatGrid facts={grid} cols={cols} theme={C} label={story ? 26 : 22} value={story ? 48 : 38} pad={story ? "26px 28px" : "22px 24px"} fill={fill} />
      </div>

      {/* Story: stack the disclaimer under the address so a long host never squeezes it.
          Post and square: side by side, with the address kept whole and a gap between them. */}
      <div
        style={{
          display: "flex", flexDirection: story ? "column" : "row", gap: story ? 20 : 32,
          justifyContent: "space-between", alignItems: story ? "flex-start" : "flex-end",
          marginTop: "auto", paddingTop: story ? 48 : 0,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <span style={{ fontSize: story ? 26 : 22, color: C.muted }}>Get yours at</span>
          <span style={{ fontSize: story ? 36 : 30, fontWeight: 800, color: C.fg }}>{o.host}</span>
        </div>
        <span style={{ fontSize: story ? 22 : 20, color: C.muted, textAlign: story ? "left" : "right" }}>
          {`${SITE_NAME}. Not affiliated with GitHub.`}
        </span>
      </div>
    </div>
  );
}

// Link preview and widescreen: headline left, stats right, the graph along the bottom.
function Wide({ s, o, avatar }: { s: Stats; o: Options; avatar: string | null }) {
  const C = o.theme;
  const { vs, tags, facts, weeks, fill } = content(s, o);
  const k = o.size.width / 1200;
  const u = (n: number) => Math.round(n * k);
  const PAD = u(48);

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", background: C.canvas, color: C.fg, padding: PAD, fontFamily: "Mona Sans" }}>
      <Backdrop weeks={weeks} o={o} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: u(24) }}>
        <Who s={s} avatar={avatar} theme={C} a={u(56)} name={u(26)} login={u(18)} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
          <span style={{ fontSize: u(15), color: C.muted }}>{`Get yours at ${o.host}`}</span>
          <span style={{ fontSize: u(13), color: C.muted }}>{`${SITE_NAME}. Not affiliated with GitHub.`}</span>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: u(32), marginTop: u(18) }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Hubot Sans", fontSize: u(26), fontWeight: 800, letterSpacing: -0.5 }}><D text={`My ${s.year} on GitHub`} /></div>
          <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Hubot Sans", fontSize: u(108), fontWeight: 800, lineHeight: 0.95, letterSpacing: -3 * k }}><D text={fmt(s.total)} /></div>
          <div style={{ display: "flex", alignItems: "center", gap: u(12), marginTop: u(8) }}>
            <span style={{ fontSize: u(20), color: C.muted }}>contributions</span>
            {vs && (
              <span style={{ fontSize: u(16), fontWeight: 800, color: vs.up ? C.green : C.attention, border: `2px solid ${vs.up ? C.green : C.attention}`, borderRadius: 999, padding: `${u(2)}px ${u(10)}px`, background: fill }}>
                {vs.text}
              </span>
            )}
          </div>
          <div style={{ display: "flex", marginTop: u(14) }}>
            <Tags tags={tags.slice(0, 3)} size={u(16)} gap={u(8)} fill={fill} />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: "46%" }}>
          <StatGrid facts={facts.slice(0, 4)} cols={2} theme={C} label={u(15)} value={u(26)} pad={`${u(12)}px ${u(16)}px`} fill={fill} />
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", marginTop: u(18) }}>
        <Graph weeks={weeks} theme={C} width={o.size.width - 2 * PAD} pad={u(16)} legend={false} fill={fill} />
      </div>
    </div>
  );
}

async function render(s: Stats, o: Options) {
  const [fonts, avatar] = await Promise.all([imageFonts(), loadAvatar(s.avatarUrl)]);
  const wide = o.size.width > o.size.height;
  return new ImageResponse(wide ? <Wide s={s} o={o} avatar={avatar} /> : <Tall s={s} o={o} avatar={avatar} />, {
    width: o.size.width,
    height: o.size.height,
    fonts,
    // Real cards hold personal data: never cache. Demo cards are the same for everyone, so let the CDN keep them.
    headers: { "Cache-Control": o.demo ? "public, max-age=3600, s-maxage=86400" : "private, no-store" },
  });
}
