// Vercel's CDN keeps each live response for 15 s, then serves the old copy for
// up to 15 s more while it fetches a new one (was 4 s: raised on 2 Dec to stay
// inside the free plan's CPU allowance). Browsers don't cache it at all,
// so every poll reaches the CDN. See lib/live/live-state.ts.
export const LIVE_CACHE_HEADERS = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "CDN-Cache-Control": "public, s-maxage=15, stale-while-revalidate=15",
  "Vercel-CDN-Cache-Control": "public, s-maxage=15, stale-while-revalidate=15",
};
