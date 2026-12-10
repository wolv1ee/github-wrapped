"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  CalendarIcon, CodeReviewIcon, DownloadIcon, FlameIcon, GitCommitIcon, GitPullRequestIcon, HistoryIcon,
  IssueOpenedIcon, LockIcon, MuteIcon, RepoIcon, ShareIcon, SignOutIcon, SparkleFillIcon, StarIcon, UnmuteIcon,
} from "@primer/octicons-react";
import { SoundEngine, type Energy } from "@/lib/sound";
import { type Stats, MONTHS, WEEKDAYS, clockPersona, compareLabel, formatHour, localHours, peakHour, prettyDate } from "@/lib/stats";
import Graph from "./Graph";

// Each slide sits on the same dark canvas; `accent` is the one supporting color it uses.
// `energy` sets how many music layers play; `sfx` fires a sound timed to the slide's animation.
type Slide = { accent: string; energy: Energy; sfx?: (e: SoundEngine) => void; body: ReactNode };
type Guess = { pick: string | null; choose: (name: string) => void };

const fmt = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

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
      <p className="big num">{fmt(n)}</p>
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

function ColumnChart({ values, labels, highlight, covered = values.length }: { values: number[]; labels: string[]; highlight: number; covered?: number }) {
  const max = Math.max(...values, 1);
  return (
    <div className="box colchart" aria-hidden style={{ ["--cols" as string]: values.length }}>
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
      <p className="big num">{big}</p>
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
      <h2 className="big">{formatHour(peak)}.</h2>
      <p className="lede">You're {who.title}. {who.line}</p>
      <ColumnChart values={hours} labels={labels} highlight={peak} />
      <p className="small">Based on {plural(s.hourSample, "commit")} to your public repositories, in your current time zone.</p>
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
      <h2 className="big"><Scramble text={top.name} /></h2>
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

function Summary({ s, demo }: { s: Stats; demo?: boolean }) {
  // The card is drawn on the server, which doesn't know the viewer's time zone; pass it along for the peak hour.
  // (Summary is the last slide, so it only ever renders in the browser.)
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const cardUrl = `/api/card?year=${s.year}${demo ? "&demo=1" : ""}&tz=${encodeURIComponent(tz)}`;
  const [peak] = useState(() => (s.hourSample >= 20 ? peakHour(localHours(s.commitTimes)) : null));
  const vs = compareLabel(s);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function share() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(cardUrl);
      if (!res.ok) {
        setError(res.status === 401 ? "Your session ran out. Sign in again to make your card." : "Could not make your card. Try again in a minute.");
        return;
      }
      const blob = await res.blob();
      const file = new File([blob], `year-in-review-${s.year}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `My ${s.year} on GitHub` });
      } else {
        const href = URL.createObjectURL(blob);
        Object.assign(document.createElement("a"), { href, download: file.name }).click();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
      }
    } catch {
      /* user closed the share sheet */
    } finally {
      setBusy(false);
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
        <button className="btn primary" onClick={share} disabled={busy}>
          <ShareIcon /> {busy ? "Making your card…" : "Share your card"}
        </button>
        <a className="btn" href={cardUrl} download={`year-in-review-${s.year}.png`}><DownloadIcon /> Download image</a>
        {s.year > s.joinedYear && (
          <a className="btn" href={`${demo ? "/demo" : "/wrapped"}?year=${s.year - 1}`}><HistoryIcon /> See {s.year - 1}</a>
        )}
        {!demo && <a className="btn invisible" href="/api/auth/signout"><SignOutIcon /> Sign out</a>}
      </div>
      {error && <p className="flash" role="alert">{error}</p>}
      <p className="small"><a className="link" href="/privacy">Privacy policy</a></p>
    </>
  );
}

function buildSlides(s: Stats, guess: Guess, demo?: boolean): Slide[] {
  const slides: Slide[] = [
    {
      accent: "var(--green-4)",
      energy: 0,
      body: (
        <>
          <p className="handle mono">@{s.login}</p>
          <h1 className="big words">
            {`Your ${s.year} on GitHub`.split(" ").map((w, k) => (
              <Fragment key={k}><span style={{ ["--k" as string]: k }}>{w}</span>{" "}</Fragment>
            ))}
          </h1>
          <p className="lede">Every year leaves a trail of green squares. This is the story of yours.</p>
          <p className="small">Tap the right side to keep going, the left side to go back. Arrow keys work too.</p>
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
    // How the year unfolded: first contribution, biggest month, quietest month.
    const covered = Math.max(1, s.monthsCovered);
    const passed = s.monthTotals.slice(0, covered);
    const quietIdx = passed.indexOf(Math.min(...passed));
    const quiet = covered > 1 && quietIdx !== s.bestMonth.month
      ? passed[quietIdx] === 0
        ? ` You took ${MONTHS[quietIdx]} off.`
        : ` ${MONTHS[quietIdx]} was the quietest, with ${plural(passed[quietIdx], "contribution")}.`
      : "";
    // Compare the first and second half of the months so far, so the line matches the data.
    const half = Math.floor(covered / 2);
    const early = passed.slice(0, half).reduce((a, b) => a + b, 0);
    const late = passed.slice(covered - half).reduce((a, b) => a + b, 0);
    const arc = covered < 2 ? "" : late > early * 1.15 ? " From there, it built up." : early > late * 1.15 ? " You came out of the gate fast." : " From there, you kept a steady pace.";
    slides.push({
      accent: "var(--green-4)",
      energy: 1,
      body: (
        <>
          <p className="lead-in">It started on</p>
          <h2 className="big">{prettyDate(s.firstDay)}.</h2>
          <p className="lede">That was your first contribution of the year.{arc}</p>
          <ColumnChart values={s.monthTotals} labels={MONTHS.map((m) => m.slice(0, 3))} highlight={s.bestMonth.month} covered={covered} />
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
          <p className="big num"><CountUp value={s.longestStreak.length} ms={900} delay={200} /></p>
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
          <h2 className="big">{WEEKDAYS[topDay]}s.</h2>
          <ColumnChart values={s.weekdayTotals} labels={WEEKDAYS.map((d) => d.slice(0, 3))} highlight={topDay} />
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
              <p className="big num"><CountUp value={s.languageCount} ms={900} delay={200} /></p>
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
          <h2 className="big">{s.persona.title}.</h2>
          <p className="lede">{s.persona.line}</p>
        </>
      ),
    },
    { accent: "var(--green-4)", energy: 3, sfx: (e) => e.confetti(), body: <Summary s={s} demo={demo} /> },
  );
  return slides;
}

export default function Story({ stats, demo }: { stats: Stats; demo?: boolean }) {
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

  const slides = buildSlides(stats, { pick, choose }, demo);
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
      if (e.key === " ") {
        // A focused button or link already acts on space by itself; moving here too would skip a slide.
        if (e.target instanceof Element && e.target.closest("button, a")) return;
        e.preventDefault();
        go(1);
      }
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "m" || e.key === "M") toggleSound();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, toggleSound]);

  const slide = slides[i];
  return (
    <main className="story" style={{ ["--slide-accent" as string]: slide.accent }}>
      <div className="story-bar">
        <div className="progress" aria-label={`Slide ${i + 1} of ${slides.length}`}>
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
      </div>
      <section key={i} className="slide" data-dir={dir > 0 ? "next" : "prev"} aria-live="polite">{slide.body}</section>
      {/* Mouse clicks don't focus the tap zones, so space keeps meaning "next" afterwards. */}
      {i > 0 && <button className="hit prev" aria-label="Previous slide" onMouseDown={(e) => e.preventDefault()} onClick={() => go(-1)} />}
      {i < last && <button className="hit next" aria-label="Next slide" onMouseDown={(e) => e.preventDefault()} onClick={() => go(1)} />}
    </main>
  );
}
