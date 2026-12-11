"use client";

// The code font is only loaded where it is used: handles and repo names here, code on the policy pages.
import "@fontsource/monaspace-neon/400.css";

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarIcon, CheckIcon, ChevronLeftIcon, CodeReviewIcon, CopyIcon, DownloadIcon, HomeIcon, ImageIcon, SyncIcon, XIcon, GitMergeIcon, FlameIcon, GitCommitIcon, GitPullRequestIcon, HistoryIcon,
  IssueOpenedIcon, LockIcon, MuteIcon, RepoIcon, ShareIcon, SignOutIcon, SparkleFillIcon, StarIcon, UnmuteIcon,
} from "@primer/octicons-react";
import { SoundEngine, type Energy } from "@/lib/sound";
import { clearCachedStats } from "@/lib/cache";
import { type Stats, MONTHS, WEEKDAYS, clockPersona, compareLabel, formatHour, localHours, peakHour, prettyDate, starsLine, yearShape } from "@/lib/stats";
import Graph from "./Graph";
import { Mark } from "./Mark";
import { CARD_BACKGROUNDS, CARD_COLORS, CARD_SIZES, CARD_SQUARES, type CardTheme, alpha, backgroundLayers, cardLook, colorName, safeColor } from "@/lib/card";

// Each slide sits on the same dark canvas; `accent` is the one supporting color it uses.
// `energy` sets how many music layers play; `sfx` fires a sound timed to the slide's animation.
type Slide = { accent: string; energy: Energy; sfx?: (e: SoundEngine) => void; body: ReactNode; wide?: boolean };
type Guess = { pick: string | null; choose: (name: string) => void };
type Nav = { next: () => void; prev: () => void; restart: () => void; glow: (colors: [string, string] | null) => void };

// The second color in each slide's background glow: blue, pink, purple and orange in turn, never the slide's own accent,
// so neighbouring slides mix different colors.
const GLOW_MIX = ["var(--accent)", "var(--pink)", "var(--done)", "var(--attention)"];
const glowPartner = (accent: string, i: number) => {
  const pick = GLOW_MIX[i % GLOW_MIX.length];
  return pick === accent ? GLOW_MIX[(i + 1) % GLOW_MIX.length] : pick;
};

const fmt = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

// The big answer on each slide is sized to fit its longest word (see .big in globals.css), so words like
// "TypeScript" or "Wednesdays." shrink to fit instead of breaking in the middle.
const fit = (text: string) => ({ ["--chars" as string]: Math.max(5, ...text.split(/\s+/).map((w) => w.length)) });

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useCountUp(target: number, ms = 1600, delay = 0) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return setV(target);
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - t0) / ms));
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, delay]);
  return v;
}

function CountUp({ value, ms, delay }: { value: number; ms?: number; delay?: number }) {
  return <>{fmt(useCountUp(value, ms, delay))}</>;
}

// Decodes a word out of random characters, like code compiling, then settles on the answer.
function Scramble({ text, ms = 1100 }: { text: string; ms?: number }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (reducedMotion()) return;
    const glyphs = "abcdefghijklmnopqrstuvwxyz#$%&*+<>/{}[]=?";
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const settled = Math.floor(p * text.length);
      setShown(
        [...text].map((ch, k) => (k < settled || ch === " " ? ch : glyphs[Math.floor(Math.random() * glyphs.length)])).join(""),
      );
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, ms]);
  return (
    <span aria-label={text}>
      <span aria-hidden>{shown}</span>
    </span>
  );
}

// One shower of contribution squares to close the story. Seeded, so server and client agree.
function Confetti({ seed }: { seed: string }) {
  let h = 7;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => ((h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 4294967296);
  const colors = ["var(--green-1)", "var(--green-2)", "var(--green-3)", "var(--green-4)", "var(--green-4)"];
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 42 }, (_, k) => (
        <i
          key={k}
          style={{
            left: `${rand() * 100}%`,
            width: `${8 + rand() * 8}px`,
            background: colors[Math.floor(rand() * colors.length)],
            ["--delay" as string]: `${rand() * 0.6}s`,
            ["--dur" as string]: `${1.8 + rand() * 1.4}s`,
            ["--drift" as string]: `${(rand() - 0.5) * 140}px`,
            ["--spin" as string]: `${(rand() - 0.5) * 720}deg`,
          }}
        />
      ))}
    </div>
  );
}

