import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { wrappedCards } from "./cards";

const f = (id: string, sport: string, name: string, stage = "final") => ({ id, stage, event: { name }, sport: { slug: sport } });

describe("wrappedCards", () => {
  it("links each final to its own match, men's and women's football apart", () => {
    const cards = wrappedCards([
      f("semi", "football", "Football (men)", "semi_final"),
      f("w", "football", "Football (women)"),
      f("m", "football", "Football (men)"),
      f("v", "volleyball", "Volleyball"),
    ]);
    const href = (label: string) => cards.find((c) => c.link?.label === label)?.link?.href;
    expect(href("See the final")).toBe("/matches/m");
    expect(href("See the women’s final")).toBe("/matches/w");
    expect(href("See the volleyball final")).toBe("/matches/v");
    expect(href("Meet the HOD XI")).toBe("/hod-xi");
  });

  it("falls back to the sport's page when the final isn't there", () => {
    expect(wrappedCards([])[1].link?.href).toBe("/sports/football");
  });

  it("has a picture for all twelve cards", () => {
    const cards = wrappedCards([]);
    expect(cards).toHaveLength(12);
    for (const c of cards) expect(existsSync(join(process.cwd(), "public", c.src)), c.src).toBe(true);
  });
});
