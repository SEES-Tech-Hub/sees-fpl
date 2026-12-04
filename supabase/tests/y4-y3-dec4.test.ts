// 20261204120134_y4_y3_second_half.sql, run on Y4 v Y3 as it was in
// production (events up to 08:36 WAT copied from the live database, 4 Dec).
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261204120134_y4_y3_second_half.sql";
const BENZ = "20261204121452_y4_y3_benz_off_the_bench.sql";
const F = "8736cf48-5b5a-4656-a028-da912613ca89";
let db: PGlite;

const players: Record<number, string[]> = {
  4: ["Toheeb", "Hamad", "Success", "Alvin", "Kaba", "Sadon", "Dabby", "Benz", "Sarafa", "Davidson", "Olamilekan", "Chima", "Atom"],
  3: ["Muiz", "Joker", "Anix", "Salahu", "Adewale", "Ojay", "Ayodeji", "Khalaf", "Ayobami", "Sam", "Charles", "Savid", "Joel", "Elijah", "Atom", "Calm"],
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
    values ('${F}', (select e.id from public.events e where e.slug = 'football-men'), 'league', '2026-12-04 06:30+00',
            (select id from public.teams where year = 4), (select id from public.teams where year = 3))
    on conflict (id) do nothing;`);
  await db.exec("set session_replication_role = origin;");

  const p = (year: number, name: string) =>
    `(select p.id from public.players p join public.teams t on t.id = p.team_id where t.year = ${year} and p.display_name = '${name}')`;
  const t = (year: number) => `(select id from public.teams where year = ${year})`;
  await db.exec(`
    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id, card, points, occurred_at, side) values
      ('${F}', gen_random_uuid(), 'period_start', 'first_half', null, null, null, null, null, '2026-12-04 07:01:35+00', null),
      ('${F}', gen_random_uuid(), 'goal', 'first_half', ${t(4)}, ${p(4, "Toheeb")}, ${p(4, "Success")}, null, 1, '2026-12-04 07:03:49+00', 'home'),
      ('${F}', gen_random_uuid(), 'substitution', 'first_half', ${t(3)}, ${p(3, "Ayodeji")}, ${p(3, "Savid")}, null, null, '2026-12-04 07:07:15+00', 'away'),
      ('${F}', gen_random_uuid(), 'goal', 'first_half', ${t(3)}, ${p(3, "Muiz")}, ${p(3, "Anix")}, null, 1, '2026-12-04 07:14:57+00', 'away'),
      ('${F}', gen_random_uuid(), 'card', 'first_half', ${t(4)}, ${p(4, "Success")}, null, 'yellow', null, '2026-12-04 07:23:09+00', 'home'),
      ('${F}', gen_random_uuid(), 'period_end', 'first_half', null, null, null, null, null, '2026-12-04 07:26:48+00', null),
      ('${F}', gen_random_uuid(), 'substitution', 'first_half', ${t(3)}, ${p(3, "Charles")}, ${p(3, "Joel")}, null, null, '2026-12-04 07:31:07+00', 'away'),
      ('${F}', gen_random_uuid(), 'period_start', 'second_half', null, null, null, null, null, '2026-12-04 07:32:21+00', null),
      ('${F}', gen_random_uuid(), 'card', 'second_half', ${t(3)}, ${p(3, "Joker")}, null, 'yellow', null, '2026-12-04 07:35:19+00', 'away'),
      ('${F}', gen_random_uuid(), 'substitution', 'second_half', ${t(4)}, ${p(4, "Davidson")}, ${p(4, "Benz")}, null, null, '2026-12-04 07:35:57+00', 'home');`);
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, BENZ);
  await rerunMigration(db, BENZ);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("Y4 v Y3, 4 Dec", () => {
  it("ends 3–1 to Year 4 at 09:00 WAT with every logged event, once", async () => {
    const { rows } = await db.query<{ s: string }>(
      `select status::text || ' ' || home_score || '-' || away_score as s from public.fixtures where id = $1`, [F]);
    expect(rows[0].s).toBe("full_time 3-1");
    const ev = await db.query<{ line: string }>(
      `select e.type::text || ' ' || coalesce(p.display_name, '') || coalesce('>' || o.display_name, '') || coalesce(' ' || e.card::text, '')
              || ' ' || to_char(e.occurred_at at time zone 'UTC', 'HH24:MI') as line
       from public.match_events e left join public.players p on p.id = e.player_id left join public.players o on o.id = e.other_player_id
       where e.fixture_id = $1 and e.voided_at is null and e.occurred_at > '2026-12-04 07:40+00' order by e.occurred_at`, [F]);
    expect(ev.rows.map((r) => r.line)).toEqual([
      "substitution Adewale>Elijah 07:46",
      "goal Alvin 07:49",
      "goal Success>Dabby 07:53",
      "substitution Success>Chima 07:54",
      "card Sarafa yellow 07:56",
      "substitution Alvin>Atom 07:59",
      "full_time  08:00",
    ]);
  });

  it("sets both starting XIs: Year 3 eleven, Year 4 ten (Benz came on late)", async () => {
    const { rows } = await db.query<{ year: number; n: number }>(
      `select t.year, count(*)::int as n from public.lineups l join public.teams t on t.id = l.team_id
       where l.fixture_id = $1 and l.role = 'starter' group by t.year order by t.year`, [F]);
    expect(rows).toEqual([{ year: 3, n: 11 }, { year: 4, n: 10 }]);
    const benz = await db.query<{ started: boolean }>(
      `select s.started from public.player_match_stats s join public.players p on p.id = s.player_id
       where s.fixture_id = $1 and p.display_name = 'Benz'`, [F]);
    expect(benz.rows).toEqual([{ started: false }]);
  });
});

describe("Y4 v Y3 Man of the Match", () => {
  it("is Alvin, once", async () => {
    await rerunMigration(db, "20261204122500_y4_y3_motm_alvin.sql");
    await rerunMigration(db, "20261204122500_y4_y3_motm_alvin.sql");
    const { rows } = await db.query<{ name: string }>(
      `select p.display_name as name from public.match_events e join public.players p on p.id = e.player_id
       where e.fixture_id = $1 and e.type = 'man_of_the_match' and e.voided_at is null`, [F]);
    expect(rows).toEqual([{ name: "Alvin" }]);
  });
});

describe("Y4 v Y3 Calm for Savid", () => {
  it("adds the 08:59 sub once", async () => {
    await rerunMigration(db, "20261204122858_y4_y3_calm_for_savid.sql");
    await rerunMigration(db, "20261204122858_y4_y3_calm_for_savid.sql");
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.match_events e join public.players o on o.id = e.player_id
       join public.players n on n.id = e.other_player_id
       where e.fixture_id = $1 and e.type = 'substitution' and o.display_name = 'Savid' and n.display_name = 'Calm'`, [F]);
    expect(rows[0].n).toBe(1);
  });
});
