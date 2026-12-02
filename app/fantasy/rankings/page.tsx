import { Suspense } from "react";
import Link from "next/link";
import { RankingPodium } from "@/components/fantasy/ranking-podium";
import { FormLine } from "@/components/fantasy/ranking-rows";
import { RankingTable } from "@/components/fantasy/ranking-table";
import { RankingsShare } from "@/components/fantasy/rankings-share";
import { RankingTabs, YearChips } from "@/components/fantasy/ranking-tabs";
import { EmptyState, LoadingPage, PageHeader } from "@/components/fantasy/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getMyManager, getOptionalFantasyUser, getRankings } from "@/lib/fantasy/api";
import { ordinal } from "@/lib/fantasy/format";
import type { RankingPage, RankingRow, RankingScope } from "@/lib/fantasy/types";
import { cn } from "@/lib/utils";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "SEES Fantasy rankings",
  description: "The SEES Fantasy leaderboard: overall rankings, rankings by year and the latest matchday for SEES Games 2026.",
  path: "/fantasy/rankings",
});

// Public, as in the PRD's role table: anyone can view fantasy rankings.
export default function RankingsPage({ searchParams }: PageProps<"/fantasy/rankings">) {
  return (
    <>
      <PageHeader caption="SEES Fantasy" title="Rankings" />
      <Suspense fallback={<LoadingPage rows={10} />}>
        <Rankings searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Rankings({ searchParams }: { searchParams: PageProps<"/fantasy/rankings">["searchParams"] }) {
  const params = await searchParams;
  const year = Number(params.year);
  const scope: RankingScope =
    params.view === "matchday" ? { kind: "matchday" } : year >= 1 && year <= 5 ? { kind: "year", year } : { kind: "overall" };
  const byMatchday = scope.kind === "matchday";
  const page = Math.max(1, Number(params.page) || 1);

  const user = await getOptionalFantasyUser();
  const [ranking, manager] = await Promise.all([
    getRankings(user, scope, page),
    user ? getMyManager(user) : Promise.resolve(null),
  ]);
  const pages = Math.max(1, Math.ceil(ranking.totalManagers / ranking.pageSize));
  const href = (y: number | null, p = 1) => {
    const q = new URLSearchParams();
    if (byMatchday) q.set("view", "matchday");
    if (y) q.set("year", String(y));
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return `/fantasy/rankings${s ? `?${s}` : ""}`;
  };
  const activeYear = scope.kind === "year" ? scope.year : null;

  const podium = page === 1 && ranking.rows.length >= 3;
  const tableRows = podium ? ranking.rows.slice(3) : ranking.rows;
  const shareQuery = byMatchday ? "view=matchday" : activeYear ? `year=${activeYear}` : "";
  const shareTitle = byMatchday
    ? `The Matchday ${ranking.matchdayNumber ?? ""} table`
    : activeYear
      ? `The Year ${activeYear} table`
      : "The overall table";

  return (
    <>
      <RankingTabs
        active={byMatchday ? "matchday" : activeYear ? "year" : "overall"}
        myYear={manager?.yearGroup ?? user?.yearGroup ?? null}
      />
      {activeYear && (
        <YearChips active={activeYear} href={Object.fromEntries([1, 2, 3, 4, 5].map((y) => [y, href(y)]))} />
      )}

      {!ranking.me &&
        (!user ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm">
            <Link href="/login?next=/fantasy" className="font-medium text-primary underline-offset-4 hover:underline">
              Sign in
            </Link>{" "}
            to play and see your rank.
          </p>
        ) : !manager ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm">
            <Link href="/fantasy/squad" className="font-medium text-primary underline-offset-4 hover:underline">
              Create your team
            </Link>{" "}
            to appear in the rankings.
          </p>
        ) : activeYear ? (
          <p className="text-sm text-muted-foreground">You&apos;re not in Year {activeYear}&apos;s ranking.</p>
        ) : byMatchday ? (
          <p className="text-sm text-muted-foreground">Your team didn&apos;t play Matchday {ranking.matchdayNumber}.</p>
        ) : null)}

      {ranking.rows.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-muted-foreground">
            {byMatchday
              ? `Matchday ${ranking.matchdayNumber} points only`
              : ranking.matchdayNumber
                ? `After Matchday ${ranking.matchdayNumber}`
                : null}
            {ranking.provisional && (
              <Badge variant="secondary" className="ml-2 text-muted-foreground">
                Provisional
              </Badge>
            )}
          </p>
          <RankingsShare query={shareQuery} title={shareTitle} />
        </div>
      )}

      {ranking.rows.length === 0 ? (
        <EmptyState
          art="stands"
          title="No managers here yet"
          description={activeYear ? `No Year ${activeYear} managers have points yet.` : "Rankings start after the first matchday."}
        />
      ) : (
        <>
          {podium && (
            <RankingPodium
              top={ranking.rows.slice(0, 3).map((r) => ({
                managerId: r.managerId,
                teamName: r.teamName,
                yearGroup: r.yearGroup,
                rank: r.rank,
                points: byMatchday ? r.lastMatchdayPoints : r.totalPoints,
                move: r.previousRank !== null ? r.previousRank - r.rank : null,
                form: r.form,
              }))}
              meId={ranking.me?.managerId ?? null}
              linkToPoints={Boolean(manager)}
            />
          )}
          {tableRows.length > 0 && (
            <RankingTable rows={tableRows} me={ranking.me} linkToPoints={Boolean(manager)} pinMe={false} mode={byMatchday ? "matchday" : "total"} />
          )}
        </>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-2">
          <Button asChild variant="outline" className={cn("h-11 px-4", page <= 1 && "pointer-events-none opacity-50")}>
            <Link href={href(activeYear, page - 1)} aria-disabled={page <= 1}>
              Previous
            </Link>
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button asChild variant="outline" className={cn("h-11 px-4", page >= pages && "pointer-events-none opacity-50")}>
            <Link href={href(activeYear, page + 1)} aria-disabled={page >= pages}>
              Next
            </Link>
          </Button>
        </nav>
      )}

      {ranking.me && <MyRankCard ranking={ranking} me={ranking.me} byMatchday={byMatchday} activeYear={activeYear} />}
    </>
  );
}