// Same order on server and client (no Math.random), but different for each person.
function seededShuffle<T>(items: T[], seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function TotalSlide({ s }: { s: Stats }) {
  const n = useCountUp(s.total);
  const thisYear = s.year === new Date().getUTCFullYear();
  return (
    <>
      <p className="lead-in">{thisYear ? "So far this year, you have made" : "By the end of it, you had made"}</p>
      <p className="big num" style={fit(fmt(s.total))}>{fmt(n)}</p>
      <p className="lede">{s.total === 0 ? "contributions. A quiet one." : "contributions."}</p>
      <Graph
        days={s.days}
        caption={`You showed up on ${plural(s.activeDays, "day")}${s.privateCount > 0 ? `, and ${fmt(s.privateCount)} contributions were in private repositories` : ""}.`}
      />
    </>
  );
}

function Breakdown({ s }: { s: Stats }) {
  const rows: [ReactNode, string, number, string][] = [
    [<GitCommitIcon key="c" />, "Commits", s.commits, "var(--fg-muted)"],
    [<GitPullRequestIcon key="p" />, "Pull requests", s.prs, "var(--done)"],
    [<CodeReviewIcon key="r" />, "Code reviews", s.reviews, "var(--accent)"],
    [<IssueOpenedIcon key="i" />, "Issues", s.issues, "var(--open)"],
  ];
  const max = Math.max(...rows.map((r) => r[2]), 1);
  return (
    <ul className="box rows">
      {rows.map(([icon, label, v, color], k) => (
        <li key={label} style={{ ["--k" as string]: k }}>
          <span className="row-icon" style={{ color }}>{icon}</span>
          <span className="row-label">{label}</span>
          <span className="row-val num"><CountUp value={v} ms={900} delay={300 + k * 120} /></span>
          <span className="row-bar"><span style={{ width: `${Math.max(1.5, (v / max) * 100)}%`, background: color }} /></span>
        </li>
      ))}
    </ul>
  );
}

function ColumnChart({ values, labels, highlight, covered = values.length, label }: { values: number[]; labels: string[]; highlight: number; covered?: number; label: string }) {
  const max = Math.max(...values, 1);
  return (
    <div className="box colchart" role="img" aria-label={label} style={{ ["--cols" as string]: values.length }}>
      {values.map((v, k) => (
        <div key={k} className={k === highlight ? "on" : k >= covered ? "future" : ""} style={{ ["--k" as string]: k }}>
          <span style={{ height: `${(v / max) * 100}%` }} />
          <b>{labels[k]}</b>
        </div>
      ))}
    </div>
  );
}

function CompareSlide({ s }: { s: Stats }) {
  const prev = s.prevTotal ?? 0;
  const thisYear = s.year === new Date().getUTCFullYear();
  const change = prev > 0 ? (s.total - prev) / prev : 0;
  const pct = Math.round(Math.abs(change) * 100);
  const max = Math.max(prev, s.total, 1);
  const rows: [number, number][] = [[s.prevYear, prev], [s.year, s.total]];

  let lead = thisYear ? `Compared with this point in ${s.prevYear},` : `Compared with ${s.prevYear},`;
  let big: ReactNode;
  let lede: string;
  if (prev === 0) {
    lead = `In ${s.prevYear}, you made no contributions at all.`;
    big = "Up from zero.";
    lede = "This was the year you got going.";
  } else if (prev < 25 && change >= 1) {
    // "+4,050%" from a tiny start reads like a glitch; say it plainly instead.
    big = `Up from ${prev}.`;
    lede = "This was the year it took off.";
  } else if (change >= 0.05) {
    big = <>+<CountUp value={pct} ms={1000} delay={250} />%</>;
    lede = "more contributions. You leveled up.";
  } else if (change <= -0.05) {
    big = <>{"\u2212"}<CountUp value={pct} ms={1000} delay={250} />%</>;
    lede = "fewer contributions. Some years are quieter, and that counts too.";
  } else {
    big = "Steady.";
    lede = "About the same as before, within a few percent.";
  }

  return (
    <>
      <p className="lead-in">{lead}</p>
      <p className="big num" style={fit(typeof big === "string" ? big : `+${fmt(pct)}%`)}>{big}</p>
      <p className="lede">{lede}</p>
      <ul className="box rows">
        {rows.map(([y, v], k) => (
          <li key={y} style={{ ["--k" as string]: k }}>
            <span className="row-icon" style={{ color: k ? "var(--green-4)" : "var(--fg-muted)" }}><CalendarIcon /></span>
            <span className="row-label">{y}</span>
            <span className="row-val num"><CountUp value={v} ms={900} delay={300 + k * 120} /></span>
            <span className="row-bar"><span style={{ width: `${Math.max(1.5, (v / max) * 100)}%`, background: k ? "var(--green-4)" : "var(--green-2)" }} /></span>
          </li>
        ))}
      </ul>
      {thisYear && <p className="small">Both years counted from Jan 1 to {prettyDate(new Date().toISOString().slice(0, 10))}.</p>}
    </>
  );
}

function HourSlide({ s }: { s: Stats }) {
  // Only ever rendered after a few slides, i.e. in the browser, so the viewer's time zone is available.
  const [hours] = useState(() => localHours(s.commitTimes));
  const peak = peakHour(hours);
  const who = clockPersona(peak);
  const labels = hours.map((_, h) => (h % 6 === 0 ? formatHour(h).replace(" AM", "a").replace(" PM", "p") : ""));
  return (
    <>
      <p className="lead-in">And the time of day? Most of your commits landed around</p>
      <h2 className="big" style={fit(`${formatHour(peak)}.`)}>{formatHour(peak)}.</h2>
      <p className="lede">You’re {who.title}. {who.line}</p>
      <ColumnChart values={hours} labels={labels} highlight={peak} label={`Commits by hour of the day. Most around ${formatHour(peak)}.`} />
      <p className="small">Based on {plural(s.hourSample, "commit")} to your public repositories, in your current time zone.</p>
    </>
  );
}

function PrSlide({ s }: { s: Stats }) {
  const p = s.prHighlights!;
  const rate = Math.round((p.merged / Math.max(p.counted, 1)) * 100);
  const mergedLine =
    p.merged === p.counted
      ? p.counted === 1 ? "And it got merged." : "Every single one got merged."
      : p.counted < p.opened
        ? `${rate}% of the last ${fmt(p.counted)} got merged.`
        : `${fmt(p.merged)} got merged. That’s ${rate}%.`;
  return (
    <>
      <p className="lead-in">You opened</p>
      <p className="big num" style={fit(fmt(p.opened))}><CountUp value={p.opened} ms={900} delay={200} /></p>
      <p className="lede">{p.opened === 1 ? "pull request." : "pull requests."} {mergedLine}</p>
      {p.biggest && (
        <div className="box pr-card">
          <p className="small">Your biggest one</p>
          <p className="pr-title">
            <span className="pr-icon"><GitMergeIcon /></span>
            <a href={p.biggest.url} target="_blank" rel="noopener noreferrer">{p.biggest.title}</a>
          </p>
          <p className="repo-meta">
            <span className="mono">{p.biggest.repo}</span>
            <span className="diff-add">+{fmt(p.biggest.additions)}</span>
            <span className="diff-del">{"\u2212"}{fmt(p.biggest.deletions)}</span>
          </p>
        </div>
      )}
    </>
  );
}

function GuessSlide({ s, guess }: { s: Stats; guess: Guess }) {
  const options = seededShuffle(s.languages.slice(0, 4), `${s.login}:${s.year}`);
  return (
    <>
      <h2 className="mid">Which one do you think you used the most?</h2>
      <ul className="options">
        {options.map((l) => (
          <li key={l.name}>
            <button
              className={`option${guess.pick === l.name ? " picked" : ""}`}
              onClick={() => guess.choose(l.name)}
              disabled={guess.pick !== null}
              aria-pressed={guess.pick === l.name}
            >
              <i style={{ background: l.color }} /> {l.name}
            </button>
          </li>
        ))}
      </ul>
      <p className="small">Pick one to find out, or tap the right side to skip.</p>
    </>
  );
}

function RevealSlide({ s, pick }: { s: Stats; pick: string | null }) {
  const top = s.languages[0];
  // Only the top five are listed; the rest goes in "Other", like a repo's language bar.
  const other = 1 - s.languages.reduce((sum, l) => sum + l.share, 0);
  const langs = other > 0.005 ? [...s.languages, { name: "Other", color: "#8d96a0", share: other }] : s.languages;
  const lead = pick === null ? "Your top language was" : pick === top.name ? "You called it." : `Not ${pick}. It was`;
  return (
    <>
      <p className="lead-in">{lead}</p>
      <h2 className="big" style={fit(top.name)}><Scramble text={top.name} /></h2>
      <p className="lede">Roughly {Math.round(top.share * 100)}% of your commits were in {top.name}.</p>
      <div className="box langs-box">
        <div className="lang-bar reveal" aria-hidden>
          {langs.map((l) => <span key={l.name} style={{ flexGrow: l.share, background: l.color }} />)}
        </div>
        <ul className="langs">
          {langs.map((l) => (
            <li key={l.name}>
              <i style={{ background: l.color }} />
              <span className="lang-name">{l.name}</span>
              <span className="lang-pct num">{(l.share * 100).toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function RepoCard({ r }: { r: Stats["topRepos"][number] }) {
  const name = <span className="repo-name mono">{r.name}</span>;
  return (
    <li className="box repo">
      <p className="repo-title">
        <span className="repo-icon">{r.isPrivate ? <LockIcon /> : <RepoIcon />}</span>
        {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer">{name}</a> : name}
        {r.isPrivate && <span className="label">Private</span>}
      </p>
      <p className="repo-meta">
        {r.language && <span>{r.language}</span>}
        <span><GitCommitIcon /> {plural(r.commits, "commit")}</span>
        {r.stars > 0 && <span><StarIcon /> {fmt(r.stars)}</span>}
      </p>
    </li>
  );
}

function Summary({ s, demo, nav }: { s: Stats; demo?: boolean; nav: Nav }) {
  // Summary only renders in the browser (it is never the first slide).
  const [peak] = useState(() => (s.hourSample >= 20 ? peakHour(localHours(s.commitTimes)) : null));
  const vs = compareLabel(s);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(`Could not copy. The link is ${location.origin}`);
    }
  }

  return (
    <>
      <Confetti seed={`${s.login}:${s.year}`} />
      <h2 className="mid">That was your {s.year}.</h2>
      <div className="who">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={s.avatarUrl} alt="" width={64} height={64} onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
        <div>
          <p className="who-name">{s.name}</p>
          <p className="who-login mono">{s.login}</p>
        </div>
      </div>
      <dl className="box recap">
        <div><dt>Contributions</dt><dd className="num">{fmt(s.total)}</dd></div>
        <div><dt>Longest streak</dt><dd className="num">{plural(s.longestStreak.length, "day")}</dd></div>
        <div><dt>Top language</dt><dd>{s.languages[0]?.name ?? "None"}</dd></div>
        <div><dt>Personality</dt><dd>{s.persona.title}</dd></div>
        {peak !== null && <div><dt>Peak hour</dt><dd>{formatHour(peak)}</dd></div>}
        {vs && <div><dt>Compared with {s.prevYear}</dt><dd className={vs.up ? "up" : "down"}>{vs.text.replace(` vs ${s.prevYear}`, "").replace(` in ${s.prevYear}`, "")}</dd></div>}
      </dl>
      <div className="actions">
        <button className="btn primary" onClick={nav.next}><ImageIcon /> Make your share card</button>
        <button className="btn" onClick={copyLink} aria-live="polite">
          {copied ? <><CheckIcon /> Link copied</> : <><CopyIcon /> Copy link</>}
        </button>
        {s.year > s.joinedYear && (
          <a className="btn" href={`${demo ? "/demo" : "/wrapped"}?year=${s.year - 1}`}><HistoryIcon /> See {s.year - 1}</a>
        )}
        {/* In January the story opens on last year, so offer the year that's just started too. */}
        {s.year < new Date().getUTCFullYear() && (
          <a className="btn" href={`${demo ? "/demo" : "/wrapped"}?year=${s.year + 1}`}><CalendarIcon /> See {s.year + 1}</a>
        )}
      </div>
      <div className="actions">
        <button className="btn invisible" onClick={nav.restart}><SyncIcon /> Watch again</button>
        <a className="btn invisible" href="/"><HomeIcon /> Back to home</a>
        {!demo && <a className="btn invisible" href="/api/auth/signout" onClick={clearCachedStats}><SignOutIcon /> Sign out</a>}
      </div>
      {error && <p className="flash" role="alert">{error}</p>}
      <p className="small doc-links"><a className="link" href="/privacy">Privacy policy</a><a className="link" href="/cookies">Cookie policy</a></p>
    </>
  );
}

// A small sample of a card background, drawn with the same layers as the card itself.
const TILE_SQUARES = [3, 1, 0, 2, 0, 4, 1, 0, 2, 0, 3, 1, 0, 1, 0, 2];
function BackdropTile({ id, theme: t }: { id: string; theme: CardTheme }) {
  const { image, size } = backgroundLayers(id, t);
  return (
    <span
      aria-hidden
      style={{ backgroundColor: t.canvas, borderColor: t.border, backgroundImage: image, backgroundSize: size ? "11px 11px" : undefined, backgroundRepeat: size ? "repeat" : "no-repeat" }}
    >
      {id === "squares" && TILE_SQUARES.map((l, k) => <i key={k} style={{ background: alpha(t.levels[l], l ? 0.6 : 0.9) }} />)}
    </span>
  );
}

// The last slide: pick a design and a size, see it, then share or download it.
function CardSlide({ s, demo, nav }: { s: Stats; demo?: boolean; nav: Nav }) {
  // Squares, color and style combine: the squares choice only changes the graph colors, the color is the
  // background, the style is drawn on top. The color shows at once; the card is redrawn once you stop dragging.
  const [squares, setSquares] = useState(CARD_SQUARES[0].id);
  const [color, setColor] = useState(CARD_COLORS[0]);
  const [drawColor, setDrawColor] = useState(color);
  useEffect(() => {
    const id = setTimeout(() => setDrawColor(color), 300);
    return () => clearTimeout(id);
  }, [color]);
  const design = `${squares}:${drawColor}`;
  // The last color chosen in the free picker, so its dot keeps showing it.
  const [picked, setPicked] = useState<string | null>(null);
  const [size, setSize] = useState(CARD_SIZES[0].id);
  const [bg, setBg] = useState(CARD_BACKGROUNDS[0].id);
  const [preview, setPreview] = useState<{ key: string; url: string } | null>(null);
  const [busy, setBusy] = useState<"" | "share" | "download">("");
  const [error, setError] = useState("");
  // Cards already drawn this visit, so flipping back to a design is instant and saving reuses it.
  const made = useRef(new Map<string, Promise<Blob | null>>());
  const key = `${design}:${size}:${bg}`;
  const current = useRef(key);
  current.current = key;
  const z = CARD_SIZES.find((x) => x.id === size) ?? CARD_SIZES[0];
  const t = cardLook(squares, color);
  const fileName = `devwrapped-${s.year}-${size}-${squares}-${drawColor.slice(1)}-${bg}.png`;

  // The slide's own background glows in the colors of the card you're making.
  // Depend on the color strings: the look is a new object on every render. A GitHub background
  // (dark, dimmed, light) lets the squares light the slide; any other color lights it itself.
  const { glow } = nav;
  const plainBase = CARD_COLORS.slice(0, 3).includes(color);
  const [glowTop, glowMid] = plainBase ? [t.levels[4], t.levels[2]] : [color, t.levels[4]];
  useEffect(() => {
    glow([glowTop, glowMid]);
  }, [glow, glowTop, glowMid]);
  useEffect(() => () => glow(null), [glow]);

  // Draw the card from the stats this page already has (no GitHub requests).
  // The demo card is a plain GET; real cards are POSTed and only drawn for the signed-in user.
  const getCard = useCallback((d: string, sz: string, b: string) => {
    const k = `${d}:${sz}:${b}`;
    let p = made.current.get(k);
    if (!p) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const [sq, hex] = d.split(":");
      const q = `year=${s.year}&size=${sz}&squares=${sq}&color=${hex.slice(1)}&bg=${b}&tz=${encodeURIComponent(tz)}`;
      p = (demo
        ? fetch(`/api/card?demo=1&${q}`)
        : fetch(`/api/card?${q}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) })
      ).then((res) => {
        if (res.ok) return res.blob();
        made.current.delete(k);
        // Only speak up if this is still the card on screen, not one the person already moved past.
        if (current.current === k) setError(res.status === 401 ? "Your session ran out. Sign in again to make your card." : "Could not make your card. Try again in a minute.");
        return null;
      }).catch(() => {
        made.current.delete(k);
        if (current.current === k) setError("Could not make your card. Check your connection and try again.");
        return null;
      });
      made.current.set(k, p);
    }
    return p;
  }, [s, demo]);

  useEffect(() => {
    let live = true;
    setError("");
    getCard(design, size, bg).then((blob) => {
      if (live && blob) setPreview((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { key: `${design}:${size}:${bg}`, url: URL.createObjectURL(blob) };
      });
    });
    return () => { live = false; };
  }, [design, size, bg, getCard]);

  // Free the last preview image when leaving the slide.
  const previewUrl = useRef<string | null>(null);
  previewUrl.current = preview?.url ?? null;
  useEffect(() => () => { if (previewUrl.current) URL.revokeObjectURL(previewUrl.current); }, []);

  async function run(kind: "share" | "download") {
    setBusy(kind);
    setError("");
    try {
      const blob = await getCard(design, size, bg);
      if (!blob) return;
      const file = new File([blob], fileName, { type: "image/png" });
      if (kind === "share" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `My ${s.year} on GitHub`, url: location.origin });
      } else {
        const href = URL.createObjectURL(blob);
        Object.assign(document.createElement("a"), { href, download: file.name }).click();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
      }
    } catch {
      /* user closed the share sheet */
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="studio" data-own-keys>
      <div className="studio-preview">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview.url} alt={`Your ${z.label.toLowerCase()} card: ${t.label.toLowerCase()} squares on ${colorName(color).toLowerCase()}, ${bg} style`} className={preview.key === key ? "" : "stale"} />
        )}
        {preview?.key !== key && !error && <span className="label studio-wait" role="status">Drawing your card…</span>}
      </div>

      <div className="studio-controls">
        <h2 className="mid">Make it yours.</h2>
        {/* Only the graph colors change here, shown on the background you picked. */}
        <fieldset>
          <legend>Squares</legend>
          <div className="swatches">
            {CARD_SQUARES.map((q) => {
              const look = cardLook(q.id, color);
              return (
                <label key={q.id} className="swatch">
                  <input type="radio" name="card-squares" value={q.id} checked={squares === q.id} onChange={() => setSquares(q.id)} />
                  <span style={{ background: look.canvas, borderColor: look.border }} aria-hidden>
                    {look.levels.slice(1).map((c, k) => <i key={k} style={{ background: c }} />)}
                  </span>
                  <b>{q.label}</b>
                </label>
              );
            })}
          </div>
        </fieldset>
        {/* The card's background. GitHub's dark, dimmed and light come first. */}
        <fieldset>
          <legend>Color</legend>
          <div className="colors">
            {CARD_COLORS.map((c) => (
              <label key={c} className="color-dot" title={colorName(c)}>
                <input type="radio" name="card-color" value={c} checked={color === c} onChange={() => setColor(c)} aria-label={`Color ${colorName(c)}`} />
                <span style={{ background: c }} aria-hidden />
              </label>
            ))}
            <label className="color-dot custom" title="Pick any color">
              <input
                type="color"
                value={picked ?? "#ff7eb6"}
                onChange={(e) => { const c = safeColor(e.target.value); if (c) { setPicked(c); setColor(c); } }}
                aria-label="Pick any color"
              />
              <span className={color === picked && !CARD_COLORS.includes(color) ? "on" : ""} style={{ background: picked ?? undefined }} aria-hidden />
            </label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Style</legend>
          <div className="backdrops">
            {CARD_BACKGROUNDS.map((b) => (
              <label key={b.id} className="backdrop">
                <input type="radio" name="card-bg" value={b.id} checked={bg === b.id} onChange={() => setBg(b.id)} />
                <BackdropTile id={b.id} theme={t} />
                <b>{b.label}</b>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Size</legend>
          <div className="sizes">
            {CARD_SIZES.map((x) => (
              <label key={x.id} className="size">
                <input type="radio" name="card-size" value={x.id} checked={size === x.id} onChange={() => setSize(x.id)} />
                <span>
                  <i style={{ aspectRatio: `${x.width} / ${x.height}` }} aria-hidden />
                  <b>{x.label}</b>
                  <small className="num">{x.width} × {x.height}</small>
                </span>
              </label>
            ))}
          </div>
          <p className="small">{z.hint}.</p>
        </fieldset>
        <div className="actions">
          <button className="btn primary" onClick={() => run("share")} disabled={!!busy}>
            <ShareIcon /> {busy === "share" ? "Making your card…" : "Share your card"}
          </button>
          <button className="btn" onClick={() => run("download")} disabled={!!busy}>
            <DownloadIcon /> {busy === "download" ? "Making it…" : "Download PNG"}
          </button>
        </div>
        {error && <p className="flash" role="alert">{error}</p>}
        {/* The end of the story: go home, or back a slide (the tap zones sit under this slide). */}
        <div className="actions studio-end">
          <a className="btn" href="/"><HomeIcon /> Done, back to home</a>
          <button className="btn invisible" onClick={nav.prev}><ChevronLeftIcon /> Previous slide</button>
        </div>
      </div>
    </div>
  );
}

function buildSlides(s: Stats, guess: Guess, nav: Nav, demo?: boolean): Slide[] {
  const slides: Slide[] = [
    {
      accent: "var(--green-4)",
      energy: 0,
      body: (
        <>
          <p className="handle mono">@{s.login}</p>
          <h1 className="big words" style={fit(`Your ${s.year} on GitHub`)}>
            {`Your ${s.year} on GitHub`.split(" ").map((w, k) => (
              <Fragment key={k}><span style={{ ["--k" as string]: k }}>{w}</span>{" "}</Fragment>
            ))}
          </h1>
          <p className="lede">Every year leaves a trail of green squares. This is the story of yours.</p>
          <p className="small">Tap or swipe to move through it: the right side or a swipe left goes forward. Arrow keys work too, and Esc takes you home.</p>
        </>
      ),
    },
    { accent: "var(--green-4)", energy: 1, body: <TotalSlide s={s} /> },
  ];

  // How it compares with last year (skipped if there was no account last year, or the request failed).
  if (s.prevTotal !== null && (s.total > 0 || s.prevTotal > 0)) {
    slides.push({ accent: "var(--green-4)", energy: 1, body: <CompareSlide s={s} /> });
  }

  // A quiet year has nothing more to tell, so skip straight to the personality.
  if (s.total > 0) {
    // How the year unfolded: first contribution, biggest month, quietest month (lines computed in yearShape).
    const shape = yearShape(s);
    const covered = shape.covered;
    const quiet = shape.quiet
      ? shape.quiet.count === 0
        ? ` You took ${MONTHS[shape.quiet.month]} off.`
        : ` ${MONTHS[shape.quiet.month]} was the quietest, with ${plural(shape.quiet.count, "contribution")}.`
      : "";
    const arc = { up: " From there, it built up.", down: " You came out of the gate fast.", steady: " From there, you kept a steady pace.", none: "" }[shape.arc ?? "none"];
    slides.push({
      accent: "var(--green-4)",
      energy: 1,
      body: (
        <>
          <p className="lead-in">It started on</p>
          <h2 className="big" style={fit(`${prettyDate(s.firstDay)}.`)}>{prettyDate(s.firstDay)}.</h2>
          <p className="lede">That was your first contribution of the year.{arc}</p>
          <ColumnChart values={s.monthTotals} labels={MONTHS.map((m) => m.slice(0, 3))} highlight={s.bestMonth.month} covered={covered} label={`Contributions by month. Biggest month: ${MONTHS[s.bestMonth.month]}.`} />
          <p className="small">{MONTHS[s.bestMonth.month]} was your biggest month, with {plural(s.bestMonth.count, "contribution")}.{quiet}</p>
        </>
      ),
    });

    const kinds: [string, number][] = [["commits", s.commits], ["pull requests", s.prs], ["code reviews", s.reviews], ["issues", s.issues]];
    const mostly = kinds.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    slides.push({
      accent: "var(--accent)",
      energy: 2,
      body: (
        <>
          <h2 className="mid">Most of it was {mostly}.</h2>
          <Breakdown s={s} />
          <p className="small">Spread across {plural(s.repoCount, "repository", "repositories")}.</p>
        </>
      ),
    });
  }

  // Pull requests: how many, how many merged, the biggest one.
  if (s.prHighlights && s.prHighlights.opened >= 2) {
    slides.push({ accent: "var(--done)", energy: 2, body: <PrSlide s={s} /> });
  }

  if (s.longestStreak.length > 0) {
    const one = s.longestStreak.length === 1;
    // One square per day (up to 70), popping in across ~1.2s whatever the streak length; the blips match.
    const shown = Math.min(s.longestStreak.length, 70);
    const delays = Array.from({ length: shown }, (_, k) => 400 + Math.round((k * 1200) / shown));
    slides.push({
      accent: "var(--attention)",
      energy: 2,
      sfx: (e) => e.streak(delays),
      body: (
        <>
          <span className="slide-icon flicker" style={{ color: "var(--attention)" }}><FlameIcon size={32} /></span>
          <p className="lead-in">{one ? "Your longest run was" : `In ${MONTHS[Number(s.longestStreak.start.slice(5, 7)) - 1]}, you found your rhythm.`}</p>
          <p className="big num" style={fit(fmt(s.longestStreak.length))}><CountUp value={s.longestStreak.length} ms={900} delay={200} /></p>
          <p className="lede">{one ? "day. Every streak starts with one." : "days in a row without a break. Your longest streak."}</p>
          <div className="streak" aria-hidden>
            {delays.map((d, k) => <i key={k} style={{ animationDelay: `${d}ms` }} />)}
          </div>
          <p className="small">
            {one ? `It was on ${prettyDate(s.longestStreak.start)}.` : `It ran from ${prettyDate(s.longestStreak.start)} to ${prettyDate(s.longestStreak.end)}.`}
            {s.currentStreak > 1 ? ` And you are on a ${s.currentStreak} day streak right now.` : ""}
          </p>
        </>
      ),
    });
  }

  if (s.busiestDay.count > 0) {
    const topDay = s.weekdayTotals.indexOf(Math.max(...s.weekdayTotals));
    slides.push({
      accent: "var(--green-4)",
      energy: 2,
      body: (
        <>
          <p className="lead-in">If anyone needed you, they knew when to look.</p>
          <h2 className="big" style={fit(`${WEEKDAYS[topDay]}s.`)}>{WEEKDAYS[topDay]}s.</h2>
          <ColumnChart values={s.weekdayTotals} labels={WEEKDAYS.map((d) => d.slice(0, 3))} highlight={topDay} label={`Contributions by day of the week. Most on ${WEEKDAYS[topDay]}s.`} />
          <p className="small">Your biggest single day was {prettyDate(s.busiestDay.date)}, with {plural(s.busiestDay.count, "contribution")}.</p>
        </>
      ),
    });
  }

  // Peak hour needs enough commits to mean something.
  if (s.hourSample >= 20) slides.push({ accent: "var(--done)", energy: 2, body: <HourSlide s={s} /> });

  if (s.languages.length) {
    // The guess only makes sense with at least two languages to choose from.
    // First set it up with how many languages there were, then ask.
    if (s.languages.length >= 2) {
      const thisYear = s.year === new Date().getUTCFullYear();
      slides.push(
        {
          accent: "var(--accent)",
          energy: 2,
          body: (
            <>
              <p className="lead-in">{thisYear ? "So far this year" : `In ${s.year}`}, you wrote code in</p>
              <p className="big num" style={fit(fmt(s.languageCount))}><CountUp value={s.languageCount} ms={900} delay={200} /></p>
              <p className="lede">different languages.</p>
              <div className="lang-dots" aria-hidden>
                {s.languages.map((l, k) => <i key={l.name} style={{ background: l.color, animationDelay: `${500 + k * 90}ms` }} />)}
              </div>
            </>
          ),
        },
        // The music pulls back to pads and bass for the question...
        { accent: "var(--accent)", energy: 1, body: <GuessSlide s={s} guess={guess} /> },
      );
    }
    // ...and drops back in, full, on the answer.
    slides.push({
      accent: "var(--accent)",
      energy: 3,
      sfx: (e) => e.reveal(guess.pick === null ? "skipped" : guess.pick === s.languages[0].name ? "right" : "wrong"),
      body: <RevealSlide s={s} pick={guess.pick} />,
    });
  }

  if (s.topRepos.length) slides.push({
    accent: "var(--accent)",
    energy: 2,
    body: (
      <>
        <h2 className="mid">And this is where it all happened.</h2>
        <ol className="repos">
          {s.topRepos.map((r, k) => <RepoCard key={k} r={r} />)}
        </ol>
        {starsLine(s) && <p className="small"><StarIcon /> {starsLine(s)}</p>}
      </>
    ),
  });

  slides.push(
    {
      accent: "var(--done)",
      energy: 3,
      body: (
        <>
          <span className="slide-icon burst" style={{ color: "var(--done)" }}><SparkleFillIcon size={40} /></span>
          <p className="lead-in">Put it all together and you get</p>
          <h2 className="big" style={fit(`${s.persona.title}.`)}>{s.persona.title}.</h2>
          <p className="lede">{s.persona.line}</p>
        </>
      ),
    },
    { accent: "var(--green-4)", energy: 3, sfx: (e) => e.confetti(), body: <Summary s={s} demo={demo} nav={nav} /> },
    { accent: "var(--accent)", energy: 2, wide: true, body: <CardSlide s={s} demo={demo} nav={nav} /> },
  );
  return slides;
}

export default function Story({ stats, demo }: { stats: Stats; demo?: boolean }) {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1); // which way the next slide enters from
  const [pick, setPick] = useState<string | null>(null);
  const advance = useRef<ReturnType<typeof setTimeout>>(undefined);

  // ---------- Sound ----------
  // On by default, but browsers only allow audio after a tap or keypress, so it starts on the first one.
  // The choice to mute is remembered in this browser.
  const sound = useRef<SoundEngine | null>(null);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    sound.current = new SoundEngine();
    try {
      if (localStorage.getItem("gw-sound") === "off") setMuted(true);
    } catch {
      /* storage blocked: keep the default */
    }
    return () => sound.current?.dispose();
  }, []);

  // `last` comes from the slide count, which does not depend on the guess.
  const lastRef = useRef(0);
  const go = useCallback((d: number) => {
    setDir(d > 0 ? 1 : -1);
    setI((v) => Math.min(lastRef.current, Math.max(0, v + d)));
  }, []);
  const choose = useCallback((name: string) => {
    setPick(name);
    sound.current?.pick();
    // Let the pick register on screen for a moment, then reveal.
    advance.current = setTimeout(() => go(1), 650);
  }, [go]);
  useEffect(() => () => clearTimeout(advance.current), []);

  // The summary is never the last slide, so "next" from it can't run past the end.
  // The card slide colors the background with the card's own colors; other slides mix two theme colors.
  const [cardGlow, setCardGlow] = useState<[string, string] | null>(null);

  // Watching again starts fresh, so the language guess can be played again.
  const nav: Nav = {
    next: () => go(1),
    prev: () => go(-1),
    glow: setCardGlow,
    restart: () => {
      clearTimeout(advance.current);
      setPick(null);
      setDir(-1);
      setI(0);
    },
  };
  const slides = buildSlides(stats, { pick, choose }, nav, demo);
  const last = slides.length - 1;
  lastRef.current = last;
  const slidesRef = useRef(slides);
  slidesRef.current = slides;

  // Start the music on the first gesture anywhere on the page (unless muted).
  useEffect(() => {
    if (muted || playing) return;
    const start = () => {
      const e = sound.current;
      if (!e) return;
      e.setEnergy(slidesRef.current[iRef.current].energy);
      e.start();
      setPlaying(true);
    };
    window.addEventListener("pointerup", start, { once: true });
    window.addEventListener("keydown", start, { once: true });
    return () => {
      window.removeEventListener("pointerup", start);
      window.removeEventListener("keydown", start);
    };
  }, [muted, playing]);

  // Each new slide: set the music's energy, whoosh in, and play its own sound.
  const iRef = useRef(i);
  const firstSlide = useRef(true);
  useEffect(() => {
    iRef.current = i;
    const e = sound.current;
    if (!e) return;
    const current = slidesRef.current[i];
    e.setEnergy(current.energy);
    if (firstSlide.current) {
      firstSlide.current = false;
      return;
    }
    e.whoosh(dir > 0);
    current.sfx?.(e);
  }, [i, dir]);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const toggleSound = useCallback(() => {
    const next = !mutedRef.current;
    setMuted(next);
    try {
      localStorage.setItem("gw-sound", next ? "off" : "on");
    } catch {
      /* storage blocked: the choice lasts for this visit only */
    }
    if (next) {
      sound.current?.stop();
      setPlaying(false);
    } else {
      sound.current?.setEnergy(slidesRef.current[iRef.current].energy);
      sound.current?.start(); // this click or keypress is the gesture that allows audio
      setPlaying(true);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return router.push("/");
      // The card slide's pickers use the arrow keys themselves.
      if (e.target instanceof Element && e.target.closest("[data-own-keys] input")) return;
      if (e.key === " ") {
        // A focused button or link already acts on space by itself; moving here too would skip a slide.
        if (e.target instanceof Element && e.target.closest("button, a")) return;
        e.preventDefault();
        if (iRef.current === lastRef.current) return router.push("/");
        go(1);
      }
      // Past the last slide, the story is over: go home.
      if (e.key === "ArrowRight") return iRef.current === lastRef.current ? router.push("/") : go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "m" || e.key === "M") toggleSound();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, toggleSound, router]);

  // Screen readers: move focus to each new slide so its content is read, and announce the position.
  // Swipe on touch screens: left for the next slide, right for the previous one, like a story app.
  // Only clearly sideways swipes count (not scrolls or taps), and not on the card slide, whose
  // pickers and inner scrolling need the finger. Swiping on past the end goes home, like the arrow key.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = e.touches.length === 1 && !(e.target instanceof Element && e.target.closest("[data-own-keys]")) ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0 && iRef.current === lastRef.current) return router.push("/");
    go(dx < 0 ? 1 : -1);
  };

  const sectionRef = useRef<HTMLElement>(null);
  const movedOnce = useRef(false);
  useEffect(() => {
    if (!movedOnce.current) {
      movedOnce.current = true;
      return;
    }
    sectionRef.current?.focus({ preventScroll: true });
  }, [i]);

  const slide = slides[i];
  const [glowA, glowB] = (slide.wide && cardGlow) || [slide.accent, glowPartner(slide.accent, i)];
  return (
    <main
      className="story"
      style={{ ["--slide-accent" as string]: slide.accent, ["--glow-a" as string]: glowA, ["--glow-b" as string]: glowB }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <p className="sr-only" aria-live="polite">{`Slide ${i + 1} of ${slides.length}`}</p>
      <div className="story-bar">
        <Mark />
        <div className="progress" aria-hidden>
          {slides.map((_, k) => <span key={k} className={k < i ? "done" : k === i ? "cur" : ""} />)}
        </div>
        {demo && <span className="label attention">Demo data</span>}
        <button
          className="sound-toggle"
          onClick={toggleSound}
          onMouseDown={(e) => e.preventDefault()}
          aria-label={muted ? "Turn sound on (M)" : "Mute sound (M)"}
          aria-pressed={!muted}
          title={muted ? "Turn sound on (M)" : "Mute sound (M)"}
        >
          {muted ? <MuteIcon size={16} /> : <UnmuteIcon size={16} />}
        </button>
        <a className="sound-toggle" href="/" aria-label="Close and go back to home (Esc)" title="Back to home (Esc)">
          <XIcon size={16} />
        </a>
      </div>
      <section key={i} ref={sectionRef} tabIndex={-1} className={`slide${slide.wide ? " wide" : ""}`} data-dir={dir > 0 ? "next" : "prev"} aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}`}>{slide.body}</section>
      {/* Mouse clicks don't focus the tap zones, so space keeps meaning "next" afterwards. */}
      {i > 0 && <button className="hit prev" aria-label="Previous slide" onMouseDown={(e) => e.preventDefault()} onClick={() => go(-1)} />}
      {i < last && <button className="hit next" aria-label="Next slide" onMouseDown={(e) => e.preventDefault()} onClick={() => go(1)} />}
    </main>
  );
}
