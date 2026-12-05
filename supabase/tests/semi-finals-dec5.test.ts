// 20261205231032_semi_finals_dec5.sql: volleyball, basketball and handball semi-finals.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261205231032_semi_finals_dec5.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
}, 180_000);

afterAll(async () => {
  await db?.close();
});

type Row = { status: string; home: number | null; away: number | null; hs: number | null; as: number | null; winner: number | null; hp: number | null; ap: number | null };
const fixture = async (event: string, stage: string) =>
  (
    await db.query<Row>(
      `select f.status::text as status, h.year as home, a.year as away, f.home_score as hs, f.away_score as "as",
              w.year as winner, f.home_shootout as hp, f.away_shootout as ap
       from public.fixtures f join public.events e on e.id = f.event_id and e.slug = $1
       left join public.teams h on h.id = f.home_team_id left join public.teams a on a.id = f.away_team_id
       left join public.teams w on w.id = f.winner_team_id where f.stage = $2 order by f.kickoff_at limit 1`,
      [event, stage],
    )
  ).rows[0];

const teams = async (event: string, stage: string) => {
  const f = await fixture(event, stage);
  return [f.home, f.away];
};

describe("semi-finals 5 Dec", () => {
  it("volleyball: SF A teams only, Y5 2–0 Y3, final and third place filled", async () => {
    expect(await fixture("volleyball", "semi_final_a")).toMatchObject({ status: "scheduled", home: 4, away: 2 });
    expect(await fixture("volleyball", "semi_final_b")).toMatchObject({ status: "full_time", home: 5, away: 3, hs: 2, as: 0, winner: 5 });
    const { rows } = await db.query<{ n: number; h: number; a: number }>(
      `select s.set_number as n, s.home_points as h, s.away_points as a from public.fixture_set_scores s
       join public.fixtures f on f.id = s.fixture_id join public.events e on e.id = f.event_id and e.slug = 'volleyball'
       where f.stage = 'semi_final_b' order by s.set_number`,
    );
    expect(rows.map((r) => [r.n, r.h, r.a])).toEqual([[1, 15, 4], [2, 15, 12]]);
    expect(await teams("volleyball", "final")).toEqual([4, 5]);
    expect(await teams("volleyball", "third_place")).toEqual([2, 3]);
  });

  it("basketball: Y5 walkover 20–0, Y3 28–24 Y1, final Y5 v Y3", async () => {
    expect(await fixture("basketball", "semi_final_a")).toMatchObject({ status: "walkover", home: 4, away: 5, hs: 0, as: 20, winner: 5 });
    expect(await fixture("basketball", "semi_final_b")).toMatchObject({ status: "full_time", home: 3, away: 1, hs: 28, as: 24, winner: 3 });
    expect(await teams("basketball", "final")).toEqual([5, 3]);
    expect(await teams("basketball", "third_place")).toEqual([4, 1]);
  });

  it("handball: Y4 5–5 Y3, Y3 through 2–1 on penalties; Y5 walkover 10–0", async () => {
    expect(await fixture("handball", "semi_final_a")).toMatchObject({
      status: "full_time", home: 4, away: 3, hs: 5, as: 5, hp: 1, ap: 2, winner: 3,
    });
    expect(await fixture("handball", "semi_final_b")).toMatchObject({ status: "walkover", home: 2, away: 5, hs: 0, as: 10, winner: 5 });
    expect(await teams("handball", "final")).toEqual([3, 5]);
    expect(await teams("handball", "third_place")).toEqual([4, 2]);
  });
});
