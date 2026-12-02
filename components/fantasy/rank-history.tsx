"use client";

import { motion, MotionConfig } from "motion/react";
import { CircuitPattern } from "@/components/fantasy/patterns";
import { ordinal } from "@/lib/fantasy/format";
import type { JourneyStep, RankJourney } from "@/lib/fantasy/rank-history";
import { cn } from "@/lib/utils";

// Rank history on the Points tab: the overall rank after every matchday as a
// line, 1st at the top, so a slide down the table reads as a line going down.
// The line draws itself in from Matchday 1 the first time the card is on
// screen; matchdays still to come are a faint dotted line.

const W = 340;
const H = 176;
const LEFT = 34;
const RIGHT = 14;
const TOP = 16;
const BOTTOM = 26;

/** 1, 2, 5, 10, 25, 50, 100… at or above n, so the axis labels stay round. */
function roundUp(n: number) {
  for (const base of [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]) if (base >= n) return base;
  return Math.ceil(n / 1000) * 1000;
}

function move(now: JourneyStep, before: JourneyStep | undefined) {
  if (!before) return 0;
  return before.rank - now.rank;
}

export function RankHistoryCard({ journey, matchdayNumbers }: { journey: RankJourney; matchdayNumbers: number[] }) {
  const { steps } = journey;
  const now = steps.at(-1);
  if (!now) return null;
  const before = steps.at(-2);
  const change = move(now, before);

  const worst = Math.max(...steps.map((s) => s.rank), ...steps.map((s) => s.of));
  const yMax = Math.max(2, roundUp(worst));
  const y = (rank: number) => TOP + ((rank - 1) / (yMax - 1)) * (H - TOP - BOTTOM);
  const numbers = matchdayNumbers.length > 0 ? matchdayNumbers : steps.map((s) => s.matchdayNumber);
  const span = Math.max(1, numbers.length - 1);
  const xOf = new Map(numbers.map((n, i) => [n, LEFT + 8 + (i / span) * (W - LEFT - RIGHT - 16)]));
  const x = (n: number) => xOf.get(n) ?? LEFT;
  const pts = steps.map((s) => [x(s.matchdayNumber), y(s.rank)] as const);
  const line = pts.map(([px, py], i) => `${i === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`).join(" ");
  const area = pts.length > 1 ? `${line} L${pts.at(-1)![0].toFixed(1)} ${H - BOTTOM} L${pts[0][0].toFixed(1)} ${H - BOTTOM} Z` : "";
  const future = numbers.filter((n) => n > now.matchdayNumber);
  const futureLine = future.length ? `M${x(now.matchdayNumber)} ${y(now.rank)} ` + future.map((n) => `L${x(n)} ${y(now.rank)}`).join(" ") : "";
  const mid = yMax >= 10 ? yMax / 2 : Math.round((yMax + 1) / 2);
  const summary = steps.map((s) => `${ordinal(s.rank)} after Matchday ${s.matchdayNumber}`).join(", ");

  return (
    <MotionConfig reducedMotion="user">
      <section aria-label="Rank history" className="relative overflow-hidden rounded-xl bg-pitch p-4 text-brand-foreground dark:text-foreground">
        <CircuitPattern />
        <div className="relative flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.06em] text-brand-light uppercase">Overall rank</p>
            <p className="font-heading text-[2.75rem] leading-none font-bold tabular-nums">{ordinal(now.rank)}</p>
          </div>
          <div className="text-right">
            {before && (
              <p className="inline-flex items-center gap-1 rounded-full bg-brand-foreground/10 px-2.5 py-1 text-sm font-semibold tabular-nums dark:bg-foreground/10">
                {change > 0 ? <span aria-hidden>▲</span> : change < 0 ? <span aria-hidden>▼</span> : null}
                {change === 0 ? "No change" : `${Math.abs(change)} ${change > 0 ? "up" : "down"}`}
                <span className="font-normal opacity-80">since MD{before.matchdayNumber}</span>
              </p>
            )}
            <p className="mt-1.5 text-xs text-brand-foreground/80 dark:text-foreground/80">of {now.of} managers</p>
          </div>
        </div>

        <svg role="img" aria-label={`Rank by matchday: ${summary}`} viewBox={`0 0 ${W} ${H}`} className="relative mt-3 w-full overflow-visible">
          {[1, mid, yMax].map((r, i) => (
            <g key={r}>
              <line
                x1={LEFT}
                x2={W - 4}
                y1={y(r)}
                y2={y(r)}
                className="stroke-brand-light/20"
                strokeWidth={1}
                strokeDasharray={i === 0 ? undefined : "3 4"}
              />
              <text x={0} y={y(r) + 3.5} className={cn("text-[10px]", i === 0 ? "fill-brand-light" : "fill-brand-foreground/60 dark:fill-foreground/60")}>
                {ordinal(r)}
              </text>
            </g>
          ))}
          {area && (
            <motion.path
              d={area}
              className="fill-brand-light/10"
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5, duration: 0.5 }}
            />
          )}
          {futureLine && <path d={futureLine} fill="none" className="stroke-brand-light/25" strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />}
          {pts.length > 1 && (
            <motion.path
              d={line}
              fill="none"
              className="stroke-brand-light"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.9, ease: "easeInOut" }}
            />
          )}
          {steps.map((s, i) => {
            const [px, py] = pts[i];
            const last = i === steps.length - 1;
            const best = journey.best?.matchdayNumber === s.matchdayNumber;
            return (
              <motion.g
                key={s.matchdayNumber}
                initial={{ opacity: 0, scale: 0.4 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: (i / Math.max(1, steps.length - 1)) * 0.9, type: "spring", stiffness: 420, damping: 22 }}
                style={{ transformOrigin: `${px}px ${py}px` }}
              >
                <circle
                  cx={px}
                  cy={py}
                  r={last ? 6.5 : 5}
                  strokeWidth={3}
                  className={cn("stroke-pitch", last ? "fill-brand-foreground stroke-brand-light dark:fill-foreground" : best ? "fill-highlight" : "fill-brand-light")}
                />
                <text
                  x={px}
                  y={py < TOP + 4 ? py + 20 : py - 11}
                  textAnchor="middle"
                  className={cn("text-[11px] font-bold", best && !last ? "fill-highlight" : "fill-brand-foreground dark:fill-foreground")}
                >
                  {ordinal(s.rank)}
                </text>
              </motion.g>
            );
          })}
          {numbers.map((n) => (
            <text
              key={n}
              x={x(n)}
              y={H - 6}
              textAnchor="middle"
              className={cn(
                "text-[10px] font-semibold",
                n === now.matchdayNumber ? "fill-brand-foreground dark:fill-foreground" : n > now.matchdayNumber ? "fill-brand-foreground/45 dark:fill-foreground/45" : "fill-brand-foreground/75 dark:fill-foreground/75",
              )}
            >
              MD{n}
            </text>
          ))}
        </svg>
      </section>

      <div className="grid grid-cols-3 gap-2">
        <Tile label="Best rank" value={journey.best ? ordinal(journey.best.rank) : "–"} note={journey.best ? `MD${journey.best.matchdayNumber}` : ""} />
        <Tile label="Total" value={String(now.total)} note="points" />
        {journey.chasing ? (
          <Tile label={`To ${ordinal(journey.chasing.rank)}`} value={String(journey.chasing.behind)} note={journey.chasing.behind === 1 ? "point behind" : "points behind"} />
        ) : (
          <Tile label="Top spot" value={journey.leadBy !== null ? String(journey.leadBy) : "–"} note="points clear" />
        )}
      </div>
    </MotionConfig>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl bg-card px-3 py-2.5 shadow-card">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className="font-heading text-[1.375rem] leading-tight font-bold text-primary tabular-nums">{value}</p>
      <p className="truncate text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

