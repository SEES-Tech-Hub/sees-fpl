import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { YearCrest } from "@/components/brand/year-crest";
import { getFootballChampions } from "@/lib/live/champions";

// A slim card at the top of Home once the football final is won: the
// champions' crest and a way into their highlights page.
export async function ChampionsBanner() {
  const c = await getFootballChampions().catch(() => null);
  if (!c) return null;
  return (
    <Link
      href="/champions/football"
      className="sees-lift champ-backdrop group relative mx-4 flex items-center gap-3 overflow-hidden rounded-2xl p-4 text-champion-ink shadow-card lg:mx-0"
    >
      <span className="champ-rays pointer-events-none absolute top-1/2 left-12 size-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full [--d:0s]" />
      <YearCrest year={c.year} size={56} variant="crest" tone="dark" label="" className="relative" />
      <span className="relative flex min-w-0 flex-1 flex-col">
        <span className="text-xs font-semibold tracking-[0.14em] text-champion-lime uppercase">Football champions</span>
        <span className="font-heading text-2xl leading-tight font-bold uppercase">Year {c.year}</span>
        <span className="text-sm text-champion-muted">
          {c.lost === 0 ? `Unbeaten in ${c.played}` : `${c.won} wins`} · {c.goalsFor} goals{c.mvp ? ` · MVP ${c.mvp}` : ""}
        </span>
      </span>
      <ChevronRight className="relative size-5 text-champion-lime transition-transform group-hover:translate-x-1" aria-hidden />
    </Link>
  );
}
