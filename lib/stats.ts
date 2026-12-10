import type { Extras, PrSummary, RawYear } from "./github";

export type Day = { date: string; count: number; weekday: number; week: number; level: 0 | 1 | 2 | 3 | 4 };

export type Stats = {
  year: number;
  login: string;
  name: string;
  avatarUrl: string;
  joinedYear: number;
  total: number;
  commits: number;
  prs: number;
  issues: number;
  reviews: number;
  privateCount: number;
  repoCount: number;
  activeDays: number;
  days: Day[];
  longestStreak: { length: number; start: string; end: string };
  currentStreak: number;
  busiestDay: { date: string; count: number };
  weekdayTotals: number[]; // Sun..Sat
  bestMonth: { month: number; count: number };
  monthTotals: number[]; // Jan..Dec
  monthsCovered: number; // how many months of the year the data reaches (fewer than 12 for the current year)
  firstDay: string; // first date with a contribution, "" if none
  languages: { name: string; color: string; share: number }[]; // top 5
  languageCount: number; // every language seen in the repos you committed to
  topRepos: { name: string; url: string; commits: number; stars: number; language: string | null; isPrivate: boolean }[];
  persona: { title: string; line: string };
  prevYear: number;
  prevTotal: number | null; // same stretch of last year; null when there is nothing fair to compare
  commitTimes: string[]; // authored times of public-repo commits; bucketed by hour in the viewer's time zone (client side)
  hourSample: number;
  prHighlights: PrSummary | null; // merged count and biggest PR
  starsGained: number | null; // new stars on your public repos this year
  starsAtLeast: boolean; // starsGained is a lower bound (see countStarsGained)
};

const FALLBACK_COLOR = "#8b8fa8";

