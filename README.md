# Year in Review

Live at **https://year-in-review-two.vercel.app**

Sign in with GitHub and see your year of code as a story: contributions, streaks, top languages, top repos, and a coding personality, plus a shareable image card.

Built with Next.js, Auth.js and the GitHub GraphQL API. Stateless: nothing about you is stored.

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

Not affiliated with or endorsed by GitHub.
