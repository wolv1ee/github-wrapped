import { GET as drawCard } from "@/app/api/card/route";
import { FAN, sampleYear } from "@/lib/fan";
import { siteUrl } from "@/lib/site";

// The homepage's three demo cards, drawn once at build time and served as static files, so no visitor waits
// for a card to be drawn. Anything other than these three ids is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return FAN.map((card) => ({ id: card.id }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const card = FAN.find((c) => c.id === id);
  if (!card) return new Response("Not found", { status: 404 });
  // Reuse the card route itself, so these look exactly like the cards people make.
  const url = new URL("/api/card", siteUrl());
  url.search = new URLSearchParams({
    demo: "1", year: String(sampleYear() - card.yearsBack), size: card.size,
    squares: card.squares, color: card.color, bg: card.bg, tz: "UTC",
  }).toString();
  return drawCard(new Request(url));
}
