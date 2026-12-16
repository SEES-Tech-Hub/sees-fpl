import Link from "next/link";
import { ArrowRight, Sparkles, Trophy } from "lucide-react";
import { YearCrest } from "@/components/brand/year-crest";
import { HodXiLauncher } from "@/components/hod-xi/hod-xi-launcher";
import type { RevealPlayer } from "@/components/hod-xi/hod-xi-reveal";
import { festivalDay } from "@/lib/live/festival";
import type { ChampionshipProgress } from "@/lib/live/race";
import type { MedalTableRow } from "@/lib/live/types";
import { PhotoSlideshow } from "./photo-slideshow";

// Home once the games are over, in place of the next-match ticket: the
// festival's photos fading behind a thank-you, who topped the medal table,
// and the way to the final standings and the SEES HOD XI (the first tap
// plays its reveal; after that it opens /hod-xi).

export function TournamentOver({
  rows,
  progress,
  now,
  hodXi,
}: {
  rows: MedalTableRow[];
  progress: ChampionshipProgress;
  now: number;
  /** The SEES HOD XI, once any football has been played. */
  hodXi: RevealPlayer[] | null;
}) {
  const leader = rows[0] && rows[0].points > 0 ? rows[0] : null;
  const allDecided = progress.total > 0 && progress.decided >= progress.total;
  const days = progress.firstAt && progress.lastAt ? festivalDay(now, progress.firstAt, progress.lastAt).days : null;
  const facts = [days && `${days} days`, progress.total > 0 && `${progress.total} events`, "5 years", "one festival"].filter(Boolean).join(" · ");

  return (
    <section
      aria-labelledby="games-over"
      className="on-pitch relative mx-4 overflow-hidden rounded-2xl bg-pitch text-brand-foreground shadow-raised lg:mx-0"
    >
      <PhotoSlideshow />
      <div className="absolute inset-0 bg-linear-to-t from-pitch via-pitch/75 to-pitch/20" aria-hidden />

      <div className="relative flex min-h-[30rem] flex-col justify-end gap-4 p-5 sm:min-h-[26rem] sm:p-8">
        <p className="wrap-rise inline-flex items-center gap-2 self-start rounded-full bg-highlight px-3 py-1 text-xs font-bold tracking-[0.14em] text-highlight-foreground uppercase [--d:0.1s]">
          <Trophy className="size-3.5" aria-hidden /> Tournament over
        </p>
        <h2 id="games-over" className="font-heading text-5xl leading-[0.95] font-bold uppercase sm:text-6xl">
          <span className="wrap-rise block [--d:0.25s]">That’s a wrap</span>
          <span className="wrap-rise block text-brand-light [--d:0.4s]">SEES Games 2026</span>
        </h2>
        <p className="wrap-rise max-w-prose text-sm leading-relaxed text-brand-foreground/90 sm:text-base [--d:0.6s]">
          Thank you to every athlete, coach, official, volunteer and fan who turned up, shouted and kept score with us. {facts}.
        </p>

        {leader && (
          <div className="wrap-rise flex items-center gap-3 rounded-xl bg-brand-foreground/10 p-3 backdrop-blur [--d:0.8s]">
            <span className="wrap-glow">
              <YearCrest year={leader.team.year} size={44} tone="dark" label="" />
            </span>
            <p className="text-sm">
              <span className="block font-heading text-lg leading-tight font-bold uppercase">{leader.team.name}</span>
              {allDecided ? "SEES Games 2026 champions" : "top the medal table"}
            </p>
          </div>
        )}

        <div className="wrap-rise flex flex-col gap-2 sm:flex-row [--d:1s]">
          <Link
            href="/championship"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-foreground px-5 font-semibold text-pitch transition-transform hover:-translate-y-0.5"
          >
            See the final medal table <ArrowRight className="size-4" aria-hidden />
          </Link>
          {hodXi && hodXi.length > 0 && (
            <HodXiLauncher
              players={hodXi}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-brand-foreground/30 px-5 font-semibold transition-colors hover:bg-brand-foreground/10"
            >
              <Sparkles className="size-4 text-brand-light" aria-hidden /> See the SEES HOD XI
            </HodXiLauncher>
          )}
        </div>
      </div>
    </section>
  );
}