/**
 * Your rank, pinned to the bottom of the screen above the dock while you
 * scroll the table: the rank, your recent form, your points, and how far
 * behind the next place you are. Tap it for your points and rank history.
 */
function MyRankCard({ ranking, me, byMatchday, activeYear }: { ranking: RankingPage; me: RankingRow; byMatchday: boolean; activeYear: number | null }) {
  const points = byMatchday ? me.lastMatchdayPoints : me.totalPoints;
  const where = activeYear ? ` in Year ${activeYear}` : byMatchday ? ` on Matchday ${ranking.matchdayNumber}` : "";
  const note = ranking.chasing
    ? `${ranking.chasing.behind} behind ${ordinal(ranking.chasing.rank)}`
    : me.rank === 1
      ? "Top of the table"
      : null;
  return (
    <Link
      href="/fantasy/points"
      aria-label={`Your rank${where}: ${ordinal(me.rank)} of ${ranking.totalManagers}, ${points} points${note ? `, ${note}` : ""}. Open your points.`}
      className="sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-2xl bg-highlight px-4 py-3 text-highlight-foreground shadow-raised transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring active:scale-[0.98] lg:bottom-4"
    >
      <div className="flex flex-col">
        <span className="text-xs font-semibold">You{where}</span>
        <span className="font-heading text-[1.75rem] leading-none font-bold tabular-nums">{ordinal(me.rank)}</span>
      </div>
      {!byMatchday && me.form.length > 1 && <FormLine form={me.form} className="h-7 w-16" />}
      <div className="min-w-0 flex-1 text-right">
        <span className="block text-sm font-bold tabular-nums">
          {points} pts <span className="font-normal opacity-80">of {ranking.totalManagers}</span>
        </span>
        <span className="block truncate text-xs">{note ? `${note} · ` : ""}tap for history</span>
      </div>
    </Link>
  );
}
