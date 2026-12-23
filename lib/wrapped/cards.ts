import type { FixtureCard } from "@/lib/live/fixture-card-types";

// SEES HOD Games Wrapped (/wrapped): the twelve cards, in order. Each is a
// finished picture (public/photos/wrapped, 1080 × 1350), so its words and
// numbers are drawn in: if a result changes, the picture has to be exported
// again. `alt` says what the picture says, for screen readers.

export type WrapTone = "green" | "lime" | "pink" | "sky" | "violet" | "coral" | "mint" | "amber";

type FinalOf = { sport: string; event?: RegExp };

type CardDef = {
  image: string;
  tone: WrapTone;
  alt: string;
  link?: { label: string; href: string } | { label: string; final: FinalOf };
};

const CARDS: CardDef[] = [
  { image: "01-cover", tone: "green", alt: "SEES Games 2026, as told by the balls." },
  {
    image: "02-football-final",
    tone: "lime",
    alt: "Twelve penalties. I felt all of them. Year 4 5, Year 5 4. It finished 1–1, then 5–4 on penalties. Year 4 are the football champions.",
    link: { label: "See the final", final: { sport: "football", event: /\(men\)/i } },
  },
  {
    image: "03-womens-final",
    tone: "pink",
    alt: "0–0 in the women’s final. The net got lonely. Year 5 2, Year 3 0. Year 5 won it on penalties.",
    link: { label: "See the women’s final", final: { sport: "football", event: /women/i } },
  },
  {
    image: "04-volleyball",
    tone: "sky",
    alt: "93 points. 93 slaps. Year 4 2, Year 5 0. 25–23, then 25–20. Year 4 won it and nobody apologised.",
    link: { label: "See the volleyball final", final: { sport: "volleyball" } },
  },
  {
    image: "05-basketball",
    tone: "violet",
    alt: "Three points decided it. I’m still dizzy. Year 3 31, Year 5 28. Year 3 are the basketball champions.",
    link: { label: "See the basketball final", final: { sport: "basketball" } },
  },
  {
    image: "06-handball",
    tone: "coral",
    alt: "Everyone forgets handball. Year 5 didn’t. Year 5 8, Year 3 5. Thank you, Year 5. Finally.",
    link: { label: "See the handball final", final: { sport: "handball" } },
  },
  {
    image: "07-table-tennis",
    tone: "mint",
    alt: "I’m small. I still hurt. Men’s champion: Israel, Year 3. Women’s champion: Ope, Year 2.",
    link: { label: "See the table tennis", href: "/sports/table-tennis" },
  },
  {
    image: "08-fantasy",
    tone: "amber",
    alt: "166 of you said you know ball. I am ball. Key Rangers, 301 points. The other 165, we need to talk.",
    link: { label: "See the fantasy rankings", href: "/fantasy/rankings" },
  },
  {
    image: "09-alvin",
    tone: "lime",
    alt: "No Alvin in your team? Sorry for your loss. 44 fantasy points. 4 goals and 3 assists. Player of the tournament.",
    link: { label: "See how Year 4 won it", href: "/champions/football" },
  },
  {
    image: "10-hod-xi",
    tone: "green",
    alt: "The team you should have picked. Jeager; Manuel, Sarafa, Dabby, Sam; Omosh, Alvin, Success; Yasin, Toheeb, Micheal. Top scorers in each position.",
    link: { label: "Meet the HOD XI", href: "/hod-xi" },
  },
  {
    image: "11-champions",
    tone: "pink",
    alt: "Year 4 won the football. Year 3 won the basketball. Year 5 won the Games. Year 5 138, Year 3 90, Year 4 83, Year 2 45, Year 1 8. Year 5 took 14 gold medals.",
    link: { label: "See the medal table", href: "/championship" },
  },
  { image: "12-close", tone: "amber", alt: "That’s all from us. Pump me up for 2027." },
];

export type WrappedCardView = { src: string; tone: WrapTone; alt: string; link: { label: string; href: string } | null };

type Final = Pick<FixtureCard, "id" | "stage"> & { event: { name: string }; sport: { slug: string } };

/** The cards with their links worked out: a final's own match page, or its sport's page if the match isn't found. */
export function wrappedCards(fixtures: readonly Final[]): WrappedCardView[] {
  return CARDS.map(({ image, tone, alt, link }) => {
    let resolved: WrappedCardView["link"] = null;
    if (link && "href" in link) resolved = link;
    else if (link) {
      const { sport, event } = link.final;
      const match = fixtures.find((f) => f.stage === "final" && f.sport.slug === sport && (!event || event.test(f.event.name)));
      resolved = { label: link.label, href: match ? `/matches/${match.id}` : `/sports/${sport}` };
    }
    return { src: `/photos/wrapped/${image}.webp`, tone, alt, link: resolved };
  });
}
