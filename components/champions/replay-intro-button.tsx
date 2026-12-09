"use client";

import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { REPLAY_EVENT } from "./champions-intro";

/** Plays the champions intro again on this page. */
export function ReplayIntroButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(REPLAY_EVENT))}
      className={cn("inline-flex min-h-11 items-center gap-2 rounded-full border border-champion-line px-4 text-sm text-champion-ink hover:bg-champion-surface", className)}
    >
      <RotateCcw className="size-4" aria-hidden /> Replay the intro
    </button>
  );
}
