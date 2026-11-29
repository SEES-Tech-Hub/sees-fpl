import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { medalWinsByTeam } from "./medal-wins";
import { getSports } from "./public-pages";
import { getAllMedals, getChampionshipProgress, getMedalTable } from "./results";
import { liveTags } from "./tags";

// The medal table and the championship progress, as the home and
// championship pages show them: the same for everyone, so read once into the
// shared cache (every server instance uses the same copy) instead of on every
// visit. They refresh once a minute and when a result or a correction lands
// (liveTags.standings).

export async function sharedMedalTable() {
  "use cache: remote";
  cacheLife({ stale: 60, revalidate: 60, expire: 600 });
  cacheTag(liveTags.standings);
  return getMedalTable();
}

/**
 * Each year's medals and the sport each came from (the championship page's
 * medal table, opened up). Same lifetime and tag as the medal table, so the
 * two refresh together; both are read from event_medals, so they agree.
 */
export async function sharedMedalWins() {
  "use cache: remote";
  cacheLife({ stale: 60, revalidate: 60, expire: 600 });
  cacheTag(liveTags.standings);
  const [medals, sports] = await Promise.all([getAllMedals(), getSports()]);
  return medalWinsByTeam(medals, sports);
}

export async function sharedChampionshipProgress() {
  "use cache: remote";
  cacheLife({ stale: 60, revalidate: 60, expire: 600 });
  cacheTag(liveTags.standings);
  return getChampionshipProgress();
}
