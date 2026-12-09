import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fetchYear, getGitHubToken, parseYear } from "@/lib/github";
import { computeStats } from "@/lib/stats";
import { demoRaw } from "@/lib/demo";

export const runtime = "nodejs";

const fontDir = path.join(process.cwd(), "node_modules/@fontsource/bricolage-grotesque/files");
const fonts = Promise.all([
  readFile(path.join(fontDir, "bricolage-grotesque-latin-400-normal.woff")),
  readFile(path.join(fontDir, "bricolage-grotesque-latin-800-normal.woff")),
]);

const C = { ink: "#14162e", snow: "#f5f7ff", cobalt: "#2b44ff", lemon: "#f9e54b", mint: "#7cf5b8" };
const LEVEL = ["rgba(245,247,255,0.10)", "#2f6f5a", "#45a985", "#5fd6a4", C.mint];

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

export async function GET(req: Request) {
  const url = new URL(req.url);
  const year = parseYear(url.searchParams.get("year"));
  const demo = url.searchParams.get("demo") === "1";

  let raw;
  if (demo) raw = demoRaw(year);
  else {
    const token = await getGitHubToken(req);
    if (!token) return new Response("Sign in first", { status: 401 });
    raw = await fetchYear(token, year);
  }
  const s = computeStats(raw, year);
  const [[regular, bold], avatar] = await Promise.all([fonts, loadAvatar(s.avatarUrl)]);

  // Group days into week columns for the mini calendar.
  const firstWeek = s.days[0]?.week ?? 0;
  const weeks: (number | null)[][] = [];
  for (const d of s.days) {
    const w = (weeks[d.week - firstWeek] ??= Array(7).fill(null));
    w[d.weekday] = d.level;
  }

  const stat = (label: string, value: string) => (
    <div style={{ display: "flex", flexDirection: "column", width: "50%", marginBottom: 36 }}>
      <div style={{ fontSize: 30, opacity: 0.7 }}>{label}</div>
      <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05 }}>{value}</div>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.ink, color: C.snow, padding: 72, fontFamily: "Bricolage" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} width={88} height={88} style={{ borderRadius: 44 }} alt="" />
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 40, fontWeight: 800 }}>{s.name}</div>
            <div style={{ fontSize: 28, opacity: 0.7 }}>{`@${s.login}`}</div>
          </div>
        </div>

        <div style={{ fontSize: 56, fontWeight: 800, marginTop: 64, color: C.lemon }}>{`My ${s.year} on GitHub`}</div>
        <div style={{ fontSize: 210, fontWeight: 800, lineHeight: 0.9, letterSpacing: -6, marginTop: 12 }}>
          {s.total.toLocaleString("en-US")}
        </div>
        <div style={{ fontSize: 36, opacity: 0.85, marginTop: 8 }}>contributions</div>

        <div style={{ display: "flex", gap: 3, marginTop: 48 }}>
          {weeks.map((w, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {w.map((lvl, j) => (
                <div key={j} style={{ width: 15, height: 15, borderRadius: 3, background: lvl === null ? "transparent" : LEVEL[lvl] }} />
              ))}
            </div>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", marginTop: 56 }}>
          {stat("Longest streak", `${s.longestStreak.length} days`)}
          {stat("Top language", s.languages[0]?.name ?? "None")}
          {stat("Commits", s.commits.toLocaleString("en-US"))}
          {stat("Personality", s.persona.title)}
        </div>

        <div style={{ display: "flex", marginTop: "auto", fontSize: 26, opacity: 0.6 }}>Made with GitHub Wrapped</div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts: [
        { name: "Bricolage", data: regular, weight: 400, style: "normal" },
        { name: "Bricolage", data: bold, weight: 800, style: "normal" },
      ],
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
