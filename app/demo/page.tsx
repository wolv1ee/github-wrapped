import Story from "@/components/Story";
import { demoExtras, demoRaw } from "@/lib/demo";
import { parseYear } from "@/lib/github";
import { computeStats } from "@/lib/stats";

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const year = parseYear((await searchParams).year);
  return <Story stats={computeStats(demoRaw(year), year, demoExtras(year))} demo />;
}
