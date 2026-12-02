"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import { cn } from "@/lib/utils";

// The matchday pills on Points. Tapping one answers at once: the green pill
// slides over, the page keeps its shape and its numbers turn to dashes, and
// the new numbers pop in when the matchday arrives. Everything under
// <MatchdaySwitch> can read whether a switch is under way (usePointsSwitch).

type SwitchState = { pending: boolean; matchday: number };

const SwitchContext = createContext<SwitchState>({ pending: false, matchday: 0 });

export function usePointsSwitch() {
  return useContext(SwitchContext);
}

const spring = { type: "spring", stiffness: 520, damping: 38 } as const;

export type MatchdayPill = { number: number; href: string | null };

export function MatchdaySwitch({ pills, selected, children }: { pills: MatchdayPill[]; selected: number; children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [picked, setPicked] = useState(selected);
  const [shownFor, setShownFor] = useState(selected);
  // The page for a new matchday arrived (or Back was pressed): follow it.
  if (shownFor !== selected) {
    setShownFor(selected);
    setPicked(selected);
  }

  return (
    <SwitchContext.Provider value={{ pending, matchday: pending ? picked : selected }}>
      <MotionConfig reducedMotion="user" transition={spring}>
        <nav aria-label="Matchday" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
          <ul className="flex w-max gap-1 rounded-full bg-muted p-1">
            {pills.map((p) => {
              const on = p.number === picked;
              return (
                <li key={p.number}>
                  {p.href ? (
                    <Link
                      href={p.href}
                      scroll={false}
                      aria-current={p.number === selected ? "page" : undefined}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                        e.preventDefault();
                        if (p.number === picked) return;
                        setPicked(p.number);
                        startTransition(() => router.push(p.href!, { scroll: false }));
                      }}
                      className={cn(
                        "relative flex h-10 min-w-14 items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring",
                        on ? "text-primary-foreground" : "text-foreground hover:bg-background/60",
                      )}
                    >
                      {on && <motion.span layoutId="points-md-pill" className="absolute inset-0 rounded-full bg-primary shadow-card" />}
                      <motion.span className="relative" whileTap={{ scale: 0.9 }}>
                        MD{p.number}
                      </motion.span>
                    </Link>
                  ) : (
                    <span aria-disabled className="flex h-10 min-w-14 items-center justify-center px-3 text-sm font-semibold text-muted-foreground/60">
                      MD{p.number}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        {children}
      </MotionConfig>
    </SwitchContext.Provider>
  );
}

/** A number that turns to a shimmering dash while another matchday loads, and pops back in. */
export function PendingValue({ value, className, dash = "–" }: { value: ReactNode; className?: string; dash?: string }) {
  const { pending } = usePointsSwitch();
  if (pending) {
    return (
      <span className={cn(className, "motion-safe:animate-pulse")} aria-busy="true">
        {dash}
      </span>
    );
  }
  return (
    <motion.span
      key={String(value)}
      className={cn("inline-block", className)}
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 20 }}
    >
      {value}
    </motion.span>
  );
}

/** The matchday number being shown, or the one being switched to. */
export function SwitchMatchday() {
  return <>{usePointsSwitch().matchday}</>;
}

/** Fades what's inside while another matchday loads. */
export function PendingFade({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = usePointsSwitch();
  return <div className={cn("transition-opacity duration-200", pending && "opacity-60", className)}>{children}</div>;
}

/** Shows `children`, or a shimmering dash in their place while another matchday loads. */
export function PendingSwap({ children, className, dash = "–" }: { children: ReactNode; className?: string; dash?: string }) {
  const { pending } = usePointsSwitch();
  if (!pending) return <>{children}</>;
  return (
    <span className={cn(className, "motion-safe:animate-pulse")} aria-busy="true">
      {dash}
    </span>
  );
}
