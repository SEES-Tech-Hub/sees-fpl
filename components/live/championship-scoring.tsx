import { Medal } from "@/components/live/medal-table";
import { joinNames, multiplierGroups, type ChampionshipRules } from "@/lib/live/championship-rules";

// "How the championship is scored", under the medal table on /championship.
// Built from the live settings (points per medal, the sports that count more
// than once), so it always says what the table is doing.

const TIMES: Record<number, string> = { 2: "twice", 3: "three times", 4: "four times" };
const MEDALS = [
  ["gold", "Gold"],
  ["silver", "Silver"],
  ["bronze", "Bronze"],
] as const;

export function ChampionshipScoring({ rules }: { rules: ChampionshipRules }) {
  const groups = multiplierGroups(rules);
  return (
    <section id="scoring" aria-labelledby="scoring-title" className="scroll-mt-20 flex flex-col gap-3 rounded-xl bg-card p-4 shadow-card">
      <h2 id="scoring-title" className="font-heading text-base font-bold uppercase">
        How the championship is scored
      </h2>

      {rules.rankBy === "points" ? (
        <>
          <p className="text-sm text-muted-foreground">Every medal earns points for its year. The year with the most points at the end is champion.</p>
          <ul className="grid grid-cols-3 gap-2">
            {MEDALS.map(([tone, name]) => (
              <li key={tone} className="flex flex-col items-center gap-1 rounded-lg bg-muted px-2 py-2.5">
                <Medal tone={tone} />
                <span className="text-xs font-semibold text-muted-foreground">{name}</span>
                <span className="font-heading text-lg font-bold tabular-nums">{rules.points[tone]}</span>
              </li>
            ))}
          </ul>
          {groups.map((g) => (
            <p key={g.multiplier} className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{joinNames(g.names)}</span> are team sports: their medals count{" "}
              {TIMES[g.multiplier] ?? `${g.multiplier} times`}, so gold {rules.points.gold * g.multiplier}, silver{" "}
              {rules.points.silver * g.multiplier}, bronze {rules.points.bronze * g.multiplier}.
            </p>
          ))}
          <p className="text-sm text-muted-foreground">Level on points? More golds goes higher, then more silvers, then more bronzes.</p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Golds decide it: the year with the most golds is top. Level on golds, more silvers goes higher, then more bronzes.
        </p>
      )}
    </section>
  );
}
