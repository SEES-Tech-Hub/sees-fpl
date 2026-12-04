import "server-only";
import type { FixtureState } from "./live-state-types";

// Live push ("fan-out on write"), since 4 Dec on Render.
//
// Before, every open page polled /api/live every 30 s, whether or not anything
// had happened. Now:
//   1. every open public page keeps one connection to /api/stream
//      (server-sent events, app/api/stream/route.ts);
//   2. when an official records, undoes or changes anything, the console's
//      server action calls publishFixture (lib/live/actions.ts);
//   3. this reads the fixture's new state once and writes it down every open
//      connection, so a goal shows in a second or two, for everyone, at the
//      cost of one database read.
// Polling stays as a slow fallback (lib/live/use-live.ts) for anything that
// doesn't come through the console: SQL Editor fixes, a dropped connection,
// a server restart.
//
// This works because there's exactly one server (Render's free plan runs one
// instance), so "everyone connected" is everyone. With several servers each
// would need the news too (Supabase Realtime or Redis between them).
//
// The clients live on globalThis: Next bundles route handlers and server
// actions separately, so a plain module variable wouldn't be shared.

export type PushMessage = { id: string; state: FixtureState; version: string };
export type PushClient = { send: (chunk: string) => void };
type Loader = (fixtureId: string) => Promise<{ state: FixtureState; version: string } | null>;

/** Above this many open connections, new ones are turned away (they poll instead). */
export const MAX_CLIENTS = 2000;
/** Changes to one fixture within this window go out as one message. */
export const COALESCE_MS = 300;

type Hub = { clients: Set<PushClient>; pending: Map<string, ReturnType<typeof setTimeout>> };
const g = globalThis as typeof globalThis & { __seesLivePush?: Hub };
function hub(): Hub {
  g.__seesLivePush ??= { clients: new Set(), pending: new Map() };
  return g.__seesLivePush;
}

/** Adds an open connection. Returns false when full (the browser falls back to polling). */
export function addClient(client: PushClient): boolean {
  const { clients } = hub();
  if (clients.size >= MAX_CLIENTS) return false;
  clients.add(client);
  return true;
}

export function removeClient(client: PushClient) {
  hub().clients.delete(client);
}

export function clientCount() {
  return hub().clients.size;
}

/** One server-sent event. */
export function formatMessage(message: PushMessage): string {
  return `event: fixture\ndata: ${JSON.stringify(message)}\n\n`;
}

/** Sends a chunk to every connection; a connection that throws is dropped. */
export function broadcast(chunk: string) {
  for (const client of hub().clients) {
    try {
      client.send(chunk);
    } catch {
      removeClient(client);
    }
  }
}

/**
 * Tells everyone connected that a fixture changed. Bursts (a goal and its
 * assist, a sub) are sent as one message, COALESCE_MS later. Never throws:
 * a failed push only means viewers catch up on their next poll.
 */
export function publishFixture(fixtureId: string, load?: Loader) {
  const { pending, clients } = hub();
  if (clients.size === 0) return;
  clearTimeout(pending.get(fixtureId));
  pending.set(
    fixtureId,
    setTimeout(async () => {
      pending.delete(fixtureId);
      try {
        const loader = load ?? (await import("./live-state")).loadFixtureVersion;
        const result = await loader(fixtureId);
        if (result) broadcast(formatMessage({ id: fixtureId, ...result }));
      } catch (error) {
        console.error("[live] push failed", { fixtureId, error: error instanceof Error ? error.message : error });
      }
    }, COALESCE_MS),
  );
}
