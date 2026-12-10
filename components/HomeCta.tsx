"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { startSignIn } from "@/app/actions";
import { CONSENT_EVENT, useConsent } from "@/lib/consent-client";

// The landing page's buttons and notices. The page itself is static (built once, served from the CDN), so
// everything that depends on the visitor is worked out here in the browser:
//  - the cookie choice, read from the gw-consent cookie;
//  - whether they're signed in, asked from Auth.js, and only if they accepted cookies (without that there is
//    no session to find, so no request is made);
//  - the ?error and ?cookies=needed notices from the address.
export default function HomeCta() {
  const consent = useConsent();
  const [signedIn, setSignedIn] = useState(false);
  const [flags, setFlags] = useState({ error: false, needCookies: false });

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    setFlags({ error: q.has("error"), needCookies: q.get("cookies") === "needed" });
  }, []);

  useEffect(() => {
    if (consent !== "accepted") return setSignedIn(false);
    let live = true;
    const check = () =>
      fetch("/api/auth/session", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => live && setSignedIn(!!s?.user))
        .catch(() => {});
    check();
    window.addEventListener(CONSENT_EVENT, check);
    return () => {
      live = false;
      window.removeEventListener(CONSENT_EVENT, check);
    };
  }, [consent]);

  return (
    <>
      {flags.error && <p className="error">Sign in did not finish. Try again.</p>}
      {consent === "rejected" ? (
        <p className="flash notice">
          You rejected cookies, and sign in needs one to remember you. <Link className="link" href="/cookies">Change your choice</Link> to sign in, or watch the demo.
        </p>
      ) : flags.needCookies && consent !== "accepted" ? (
        <p className="flash notice">Accept cookies in the banner below to sign in.</p>
      ) : null}
      <div className="row">
        {signedIn ? (
          <Link className="btn primary large" href="/wrapped">Open my year</Link>
        ) : consent !== "rejected" ? (
          <form action={startSignIn}>
            <button className="btn primary large" type="submit">Sign in with GitHub</button>
          </form>
        ) : null}
        <Link className="btn large" href="/demo">See a demo</Link>
      </div>
    </>
  );
}
