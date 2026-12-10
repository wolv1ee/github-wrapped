import { Fragment } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getConsent } from "@/lib/consent";
import { auth, signIn } from "@/auth";
import Graph from "@/components/Graph";
import { SITE_NAME } from "@/lib/site";
import { demoRaw } from "@/lib/demo";
import { computeStats } from "@/lib/stats";

// Sign in sets cookies, so it only starts after the visitor accepted them.
async function startSignIn() {
  "use server";
  if ((await getConsent()) !== "accepted") redirect("/?cookies=needed");
  await signIn("github", { redirectTo: "/wrapped" });
}

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string; cookies?: string }> }) {
  const [session, consent, params] = await Promise.all([auth(), getConsent(), searchParams]);
  const { error } = params;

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
        {consent === "rejected" ? (
          <p className="flash notice">
            You rejected cookies, and sign in needs one to remember you. <Link className="link" href="/cookies">Change your choice</Link> to sign in, or watch the demo.
          </p>
        ) : params.cookies === "needed" && consent !== "accepted" ? (
          <p className="flash notice">Accept cookies in the banner below to sign in.</p>
        ) : null}
        <div className="row">
          {session ? (
            <Link className="btn primary large" href="/wrapped">Open my year</Link>
          ) : consent !== "rejected" && (
            <form action={startSignIn}>
              <button className="btn primary large" type="submit">Sign in with GitHub</button>
            </form>
          )}
          <Link className="btn large" href="/demo">See a demo</Link>
        </div>
        <p className="fine">Reads your public profile and contribution counts only. Nothing is saved on our side.</p>
      </div>

      <footer>
        <Link className="link" href="/privacy">Privacy policy</Link>
        <Link className="link" href="/cookies">Cookie policy</Link>
        <span>Not affiliated with or endorsed by GitHub.</span>
      </footer>
    </main>
  );
}
