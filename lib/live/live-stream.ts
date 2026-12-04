"use client";

import { useSyncExternalStore } from "react";
import type { FixtureState } from "./live-state-types";

// The browser's side of the live push (lib/live/push.ts): one EventSource to
// /api/stream per tab, shared by every live hook on the page.
//
// - Opens when the first hook subscribes, closes when the last one leaves.
// - Closes while the tab is hidden and reopens when it's shown again, so a
//   phone in a pocket holds no connection.
// - The browser reconnects by itself after a drop (the server asks for 5 s).
// - `connected` tells the hooks they can poll slowly; while it's false they
//   poll at the normal rate, so nothing depends on the push working.

export type StreamMessage = { id: string; state: FixtureState; version: string };
type Listener = (message: StreamMessage) => void;

const listeners = new Set<Listener>();
const statusListeners = new Set<() => void>();
let source: EventSource | null = null;
let connected = false;

function setConnected(value: boolean) {
  if (connected === value) return;
  connected = value;
  statusListeners.forEach((l) => l());
}

function open() {
  if (source || typeof EventSource === "undefined" || document.visibilityState !== "visible") return;
  const es = new EventSource("/api/stream");
  source = es;
  es.onopen = () => setConnected(true);
  es.onerror = () => setConnected(false);
  es.addEventListener("fixture", (event) => {
    let message: StreamMessage;
    try {
      message = JSON.parse((event as MessageEvent<string>).data) as StreamMessage;
    } catch {
      return;
    }
    if (!message?.id || !message.state) return;
    listeners.forEach((l) => l(message));
  });
}

function close() {
  source?.close();
  source = null;
  setConnected(false);
}

function onVisibility() {
  if (document.visibilityState === "visible") open();
  else close();
}

/** Listen for pushed fixture states. Returns the unsubscribe function. */
export function subscribeToStream(listener: Listener): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", onVisibility);
    open();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      document.removeEventListener("visibilitychange", onVisibility);
      close();
    }
  };
}

/** Whether the push is connected right now (false on the server). */
export function useStreamConnected(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      statusListeners.add(onChange);
      return () => statusListeners.delete(onChange);
    },
    () => connected,
    () => false,
  );
}
