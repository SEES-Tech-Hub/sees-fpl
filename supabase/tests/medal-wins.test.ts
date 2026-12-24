// The championship's "where each year's medals came from" must add up to the
// medal table, medal for medal. Both read event_medals; this checks the app's
// join (lib/live/medal-wins.ts) against the medal_table view on a database
// with every migration applied, with medals from official placings (the
// migrations' own results) and from a race where one year wins two medals.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { medalWinsByTeam } from "@/lib/live/medal-wins";
import { toMedalRow } from "@/lib/live/results-rows";
import type { Tables } from "@/lib/supabase/types";
import { createTestDb } from "./db";

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  // A 100m final: Year 3 first and third, Year 1 second.
  await db.exec(`
    do $$
    declare v_fixture uuid;
    begin
      select f.id into v_fixture from public.fixtures f join public.events e on e.id = f.event_id
      where e.slug = 'athletics-100m' and f.stage = 'final';
      -- The race decides it here, not the organisers' placings.
      delete from public.event_placings where event_id = (select event_id from public.fixtures where id = v_fixture);
      update public.fixtures set status = 'full_time' where id = v_fixture;
      insert into public.race_entries (fixture_id, team_id, athlete_name, outcome, position)
      select v_fixture, t.id, a.name, 'finished', a.pos
      from (values (3, 'Seun', 1), (1, 'Ada', 2), (3, 'Kemi', 3), (5, 'Tolu', 4)) as a(year, name, pos)
      join public.teams t on t.year = a.year;
    end $$;
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

async function catalogue() {
  const { rows } = await db.query<{ slug: string; name: string; sort_order: number; events: { id: string; name: string }[] }>(`
    select s.slug, s.name, s.sort_order,
           coalesce(json_agg(json_build_object('id', e.id, 'name', e.name)) filter (where e.id is not null), '[]') as events
    from public.sports s left join public.events e on e.sport_id = s.id
    group by s.id order by s.sort_order`);
  return rows.map((r) => ({ slug: r.slug, name: r.name, sortOrder: r.sort_order, events: r.events }));
}

describe("medal wins", () => {
  it("matches the medal table for every year and colour", async () => {
    const medals = (await db.query<Tables<"event_medals">>("select * from public.event_medals")).rows;
    const wins = medalWinsByTeam(medals.map(toMedalRow).filter((m) => m !== null), await catalogue());
    const table = (await db.query<{ team_id: string; gold: number; silver: number; bronze: number }>("select team_id, gold, silver, bronze from public.medal_table")).rows;

    expect(medals.length).toBeGreaterThan(9); // the placings already in the migrations, plus the race
    for (const row of table) {
      const mine = wins[row.team_id] ?? [];
      expect({ gold: mine.filter((w) => w.medal === "gold").length, silver: mine.filter((w) => w.medal === "silver").length, bronze: mine.filter((w) => w.medal === "bronze").length }).toEqual({
        gold: row.gold,
        silver: row.silver,
        bronze: row.bronze,
      });
    }
  });

  it("names the sport and the athlete", async () => {
    const medals = (await db.query<Tables<"event_medals">>("select * from public.event_medals")).rows;
    const wins = medalWinsByTeam(medals.map(toMedalRow).filter((m) => m !== null), await catalogue());
    const { rows } = await db.query<{ id: string }>("select id from public.teams where year = 3");
    const year3 = wins[rows[0].id].map((w) => `${w.medal} ${w.label}${w.athleteName ? ` (${w.athleteName})` : ""}`);
    expect(year3).toContain("gold Athletics · 100m (men) (Seun)");
    expect(year3).toContain("bronze Athletics · 100m (men) (Kemi)");
    expect(year3).toContain("bronze Board Games · Connect Four");
    expect(wins[rows[0].id].every((w) => w.sportSlug !== null)).toBe(true);
  });
});
