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

const dark = {
  canvas: "#0d1117", border: "#30363d", borderMuted: "#21262d", fg: "#e6edf3", muted: "#8d96a0",
  green: "#3fb950", attention: "#d29922", done: "#ab7df8", accent: "#4493f8",
};

// GitHub's own themes, plus a few graph colors on the dark canvas.
export const CARD_THEMES: CardTheme[] = [
  { id: "dark", label: "Dark", ...dark, levels: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"] },
  {
    id: "dimmed", label: "Dimmed", canvas: "#22272e", border: "#444c56", borderMuted: "#373e47", fg: "#adbac7", muted: "#768390",
    green: "#57ab5a", attention: "#c69026", done: "#986ee2", accent: "#539bf5",
    levels: ["#2d333b", "#1b4721", "#2b6a30", "#46954a", "#6bc46d"],
  },
  {
    id: "light", label: "Light", canvas: "#ffffff", border: "#d0d7de", borderMuted: "#d8dee4", fg: "#1f2328", muted: "#656d76",
    green: "#1a7f37", attention: "#9a6700", done: "#8250df", accent: "#0969da",
    levels: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  },
  { id: "halloween", label: "Halloween", ...dark, levels: ["#161b22", "#631c03", "#bd561d", "#fa7a18", "#fddf68"] },
  { id: "ocean", label: "Ocean", ...dark, levels: ["#161b22", "#0a3069", "#0969da", "#54aeff", "#b6e3ff"] },
  { id: "grape", label: "Grape", ...dark, levels: ["#161b22", "#3c1e70", "#6e40c9", "#a371f7", "#d2a8ff"] },
];

export const CARD_SIZES: CardSize[] = [
  { id: "post", label: "Post", hint: "4:5 for Instagram and other feeds", width: 1080, height: 1350 },
  { id: "story", label: "Story", hint: "9:16 for Instagram and TikTok stories", width: 1080, height: 1920 },
  { id: "square", label: "Square", hint: "1:1 for any feed", width: 1080, height: 1080 },
  { id: "link", label: "Link", hint: "1.91:1 for X, LinkedIn and Bluesky posts", width: 1200, height: 630 },
  { id: "wide", label: "Wide", hint: "16:9 for slides and wallpapers", width: 1920, height: 1080 },
];

export const pickTheme = (id: string | null) => CARD_THEMES.find((t) => t.id === id) ?? CARD_THEMES[0];
export const pickSize = (id: string | null) => CARD_SIZES.find((z) => z.id === id) ?? CARD_SIZES[0];
