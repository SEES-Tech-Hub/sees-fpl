// The officials' championship scoring (20261129232303_championship_points.sql):
// gold 5, silver 3, bronze 1, team sports ×3, ranked on points.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261129232303_championship_points.sql";

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

type Row = { team_year: number; position: number; gold: number; silver: number; bronze: number; points: number; rank_by: string };
const table = async () =>
  (await db.query<Row>("select team_year, position, gold, silver, bronze, points, rank_by from public.medal_table order by team_year")).rows;

/** Each year's points worked out by hand from its medals: 5/3/1, ×3 for a team sport. */
async function expectedPoints() {
  const { rows } = await db.query<{ year: number; points: number }>(`
    select t.year, coalesce(sum(
      case m.medal when 'gold' then 5 when 'silver' then 3 else 1 end
      * case when s.slug in ('football', 'basketball', 'volleyball', 'handball') then 3 else 1 end), 0)::int as points
    from public.teams t
    left join public.event_medals m on m.team_id = t.id
    left join public.events e on e.id = m.event_id
    left join public.sports s on s.id = e.sport_id
    group by t.year order by t.year`);
  return rows.map((r) => [r.year, r.points]);
}

describe("championship points", () => {
  it("ranks on points, 5/3/1, with the team sports ×3", async () => {
    const { rows } = await db.query<{ slug: string; championship_multiplier: number }>(
      "select slug, championship_multiplier from public.sports where championship_multiplier > 1 order by slug",
    );
    expect(rows.map((r) => r.slug)).toEqual(["basketball", "football", "handball", "volleyball"]);
    expect(rows.every((r) => r.championship_multiplier === 3)).toBe(true);
    const settings = await db.query("select rank_by, gold_points, silver_points, bronze_points from public.championship_settings");
    expect(settings.rows).toEqual([{ rank_by: "points", gold_points: 5, silver_points: 3, bronze_points: 1 }]);
  });

  it("adds up each year's medals, a football medal counting three times", async () => {
    // Give football (men) a podium so a team sport is in play: Y1 gold, Y2 silver, Y3 bronze.
    await db.exec(`
      insert into public.event_placings (event_id, team_id, position)
      select e.id, t.id, v.position
      from public.events e
      join public.sports s on s.id = e.sport_id and s.slug = 'football'
      cross join (values (1, 1), (2, 2), (3, 3)) as v(year, position)
      join public.teams t on t.year = v.year
      where e.slug = (select min(e2.slug) from public.events e2 where e2.sport_id = s.id)
      on conflict do nothing`);
    const rows = await table();
    expect(rows.map((r) => [r.team_year, r.points])).toEqual(await expectedPoints());
    expect(rows.every((r) => r.rank_by === "points")).toBe(true);
    // Year 1's football gold alone is 15.
    expect(rows.find((r) => r.team_year === 1)!.points).toBeGreaterThanOrEqual(15);
  });

  it("puts more points first, then golds, silvers and bronzes", async () => {
    const rows = await table();
    const ranked = [...rows].sort((a, b) => a.position - b.position);
    for (let i = 1; i < ranked.length; i++) {
      const [a, b] = [ranked[i - 1], ranked[i]];
      const key = (r: Row) => [r.points, r.gold, r.silver, r.bronze];
      const cmp = key(a).findIndex((v, k) => v !== key(b)[k]);
      if (cmp === -1) expect(a.position).toBe(b.position);
      else expect(key(a)[cmp]).toBeGreaterThan(key(b)[cmp]);
    }
  });

  it("is safe to run twice", async () => {
    const before = await table();
    await rerunMigration(db, MIGRATION);
    expect(await table()).toEqual(before);
  });
});
