import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { FantasyRules, PlayerPosition } from "@/lib/fantasy/engine-types";
import { playerPhotoUrl } from "@/lib/fantasy/player-photos";
import { calculatePlayerPoints } from "@/lib/fantasy/scoring";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { pickHodXi, type HodXi, type XiCandidate } from "./hod-xi-pick";
import { lastGood } from "./last-good";
import { createPublicClient } from "./public-client";
import { toPlayerMatchStats } from "./stats-rows";
import { liveTags } from "./tags";

// The SEES HOD XI (home button, reveal and /hod-xi). Every finished match of
// the men's football, knockouts included, scored one match at a time with the
// live fantasy rules; then the best in each position (hod-xi-pick.ts).

export const HOD_XI = {
  eventSlug: "football-men",
  formation: { GK: 1, DEF: 4, MID: 3, FWD: 3 } satisfies Record<PlayerPosition, number>,
  /** Dead heats the organisers settled, by display name, with their reason. */
  preferred: { Micheal: "he reached the final" } as Record<string, string>,
} as const;

/** The XI, or null until any football has been played. */
export async function getHodXi(): Promise<HodXi | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 * 7 });
  cacheTag(liveTags.standings);
  return lastGood("hodXi", load, 300000);
}

async function load(): Promise<HodXi | null> {
  const supabase = createPublicClient();
  const { data: event, error: eventError } = await supabase.from("events").select("id").eq("slug", HOD_XI.eventSlug).maybeSingle();
  if (eventError) throw new Error(`Couldn't load the football event: ${eventError.message}`);
  if (!event) return null;

  const [rulesRes, playersRes, statsRes] = await Promise.all([
    supabase.from("fantasy_rules").select("*").eq("id", 1).single(),
    supabase.from("players").select("id, display_name, position, status, team:teams!players_team_id_fkey ( year )"),
    fetchAll((from, to) =>
      supabase.from("player_match_stats").select("*").eq("event_id", event.id).order("fixture_id").order("player_id").range(from, to),
    ),
  ]);
  if (rulesRes.error) throw new Error(`Couldn't load the fantasy rules: ${rulesRes.error.message}`);
  if (playersRes.error) throw new Error(`Couldn't load the players: ${playersRes.error.message}`);
  if (statsRes.error) throw new Error(`Couldn't load player match stats: ${statsRes.error.message}`);
  const rules = rulesRes.data as unknown as FantasyRules;

  const totals = new Map<string, { points: number; goals: number; assists: number }>();
  const positionOf = new Map(playersRes.data.map((p) => [p.id, p.position]));
  for (const row of statsRes.data) {
    const s = toPlayerMatchStats(row);
    if (!s || !s.fixtureFinished) continue;
    const position = positionOf.get(s.playerId);
    if (!position) continue;
    const t = totals.get(s.playerId) ?? { points: 0, goals: 0, assists: 0 };
    t.points += calculatePlayerPoints(position, s, rules).points;
    t.goals += s.goals;
    t.assists += s.assists;
    totals.set(s.playerId, t);
  }
  if (totals.size === 0) return null;

  const candidates: XiCandidate[] = playersRes.data.flatMap((p) => {
    const t = totals.get(p.id);
    const year = p.team?.year;
    if (!t || !year || p.status === "left") return [];
    return [{ id: p.id, name: p.display_name, year, position: p.position, photoUrl: playerPhotoUrl(p.id), ...t }];
  });
  return pickHodXi(candidates, HOD_XI.formation, HOD_XI.preferred);
}
