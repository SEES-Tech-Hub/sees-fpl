import { Suspense } from "react";
import Link from "next/link";
import { RankingPodium } from "@/components/fantasy/ranking-podium";
import { RankingTable } from "@/components/fantasy/ranking-table";
import { RankingsShare } from "@/components/fantasy/rankings-share";
import { RankingTabs, YearChips } from "@/components/fantasy/ranking-tabs";
import { EmptyState, LoadingPage, PageHeader } from "@/components/fantasy/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getMyManager, getOptionalFantasyUser, getRankings } from "@/lib/fantasy/api";
import { ordinal } from "@/lib/fantasy/format";
import type { RankingScope } from "@/lib/fantasy/types";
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

      {ranking.me ? (
        <section aria-label="Your rank" className="flex items-center justify-between rounded-xl bg-highlight px-4 py-3 text-highlight-foreground shadow-card">
          <div className="min-w-0">
            <p className="text-xs opacity-80">
              Your rank{activeYear ? ` in Year ${activeYear}` : byMatchday ? ` on Matchday ${ranking.matchdayNumber}` : ""}
            </p>
            <p className="font-heading text-display font-bold tabular-nums">
              {ordinal(ranking.me.rank)}
              <span className="ml-1 text-base font-normal opacity-80">of {ranking.totalManagers}</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs opacity-80">Points</p>
            <p className="font-heading text-display font-bold tabular-nums">
              {byMatchday ? ranking.me.lastMatchdayPoints : ranking.me.totalPoints}
            </p>
          </div>
        </section>
      ) : !user ? (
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
      ) : null}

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
            <RankingTable rows={tableRows} me={ranking.me} linkToPoints={Boolean(manager)} mode={byMatchday ? "matchday" : "total"} />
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
    </>
  );
}
