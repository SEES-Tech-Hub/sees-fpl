import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { playerPhotoUrl } from "@/lib/fantasy/player-photos";
import { buildChampionsStory, type ChampionsStory, type StoryEvent, type StoryFixture } from "./champions-story";
import { lastGood } from "./last-good";
import { createPublicClient } from "./public-client";
import { liveTags } from "./tags";

// The football champions, for the intro that greets readers and the
// highlights page (/champions/football). Worked out from the recorded
// fixtures and match events (champions-story.ts); nothing is typed in except
// the awards below, which the organisers hand out off the pitch.

export const FOOTBALL_CHAMPIONS = {
  /** The event the champions won. */
  eventSlug: "football-men",
  /** Player of the tournament, named by the organisers (display name in the winning squad). */
  mvp: "Alvin",
  /** The intro greets readers until this moment; then only the banner and page remain. */
  introUntil: "2027-01-31T23:00:00Z",
} as const;

export type FootballChampions = ChampionsStory & { eventName: string; mvp: string | null };

/** The football champions' story, or null until the final is decided. */
export async function getFootballChampions(): Promise<FootballChampions | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 * 7 });
  cacheTag(liveTags.standings);
  return lastGood("footballChampions", load, 300000);
}

async function load(): Promise<FootballChampions | null> {
  const supabase = createPublicClient();
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, name")
    .eq("slug", FOOTBALL_CHAMPIONS.eventSlug)
    .maybeSingle();
  if (eventError) throw new Error(`Couldn't load the football event: ${eventError.message}`);
  if (!event) return null;

  const [fixturesRes, teamsRes] = await Promise.all([
    supabase
      .from("fixtures")
      .select("id, stage, status, kickoff_at, home_team_id, away_team_id, home_score, away_score, home_shootout, away_shootout, winner_team_id")
      .eq("event_id", event.id),
    supabase.from("teams").select("id, year"),
  ]);
  if (fixturesRes.error) throw new Error(`Couldn't load the football fixtures: ${fixturesRes.error.message}`);
  if (teamsRes.error) throw new Error(`Couldn't load the teams: ${teamsRes.error.message}`);
  const year = new Map(teamsRes.data.map((t) => [t.id, t.year]));

  const fixtures: StoryFixture[] = fixturesRes.data.map((f) => ({
    id: f.id,
    stage: f.stage,
    status: f.status,
    kickoffAt: f.kickoff_at ?? "",
    homeTeamId: f.home_team_id,
    awayTeamId: f.away_team_id,
    homeYear: f.home_team_id ? (year.get(f.home_team_id) ?? null) : null,
    awayYear: f.away_team_id ? (year.get(f.away_team_id) ?? null) : null,
    homeScore: f.home_score,
    awayScore: f.away_score,
    homeShootout: f.home_shootout,
    awayShootout: f.away_shootout,
    winnerTeamId: f.winner_team_id,
  }));
  const final = fixtures.find((f) => f.stage === "final" && f.winnerTeamId && (f.status === "full_time" || f.status === "walkover"));
  if (!final?.winnerTeamId) return null;
  const teamId = final.winnerTeamId;
  const theirs = fixtures.filter((f) => f.homeTeamId === teamId || f.awayTeamId === teamId).map((f) => f.id);

  const [eventsRes, squadRes] = await Promise.all([
    supabase
      .from("match_timeline")
      .select("fixture_id, type, team_id, player_id, player_name, other_player_name, is_penalty, is_own_goal, scored, minute")
      .in("fixture_id", theirs)
      .in("type", ["goal", "shootout_kick", "man_of_the_match"])
      .order("occurred_at", { ascending: true })
      .order("id", { ascending: true }),
    supabase.from("players").select("id, display_name, position, status").eq("team_id", teamId),
  ]);
  if (eventsRes.error) throw new Error(`Couldn't load the champions' matches: ${eventsRes.error.message}`);
  if (squadRes.error) throw new Error(`Couldn't load the champions' squad: ${squadRes.error.message}`);

  const events: StoryEvent[] = eventsRes.data.flatMap((e) =>
    e.fixture_id && e.type
      ? [{
          fixtureId: e.fixture_id,
          type: e.type,
          teamId: e.team_id,
          playerId: e.player_id,
          playerName: e.player_name,
          otherPlayerName: e.other_player_name,
          isPenalty: e.is_penalty ?? false,
          isOwnGoal: e.is_own_goal ?? false,
          scored: e.scored,
          minute: e.minute,
        }]
      : [],
  );
  const squad = squadRes.data
    .filter((p) => p.status !== "left")
    .map((p) => ({ id: p.id, name: p.display_name, position: p.position, photoUrl: playerPhotoUrl(p.id) }))
    .sort((a, b) => Number(!!b.photoUrl) - Number(!!a.photoUrl) || a.name.localeCompare(b.name));

  const story = buildChampionsStory({ fixtures, events, squad });
  if (!story) return null;
  const mvp = squad.some((p) => p.name === FOOTBALL_CHAMPIONS.mvp) ? FOOTBALL_CHAMPIONS.mvp : null;
  return { ...story, eventName: event.name, mvp };
}
