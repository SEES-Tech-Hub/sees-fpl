import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { RotateCcw } from "lucide-react";
import type { CSSProperties } from "react";
import { BrandLoader } from "@/components/brand/brand-loader";
import { HodXiLauncher } from "@/components/hod-xi/hod-xi-launcher";
import { Face } from "@/components/hod-xi/hod-xi-reveal";
import { teamColour } from "@/lib/design/team-colour";
import { teamTone, type TeamId } from "@/lib/design/teams";
import type { PlayerPosition } from "@/lib/fantasy/engine-types";
import { getHodXi } from "@/lib/live/hod-xi";
import { arrangeLine, type XiCandidate, type XiTie } from "@/lib/live/hod-xi-pick";
import { pageMeta } from "@/lib/seo";

// The SEES HOD XI: the best fantasy scorer in each position, on a pitch and
// line by line, with the bench and how any ties were settled
// (lib/live/hod-xi.ts). Home's button plays the reveal before the first visit.

export const metadata = pageMeta({
  title: "The SEES HOD XI",
  description: "The SEES Games 2026 HOD XI: the top fantasy scorer in every position, across every football match.",
  path: "/hod-xi",
});

const LINES: { position: PlayerPosition; title: string }[] = [
  { position: "FWD", title: "Forwards" },
  { position: "MID", title: "Midfielders" },
  { position: "DEF", title: "Defenders" },
  { position: "GK", title: "Goalkeeper" },
];
const POSITION_NAME: Record<PlayerPosition, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };

export default function HodXiPage() {
  return (
    <main className="flex w-full flex-1 flex-col">
      <Suspense fallback={<BrandLoader />}>
        <HodXi />
      </Suspense>
    </main>
  );
}

