import { getToken } from "next-auth/jwt";

export type RawYear = {
  id: string;
  login: string;
  name: string | null;
  avatarUrl: string;
  createdAt: string;
  contributionsCollection: {
    totalCommitContributions: number;
    totalPullRequestContributions: number;
    totalIssueContributions: number;
    totalPullRequestReviewContributions: number;
    totalRepositoriesWithContributedCommits: number;
    restrictedContributionsCount: number;
    contributionCalendar: {
      totalContributions: number;
      weeks: { contributionDays: { date: string; contributionCount: number; weekday: number }[] }[];
    };
    commitContributionsByRepository: {
      contributions: { totalCount: number };
      repository: {
        nameWithOwner: string;
        url: string;
        isPrivate: boolean;
        stargazerCount: number;
        primaryLanguage: { name: string; color: string | null } | null;
        languages: { totalSize: number; edges: { size: number; node: { name: string; color: string | null } }[] };
      };
    }[];
  };
};

const QUERY = `
query ($from: DateTime!, $to: DateTime!) {
  viewer {
    id login name avatarUrl createdAt
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributedCommits
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
      commitContributionsByRepository(maxRepositories: 25) {
        contributions { totalCount }
        repository {
          nameWithOwner url isPrivate stargazerCount
          primaryLanguage { name color }
          languages(first: 6, orderBy: { field: SIZE, direction: DESC }) {
            totalSize
            edges { size node { name color } }
          }
        }
      }
    }
  }
}`;

export function yearRange(year: number) {
  const from = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
  const to = end > new Date() ? new Date() : end;
  return { from: from.toISOString(), to: to.toISOString() };
}

// `lenient` keeps partial data when GitHub reports errors for some fields (e.g. one repo is gone).
async function gql<T>(token: string, query: string, variables: Record<string, unknown>, lenient = false): Promise<T> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  if (res.status === 401) throw new Error("SESSION_EXPIRED");
  if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
  const json = await res.json();
  if (json.errors?.length && !(lenient && json.data)) throw new Error(json.errors[0].message);
  return json.data as T;
}

export async function fetchYear(token: string, year: number): Promise<RawYear> {
  const data = await gql<{ viewer: RawYear }>(token, QUERY, yearRange(year));
  return data.viewer;
}

// ---------- Extras for the story: last year's total and commit times ----------

export type PrSummary = {
  opened: number; // pull requests you opened that year (public repos, plus private ones GitHub shares)
  counted: number; // PRs we could look at (GitHub returns up to 100); merged is out of this
  merged: number;
  biggest: { title: string; url: string; repo: string; additions: number; deletions: number } | null; // public repos only
};
export type Extras = {
  prevTotal: number | null;
  commitTimes: string[];
  prs: PrSummary | null;
  starsGained: number | null;
  starsAtLeast?: boolean; // true when some of that year's stars were past the 100 we could look at
};

/** Contributions between two instants (used for "compared with last year"). */
async function fetchTotal(token: string, from: Date, to: Date) {
  const data = await gql<{ viewer: { contributionsCollection: { contributionCalendar: { totalContributions: number } } } }>(
    token,
    `query ($from: DateTime!, $to: DateTime!) { viewer { contributionsCollection(from: $from, to: $to) { contributionCalendar { totalContributions } } } }`,
    { from: from.toISOString(), to: to.toISOString() },
  );
  return data.viewer.contributionsCollection.contributionCalendar.totalContributions;
}

/**
 * Authored times of your commits on the default branch of up to 10 public repos (100 each).
 * GitHub returns them in UTC; the story converts them to the viewer's time zone in the browser.
 * read:user can't see private repo history, which is why only public repos are asked for.
 */
async function fetchCommitTimes(token: string, viewerId: string, repos: string[], year: number) {
  if (!repos.length) return [];
  const { from, to } = yearRange(year);
  const vars: Record<string, string> = { id: viewerId, since: from, until: to };
  const fields = repos.map((full, k) => {
    const [owner, name] = full.split("/");
    vars[`o${k}`] = owner;
    vars[`n${k}`] = name;
    return `r${k}: repository(owner: $o${k}, name: $n${k}) { defaultBranchRef { target { ... on Commit {
      history(first: 100, since: $since, until: $until, author: { id: $id }) { nodes { authoredDate } } } } } }`;
  });
  const decl = repos.map((_, k) => `$o${k}: String!, $n${k}: String!`).join(", ");
  type Repo = { defaultBranchRef: { target: { history?: { nodes: { authoredDate: string }[] } } } | null } | null;
  const data = await gql<Record<string, Repo>>(
    token,
    `query ($id: ID!, $since: GitTimestamp!, $until: GitTimestamp!, ${decl}) { ${fields.join("\n")} }`,
    vars,
    true,
  );
  return Object.values(data ?? {}).flatMap((r) => r?.defaultBranchRef?.target.history?.nodes.map((n) => n.authoredDate) ?? []);
}

