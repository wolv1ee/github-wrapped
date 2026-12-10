import type { RawYear } from "../lib/github.ts";

/** A fake GitHub response for `year`, with `count(dayIndex)` contributions per day. */
export function fakeYear(year: number, count: (i: number, date: string) => number, createdAt = "2021-05-01T00:00:00Z"): RawYear {
  const weeks: RawYear["contributionsCollection"]["contributionCalendar"]["weeks"] = [];
  const start = new Date(Date.UTC(year, 0, 1));
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  let i = 0;
  let total = 0;
  for (const d = new Date(start); d <= new Date(Date.UTC(year, 11, 31)); d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() === 0) weeks.push({ contributionDays: [] });
    const date = d.toISOString().slice(0, 10);
    const c = d.getUTCFullYear() === year ? count(i++, date) : 0;
    total += c;
    weeks[weeks.length - 1].contributionDays.push({ date, contributionCount: c, weekday: d.getUTCDay() });
  }
  return {
    id: "test", login: "tester", name: null, avatarUrl: "", createdAt,
    contributionsCollection: {
      totalCommitContributions: total, totalPullRequestContributions: 0, totalIssueContributions: 0,
      totalPullRequestReviewContributions: 0, totalRepositoriesWithContributedCommits: 1, restrictedContributionsCount: 0,
      contributionCalendar: { totalContributions: total, weeks },
      commitContributionsByRepository: [],
    },
  };
}
