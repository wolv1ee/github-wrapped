import { headers } from "next/headers";
import { redirect } from "next/navigation";
import WrappedClient from "@/components/WrappedClient";
import { getGitHubToken, parseYear } from "@/lib/github";

export const dynamic = "force-dynamic";

// Only checks that you're signed in (no GitHub request here). The stats load in the browser from
// /api/stats and are kept in the tab for a few minutes, so reopening a year is instant.
export default async function WrappedPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const token = await getGitHubToken({ headers: await headers() });
  if (!token) redirect("/");
  return <WrappedClient year={parseYear((await searchParams).year)} />;
}
