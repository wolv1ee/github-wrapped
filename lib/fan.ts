// The three demo cards fanned out next to the homepage headline (back left, front, back right). Each one
// differs in every way the card picker allows, plus a different sample year, so they never look like copies.
// They're drawn once at build time (app/fan/[id]/route.ts) and saved as small WebP files, so the homepage
// never waits for a card to be drawn.
export type FanCard = {
  id: string;
  squares: string;
  color: string; // background, without "#"
  bg: string; // style
  size: "story" | "post" | "square";
  yearsBack: number; // how far before the sample year
  height: number; // relative height, so a tall story and a short square look about as big as the post
};

export const FAN: FanCard[] = [
  { id: "pink-story", squares: "grape", color: "ff7eb6", bg: "glow", size: "story", yearsBack: 2, height: 1.12 },
  { id: "dark-post", squares: "green", color: "0d1117", bg: "squares", size: "post", yearsBack: 0, height: 1 },
  { id: "yellow-square", squares: "ocean", color: "f5b82e", bg: "dots", size: "square", yearsBack: 1, height: 0.8 },
];

export const FAN_PIXELS = { story: [1080, 1920], post: [1080, 1350], square: [1080, 1080] } as const;

/** Width the prebuilt WebP files are saved at: about twice the largest size they are shown at. */
export const FAN_WIDTH = 720;

/** The full sample year the homepage uses (last year, so all twelve months have data). */
export const sampleYear = (now = new Date()) => now.getUTCFullYear() - 1;
