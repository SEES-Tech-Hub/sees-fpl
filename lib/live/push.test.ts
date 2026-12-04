import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import type { FixtureState } from "./live-state-types";
import { addClient, broadcast, clientCount, COALESCE_MS, formatMessage, publishFixture, removeClient, type PushClient } from "./push";

const state = { id: "f1", status: "live", updatedAt: "2026-12-04T10:00:00Z" } as FixtureState;

function client() {
  const chunks: string[] = [];
  const c: PushClient = { send: (s) => void chunks.push(s) };
  return { c, chunks };
}

describe("live push", () => {
  const added: PushClient[] = [];
  const add = (c: PushClient) => {
    added.push(c);
    return addClient(c);
  };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    added.splice(0).forEach(removeClient);
    vi.useRealTimers();
  });

  it("formats one server-sent event per message", () => {
    expect(formatMessage({ id: "f1", state, version: "v1" })).toBe(
      `event: fixture\ndata: ${JSON.stringify({ id: "f1", state, version: "v1" })}\n\n`,
    );
  });

  it("sends a burst of changes to one fixture as one read and one message to everyone", async () => {
    const a = client();
    const b = client();
    add(a.c);
    add(b.c);
    const load = vi.fn(async () => ({ state, version: "v2" }));
    publishFixture("f1", load);
    publishFixture("f1", load);
    publishFixture("f1", load);
    await vi.advanceTimersByTimeAsync(COALESCE_MS + 10);
    expect(load).toHaveBeenCalledTimes(1);
    expect(a.chunks).toEqual([formatMessage({ id: "f1", state, version: "v2" })]);
    expect(b.chunks).toEqual(a.chunks);
  });

  it("does nothing (no database read) when nobody is connected", async () => {
    const load = vi.fn(async () => ({ state, version: "v" }));
    publishFixture("f1", load);
    await vi.advanceTimersByTimeAsync(COALESCE_MS + 10);
    expect(load).not.toHaveBeenCalled();
  });

  it("drops a connection that fails and keeps serving the rest", () => {
    const good = client();
    add({ send: () => { throw new Error("closed"); } });
    add(good.c);
    broadcast("x");
    expect(good.chunks).toEqual(["x"]);
    expect(clientCount()).toBe(1);
  });

  it("never throws when the read fails", async () => {
    const a = client();
    add(a.c);
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    publishFixture("f1", async () => { throw new Error("db down"); });
    await vi.advanceTimersByTimeAsync(COALESCE_MS + 10);
    expect(a.chunks).toEqual([]);
    spy.mockRestore();
  });
});