async function HodXi() {
  await connection();
  const data = await getHodXi();
  if (!data || data.xi.length === 0) notFound();
  const { xi, bench, ties } = data;
  const players = xi.map(({ id, name, year, position, photoUrl, points }) => ({ id, name, year, position, photoUrl, points }));

  return (
    <>
      <section className="xi-backdrop relative overflow-hidden text-xi-ink">
        <div className="xi-stripes pointer-events-none absolute inset-0" />
        <div className="relative mx-auto flex max-w-2xl flex-col gap-2 px-4 pt-8 pb-6 lg:px-6">
          <p className="text-xs font-semibold tracking-[0.18em] text-xi-amber uppercase">SEES Games 2026</p>
          <h1 className="font-heading text-5xl leading-[0.95] font-bold text-xi-mint uppercase sm:text-6xl">The SEES HOD XI</h1>
          <p className="max-w-prose text-[15px] leading-relaxed text-xi-muted">
            Picked by the numbers: the highest fantasy scorer in each position, across every football match of the Games, knockouts included.
          </p>
          <MiniPitch xi={xi} />
          <HodXiLauncher
            players={players}
            always
            className="mt-2 inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-xi-line px-4 text-sm text-xi-muted hover:bg-xi-night/40"
          >
            <RotateCcw className="size-4" aria-hidden /> Replay the reveal
          </HodXiLauncher>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 pb-12 lg:px-6">
        {LINES.map(({ position, title }) => {
          const line = xi.filter((p) => p.position === position);
          if (line.length === 0) return null;
          return (
            <section key={position} className="flex flex-col gap-2.5">
              <h2 className="font-heading text-xl font-bold uppercase">{title}</h2>
              <ul className="flex flex-col gap-2">
                {line.map((p) => (
                  <PlayerRow key={p.id} player={p} />
                ))}
              </ul>
            </section>
          );
        })}

        {bench.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className="font-heading text-xl font-bold uppercase">Bench</h2>
            <p className="-mt-1 text-sm text-muted-foreground">The best keeper left, then the best five outfield players, any position.</p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {bench.map((p) => (
                <BenchCard key={p.id} player={p} />
              ))}
            </ul>
          </section>
        )}

        {ties.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            {ties.map((t) => (
              <p key={`${t.spot}-${t.picked}`}>{tieLine(t)}</p>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function tieLine(t: XiTie) {
  const spot = t.spot === "bench" ? "the last bench place" : "the spot";
  return t.reason === "goals plus assists"
    ? `${t.picked} and ${t.over} were level on ${t.points} points; ${t.picked} gets ${spot} on goals plus assists.`
    : `${t.picked} and ${t.over} were level on ${t.points} points; ${t.picked} gets ${spot} because ${t.reason}.`;
}

function statLine(p: XiCandidate) {
  const bits = [
    p.goals > 0 && `${p.goals} ${p.goals === 1 ? "goal" : "goals"}`,
    p.assists > 0 && `${p.assists} ${p.assists === 1 ? "assist" : "assists"}`,
  ].filter(Boolean);
  return bits.length ? bits.join(" · ") : POSITION_NAME[p.position];
}

function BenchCard({ player: p }: { player: XiCandidate }) {
  const tone = teamTone[p.year as TeamId];
  return (
    <li className="flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-card px-2 py-3 text-center">
      <span className="rounded-full p-[3px]" style={{ background: teamColour(p.year) }}>
        <Face player={p} size={48} />
      </span>
      <span className="max-w-full truncate text-sm font-bold">{p.name}</span>
      <span className="flex flex-wrap items-center justify-center gap-1.5">
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold text-team-foreground ${tone?.fill ?? "bg-muted"}`}>Year {p.year}</span>
        <span className="text-xs text-muted-foreground">{POSITION_NAME[p.position]}</span>
      </span>
      <span className="font-heading text-xl leading-none font-bold">
        {p.points}
        <span className="text-xs font-normal text-muted-foreground"> pts</span>
      </span>
    </li>
  );
}

function PlayerRow({ player: p }: { player: XiCandidate }) {
  const tone = teamTone[p.year as TeamId];
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5">
      <span className="rounded-full p-[3px]" style={{ background: teamColour(p.year) }}>
        <Face player={p} size={42} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2">
          <span className="truncate font-bold">{p.name}</span>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold text-team-foreground ${tone?.fill ?? "bg-muted"}`}>Year {p.year}</span>
        </span>
        <span className="text-sm text-muted-foreground">{statLine(p)}</span>
      </span>
      <span className="flex flex-col items-end">
        <span className="font-heading text-2xl leading-none font-bold">{p.points}</span>
        <span className="text-xs text-muted-foreground">pts</span>
      </span>
    </li>
  );
}

/** The 4-3-3 on a small pitch: photo, name and points. */
function MiniPitch({ xi }: { xi: XiCandidate[] }) {
  return (
    <div className="relative mt-3 flex flex-col justify-evenly gap-3 overflow-hidden rounded-2xl bg-xi-night/40 px-2 py-4">
      <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <g fill="none" stroke="var(--xi-mint)" strokeOpacity={0.18} strokeWidth={2} vectorEffect="non-scaling-stroke">
          <rect x="1" y="1" width="98" height="98" vectorEffect="non-scaling-stroke" />
          <line x1="1" y1="50" x2="99" y2="50" vectorEffect="non-scaling-stroke" />
          <ellipse cx="50" cy="50" rx="11" ry="8" vectorEffect="non-scaling-stroke" />
          <rect x="28" y="1" width="44" height="13" vectorEffect="non-scaling-stroke" />
          <rect x="28" y="86" width="44" height="13" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      {(["FWD", "MID", "DEF", "GK"] as const).map((pos) => (
        <ul key={pos} className="relative flex justify-around">
          {arrangeLine(xi.filter((p) => p.position === pos)).map((p) => (
              <li key={p.id} className="flex w-[72px] flex-col items-center gap-0.5 text-center">
                <span className="rounded-full p-[3px]" style={{ background: teamColour(p.year) } as CSSProperties}>
                  <Face player={p} size={40} />
                </span>
                <span className="max-w-full truncate text-[11px] font-bold">{p.name}</span>
                <span className="text-[11px] leading-none font-bold text-xi-amber">{p.points} pts</span>
              </li>
            ))}
        </ul>
      ))}
    </div>
  );
}
