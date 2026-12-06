// 20261206082641_y5_y4_dec5.sql: Y5 1–1 Y4, nothing recorded on the console.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261206082641_y5_y4_dec5.sql";
const F = "58108bf7-80d2-4c72-8127-a8bdb7467df2";
let db: PGlite;

const players: Record<number, string[]> = {
  5: ["Jeager", "Korede", "Basit", "Manuel", "Alvin", "Drey", "AJ", "Omosh", "Praise", "Fame", "Wizz", "Anifowoshe", "Ife"],
  4: ["Olamilekan", "Sarafa", "Son of Grace", "Davidson", "Dabby", "Morale", "Marshall", "Israel", "Toheeb", "Alvin", "Success", "Kamsi"],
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
    values ('${F}', (select e.id from public.events e where e.slug = 'football-men'), 'league', '2026-12-05 09:00+00',
            (select id from public.teams where year = 5), (select id from public.teams where year = 4))
    on conflict (id) do nothing;`);
  await db.exec("set session_replication_role = origin;");
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("Y5 v Y4, 5 Dec", () => {
  it("ends 1–1 with Drey (Omosh) and Alvin (Marshall), once", async () => {
    const { rows } = await db.query<{ s: string }>(
      `select status::text || ' ' || home_score || '-' || away_score as s from public.fixtures where id = $1`, [F]);
    expect(rows[0].s).toBe("full_time 1-1");
    const goals = await db.query<{ line: string }>(
      `select t.year || ' ' || p.display_name || ' (' || a.display_name || ')' as line
       from public.match_events e join public.players p on p.id = e.player_id join public.players a on a.id = e.other_player_id
       join public.teams t on t.id = e.team_id
       where e.fixture_id = $1 and e.type = 'goal' and e.voided_at is null order by e.occurred_at`, [F]);
    expect(goals.rows.map((r) => r.line)).toEqual(["5 Drey (Omosh)", "4 Alvin (Marshall)"]);
  });

  it("credits Year 4's Alvin, not Year 5's, and gives Marshall the assist and Man of the Match", async () => {
    const s = await db.query<{ year: number; name: string; goals: number; assists: number; motm: boolean }>(
      `select t.year, p.display_name as name, s.goals, s.assists, s.man_of_the_match as motm
       from public.player_match_stats s join public.players p on p.id = s.player_id join public.teams t on t.id = p.team_id
       where s.fixture_id = $1 and p.display_name in ('Alvin', 'Marshall') order by t.year, p.display_name`, [F]);
    expect(s.rows).toEqual([
      { year: 4, name: "Alvin", goals: 1, assists: 0, motm: false },
      { year: 4, name: "Marshall", goals: 0, assists: 1, motm: true },
      { year: 5, name: "Alvin", goals: 0, assists: 0, motm: false },
    ]);
  });

  it("has 10 Year 5 and 11 Year 4 starters, and the four subs", async () => {
    const xi = await db.query<{ year: number; n: number }>(
      `select t.year, count(*)::int as n from public.lineups l join public.teams t on t.id = l.team_id
       where l.fixture_id = $1 group by t.year order by t.year`, [F]);
    expect(xi.rows).toEqual([{ year: 4, n: 11 }, { year: 5, n: 10 }]);
    const sub = await db.query<{ line: string }>(
      `select o.display_name || '>' || n.display_name as line from public.match_events e
       join public.players o on o.id = e.player_id join public.players n on n.id = e.other_player_id
       where e.fixture_id = $1 and e.type = 'substitution' and e.voided_at is null`, [F]);
    expect(sub.rows.map((r) => r.line).sort()).toEqual(["AJ>Anifowoshe", "Basit>Wizz", "Fame>Ife", "Son of Grace>Kamsi"]);
  });
});
