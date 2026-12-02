// Where each manager stood after every matchday, worked out from the points
// already stored per manager per matchday (manager_matchday_points): a
// running total, then a rank among everyone who was playing by then. Plain
// functions so they can be tested without a database.
//
// The latest matchday uses each manager's stored total_points, the same
// number the rankings table sorts by, so the last point on a rank chart is
// always the rank the table shows. Equal points share a rank, as in the table.

export type HistoryManager = {
  /** The manager's user id (what pages and rankings use). */
  userId: string;
  /** managers.id, what the points rows point at. */
  rowId: string;
  createdAt: string;
  totalPoints: number;
};

export type HistoryRow = { managerRowId: string; matchdayNumber: number; netPoints: number };

export type HistoryMatchday = { number: number; deadlineAt: string | null };

export type RankHistory = {
  /** Matchday numbers with stored points, in order. */
  numbers: number[];
  /** Running total after each matchday in `numbers`; null = not playing yet. */
  totals: Map<string, (number | null)[]>;
  /** Points scored in each matchday in `numbers`; null = no team that matchday. */
  points: Map<string, (number | null)[]>;
};

export function buildRankHistory(managers: HistoryManager[], rows: HistoryRow[], matchdays: HistoryMatchday[]): RankHistory {
  const numbers = [...new Set(rows.map((r) => r.matchdayNumber))].filter((n) => n > 0).sort((a, b) => a - b);
  const deadline = new Map(matchdays.map((m) => [m.number, m.deadlineAt]));
  const byRow = new Map<string, Map<number, number>>();
  for (const r of rows) {
    const m = byRow.get(r.managerRowId) ?? new Map<number, number>();
    m.set(r.matchdayNumber, (m.get(r.matchdayNumber) ?? 0) + r.netPoints);
    byRow.set(r.managerRowId, m);
  }

  const totals = new Map<string, (number | null)[]>();
  const points = new Map<string, (number | null)[]>();
  for (const mgr of managers) {
    const mine = byRow.get(mgr.rowId);
    let run = 0;
    let playing = false;
    const t: (number | null)[] = [];
    const p: (number | null)[] = [];
    numbers.forEach((n, i) => {
      const scored = mine?.get(n);
      if (scored !== undefined) {
        run += scored;
        playing = true;
      }
      const due = deadline.get(n);
      if (!playing && due && mgr.createdAt <= due) playing = true;
      p.push(scored ?? null);
      const last = i === numbers.length - 1;
      // The rankings table ranks every manager on total_points, so the latest
      // matchday does too (a team made after its deadline sits on 0).
      t.push(last ? mgr.totalPoints : playing ? run : null);
    });
    totals.set(mgr.userId, t);
    points.set(mgr.userId, p);
  }
  return { numbers, totals, points };
}

/** Rank by value, highest first; equal values share a rank. Nulls are left out. */
export function rankValues(values: Iterable<[string, number | null]>): Map<string, number> {
  const list = [...values].filter((v): v is [string, number] => v[1] !== null).sort((a, b) => b[1] - a[1]);
  const ranks = new Map<string, number>();
  let rank = 0;
  list.forEach(([id, v], i) => {
    if (i === 0 || v !== list[i - 1][1]) rank = i + 1;
    ranks.set(id, rank);
  });
  return ranks;
}

/** Each manager's rank after each matchday, among `ids` only (a year, a league). */
export function ranksByMatchday(h: RankHistory, ids: Iterable<string>): { ranks: Map<string, (number | null)[]>; counts: number[] } {
  const set = [...ids].filter((id) => h.totals.has(id));
  const ranks = new Map<string, (number | null)[]>(set.map((id) => [id, []]));
  const counts: number[] = [];
  h.numbers.forEach((_, i) => {
    const at = rankValues(set.map((id) => [id, h.totals.get(id)![i]]));
    counts.push(at.size);
    for (const id of set) ranks.get(id)!.push(at.get(id) ?? null);
  });
  return { ranks, counts };
}

export type JourneyStep = {
  matchdayNumber: number;
  rank: number;
  /** How many managers were ranked that matchday. */
  of: number;
  /** Points scored that matchday (null = no team that matchday). */
  points: number | null;
  /** Running total after that matchday. */
  total: number;
};

export type RankJourney = {
  steps: JourneyStep[];
  best: JourneyStep | null;
  /** The next rank up and how many points short of it; null when 1st. */
  chasing: { rank: number; behind: number } | null;
  /** Points clear of 2nd when 1st; null otherwise. */
  leadBy: number | null;
};

/** One manager's rank after every matchday they played, among everyone. */
export function rankJourney(h: RankHistory, userId: string): RankJourney {
  const { ranks, counts } = ranksByMatchday(h, h.totals.keys());
  const mine = ranks.get(userId);
  const totals = h.totals.get(userId);
  const steps: JourneyStep[] = [];
  h.numbers.forEach((n, i) => {
    const rank = mine?.[i];
    const total = totals?.[i];
    if (rank == null || total == null) return;
    steps.push({ matchdayNumber: n, rank, of: counts[i], points: h.points.get(userId)?.[i] ?? null, total });
  });
  const best = steps.reduce<JourneyStep | null>((b, s) => (!b || s.rank < b.rank ? s : b), null);

  const last = h.numbers.length - 1;
  const now = steps.at(-1);
  let chasing: RankJourney["chasing"] = null;
  let leadBy: number | null = null;
  if (now && now.matchdayNumber === h.numbers[last]) {
    const others = [...h.totals.entries()].filter(([id]) => id !== userId).map(([, t]) => t[last]).filter((t): t is number => t !== null);
    const above = others.filter((t) => t > now.total);
    if (above.length > 0) {
      const next = Math.min(...above);
      chasing = { rank: above.filter((t) => t > next).length + 1, behind: next - now.total };
    } else if (now.rank === 1) {
      const below = others.filter((t) => t <= now.total);
      leadBy = below.length > 0 ? now.total - Math.max(...below) : null;
    }
  }
  return { steps, best, chasing, leadBy };
}
