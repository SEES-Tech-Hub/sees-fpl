import type { Medal, MedalRow } from "./types";

// Where each year's medals came from: the medal table's rows opened up on
// /championship. A plain join of the medals (event_medals, the same view the
// medal table counts) with the sports catalogue, done here rather than in a
// new database view. The data is small (at most three medals an event), both
// halves are already cached, and it needs no migration.

/** One medal a year has won, ready to show. */
export type MedalWin = {
  medal: Medal;
  eventId: string;
  /** "Football (men)", or "Athletics · 100m" when the event's name doesn't say the sport. */
  label: string;
  /** For the link to the sport's page. Null if the event isn't in the catalogue yet. */
  sportSlug: string | null;
  /** The athlete, for individual races. */
  athleteName: string | null;
};

/** The sports catalogue, as getSports returns it. */
export type MedalCatalogue = readonly {
  slug: string;
  name: string;
  sortOrder: number;
  events: readonly { id: string; name: string }[];
}[];

const MEDAL_ORDER: Record<Medal, number> = { gold: 0, silver: 1, bronze: 2 };

/** The event's name, with its sport in front when the name doesn't already say it. */
export function medalEventLabel(sport: string, event: string): string {
  return event.toLowerCase().startsWith(sport.toLowerCase()) ? event : `${sport} · ${event}`;
}

/**
 * Each year's medals (keyed by team id), gold first, then silver and bronze;
 * within a colour, in the festival's sport order. Every medal is kept, even
 * one whose event isn't in the catalogue, so a year's list always has as many
 * medals as its row in the medal table.
 */
export function medalWinsByTeam(medals: readonly MedalRow[], sports: MedalCatalogue): Record<string, MedalWin[]> {
  const events = new Map<string, { label: string; sportSlug: string; sortOrder: number }>();
  for (const s of sports) {
    for (const e of s.events) events.set(e.id, { label: medalEventLabel(s.name, e.name), sportSlug: s.slug, sortOrder: s.sortOrder });
  }

  const byTeam: Record<string, { win: MedalWin; sortOrder: number }[]> = {};
  for (const m of medals) {
    const event = events.get(m.eventId);
    (byTeam[m.teamId] ??= []).push({
      win: {
        medal: m.medal,
        eventId: m.eventId,
        label: event?.label ?? "Another event",
        sportSlug: event?.sportSlug ?? null,
        athleteName: m.athleteName,
      },
      sortOrder: event?.sortOrder ?? Number.MAX_SAFE_INTEGER,
    });
  }

  const sorted: Record<string, MedalWin[]> = {};
  for (const [teamId, wins] of Object.entries(byTeam)) {
    sorted[teamId] = wins
      .sort(
        (a, b) =>
          MEDAL_ORDER[a.win.medal] - MEDAL_ORDER[b.win.medal] ||
          a.sortOrder - b.sortOrder ||
          a.win.label.localeCompare(b.win.label, "en", { numeric: true }) ||
          (a.win.athleteName ?? "").localeCompare(b.win.athleteName ?? ""),
      )
      .map((w) => w.win);
  }
  return sorted;
}
