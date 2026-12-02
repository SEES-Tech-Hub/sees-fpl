import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { RANKINGS_SIZES, RANKINGS_TOP, RankingsImage, type OgRankingEntry, type RankingsFormat } from "@/lib/design/og-rankings";
import { getOptionalFantasyUser, getRankings } from "@/lib/fantasy/api";
import type { RankingRow, RankingScope } from "@/lib/fantasy/types";

// The top of a rankings table as a picture to download or share:
// /fantasy/rankings-image/post (1080×1350) or /story (1080×1920), for the
// same table as the page (?year=3, ?view=matchday, or overall). Rankings are
// public; when the viewer is signed in their own rank goes at the bottom, so
// the picture is made fresh per request and never cached.

export async function GET(request: Request, { params }: { params: Promise<{ format: string }> }) {
  const { format } = await params;
  if (format !== "post" && format !== "story") return new Response("Not found", { status: 404 });
  await connection();
  const q = new URL(request.url).searchParams;
  const year = Number(q.get("year"));
  const scope: RankingScope =
    q.get("view") === "matchday" ? { kind: "matchday" } : year >= 1 && year <= 5 ? { kind: "year", year } : { kind: "overall" };

  const user = await getOptionalFantasyUser();
  const ranking = await getRankings(user, scope, 1, RANKINGS_TOP[format as RankingsFormat]);
  if (ranking.rows.length === 0) return new Response("No rankings yet", { status: 404, headers: { "Cache-Control": "no-store" } });

  const md = scope.kind === "matchday";
  const entry = (r: RankingRow): OgRankingEntry => ({
    rank: r.rank,
    teamName: r.teamName,
    year: r.yearGroup,
    points: md ? r.lastMatchdayPoints : r.totalPoints,
    move: r.previousRank !== null ? r.previousRank - r.rank : null,
  });
  const title = md ? `Matchday ${ranking.matchdayNumber ?? ""}`.trim() : scope.kind === "year" ? `Year ${scope.year}` : "Overall";
  const after = ranking.matchdayNumber ? (md ? "Points this matchday" : `After Matchday ${ranking.matchdayNumber}`) : "";
  const subtitle = [after, `${ranking.totalManagers} managers`, ranking.provisional ? "provisional" : ""].filter(Boolean).join(" · ");

  return new ImageResponse(
    <RankingsImage
      format={format as RankingsFormat}
      title={`${title} top ${Math.min(ranking.rows.length, RANKINGS_TOP[format as RankingsFormat])}`}
      subtitle={subtitle}
      top={ranking.rows.map(entry)}
      me={ranking.me ? entry(ranking.me) : null}
      unit="pts"
    />,
    { ...RANKINGS_SIZES[format as RankingsFormat], headers: { "Cache-Control": "private, no-store" } },
  );
}
