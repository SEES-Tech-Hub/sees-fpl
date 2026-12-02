import { OG } from "./og-colours";
import { OgCrest, OgCrestMark } from "./og-crest";
import { seesEmblemDataUri } from "./sees-emblem";

// The top of a fantasy rankings table as a picture to post (next/og): a post
// (1080×1350) or a story (1080×1920). The top three on a podium with a crown
// on 1st, the next places as rows, and the viewer's own rank at the bottom
// when they're signed in and not already shown. Team names and years only,
// never a manager's own name. next/og needs display:flex on every element
// with more than one child.

export const RANKINGS_SIZES = {
  post: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
} as const;
export type RankingsFormat = keyof typeof RANKINGS_SIZES;

/** How many places each shape has room for (3 on the podium, the rest as rows). */
export const RANKINGS_TOP = { post: 8, story: 9 } as const;

export type OgRankingEntry = {
  rank: number;
  teamName: string;
  year: number | null;
  points: number;
  /** Places gained (positive) or lost since the matchday before. */
  move: number | null;
};

type Props = {
  format: RankingsFormat;
  /** e.g. "Overall", "Year 3", "Matchday 3". */
  title: string;
  /** e.g. "After Matchday 3 · 147 managers". */
  subtitle: string;
  top: OgRankingEntry[];
  me: OgRankingEntry | null;
  unit: string;
};

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

const CROWN = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 18"><path d="M2 16 L4 4 L9 10 L11 2 L13 10 L18 4 L20 16 Z" fill="${OG.highlight}" stroke="${OG.ink}" stroke-opacity="0.45" stroke-width="1" stroke-linejoin="round"/></svg>`,
)}`;

function MoveTag({ move, size }: { move: number | null; size: number }) {
  if (move === null || move === 0) return <div style={{ display: "flex", width: size * 2.4 }} />;
  return (
    <div style={{ display: "flex", width: size * 2.4, fontSize: size, fontWeight: 700, color: move > 0 ? OG.brandLight : OG.down }}>
      {`${move > 0 ? "▲" : "▼"}${Math.abs(move)}`}
    </div>
  );
}

function Step({ e, place, story, unit }: { e: OgRankingEntry; place: 1 | 2 | 3; story: boolean; unit: string }) {
  const first = place === 1;
  const height = (story ? { 1: 250, 2: 190, 3: 150 } : { 1: 170, 2: 130, 3: 100 })[place];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 316, gap: 14 }}>
      {first ? (
        // eslint-disable-next-line @next/next/no-img-element -- next/og renders plain <img>
        <img src={CROWN} width={story ? 110 : 76} height={story ? 90 : 62} alt="" />
      ) : null}
      <OgCrest year={e.year} size={story ? (first ? 150 : 120) : first ? 112 : 92} />
      <div
        style={{
          display: "flex",
          maxWidth: 310,
          fontSize: first ? 40 : 34,
          fontWeight: 800,
          textTransform: "uppercase",
          overflow: "hidden",
          whiteSpace: "nowrap",
          textOverflow: "ellipsis",
        }}
      >
        {e.teamName}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height,
          borderRadius: "28px 28px 0 0",
          background: first ? OG.highlight : "rgba(149,253,226,0.14)",
          color: first ? OG.ink : OG.white,
          gap: 6,
        }}
      >
        <div style={{ display: "flex", fontSize: (first ? 80 : 62) * (story ? 1.1 : 1), fontWeight: 800, lineHeight: 1 }}>{ordinal(e.rank)}</div>
        <div style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>{`${e.points} ${unit}`}</div>
      </div>
    </div>
  );
}

function Row({ e, story, unit, mine = false }: { e: OgRankingEntry; story: boolean; unit: string; mine?: boolean }) {
  const h = story ? 84 : 74;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        height: h,
        padding: "0 28px",
        gap: 22,
        borderRadius: 20,
        background: mine ? OG.highlight : "rgba(255,255,255,0.06)",
        color: mine ? OG.ink : OG.white,
      }}
    >
      <div style={{ display: "flex", width: 110, fontSize: story ? 46 : 40, fontWeight: 800 }}>{mine ? "YOU" : ordinal(e.rank)}</div>
      <OgCrestMark year={e.year} size={story ? 58 : 48} />
      <div style={{ display: "flex", flex: 1, flexDirection: "column", overflow: "hidden" }}>
        <div style={{ display: "flex", fontSize: story ? 36 : 32, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {e.teamName}
        </div>
        {mine ? (
          <div style={{ display: "flex", fontSize: 24, fontWeight: 600 }}>{ordinal(e.rank)}</div>
        ) : null}
      </div>
      {mine ? null : <MoveTag move={e.move} size={story ? 28 : 24} />}
      <div style={{ display: "flex", fontSize: story ? 40 : 36, fontWeight: 800 }}>{`${e.points}`}</div>
      <div style={{ display: "flex", fontSize: 22, fontWeight: 600, opacity: 0.75 }}>{unit}</div>
    </div>
  );
}

export function RankingsImage({ format, title, subtitle, top, me, unit }: Props) {
  const story = format === "story";
  const podium = top.slice(0, 3);
  const rest = top.slice(3);
  const meShown = me && !top.some((t) => t.rank === me.rank && t.teamName === me.teamName);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: story ? "96px 56px 72px" : "56px 52px 44px",
        backgroundColor: OG.pitch,
        backgroundImage: "radial-gradient(circle at 50% 30%, rgba(255,183,3,0.16), transparent 55%)",
        color: OG.white,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain <img> */}
          <img src={seesEmblemDataUri({ fg: OG.white, bg: null, inset: 1 })} width={44} height={44} alt="" />
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, letterSpacing: 3, color: OG.brandLight }}>SEES FANTASY · RANKINGS</div>
        </div>
        <div style={{ display: "flex", fontSize: story ? 96 : 80, fontWeight: 800, lineHeight: 1, letterSpacing: -1, textTransform: "uppercase" }}>
          {title}
        </div>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 600, color: "rgba(255,255,255,0.8)" }}>{subtitle}</div>
      </div>

      {podium.length === 3 ? (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: story ? 56 : 30 }}>
          <Step e={podium[1]} place={2} story={story} unit={unit} />
          <Step e={podium[0]} place={1} story={story} unit={unit} />
          <Step e={podium[2]} place={3} story={story} unit={unit} />
        </div>
      ) : null}

      <div style={{ display: "flex", flexDirection: "column", gap: story ? 12 : 10, marginTop: story ? 32 : 20 }}>
        {(podium.length === 3 ? rest : top).map((e) => (
          <Row key={`${e.rank}-${e.teamName}`} e={e} story={story} unit={unit} />
        ))}
      </div>

      <div style={{ display: "flex", flex: 1 }} />

      {meShown ? (
        <div style={{ display: "flex", flexDirection: "column", marginBottom: 26 }}>
          <Row e={me} story={story} unit={unit} mine />
        </div>
      ) : null}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>Think you can top it?</div>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: OG.brandLight }}>games.seesunilag.com/fantasy</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 3, color: "rgba(255,255,255,0.8)" }}>SEES GAMES HUB</div>
      </div>
    </div>
  );
}
