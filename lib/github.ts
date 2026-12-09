import { getToken } from "next-auth/jwt";

export type RawYear = {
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
    login name avatarUrl createdAt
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

export async function fetchYear(token: string, year: number): Promise<RawYear> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: yearRange(year) }),
    cache: "no-store",
  });
  if (res.status === 401) throw new Error("SESSION_EXPIRED");
  if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data.viewer as RawYear;
}

// Reads the GitHub token out of the encrypted Auth.js cookie (server only).
export async function getGitHubToken(req: Request | { headers: Headers }) {
  for (const secureCookie of [true, false]) {
    const t = await getToken({ req, secret: process.env.AUTH_SECRET, secureCookie });
    if (typeof t?.accessToken === "string") return t.accessToken;
  }
  return null;
}

export function parseYear(input: string | string[] | null | undefined) {
  const now = new Date().getUTCFullYear();
  const y = Number(Array.isArray(input) ? input[0] : input);
  return Number.isInteger(y) && y >= 2008 && y <= now ? y : now;
}
