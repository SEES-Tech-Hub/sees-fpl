// 20261208115040_handball_final_swimming.sql: handball final and third place, swimming 25m medals.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261208115040_handball_final_swimming.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await rerunMigration(db, "20261205231032_semi_finals_dec5.sql");
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
}, 180_000);

afterAll(async () => {
  await db?.close();
});

const fixture = async (stage: string) =>
  (
    await db.query<{ status: string; home: number; away: number; hs: number; as: number; winner: number }>(
      `select f.status::text as status, h.year as home, a.year as away, f.home_score as hs, f.away_score as "as", w.year as winner
       from public.fixtures f join public.events e on e.id = f.event_id and e.slug = 'handball'
       join public.teams h on h.id = f.home_team_id join public.teams a on a.id = f.away_team_id
       left join public.teams w on w.id = f.winner_team_id where f.stage = $1`,
      [stage],
    )
  ).rows[0];

const medals = async (slug: string) =>
  (
    await db.query<{ medal: string; year: number; athlete: string | null }>(
      `select m.medal, t.year, m.athlete_name as athlete from public.event_medals m
       join public.events e on e.id = m.event_id and e.slug = $1 join public.teams t on t.id = m.team_id
       order by m.place`,
      [slug],
    )
  ).rows.map((r) => [r.medal, r.year, r.athlete]);

describe("handball final and swimming", () => {
  it("third place is a Year 4 walkover, the final Y3 5–8 Y5", async () => {
    expect(await fixture("third_place")).toEqual({ status: "walkover", home: 4, away: 2, hs: 10, as: 0, winner: 4 });
    expect(await fixture("final")).toEqual({ status: "full_time", home: 3, away: 5, hs: 5, as: 8, winner: 5 });
  });

  it("gives handball gold Y5, silver Y3, bronze Y4", async () => {
    expect(await medals("handball")).toEqual([["gold", 5, null], ["silver", 3, null], ["bronze", 4, null]]);
  });

  it("gives the 25m freestyle medals with the swimmers' names", async () => {
    expect(await medals("swimming-female-25m-freestyle")).toEqual([["gold", 5, "Aminat"], ["silver", 4, "Oyindamola"]]);
    expect(await medals("swimming-male-25m-freestyle")).toEqual([
      ["gold", 4, "Gospel"],
      ["silver", 1, "Emmanuel"],
      ["bronze", 5, "Tito"],
    ]);
  });
});
