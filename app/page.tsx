import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SparkleFillIcon } from "@primer/octicons-react";
import SmoothScroll from "@/components/SmoothScroll";
import { getConsent } from "@/lib/consent";
import { auth, signIn } from "@/auth";
import { SITE_NAME } from "@/lib/site";
import { demoExtras, demoRaw } from "@/lib/demo";
import { MONTHS, WEEKDAYS, clockPersona, computeStats, formatHour, localHours, peakHour, prettyDate } from "@/lib/stats";

// Sign in sets cookies, so it only starts after the visitor accepted them.
async function startSignIn() {
  "use server";
  if ((await getConsent()) !== "accepted") redirect("/?cookies=needed");
  await signIn("github", { redirectTo: "/wrapped" });
}

// The cards fanned out next to the headline (back left, front, back right). Each one differs in every way the
// picker allows, plus a different sample year, so they never look like copies: background, squares, style,
// size and numbers.
const FAN: { squares: string; color: string; bg: string; size: "story" | "post" | "square"; yearsBack: number }[] = [
  { squares: "grape", color: "ff7eb6", bg: "glow", size: "story", yearsBack: 2 },
  { squares: "green", color: "0d1117", bg: "squares", size: "post", yearsBack: 0 },
  { squares: "ocean", color: "f5b82e", bg: "dots", size: "square", yearsBack: 1 },
];
const FAN_SIZE = { story: [1080, 1920], post: [1080, 1350], square: [1080, 1080] } as const;
// Relative heights, so a tall story and a short square look about as big as the post in front.
const FAN_HEIGHT = { story: 1.12, post: 1, square: 0.8 } as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string; cookies?: string }> }) {
  const [session, consent, params] = await Promise.all([auth(), getConsent(), searchParams]);
  const { error } = params;

  // A full sample year from the demo data. Every line on the sample slides below is worked out from it,
  // like the real story.
  const sampleYear = new Date().getUTCFullYear() - 1;
  const sample = computeStats(demoRaw(sampleYear), sampleYear, demoExtras(sampleYear));
  // Server-drawn, so pick a fixed zone for the sample's peak hour.
  const hours = localHours(sample.commitTimes, "UTC");
  const peak = peakHour(hours);
  const topDay = sample.weekdayTotals.indexOf(Math.max(...sample.weekdayTotals));
  const streak = sample.longestStreak;
  const top = sample.languages[0];

  // `glow` is the two colors mixed in each tile's background, the same way the story's slides are lit.
  const slides: { lead: string; big: string; after?: string; visual: ReactNode; glow: [string, string] }[] = [
    {
      glow: ["var(--green-3)", "var(--accent)"],
      lead: "By the end of it, you had made",
      big: sample.total.toLocaleString("en-US"),
      after: "contributions.",
      visual: <MiniGraph levels={sample.days.slice(-84).map((d) => d.level)} />,
    },
    {
      glow: ["var(--attention)", "var(--done)"],
      lead: `In ${MONTHS[Number(streak.start.slice(5, 7)) - 1]}, you found your rhythm.`,
      big: `${streak.length} days`,
      after: `${prettyDate(streak.start)} to ${prettyDate(streak.end)}, without a break.`,
      visual: <div className="mini-streak">{Array.from({ length: Math.min(streak.length, 21) }, (_, k) => <i key={k} />)}</div>,
    },
    {
      glow: ["var(--green-3)", "var(--attention)"],
      lead: "If anyone needed you, they knew when to look.",
      big: `${WEEKDAYS[topDay]}s.`,
      visual: <MiniBars values={sample.weekdayTotals} on={topDay} />,
    },
    {
      glow: ["var(--done)", "var(--accent)"],
      lead: "Most of your commits landed around",
      big: `${formatHour(peak)}.`,
      after: `You were ${clockPersona(peak).title}.`,
      visual: <MiniBars values={hours} on={peak} />,
    },
    {
      glow: ["var(--accent)", "var(--green-3)"],
      lead: "Your top language was",
      big: top?.name ?? "None",
      after: top ? `Roughly ${Math.round(top.share * 100)}% of your commits.` : undefined,
      visual: (
        <div className="mini-langs">
          {sample.languages.map((l) => <span key={l.name} style={{ flexGrow: l.share, background: l.color }} />)}
        </div>
      ),
    },
    {
      glow: ["var(--done)", "var(--attention)"],
      lead: "Put it all together and you get",
      big: `${sample.persona.title}.`,
      visual: <span className="mini-sparkle"><SparkleFillIcon size={28} /></span>,
    },
  ];

  const cta = session ? (
    <Link className="btn primary large" href="/wrapped">Open my year</Link>
  ) : consent !== "rejected" ? (
    <form action={startSignIn}>
      <button className="btn primary large" type="submit">Sign in with GitHub</button>
    </form>
  ) : null;

  const notice = consent === "rejected" ? (
    <p className="flash notice">
      You rejected cookies, and sign in needs one to remember you. <Link className="link" href="/cookies">Change your choice</Link> to sign in, or watch the demo.
    </p>
  ) : params.cookies === "needed" && consent !== "accepted" ? (
    <p className="flash notice">Accept cookies in the banner below to sign in.</p>
  ) : null;

  return (
    <main className="landing">
      <SmoothScroll />
      <header className="landing-top">
        <span className="wordmark">
          <span className="mark" aria-hidden><i /><i /><i /><i /></span>
          {SITE_NAME}
        </span>
        <Link className="link" href="/demo">See a demo</Link>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <h1 className="words">
            {"Your year on GitHub, told as a story.".split(" ").map((w, k) => (
              <Fragment key={k}><span style={{ ["--k" as string]: k }}>{w}</span>{" "}</Fragment>
            ))}
          </h1>
          <p className="intro">
            Sign in and watch your contributions, streaks, languages and peak coding hour play out slide by slide.
            At the end, make a card to share in any color you like.
          </p>
          {error && <p className="error">Sign in did not finish. Try again.</p>}
          {notice}
          <div className="row">
            {cta}
            <Link className="btn large" href="/demo">See a demo</Link>
          </div>
          <p className="fine">Reads your public profile and contribution counts only. Nothing is saved on our side.</p>
        </div>
        {/* Three real demo cards, each in its own colors, drawn by the same route as yours, on a glow that mixes them. */}
        <div className="fan" role="img" aria-label="Three sample share cards: a pink story, a dark post and a yellow square">
          {FAN.map((c, k) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={c.squares}
              src={`/api/card?demo=1&year=${sampleYear - c.yearsBack}&size=${c.size}&squares=${c.squares}&color=${c.color}&bg=${c.bg}&tz=UTC`}
              width={FAN_SIZE[c.size][0]}
              height={FAN_SIZE[c.size][1]}
              alt=""
              style={{ ["--k" as string]: k - 1, ["--h" as string]: FAN_HEIGHT[c.size], aspectRatio: `${FAN_SIZE[c.size][0]} / ${FAN_SIZE[c.size][1]}` }}
            />
          ))}
        </div>
      </section>

      <section className="tour" aria-labelledby="tour-title">
        <div className="tour-head">
          <h2 id="tour-title" className="section-title">Your year, slide by slide.</h2>
          <p className="muted">
            These six come from a sample year. Yours are worked out from your own activity: up to fourteen slides,
            with music.
          </p>
        </div>
        <ol className="minis">
          {slides.map((m, k) => (
            <li
              key={k}
              className="mini"
              style={{ ["--glow-a" as string]: m.glow[0], ["--glow-b" as string]: m.glow[1] }}
            >
              <div className="mini-progress" aria-hidden>
                {slides.map((_, j) => <span key={j} className={j <= k ? "done" : ""} />)}
              </div>
              <div className="mini-body">
                <p className="mini-lead">{m.lead}</p>
                <p className="mini-big">{m.big}</p>
                {m.after && <p className="mini-after">{m.after}</p>}
              </div>
              <div className="mini-visual" aria-hidden>{m.visual}</div>
            </li>
          ))}
        </ol>
      </section>

      <footer>
        <Link className="link" href="/privacy">Privacy policy</Link>
        <Link className="link" href="/cookies">Cookie policy</Link>
        <span>Not affiliated with or endorsed by GitHub.</span>
      </footer>
    </main>
  );
}

// The last twelve weeks of the sample year, as a small graph.
function MiniGraph({ levels }: { levels: number[] }) {
  return <div className="mini-graph">{levels.map((l, k) => <i key={k} className={`l${l}`} />)}</div>;
}

function MiniBars({ values, on }: { values: number[]; on: number }) {
  const max = Math.max(...values, 1);
  return (
    <div className="mini-bars" style={{ ["--n" as string]: values.length }}>
      {values.map((v, k) => <span key={k} className={k === on ? "on" : ""} style={{ height: `${Math.max(4, (v / max) * 100)}%` }} />)}
    </div>
  );
}
