import { test } from "node:test";
import assert from "node:assert/strict";
import { CARD_BACKGROUNDS, CARD_COLORS, CARD_SQUARES, alpha, backgroundLayers, cardLook, colorName, contrast, isLight, mix, pickBackground, pickLook, safeColor, snapColor } from "../lib/card.ts";

test("alpha turns a hex color into rgba", () => {
  assert.equal(alpha("#0d1117", 0.5), "rgba(13, 17, 23, 0.5)");
  assert.equal(alpha("#ffffff", 1), "rgba(255, 255, 255, 1)");
});

test("unknown or missing backgrounds fall back to plain", () => {
  assert.equal(pickBackground(null).id, "plain");
  assert.equal(pickBackground("<script>").id, "plain");
  assert.equal(pickBackground("dots").id, "dots");
});

test("light backgrounds are the bright ones", () => {
  assert.ok(isLight(cardLook("green", "#ffffff")));
  assert.ok(isLight(cardLook("green", "#f5b82e")));
  assert.ok(!isLight(cardLook("green", "#0d1117")));
  assert.ok(!isLight(cardLook("green", "#3b0a45")));
  // Mid-bright colors follow the text: dark text means a light background, so squares run pale to deep.
  const teal = cardLook("ocean", "#14b8a6");
  assert.equal(teal.fg, "#0d1117");
  assert.ok(isLight(teal));
});

test("every background works with every design", () => {
  for (const t of CARD_COLORS.map((c) => cardLook("grape", c))) {
    for (const b of CARD_BACKGROUNDS) {
      const { image, size } = backgroundLayers(b.id, t);
      // Plain draws nothing; squares is drawn as shapes by the card route, not as a CSS layer.
      if (b.id === "plain" || b.id === "squares") assert.equal(image, undefined, `${t.id}/${b.id}`);
      else assert.ok(image && !image.includes("NaN") && !image.includes("undefined"), `${t.id}/${b.id}`);
      // Satori ignores px stops in radial gradients (the dots vanished), so gradients use percent stops only.
      if (image) assert.ok(!/\d px\b|\dpx\b/.test(image), `${t.canvas}/${b.id}: px stop in ${image}`);
      // Satori fails on an undefined backgroundSize, so only tiled patterns may set one.
      if (size !== undefined) assert.equal(b.id, "dots");
    }
  }
});

test("only real 6-digit hex colors get through", () => {
  assert.equal(safeColor("FF7EB6"), "#ff7eb6");
  assert.equal(safeColor("#ff7eb6"), "#ff7eb6");
  assert.equal(safeColor("red"), null);
  assert.equal(safeColor("#fff"), null);
  assert.equal(safeColor("ff7eb6);background:url(x)"), null);
  assert.equal(safeColor(null), null);
  for (const c of CARD_COLORS) assert.equal(safeColor(c), c);
});

test("squares only change the graph; the color decides the rest", () => {
  const green = cardLook("green", "#0d1117");
  const grape = cardLook("grape", "#0d1117");
  for (const k of ["canvas", "fg", "muted", "border", "green", "attention", "done", "accent"] as const) assert.equal(grape[k], green[k], k);
  assert.notDeepEqual(grape.levels.slice(1), green.levels.slice(1));
  assert.equal(green.levels[0], grape.levels[0]); // empty days look the same
  // GitHub's own backgrounds keep GitHub's text colors.
  assert.equal(cardLook("green", "#ffffff").fg, "#1f2328");
  assert.equal(cardLook("green", "#ffffff").levels[1], "#9be9a8"); // GitHub's light graph
  assert.equal(colorName("#22272e"), "Dimmed");
  // Every preset has a spoken name (no hex codes read out by screen readers).
  for (const c of CARD_COLORS) assert.ok(!colorName(c).startsWith("#") && colorName(c) !== "a color you picked", c);
  assert.equal(colorName("#123456"), "a color you picked");
  assert.equal(cardLook("candy", "#ffffff").label, "Candy"); // the background's name never replaces the squares'
  assert.deepEqual(Object.keys(cardLook("candy", "#ffffff")).sort(), Object.keys(cardLook("candy", "#ff7eb6")).sort());
});

test("every squares choice works on every color", () => {
  assert.equal(cardLook("ocean", "#ff7eb6").fg, "#0d1117"); // bright color: dark text
  assert.equal(cardLook("ocean", "#3b0a45").fg, "#ffffff"); // deep color: white text
  for (const q of CARD_SQUARES) {
    for (const c of CARD_COLORS) {
      const x = cardLook(q.id, c);
      assert.equal(x.canvas, c);
      assert.ok(contrast(x.fg, x.canvas) >= 4.5, `${q.id} on ${c}: text`);
      for (const tag of [x.green, x.attention, x.done, x.accent]) assert.ok(contrast(tag, c) >= 3, `${q.id} on ${c}: tag ${tag}`);
      for (const l of x.levels.slice(1)) assert.ok(contrast(l, c) >= 1.3, `${q.id} on ${c}: square ${l}`);
      for (const l of x.levels) assert.match(l, /^#[0-9a-f]{6}$/);
    }
  }
  assert.equal(mix("#000000", "#ffffff", 0.5), "#808080");
});

test("card links: squares and color, with older theme links still working", () => {
  assert.equal(pickLook({ squares: "mint", color: "2dd4bf" }).canvas, "#2dd4bf");
  assert.equal(pickLook({ squares: "mint" }).canvas, "#0d1117");
  assert.equal(pickLook({ squares: "nope", color: "nope" }).id, "green");
  assert.equal(pickLook({ theme: "light" }).canvas, "#ffffff");
  assert.equal(pickLook({ theme: "grape" }).id, "grape");
  assert.equal(pickLook({ theme: "grape", color: "ff7eb6" }).canvas, "#ff7eb6");
});

test("demo colors snap to 16 steps per channel, so there are only 4,096 of them", () => {
  assert.equal(snapColor("#000000"), "#000000");
  assert.equal(snapColor("#ffffff"), "#ffffff");
  assert.equal(snapColor("#ff7eb6"), "#ff77bb");
  // Close colors land on the same one (the same cached image), and the change is too small to see.
  assert.equal(snapColor("#ff7eb6"), snapColor("#ff7fb7"));
  for (const c of CARD_COLORS) {
    const s = snapColor(c);
    for (const sh of [16, 8, 0]) assert.ok(Math.abs(((parseInt(c.slice(1), 16) >> sh) & 255) - ((parseInt(s.slice(1), 16) >> sh) & 255)) <= 9, c);
  }
});
