// Share card designs and sizes. Shared by the card route (server) and the card slide (client).

export type CardTheme = {
  id: string;
  label: string;
  canvas: string;
  border: string;
  borderMuted: string;
  fg: string;
  muted: string;
  green: string;
  attention: string;
  done: string;
  accent: string;
  /** Contribution graph, empty day to busiest. */
  levels: [string, string, string, string, string];
};

export type CardSize = { id: string; label: string; hint: string; width: number; height: number };

type Base = Omit<CardTheme, "id" | "label" | "levels"> & { empty: string };

// GitHub's own backgrounds, with their text, border and label colors. `empty` is a day with no contributions.
const BASES: Record<string, Base & { label: string }> = {
  "#0d1117": {
    label: "Dark", canvas: "#0d1117", border: "#30363d", borderMuted: "#21262d", fg: "#e6edf3", muted: "#8d96a0",
    green: "#3fb950", attention: "#d29922", done: "#ab7df8", accent: "#4493f8", empty: "#161b22",
  },
  "#22272e": {
    label: "Dimmed", canvas: "#22272e", border: "#444c56", borderMuted: "#373e47", fg: "#adbac7", muted: "#768390",
    green: "#57ab5a", attention: "#c69026", done: "#986ee2", accent: "#539bf5", empty: "#2d333b",
  },
  "#ffffff": {
    label: "Light", canvas: "#ffffff", border: "#d0d7de", borderMuted: "#d8dee4", fg: "#1f2328", muted: "#656d76",
    green: "#1a7f37", attention: "#9a6700", done: "#8250df", accent: "#0969da", empty: "#ebedf0",
  },
};

/** The graph colors you can pick, from the fewest contributions to the most (as drawn on a dark background). */
export type CardSquares = { id: string; label: string; levels: [string, string, string, string] };
export const CARD_SQUARES: CardSquares[] = [
  { id: "green", label: "Green", levels: ["#0e4429", "#006d32", "#26a641", "#39d353"] },
  { id: "halloween", label: "Halloween", levels: ["#631c03", "#bd561d", "#fa7a18", "#fddf68"] },
  { id: "ocean", label: "Ocean", levels: ["#0a3069", "#0969da", "#54aeff", "#b6e3ff"] },
  { id: "grape", label: "Grape", levels: ["#3c1e70", "#6e40c9", "#a371f7", "#d2a8ff"] },
  { id: "candy", label: "Candy", levels: ["#5c1338", "#9e2462", "#e0559a", "#ffadd6"] },
  { id: "mint", label: "Mint", levels: ["#0b3b36", "#0f766e", "#2dd4bf", "#99f6e4"] },
];

/** GitHub's light graph: on a light background the green squares use GitHub's own light scale. */
const LIGHT_GREEN: CardSquares["levels"] = ["#9be9a8", "#40c463", "#30a14e", "#216e39"];

export const CARD_SIZES: CardSize[] = [
  { id: "post", label: "Post", hint: "4:5 for Instagram and other feeds", width: 1080, height: 1350 },
  { id: "story", label: "Story", hint: "9:16 for Instagram and TikTok stories", width: 1080, height: 1920 },
  { id: "square", label: "Square", hint: "1:1 for any feed", width: 1080, height: 1080 },
  { id: "link", label: "Link", hint: "1.91:1 for X, LinkedIn and Bluesky posts", width: 1200, height: 630 },
  { id: "wide", label: "Wide", hint: "16:9 for slides and wallpapers", width: 1920, height: 1080 },
];

// What sits behind the card's content ("Style" in the picker). Colors come from the card's look, so every pair works.
//   plain:    the flat canvas
//   glow:     two soft lights in the design's graph colors
//   dots:     a dot grid, like graph paper
//   squares:  your own contribution graph, blown up and faded behind everything
//   gradient: a diagonal wash from the canvas into the design's darkest graph color
export type CardBackground = { id: string; label: string };

export const CARD_BACKGROUNDS: CardBackground[] = [
  { id: "plain", label: "Plain" },
  { id: "glow", label: "Glow" },
  { id: "dots", label: "Dots" },
  { id: "squares", label: "Squares" },
  { id: "gradient", label: "Gradient" },
];

/** Background colors: GitHub's dark, dimmed and light first, then bright and deep ones. A free picker sits next to them. */
export const CARD_COLORS = ["#0d1117", "#22272e", "#ffffff", "#ff7eb6", "#ff6b4a", "#f5b82e", "#a3e635", "#14b8a6", "#2563eb", "#7c3aed", "#3b0a45"];
// Names for the preset colors, so screen readers and the image description say "pink", not "#ff7eb6".
const COLOR_NAMES: Record<string, string> = {
  "#ff7eb6": "Pink", "#ff6b4a": "Coral", "#f5b82e": "Yellow", "#a3e635": "Lime", "#14b8a6": "Teal",
  "#2563eb": "Blue", "#7c3aed": "Violet", "#3b0a45": "Plum",
};
export const colorName = (c: string) => BASES[c]?.label ?? COLOR_NAMES[c] ?? "a color you picked";

/** A 6-digit hex color like "#ff7eb6", or null. Never pass anything else to the renderer. */
export function safeColor(input: string | null | undefined) {
  const v = (input ?? "").trim().replace(/^#?/, "#").toLowerCase();
  return /^#[0-9a-f]{6}$/.test(v) ? v : null;
}

/**
 * Rounds a hex color to `levels` steps per channel (16 gives 4,096 colors; the step is too small to see).
 * Used for demo cards, which need no sign in, so the number of different images anyone can ask for stays small.
 */
export function snapColor(hex: string, levels = 16) {
  const n = parseInt(hex.slice(1), 16);
  const step = 255 / (levels - 1);
  const ch = (shift: number) => Math.round(Math.round(((n >> shift) & 255) / step) * step);
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, "0")).join("")}`;
}

/** Mixes two hex colors: t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a: string, b: string, t: number) {
  const ca = parseInt(a.slice(1), 16);
  const cb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((ca >> shift) & 255) * (1 - t) + ((cb >> shift) & 255) * t);
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, "0")).join("")}`;
}

