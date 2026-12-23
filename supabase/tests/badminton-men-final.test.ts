// 20261205065617_badminton_men_final.sql: Y4 2–0 Y3 (15–10, 15–8); gold Y4, silver Y3, bronze Y5.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyMigrationsAfter, createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261205065617_badminton_men_final.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb(MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
  await applyMigrationsAfter(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("badminton (men) final", () => {
  it("is Y4 2–0 Y3 with both sets, once", async () => {
    const { rows } = await db.query<{ s: string }>(
      `select f.status::text || ' Y' || h.year || ' ' || f.home_score || '-' || f.away_score || ' Y' || a.year || ' won by Y' || w.year as s
       from public.fixtures f join public.events e on e.id = f.event_id and e.slug = 'badminton-men'
       join public.teams h on h.id = f.home_team_id join public.teams a on a.id = f.away_team_id
       join public.teams w on w.id = f.winner_team_id where f.stage = 'final'`,
    );
    expect(rows.map((r) => r.s)).toEqual(["full_time Y4 2-0 Y3 won by Y4"]);
    const sets = await db.query<{ n: number; h: number; a: number }>(
      `select s.set_number as n, s.home_points as h, s.away_points as a from public.fixture_set_scores s
       join public.fixtures f on f.id = s.fixture_id join public.events e on e.id = f.event_id and e.slug = 'badminton-men'
       where f.stage = 'final' order by s.set_number`,
    );
    expect(sets.rows.map((r) => [r.n, r.h, r.a])).toEqual([[1, 15, 10], [2, 15, 8]]);
  });

  it("gives gold Y4, silver Y3, bronze Y5", async () => {
    const { rows } = await db.query<{ medal: string; year: number }>(
      `select m.medal::text as medal, t.year from public.event_medals m join public.teams t on t.id = m.team_id
       join public.events e on e.id = m.event_id and e.slug = 'badminton-men' order by m.place`,
    );
    expect(rows).toEqual([{ medal: "gold", year: 4 }, { medal: "silver", year: 3 }, { medal: "bronze", year: 5 }]);
  });
});
