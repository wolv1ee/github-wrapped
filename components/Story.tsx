"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { type Stats, MONTHS, WEEKDAYS, prettyDate } from "@/lib/stats";

type Slide = { bg: string; fg: string; body: ReactNode };

const fmt = (n: number) => n.toLocaleString("en-US");

function useCountUp(target: number, ms = 1600) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setV(target);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Calendar({ days }: { days: Stats["days"] }) {
  const firstWeek = days[0]?.week ?? 0;
  return (
    <div className="cal" role="img" aria-label="Contribution calendar for the year">
      {days.map((d) => (
        <i
          key={d.date}
          className={`l${d.level}`}
          style={{ gridColumn: d.week - firstWeek + 1, gridRow: d.weekday + 1, ["--w" as string]: d.week - firstWeek }}
        />
      ))}
    </div>
  );
}

function TotalSlide({ s }: { s: Stats }) {
  const n = useCountUp(s.total);
  return (
    <>
      <p className="big num">{fmt(n)}</p>
      <p className="lede">contributions in {s.year}</p>
      <Calendar days={s.days} />
      <p className="small">
        You showed up on {s.activeDays} days
        {s.privateCount > 0 ? `, and ${fmt(s.privateCount)} contributions were in private repos.` : "."}
      </p>
    </>
  );
}

function Bars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <ul className="bars">
      {rows.map(([label, v]) => (
        <li key={label}>
          <span className="bar-label">{label}</span>
          <span className="bar" style={{ width: `${Math.max(2, (v / max) * 100)}%` }} />
          <span className="bar-val">{fmt(v)}</span>
        </li>
      ))}
    </ul>
  );
}

