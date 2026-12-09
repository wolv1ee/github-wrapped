import type { RawYear } from "./github";

// Fake but realistic data so you can see the slides without logging in.
export function demoRaw(year: number): RawYear {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const weeks: RawYear["contributionsCollection"]["contributionCalendar"]["weeks"] = [];
  const start = new Date(Date.UTC(year, 0, 1));
  start.setUTCDate(start.getUTCDate() - start.getUTCDay()); // back up to Sunday
  const last = new Date(Math.min(Date.UTC(year, 11, 31), Date.now()));
  let total = 0;
  for (const d = new Date(start); d <= last; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() === 0) weeks.push({ contributionDays: [] });
    const month = d.getUTCMonth();
    const busy = month >= 8 && month <= 10 ? 2.2 : 1; // fall semester crunch
    const weekend = d.getUTCDay() % 6 === 0 ? 1.4 : 1;
    const count = rand() < 0.28 ? 0 : Math.floor(rand() * rand() * 14 * busy * weekend);
    if (d.getUTCFullYear() === year) total += count;
    weeks[weeks.length - 1].contributionDays.push({
      date: d.toISOString().slice(0, 10),
      contributionCount: count,
      weekday: d.getUTCDay(),
    });
  }

  const repo = (name: string, commits: number, stars: number, langs: [string, string, number][]) => ({
    contributions: { totalCount: commits },
    repository: {
      nameWithOwner: name,
      url: `https://github.com/${name}`,
      isPrivate: false,
      stargazerCount: stars,
      primaryLanguage: { name: langs[0][0], color: langs[0][1] },
      languages: {
        totalSize: langs.reduce((s, l) => s + l[2], 0),
        edges: langs.map(([n, c, size]) => ({ size, node: { name: n, color: c } })),
      },
    },
  });

  return {
    login: "octo-dev",
    name: "Octo Dev",
    avatarUrl: "https://avatars.githubusercontent.com/u/583231?v=4",
    createdAt: "2021-03-01T00:00:00Z",
    contributionsCollection: {
      totalCommitContributions: Math.round(total * 0.72),
      totalPullRequestContributions: Math.round(total * 0.09),
      totalIssueContributions: Math.round(total * 0.05),
      totalPullRequestReviewContributions: Math.round(total * 0.08),
      totalRepositoriesWithContributedCommits: 14,
      restrictedContributionsCount: Math.round(total * 0.2),
      contributionCalendar: { totalContributions: total, weeks },
      commitContributionsByRepository: [
        repo("octo-dev/threat-scanner", 412, 38, [["TypeScript", "#3178c6", 900], ["Python", "#3572A5", 400], ["CSS", "#663399", 60]]),
        repo("octo-dev/grant-tracker", 268, 5, [["Python", "#3572A5", 700], ["HTML", "#e34c26", 90]]),
        repo("octo-dev/dotfiles", 121, 2, [["Shell", "#89e051", 100], ["Lua", "#000080", 40]]),
        repo("ai-club/inference-server", 96, 17, [["Python", "#3572A5", 300], ["Dockerfile", "#384d54", 20]]),
        repo("octo-dev/portfolio", 74, 3, [["TypeScript", "#3178c6", 200], ["MDX", "#fcb32c", 80]]),
      ],
    },
  };
}
