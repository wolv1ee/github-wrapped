import { previousRange, type Extras, type RawYear } from "./github";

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
    const busy = (month >= 8 && month <= 10 ? 2.2 : 1) * (1 + Math.max(0, year - 2021) * 0.12); // fall crunch, and a bit more each year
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
    id: "demo",
    login: "octo-dev",
    name: "Octo Dev",
    // A generated pattern avatar, not the Octocat: the mascot would make the demo look official.
    avatarUrl: "https://github.com/identicons/octo-dev.png",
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

// Demo versions of the story extras: last year's total over the same stretch, and commit times
// that lean late at night (with a -05:00 offset, like a real authored timestamp).
export function demoExtras(year: number): Extras {
  const { from, to } = previousRange(year);
  const prevTotal = year - 1 >= 2021
    ? demoRaw(year - 1).contributionsCollection.contributionCalendar.weeks
        .flatMap((w) => w.contributionDays)
        .filter((d) => d.date >= from.toISOString().slice(0, 10) && d.date <= to.toISOString().slice(0, 10))
        .reduce((sum, d) => sum + d.contributionCount, 0)
    : null;

  let seed = year * 31;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const weights = [6, 4, 2, 1, 0, 0, 0, 1, 2, 3, 3, 3, 4, 4, 4, 3, 3, 4, 5, 6, 7, 9, 11, 9]; // peaks around 10 PM to midnight
  const total = weights.reduce((a, b) => a + b, 0);
  const days = demoRaw(year).contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.contributionCount > 0 && d.date.startsWith(String(year)));
  const commitTimes = Array.from({ length: Math.min(420, days.length * 3) }, () => {
    let r = rand() * total;
    let h = 0;
    while (r > weights[h]) r -= weights[h++];
    const day = days[Math.floor(rand() * days.length)].date;
    const mm = String(Math.floor(rand() * 60)).padStart(2, "0");
    return `${day}T${String(h).padStart(2, "0")}:${mm}:00-05:00`;
  });
  const prs = {
    opened: 64,
    counted: 64,
    merged: 57,
    biggest: { title: "Rewrite the scanner pipeline as streaming workers", url: "https://github.com/octo-dev/threat-scanner", repo: "octo-dev/threat-scanner", additions: 2841, deletions: 1176 },
  };
  return { prevTotal, commitTimes, prs, starsGained: 46, starsAtLeast: false };
}
