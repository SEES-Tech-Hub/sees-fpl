// 20261209184930_football_third_place_timeline.sql: the third place's late timeline, fixed.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261209184930_football_third_place_timeline.sql";
const F = "af3880dc-7da7-4b22-beea-2a25e6da5821";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await db.exec("set session_replication_role = replica;");
  await db.exec(`
    insert into public.fixtures (id, event_id, stage, kickoff_at, home_team_id, away_team_id)
    values ('${F}', (select id from public.events where slug = 'football-men'), 'third_place_test', '2026-12-09 13:00+00',
            (select id from public.teams where year = 2), (select id from public.teams where year = 3))
    on conflict (id) do nothing;`);
  await db.exec("set session_replication_role = origin;");
  // As recorded: first half live, the rest entered at 18:43 in a rush.
  await db.exec(`
    do $$
    declare
      f uuid := '${F}';
      y2 uuid := (select id from public.teams where year = 2);
      y3 uuid := (select id from public.teams where year = 3);
      t timestamptz := '2026-12-09 18:44:04+00';
      k record;
    begin
      insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at) values
        (f, gen_random_uuid(), 'period_start', 'first_half', '2026-12-09 15:48:30+00');
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, points, occurred_at) values
        (f, gen_random_uuid(), 'goal', 'first_half', y2, 'home', 1, '2026-12-09 16:08:37+00');
      insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at) values
        (f, gen_random_uuid(), 'period_end', 'first_half', '2026-12-09 16:11:50+00'),
        (f, gen_random_uuid(), 'period_start', 'second_half', '2026-12-09 17:53:02+00');
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, points, occurred_at) values
        (f, gen_random_uuid(), 'goal', 'second_half', y3, 'away', 1, '2026-12-09 18:43:29+00');
      insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at) values
        (f, gen_random_uuid(), 'period_end', 'second_half', '2026-12-09 18:43:37+00'),
        (f, gen_random_uuid(), 'period_start', 'penalties', '2026-12-09 18:43:51+00');
      for k in select * from (values (1, 2, true), (2, 2, true), (3, 3, true), (4, 3, true), (5, 3, true), (6, 3, true), (7, 2, false)) v(n, yr, scored) loop
        insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, scored, occurred_at)
        values (f, gen_random_uuid(), 'shootout_kick', 'penalties', case k.yr when 2 then y2 else y3 end,
                case k.yr when 2 then 'home' else 'away' end, k.scored, t + make_interval(secs => k.n));
      end loop;
      insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at) values
        (f, gen_random_uuid(), 'full_time', 'penalties', '2026-12-09 18:44:27+00');
    end $$;`);
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("football third place timeline", () => {
  it("keeps Y2 1–1 Y3 with Year 3 winning 4–2 on penalties", async () => {
    const { rows } = await db.query<{ s: string; w: number }>(
      `select f.status::text || ' ' || f.home_score || '-' || f.away_score || ' pens ' || f.home_shootout || '-' || f.away_shootout as s, t.year as w
       from public.fixtures f join public.teams t on t.id = f.winner_team_id where f.id = $1`, [F]);
    expect(rows[0]).toEqual({ s: "full_time 1-1 pens 2-4", w: 3 });
  });

  it("puts the equaliser at 38' and the whistle at 50'", async () => {
    const { rows } = await db.query<{ type: string; minute: number | null; added: number | null }>(
      `select type::text, minute, added_minutes as added from public.match_timeline
       where fixture_id = $1 and period = 'second_half' order by occurred_at`, [F]);
    expect(rows.map((r) => [r.type, r.minute, r.added ?? 0])).toEqual([
      ["period_start", 26, 0], ["goal", 38, 0], ["period_end", 50, 0],
    ]);
  });

  it("alternates the kicks from Year 2, with the missing Year 2 miss", async () => {
    const { rows } = await db.query<{ y: number; scored: boolean }>(
      `select t.year as y, e.scored from public.match_events e join public.teams t on t.id = e.team_id
       where e.fixture_id = $1 and e.type = 'shootout_kick' and e.voided_at is null order by e.occurred_at`, [F]);
    expect(rows.map((r) => `Y${r.y}${r.scored ? "G" : "X"}`).join(" ")).toBe("Y2G Y3G Y2G Y3G Y2X Y3G Y2X Y3G");
  });
});
