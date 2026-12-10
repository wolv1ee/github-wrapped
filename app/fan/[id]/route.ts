import sharp from "sharp";
import { GET as drawCard } from "@/app/api/card/route";
import { FAN, FAN_WIDTH, sampleYear } from "@/lib/fan";
import { siteUrl } from "@/lib/site";

// The homepage's three demo cards, drawn once at build time and served as small static WebP files, so no
// visitor waits for a card to be drawn or downloads a full-size PNG. Anything other than these ids is a 404.
// (Resized here with sharp rather than next/image: Vercel served the original PNG for these generated files.)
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
  const png = Buffer.from(await (await drawCard(new Request(url))).arrayBuffer());
  // About twice the width the card is shown at, so it stays sharp on high-density screens.
  const webp = await sharp(png).resize({ width: FAN_WIDTH }).webp({ quality: 80 }).toBuffer();
  return new Response(new Uint8Array(webp), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400, s-maxage=86400" },
  });
}
