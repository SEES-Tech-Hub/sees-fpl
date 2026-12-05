import type { FixtureCard } from "./fixture-card-types";

export type FormResult = "W" | "D" | "L";

/**
 * The football table's Form column: each team's last five finished results,
 * oldest first.
 *
 * Only the fixtures the table itself counts: the table's event (football
 * men) and its league stage. Until 5 Dec this took every finished football
 * match, so the women's round-1 game (Y3 1–0 Y4) showed as an "L" for an
 * unbeaten Year 4. Knockout matches stay out too, as they do in the table.
 */
export function formGuide(cards: FixtureCard[], eventId: string | null): Record<string, FormResult[]> {
  const form: Record<string, FormResult[]> = {};
  if (!eventId) return form;
  const finished = cards
    .filter(
      (c) =>
        c.event.id === eventId &&
        c.stage === "league" &&
        (c.state.status === "full_time" || c.state.status === "walkover"),
    )
    .sort((a, b) => (a.kickoffAt ?? "").localeCompare(b.kickoffAt ?? ""));
  for (const c of finished) {
    for (const side of ["home", "away"] as const) {
      const team = c[side];
      if (!team) continue;
      const mine = side === "home" ? c.state.homeScore : c.state.awayScore;
      const theirs = side === "home" ? c.state.awayScore : c.state.homeScore;
      const r: FormResult = c.state.winnerTeamId
        ? c.state.winnerTeamId === team.id
          ? "W"
          : "L"
        : mine === theirs
          ? "D"
          : (mine ?? 0) > (theirs ?? 0)
            ? "W"
            : "L";
      form[team.id] = [...(form[team.id] ?? []), r].slice(-5);
    }
  }
  return form;
}
