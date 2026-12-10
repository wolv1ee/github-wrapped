# Year in Review

Live at **https://year-in-review-two.vercel.app**

Sign in with GitHub and watch your year of code play out as a story: contributions, how you compare with last year, streaks, your busiest day and hour, top languages (with a guessing game), top repos and a coding personality. It ends with a share card you design yourself: pick the colors of the squares, any background color and a style, in sizes for posts, stories and link previews.

Try it without signing in at **https://year-in-review-two.vercel.app/demo**.

- Works on phones and desktops: tap or swipe on a phone, arrow keys on a keyboard.
- Has a generated lo-fi soundtrack (mute with M).
- In January it opens on the year that just ended.

Built with Next.js, Auth.js and the GitHub GraphQL API. Stateless: nothing about you is stored. Read access only (`read:user`); it can't see your code or change anything on GitHub.

## Run locally

```bash
npm install
npx auth secret
```

Create a GitHub OAuth App (Settings > Developer settings > OAuth Apps) with callback `http://localhost:3000/api/auth/callback/github`, then add to `.env.local`:

```
AUTH_GITHUB_ID=...
AUTH_GITHUB_SECRET=...
```

```bash
npm run dev
```

Open http://localhost:3000, or http://localhost:3000/demo to see it with sample data.

To try a production build locally (`npm run build && npm start`), also set `AUTH_TRUST_HOST=true` in `.env.local`.

`npm test` runs the unit tests, including one that draws every share card style with the real renderer.

Not affiliated with or endorsed by GitHub.
