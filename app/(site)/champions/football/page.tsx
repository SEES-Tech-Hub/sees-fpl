import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Crown, Star } from "lucide-react";
import { BrandLoader } from "@/components/brand/brand-loader";
import { YearCrest } from "@/components/brand/year-crest";
import { CountUp } from "@/components/champions/count-up";
import { ReplayIntroButton } from "@/components/champions/replay-intro-button";
import { ShootoutReveal } from "@/components/champions/shootout-reveal";
import { getFootballChampions, type FootballChampions } from "@/lib/live/champions";
import type { Leader, MatchStory, StoryPlayer } from "@/lib/live/champions-story";
import { pageMeta } from "@/lib/seo";

// How the football champions won it: their numbers, the final and its
// shootout, every match on the way there, the MVP and the squad. All of it
// comes from the recorded match events (lib/live/champions.ts).

export const metadata = pageMeta({
  title: "Football champions",
  description: "How the SEES Games 2026 football champions won it: every match, every goal and the final's shootout.",
  path: "/champions/football",
});

export default function FootballChampionsPage() {
  return (
    <main className="flex w-full flex-1 flex-col bg-champion-night text-champion-ink">
      <Suspense fallback={<BrandLoader />}>
        <Champions />
      </Suspense>
    </main>
  );
}

async function Champions() {
  await connection();
  const champions = await getFootballChampions();
  if (!champions) notFound();
  const c = champions;
  const title = `Year ${c.year}`;

  return (
    <>
      <section className="champ-backdrop relative overflow-hidden">
        <div className="champ-rays pointer-events-none absolute top-1/2 [--d:0s] left-1/2 size-[140vmax] -translate-x-1/2 -translate-y-1/2 rounded-full" />
        <div className="relative mx-auto flex max-w-2xl flex-col items-start gap-2 px-4 pt-10 pb-8 lg:px-6">
          <div className="champ-slam [--d:0s] [--d2:0.8s]">
            <YearCrest year={c.year} size={120} variant="crest" tone="dark" label={`${title} crest`} />
          </div>
          <p className="mt-3 text-xs font-semibold tracking-[0.2em] text-champion-lime uppercase">
            SEES Games 2026 · {c.eventName.replace(/\s*\(men\)$/i, "")}
          </p>
          <h1 className="font-heading text-6xl leading-[0.95] font-bold uppercase sm:text-7xl">
            <span className="text-champion-lime">{title}</span>
            <br />
            <span className="champ-shine [--d:0s] [--d2:0.6s]">Champions</span>
          </h1>
          <ReplayIntroButton className="mt-4" />
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-4 pt-6 pb-16 lg:px-6">
        <Numbers c={c} />
        {c.final && <Final match={c.final} year={c.year} />}
        {c.mvp && <Mvp c={c} />}
        <Road matches={c.matches.filter((m) => m.kind !== "final")} />
        <Leaders c={c} />
        <Squad squad={c.squad} />
        <Link href="/tables" className="self-start text-sm font-semibold text-champion-lime underline-offset-4 hover:underline">
          See the full league table
        </Link>
      </div>
    </>
  );
}

function Numbers({ c }: { c: FootballChampions }) {
  const tiles = [
    { value: c.played, label: c.lost === 0 ? "Unbeaten" : "Played" },
    { value: c.goalsFor, label: "Scored" },
    { value: c.goalsAgainst, label: "Conceded" },
    { value: c.cleanSheets, label: c.cleanSheets === 1 ? "Clean sheet" : "Clean sheets" },
  ];
  return (
    <section aria-label="The numbers" className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="sees-reveal flex flex-col items-center rounded-xl bg-champion-surface px-1 py-3 text-center">
            <CountUp to={t.value} className="font-heading text-3xl text-champion-lime" />
            <span className="text-xs text-champion-muted">{t.label}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-champion-muted">
        {c.won} won, {c.drawn} drawn, {c.lost} lost. A match settled on penalties counts as a draw.
      </p>
    </section>
  );
}

