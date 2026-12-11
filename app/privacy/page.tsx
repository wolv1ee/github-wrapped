import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource/monaspace-neon/400.css";
import SmoothScroll from "@/components/SmoothScroll";
import { SITE_NAME } from "@/lib/site";
import { Mark } from "@/components/Mark";

export const metadata: Metadata = {
  title: `Privacy policy · ${SITE_NAME}`,
  description: `What ${SITE_NAME} reads, what it keeps, and how to remove its access.`,
};

// Where people can reach you about privacy. Leave empty to hide the contact section.
// Example: "https://github.com/your-name/github-wrapped/issues"
const CONTACT: string = "https://github.com/wolv1ee/github-wrapped/issues";
const UPDATED = "December 10, 2026";

export default function PrivacyPage() {
  return (
    <main className="doc">
      <SmoothScroll />
      <Link className="back" href="/"><Mark />Back to {SITE_NAME}</Link>
      <h1>Privacy policy</h1>
      <p className="updated">Last updated {UPDATED}</p>

      <p>
        {SITE_NAME} turns your GitHub activity for one year into a short story and a share image.
        It is built to keep as little as possible: there is no database and there are no ads. We count page
        visits with Vercel Web Analytics, which uses no cookies and does not identify you.
      </p>
      <p>{SITE_NAME} is an independent project. It is not affiliated with or endorsed by GitHub.</p>

      <h2>What we read from GitHub</h2>
      <p>
        When you sign in, GitHub asks you to allow the <code>read:user</code> permission. That lets us read:
      </p>
      <ul>
        <li>Your public profile: username, display name, profile picture and account creation date.</li>
        <li>Your email address, if GitHub shares one with the app.</li>
        <li>
          Your contribution counts for the year you are viewing: commits, pull requests, reviews, issues and the
          daily contribution calendar.
        </li>
        <li>
          The repositories you committed to that year, with their languages and star counts. Private
          contributions are only counted if you turned that on in your GitHub profile settings, and private
          repository names are never shown.
        </li>
        <li>
          The pull requests you opened that year: how many were merged, and the title, size and repository of the
          biggest one in a public repository.
        </li>
        <li>New stars on your own public repositories that year.</li>
        <li>
          The times of your commits to public repositories that year, to work out what time of day you code most.
          The hour is worked out in your browser, in your own time zone.
        </li>
      </ul>
      <p>This permission does not let us read your code, change anything on GitHub or act on your behalf.</p>

      <h2>What we keep</h2>
      <p>
        Nothing is saved on our side. Your stats are fetched from GitHub each time you open your Wrapped, worked
        out on the fly and then thrown away.
      </p>
      <p>
        To keep you signed in, your browser holds one encrypted session cookie. It contains your GitHub access
        token, username, name, email and picture link. It cannot be read by scripts on the page, is only sent to
        this site, and expires after 30 days or when you sign out.
      </p>
      <p>
        Sign in only works after you accept cookies. Your choice is kept in one small cookie for 180 days. If you
        reject cookies, you are signed out and the sign in cookies are removed. The{" "}
        <Link href="/cookies">cookie policy</Link> lists every cookie and lets you change your choice.
      </p>
      <p>
        If you mute the soundtrack, your browser remembers that choice on your device. It is never sent to us.
      </p>
      <p>
        So that reopening your year is instant, your browser keeps your stats in that tab for up to 10 minutes. They
        are cleared when the tab closes or you sign out, and are never sent anywhere except back to this site when you
        make your share image.
      </p>
      <p>
        Like most websites, our hosting provider may keep standard request logs, such as IP address, browser type
        and the pages requested, for a short time to run and protect the service. Its firewall also uses your IP
        address to limit how many share images can be made per minute, so the service can't be overloaded. We
        never see or keep those addresses.
      </p>

      <h2>Your share image</h2>
      <p>
        The share image is made when you ask for it, from the stats already on your page, and is not stored.
        Only you can make an image of your own year. It shows your name, username, picture,
        contribution total and how it compares with last year, contribution calendar, personality, coding clock,
        language and repository counts, longest streak, top language, peak hour, best day, pull requests, active
        days, new stars and commits. To work out your peak hour, your browser sends its time zone along with the request. The image only
        becomes public if you choose to post it somewhere.
      </p>

      <h2>Who else is involved</h2>
      <ul>
        <li>
          GitHub, which handles sign in and provides your data. Your profile picture is loaded straight from GitHub.
          Their privacy statement applies to your GitHub account.
        </li>
        <li>Our hosting provider, Vercel, which serves the site, counts page visits without cookies and runs its firewall.</li>
      </ul>
      <p>We do not sell or share your data with anyone else.</p>

      <h2>Removing access</h2>
      <ul>
        <li>Sign out from the summary slide near the end of your story. This deletes the session cookie and the stats kept in that tab.</li>
        <li>
          To revoke the app completely, open GitHub, go to Settings, then Applications, then Authorized OAuth
          Apps, and revoke {SITE_NAME}. The access token stops working straight away.
        </li>
      </ul>
      <p>Since we store nothing about you, there is nothing else to delete.</p>

      <h2>Changes</h2>
      <p>If this policy changes, the date at the top will change with it.</p>

      {CONTACT && (
        <>
          <h2>Questions</h2>
          <p>
            Open an issue at <a href={CONTACT}>{CONTACT.replace(/^https?:\/\//, "")}</a>.
          </p>
        </>
      )}
    </main>
  );
}