function Summary({ s, demo }: { s: Stats; demo?: boolean }) {
  const cardUrl = `/api/card?year=${s.year}${demo ? "&demo=1" : ""}`;
  const [busy, setBusy] = useState(false);

  async function share() {
    setBusy(true);
    try {
      const blob = await (await fetch(cardUrl)).blob();
      const file = new File([blob], `github-wrapped-${s.year}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `My ${s.year} on GitHub` });
      } else {
        const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: file.name });
        a.click();
      }
    } catch {
      /* user closed the share sheet */
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="who">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={s.avatarUrl} alt="" width={56} height={56} onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
        <div>
          <p className="who-name">{s.name}</p>
          <p className="small">@{s.login} in {s.year}</p>
        </div>
      </div>
      <dl className="recap">
        <div><dt>Contributions</dt><dd>{fmt(s.total)}</dd></div>
        <div><dt>Longest streak</dt><dd>{s.longestStreak.length}d</dd></div>
        <div><dt>Top language</dt><dd>{s.languages[0]?.name ?? "None"}</dd></div>
        <div><dt>Personality</dt><dd>{s.persona.title}</dd></div>
      </dl>
      <div className="actions">
        <button className="btn solid" onClick={share} disabled={busy}>
          {busy ? "Making your card…" : "Share your card"}
        </button>
        <a className="btn" href={cardUrl} download={`github-wrapped-${s.year}.png`}>Download image</a>
        {s.year > 2008 && (
          <a className="btn" href={`${demo ? "/demo" : "/wrapped"}?year=${s.year - 1}`}>See {s.year - 1}</a>
        )}
        {!demo && <a className="btn ghost" href="/api/auth/signout">Sign out</a>}
      </div>
    </>
  );
}

function buildSlides(s: Stats, demo?: boolean): Slide[] {
  const topDay = s.weekdayTotals.indexOf(Math.max(...s.weekdayTotals));
  const weekMax = Math.max(...s.weekdayTotals, 1);
  const slides: Slide[] = [
    {
      bg: "var(--cobalt)", fg: "var(--snow)",
      body: (
        <>
          <p className="small">@{s.login}</p>
          <h1 className="big">Your {s.year} on GitHub</h1>
          <p className="lede">Tap the right side to go forward, the left side to go back.</p>
        </>
      ),
    },
    { bg: "var(--ink)", fg: "var(--snow)", body: <TotalSlide s={s} /> },
    {
      bg: "var(--lemon)", fg: "var(--ink)",
      body: (
        <>
          <h2 className="mid">Here is what that was made of</h2>
          <Bars rows={[["Commits", s.commits], ["Pull requests", s.prs], ["Code reviews", s.reviews], ["Issues", s.issues]]} />
          <p className="small">Across {s.repoCount} repositories.</p>
        </>
      ),
    },
    {
      bg: "var(--coral)", fg: "var(--ink)",
      body: (
        <>
          <p className="big num">{s.longestStreak.length}</p>
          <p className="lede">days in a row. Your longest streak.</p>
          {s.longestStreak.length > 0 && (
            <p className="small">
              It ran from {prettyDate(s.longestStreak.start)} to {prettyDate(s.longestStreak.end)}.
              {s.currentStreak > 1 ? ` You are on a ${s.currentStreak} day streak right now.` : ""}
            </p>
          )}
        </>
      ),
    },
    {
      bg: "var(--lilac)", fg: "var(--ink)",
      body: (
        <>
          <h2 className="big">{WEEKDAYS[topDay]}s</h2>
          <p className="lede">were when you got the most done.</p>
          <div className="week" aria-hidden>
            {s.weekdayTotals.map((v, k) => (
              <div key={k} className={k === topDay ? "on" : ""}>
                <span style={{ height: `${(v / weekMax) * 100}%` }} />
                <b>{WEEKDAYS[k][0]}</b>
              </div>
            ))}
          </div>
          <p className="small">
            Your biggest single day was {prettyDate(s.busiestDay.date)} with {s.busiestDay.count} contributions.
            {" "}Best month: {MONTHS[s.bestMonth.month]}.
          </p>
        </>
      ),
    },
  ];

  if (s.languages.length) {
    slides.push({
      bg: "var(--ink)", fg: "var(--snow)",
      body: (
        <>
          <h2 className="big">{s.languages[0].name}</h2>
          <p className="lede">was your top language this year.</p>
          <div className="stack" aria-hidden>
            {s.languages.map((l) => <span key={l.name} style={{ flexGrow: l.share, background: l.color }} />)}
          </div>
          <ol className="langs">
            {s.languages.map((l) => (
              <li key={l.name}>
                <i style={{ background: l.color }} /> {l.name} <span>{Math.round(l.share * 100)}%</span>
              </li>
            ))}
          </ol>
        </>
      ),
    });
  }

  if (s.topRepos.length) {
    slides.push({
      bg: "var(--mint)", fg: "var(--ink)",
      body: (
        <>
          <h2 className="mid">Where you spent your time</h2>
          <ol className="repos">
            {s.topRepos.map((r) => (
              <li key={r.name + r.commits}>
                <span className="repo-name">{r.name}</span>
                <span className="small">
                  {fmt(r.commits)} commits{r.language ? ` in ${r.language}` : ""}
                  {r.stars ? `, ${fmt(r.stars)} stars` : ""}
                </span>
              </li>
            ))}
          </ol>
        </>
      ),
    });
  }

  slides.push(
    {
      bg: "var(--cobalt)", fg: "var(--lemon)",
      body: (
        <>
          <p className="lede">Your coding personality</p>
          <h2 className="big">{s.persona.title}</h2>
          <p className="lede">{s.persona.line}</p>
        </>
      ),
    },
    { bg: "var(--snow)", fg: "var(--ink)", body: <Summary s={s} demo={demo} /> },
  );
  return slides;
}

export default function Story({ stats, demo }: { stats: Stats; demo?: boolean }) {
  const slides = buildSlides(stats, demo);
  const [i, setI] = useState(0);
  const last = slides.length - 1;
  const go = useCallback((d: number) => setI((v) => Math.min(last, Math.max(0, v + d))), [last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const slide = slides[i];
  return (
    <main className="story" style={{ background: slide.bg, color: slide.fg }}>
      <div className="progress" aria-label={`Slide ${i + 1} of ${slides.length}`}>
        {slides.map((_, k) => <span key={k} className={k <= i ? "done" : ""} />)}
      </div>
      {demo && <p className="demo-tag">Demo data</p>}
      <section key={i} className="slide" aria-live="polite">{slide.body}</section>
      {i > 0 && <button className="hit prev" aria-label="Previous slide" onClick={() => go(-1)} />}
      {i < last && <button className="hit next" aria-label="Next slide" onClick={() => go(1)} />}
    </main>
  );
}
