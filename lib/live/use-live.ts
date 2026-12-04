"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { FixtureState } from "./live-state-types";
import { subscribeToStream, useStreamConnected, type StreamMessage } from "./live-stream";
import { parseTotals, type ReactionTotals } from "./reactions";

// Keeping public pages live. Since 4 Dec, changes are pushed the moment an
// official records them (lib/live/push.ts, lib/live/live-stream.ts), and
// polling the cached endpoints in app/api/live is the fallback: every
// PUSHED_POLL_MS while the push is connected, POLL_MS when it isn't.
//
// - Polls every POLL_MS while the tab is visible, and stops when it's hidden.
// - Coming back to the tab (or back online) fetches straight away.
// - After a failed poll it waits longer each time (up to a minute), and
//   reports "reconnecting" for a "Reconnecting…" pill.
//
// With the CDN holding each response for 15 s, a viewer is at most about
// POLL_MS + 15 s behind. 30 s (was 10 s until 2 Dec) keeps match-time load
// inside the free plans: every open page polls, and every change it notices
// re-renders the page on the server.

export const POLL_MS = 30_000;
/** The fallback poll while pushes are arriving: catches SQL Editor fixes and missed messages. */
export const PUSHED_POLL_MS = 60_000;
const MAX_BACKOFF_MS = 60_000;

export type LiveStatus = "live" | "reconnecting";

function usePoll<T>(url: string | null, onData: (data: T) => void, { immediate = false }: { immediate?: boolean } = {}): LiveStatus {
  const [status, setStatus] = useState<LiveStatus>("live");
  const onDataRef = useRef(onData);
  const pushed = useStreamConnected();
  const intervalRef = useRef(POLL_MS);
  useEffect(() => {
    onDataRef.current = onData;
    intervalRef.current = pushed ? PUSHED_POLL_MS : POLL_MS;
  });

  useEffect(() => {
    if (!url) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let stopped = false;
    let controller: AbortController | undefined;

    const schedule = (ms: number) => {
      clearTimeout(timer);
      if (!stopped && document.visibilityState === "visible") timer = setTimeout(tick, ms);
    };

    async function tick() {
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await fetch(url!, { cache: "no-store", signal: controller.signal });
        // Gone (a deleted fixture): nothing more will change, so stop.
        if (res.status === 404) {
          stopped = true;
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        onDataRef.current((await res.json()) as T);
        failures = 0;
        setStatus("live");
        schedule(intervalRef.current);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        failures += 1;
        setStatus("reconnecting");
        schedule(Math.min(intervalRef.current * 2 ** failures, MAX_BACKOFF_MS));
      }
    }

    const wake = () => {
      if (document.visibilityState === "visible") void tick();
      else clearTimeout(timer);
    };

    if (immediate) void tick();
    else schedule(intervalRef.current);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [url, immediate]);

  // A working push means the page is live even if a poll just failed.
  return pushed ? "live" : status;
}

/** Whether timestamp `a` is later than `b`. */
function newer(a: string, b: string) {
  return Date.parse(a) > Date.parse(b);
}

/** Calls `onMessage` for every pushed fixture state while the component is mounted. */
function useStream(onMessage: (message: StreamMessage) => void) {
  const ref = useRef(onMessage);
  useEffect(() => {
    ref.current = onMessage;
  });
  useEffect(() => subscribeToStream((m) => ref.current(m)), []);
}

/**
 * Live score, status and clock for many fixtures (home, sport pages).
 * Pass the states the server rendered; returns them kept up to date, keyed by id.
 */
export function useLiveFixtures(initial: FixtureState[]) {
  const [states, setStates] = useState(() => new Map(initial.map((f) => [f.id, f])));
  const merge = useCallback((fixtures: FixtureState[]) => {
    setStates((prev) => {
      let changed = false;
      const next = new Map(prev);
      for (const f of fixtures) {
        const old = prev.get(f.id);
        // A poll can be older than a push already shown: only move forward.
        if (!old || newer(f.updatedAt, old.updatedAt)) {
          next.set(f.id, f);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);
  useStream((m) => merge([m.state]));
  const status = usePoll<{ fixtures: FixtureState[] }>("/api/live", (data) => merge(data.fixtures));
  return { states, status };
}

/** What /api/live/<id> sends back. */
type FixturePoll = {
  state: FixtureState;
  version: string;
  /** The match's reaction totals, or null when reactions can't be read. */
  reactions?: unknown;
  /** Whether fans can react right now (kick-off to 15 minutes after full time). */
  reactionsOpen?: boolean;
};

/**
 * One fixture (the match page). The score and clock update in place; when
 * anything else changes (a new event, a lineup, results) the page reloads its
 * server data with router.refresh(). The same poll carries the live
 * reactions (lib/live/reactions.ts), which never trigger a reload. The first
 * poll goes straight away, so the reaction counts appear with the page.
 */
export function useLiveFixture(fixtureId: string, initial: FixtureState, initialVersion: string) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [reactions, setReactions] = useState<{ totals: ReactionTotals | null; open: boolean } | null>(null);
  const versionRef = useRef(initialVersion);
  const shownAt = useRef(initial.updatedAt);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const apply = useCallback(
    (next: FixtureState, version: string) => {
      // A poll can be up to 30 s old (Cloudflare's cache): never step back
      // from a newer state that was already pushed.
      if (newer(shownAt.current, next.updatedAt)) return;
      shownAt.current = next.updatedAt;
      setState(next);
      if (version !== versionRef.current) {
        versionRef.current = version;
        // One refresh, 6–10 s later: after every server's 5 s memory cache
        // (lib/live/last-good.ts) has caught up, and spread out so a goal
        // doesn't hit the server all at once. (It used to refresh twice.)
        timers.current.forEach(clearTimeout);
        timers.current = [setTimeout(() => router.refresh(), 6000 + Math.random() * 4000)];
      }
    },
    [router],
  );
  const onData = useCallback(
    (data: FixturePoll) => {
      apply(data.state, data.version);
      setReactions({ totals: parseTotals(data.reactions), open: data.reactionsOpen === true });
    },
    [apply],
  );
  useStream((m) => {
    if (m.id === fixtureId) apply(m.state, m.version);
  });
  const status = usePoll(`/api/live/${fixtureId}`, onData, { immediate: true });
  return { state, status, reactions };
}

/**
 * For pages built from many fixtures (tables, sport pages): refresh the
 * server data whenever any fixture's score or status changes. Refreshes are
 * spread over 6–10 s so viewers don't all arrive at once.
 */
export function useRefreshOnLiveChange() {
  const router = useRouter();
  const seen = useRef<Map<string, string> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useStream((m) => {
    if (!seen.current) return;
    if (seen.current.get(m.id) === m.state.updatedAt) return;
    seen.current = new Map(seen.current).set(m.id, m.state.updatedAt);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => router.refresh(), 6000 + Math.random() * 4000);
  });
  return usePoll<{ fixtures: FixtureState[] }>("/api/live", (data) => {
    const next = new Map(data.fixtures.map((f) => [f.id, f.updatedAt]));
    const before = seen.current;
    seen.current = next;
    if (!before) return;
    const changed = data.fixtures.some((f) => before.get(f.id) !== f.updatedAt);
    if (changed) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 6000 + Math.random() * 4000);
    }
  });
}