/** Relative brightness of a hex color, 0 (black) to 1 (white), as WCAG measures it. */
export function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/** WCAG contrast ratio between two hex colors (1 to 21). */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The card's look: a background color and the colors of the squares. Only the squares change with
 * the squares choice; the background decides everything else. GitHub's dark, dimmed and light
 * backgrounds use GitHub's own text and label colors. Any other color gets dark or white text,
 * whichever reads better, and labels that would vanish on it switch to a shade of that text.
 * On a light background the squares run from pale to deep, like GitHub's light graph.
 */
export function cardLook(squaresId: string | null, color?: string | null): CardTheme {
  const sq = CARD_SQUARES.find((x) => x.id === squaresId) ?? CARD_SQUARES[0];
  const c = safeColor(color) ?? "#0d1117";
  let base: Base = BASES[c];
  if (!base) {
    const fg = contrast(c, "#0d1117") >= contrast(c, "#ffffff") ? "#0d1117" : "#ffffff";
    const dark = BASES["#0d1117"];
    const readable = (x: string) => (contrast(x, c) >= 3 ? x : fg);
    base = {
      canvas: c, border: mix(c, fg, 0.28), borderMuted: mix(c, fg, 0.16), fg, muted: mix(c, fg, 0.7),
      green: readable(dark.green), attention: readable(dark.attention), done: readable(dark.done), accent: readable(dark.accent),
      empty: mix(c, fg, 0.1),
    };
  }
  // Same rule as isLight: a background is light when its text is the darker of the two.
  const light = luminance(base.fg) < luminance(c);
  const scale = light ? (sq.id === "green" ? LIGHT_GREEN : ([...sq.levels].reverse() as CardSquares["levels"])) : sq.levels;
  // Squares that would vanish on this background get a shade of the text color instead.
  const steps = [0.3, 0.5, 0.72, 1];
  const level = (x: string, k: number) => (contrast(x, c) >= 1.35 ? x : mix(c, base.fg, steps[k]));
  const { empty, canvas, border, borderMuted, fg, muted, green, attention, done, accent } = base;
  return {
    id: sq.id, label: sq.label, canvas, border, borderMuted, fg, muted, green, attention, done, accent,
    levels: [empty, ...scale.map(level)] as CardTheme["levels"],
  };
}

// Older links used ?theme= for the whole design: map those onto a background and squares.
const LEGACY: Record<string, [squares: string, color: string]> = {
  dark: ["green", "#0d1117"], dimmed: ["green", "#22272e"], light: ["green", "#ffffff"],
  halloween: ["halloween", "#0d1117"], ocean: ["ocean", "#0d1117"], grape: ["grape", "#0d1117"],
};

/** The look for a card request: `squares` and `color` (background), or an older `theme` link. */
export function pickLook(q: { squares?: string | null; color?: string | null; theme?: string | null }): CardTheme {
  const legacy = q.theme ? LEGACY[q.theme] : undefined;
  return cardLook(q.squares ?? legacy?.[0] ?? null, safeColor(q.color) ?? legacy?.[1] ?? null);
}

export const pickSize = (id: string | null) => CARD_SIZES.find((z) => z.id === id) ?? CARD_SIZES[0];
export const pickBackground = (id: string | null) => CARD_BACKGROUNDS.find((b) => b.id === id) ?? CARD_BACKGROUNDS[0];

/** "#0d1117" + 0.5 -> "rgba(13, 17, 23, 0.5)". Satori and every browser read rgba. */
export function alpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** A light background is one with darker text on it: glows and washes are gentler there, squares run pale to deep. */
export const isLight = (t: CardTheme) => luminance(t.fg) < luminance(t.canvas);

/**
 * CSS backgrounds for each style, in one place so the card (Satori) and the picker (browser) match.
 * `image` is a background-image list; `size` is its background-size (dots only).
 */
export function backgroundLayers(bg: string, t: CardTheme): { image?: string; size?: string } {
  const light = isLight(t);
  switch (bg) {
    case "glow":
      return {
        image: [
          `radial-gradient(circle at 88% 8%, ${alpha(t.levels[3], light ? 0.28 : 0.32)} 0%, ${alpha(t.levels[3], 0)} 48%)`,
          `radial-gradient(circle at 6% 96%, ${alpha(t.levels[2], light ? 0.22 : 0.3)} 0%, ${alpha(t.levels[2], 0)} 52%)`,
        ].join(", "),
      };
    case "dots":
      // Stops in percent of the tile, not px: Satori ignores px stops in a radial gradient and draws nothing.
      return {
        image: `radial-gradient(circle closest-side, ${alpha(t.muted, light ? 0.5 : 0.45)} 0%, ${alpha(t.muted, light ? 0.5 : 0.45)} 18%, ${alpha(t.canvas, 0)} 26%)`,
        size: "30px 30px",
      };
    case "gradient":
      return {
        image: `linear-gradient(150deg, ${t.canvas} 0%, ${t.canvas} 30%, ${alpha(t.levels[1], light ? 0.7 : 1)} 100%)`,
      };
    default:
      return {};
  }
}
