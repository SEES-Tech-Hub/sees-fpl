// 20261203071121_ludo_monopoly_placings.sql: Monopoly added as a board game; Ludo and Monopoly medals from the
// organisers' placings.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyMigrationsAfter, createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261203071121_ludo_monopoly_placings.sql";

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb(MIGRATION);
  await rerunMigration(db, MIGRATION); // safe twice
  await applyMigrationsAfter(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

async function medals(slug: string) {
  const { rows } = await db.query<{ medal: string; year: number }>(
    `select m.medal, t.year from public.event_medals m
     join public.events e on e.id = m.event_id join public.teams t on t.id = m.team_id
     where e.slug = $1 order by m.place`,
    [slug],
  );
  return rows.map((r) => [r.medal, r.year]);
}

describe("Ludo and Monopoly placings", () => {
  it("adds Monopoly once, as a board game", async () => {
    const { rows } = await db.query<{ name: string; sport: string }>(
      "select e.name, s.slug as sport from public.events e join public.sports s on s.id = e.sport_id where e.slug = 'board-games-monopoly'",
    );
    expect(rows).toEqual([{ name: "Monopoly", sport: "board-games" }]);
  });

  it("gives the organisers' medals", async () => {
    expect(await medals("board-games-ludo")).toEqual([["gold", 3], ["silver", 4], ["bronze", 2]]);
    expect(await medals("board-games-monopoly")).toEqual([["gold", 5], ["silver", 4], ["bronze", 3]]);
  });
});
