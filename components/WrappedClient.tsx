"use client";

import { useEffect, useState } from "react";
import Story from "./Story";
import Graph from "./Graph";
import { Mark } from "./Mark";
import type { Day, Stats } from "@/lib/stats";
import { clearCachedStats, readCachedStats, writeCachedStats } from "@/lib/cache";
import { SITE_NAME } from "@/lib/site";

type State = { stats: Stats } | { error: "signed-out" | "expired" | "github" } | { loading: true };

// A blank year of squares (real dates, so the month labels line up) that ripple while GitHub answers.
function blankYear(year: number): Day[] {
  const days: Day[] = [];
  const first = new Date(Date.UTC(year, 0, 1));
  for (const d = new Date(first); d.getUTCFullYear() === year; d.setUTCDate(d.getUTCDate() + 1)) {
    const offset = Math.round((d.getTime() - first.getTime()) / 86400000) + first.getUTCDay();
    days.push({ date: d.toISOString().slice(0, 10), count: 0, weekday: d.getUTCDay(), week: Math.floor(offset / 7), level: 0 });
  }
  return days;
}

export default function WrappedClient({ year }: { year: number }) {
  const [state, setState] = useState<State>({ loading: true });

  useEffect(() => {
    const cached = readCachedStats(year);
    if (cached) {
      setState({ stats: cached });
      return;
    }
    let cancelled = false;
    setState({ loading: true });
    fetch(`/api/stats?year=${year}`)
      .then(async (res) => {
        const body = await res.json();
        if (cancelled) return;
        if (!res.ok) return setState({ error: body.error ?? "github" });
        writeCachedStats(body as Stats);
        setState({ stats: body as Stats });
      })
      .catch(() => !cancelled && setState({ error: "github" }));
    return () => {
      cancelled = true;
    };
  }, [year]);

  if ("stats" in state) return <Story stats={state.stats} />;

  if ("error" in state) {
    const signIn = state.error !== "github";
    return (
      <main className="landing">
        <header className="wordmark"><Mark />{SITE_NAME}</header>
        <div className="landing-main">
          <h1>{state.error === "github" ? "GitHub did not answer." : "Your session ran out."}</h1>
          <p className="intro">
            {state.error === "github"
              ? "Wait a minute and try again. If it keeps failing, GitHub may be rate limiting requests."
              : "Sign in again to load your year."}
          </p>
          <div className="row">
            <a
              className="btn primary large"
              href={signIn ? "/api/auth/signout" : `/wrapped?year=${year}`}
              onClick={signIn ? clearCachedStats : undefined}
            >
              {signIn ? "Sign in again" : "Try again"}
            </a>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="landing" aria-busy="true">
      <header className="wordmark"><Mark />{SITE_NAME}</header>
      <div className="landing-main">
        <h1 role="status">Loading your {year}…</h1>
        <div className="loading-graph">
          <Graph days={blankYear(year)} caption="Asking GitHub for your year" />
        </div>
      </div>
    </main>
  );
}
