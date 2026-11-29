import type { Medal } from "./types";

// How the championship is scored, as the championship page explains it: the
// points per medal (championship_settings) and the sports whose medals count
// more than once (sports.championship_multiplier, the team sports ×3). Pure
// functions; the reader is sharedChampionshipRules in shared-results.ts.

export type ChampionshipRules = {
  rankBy: "medals" | "points";
  points: Record<Medal, number>;
  /** Sports whose medals count more than once, by slug. */
  multipliers: Record<string, { name: string; multiplier: number }>;
};

/** The points one medal is worth, from the sport it was won in. */
export function medalPoints(rules: ChampionshipRules, medal: Medal, sportSlug: string | null): number {
  const multiplier = (sportSlug && rules.multipliers[sportSlug]?.multiplier) || 1;
  return rules.points[medal] * multiplier;
}

/** The sports that count more than once, grouped by how many times: [{ multiplier: 3, names: [...] }]. */
export function multiplierGroups(rules: ChampionshipRules): { multiplier: number; names: string[] }[] {
  const groups = new Map<number, string[]>();
  for (const { name, multiplier } of Object.values(rules.multipliers)) {
    if (multiplier > 1) groups.set(multiplier, [...(groups.get(multiplier) ?? []), name]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => b - a)
    .map(([multiplier, names]) => ({ multiplier, names: names.sort((a, b) => a.localeCompare(b)) }));
}

/** "Football, Basketball and Volleyball" */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