/** Pull requests you opened that year: how many got merged, and the biggest one (by lines changed). */
async function fetchPrs(token: string, year: number): Promise<PrSummary> {
  type Node = { pullRequest: { title: string; url: string; merged: boolean; additions: number; deletions: number; repository: { nameWithOwner: string; isPrivate: boolean } } };
  const data = await gql<{ viewer: { contributionsCollection: { pullRequestContributions: { totalCount: number; nodes: Node[] } } } }>(
    token,
    `query ($from: DateTime!, $to: DateTime!) { viewer { contributionsCollection(from: $from, to: $to) {
      pullRequestContributions(first: 100) { totalCount nodes { pullRequest {
        title url merged additions deletions repository { nameWithOwner isPrivate } } } } } } }`,
    yearRange(year),
    true,
  );
  const c = data.viewer.contributionsCollection.pullRequestContributions;
  const prs = c.nodes.map((n) => n.pullRequest).filter(Boolean);
  const biggest = prs
    .filter((p) => !p.repository.isPrivate)
    .sort((a, b) => b.additions + b.deletions - (a.additions + a.deletions))[0];
  return {
    opened: c.totalCount,
    counted: prs.length,
    merged: prs.filter((p) => p.merged).length,
    biggest: biggest
      ? { title: biggest.title, url: biggest.url, repo: biggest.repository.nameWithOwner, additions: biggest.additions, deletions: biggest.deletions }
      : null,
  };
}

/** New stars on your own public repos during the year (latest 100 stargazers per repo, top 20 repos). */
async function fetchStarsGained(token: string, year: number) {
  type Repo = { stargazers: { edges: { starredAt: string }[] } };
  const data = await gql<{ viewer: { repositories: { nodes: Repo[] } } }>(
    token,
    `{ viewer { repositories(first: 20, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
      nodes { stargazers(first: 100, orderBy: { field: STARRED_AT, direction: DESC }) { edges { starredAt } } } } } }`,
    {},
    true,
  );
  return countStarsGained(data.viewer.repositories.nodes.map((r) => r.stargazers.edges), year);
}

/**
 * Stars given during `year`, from each repo's newest stars (newest first, up to `perRepo` each).
 * If a repo's oldest star we got is still from that year or later, older stars from that year were cut off,
 * so the count is only a lower bound (`atLeast`). That happens for popular repos and for past years.
 */
export function countStarsGained(repos: { starredAt: string }[][], year: number, perRepo = 100) {
  const y = String(year);
  let count = 0;
  let atLeast = false;
  for (const stars of repos) {
    count += stars.filter((e) => e.starredAt.startsWith(y)).length;
    if (stars.length >= perRepo && stars[stars.length - 1].starredAt.slice(0, 4) >= y) atLeast = true;
  }
  return { count, atLeast };
}

/** Last year's range to compare against: the same stretch of time for the current year, the full year otherwise. */
export function previousRange(year: number, now = new Date()) {
  const from = new Date(Date.UTC(year - 1, 0, 1));
  // Feb 29 has no match last year: stop at Feb 28 instead of rolling into March.
  const lastDay = new Date(Date.UTC(year - 1, now.getUTCMonth() + 1, 0)).getUTCDate();
  const to = year === now.getUTCFullYear()
    ? new Date(Date.UTC(year - 1, now.getUTCMonth(), Math.min(now.getUTCDate(), lastDay), 23, 59, 59))
    : new Date(Date.UTC(year - 1, 11, 31, 23, 59, 59));
  return { from, to };
}

/** Everything the story needs. The extras are best effort: if they fail, those slides are skipped. */
export async function fetchWrapped(token: string, year: number): Promise<{ raw: RawYear; extras: Extras }> {
  const raw = await fetchYear(token, year);
  const joined = Number(raw.createdAt.slice(0, 4));
  const publicRepos = raw.contributionsCollection.commitContributionsByRepository
    .filter((r) => !r.repository.isPrivate)
    .slice(0, 10)
    .map((r) => r.repository.nameWithOwner);
  const { from, to } = previousRange(year);
  const [prevTotal, commitTimes, prs, stars] = await Promise.all([
    year - 1 >= joined ? fetchTotal(token, from, to).catch(() => null) : Promise.resolve(null),
    fetchCommitTimes(token, raw.id, publicRepos, year).catch(() => [] as string[]),
    fetchPrs(token, year).catch(() => null),
    fetchStarsGained(token, year).catch(() => null),
  ]);
  return { raw, extras: { prevTotal, commitTimes, prs, starsGained: stars?.count ?? null, starsAtLeast: stars?.atLeast ?? false } };
}

// Reads the GitHub token out of the encrypted Auth.js cookie (server only).
export async function getGitHubToken(req: Request | { headers: Headers }) {
  for (const secureCookie of [true, false]) {
    const t = await getToken({ req, secret: process.env.AUTH_SECRET, secureCookie });
    if (typeof t?.accessToken === "string") return t.accessToken;
  }
  return null;
}

/** The signed-in user's GitHub login, from the same encrypted cookie (server only). */
export async function getGitHubLogin(req: Request | { headers: Headers }) {
  for (const secureCookie of [true, false]) {
    const t = await getToken({ req, secret: process.env.AUTH_SECRET, secureCookie });
    if (typeof t?.login === "string") return t.login;
  }
  return null;
}

/**
 * The year to show when none is asked for. Through January it's the year that just ended: on Jan 1 the new
 * year is empty, and January is when people look back. From February on it's the current year.
 */
export function defaultYear(now = new Date()) {
  return now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
}

/** A year from the URL (2008 to this year), or the default year when it's missing or not valid. */
export function parseYear(input: string | string[] | null | undefined, now = new Date()) {
  const y = Number(Array.isArray(input) ? input[0] : input);
  return Number.isInteger(y) && y >= 2008 && y <= now.getUTCFullYear() ? y : defaultYear(now);
}
