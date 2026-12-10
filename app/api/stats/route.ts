import { fetchWrapped, getGitHubToken, parseYear } from "@/lib/github";
import { computeStats } from "@/lib/stats";

export const runtime = "nodejs";

// Stats for the signed-in user's year. The browser keeps the result in sessionStorage for a few
// minutes (see components/WrappedClient.tsx); nothing is kept on the server.
const headers = { "Cache-Control": "private, no-store" };

export async function GET(req: Request) {
  const year = parseYear(new URL(req.url).searchParams.get("year"));
  const token = await getGitHubToken(req);
  if (!token) return Response.json({ error: "signed-out" }, { status: 401, headers });
  try {
    const { raw, extras } = await fetchWrapped(token, year);
    return Response.json(computeStats(raw, year, extras), { headers });
  } catch (e) {
    const expired = e instanceof Error && e.message === "SESSION_EXPIRED";
    return Response.json({ error: expired ? "expired" : "github" }, { status: expired ? 401 : 502, headers });
  }
}
