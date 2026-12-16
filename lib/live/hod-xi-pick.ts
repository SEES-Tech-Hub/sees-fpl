import type { PlayerPosition } from "@/lib/fantasy/engine-types";

// The SEES HOD XI: the best player in each position, by fantasy points earned
// across every football match of the Games. Pure, so it can be tested; the
// reads live in hod-xi.ts.
//
// In each position: most points first, then most goals plus assists. A tie
// that's still level goes to a player the organisers named (`preferred`),
// then alphabetically.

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
};

export type HodXi = {
  /** Goalkeeper first, then defenders, midfielders, forwards; best first within each. */
  xi: XiCandidate[];
  /** The next best in each position, in the same order. */
  bench: XiCandidate[];
  ties: XiTie[];
};

export const XI_POSITIONS: readonly PlayerPosition[] = ["GK", "DEF", "MID", "FWD"];

export function pickHodXi(
  candidates: XiCandidate[],
  formation: Record<PlayerPosition, number>,
  preferred: Record<string, string> = {},
): HodXi {
  const xi: XiCandidate[] = [];
  const bench: XiCandidate[] = [];
  const ties: XiTie[] = [];
  const ga = (p: XiCandidate) => p.goals + p.assists;

  for (const position of XI_POSITIONS) {
    const ranked = candidates
      .filter((p) => p.position === position && p.points > 0)
      .sort(
        (a, b) =>
          b.points - a.points ||
          ga(b) - ga(a) ||
          Number(b.name in preferred) - Number(a.name in preferred) ||
          a.name.localeCompare(b.name),
      );
    const count = formation[position];
    xi.push(...ranked.slice(0, count));
    const next = ranked[count];
    if (next) bench.push(next);

    // The last one in against the first one out, when they're level on points.
    const last = ranked[count - 1];
    if (last && next && last.points === next.points) {
      ties.push({
        picked: last.name,
        over: next.name,
        points: last.points,
        reason: ga(last) !== ga(next) ? "goals plus assists" : (preferred[last.name] ?? "alphabetical order"),
      });
    }
  }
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
