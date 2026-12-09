"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

// The shootout kick by kick. Once it scrolls into view the kicks land one at
// a time with the running score, like it happened; with reduced motion they
// are all there at once.
export function ShootoutReveal({
  kicks,
  us,
  them,
}: {
  kicks: { ours: boolean; scored: boolean }[];
  us: string;
  them: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(kicks.length);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        let n = 0;
        setShown(0);
        const step = () => {
          n += 1;
          setShown(n);
          if (n < kicks.length) timer = window.setTimeout(step, 550);
        };
        timer = window.setTimeout(step, 400);
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [kicks.length]);

  const visible = kicks.slice(0, shown);
  const score = [visible.filter((k) => k.ours && k.scored).length, visible.filter((k) => !k.ours && k.scored).length];
  const rows = [
    { label: us, list: kicks.map((k, i) => ({ ...k, i })).filter((k) => k.ours) },
    { label: them, list: kicks.map((k, i) => ({ ...k, i })).filter((k) => !k.ours) },
  ];

  return (
    <div ref={ref} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <p className="text-xs font-semibold tracking-[0.12em] text-champion-lime uppercase">Penalties</p>
        <p className="font-heading text-2xl tabular-nums" aria-live="polite">
          {score[0]}–{score[1]}
        </p>
      </div>
      {rows.map((row, r) => (
        <div key={r} className="flex items-center gap-2">
          <span className={cn("w-16 shrink-0 text-sm", r === 0 ? "font-semibold" : "text-champion-muted")}>{row.label}</span>
          <ol className="flex flex-wrap gap-2">
            {row.list.map((k) => (
              <li
                key={k.i}
                aria-label={k.scored ? "Scored" : "Missed"}
                className={cn(
                  "flex size-8 items-center justify-center rounded-full",
                  k.i >= shown && "invisible",
                  k.i < shown && "champ-kick",
                  k.scored ? "bg-champion-lime text-champion-night" : "border-2 border-champion-muted/60 text-champion-muted",
                )}
              >
                {k.scored ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <X className="size-4" aria-hidden />}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
