import { cookies } from "next/headers";

export const CONSENT_COOKIE = "gw-consent";
export type Consent = "accepted" | "rejected" | null;

// Server only. Reads the visitor's cookie choice from the request.
export async function getConsent(): Promise<Consent> {
  const v = (await cookies()).get(CONSENT_COOKIE)?.value;
  return v === "accepted" || v === "rejected" ? v : null;
}
