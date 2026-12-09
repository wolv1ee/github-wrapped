# GitHub Wrapped

Users sign in with GitHub and get a Spotify Wrapped style story of their year: total contributions, contribution calendar, breakdown, longest streak, best weekday, top languages, top repos, a "coding personality", and a shareable PNG card.

## Stack
- Next.js 16 (App Router, TypeScript 5), React 19
- Auth.js v5 (`next-auth@beta`), GitHub provider, scope `read:user` only
- GitHub GraphQL API (`contributionsCollection`, max 1 year per query)
- `next/og` (Satori) for the share card
- Plain CSS in `app/globals.css`, no Tailwind, no animation library
- Font: Bricolage Grotesque via Fontsource (self-hosted, open source)
- Target host: Vercel free tier

## Layout
- `auth.ts` Auth.js config. GitHub token goes into the encrypted JWT cookie only, never into the session object.
- `lib/github.ts` GraphQL query, `fetchYear`, `getGitHubToken` (reads token from cookie server-side), `parseYear`
- `lib/stats.ts` pure functions turning the raw response into `Stats` (streaks, levels, languages, persona)
- `lib/demo.ts` seeded fake data for `/demo`
- `components/Story.tsx` client component, tap/arrow-key slide navigation
- `app/page.tsx` landing, `app/wrapped/page.tsx` real data, `app/demo/page.tsx` demo
- `app/api/card/route.tsx` 1080x1350 PNG share card (`?year=2026`, `&demo=1` for demo)

## Rules for this project
- Stateless: no database, nothing about users is stored.
- Never send the GitHub token to the client.
- Free and open-source tools only.
- No em dashes in UI copy. Sentence case, plain words.
- Respect `prefers-reduced-motion`. Keep the calendar fill-in as the one big animation.
- Owner is on Windows: give PowerShell commands.

## Running
1. `npm install`
2. Create a GitHub OAuth App: callback `http://localhost:3000/api/auth/callback/github`
3. `npx auth secret`, then add `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` to `.env.local`
4. `npm run dev`, open http://localhost:3000 (or /demo without login)

## Status / next ideas
- Done: login, stats, 9 slides, share card, demo mode. `npm run build` passes.
- Next: peak coding hour (needs commit timestamps, extra API calls), deploy to Vercel with a production OAuth app, Open Graph meta image for the landing page.
- Known: private contributions only count if the user enabled them on their GitHub profile; private repo names are hidden.
