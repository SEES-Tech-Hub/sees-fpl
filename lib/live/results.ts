import "server-only";
import { cache } from "react";
import { isUuid } from "./commands";
import { createPublicClient } from "./public-client";
import { mapRows } from "./stats-rows";
import {
  compareRaceResults,
  toEventStandingRow,
  toMedalRow,
  toMedalTableRow,
  toRaceResultRow,
  toSetScore,
} from "./results-rows";
import type { EventStandingRow, MedalRow, MedalTableRow, RaceResultRow, SetScore } from "./types";
import { countEvents, type ChampionshipProgress } from "./race";
import type { ChampionshipRules } from "./championship-rules";

// Live scores: results for every format except football's own table, and the
// overall championship. Worked out in the database when read (views in
// 20261123065000_live_phase3_formats.sql), so a point, a void or a published
// race shows on the next read. Not cached on the server, like queries.ts;
// React's cache() shares one result per request.
//
// Keeping pages live: points and sets update fixtures (subscribeToFixture),
// and race results update race_entries (subscribeToRace in realtime.ts).

function queryFailed(what: string, error: { message: string }): never {
  throw new Error(`Couldn't load ${what}: ${error.message}`);
}

/** The score of every set in a sets match (volleyball, badminton, ...), set 1 first. */
export const getSetScores = cache(async (fixtureId: string): Promise<SetScore[]> => {
  if (!isUuid(fixtureId)) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("fixture_set_scores")
    .select("*")
    .eq("fixture_id", fixtureId)
    .order("set_number", { ascending: true });
  if (error) queryFailed("set scores", error);
  return mapRows(data, toSetScore);
});

/**
 * A group table for any sport except football (use getFootballStandings for
 * football). Points, then head-to-head, then score difference, then score for.
 */
export const getEventStandings = cache(async (eventId: string): Promise<EventStandingRow[]> => {
  if (!isUuid(eventId)) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("event_standings")
    .select("*")
    .eq("event_id", eventId)
    .order("position", { ascending: true })
    .order("team_year", { ascending: true });
  if (error) queryFailed("the group table", error);
  return mapRows(data, toEventStandingRow);
});

/** A race's entrants in finishing order. The public sees results once the race is published. */
export const getRaceResults = cache(async (fixtureId: string): Promise<RaceResultRow[]> => {
  if (!isUuid(fixtureId)) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase.from("race_results").select("*").eq("fixture_id", fixtureId);
  if (error) queryFailed("race results", error);
  return mapRows(data, toRaceResultRow).sort(compareRaceResults);
});

/** Gold, silver and bronze for one event (empty until its final is decided). */
export const getEventMedals = cache(async (eventId: string): Promise<MedalRow[]> => {
  if (!isUuid(eventId)) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("event_medals")
    .select("*")
    .eq("event_id", eventId)
    .order("place", { ascending: true });
  if (error) queryFailed("medals", error);
  return mapRows(data, toMedalRow);
});

/**
 * Every medal won so far, from the same view the medal table counts
 * (event_medals), so each year's list always adds up to its row there.
 */
export const getAllMedals = cache(async (): Promise<MedalRow[]> => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("event_medals")
    .select("event_id, fixture_id, medal, place, team_id, athlete_name")
    .order("place", { ascending: true });
  if (error) queryFailed("medals", error);
  return mapRows(data, toMedalRow);
});

/** The overall championship: every year, ranked by the admin's setting (medals or points). */
export const getMedalTable = cache(async (): Promise<MedalTableRow[]> => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("medal_table")
    .select("*")
    .order("position", { ascending: true })
    .order("team_year", { ascending: true });
  if (error) queryFailed("the medal table", error);
  return mapRows(data, toMedalTableRow);
});

/**
 * How the championship is scored, for the championship page's explainer.
 * Null if it can't be read (for example before the multiplier column exists),
 * so the page still shows everything else.
 */
export const getChampionshipRules = cache(async (): Promise<ChampionshipRules | null> => {
  const supabase = createPublicClient();
  const [settings, sports] = await Promise.all([
    supabase.from("championship_settings").select("rank_by, gold_points, silver_points, bronze_points").maybeSingle(),
    supabase.from("sports").select("slug, name, championship_multiplier").gt("championship_multiplier", 1),
  ]);
  if (settings.error || sports.error || !settings.data) return null;
  const s = settings.data;
  return {
    rankBy: s.rank_by === "points" ? "points" : "medals",
    points: { gold: s.gold_points, silver: s.silver_points, bronze: s.bronze_points },
    multipliers: Object.fromEntries((sports.data ?? []).map((x) => [x.slug, { name: x.name, multiplier: x.championship_multiplier }])),
  };
});

/** How far the festival has got: events decided out of all, and its first and last match. */
export const getChampionshipProgress = cache(async (): Promise<ChampionshipProgress> => {
  const supabase = createPublicClient();
  const [golds, events, first, last] = await Promise.all([
    supabase.from("event_medals").select("event_id").eq("place", 1),
    supabase.from("events").select("id, fixtures ( status )"),
    supabase.from("fixtures").select("kickoff_at").not("kickoff_at", "is", null).order("kickoff_at", { ascending: true }).limit(1),
    supabase.from("fixtures").select("kickoff_at").not("kickoff_at", "is", null).order("kickoff_at", { ascending: false }).limit(1),
  ]);
  if (golds.error) queryFailed("medals", golds.error);
  if (events.error) queryFailed("events", events.error);
  const counts = countEvents(
    (events.data ?? []).map((e) => ({ id: e.id, fixtureStatuses: (e.fixtures ?? []).map((f) => f.status) })),
    (golds.data ?? []).flatMap((g) => (g.event_id ? [g.event_id] : [])),
  );
  return {
    ...counts,
    firstAt: first.data?.[0]?.kickoff_at ?? null,
    lastAt: last.data?.[0]?.kickoff_at ?? null,
  };
});
