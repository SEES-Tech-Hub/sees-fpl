// 20261205231512_table_tennis_singles_placings.sql: singles medals, two per year allowed.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261205231512_table_tennis_singles_placings.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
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

describe("table tennis singles placings", () => {
  it("gives the men's medals, Year 3 winning gold and bronze", async () => {
    expect(await medals("table-tennis-mens-singles")).toEqual([
      ["gold", 3, "Israel"],
      ["silver", 2, "Abe"],
      ["bronze", 3, "Aloma"],
      ["bronze", 4, "Sean"],
    ]);
  });

  it("gives the women's medals, both bronzes to Year 3", async () => {
    expect(await medals("table-tennis-womens-singles")).toEqual([
      ["gold", 2, "Ope"],
      ["silver", 4, "Kareemah"],
      ["bronze", 3, "Florence"],
      ["bronze", 3, "Tolu"],
    ]);
  });

  it("still keeps one row per year for a team event", async () => {
    await expect(
      db.exec(`
        insert into public.event_placings (event_id, team_id, position)
        select e.id, t.id, 1 from public.events e, public.teams t where e.slug = 'board-games-ludo' and t.year = 5;
        insert into public.event_placings (event_id, team_id, position)
        select e.id, t.id, 2 from public.events e, public.teams t where e.slug = 'board-games-ludo' and t.year = 5;`),
    ).rejects.toThrow();
  });

  it("cancels the unplayed singles fixtures", async () => {
    const { rows } = await db.query<{ status: string }>(
      `select distinct f.status::text as status from public.fixtures f join public.events e on e.id = f.event_id
       where e.slug in ('table-tennis-mens-singles', 'table-tennis-womens-singles')`,
    );
    expect(rows.map((r) => r.status)).toEqual(["cancelled"]);
  });
});
