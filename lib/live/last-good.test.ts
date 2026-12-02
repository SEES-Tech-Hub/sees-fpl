import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { forgetLastGood, lastGood } = await import("./last-good");

describe("lastGood", () => {
  beforeEach(() => {
    forgetLastGood();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("returns fresh data when the read works", async () => {
    expect(await lastGood("k", async () => 1)).toBe(1);
    expect(await lastGood("k", async () => 2)).toBe(2);
  });

  it("serves the last good result when a later read fails", async () => {
    await lastGood("table", async () => ["Y5", "Y3"]);
    const result = await lastGood("table", async () => {
      throw new Error("canceling statement due to statement timeout");
    });
    expect(result).toEqual(["Y5", "Y3"]);
  });

  it("still throws when there's nothing to fall back on", async () => {
    await expect(
      lastGood("never-read", async () => {
        throw new Error("down");
      }),
    ).rejects.toThrow("down");
  });

  it("keeps results per key", async () => {
    await lastGood("a", async () => "A");
    await expect(
      lastGood("b", async () => {
        throw new Error("down");
      }),
    ).rejects.toThrow();
  });

  it("doesn't reuse a result older than six hours", async () => {
    vi.useFakeTimers();
    await lastGood("old", async () => "x");
    vi.advanceTimersByTime(6 * 60 * 60 * 1000 + 1);
    await expect(
      lastGood("old", async () => {
        throw new Error("down");
      }),
    ).rejects.toThrow("down");
    vi.useRealTimers();
  });

  it("reuses a fresh result without reading again", async () => {
    const load = vi.fn(async () => "x");
    await lastGood("fresh", load, 5000);
    await lastGood("fresh", load, 5000);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("shares one read between requests that arrive together", async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 10));
      return calls;
    };
    const [a, b, c] = await Promise.all([lastGood("burst", load), lastGood("burst", load), lastGood("burst", load)]);
    expect([a, b, c]).toEqual([1, 1, 1]);
    expect(calls).toBe(1);
  });
});
