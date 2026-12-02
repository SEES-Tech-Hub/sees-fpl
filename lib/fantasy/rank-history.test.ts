import { describe, expect, it } from "vitest";
import { buildRankHistory, rankJourney, rankValues, ranksByMatchday, type HistoryManager, type HistoryRow } from "./rank-history";

const matchdays = [
  { number: 1, deadlineAt: "2026-11-20T08:00:00Z" },
  { number: 2, deadlineAt: "2026-11-25T08:00:00Z" },
  { number: 3, deadlineAt: "2026-12-02T06:00:00Z" },
];

const mgr = (userId: string, totalPoints: number, createdAt = "2026-11-19T00:00:00Z"): HistoryManager => ({
  userId,
  rowId: `row-${userId}`,
  createdAt,
  totalPoints,
});
const row = (userId: string, matchdayNumber: number, netPoints: number): HistoryRow => ({ managerRowId: `row-${userId}`, matchdayNumber, netPoints });

describe("rankValues", () => {
  it("shares a rank on equal points and skips the next", () => {
    const r = rankValues([["a", 10], ["b", 12], ["c", 10], ["d", 4], ["e", null]]);
    expect(Object.fromEntries(r)).toEqual({ b: 1, a: 2, c: 2, d: 4 });
  });
});

describe("rank history", () => {
  // A starts top and slides; B climbs; C joins before MD2's deadline.
  const managers = [mgr("A", 70), mgr("B", 90), mgr("C", 60, "2026-11-22T00:00:00Z")];
  const rows = [
    row("A", 1, 50), row("B", 1, 30),
    row("A", 2, 10), row("B", 2, 30), row("C", 2, 45),
    row("A", 3, 10), row("B", 3, 30), row("C", 3, 15),
  ];
  const h = buildRankHistory(managers, rows, matchdays);

  it("keeps running totals, leaving out managers not playing yet", () => {
    expect(h.numbers).toEqual([1, 2, 3]);
    expect(h.totals.get("A")).toEqual([50, 60, 70]);
    expect(h.totals.get("B")).toEqual([30, 60, 90]);
    expect(h.totals.get("C")).toEqual([null, 45, 60]);
    expect(h.points.get("C")).toEqual([null, 45, 15]);
  });

  it("ranks each matchday among the managers asked about", () => {
    const all = ranksByMatchday(h, ["A", "B", "C"]);
    expect(all.ranks.get("A")).toEqual([1, 1, 2]);
    expect(all.ranks.get("B")).toEqual([2, 1, 1]);
    expect(all.ranks.get("C")).toEqual([null, 3, 3]);
    expect(all.counts).toEqual([2, 3, 3]);
    expect(ranksByMatchday(h, ["A", "C"]).ranks.get("C")).toEqual([null, 2, 2]);
  });

  it("uses the stored total for the latest matchday, so it matches the table", () => {
    const late = buildRankHistory([mgr("A", 75), mgr("D", 0, "2026-12-01T00:00:00Z")], [row("A", 1, 50), row("A", 2, 10), row("A", 3, 10)], matchdays);
    expect(late.totals.get("A")).toEqual([50, 60, 75]);
    expect(late.totals.get("D")).toEqual([null, null, 0]);
  });

  it("gives one manager's journey, best rank and the gap to the next rank", () => {
    const a = rankJourney(h, "A");
    expect(a.steps.map((s) => [s.matchdayNumber, s.rank, s.of, s.points, s.total])).toEqual([
      [1, 1, 2, 50, 50],
      [2, 1, 3, 10, 60],
      [3, 2, 3, 10, 70],
    ]);
    expect(a.best?.matchdayNumber).toBe(1);
    expect(a.chasing).toEqual({ rank: 1, behind: 20 });
    expect(a.leadBy).toBeNull();

    const b = rankJourney(h, "B");
    expect(b.chasing).toBeNull();
    expect(b.leadBy).toBe(20);

    const c = rankJourney(h, "C");
    expect(c.steps.map((s) => s.matchdayNumber)).toEqual([2, 3]);
    expect(c.chasing).toEqual({ rank: 2, behind: 10 });
  });
});
