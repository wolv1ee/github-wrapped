import { cookies } from "next/headers";

// The name and values are shared with the browser side (lib/consent-client.ts), which reads the same cookie.
export const CONSENT_COOKIE = "gw-consent";
export type Consent = "accepted" | "rejected" | null;

// Server only. Reads the visitor's cookie choice from the request.
export async function getConsent(): Promise<Consent> {
  const v = (await cookies()).get(CONSENT_COOKIE)?.value;
  return v === "accepted" || v === "rejected" ? v : null;
}
