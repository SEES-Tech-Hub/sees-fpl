// 20261204204200_volleyball_best_loser_y3_y1.sql: Y3 2–0 Y1 in the best-loser match.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261204204200_volleyball_best_loser_y3_y1.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await rerunMigration(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

const fixture = async (stage: string) =>
  (
    await db.query<{ status: string; home: number | null; away: number | null; hs: number | null; as: number | null; winner: number | null }>(
      `select f.status::text as status, h.year as home, a.year as away, f.home_score as hs, f.away_score as "as", w.year as winner
       from public.fixtures f join public.events e on e.id = f.event_id and e.slug = 'volleyball'
       left join public.teams h on h.id = f.home_team_id left join public.teams a on a.id = f.away_team_id
       left join public.teams w on w.id = f.winner_team_id where f.stage = $1`,
      [stage],
    )
  ).rows[0];

describe("volleyball best loser", () => {
  it("is Y3 2–0 Y1 with both sets, and Year 3 goes to semi-final B", async () => {
    expect(await fixture("best_loser")).toEqual({ status: "full_time", home: 3, away: 1, hs: 2, as: 0, winner: 3 });
    expect((await fixture("semi_final_b")).away).toBe(3);
    const { rows } = await db.query<{ n: number; h: number; a: number }>(
      `select s.set_number as n, s.home_points as h, s.away_points as a from public.fixture_set_scores s
       join public.fixtures f on f.id = s.fixture_id join public.events e on e.id = f.event_id and e.slug = 'volleyball'
       where f.stage = 'best_loser' order by s.set_number`,
    );
    expect(rows.map((r) => [r.n, r.h, r.a])).toEqual([[1, 15, 9], [2, 15, 10]]);
  });
});
