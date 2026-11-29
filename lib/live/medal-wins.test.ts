import { describe, expect, it } from "vitest";
import { medalEventLabel, medalWinsByTeam, type MedalCatalogue } from "./medal-wins";
import type { Medal, MedalRow } from "./types";

const SPORTS: MedalCatalogue = [
  { slug: "football", name: "Football", sortOrder: 1, events: [{ id: "fb-men", name: "Football (men)" }] },
  {
    slug: "athletics",
    name: "Athletics",
    sortOrder: 8,
    events: [
      { id: "100m", name: "100m" },
      { id: "200m", name: "200m" },
      { id: "1500m", name: "1500m" },
    ],
  },
  { slug: "board-games", name: "Board Games", sortOrder: 10, events: [{ id: "chess", name: "Chess" }] },
];

const medal = (teamId: string, eventId: string, medal: Medal, athleteName: string | null = null): MedalRow => ({
  eventId,
  fixtureId: null,
  medal,
  place: { gold: 1, silver: 2, bronze: 3 }[medal],
  teamId,
  athleteName,
});

describe("medalEventLabel", () => {
  it("leaves names that already say the sport", () => {
    expect(medalEventLabel("Football", "Football (men)")).toBe("Football (men)");
    expect(medalEventLabel("Basketball", "Basketball")).toBe("Basketball");
    expect(medalEventLabel("Mortal Kombat", "Mortal Kombat (women)")).toBe("Mortal Kombat (women)");
  });

  it("puts the sport in front of names that don't", () => {
    expect(medalEventLabel("Athletics", "100m")).toBe("Athletics · 100m");
    expect(medalEventLabel("Table Tennis", "Men's singles")).toBe("Table Tennis · Men's singles");
    expect(medalEventLabel("Board Games", "Chess")).toBe("Board Games · Chess");
  });
});

describe("medalWinsByTeam", () => {
  it("lists each year's medals with the sport they came from", () => {
    const wins = medalWinsByTeam([medal("y3", "fb-men", "gold"), medal("y5", "fb-men", "silver"), medal("y3", "chess", "bronze")], SPORTS);
    expect(wins.y3).toEqual([
      { medal: "gold", eventId: "fb-men", label: "Football (men)", sportSlug: "football", athleteName: null },
      { medal: "bronze", eventId: "chess", label: "Board Games · Chess", sportSlug: "board-games", athleteName: null },
    ]);
    expect(wins.y5.map((w) => w.label)).toEqual(["Football (men)"]);
    expect(wins.y1).toBeUndefined();
  });

  it("orders gold, silver, bronze, then by sport, then by event (100m before 1500m)", () => {
    const wins = medalWinsByTeam(
      [
        medal("y2", "chess", "gold"),
        medal("y2", "1500m", "silver", "Ada"),
        medal("y2", "fb-men", "silver"),
        medal("y2", "100m", "silver", "Tolu"),
        medal("y2", "200m", "bronze", "Ada"),
        medal("y2", "fb-men", "gold"),
      ],
      SPORTS,
    );
    expect(wins.y2.map((w) => `${w.medal} ${w.label}${w.athleteName ? ` (${w.athleteName})` : ""}`)).toEqual([
      "gold Football (men)",
      "gold Board Games · Chess",
      "silver Football (men)",
      "silver Athletics · 100m (Tolu)",
      "silver Athletics · 1500m (Ada)",
      "bronze Athletics · 200m (Ada)",
    ]);
  });

  it("keeps two medals one year won in the same race", () => {
    const wins = medalWinsByTeam([medal("y4", "100m", "bronze", "Kemi"), medal("y4", "100m", "gold", "Seun")], SPORTS);
    expect(wins.y4.map((w) => [w.medal, w.athleteName])).toEqual([
      ["gold", "Seun"],
      ["bronze", "Kemi"],
    ]);
  });

  it("keeps a medal whose event isn't in the catalogue, last in its colour", () => {
    const wins = medalWinsByTeam([medal("y1", "new-event", "gold"), medal("y1", "chess", "gold")], SPORTS);
    expect(wins.y1).toEqual([
      expect.objectContaining({ label: "Board Games · Chess" }),
      { medal: "gold", eventId: "new-event", label: "Another event", sportSlug: null, athleteName: null },
    ]);
  });

  it("never loses a medal: each year's list matches its count", () => {
    const kinds: Medal[] = ["gold", "silver", "bronze"];
    const medals = Array.from({ length: 60 }, (_, i) => medal(`y${(i % 5) + 1}`, ["fb-men", "100m", "chess", "ghost"][i % 4], kinds[i % 3]));
    const wins = medalWinsByTeam(medals, SPORTS);
    for (const team of ["y1", "y2", "y3", "y4", "y5"]) {
      for (const kind of kinds) {
        const count = medals.filter((m) => m.teamId === team && m.medal === kind).length;
        expect(wins[team].filter((w) => w.medal === kind)).toHaveLength(count);
      }
    }
  });
});
