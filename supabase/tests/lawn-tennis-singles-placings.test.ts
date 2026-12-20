// 20261220210221_lawn_tennis_singles_placings.sql: gold and bronze for Year 5, silver to follow.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261220210221_lawn_tennis_singles_placings.sql";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
}, 180_000);

afterAll(async () => {
  await db?.close();
});

describe("lawn tennis singles placings", () => {
  it("gives gold to Faskid and bronze to Feranmi, both Year 5", async () => {
    const { rows } = await db.query<{ medal: string; year: number; athlete: string | null }>(
      `select m.medal, t.year, m.athlete_name as athlete from public.event_medals m
       join public.events e on e.id = m.event_id and e.slug = 'lawn-tennis-singles' join public.teams t on t.id = m.team_id
       order by m.place`,
    );
    expect(rows.map((r) => [r.medal, r.year, r.athlete])).toEqual([
      ["gold", 5, "Faskid"],
      ["bronze", 5, "Feranmi"],
    ]);
  });

  it("cancels the unplayed bracket fixtures", async () => {
    const { rows } = await db.query<{ status: string }>(
      `select distinct f.status::text as status from public.fixtures f join public.events e on e.id = f.event_id
       where e.slug = 'lawn-tennis-singles'`,
    );
    expect(rows.map((r) => r.status)).toEqual(["cancelled"]);
  });
});
