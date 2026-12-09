import Link from "next/link";
import { auth, signIn } from "@/auth";

const teaser = Array.from({ length: 78 }, (_, k) => [0.12, 0.35, 0.6, 1, 0.2, 0.8][(k * 7 + (k >> 2)) % 6]);

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  const { error } = await searchParams;

  return (
    <main className="landing">
      <div className="teaser" aria-hidden>
        {teaser.map((o, k) => <i key={k} style={{ opacity: o }} />)}
      </div>
      <h1>Your year on GitHub, told as a story.</h1>
      <p>Sign in and get your contributions, streaks, top languages and coding personality for the year.</p>
      {error && <p className="error">Sign in did not finish. Try again.</p>}
      <div className="row">
        {session ? (
          <Link className="btn solid" href="/wrapped">Open my Wrapped</Link>
        ) : (
          <form action={async () => { "use server"; await signIn("github", { redirectTo: "/wrapped" }); }}>
            <button className="btn solid" type="submit">Sign in with GitHub</button>
          </form>
        )}
        <Link className="btn" href="/demo">See a demo</Link>
      </div>
      <p className="fine">Reads your public profile and contribution counts only. Nothing is saved on our side.</p>
    </main>
  );
}
