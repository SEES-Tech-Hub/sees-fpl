// 20261206162752_price_changes_dec6.sql: the 6 Dec price lists.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261206162752_price_changes_dec6.sql";
let db: PGlite;

// [year, name, position, price before]
const players: [number, string, string, number][] = [
  [2, "Yasin", "FWD", 80],
  [3, "Muiz", "FWD", 80],
  [4, "Alvin", "MID", 105],
  [5, "Alvin", "MID", 50],
  [5, "Omosh", "MID", 100],
  [1, "David", "FWD", 60],
  [1, "Inioluwa Shinayomi", "GK", 45],
  [1, "Bayo", "DEF", 40],
];

beforeAll(async () => {
  db = await createTestDb();
  await db.exec("set session_replication_role = replica;");
  for (const [year, name, position, price] of players) {
    await db.query(
      `insert into public.players (team_id, display_name, full_name, position, price_tenths)
       select t.id, $2, $2, $3::public.player_position, $4 from public.teams t where t.year = $1
         and not exists (select 1 from public.players p where p.team_id = t.id and p.display_name = $2)`,
      [year, name, position, price],
    );
  }
  await db.exec("set session_replication_role = origin;");
  await rerunMigration(db, MIGRATION);
  await rerunMigration(db, MIGRATION);
}, 180_000);

afterAll(async () => {
  await db?.close();
});

const price = async (year: number, name: string) =>
  (
    await db.query<{ p: number }>(
      `select p.price_tenths as p from public.players p join public.teams t on t.id = p.team_id where t.year = $1 and p.display_name = $2`,
      [year, name],
    )
  ).rows[0].p;

describe("price changes 6 Dec", () => {
  it("sets the new prices, each Alvin by his own year", async () => {
    expect(await price(2, "Yasin")).toBe(100);
    expect(await price(3, "Muiz")).toBe(65);
    expect(await price(4, "Alvin")).toBe(115);
    expect(await price(5, "Alvin")).toBe(60);
  });

  it("leaves unchanged prices alone", async () => {
    expect(await price(5, "Omosh")).toBe(100);
  });

  it("takes 0.5 off Year 1, except David (Adejare) and the keeper", async () => {
    expect(await price(1, "Bayo")).toBe(35);
    expect(await price(1, "David")).toBe(60);
    expect(await price(1, "Inioluwa Shinayomi")).toBe(45);
  });
});
