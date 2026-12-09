import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import Story from "@/components/Story";
import { fetchYear, getGitHubToken, parseYear } from "@/lib/github";
import { computeStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function WrappedPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const token = await getGitHubToken({ headers: await headers() });
  if (!token) redirect("/");

  const year = parseYear((await searchParams).year);
  try {
    const raw = await fetchYear(token, year);
    return <Story stats={computeStats(raw, year)} />;
  } catch (e) {
    const expired = e instanceof Error && e.message === "SESSION_EXPIRED";
    return (
      <main className="landing">
        <h1>{expired ? "Your session ran out." : "GitHub did not answer."}</h1>
        <p>{expired ? "Sign in again to load your year." : "Wait a minute and reload. If it keeps failing, GitHub may be rate limiting requests."}</p>
        <div className="row">
          <Link className="btn solid" href={expired ? "/api/auth/signout" : `/wrapped?year=${year}`}>
            {expired ? "Sign in again" : "Reload"}
          </Link>
        </div>
      </main>
    );
  }
}
