import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// Runs public/sw.js with stand-ins for the browser, and asks it for a page.
async function openPage(network: () => Promise<Response>, saved: Record<string, string>) {
  type Listener = (event: unknown) => void;
  const listeners: Record<string, Listener> = {};
  runInNewContext(readFileSync(join(process.cwd(), "public/sw.js"), "utf8"), {
    self: { addEventListener: (type: string, fn: Listener) => (listeners[type] = fn), location: { origin: "https://games.test" } },
    caches: { match: async (url: string) => (saved[url] ? new Response(saved[url]) : undefined) },
    fetch: network,
    URL,
    Response,
  });
  let answer: Promise<Response> | undefined;
  listeners.fetch({
    request: { method: "GET", mode: "navigate", url: "https://games.test/hod-xi" },
    preloadResponse: Promise.resolve(undefined),
    respondWith: (r: Promise<Response>) => (answer = r),
  });
  return (await answer!).text();
}

const saved = { "/offline": "offline page", "/waking": "waking page" };
const answers = (status: number) => async () => new Response("from the network", { status });

describe("service worker page loads", () => {
  it("shows the waking page when the server is down", async () => {
    for (const status of [502, 503, 504, 521]) expect(await openPage(answers(status), saved)).toBe("waking page");
  });

  it("passes on real pages, including the app's own errors", async () => {
    for (const status of [200, 404, 500]) expect(await openPage(answers(status), saved)).toBe("from the network");
  });

  it("shows the offline page with no connection", async () => {
    expect(await openPage(() => Promise.reject(new TypeError("Failed to fetch")), saved)).toBe("offline page");
  });

  it("passes the error on if the waking page isn't saved", async () => {
    expect(await openPage(answers(502), {})).toBe("from the network");
  });
});
