// 20261220212814_athletics_400m_and_women.sql: the men's 400m corrected, the women's medals completed.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261220212814_athletics_400m_and_women.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  // The 400m final as the console recorded it on 9 Dec.
  await db.exec("set session_replication_role = replica;");
  await db.exec(`
    update public.fixtures f set status = 'full_time' from public.events e
    where e.id = f.event_id and e.slug = 'athletics-400m' and f.stage = 'final';
    insert into public.race_entries (fixture_id, team_id, athlete_name, position, time_ms, outcome)
    select f.id, t.id, v.name, v.pos, v.ms, 'finished'
    from (values ('Demi', 5, 1, 50010), ('Manuel', 2, 2, 50200), ('Oreofe', 3, 3, 51760), ('Josh', 2, 4, 52000)) as v(name, year, pos, ms)
    join public.teams t on t.year = v.year,
         public.fixtures f join public.events e on e.id = f.event_id
    where e.slug = 'athletics-400m' and f.stage = 'final';`);
  await db.exec("set session_replication_role = origin;");
  await rerunMigration(db, "20261220211449_athletics_results.sql");
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
}, 180_000);

afterAll(async () => {
  await db?.close();
});

const medals = async (slug: string) =>
  (
    await db.query<{ medal: string; year: number; athlete: string | null }>(
      `select m.medal, t.year, m.athlete_name as athlete from public.event_medals m
       join public.events e on e.id = m.event_id and e.slug = $1 join public.teams t on t.id = m.team_id
       order by m.place, m.athlete_name`,
      [slug],
    )
  ).rows.map((r) => [r.medal, r.year, r.athlete]);

describe("athletics corrections", () => {
  it("gives the men's 400m silver to Emmanuel (Y5) and bronze to Joshua (Y2), times kept", async () => {
    expect(await medals("athletics-400m")).toEqual([
      ["gold", 5, "Demi"],
      ["silver", 5, "Emmanuel"],
      ["bronze", 2, "Joshua"],
    ]);
    const { rows } = await db.query<{ name: string; ms: number }>(
      `select r.athlete_name as name, r.time_ms as ms from public.race_entries r join public.fixtures f on f.id = r.fixture_id
       join public.events e on e.id = f.event_id where e.slug = 'athletics-400m' and r.position in (2, 3) order by r.position`,
    );
    expect(rows).toEqual([{ name: "Emmanuel", ms: 50200 }, { name: "Joshua", ms: 51760 }]);
  });

  it("completes the women's 200m and 400m", async () => {
    expect(await medals("athletics-200m-women")).toEqual([
      ["gold", 2, "Nimat"],
      ["silver", 5, "Nezim"],
      ["bronze", 2, "Mitchelle"],
    ]);
    expect(await medals("athletics-400m-women")).toEqual([
      ["gold", 2, "Opeyemi"],
      ["silver", 4, "Amaka"],
      ["bronze", 2, "Mitchelle"],
    ]);
  });
});
