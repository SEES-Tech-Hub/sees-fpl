"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ChevronDown, Crown } from "lucide-react";
import { YearCrest } from "@/components/brand/year-crest";
import { EmptyState } from "@/components/brand/empty-state";
import { medalPoints, type ChampionshipRules } from "@/lib/live/championship-rules";
import type { MedalWin } from "@/lib/live/medal-wins";
import type { MedalTableRow, TeamSummary } from "@/lib/live/types";
import { cn } from "@/lib/utils";

// The medal table (Tables → Medals and /championship) and the medal dot used
// by the event tables. In its own file so pages can import it without the
// whole tables view (tables-view and sports-views import each other).
//
// Given `wins` (the championship page), each year opens to show its medals
// and the sport each came from. They're already on the page, so opening one
// is instant and needs no request.

function TeamCell({ team }: { team: TeamSummary }) {
  return (
    <span className="flex items-center gap-2">
      <YearCrest year={team.year} size={28} label="" />
      <span className="truncate font-semibold">{team.name}</span>
    </span>
  );
}

export function MedalTable({
  rows,
  wins,
  rules,
}: {
  rows: MedalTableRow[];
  wins?: Record<string, MedalWin[]>;
  /** The scoring rules: with them, each medal in a year's list shows its points. */
  rules?: ChampionshipRules | null;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  if (rows.length === 0) return <EmptyState art="trophy" title="No medals yet" description="The race for the championship starts with the first results." />;
  const byPoints = rows[0].rankBy === "points";
  const toggle = (teamId: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(teamId)) next.add(teamId);
      return next;
    });
  return (
    <section className="overflow-x-auto rounded-xl bg-card shadow-card">
      <table className="w-full min-w-[20rem] text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th className="w-8 py-2 pl-3 text-left font-semibold">#</th>
            <th className="py-2 text-left font-semibold">Year</th>
            <th className="w-10 py-2 text-center" aria-label="Gold">
              <Medal tone="gold" />
            </th>
            <th className="w-10 py-2 text-center" aria-label="Silver">
              <Medal tone="silver" />
            </th>
            <th className="w-10 py-2 text-center" aria-label="Bronze">
              <Medal tone="bronze" />
            </th>
            <th className="w-12 py-2 pr-3 text-center font-semibold">{byPoints ? "Pts" : "Total"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isOpen = !!wins && open.has(r.team.id);
            const panelId = `medals-${r.team.id}`;
            return (
              <Fragment key={r.team.id}>
                <motion.tr layout className={cn("border-b border-border", !isOpen && "last:border-b-0")}>
                  <td className="py-2.5 pl-3 font-heading font-bold">
                    <span className="flex items-center gap-1">
                      {r.position}
                      {r.position === 1 && r.total > 0 && <Crown className="size-3.5 text-highlight" aria-label="Leader" />}
                    </span>
                  </td>
                  <td className="max-w-0 py-2.5">
                    {wins ? (
                      <button
                        type="button"
                        onClick={() => toggle(r.team.id)}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        aria-label={`${r.team.name}: ${isOpen ? "hide" : "show"} where its medals came from`}
                        className="-my-1 flex w-full items-center gap-1 rounded-lg py-1 pr-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="min-w-0 flex-1">
                          <TeamCell team={r.team} />
                        </span>
                        <ChevronDown
                          aria-hidden
                          className={cn("size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", isOpen && "rotate-180")}
                        />
                      </button>
                    ) : (
                      <TeamCell team={r.team} />
                    )}
                  </td>
                  <td className="text-center tabular-nums">{r.gold}</td>
                  <td className="text-center tabular-nums">{r.silver}</td>
                  <td className="text-center tabular-nums">{r.bronze}</td>
                  <td className="pr-3 text-center font-heading text-base font-bold tabular-nums">{byPoints ? r.points : r.total}</td>
                </motion.tr>
                {isOpen && (
                  <motion.tr layout id={panelId} className="border-b border-border bg-muted last:border-b-0">
                    <td colSpan={6} className="px-3 py-3">
                      <MedalWins team={r.team} wins={wins[r.team.id] ?? []} rules={byPoints ? rules : null} />
                    </td>
                  </motion.tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {wins && (
        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          Tap a year to see where its medals came from.
          {rules && (
            <>
              {" "}
              <a href="#scoring" className="font-semibold text-foreground underline underline-offset-4">
                How it&apos;s scored
              </a>
            </>
          )}
        </p>
      )}
    </section>
  );
}

const MEDAL_NAME = { gold: "Gold", silver: "Silver", bronze: "Bronze" } as const;

/** One year's medals, by colour, each with the sport (and athlete) it was won by. */
function MedalWins({ team, wins, rules }: { team: TeamSummary; wins: MedalWin[]; rules?: ChampionshipRules | null }) {
  if (wins.length === 0) return <p className="text-sm text-muted-foreground">No medals for {team.name} yet.</p>;
  return (
    <div className="flex flex-col gap-3 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">
      {(["gold", "silver", "bronze"] as const).map((tone) => {
        const these = wins.filter((w) => w.medal === tone);
        if (these.length === 0) return null;
        return (
          <section key={tone} aria-label={`${team.name}: ${MEDAL_NAME[tone]}`} className="flex gap-2.5">
            <span className="flex w-16 shrink-0 items-center gap-1.5 self-start pt-0.5 text-xs font-semibold text-muted-foreground">
              <span className="m-0 shrink-0">
                <Medal tone={tone} />
              </span>
              {MEDAL_NAME[tone]}
            </span>
            <ul className="flex min-w-0 flex-1 flex-col gap-1">
              {these.map((w, i) => (
                <li key={`${w.eventId}-${w.athleteName ?? ""}-${i}`} className="flex items-baseline gap-2 text-sm leading-snug">
                  <span className="min-w-0 flex-1">
                  {w.sportSlug ? (
                    <Link href={`/sports/${w.sportSlug}`} className="font-semibold underline-offset-4 hover:underline">
                      {w.label}
                    </Link>
                  ) : (
                    <span className="font-semibold">{w.label}</span>
                  )}
                  {w.athleteName && <span className="text-muted-foreground"> · {w.athleteName}</span>}
                  </span>
                  {rules && (
                    <span className="shrink-0 font-heading text-xs font-bold text-secondary-foreground tabular-nums">
                      +{medalPoints(rules, w.medal, w.sportSlug)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function Medal({ tone }: { tone: "gold" | "silver" | "bronze" }) {
  const fill = { gold: "var(--highlight)", silver: "var(--muted-foreground)", bronze: "var(--team-y2)" }[tone];
  return (
    <span aria-hidden className="mx-auto block size-4 rounded-full ring-2 ring-background" style={{ background: fill, boxShadow: `0 0 0 1px ${fill}` }} />
  );
}
