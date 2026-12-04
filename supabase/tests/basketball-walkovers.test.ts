// 20261204003421_basketball_walkovers_20_0.sql: any basketball walkover left at
// the football default (3) becomes 20–0 for the same team.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261204003421_basketball_walkovers_20_0.sql";
let db: PGlite;
let fixtureId: string;

beforeAll(async () => {
  db = await createTestDb();
  const { rows } = await db.query<{ id: string; away_team_id: string }>(
    `select f.id, f.away_team_id from public.fixtures f
     join public.events e on e.id = f.event_id and e.slug = 'basketball'
     where not exists (select 1 from public.match_events m where m.fixture_id = f.id)
     order by f.kickoff_at limit 1`,
  );
  fixtureId = rows[0].id;
  await db.query(
    `insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
     values ($1, gen_random_uuid(), 'walkover', $2, 'away', 3, now())`,
    [fixtureId, rows[0].away_team_id],
  );
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("basketball walkovers", () => {
  it("turns a 3–0 walkover into 20–0 for the same team, once", async () => {
    const { rows } = await db.query<{ status: string; home_score: number; away_score: number; winner_is_away: boolean; live: number }>(
      `select f.status, f.home_score, f.away_score, f.winner_team_id = f.away_team_id as winner_is_away,
              (select count(*)::int from public.match_events m where m.fixture_id = f.id and m.voided_at is null) as live
       from public.fixtures f where f.id = $1`,
      [fixtureId],
    );
    expect(rows[0]).toEqual({ status: "walkover", home_score: 0, away_score: 20, winner_is_away: true, live: 1 });
  });
});
