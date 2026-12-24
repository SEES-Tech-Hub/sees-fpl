// The departmental chess round robin (supabase/migrations/*_chess_round_robin.sql),
// run on the festival schedule the earlier migrations create.
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, rerunMigration } from "./db";

const MIGRATION = "20261128123105_chess_round_robin.sql";

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

async function pairings() {
  const { rows } = await db.query<{ round: number; home: number; away: number }>(`
    select dense_rank() over (order by f.kickoff_at)::int as round, h.year as home, a.year as away
    from public.fixtures f
    join public.events e on e.id = f.event_id
    join public.teams h on h.id = f.home_team_id
    join public.teams a on a.id = f.away_team_id
    where e.slug = 'board-games-chess-men'
    order by f.kickoff_at, h.year`);
  return rows.map((r) => `R${r.round} Y${r.home} v Y${r.away}`).sort();
}

const SCHEDULE = [
  "R1 Y2 v Y5", "R1 Y4 v Y3",
  "R2 Y5 v Y1", "R2 Y2 v Y3",
  "R3 Y1 v Y4", "R3 Y3 v Y5",
  "R4 Y3 v Y1", "R4 Y4 v Y2",
  "R5 Y1 v Y2", "R5 Y5 v Y4",
].sort();

describe("chess round robin", () => {
  it("makes one Chess event on two boards", async () => {
    const { rows } = await db.query<{ name: string; boards: number }>(
      "select name, boards from public.events where slug like 'board-games-chess%'",
    );
    expect(rows).toEqual([{ name: "Chess", boards: 2 }]);
  });

  it("pairs the ten fixtures as the organisers' schedule, White first", async () => {
    expect(await pairings()).toEqual(SCHEDULE);
  });

  it("plays every year against every other year once", async () => {
    const pairs = (await pairings()).map((p) => p.slice(3).split(" v ").sort().join("-"));
    expect(new Set(pairs).size).toBe(10);
  });

  it("removes the women's chess fixtures", async () => {
    const { rows } = await db.query<{ n: number }>(`
      select count(*)::int as n from public.fixtures f join public.events e on e.id = f.event_id
      where e.slug = 'board-games-chess-women'`);
    expect(rows[0].n).toBe(0);
  });

  it("won't re-pair once matches have results, and leaves them as they are", async () => {
    // Later migrations (chess_results) record every match, so a second run must refuse.
    await expect(rerunMigration(db, MIGRATION)).rejects.toThrow(/already has match events/);
    expect(await pairings()).toEqual(SCHEDULE);
  });

  it("enters rounds 2–5 from the organisers' scoresheet", async () => {
    // Round 1 was entered live in production (Y2 2–0 Y5, Y4 1–1 Y3); adding
    // it gives the sheet's final table: Y3 7, Y4 6, Y2 5, Y1 1, Y5 1.
    const { rows } = await db.query<{ team_year: number; boards: number }>(`
      select s.team_year, s.score_for / 2.0 as boards from public.event_standings s
      join public.events e on e.id = s.event_id where e.slug = 'board-games-chess-men' order by s.team_year`);
    expect(rows.map((r) => [r.team_year, Number(r.boards)])).toEqual([[1, 1], [2, 3], [3, 6], [4, 5], [5, 1]]);
  });

  it("gives medals to the top three once every match is over (no final needed)", async () => {
    const medals = () =>
      db.query<{ medal: string; year: number }>(`
        select m.medal, t.year from public.event_medals m
        join public.events e on e.id = m.event_id join public.teams t on t.id = m.team_id
        where e.slug = 'board-games-chess-men' order by m.place`);
    // Round 1 isn't played here yet, so no medals.
    expect((await medals()).rows).toEqual([]);

    // Play round 1 as it went in production: Y2 won both boards against Y5; Y4 v Y3 drew both.
    const { rows: r1 } = await db.query<{ id: string; home: number; home_team: string; away_team: string }>(`
      select f.id, h.year as home, f.home_team_id as home_team, f.away_team_id as away_team from public.fixtures f
      join public.events e on e.id = f.event_id join public.teams h on h.id = f.home_team_id
      where e.slug = 'board-games-chess-men' and not exists (select 1 from public.match_events m where m.fixture_id = f.id)`);
    for (const f of r1) {
      const point = (team: string, side: string, points: number, board: number) =>
        db.query(
          `insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, board, occurred_at)
           values ($1, gen_random_uuid(), 'point', $2, $3, $4, $5, now())`,
          [f.id, team, side, points, board],
        );
      for (const board of [1, 2]) {
        if (f.home === 2) await point(f.home_team, "home", 2, board);
        else {
          await point(f.home_team, "home", 1, board);
          await point(f.away_team, "away", 1, board);
        }
      }
      await db.query(
        `insert into public.match_events (fixture_id, client_event_id, type, occurred_at) values ($1, gen_random_uuid(), 'full_time', now() + interval '1 second')`,
        [f.id],
      );
    }
    const { rows } = await medals();
    expect(rows).toEqual([
      { medal: "gold", year: 3 },
      { medal: "silver", year: 4 },
      { medal: "bronze", year: 2 },
    ]);
  });
});

