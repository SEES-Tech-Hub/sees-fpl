import { describe, expect, it } from "vitest";
import { buildChampionsStory, championOf, type StoryEvent, type StoryFixture } from "./champions-story";

const Y4 = "t4";
const fx = (id: string, stage: string, home: [string, number], away: [string, number], score: [number, number], extra: Partial<StoryFixture> = {}): StoryFixture => ({
  id, stage, status: "full_time", kickoffAt: `2026-12-0${id.slice(1)}T10:00:00Z`,
  homeTeamId: home[0], homeYear: home[1], awayTeamId: away[0], awayYear: away[1],
  homeScore: score[0], awayScore: score[1], homeShootout: null, awayShootout: null,
  winnerTeamId: score[0] > score[1] ? home[0] : score[1] > score[0] ? away[0] : null, ...extra,
});
const goal = (fixtureId: string, teamId: string, playerName: string, otherPlayerName: string | null = null, extra: Partial<StoryEvent> = {}): StoryEvent => ({
  fixtureId, type: "goal", teamId, playerId: playerName, playerName, otherPlayerName, isPenalty: false, isOwnGoal: false, scored: null, minute: null, ...extra,
});
const kick = (fixtureId: string, teamId: string, scored: boolean): StoryEvent => ({
  fixtureId, type: "shootout_kick", teamId, playerId: null, playerName: null, otherPlayerName: null, isPenalty: false, isOwnGoal: false, scored, minute: null,
});

const fixtures = [
  fx("f1", "league", ["t1", 1], [Y4, 4], [0, 4]),
  fx("f2", "league", ["t2", 2], [Y4, 4], [2, 3]),
  fx("f3", "league", ["t5", 5], [Y4, 4], [1, 1]),
  fx("f4", "final", [Y4, 4], ["t5", 5], [1, 1], { homeShootout: 2, awayShootout: 1, winnerTeamId: Y4 }),
  fx("f5", "league", ["t2", 2], ["t3", 3], [5, 0]),
];
const events: StoryEvent[] = [
  goal("f1", Y4, "Alvin", "Benz"), goal("f1", Y4, "Success"), goal("f1", Y4, "Toheeb", null, { isPenalty: true }), goal("f1", Y4, "Success", "Alvin"),
  goal("f2", "t2", "Yasin"), goal("f2", "t2", "Esosa"), goal("f2", Y4, "Dabby", "Success"), goal("f2", Y4, "Alvin", "Dabby"), goal("f2", Y4, "Success"),
  goal("f3", "t5", "Drey"), goal("f3", Y4, "Alvin", "Marshall"),
  { ...goal("f3", Y4, "Marshall"), type: "man_of_the_match", teamId: null },
  goal("f4", "t5", "Praise"), goal("f4", Y4, "Sarafa"),
  kick("f4", Y4, true), kick("f4", "t5", false), kick("f4", Y4, true), kick("f4", "t5", true),
  goal("f5", "t2", "Nobody"),
];
const squad = ["Alvin", "Success", "Marshall"].map((n) => ({ id: n, name: n, position: "MID", photoUrl: null }));

describe("championOf", () => {
  it("is the winner of the played final", () => expect(championOf(fixtures)).toBe(Y4));
  it("is null before the final", () => expect(championOf(fixtures.filter((f) => f.stage !== "final"))).toBeNull());
});

describe("buildChampionsStory", () => {
  const story = buildChampionsStory({ fixtures, events, squad })!;

  it("counts the record with the final as a draw won on pens", () => {
    expect(story).toMatchObject({ year: 4, played: 4, won: 2, drawn: 2, lost: 0, goalsFor: 9, goalsAgainst: 4, cleanSheets: 1 });
    expect(story.final).toMatchObject({ result: "drawn", wonOnPens: true, shootout: { for: 2, against: 1 } });
    expect(story.final!.shootout!.kicks).toEqual([
      { ours: true, scored: true }, { ours: false, scored: false }, { ours: true, scored: true }, { ours: false, scored: true },
    ]);
  });

  it("tells each match from the champions' side", () => {
    expect(story.matches.map((m) => [m.opponentYear, m.kind, m.maxDeficit])).toEqual([
      [1, "thrashing", 0], [2, "comeback", 2], [5, "fightback", 1], [5, "final", 1],
    ]);
    expect(story.matches[1].goals.map((g) => g.after)).toEqual([[0, 1], [0, 2], [1, 2], [2, 2], [3, 2]]);
    expect(story.matches[2].motm).toBe("Marshall");
  });

  it("ranks scorers, assisters and men of the match", () => {
    expect(story.scorers.slice(0, 2)).toEqual([
      { name: "Alvin", playerId: "Alvin", count: 3 },
      { name: "Success", playerId: "Success", count: 3 },
    ]);
    expect(story.assisters[0]).toMatchObject({ name: "Alvin", count: 1 });
    expect(story.motm).toEqual([{ name: "Marshall", playerId: "Marshall", count: 1 }]);
  });

  it("is null without a decided final", () => {
    expect(buildChampionsStory({ fixtures: fixtures.slice(0, 3), events, squad })).toBeNull();
  });
});
