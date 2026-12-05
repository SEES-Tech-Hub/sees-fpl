// 20261204122111_y5_y1_dec4.sql: Y5 4–1 Y1, nothing recorded on the console.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261204122111_y5_y1_dec4.sql";
const F = "a15d6553-11ba-42f2-9c85-6dece18839b9";
let db: PGlite;

const players: Record<number, string[]> = {
  5: ["Jeager", "Valentino", "Tobe", "Qudus", "Manuel", "Anifowoshe", "Wizz", "Praise", "Kolade", "Ife", "Micheal", "Omosh", "Fame"],
  1: ["David", "John"],
};

beforeAll(async () => {
  db = await createTestDb();
  await db.exec("set session_replication_role = replica;");
  for (const [year, names] of Object.entries(players)) {
    for (const name of names) {
      await db.query(
        `insert into public.players (team_id, display_name, full_name, position, price_tenths)
         select t.id, $2, $2, 'MID', 50 from public.teams t where t.year = $1
           and not exists (select 1 from public.players p where p.team_id = t.id and p.display_name = $2)`,
        [Number(year), name],
      );
    }
  }
  await db.exec(`
    insert into public.fixtures (id, event_id, stage, kickoff_at, home_team_id, away_team_id)
    values ('${F}', (select e.id from public.events e where e.slug = 'football-men'), 'league', '2026-12-04 07:30+00',
            (select id from public.teams where year = 5), (select id from public.teams where year = 1))
    on conflict (id) do nothing;`);
  await db.exec("set session_replication_role = origin;");
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("Y5 v Y1, 4 Dec", () => {
  it("ends 4–1 to Year 5 with the goals in order, once", async () => {
    const { rows } = await db.query<{ s: string }>(
      `select status::text || ' ' || home_score || '-' || away_score as s from public.fixtures where id = $1`, [F]);
    expect(rows[0].s).toBe("full_time 4-1");
    const goals = await db.query<{ line: string }>(
      `select coalesce(p.display_name, '?') || coalesce(' (' || a.display_name || ')', '') || case when e.is_penalty then ' pen' else '' end as line
       from public.match_events e left join public.players p on p.id = e.player_id left join public.players a on a.id = e.other_player_id
       where e.fixture_id = $1 and e.type = 'goal' and e.voided_at is null order by e.occurred_at`, [F]);
    expect(goals.rows.map((r) => r.line)).toEqual([
      "Praise (Manuel)", "David (John)", "Kolade (Omosh)", "Anifowoshe (Manuel)", "Micheal (Fame) pen",
    ]);
  });

  it("gives Manuel two assists and Man of the Match, and Year 5 eleven starters; Fame on for Ife, Omosh for Wizz", async () => {
    const s = await db.query<{ assists: number; motm: boolean }>(
      `select s.assists, s.man_of_the_match as motm from public.player_match_stats s join public.players p on p.id = s.player_id
       where s.fixture_id = $1 and p.display_name = 'Manuel'`, [F]);
    expect(s.rows).toEqual([{ assists: 2, motm: true }]);
    const xi = await db.query<{ n: number }>(`select count(*)::int as n from public.lineups where fixture_id = $1`, [F]);
    expect(xi.rows[0].n).toBe(11);
    const sub = await db.query<{ line: string }>(
      `select o.display_name || '>' || n.display_name as line from public.match_events e
       join public.players o on o.id = e.player_id join public.players n on n.id = e.other_player_id
       where e.fixture_id = $1 and e.type = 'substitution' and e.voided_at is null`, [F]);
    expect(sub.rows.map((r) => r.line).sort()).toEqual(["Ife>Fame", "Wizz>Omosh"]);
  });

  it("the Omosh-for-Wizz fix adds nothing when the sub is already there", async () => {
    await rerunMigration(db, "20261205065840_y5_y1_omosh_for_wizz.sql");
    await rerunMigration(db, "20261205065840_y5_y1_omosh_for_wizz.sql");
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.match_events where fixture_id = $1 and type = 'substitution'`, [F]);
    expect(rows[0].n).toBe(2);
  });
});
