import { FOOTBALL_CHAMPIONS, getFootballChampions } from "@/lib/live/champions";
import { ChampionsIntro } from "./champions-intro";

// Loads the champions (cached) and hands the intro what it shows. Nothing
// renders until a final has been won; the intro itself decides on the device
// whether to open (seen before, past its date).
export async function ChampionsIntroGate() {
  const champions = await getFootballChampions().catch(() => null);
  if (!champions) return null;
  const { final } = champions;
  return (
    <ChampionsIntro
      data={{
        year: champions.year,
        eventName: champions.eventName.replace(/\s*\(men\)$/i, ""),
        played: champions.played,
        goalsFor: champions.goalsFor,
        unbeaten: champions.lost === 0,
        pens: final?.shootout ? `${final.shootout.for}–${final.shootout.against}` : null,
        mvp: champions.mvp,
        faces: champions.squad.flatMap((p) => (p.photoUrl ? [{ name: p.name, photoUrl: p.photoUrl }] : [])),
        until: FOOTBALL_CHAMPIONS.introUntil,
      }}
    />
  );
}
