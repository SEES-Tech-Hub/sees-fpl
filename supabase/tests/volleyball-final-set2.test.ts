// 20261208184402_volleyball_final_set2.sql: set 2 of the final becomes 25–20.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261208184402_volleyball_final_set2.sql";
const F = "c44a5be2-e6fa-40f4-8478-f32764da7c66";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  // The final as recorded on the console: 25–23, then 22–20.
  await db.exec("set session_replication_role = replica;");
  await db.exec(`
    insert into public.fixtures (id, event_id, stage, kickoff_at, home_team_id, away_team_id)
    values ('${F}', (select id from public.events where slug = 'volleyball'), 'final_test', '2026-12-08 16:00+00',
            (select id from public.teams where year = 4), (select id from public.teams where year = 5))
    on conflict (id) do nothing;`);
  await db.exec("set session_replication_role = origin;");
  await db.exec(`
    do $$
    declare
      f uuid := '${F}';
      y4 uuid := (select id from public.teams where year = 4);
      y5 uuid := (select id from public.teams where year = 5);
      t timestamptz := '2026-12-08 16:46+00';
      i int;
    begin
      for i in 1..25 loop insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
        values (f, gen_random_uuid(), 'point', y4, 'home', 1, t + make_interval(secs => i * 10)); end loop;
      for i in 1..23 loop insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
        values (f, gen_random_uuid(), 'point', y5, 'away', 1, t + make_interval(secs => i * 10 + 5)); end loop;
      insert into public.match_events (fixture_id, client_event_id, type, occurred_at) values (f, gen_random_uuid(), 'set_end', t + interval '10 minutes');
      for i in 1..22 loop insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
        values (f, gen_random_uuid(), 'point', y4, 'home', 1, t + interval '12 minutes' + make_interval(secs => i * 10)); end loop;
      for i in 1..20 loop insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
        values (f, gen_random_uuid(), 'point', y5, 'away', 1, t + interval '12 minutes' + make_interval(secs => i * 10 + 5)); end loop;
      insert into public.match_events (fixture_id, client_event_id, type, occurred_at) values (f, gen_random_uuid(), 'set_end', t + interval '20 minutes');
    end $$;`);
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("volleyball final set 2", () => {
  it("reads 25–23, 25–20, still Y4 2–0", async () => {
    const sets = await db.query<{ n: number; h: number; a: number }>(
      `select set_number as n, home_points as h, away_points as a from public.fixture_set_scores where fixture_id = $1 order by set_number`,
      [F],
    );
    expect(sets.rows.map((r) => [r.n, r.h, r.a])).toEqual([[1, 25, 23], [2, 25, 20]]);
    const fx = await db.query<{ s: string }>(
      `select status::text || ' ' || home_score || '-' || away_score as s from public.fixtures where id = $1`, [F]);
    expect(fx.rows[0].s).toBe("full_time 2-0");
  });
});
