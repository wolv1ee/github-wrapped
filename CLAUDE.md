# Year in Review (repo: github-wrapped)

Live: https://year-in-review-two.vercel.app (Vercel project `year-in-review`, deploys on push to `main`).

Users sign in with GitHub and get a story of their year, styled like GitHub's own dark UI: total contributions, contribution calendar, breakdown, longest streak, best weekday, top languages, top repos, a "coding personality", and a shareable PNG card.

## Stack
- Next.js 16 (App Router, TypeScript 5), React 19
- Auth.js v5 (`next-auth@beta`), GitHub provider, scope `read:user` only
- GitHub GraphQL API (`contributionsCollection`, max 1 year per query)
- `next/og` (Satori) for the share card
- Plain CSS in `app/globals.css`, no Tailwind, no animation library
- Design: GitHub dark palette (Primer tokens as CSS variables in `globals.css`), contribution green scale, `@primer/octicons-react` icons (MIT)
- Fonts: Mona Sans (UI and display, wide `font-stretch` for headlines) and Monaspace Neon (handles, repo names) via Fontsource, both OFL. The share card uses Mona Sans only: Satori can't parse Monaspace's GSUB tables.
- Target host: Vercel free tier

## Layout
- `auth.ts` Auth.js config. GitHub token goes into the encrypted JWT cookie only, never into the session object.
- `lib/github.ts` GraphQL queries: `fetchWrapped` (year + best-effort extras: last year's total over the same stretch, commit times from up to 10 public repos; GitHub returns those in UTC, so hours are bucketed in the browser), `fetchYear`, `getGitHubToken` (reads token from cookie server-side), `parseYear`
- `lib/stats.ts` pure functions turning the raw response into `Stats` (streaks, levels, languages, persona)
- `lib/demo.ts` seeded fake data for `/demo`
- `components/Story.tsx` client component, tap/arrow-key slide navigation
- `lib/sound.ts` generative soundtrack (Web Audio API, no audio files): 4-bar lo-fi loop, per-slide `energy` 0-3 adds layers, sound effects timed to the animations. Starts on first tap/keypress, mute button + M key, choice saved in localStorage (`gw-sound`), pauses when the tab is hidden.
- `lib/site.ts` app name and public host (`VERCEL_PROJECT_PRODUCTION_URL`); `lib/fonts.ts` Mona Sans for server-drawn images
- `app/opengraph-image.tsx` 1200x630 link preview, built at build time from demo data
- `app/api/stats/route.ts` signed-in user's `Stats` as JSON; `components/WrappedClient.tsx` loads it (loading/error screens) and caches it per tab for 10 min via `lib/cache.ts` (sessionStorage, cleared on sign out)
- `components/Graph.tsx` GitHub-style contribution graph (month labels, legend), used on landing and the totals slide
- `app/page.tsx` landing, `app/wrapped/page.tsx` real data, `app/demo/page.tsx` demo, `app/privacy/page.tsx` privacy policy, `app/cookies/page.tsx` cookie policy with accept/reject controls
- Cookie consent: `lib/consent.ts` reads the `gw-consent` cookie (180 days, set in `app/actions.ts`), `components/CookieChoice.tsx` has the banner (in the root layout) and the settings. Sign in only starts after Accept; Reject signs out and clears the tab's stats. Keep the cookie table on `/cookies` in sync with `auth.ts`.
- `lib/card.ts` share card designs (dark, dimmed, light, halloween, ocean, grape) and sizes (post, story, square, link, wide), used by the card route and the card slide
- `app/api/card/route.tsx` share card, `size=post|story|square|link|wide` (`format=story` still works) and `theme=` from `lib/card.ts`. Post, story and square use the tall layout; link and wide use a landscape one. GET draws the demo only; POST draws the signed-in user's card from the stats in their browser (login must match the session, body size/shape checked, avatars only fetched from GitHub hosts). `&tz=` viewer time zone for the peak hour, validated with `safeTimeZone`: vs-last-year badge, tags (personality, coding clock, languages, repos), 6-stat grid. Keep the privacy page's list of what the card shows in sync.

## Rules for this project
- Stateless: no database, nothing about users is stored server-side. The browser keeps stats per tab for 10 minutes. Vercel Web Analytics counts page views (no cookies); keep the privacy page in sync with any data change.
- Never send the GitHub token to the client.
- Free and open-source tools only.
- No em dashes in UI copy. Sentence case, plain words.
- Slides read as one story in second person, past tense ("So far this year" for the current year). Lines that describe the data (like "it built up") must be computed from it, not assumed.
- Motion: CSS only (plus small rAF count-up/decode helpers in `Story.tsx`), no animation library. Every slide's lines rise in order (direction-aware), and each slide gets one motion tied to what it says. Respect `prefers-reduced-motion`: the global CSS rule stops all animation and the JS helpers check it too. Anything random must be seeded (server and client must render the same).
- Owner is on macOS: give zsh commands.
- The product name is `SITE_NAME` in `lib/site.ts` ("Year in Review"); never put "GitHub" in the product name (trademark). Look like GitHub, never like GitHub itself: no Invertocat/Octocat or GitHub logos, keep the "Not affiliated with GitHub" lines.
- If auth or data handling changes, update `app/privacy/page.tsx` to match (it states the 30-day session in `auth.ts`).

## Running
1. `npm install`
2. Create a GitHub OAuth App: callback `http://localhost:3000/api/auth/callback/github`
3. `npx auth secret`, then add `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` to `.env.local`
4. `npm run dev`, open http://localhost:3000 (or /demo without login)
5. `npm test` runs the unit tests in `tests/` (Node's built-in runner, no extra dependencies). Add a test whenever a slide line or card value is computed from data.

## Status / next ideas
- Done: login, stats, story-style slides (up to 14: intro, total, compared with last year, how the year unfolded, breakdown, streak, weekday, peak hour, language count, guess + reveal, repos, personality, summary), share card in 6 designs and 5 sizes (picked on a last "Make it yours" slide with a live preview), close button and Esc to go home, watch again, cookie banner and policy, demo mode, privacy page, security headers, GitHub-style redesign. `npm run build` passes.
- Before launch: set `CONTACT` in `app/privacy/page.tsx`.
- Next: deploy to Vercel with a production OAuth app, Open Graph meta image for the landing page.
- Known: private contributions only count if the user enabled them on their GitHub profile; private repo names are hidden.
