import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CARD_BACKGROUNDS, CARD_COLORS, CARD_SQUARES, backgroundLayers, cardLook } from "../lib/card.ts";

// Draws every card style with the same renderer the share card uses (Satori, through next/og), on every
// preset color and squares choice, and checks something was actually drawn. A layer the renderer ignores
// comes out as a flat canvas, byte for byte the same as the plain card: that's how the Dots style once
// disappeared without any other test noticing. The "squares" style is drawn as shapes, not a CSS layer.
const og = await import(path.join(process.cwd(), "node_modules/next/dist/compiled/@vercel/og/index.node.js"));
const font = readFileSync(path.join(process.cwd(), "node_modules/@fontsource/mona-sans/files/mona-sans-latin-400-normal.woff"));

async function draw(style: Record<string, unknown>) {
  const el = { type: "div", props: { style: { width: 160, height: 200, display: "flex", ...style } } };
  const res = new og.ImageResponse(el, { width: 160, height: 200, fonts: [{ name: "Mona Sans", data: font, weight: 400, style: "normal" }] });
  return Buffer.from(await res.arrayBuffer());
}

const LAYERED = CARD_BACKGROUNDS.filter((b) => b.id !== "plain" && b.id !== "squares");

test("every card style draws something on every color", { timeout: 120_000 }, async () => {
  for (const color of CARD_COLORS) {
    for (const squares of CARD_SQUARES.map((q) => q.id)) {
      const look = cardLook(squares, color);
      const plain = await draw({ backgroundColor: look.canvas });
      for (const b of LAYERED) {
        const { image, size } = backgroundLayers(b.id, look);
        assert.ok(image, `${b.id} on ${color} has no layer`);
        // The same settings the card route's Backdrop uses.
        const tiling = size ? { backgroundSize: size, backgroundRepeat: "repeat" } : { backgroundRepeat: "no-repeat" };
        const layered = await draw({ backgroundColor: look.canvas, backgroundImage: image, ...tiling });
        assert.ok(!layered.equals(plain), `${b.id} on ${color} with ${squares} squares drew nothing`);
      }
    }
  }
});
