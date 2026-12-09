import type { RawYear } from "./github";

export type Day = { date: string; count: number; weekday: number; week: number; level: 0 | 1 | 2 | 3 | 4 };

export type Stats = {
  year: number;
  login: string;
  name: string;
  avatarUrl: string;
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
  languages: { name: string; color: string; share: number }[];
  topRepos: { name: string; url: string; commits: number; stars: number; language: string | null; isPrivate: boolean }[];
  persona: { title: string; line: string };
};

const FALLBACK_COLOR = "#8b8fa8";

export function computeStats(raw: RawYear, year: number): Stats {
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
  let currentStreak = 0;
  const today = new Date().toISOString().slice(0, 10);
  const past = days.filter((d) => d.date <= today);
  let i = past.length - 1;
  if (past[i]?.count === 0) i--; // today not counted yet is fine
  for (; i >= 0 && past[i].count > 0; i--) currentStreak++;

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
    languages,
    topRepos,
  };
  return { ...base, persona: pickPersona(base) };
}

function pickPersona(s: Omit<Stats, "persona">): Stats["persona"] {
  const total = s.total || 1;
  const weekend = (s.weekdayTotals[0] + s.weekdayTotals[6]) / total;
  if (s.total === 0) return { title: "The Lurker", line: "Quiet year. Every repo starts with a first commit." };
  if (s.reviews > s.commits * 0.5 && s.reviews > 20)
    return { title: "The Reviewer", line: "You made everyone else's code better. The team noticed." };
  if (s.longestStreak.length >= 30)
    return { title: "Streak Machine", line: `${s.longestStreak.length} days without a gap. That is discipline.` };
  if (weekend > 0.35) return { title: "Weekend Warrior", line: "Weekdays are for work. Weekends are for your own projects." };
  if (s.bestMonth.count / total > 0.3) return { title: "The Sprinter", line: "One huge month of shipping. You go all in." };
  if (s.languages.length >= 5 && s.languages[0].share < 0.5)
    return { title: "The Polyglot", line: "Five languages and no favorite. You use whatever the job needs." };
  return { title: "Steady Builder", line: "Consistent, week after week. That is how real projects ship." };
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function prettyDate(iso: string) {
  if (!iso) return "";
  const [, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1].slice(0, 3)} ${d}`;
}
