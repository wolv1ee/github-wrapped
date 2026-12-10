"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { CONSENT_COOKIE, getConsent } from "@/lib/consent";

// Sign in sets cookies, so it only starts after the visitor accepted them (checked here on the server,
// whatever the page showed).
export async function startSignIn() {
  if ((await getConsent()) !== "accepted") redirect("/?cookies=needed");
  await signIn("github", { redirectTo: "/wrapped" });
}

// Saves the cookie choice for 180 days (stated on the cookie policy page: change both together).
// Rejecting also signs the visitor out, which removes every Auth.js cookie, so only this one is left.
export async function setConsent(choice: "accepted" | "rejected") {
  // A server action can be called with any value, whatever the type says: only store the two real choices.
  if (choice !== "accepted" && choice !== "rejected") return;
  const jar = await cookies();
  jar.set(CONSENT_COOKIE, choice, {
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  if (choice === "rejected" && jar.getAll().some((c) => c.name.includes("authjs."))) {
    await signOut({ redirect: false });
  }
}
