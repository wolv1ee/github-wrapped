import { redirect } from "next/navigation";
import Story from "@/components/Story";
import { demoExtras, demoRaw } from "@/lib/demo";
import { parseYear } from "@/lib/github";
import { computeStats } from "@/lib/stats";

// One prebuilt demo page per year the demo account covers (it "joined" in 2021). Reached through
// /demo?year=YYYY, which next.config.ts rewrites here. A new year that wasn't built yet is rendered on its
// first visit and then cached; anything outside 2008 to this year goes back to /demo.
export const revalidate = 86400;
const DEMO_JOINED = 2021;

export function generateStaticParams() {
  const now = new Date().getUTCFullYear();
  return Array.from({ length: now - DEMO_JOINED + 1 }, (_, k) => ({ year: String(DEMO_JOINED + k) }));
}

export default async function DemoYearPage({ params }: { params: Promise<{ year: string }> }) {
  const { year: raw } = await params;
  const year = parseYear(raw);
  if (String(year) !== raw) redirect("/demo");
  return <Story stats={computeStats(demoRaw(year), year, demoExtras(year))} demo />;
}