function Final({ match, year }: { match: MatchStory; year: number }) {
  const theirs = match.goals.filter((g) => !g.ours);
  const ours = match.goals.filter((g) => g.ours);
  const leveller = ours.at(-1)?.scorer ?? null;
  const story =
    theirs.length > 0 && leveller && match.goals[0] && !match.goals[0].ours
      ? `Year ${match.opponentYear} went ahead through ${theirs[0].scorer ?? "an early goal"}. ${leveller} dragged Year ${year} level${match.motm === leveller ? " and was man of the match." : "."}${match.motm && match.motm !== leveller ? ` ${match.motm} was man of the match.` : ""}`
      : null;
  return (
    <section aria-labelledby="final" className="sees-reveal flex flex-col gap-3">
      <SectionTitle id="final">The final</SectionTitle>
      <div className="flex flex-col gap-4 rounded-2xl border border-champion-deep bg-champion-surface p-4">
        <Scoreline match={match} year={year} big />
        {story && <p className="text-sm leading-relaxed text-champion-ink/90">{story}</p>}
        <GoalList match={match} />
        {match.shootout && <ShootoutReveal kicks={match.shootout.kicks} us={`Year ${year}`} them={`Year ${match.opponentYear}`} />}
      </div>
    </section>
  );
}

function Mvp({ c }: { c: FootballChampions }) {
  const player = c.squad.find((p) => p.name === c.mvp);
  const count = (list: Leader[]) => list.find((l) => l.name === c.mvp)?.count ?? 0;
  const goals = count(c.scorers);
  const assists = count(c.assisters);
  const motm = count(c.motm);
  return (
    <section aria-labelledby="mvp" className="sees-reveal flex flex-col gap-3">
      <SectionTitle id="mvp">Player of the tournament</SectionTitle>
      <div className="relative flex items-center gap-4 overflow-hidden rounded-2xl bg-champion-lime p-4 text-champion-night">
        <Crown className="absolute -top-3 -right-3 size-28 opacity-15" aria-hidden />
        <Face player={player} name={c.mvp!} size={96} />
        <div className="flex flex-col gap-1">
          <p className="inline-flex items-center gap-1 text-xs font-bold tracking-[0.14em] uppercase">
            <Star className="size-3.5 fill-current" aria-hidden /> MVP
          </p>
          <p className="font-heading text-4xl leading-none font-bold uppercase">{c.mvp}</p>
          <p className="text-sm font-medium">
            {goals} {goals === 1 ? "goal" : "goals"} · {assists} {assists === 1 ? "assist" : "assists"}
            {motm > 0 && ` · man of the match ${motm === 1 ? "once" : motm === 2 ? "twice" : `${motm} times`}`}
          </p>
        </div>
      </div>
    </section>
  );
}

const HEADLINE: Record<MatchStory["kind"], string> = {
  final: "The final",
  thrashing: "The demolition",
  comeback: "The comeback",
  fightback: "Fought back",
  win: "Job done",
  draw: "Held firm",
  loss: "The one that got away",
};

function matchLine(m: MatchStory): string | null {
  const ours = m.goals.filter((g) => g.ours);
  if (m.kind === "thrashing") {
    const scorers = new Set(ours.map((g) => g.scorer).filter(Boolean)).size;
    return `${m.goalsFor} goals from ${scorers} different scorers${m.goalsAgainst === 0 ? ", and a clean sheet" : ""}.`;
  }
  if (m.kind === "comeback") {
    const low = m.goals.find((g) => g.after[1] - g.after[0] === m.maxDeficit);
    return low ? `From ${low.after[0]}–${low.after[1]} down to win ${m.goalsFor}–${m.goalsAgainst}.` : null;
  }
  if (m.kind === "fightback") {
    const leveller = ours.at(-1)?.scorer;
    return leveller ? `Went behind, then ${leveller} levelled it.` : null;
  }
  return null;
}

function Road({ matches }: { matches: MatchStory[] }) {
  if (matches.length === 0) return null;
  return (
    <section aria-labelledby="road" className="flex flex-col gap-3">
      <SectionTitle id="road">The road there</SectionTitle>
      {matches.map((m) => {
        const line = matchLine(m);
        return (
          <article key={m.fixtureId} className="sees-reveal flex flex-col gap-3 rounded-2xl bg-champion-surface p-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-xs font-semibold tracking-[0.12em] text-champion-lime uppercase">
                {HEADLINE[m.kind]} · {DAY.format(new Date(m.kickoffAt))}
              </p>
              <Scoreline match={m} />
            </div>
            {line && <p className="text-sm leading-relaxed text-champion-ink/90">{line}</p>}
            <GoalList match={m} />
            {m.motm && <p className="text-xs text-champion-muted">Man of the match: {m.motm}</p>}
          </article>
        );
      })}
    </section>
  );
}