describe("official placings (Connect Four)", () => {
  it("give Connect Four's medals from the organisers' final table", async () => {
    const { rows } = await db.query<{ medal: string; year: number; has_fixture: boolean }>(`
      select m.medal, t.year, m.fixture_id is not null as has_fixture from public.event_medals m
      join public.events e on e.id = m.event_id join public.teams t on t.id = m.team_id
      where e.slug = 'board-games-connect-four' order by m.place`);
    expect(rows).toEqual([
      { medal: "gold", year: 5, has_fixture: true },
      { medal: "silver", year: 4, has_fixture: true },
      { medal: "bronze", year: 3, has_fixture: true },
    ]);
  });
});

describe("official placings (Mortal Kombat women)", () => {
  it("give the announced medals and cancel the unplayed fixtures", async () => {
    const { rows } = await db.query<{ medal: string; year: number }>(`
      select m.medal, t.year from public.event_medals m
      join public.events e on e.id = m.event_id join public.teams t on t.id = m.team_id
      where e.slug = 'mortal-kombat-women' order by m.place`);
    expect(rows).toEqual([
      { medal: "gold", year: 5 },
      { medal: "silver", year: 4 },
      { medal: "bronze", year: 3 },
    ]);
    const { rows: open } = await db.query<{ n: number }>(`
      select count(*)::int as n from public.fixtures f join public.events e on e.id = f.event_id
      where e.slug = 'mortal-kombat-women' and f.status <> 'cancelled'`);
    expect(open[0].n).toBe(0);
  });
});

describe("Connect Four after its placings", () => {
  it("has no fixtures left showing as upcoming, and keeps its medals", async () => {
    const { rows } = await db.query<{ n: number }>(`
      select count(*)::int as n from public.fixtures f join public.events e on e.id = f.event_id
      where e.slug = 'board-games-connect-four' and f.status <> 'cancelled'`);
    expect(rows[0].n).toBe(0);
    const { rows: medals } = await db.query<{ n: number }>(`
      select count(*)::int as n from public.event_medals m join public.events e on e.id = m.event_id
      where e.slug = 'board-games-connect-four'`);
    expect(medals[0].n).toBe(3);
  });
});

