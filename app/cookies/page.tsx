import type { Metadata } from "next";
import Link from "next/link";
import SmoothScroll from "@/components/SmoothScroll";
import { CookieSettings } from "@/components/CookieChoice";
import { getConsent } from "@/lib/consent";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Cookie policy · ${SITE_NAME}`,
  description: `The cookies ${SITE_NAME} uses, and how to accept or reject them.`,
};

const UPDATED = "December 10, 2026";

// Keep in sync with auth.ts (session length) and app/actions.ts (consent cookie length).
const rows: [string, string, string][] = [
  ["gw-consent", "Remembers whether you accepted or rejected cookies, so we don’t ask on every visit.", "180 days"],
  ["authjs.session-token", "Keeps you signed in. It is encrypted and can’t be read by scripts on the page.", "30 days, or until you sign out"],
  ["authjs.csrf-token", "Stops other sites from triggering sign in or sign out for you.", "Until you close the browser"],
  ["authjs.callback-url", "Remembers where to send you after GitHub sign in.", "Until you close the browser"],
  ["authjs.state, authjs.pkce.code_verifier", "Short lived safety checks for the round trip to GitHub.", "15 minutes"],
];

export default async function CookiesPage() {
  const consent = await getConsent();
  return (
    <main className="doc">
      <SmoothScroll />
      <Link className="back" href="/">Back to {SITE_NAME}</Link>
      <h1>Cookie policy</h1>
      <p className="updated">Last updated {UPDATED}</p>

      <p>
        {SITE_NAME} uses cookies only to sign you in with GitHub. There are no ad, social media or tracking cookies.
        Page visits are counted with Vercel Web Analytics, which uses no cookies.
      </p>

      <h2>Your choice</h2>
      <CookieSettings consent={consent} />

      <h2>What each choice does</h2>
      <ul>
        <li><b>Accept</b> lets you sign in. The sign in cookies below are only set when you press sign in.</li>
        <li>
          <b>Reject</b> turns sign in off, signs you out and removes the sign in cookies. The demo still works. One
          small cookie remembers that you said no.
        </li>
      </ul>

      <h2>Cookies we use</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Why</th><th>How long</th></tr></thead>
          <tbody>
            {rows.map(([name, why, length]) => (
              <tr key={name}><td><code>{name}</code></td><td>{why}</td><td>{length}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>On a secure connection the sign in cookie names start with <code>__Secure-</code> or <code>__Host-</code>.</p>

      <h2>Other storage in your browser</h2>
      <p>
        These are not cookies and are never sent to us. Your sound on or off choice is kept on your device
        (<code>gw-sound</code>), and your stats are kept in the open tab for up to 10 minutes so reopening a year is
        instant. See the <Link href="/privacy">privacy policy</Link> for details.
      </p>
    </main>
  );
}
