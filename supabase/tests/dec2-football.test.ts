// 20261202160921_y2_y4_y3_y1_corrections.sql, run on the two matches as they
// were in production (events copied from the live database, 2 Dec).
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261202160921_y2_y4_y3_y1_corrections.sql";
const F1 = "fcbc3ca6-8e37-4dc4-858c-0deea246fed3";
const F2 = "eb1c9296-ec74-4cfc-b07b-44c6d217888a";

let db: PGlite;

const players: Record<number, string[]> = {
  2: ["Yasin", "Esosa", "Samuel Achunine", "Samuel Azubuike", "Pedri"],
  4: ["Dabby", "Alvin", "Success", "Benz", "Israel", "Toheeb", "Kaba", "Hamad"],
  3: ["Joker", "Azure", "Savid", "Sam", "Anix", "Salahu", "Joel", "Daniel", "Adewale", "Muiz", "Ayodeji"],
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
  const ev = "(select e.id from public.events e where e.slug = 'football-men')";
  await db.exec(`
    insert into public.fixtures (id, event_id, stage, kickoff_at, home_team_id, away_team_id)
    values ('${F1}', ${ev}, 'league', '2026-12-02 06:30+00', (select id from public.teams where year = 2), (select id from public.teams where year = 4)),
           ('${F2}', ${ev}, 'league', '2026-12-02 07:30+00', (select id from public.teams where year = 3), (select id from public.teams where year = 1))
    on conflict (id) do nothing;`);
  await db.exec("set session_replication_role = origin;");

  const p = (year: number, name: string) =>
    `(select p.id from public.players p join public.teams t on t.id = p.team_id where t.year = ${year} and p.display_name = '${name}')`;
  const t = (year: number) => `(select id from public.teams where year = ${year})`;
  // As recorded in production.
  await db.exec(`
    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id, points, occurred_at, side) values
      ('${F1}', gen_random_uuid(), 'period_start', 'first_half', null, null, null, null, '2026-12-02 07:27:32+00', null),
      ('${F1}', gen_random_uuid(), 'period_end', 'first_half', null, null, null, null, '2026-12-02 07:49:03+00', null),
      ('${F1}', gen_random_uuid(), 'period_start', 'second_half', null, null, null, null, '2026-12-02 07:56:36+00', null),
      ('${F1}', gen_random_uuid(), 'goal', 'second_half', ${t(2)}, ${p(2, "Yasin")}, null, 1, '2026-12-02 08:06:38+00', 'home'),
      ('${F1}', gen_random_uuid(), 'goal', 'second_half', ${t(2)}, ${p(2, "Esosa")}, ${p(2, "Samuel Azubuike")}, 1, '2026-12-02 08:09:24+00', 'home'),
      ('${F1}', gen_random_uuid(), 'goal', 'second_half', ${t(4)}, ${p(4, "Dabby")}, ${p(4, "Israel")}, 1, '2026-12-02 08:12:40+00', 'away'),
      ('${F1}', gen_random_uuid(), 'goal', 'second_half', ${t(4)}, ${p(4, "Alvin")}, ${p(4, "Toheeb")}, 1, '2026-12-02 08:16:32+00', 'away'),
      ('${F1}', gen_random_uuid(), 'goal', 'second_half', ${t(4)}, ${p(4, "Success")}, null, 1, '2026-12-02 09:21:54+00', 'away'),
      ('${F1}', gen_random_uuid(), 'full_time', 'second_half', null, null, null, null, '2026-12-02 09:21:56+00', null);`);
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

const goals = async (fixture: string) =>
  (
    await db.query<{ line: string }>(
      `select p.display_name || coalesce(' (' || a.display_name || ')', '') || ' ' || to_char(e.occurred_at at time zone 'UTC', 'HH24:MI') as line
       from public.match_events e join public.players p on p.id = e.player_id
       left join public.players a on a.id = e.other_player_id
       where e.fixture_id = $1 and e.type = 'goal' and e.voided_at is null order by e.occurred_at`,
      [fixture],
    )
  ).rows.map((r) => r.line);

const score = async (fixture: string) =>
  (await db.query<{ s: string }>(`select status::text || ' ' || home_score || '-' || away_score as s from public.fixtures where id = $1`, [fixture]))
    .rows[0].s;

describe("2 Dec football corrections", () => {
  it("fixes Y2 v Y4's assists, Success's goal time and full time", async () => {
    expect(await score(F1)).toBe("full_time 2-3");
    expect(await goals(F1)).toEqual([
      "Yasin 08:06",
      "Esosa (Samuel Achunine) 08:09",
      "Dabby (Success) 08:12",
      "Alvin (Dabby) 08:16",
      "Success (Benz) 08:20",
    ]);
    const { rows } = await db.query<{ at: string }>(
      `select to_char(occurred_at at time zone 'UTC', 'HH24:MI') as at from public.match_events
       where fixture_id = $1 and type = 'full_time' and voided_at is null`,
      [F1],
    );
    expect(rows).toEqual([{ at: "08:21" }]);
  });

  it("enters Y3 5–0 Y1 with the scorers as starters, once", async () => {
    expect(await score(F2)).toBe("full_time 5-0");
    expect(await goals(F2)).toEqual([
      "Joker (Azure) 08:45",
      "Savid (Sam) 09:05",
      "Anix (Salahu) 09:10",
      "Joel (Sam) 09:15",
      "Daniel (Joel) 09:20",
    ]);
    const { rows } = await db.query<{ n: number }>("select count(*)::int as n from public.lineups where fixture_id = $1", [F2]);
    expect(rows[0].n).toBe(8);
    const motm = await db.query<{ name: string }>(
      `select p.display_name as name from public.match_events e join public.players p on p.id = e.player_id
       where e.fixture_id = $1 and e.type = 'man_of_the_match' and e.voided_at is null`,
      [F2],
    );
    expect(motm.rows).toEqual([{ name: "Salahu" }]);
  });

  it("adds Adewale, Muiz and Ayodeji as Y3 starters with full minutes (20261203070019), once", async () => {
    await rerunMigration(db, "20261203070019_y3_y1_more_starters.sql");
    await rerunMigration(db, "20261203070019_y3_y1_more_starters.sql");
    const { rows } = await db.query<{ name: string; role: string; minutes: number | null }>(
      `select p.display_name as name, l.role::text as role, s.minutes_played as minutes
       from public.lineups l join public.players p on p.id = l.player_id
       left join public.player_match_stats s on s.fixture_id = l.fixture_id and s.player_id = l.player_id
       where l.fixture_id = $1 and p.display_name in ('Adewale', 'Muiz', 'Ayodeji') order by 1`,
      [F2],
    );
    expect(rows).toEqual([
      { name: "Adewale", role: "starter", minutes: 50 },
      { name: "Ayodeji", role: "starter", minutes: 50 },
      { name: "Muiz", role: "starter", minutes: 50 },
    ]);
    const n = await db.query<{ n: number }>("select count(*)::int as n from public.lineups where fixture_id = $1", [F2]);
    expect(n.rows[0].n).toBe(11);
  });
});
