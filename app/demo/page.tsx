import Story from "@/components/Story";
import { demoExtras, demoRaw } from "@/lib/demo";
import { defaultYear } from "@/lib/github";
import { computeStats } from "@/lib/stats";

// Static: built once and served from the CDN. /demo?year=2024 is rewritten to /demo/2024 (next.config.ts),
// which is prebuilt too. Rebuilt daily, so the current year's sample data and the January default move on.
export const revalidate = 86400;

export default function DemoPage() {
  const year = defaultYear();
  return <Story stats={computeStats(demoRaw(year), year, demoExtras(year))} demo />;
}
