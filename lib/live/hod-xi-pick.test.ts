import { describe, expect, it } from "vitest";
import { arrangeLine, pickHodXi, type XiCandidate } from "./hod-xi-pick";

const p = (name: string, position: XiCandidate["position"], points: number, goals = 0, assists = 0): XiCandidate => ({
  id: name,
  name,
  year: 4,
  position,
  photoUrl: null,
  points,
  goals,
  assists,
});

const one = { GK: 1, DEF: 1, MID: 1, FWD: 1 };

describe("pickHodXi", () => {
  it("takes the top scorers in each position, keeper first", () => {
    const { xi, bench } = pickHodXi(
      [p("F1", "FWD", 20), p("G1", "GK", 18), p("G2", "GK", 11), p("D1", "DEF", 29), p("M1", "MID", 44), p("M2", "MID", 35)],
      one,
    );
    expect(xi.map((x) => x.name)).toEqual(["G1", "D1", "M1", "F1"]);
    expect(bench.map((x) => x.name)).toEqual(["G2", "M2"]);
  });

  it("breaks a points tie on goals plus assists", () => {
    const { xi, ties } = pickHodXi([p("Esosa", "DEF", 17, 1, 0), p("Sam", "DEF", 17, 0, 2)], one);
    expect(xi[0].name).toBe("Sam");
    expect(ties).toEqual([{ picked: "Sam", over: "Esosa", points: 17, reason: "goals plus assists", spot: "xi" }]);
  });

  it("gives a dead heat to the organisers' pick, with their reason", () => {
    const { xi, ties } = pickHodXi([p("Samuel", "FWD", 17, 2), p("Micheal", "FWD", 17, 2)], one, { Micheal: "reached the final" });
    expect(xi[0].name).toBe("Micheal");
    expect(ties[0]).toMatchObject({ picked: "Micheal", over: "Samuel", reason: "reached the final" });
  });

  it("leaves out players without points and reports no tie when the next one is behind", () => {
    const { xi, bench, ties } = pickHodXi([p("A", "MID", 10), p("B", "MID", 9), p("Z", "GK", 0)], one);
    expect(xi.map((x) => x.name)).toEqual(["A"]);
    expect(bench.map((x) => x.name)).toEqual(["B"]);
    expect(ties).toEqual([]);
  });
});

describe("the bench", () => {
  it("is the best keeper left, then the best outfield players left in any position", () => {
    const { bench, ties } = pickHodXi(
      [
        p("G1", "GK", 18), p("G2", "GK", 11), p("G3", "GK", 4),
        p("D1", "DEF", 29), p("D2", "DEF", 17, 1), p("D3", "DEF", 16, 1),
        p("M1", "MID", 44), p("M2", "MID", 17, 2), p("Salahu", "MID", 15, 0, 1), p("Praise", "MID", 15, 2),
        p("F1", "FWD", 20), p("F2", "FWD", 17, 2),
      ],
      one,
      {},
      { keepers: 1, outfield: 4 },
    );
    expect(bench.map((x) => x.name)).toEqual(["G2", "F2", "M2", "D2", "D3"]);
    expect(ties).toEqual([]);
  });

  it("notes a tie for the last bench place", () => {
    const { bench, ties } = pickHodXi(
      [p("M1", "MID", 44), p("Salahu", "MID", 15, 0, 1), p("Praise", "MID", 15, 2)],
      one,
      {},
      { keepers: 1, outfield: 1 },
    );
    expect(bench.map((x) => x.name)).toEqual(["Praise"]);
    expect(ties).toEqual([{ picked: "Praise", over: "Salahu", points: 15, reason: "goals plus assists", spot: "bench" }]);
  });
});

describe("arrangeLine", () => {
  it("puts the best in the middle and the rest out to each side", () => {
    expect(arrangeLine([1])).toEqual([1]);
    expect(arrangeLine([1, 2, 3])).toEqual([3, 1, 2]);
    expect(arrangeLine([1, 2, 3, 4])).toEqual([3, 1, 2, 4]);
    expect(arrangeLine([1, 2, 3, 4, 5])).toEqual([5, 3, 1, 2, 4]);
  });
});
