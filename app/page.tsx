import { Fragment } from "react";
import Link from "next/link";
import { auth, signIn } from "@/auth";
import Graph from "@/components/Graph";
import { SITE_NAME } from "@/lib/site";
import { demoRaw } from "@/lib/demo";
import { computeStats } from "@/lib/stats";

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  const { error } = await searchParams;

  // A full sample year from the demo data, so the graph has all twelve months.
  const sampleYear = new Date().getUTCFullYear() - 1;
  const sample = computeStats(demoRaw(sampleYear), sampleYear);

  return (
    <main className="landing">
      <header className="wordmark">{SITE_NAME}</header>

      <div className="landing-main">
        <h1 className="words">
          {"Your year on GitHub, told as a story.".split(" ").map((w, k) => (
            <Fragment key={k}><span style={{ ["--k" as string]: k }}>{w}</span>{" "}</Fragment>
          ))}
        </h1>
        <Graph days={sample.days} caption={`${sample.total.toLocaleString("en-US")} contributions in a sample year`} />
        <p className="intro">Sign in and get your contributions, streaks, top languages and coding personality for the year, plus a card to share.</p>
        {error && <p className="error">Sign in did not finish. Try again.</p>}
        <div className="row">
          {session ? (
            <Link className="btn primary large" href="/wrapped">Open my year</Link>
          ) : (
            <form action={async () => { "use server"; await signIn("github", { redirectTo: "/wrapped" }); }}>
              <button className="btn primary large" type="submit">Sign in with GitHub</button>
            </form>
          )}
          <Link className="btn large" href="/demo">See a demo</Link>
        </div>
        <p className="fine">Reads your public profile and contribution counts only. Nothing is saved on our side.</p>
      </div>

      <footer>
        <Link className="link" href="/privacy">Privacy policy</Link>
        <span>Not affiliated with or endorsed by GitHub.</span>
      </footer>
    </main>
  );
}
