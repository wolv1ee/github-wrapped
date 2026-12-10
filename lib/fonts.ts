import { readFile } from "node:fs/promises";
import path from "node:path";

// Fonts for server-drawn images (share card, link preview): Hubot Sans for headlines and big numbers,
// Mona Sans for everything else, matching the site. Satori needs .woff/.ttf, not .woff2, and can't parse
// Monaspace's GSUB tables, so the mono face stays out of images.
// next.config.ts ships these files with the routes that read them.
const file = (family: "mona-sans" | "hubot-sans", weight: number) =>
  readFile(path.join(process.cwd(), `node_modules/@fontsource/${family}/files`, `${family}-latin-${weight}-normal.woff`));

type Font = { name: string; data: Buffer; weight: 400 | 800 | 900; style: "normal" };
let cache: Promise<Font[]> | null = null;

export function imageFonts() {
  cache ??= Promise.all([file("mona-sans", 400), file("mona-sans", 800), file("hubot-sans", 800), file("hubot-sans", 900)]).then(
    ([regular, bold, display, black]) => [
      { name: "Mona Sans", data: regular, weight: 400, style: "normal" },
      { name: "Mona Sans", data: bold, weight: 800, style: "normal" },
      { name: "Hubot Sans", data: display, weight: 800, style: "normal" },
      { name: "Hubot Sans", data: black, weight: 900, style: "normal" },
    ],
  );
  return cache;
}