describe("Draughts placings and Scrabble results", () => {
  it("gives Draughts the announced medals and cancels its unplayed fixtures", async () => {
    const { rows } = await db.query<{ medal: string; year: number }>(`
      select m.medal, t.year from public.event_medals m
      join public.events e on e.id = m.event_id join public.teams t on t.id = m.team_id
      where e.slug = 'board-games-draughts' order by m.place`);
    expect(rows).toEqual([
      { medal: "gold", year: 5 },
      { medal: "silver", year: 4 },
      { medal: "bronze", year: 3 },
    ]);
    const { rows: open } = await db.query<{ n: number }>(`
      select count(*)::int as n from public.fixtures f join public.events e on e.id = f.event_id
      where e.slug = 'board-games-draughts' and f.status <> 'cancelled'`);
    expect(open[0].n).toBe(0);
  });

  it("enters all ten Scrabble matches and gives the organisers' medals", async () => {
    // First five from 20261128221721, the last five from 20261202164604.
    const { rows } = await db.query<{ status: string; n: number }>(`
      select f.status::text as status, count(*)::int as n from public.fixtures f join public.events e on e.id = f.event_id
      where e.slug = 'board-games-scrabble' group by 1 order by 1`);
    expect(rows).toEqual([{ status: "full_time", n: 10 }]);
    // Boards won (a draw is half): Y5 7, Y3 6.5, Y2 3, Y4 3, Y1 0.5.
    const { rows: table } = await db.query<{ team_year: number; boards: number }>(`
      select s.team_year, s.score_for / 2.0 as boards from public.event_standings s
      join public.events e on e.id = s.event_id where e.slug = 'board-games-scrabble' order by s.team_year`);
    expect(table.map((r) => [r.team_year, Number(r.boards)])).toEqual([[1, 0.5], [2, 3], [3, 6.5], [4, 3], [5, 7]]);
    // Y2 and Y4 tie on the app's points; the organisers' 3-a-win table puts Y2 third.
    const { rows: medals } = await db.query<{ medal: string; year: number }>(`
      select m.medal, t.year from public.event_medals m join public.events e on e.id = m.event_id
      join public.teams t on t.id = m.team_id where e.slug = 'board-games-scrabble' order by m.place`);
    expect(medals).toEqual([
      { medal: "gold", year: 5 },
      { medal: "silver", year: 3 },
      { medal: "bronze", year: 2 },
    ]);
  });

  it("enters the last Scrabble matches only once", async () => {
    const file = "20261202164604_scrabble_final.sql";
    const then = await createTestDb(file);
    await rerunMigration(then, file);
    const { rows } = await then.query<{ n: number }>(`
      select count(*)::int as n from public.match_events m join public.fixtures f on f.id = m.fixture_id
      join public.events e on e.id = f.event_id where e.slug = 'board-games-scrabble' and m.type = 'full_time' and m.voided_at is null`);
    await then.close();
    expect(rows[0].n).toBe(10);
  }, 120_000);
});

describe("eFootball as played", () => {
  it("has the single-match knockout: gold Y5, silver Y4, bronze Y5", async () => {
    const { rows } = await db.query<{ tie: string; status: string; home: string; hs: number | null; as: number | null; away: string }>(`
      select f.tie, f.status::text as status, f.home_entrant as home, f.home_score as hs, f.away_score as as, f.away_entrant as away
      from public.fixtures f join public.events e on e.id = f.event_id
      where e.slug = 'mobile-games-efootball' order by f.kickoff_at, f.tie`);
    expect(rows.map((r) => `${r.tie} ${r.home} ${r.hs ?? "-"}-${r.as ?? "-"} ${r.away} ${r.status}`)).toEqual([
      "Q1 hm zeek 4-12 Cr7 full_time",
      "Q2 Pedri 11-2 Oluwadamilola full_time",
      "QF1 Mutech 5-7 Sharafa full_time",
      "QF2 Newton Lawal 6-3 Cr7 full_time",
      "QF3 Manuel 5-2 Pedri full_time",
      "QF4 Alvin 6-7 D'l Angelo full_time",
      "SF1 Newton Lawal 3-10 Sharafa full_time",
      "SF2 D'l Angelo 5-7 Manuel full_time",
      "3rd D'l Angelo 1-3 Newton Lawal full_time",
      "Final Sharafa 2-4 Manuel full_time",
    ]);
    const { rows: medals } = await db.query<{ medal: string; year: number }>(`
      select m.medal, t.year from public.event_medals m join public.events e on e.id = m.event_id
      join public.teams t on t.id = m.team_id where e.slug = 'mobile-games-efootball' order by m.place`);
    expect(medals).toEqual([{ medal: "gold", year: 5 }, { medal: "silver", year: 4 }, { medal: "bronze", year: 5 }]);
  });

  it("records the final only once", async () => {
    await rerunMigration(db, "20261129235118_efootball_final.sql");
    const { rows } = await db.query<{ n: number }>(
      "select count(*)::int as n from public.match_events where fixture_id = '4fb36384-1805-4144-b6b1-6af14bd96478' and voided_at is null",
    );
    expect(rows[0].n).toBe(3);
  });
});

