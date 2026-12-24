"use client";

import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";
import { SeesMark } from "@/components/brand/sees-mark";
import { Button } from "@/components/ui/button";
import { retryDelay, SLOW_AFTER_TRIES } from "./retry-delay";

/** Load the page the reader asked for. Opened directly, there isn't one, so go Home. */
function openPage() {
  if (window.location.pathname === "/waking") window.location.replace("/");
  else window.location.reload();
}

// Asks the health check (no database, no rendering) whether the server is
// back, and loads the page once it is. Waits longer each time.
export function WakingScreen() {
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let stopped = false;
    const timer = setTimeout(async () => {
      let awake = false;
      try {
        awake = (await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(20_000) })).ok;
      } catch {
        // Still down, or the phone lost its connection: try again.
      }
      if (stopped) return;
      if (awake) openPage();
      else setTries((n) => n + 1);
    }, retryDelay(tries, Math.random()));
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [tries]);

  const slow = tries >= SLOW_AFTER_TRIES;
  return (
    // Over everything: at "/" the app would otherwise add its dock and prompts.
    <main className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <SeesMark className="size-16 text-brand" tracesClassName="sees-traces-animate" ballClassName="motion-safe:animate-sees-ball" />
      <h1 className="font-heading text-3xl font-semibold text-brand">Waking up the Games Hub</h1>
      <p role="status" className="max-w-sm text-muted-foreground">
        {slow
          ? "This is taking longer than usual. We’re still trying, or you can come back in a few minutes."
          : "Our server is getting back on its feet. This page will open by itself, usually within a minute."}
      </p>
      <Button size="lg" variant="outline" className="min-h-11" onClick={openPage}>
        <RotateCw data-icon="inline-start" />
        Try now
      </Button>
    </main>
  );
}