function Leaders({ c }: { c: FootballChampions }) {
  const boards = [
    { title: "Goals", rows: c.scorers.slice(0, 5) },
    { title: "Assists", rows: c.assisters.slice(0, 5) },
  ].filter((b) => b.rows.length > 0);
  if (boards.length === 0) return null;
  return (
    <section aria-labelledby="leaders" className="flex flex-col gap-3">
      <SectionTitle id="leaders">Who did it</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        {boards.map((b) => {
          const top = b.rows[0].count;
          return (
            <div key={b.title} className="sees-reveal flex flex-col gap-2 rounded-2xl bg-champion-surface p-4">
              <p className="text-xs font-semibold tracking-[0.12em] text-champion-lime uppercase">{b.title}</p>
              <ol className="flex flex-col gap-2">
                {b.rows.map((r) => (
                  <li key={r.name} className="flex flex-col gap-1">
                    <span className="flex justify-between text-sm">
                      <span>{r.name}</span>
                      <span className="font-heading tabular-nums">{r.count}</span>
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-champion-line" aria-hidden>
                      <span className="champ-bar block h-full rounded-full bg-champion-lime" style={{ width: `${(r.count / top) * 100}%` }} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const POSITIONS = [
  ["GK", "Goalkeepers"],
  ["DEF", "Defenders"],
  ["MID", "Midfielders"],
  ["FWD", "Forwards"],
] as const;

function Squad({ squad }: { squad: StoryPlayer[] }) {
  if (squad.length === 0) return null;
  return (
    <section aria-labelledby="squad" className="flex flex-col gap-4">
      <SectionTitle id="squad">The squad</SectionTitle>
      {POSITIONS.map(([pos, label]) => {
        const players = squad.filter((p) => p.position === pos).sort((a, b) => a.name.localeCompare(b.name));
        if (players.length === 0) return null;
        return (
          <div key={pos} className="sees-reveal flex flex-col gap-2">
            <p className="text-xs font-semibold tracking-[0.12em] text-champion-muted uppercase">{label}</p>
            <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6">
              {players.map((p) => (
                <li key={p.id} className="flex flex-col items-center gap-1 text-center">
                  <Face player={p} name={p.name} size={56} />
                  <span className="w-full truncate text-xs">{p.name}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

function Face({ player, name, size }: { player: StoryPlayer | undefined; name: string; size: number }) {
  if (player?.photoUrl) {
    return (
      <Image
        src={player.photoUrl}
        alt=""
        width={size}
        height={size}
        sizes={`${size}px`}
        className="shrink-0 rounded-full border-[3px] border-champion-lime object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const words = name.split(/\s+/).filter((w) => /^[A-Z]/.test(w));
  const initials = (words.length > 1 ? words[0][0] + words.at(-1)![0] : name.slice(0, 2)).toUpperCase();
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full border-[3px] border-champion-lime bg-champion-night font-heading text-champion-lime"
      style={{ width: size, height: size, fontSize: size * 0.34 }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

function Scoreline({ match, year, big = false }: { match: MatchStory; year?: number; big?: boolean }) {
  if (big) {
    return (
      <div className="flex items-center justify-between font-heading">
        <span className="flex items-center gap-2 text-xl text-champion-lime">
          <YearCrest year={year} size={32} label="" /> Year {year}
        </span>
        <span className="text-4xl tabular-nums">
          {match.goalsFor}–{match.goalsAgainst}
        </span>
        <span className="flex items-center gap-2 text-xl">
          Year {match.opponentYear} <YearCrest year={match.opponentYear} size={32} label="" />
        </span>
      </div>
    );
  }
  return (
    <p className="shrink-0 font-heading text-xl tabular-nums">
      {match.goalsFor}–{match.goalsAgainst} <span className="text-base text-champion-muted">v Y{match.opponentYear}</span>
    </p>
  );
}

function GoalList({ match }: { match: MatchStory }) {
  if (match.goals.length === 0) return null;
  return (
    <ol className="flex flex-wrap gap-1.5" aria-label="Goals in order">
      {match.goals.map((g, i) => (
        <li
          key={i}
          className={
            g.ours
              ? "rounded-full bg-champion-lime px-2.5 py-1 text-xs font-medium text-champion-night"
              : "rounded-full border border-champion-line px-2.5 py-1 text-xs text-champion-muted"
          }
        >
          {g.after[0]}–{g.after[1]} {g.scorer ?? "Goal"}
          {g.penalty && " (pen)"}
          {g.ownGoal && " (og)"}
          {g.assist && <span className="opacity-70"> · {g.assist}</span>}
        </li>
      ))}
    </ol>
  );
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="font-heading text-2xl font-bold uppercase">
      {children}
    </h2>
  );
}

const DAY = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short" });
