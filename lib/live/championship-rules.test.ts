import { describe, expect, it } from "vitest";
import { joinNames, medalPoints, multiplierGroups, type ChampionshipRules } from "./championship-rules";

const rules: ChampionshipRules = {
  rankBy: "points",
  points: { gold: 5, silver: 3, bronze: 1 },
  multipliers: {
    volleyball: { name: "Volleyball", multiplier: 3 },
    football: { name: "Football", multiplier: 3 },
    basketball: { name: "Basketball", multiplier: 3 },
    handball: { name: "Handball", multiplier: 3 },
  },
};

describe("championship rules", () => {
  it("multiplies a team sport's medals", () => {
    expect(medalPoints(rules, "gold", "football")).toBe(15);
    expect(medalPoints(rules, "silver", "volleyball")).toBe(9);
    expect(medalPoints(rules, "bronze", "handball")).toBe(3);
  });

  it("counts other sports once", () => {
    expect(medalPoints(rules, "gold", "board-games")).toBe(5);
    expect(medalPoints(rules, "silver", null)).toBe(3);
  });

  it("groups and names the team sports", () => {
    const groups = multiplierGroups(rules);
    expect(groups).toEqual([{ multiplier: 3, names: ["Basketball", "Football", "Handball", "Volleyball"] }]);
    expect(joinNames(groups[0].names)).toBe("Basketball, Football, Handball and Volleyball");
    expect(joinNames(["Chess"])).toBe("Chess");
  });
});
