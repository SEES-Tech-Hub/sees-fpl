// 20261203063514_volleyball_y5_y1_y2_y3.sql: a sets walkover and a 2–0 entered
// as set totals, on the festival schedule's volleyball fixtures.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261203063514_volleyball_y5_y1_y2_y3.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await rerunMigration(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

async function fixture(a: number, b: number) {
  const { rows } = await db.query<{ status: string; home_score: number; away_score: number; winner_year: number; home_year: number; events: number }>(
    `select f.status, f.home_score, f.away_score, w.year as winner_year, h.year as home_year,
            (select count(*)::int from public.match_events e where e.fixture_id = f.id and e.voided_at is null) as events
     from public.fixtures f
     join public.events ev on ev.id = f.event_id and ev.slug = 'volleyball'
     join public.teams h on h.id = f.home_team_id
     join public.teams a on a.id = f.away_team_id
     left join public.teams w on w.id = f.winner_team_id
     where f.stage = 'group' and ((h.year = $1 and a.year = $2) or (h.year = $2 and a.year = $1))`,
    [a, b],
  );
  return rows[0];
}

describe("volleyball 3 Dec", () => {
  it("gives Year 5 the walkover over Year 1, 2–0 in sets", async () => {
    const f = await fixture(1, 5);
    expect(f.status).toBe("walkover");
    expect(f.winner_year).toBe(5);
    expect(f.home_year === 5 ? [f.home_score, f.away_score] : [f.away_score, f.home_score]).toEqual([2, 0]);
    expect(f.events).toBe(1);
  });

  it("finishes Year 2 v Year 3 at 2–0 with both sets, once even when run twice", async () => {
    const f = await fixture(2, 3);
    expect(f.status).toBe("full_time");
    expect(f.winner_year).toBe(2);
    expect(f.home_year === 2 ? [f.home_score, f.away_score] : [f.away_score, f.home_score]).toEqual([2, 0]);
    expect(f.events).toBe(6);
    const { rows } = await db.query<{ set_number: number; home_points: number; away_points: number }>(
      `select s.set_number, s.home_points, s.away_points from public.fixture_set_scores s
       join public.fixtures f on f.id = s.fixture_id
       join public.events ev on ev.id = f.event_id and ev.slug = 'volleyball'
       join public.teams h on h.id = f.home_team_id and h.year = 2
       order by s.set_number`,
    );
    expect(rows.map((r) => [r.set_number, r.home_points, r.away_points])).toEqual([[1, 15, 7], [2, 15, 13]]);
  });
});
