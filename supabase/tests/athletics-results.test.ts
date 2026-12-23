// 20261220211449_athletics_results.sql: 100m men, the mixed relay, and the women's sprints; then
// 20261220212814_athletics_400m_and_women.sql: the 400m correction and the rest of the women's medals.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyMigrationsAfter, createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261220211449_athletics_results.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb(MIGRATION);
  // The 400m final as timed on the console: it must be left alone.
  await db.exec("set session_replication_role = replica;");
  await db.exec(`
    update public.fixtures f set status = 'full_time' from public.events e
    where e.id = f.event_id and e.slug = 'athletics-400m' and f.stage = 'final';
    insert into public.race_entries (fixture_id, team_id, athlete_name, position, outcome)
    select f.id, t.id, 'Demi', 1, 'finished' from public.fixtures f join public.events e on e.id = f.event_id, public.teams t
    where e.slug = 'athletics-400m' and f.stage = 'final' and t.year = 5;`);
  await db.exec("set session_replication_role = origin;");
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

describe("athletics results", () => {
  it("names the sprints by gender, the women's as new events", async () => {
    const { rows } = await db.query<{ slug: string; name: string }>(
      `select slug, name from public.events where slug ~ '^athletics-(100|200|400)m' order by slug`,
    );
    expect(rows).toEqual([
      { slug: "athletics-100m", name: "100m (men)" },
      { slug: "athletics-100m-women", name: "100m (women)" },
      { slug: "athletics-200m", name: "200m (men)" },
      { slug: "athletics-200m-women", name: "200m (women)" },
      { slug: "athletics-400m", name: "400m (men)" },
      { slug: "athletics-400m-women", name: "400m (women)" },
    ]);
  });

  it("gives the men's 100m and the mixed relay their medals", async () => {
    expect(await medals("athletics-100m")).toEqual([
      ["gold", 5, "Demilade"],
      ["silver", 5, "MoyoSola"],
      ["bronze", 3, "Allison"],
    ]);
    expect(await medals("athletics-4x100m-relay-mixed")).toEqual([
      ["gold", 2, null],
      ["silver", 5, null],
      ["bronze", 3, null],
    ]);
  });

  it("gives the women's sprints the medals we have", async () => {
    expect(await medals("athletics-100m-women")).toEqual([
      ["gold", 2, "Nimat"],
      ["silver", 5, "Nezim"],
      ["bronze", 2, "Opeyemi"],
    ]);
    expect(await medals("athletics-200m-women")).toEqual([
      ["gold", 2, "Nimat"],
      ["silver", 5, "Nezim"],
    ]);
    expect(await medals("athletics-400m-women")).toEqual([["gold", 2, "Opeyemi"]]);
  });

  it("cancels unplayed races but leaves a timed final alone", async () => {
    const { rows } = await db.query<{ slug: string; stage: string; status: string }>(
      `select e.slug, f.stage::text as stage, f.status::text as status from public.fixtures f
       join public.events e on e.id = f.event_id where e.slug like 'athletics-%' and e.slug not like '%relay-men'`,
    );
    const timed = rows.filter((r) => r.slug === "athletics-400m" && r.stage === "final");
    expect(timed.map((r) => r.status)).toEqual(["full_time"]);
    const rest = rows.filter((r) => !(r.slug === "athletics-400m" && r.stage === "final") && !["athletics-800m", "athletics-1500m"].includes(r.slug));
    expect(rest.length).toBeGreaterThan(0);
    expect(rest.every((r) => r.status === "cancelled")).toBe(true);
    expect(rows.filter((r) => r.slug.endsWith("-women")).length).toBe(3);
  });
});

// Runs last: it brings the database up to date.
describe("athletics 400m correction and the last women's medals", () => {
  it("corrects the two 400m entries and completes the women's medals, safely twice", async () => {
    await db.exec("set session_replication_role = replica;");
    await db.exec(`
      insert into public.race_entries (fixture_id, team_id, athlete_name, position, outcome)
      select f.id, t.id, v.name, v.position, 'finished'
      from (values ('Manuel', 2, 2), ('Oreofe', 3, 3)) as v(name, year, position)
      join public.teams t on t.year = v.year, public.fixtures f join public.events e on e.id = f.event_id
      where e.slug = 'athletics-400m' and f.stage = 'final';`);
    await db.exec("set session_replication_role = origin;");
    await applyMigrationsAfter(db, MIGRATION);
    await rerunMigration(db, "20261220212814_athletics_400m_and_women.sql");

    expect(await medals("athletics-400m")).toEqual([
      ["gold", 5, "Demi"],
      ["silver", 5, "Emmanuel"],
      ["bronze", 2, "Joshua"],
    ]);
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
  }, 60_000);
});
