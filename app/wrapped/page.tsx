import { Suspense } from "react";
import { connection } from "next/server";
import { WrappedPlayer } from "@/components/wrapped/wrapped-player";
import { getFixtureCards } from "@/lib/live/fixture-cards";
import { pageMeta } from "@/lib/seo";
import { wrappedCards } from "@/lib/wrapped/cards";

// SEES HOD Games Wrapped: the Games in twelve cards, as told by the balls.
// Full screen, so it sits outside the (site) group: no header, no dock (see
// components/shell/routes.ts) and no champions intro on top.

export const metadata = pageMeta({
  title: "SEES HOD Games Wrapped",
  description: "SEES Games 2026, as told by the balls: the finals, the fantasy winner, the HOD XI and who won the Games.",
  path: "/wrapped",
});

export default function WrappedPage() {
  return (
    <main className="fixed inset-0 z-50 bg-wrap-green">
      <h1 className="sr-only">SEES HOD Games Wrapped</h1>
      <Suspense fallback={null}>
        <Wrapped />
      </Suspense>
    </main>
  );
}

async function Wrapped() {
  await connection();
  // Without the matches, the finals' buttons open their sport's page instead.
  const fixtures = await getFixtureCards().catch(() => []);
  return <WrappedPlayer cards={wrappedCards(fixtures)} />;
}
