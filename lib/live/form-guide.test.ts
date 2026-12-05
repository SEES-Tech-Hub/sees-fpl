import { describe, expect, it } from "vitest";
import type { FixtureCard } from "./fixture-card-types";
import { formGuide } from "./form-guide";

const MEN = "men-event";
const WOMEN = "women-event";

function card(
  eventId: string,
  stage: string,
  kickoffAt: string,
  home: string,
  away: string,
  homeScore: number,
  awayScore: number,
  status = "full_time",
): FixtureCard {
  const winner = homeScore > awayScore ? home : awayScore > homeScore ? away : null;
  return {
    id: `${home}-${away}-${kickoffAt}`,
    stage,
    kickoffAt,
    event: { id: eventId },
    sport: { slug: "football" },
    home: { id: home },
    away: { id: away },
    state: { status, homeScore, awayScore, winnerTeamId: winner },
  } as unknown as FixtureCard;
}

describe("formGuide", () => {
  // The 5 Dec report: Year 4 unbeaten in the men's league, but the women's
  // Y3 1–0 Y4 on 1 Dec showed as an L.
  const cards = [
    card(MEN, "league", "2026-11-30T14:00:00Z", "y1", "y4", 0, 7),
    card(WOMEN, "round_1", "2026-12-01T15:00:00Z", "y3", "y4", 1, 0),
    card(MEN, "league", "2026-12-02T06:30:00Z", "y2", "y4", 2, 3),
    card(MEN, "league", "2026-12-04T06:30:00Z", "y4", "y3", 3, 1),
    card(MEN, "league", "2026-12-05T09:00:00Z", "y5", "y4", 0, 0, "scheduled"),
    card(MEN, "final", "2026-12-09T15:00:00Z", "y4", "y5", 0, 1),
  ];

  it("counts only the table's event and league stage", () => {
    const form = formGuide(cards, MEN);
    expect(form.y4).toEqual(["W", "W", "W"]);
    expect(form.y3).toEqual(["L"]);
  });

  it("leaves out unfinished matches", () => {
    expect(formGuide(cards, MEN).y5).toBeUndefined();
  });

  it("is empty without an event", () => {
    expect(formGuide(cards, null)).toEqual({});
  });

  it("keeps the last five, oldest first, with draws", () => {
    const many = Array.from({ length: 6 }, (_, i) =>
      card(MEN, "league", `2026-11-2${i}T10:00:00Z`, "a", "b", i === 5 ? 1 : 0, i === 0 ? 1 : 0),
    );
    expect(formGuide(many, MEN).a).toEqual(["D", "D", "D", "D", "W"]);
  });
});
