// 20261209175820_women_football_final.sql: Y3 0–0 Y5, Year 5 2–0 on penalties.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261209175820_women_football_final.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("women's football final", () => {
  it("is Y3 0–0 Y5 at full time, Year 5 winning 2–0 on penalties", async () => {
    const { rows } = await db.query<{ status: string; home: number; away: number; hs: number; as: number; hp: number; ap: number; winner: number }>(
      `select f.status::text as status, h.year as home, a.year as away, f.home_score as hs, f.away_score as "as",
              f.home_shootout as hp, f.away_shootout as ap, w.year as winner
       from public.fixtures f join public.events e on e.id = f.event_id and e.slug = 'football-women'
       join public.teams h on h.id = f.home_team_id join public.teams a on a.id = f.away_team_id
       left join public.teams w on w.id = f.winner_team_id where f.stage = 'final'`,
    );
    expect(rows[0]).toEqual({ status: "full_time", home: 3, away: 5, hs: 0, as: 0, hp: 0, ap: 2, winner: 5 });
  });

  it("gives gold to Year 5 and silver to Year 3", async () => {
    const { rows } = await db.query<{ medal: string; year: number }>(
      `select m.medal, t.year from public.event_medals m join public.events e on e.id = m.event_id and e.slug = 'football-women'
       join public.teams t on t.id = m.team_id order by m.place`,
    );
    expect(rows.map((r) => [r.medal, r.year])).toEqual([["gold", 5], ["silver", 3]]);
  });
});
