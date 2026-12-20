import type { PlayerPosition } from "@/lib/fantasy/engine-types";

// The SEES HOD XI: the best player in each position, by fantasy points earned
// across every football match of the Games, and a bench: the best keeper left,
// then the best outfield players left, whatever their position. Pure, so it
// can be tested; the reads live in hod-xi.ts.
//
// Ranking: most points first, then most goals plus assists. A tie that's
// still level goes to a player the organisers named (`preferred`), then
// alphabetically.

export type XiCandidate = {
  id: string;
  name: string;
  year: number;
  position: PlayerPosition;
  photoUrl: string | null;
  points: number;
  goals: number;
  assists: number;
};

export type XiTie = {
  /** Who got the spot. */
  picked: string;
  /** Who missed out on the same points. */
  over: string;
  points: number;
  /** "goals plus assists" or the organisers' reason. */
  reason: string;
  /** A place in the XI, or the last place on the bench. */
  spot: "xi" | "bench";
};

export type HodXi = {
  /** Goalkeeper first, then defenders, midfielders, forwards; best first within each. */
  xi: XiCandidate[];
  /** The backup keeper, then the outfield players, best first. */
  bench: XiCandidate[];
  ties: XiTie[];
};

export const XI_POSITIONS: readonly PlayerPosition[] = ["GK", "DEF", "MID", "FWD"];

export type BenchShape = {
  /** Keepers on the bench (the best ones left). */
  keepers: number;
  /** Outfield players on the bench (the best left, any position). */
  outfield: number;
};

export function pickHodXi(
  candidates: XiCandidate[],
  formation: Record<PlayerPosition, number>,
  preferred: Record<string, string> = {},
  benchShape: BenchShape = { keepers: 1, outfield: 5 },
): HodXi {
  const ga = (p: XiCandidate) => p.goals + p.assists;
  const rank = (list: XiCandidate[]) =>
    list
      .filter((p) => p.points > 0)
      .sort(
        (a, b) =>
          b.points - a.points ||
          ga(b) - ga(a) ||
          Number(b.name in preferred) - Number(a.name in preferred) ||
          a.name.localeCompare(b.name),
      );
  const tie = (last: XiCandidate | undefined, next: XiCandidate | undefined, spot: XiTie["spot"]): XiTie[] =>
    last && next && last.points === next.points
      ? [{
          picked: last.name,
          over: next.name,
          points: last.points,
          reason: ga(last) !== ga(next) ? "goals plus assists" : (preferred[last.name] ?? "alphabetical order"),
          spot,
        }]
      : [];

  const xi: XiCandidate[] = [];
  const ties: XiTie[] = [];
  const left: XiCandidate[] = [];
  for (const position of XI_POSITIONS) {
    const ranked = rank(candidates.filter((p) => p.position === position));
    const count = formation[position];
    xi.push(...ranked.slice(0, count));
    left.push(...ranked.slice(count));
    // The last one in against the first one out, when they're level on points.
    ties.push(...tie(ranked[count - 1], ranked[count], "xi"));
  }

  const keepers = rank(left.filter((p) => p.position === "GK"));
  const outfield = rank(left.filter((p) => p.position !== "GK"));
  const bench = [...keepers.slice(0, benchShape.keepers), ...outfield.slice(0, benchShape.outfield)];
  ties.push(...tie(outfield[benchShape.outfield - 1], outfield[benchShape.outfield], "bench"));
  return { xi, bench, ties };
}

/**
 * A line as it stands on the pitch: the best in the middle, then out to each
 * side (3 → 3rd, 1st, 2nd; 4 → 3rd, 1st, 2nd, 4th). Takes the line best first.
 */
export function arrangeLine<T>(bestFirst: T[]): T[] {
  const n = bestFirst.length;
  const mid = Math.floor((n - 1) / 2);
  const slots: number[] = [];
  for (let k = 0; slots.length < n; k++) {
    for (const slot of k === 0 ? [mid] : [mid + k, mid - k]) if (slot >= 0 && slot < n) slots.push(slot);
  }
  const out = new Array<T>(n);
  bestFirst.forEach((p, i) => (out[slots[i]] = p));
  return out;
}
