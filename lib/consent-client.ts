"use client";

import { useSyncExternalStore } from "react";

// The cookie choice, read in the browser. The gw-consent cookie is deliberately readable by scripts (it only
// says "accepted" or "rejected"), so pages don't have to read it on the server. That lets the landing and
// policy pages be built once and served from the CDN instead of rendered for every visit.
export const CONSENT_COOKIE = "gw-consent";
export type Consent = "accepted" | "rejected" | null;

/** Fired after the choice changes, so everything showing it updates without a reload. */
export const CONSENT_EVENT = "gw-consent-change";

export function readConsent(): Consent {
  const m = document.cookie.match(/(?:^|;\s*)gw-consent=(accepted|rejected)(?:;|$)/);
  return m ? (m[1] as Consent) : null;
}

const subscribe = (onChange: () => void) => {
  window.addEventListener(CONSENT_EVENT, onChange);
  return () => window.removeEventListener(CONSENT_EVENT, onChange);
};

/** The visitor's choice; `undefined` while the page is still being built or hydrated (not known yet). */
export function useConsent(): Consent | undefined {
  return useSyncExternalStore<Consent | undefined>(subscribe, readConsent, () => undefined);
}