/** Each matchday's points, rank and the places gained or lost. */
export function RankHistoryTable({ steps, selected }: { steps: JourneyStep[]; selected: number }) {
  if (steps.length === 0) return null;
  return (
    <section aria-label="Each matchday" className="flex flex-col gap-2">
      <h2 className="font-heading text-[1.375rem] font-semibold">Matchday by matchday</h2>
      <table className="w-full overflow-hidden rounded-xl bg-card text-[0.9375rem] shadow-card">
        <thead className="bg-muted text-[0.8125rem] text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">Matchday</th>
            <th scope="col" className="px-2 py-2 text-right font-medium">Points</th>
            <th scope="col" className="px-2 py-2 text-right font-medium">Rank</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Move</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((s, i) => {
            const d = move(s, steps[i - 1]);
            return (
              <tr key={s.matchdayNumber} className={cn("border-t border-border", s.matchdayNumber === selected && "bg-secondary")}>
                <th scope="row" className="px-3 py-2.5 text-left font-semibold">MD{s.matchdayNumber}</th>
                <td className="px-2 py-2.5 text-right tabular-nums">{s.points ?? "–"}</td>
                <td className="px-2 py-2.5 text-right font-semibold tabular-nums">{ordinal(s.rank)}</td>
                <td className={cn("px-3 py-2.5 text-right font-semibold tabular-nums", d > 0 && "text-success", d < 0 && "text-destructive", d === 0 && "text-muted-foreground")}>
                  {i === 0 || d === 0 ? "–" : d > 0 ? <>▲ {d}<span className="sr-only"> places up</span></> : <>▼ {-d}<span className="sr-only"> places down</span></>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
