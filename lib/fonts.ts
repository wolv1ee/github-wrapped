import { readFile } from "node:fs/promises";
import path from "node:path";

// Mona Sans for server-drawn images (share card, link preview). Satori needs .woff/.ttf, not .woff2,
// and can't parse Monaspace's GSUB tables, so the mono face stays out of images.
// next.config.ts ships these files with the routes that read them.
const file = (weight: number) =>
  readFile(path.join(process.cwd(), "node_modules/@fontsource/mona-sans/files", `mona-sans-latin-${weight}-normal.woff`));

let cache: Promise<{ name: string; data: Buffer; weight: 400 | 800; style: "normal" }[]> | null = null;

export function imageFonts() {
  cache ??= Promise.all([file(400), file(800)]).then(([regular, bold]) => [
    { name: "Mona Sans", data: regular, weight: 400 as const, style: "normal" as const },
    { name: "Mona Sans", data: bold, weight: 800 as const, style: "normal" as const },
  ]);
  return cache;
}
