// The app's public name and address, in one place.
// The name avoids GitHub's trademark (the app works *with* GitHub; it isn't GitHub's).
export const SITE_NAME = "Year in Review";

/**
 * The site's host, e.g. "year-in-review-two.vercel.app".
 * Vercel sets VERCEL_PROJECT_PRODUCTION_URL (System Environment Variables) to the production
 * domain, so preview deployments still point people at the real site.
 */
export function siteHost(fallback = "localhost:3000") {
  return process.env.VERCEL_PROJECT_PRODUCTION_URL || fallback;
}

export function siteUrl() {
  const host = siteHost();
  return new URL(host.startsWith("localhost") ? `http://${host}` : `https://${host}`);
}
