"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { setConsent } from "@/app/actions";
import { clearCachedStats } from "@/lib/cache";
import type { Consent } from "@/lib/consent";

function useChoose() {
  const [pending, start] = useTransition();
  const choose = (c: "accepted" | "rejected", after?: () => void) =>
    start(async () => {
      after?.();
      if (c === "rejected") clearCachedStats(); // signing out also drops the stats kept in this tab
      await setConsent(c);
    });
  return { pending, choose };
}

// Shown until someone picks. Rendered from the root layout.
export function CookieBanner({ consent }: { consent: Consent }) {
  const [hidden, setHidden] = useState(false);
  const { pending, choose } = useChoose();
  if (consent || hidden) return null;

  return (
    <aside className="cookie-banner box" aria-labelledby="cookie-title">
      <div>
        <p id="cookie-title" className="cookie-title">Cookies</p>
        <p className="small">
          We only use cookies to keep you signed in with GitHub. No ads, no tracking cookies. If you reject them,
          sign in is turned off but the demo still works. <Link className="link" href="/cookies">Cookie policy</Link>
        </p>
      </div>
      <div className="cookie-buttons">
        <button className="btn" onClick={() => choose("rejected", () => setHidden(true))} disabled={pending}>Reject</button>
        <button className="btn primary" onClick={() => choose("accepted", () => setHidden(true))} disabled={pending}>Accept</button>
      </div>
    </aside>
  );
}

// Lets people change their mind on the cookie policy page.
export function CookieSettings({ consent }: { consent: Consent }) {
  const { pending, choose } = useChoose();
  const label = consent === "accepted" ? "accepted" : consent === "rejected" ? "rejected" : "not chosen yet";
  return (
    <div className="cookie-settings">
      <p>Your current choice: <b>{label}</b>.</p>
      <div className="actions">
        <button className="btn primary" disabled={pending || consent === "accepted"} onClick={() => choose("accepted")}>Accept cookies</button>
        <button className="btn" disabled={pending || consent === "rejected"} onClick={() => choose("rejected")}>Reject cookies</button>
      </div>
      {consent === "rejected" && <p className="small">Rejecting signed you out and removed the sign in cookies.</p>}
    </div>
  );
}