export function computeStats(raw: RawYear, year: number, extras: Partial<Extras> = {}): Stats {
  const c = raw.contributionsCollection;

  // Flatten the calendar and keep only days inside the year.
  const days: Day[] = [];
  c.contributionCalendar.weeks.forEach((w, week) =>
    w.contributionDays.forEach((d) => {
      if (d.date.startsWith(String(year)))
        days.push({ date: d.date, count: d.contributionCount, weekday: d.weekday, week, level: 0 });
    }),
  );

  // Intensity levels from quartiles of non-zero days (same idea GitHub uses).
  const nonZero = days.map((d) => d.count).filter(Boolean).sort((a, b) => a - b);
  const q = (p: number) => nonZero[Math.floor((nonZero.length - 1) * p)] ?? 0;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  for (const d of days) d.level = d.count === 0 ? 0 : d.count <= q1 ? 1 : d.count <= q2 ? 2 : d.count <= q3 ? 3 : 4;

  // Streaks.
  let longest = { length: 0, start: "", end: "" };
  let run = 0;
  let runStart = "";
  for (const d of days) {
    if (d.count > 0) {
      if (run === 0) runStart = d.date;
      run++;
      if (run > longest.length) longest = { length: run, start: runStart, end: d.date };
    } else run = 0;
  }
  // A "current" streak only makes sense for the year we are in.
  let currentStreak = 0;
  if (year === new Date().getUTCFullYear()) {
    const today = new Date().toISOString().slice(0, 10);
    const past = days.filter((d) => d.date <= today);
    let i = past.length - 1;
    if (past[i]?.count === 0) i--; // today not counted yet is fine
    for (; i >= 0 && past[i].count > 0; i--) currentStreak++;
  }

  const busiest = days.reduce((a, b) => (b.count > a.count ? b : a), days[0] ?? { date: "", count: 0 });

  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  const monthTotals = Array(12).fill(0) as number[];
  for (const d of days) {
    weekdayTotals[d.weekday] += d.count;
    monthTotals[Number(d.date.slice(5, 7)) - 1] += d.count;
  }
  const bestMonthIdx = monthTotals.indexOf(Math.max(...monthTotals));

  // Languages: weight each repo's language mix by how many commits you made there.
  const langWeight = new Map<string, { w: number; color: string }>();
  for (const r of c.commitContributionsByRepository) {
    const commits = r.contributions.totalCount;
    const { edges, totalSize } = r.repository.languages;
    const sized = edges.reduce((s, e) => s + e.size, 0) || totalSize;
    for (const e of edges) {
      if (!sized) continue;
      const cur = langWeight.get(e.node.name) ?? { w: 0, color: e.node.color ?? FALLBACK_COLOR };
      cur.w += commits * (e.size / sized);
      langWeight.set(e.node.name, cur);
    }
  }
  const langTotal = [...langWeight.values()].reduce((s, l) => s + l.w, 0) || 1;
  const languages = [...langWeight.entries()]
    .map(([name, l]) => ({ name, color: l.color, share: l.w / langTotal }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 5);

  const topRepos = [...c.commitContributionsByRepository]
    .sort((a, b) => b.contributions.totalCount - a.contributions.totalCount)
    .slice(0, 3)
    .map((r) => ({
      name: r.repository.isPrivate ? "A private repo" : r.repository.nameWithOwner,
      url: r.repository.isPrivate ? "" : r.repository.url,
      commits: r.contributions.totalCount,
      stars: r.repository.stargazerCount,
      language: r.repository.primaryLanguage?.name ?? null,
      isPrivate: r.repository.isPrivate,
    }));

  const base = {
    year,
    login: raw.login,
    name: raw.name || raw.login,
    avatarUrl: raw.avatarUrl,
    joinedYear: Number(raw.createdAt.slice(0, 4)) || 2008,
    total: c.contributionCalendar.totalContributions,
    commits: c.totalCommitContributions,
    prs: c.totalPullRequestContributions,
    issues: c.totalIssueContributions,
    reviews: c.totalPullRequestReviewContributions,
    privateCount: c.restrictedContributionsCount,
    repoCount: c.totalRepositoriesWithContributedCommits,
    activeDays: nonZero.length,
    days,
    longestStreak: longest,
    currentStreak,
    busiestDay: { date: busiest.date, count: busiest.count },
    weekdayTotals,
    bestMonth: { month: bestMonthIdx, count: monthTotals[bestMonthIdx] },
    monthTotals,
    monthsCovered: days.length ? Number(days[days.length - 1].date.slice(5, 7)) : 0,
    firstDay: days.find((d) => d.count > 0)?.date ?? "",
    languages,
    languageCount: langWeight.size,
    topRepos,
    prevYear: year - 1,
    prevTotal: extras.prevTotal ?? null,
    commitTimes: extras.commitTimes ?? [],
    hourSample: extras.commitTimes?.length ?? 0,
    prHighlights: extras.prs ?? null,
    starsGained: extras.starsGained ?? null,
    starsAtLeast: extras.starsAtLeast ?? false,
  };
  return { ...base, persona: pickPersona(base) };
}

function pickPersona(s: Omit<Stats, "persona">): Stats["persona"] {
  const total = s.total || 1;
  const weekend = (s.weekdayTotals[0] + s.weekdayTotals[6]) / total;
  if (s.total === 0) return { title: "The Lurker", line: "Quiet year. Every repo starts with a first commit." };
  if (s.reviews > s.commits * 0.5 && s.reviews > 20)
    return { title: "The Reviewer", line: "You made everyone else’s code better. The team noticed." };
  if (s.longestStreak.length >= 30)
    return { title: "Streak Machine", line: `${s.longestStreak.length} days without a gap. That is discipline.` };
  if (weekend > 0.35) return { title: "Weekend Warrior", line: "Weekdays are for work. Weekends are for your own projects." };
  // One month only stands out once there are a few to compare it with.
  if (s.monthsCovered >= 3 && s.bestMonth.count / total > 0.3) return { title: "The Sprinter", line: "One huge month of shipping. You go all in." };
  if (s.languages.length >= 5 && s.languages[0].share < 0.5)
    return { title: "The Polyglot", line: `${s.languageCount} languages and no favorite. You use whatever the job needs.` };
  return { title: "Steady Builder", line: "Consistent, week after week. That is how real projects ship." };
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function prettyDate(iso: string) {
  if (!iso) return "";
  const [, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1].slice(0, 3)} ${d}`;
}

// GitHub returns commit times in UTC ("...Z"), so the hour has to be worked out in the viewer's
// own time zone: in the browser, leave `timeZone` out; on the server (share card), pass the
// viewer's zone, checked with `safeTimeZone` first.
export function localHours(times: string[], timeZone?: string) {
  const fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone });
  const hours = Array(24).fill(0) as number[];
  for (const t of times) {
    const d = new Date(t);
    if (!Number.isNaN(d.getTime())) hours[Number(fmt.format(d)) % 24]++;
  }
  return hours;
}

/** A real IANA time zone name, or undefined (never trust a query string with Intl). */
export function safeTimeZone(tz: string | null | undefined) {
  if (!tz || tz.length > 64) return undefined;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
}

/** Short "vs last year" label for the card and recap, matching the comparison slide. */
export function compareLabel(s: Pick<Stats, "total" | "prevTotal" | "prevYear">) {
  if (s.prevTotal === null || (s.total === 0 && s.prevTotal === 0)) return null;
  const prev = s.prevTotal;
  if (prev === 0) return { text: `Up from 0 in ${s.prevYear}`, up: true };
  const change = (s.total - prev) / prev;
  if (prev < 25 && change >= 1) return { text: `Up from ${prev} in ${s.prevYear}`, up: true };
  const pct = Math.round(Math.abs(change) * 100);
  if (change >= 0.05) return { text: `+${pct}% vs ${s.prevYear}`, up: true };
  if (change <= -0.05) return { text: `\u2013${pct}% vs ${s.prevYear}`, up: false }; // en dash: in Mona Sans's latin subset
  return { text: `Steady vs ${s.prevYear}`, up: true };
}

/** The stars line on the repos slide: "at least" when the count is a lower bound, and the right year. */
export function starsLine(s: Pick<Stats, "starsGained" | "starsAtLeast" | "year">, thisYear = new Date().getUTCFullYear()) {
  if (!s.starsGained) return null;
  const n = s.starsGained;
  const count = `${s.starsAtLeast ? "at least " : ""}${n.toLocaleString("en-US")} new ${n === 1 ? "star" : "stars"}`;
  return `Your public repositories picked up ${count} ${s.year === thisYear ? "this year" : `in ${s.year}`}.`;
}

/**
 * The card's pull request stat. "57 of 64" only when every PR was looked at; GitHub returns at most
 * 100, so past that the merged share is of the PRs we saw and the card shows a percentage instead.
 */
export function prMergedFact(pr: Stats["prHighlights"], prs: number): [string, string] {
  const fmt = (n: number) => n.toLocaleString("en-US");
  if (!pr || pr.opened <= 0) return ["Pull requests", fmt(prs)];
  // None of them could be looked at, so there's no merged share to show: just the count.
  if (pr.counted <= 0) return ["Pull requests", fmt(pr.opened)];
  if (pr.counted >= pr.opened) return ["PRs merged", `${fmt(pr.merged)} of ${fmt(pr.opened)}`];
  return ["PRs merged", `${Math.round((pr.merged / Math.max(pr.counted, 1)) * 100)}%`];
}

export const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** The busiest 3-hour window, centred on its middle hour (wraps around midnight). */
export function peakHour(hours: number[]) {
  let best = 0;
  let bestSum = -1;
  for (let h = 0; h < 24; h++) {
    const sum = hours[(h + 23) % 24] + hours[h] + hours[(h + 1) % 24];
    if (sum > bestSum) [best, bestSum] = [h, sum];
  }
  return best;
}

export function clockPersona(hour: number) {
  if (hour >= 21 || hour <= 3) return { title: "a night owl", line: "When everyone else logged off, you logged on." };
  if (hour <= 7) return { title: "an early bird", line: "You shipped before most people had their coffee." };
  if (hour <= 11) return { title: "a morning person", line: "You did your best work before lunch." };
  if (hour <= 16) return { title: "an afternoon builder", line: "Afternoons were your power hours." };
  return { title: "an evening coder", line: "Evenings were when it all came together." };
}

export function formatHour(h: number) {
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * How the year went, month by month, for the "It started on…" slide. Kept here (not in the
 * component) so the lines that describe someone's data are tested against that data.
 *  - covered: months the data reaches (fewer than 12 for the current year)
 *  - quiet:   the quietest month so far, unless it is also the biggest (or there's only one month)
 *  - arc:     "up" if the second half was 15%+ busier than the first, "down" if 15%+ quieter
 */
export function yearShape(s: Pick<Stats, "monthTotals" | "monthsCovered" | "bestMonth">) {
  const covered = Math.max(1, s.monthsCovered);
  const passed = s.monthTotals.slice(0, covered);
  const quietIdx = passed.indexOf(Math.min(...passed));
  const quiet = covered > 1 && quietIdx !== s.bestMonth.month ? { month: quietIdx, count: passed[quietIdx] } : null;
  const half = Math.floor(covered / 2);
  const early = passed.slice(0, half).reduce((a, b) => a + b, 0);
  const late = passed.slice(covered - half).reduce((a, b) => a + b, 0);
  const arc: "up" | "down" | "steady" | null =
    covered < 2 ? null : late > early * 1.15 ? "up" : early > late * 1.15 ? "down" : "steady";
  return { covered, quiet, arc };
}
