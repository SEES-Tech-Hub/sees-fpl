"use client";

import Link from "next/link";
import { motion, MotionConfig } from "motion/react";
import { YearCrest } from "@/components/brand/year-crest";
import { FormLine, Move } from "@/components/fantasy/ranking-rows";
import { ordinal } from "@/lib/fantasy/format";
import { cn } from "@/lib/utils";

// The top three as a podium above the rankings table: 1st in the middle on
// the tallest step with a crown, 2nd on the left, 3rd on the right. The steps
// rise in one after another. Equal points share a rank, as in the table.

export type PodiumEntry = {
  managerId: string;
  teamName: string;
  yearGroup: number | null;
  rank: number;
  points: number;
  move: number | null;
  form: number[];
};

const STEP = { 1: "h-24", 2: "h-[4.5rem]", 3: "h-14" } as const;

export function Crown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 22 18" className={cn("h-[18px] w-[22px]", className)} aria-hidden>
      <path d="M2 16 L4 4 L9 10 L11 2 L13 10 L18 4 L20 16 Z" className="fill-highlight stroke-highlight-foreground/50" strokeWidth={1.2} strokeLinejoin="round" />
    </svg>
  );
}

export function RankingPodium({
  top,
  meId,
  linkToPoints,
  unit = "pts",
}: {
  top: PodiumEntry[];
  meId: string | null;
  linkToPoints: boolean;
  unit?: string;
}) {
  if (top.length < 3) return null;
  // Left to right: 2nd, 1st, 3rd.
  const order = [top[1], top[0], top[2]];
  return (
    <MotionConfig reducedMotion="user">
      <section aria-label="Top three" className="grid grid-cols-3 items-end gap-2 pt-2">
        {order.map((e, i) => {
          const place = (i === 1 ? 1 : i === 0 ? 2 : 3) as 1 | 2 | 3;
          const first = place === 1;
          const mine = e.managerId === meId;
          const body = (
            <>
              {first && (
                <motion.span initial={{ y: -8, opacity: 0, rotate: -12 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay: 0.55, type: "spring", stiffness: 380, damping: 14 }}>
                  <Crown />
                </motion.span>
              )}
              <YearCrest year={e.yearGroup} size={first ? 40 : 34} label={e.yearGroup ? `Year ${e.yearGroup}` : "No year"} />
              <span className={cn("max-w-full truncate px-1 text-[0.8125rem]", first ? "font-bold" : "font-semibold", mine && "underline decoration-2 underline-offset-2")}>
                {e.teamName}
              </span>
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: [0.15, 0, 0.3][i], type: "spring", stiffness: 260, damping: 24 }}
                style={{ originY: 1 }}
                className={cn(
                  "flex w-full flex-col items-center justify-center gap-0.5 rounded-t-xl",
                  STEP[place],
                  first ? "bg-highlight text-highlight-foreground" : "bg-secondary text-secondary-foreground",
                )}
              >
                <span className={cn("font-heading leading-none font-bold tabular-nums", first ? "text-2xl" : "text-xl")}>
                  {ordinal(e.rank)}
                </span>
                <span className="text-xs tabular-nums opacity-85">
                  {e.points} {unit}
                </span>
                {first && e.form.length > 1 && <FormLine form={e.form} />}
                {!first && <Move move={e.move} />}
              </motion.div>
            </>
          );
          return (
            <motion.div
              key={e.managerId}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: [0.1, 0, 0.2][i], type: "spring", stiffness: 420, damping: 30 }}
            >
              {linkToPoints ? (
                <Link
                  href={mine ? "/fantasy/points" : `/fantasy/points?manager=${e.managerId}`}
                  className="flex flex-col items-center gap-1 rounded-t-xl text-center outline-none focus-visible:ring-3 focus-visible:ring-ring"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex flex-col items-center gap-1 text-center">{body}</div>
              )}
            </motion.div>
          );
        })}
      </section>
    </MotionConfig>
  );
}