describe("Free Fire", () => {
  it("is a mobile games event with its six matches and medals Y3, Y4, Y1", async () => {
    const { rows } = await db.query<{ tie: string; home: number; hs: number | null; as: number | null; away: number; status: string }>(`
      select f.tie, h.year as home, f.home_score as hs, f.away_score as as, a.year as away, f.status::text as status
      from public.fixtures f join public.events e on e.id = f.event_id
      join public.teams h on h.id = f.home_team_id join public.teams a on a.id = f.away_team_id
      where e.slug = 'mobile-games-free-fire' order by f.kickoff_at, f.tie`);
    expect(rows.map((r) => `${r.tie} Y${r.home} ${r.hs ?? "-"}-${r.as ?? "-"} Y${r.away} ${r.status}`)).toEqual([
      "M1 Y1 0-2 Y4 full_time",
      expect.stringMatching(/^M2 Y2 .* Y5 walkover$/),
      "SF1 Y1 0-2 Y3 full_time",
      "SF2 Y2 0-2 Y4 full_time",
      "3rd Y1 2-1 Y2 full_time",
      "Final Y3 2-0 Y4 full_time",
    ]);
    const { rows: medals } = await db.query<{ medal: string; year: number }>(`
      select m.medal, t.year from public.event_medals m join public.events e on e.id = m.event_id
      join public.teams t on t.id = m.team_id where e.slug = 'mobile-games-free-fire' order by m.place`);
    expect(medals).toEqual([
      { medal: "gold", year: 3 },
      { medal: "silver", year: 4 },
      { medal: "bronze", year: 1 },
    ]);
  });
});

describe("Call of Duty Mobile and Mortal Kombat placings", () => {
  const medals = async (slug: string, on = db) =>
    (
      await on.query<{ medal: string; year: number; athlete: string | null }>(
        `select m.medal, t.year, m.athlete_name as athlete from public.event_medals m
         join public.events e on e.id = m.event_id join public.teams t on t.id = m.team_id
         where e.slug = $1 order by m.place`,
        [slug],
      )
    ).rows.map((r) => `${r.medal} Y${r.year}${r.athlete ? ` ${r.athlete}` : ""}`);

  it("gives the announced medals, with the Mortal Kombat names", async () => {
    expect(await medals("mobile-games-codm")).toEqual(["gold Y3", "silver Y2", "bronze Y1"]);
    // Corrected by 20261130093941_mk_men_placings_fix.sql: silver Year 2, not Year 4.
    expect(await medals("mortal-kombat-men")).toEqual(["gold Y3 Fiyin", "silver Y2", "bronze Y5 Rahman"]);
    expect(await medals("mortal-kombat-women")).toEqual(["gold Y5 Chi Ife", "silver Y4 Mobolade", "bronze Y3 Temi"]);
  });

  it("cancels their unplayed fixtures, and is safe to run twice", async () => {
    const fix = "20261130093941_mk_men_placings_fix.sql";
    const then = await createTestDb(fix);
    await rerunMigration(then, "20261130090922_codm_mk_men_placings.sql");
    await rerunMigration(then, fix);
    const { rows } = await then.query<{ n: number }>(`
      select count(*)::int as n from public.fixtures f join public.events e on e.id = f.event_id
      where e.slug in ('mobile-games-codm', 'mortal-kombat-men') and f.status <> 'cancelled'`);
    expect(rows[0].n).toBe(0);
    expect(await medals("mortal-kombat-men", then)).toEqual(["gold Y3 Fiyin", "silver Y2", "bronze Y5 Rahman"]);
    await then.close();
  }, 120_000);
});

describe("basketball walkover Y1 v Y2", () => {
  const FIXTURE = "7e84032b-ef1b-4834-a3b9-9713761a377f";
  const MIGRATION = "20261130130137_basketball_walkover_20_0.sql";

  it("turns the console's 3–0 walkover into 20–0, once", async () => {
    // As in production: the fixture, with the walkover the console recorded.
    await db.exec(`
      insert into public.fixtures (id, event_id, stage, kickoff_at, home_team_id, away_team_id)
      select '${FIXTURE}', e.id, 'group', timestamptz '2026-11-30 12:00:00+00',
             (select id from public.teams where year = 1), (select id from public.teams where year = 2)
      from public.events e where e.slug = 'basketball';
      insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
      values ('${FIXTURE}', gen_random_uuid(), 'walkover', (select id from public.teams where year = 1), 'home', 3,
              timestamptz '2026-11-30 12:58:04+00');`);
    const score = async () =>
      (await db.query<{ s: string }>(`select status::text || ' ' || home_score || '-' || away_score as s from public.fixtures where id = '${FIXTURE}'`)).rows[0]?.s;
    expect(await score()).toBe("walkover 3-0");
    await rerunMigration(db, MIGRATION);
    expect(await score()).toBe("walkover 20-0");
    await rerunMigration(db, MIGRATION);
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.match_events where fixture_id = '${FIXTURE}' and voided_at is null`,
    );
    expect(rows[0].n).toBe(1);
    expect(await score()).toBe("walkover 20-0");
  });
});
