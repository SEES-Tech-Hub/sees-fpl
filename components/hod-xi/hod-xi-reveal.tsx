"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { RotateCcw, X } from "lucide-react";
import type { PlayerPosition } from "@/lib/fantasy/engine-types";
import { teamColour } from "@/lib/design/team-colour";
import { arrangeLine } from "@/lib/live/hod-xi-pick";

// "Unleashing the SEES HOD XI": the takeover the home button opens the first
// time. Timings live in globals.css (xi-*). The players fade up from the back,
// each line starting while the one before is still easing in; then the top
// scorer steps forward and the confetti goes. Skip, Escape or the button
// close it; with reduced motion the finished team fades in.

export type RevealPlayer = {
  id: string;
  name: string;
  year: number;
  position: PlayerPosition;
  photoUrl: string | null;
  points: number;
};

/** When each line starts, and the gap between players in it (seconds). */
const LINE_START: Record<PlayerPosition, number> = { GK: 2.7, DEF: 3.15, MID: 3.85, FWD: 4.4 };
const STEP = 0.12;
const ROWS: PlayerPosition[] = ["FWD", "MID", "DEF", "GK"];

/** Seeded scatter, so the confetti looks the same every time without Math.random. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const CONFETTI_COLOURS = ["var(--xi-mint)", "var(--xi-amber)", "var(--xi-ink)", ...[1, 2, 3, 4, 5].map((y) => `var(--team-y${y})`)];

const CONFETTI = (() => {
  const rnd = seeded(7);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const shape = () => {
    const k = rnd();
    if (k < 0.45) return { w: 6 + rnd() * 5, h: 10 + rnd() * 8, radius: "2px" };
    if (k < 0.75) return { w: 7 + rnd() * 5, h: 7 + rnd() * 5, radius: "1px" };
    const d = 6 + rnd() * 5;
    return { w: d, h: d, radius: "50%" };
  };
  const pieces: { kind: "cannon" | "rain"; style: CSSProperties }[] = [];
  // Cannons from both bottom corners, fired in a few uneven pulses.
  for (let i = 0; i < 90; i++) {
    const left = rnd() < 0.5;
    const dx = 40 + rnd() * 330;
    const sh = shape();
    pieces.push({
      kind: "cannon",
      style: {
        bottom: -14,
        left: left ? `${rnd() * 10}%` : `${90 + rnd() * 9}%`,
        width: sh.w,
        height: sh.h,
        borderRadius: sh.radius,
        background: pick(CONFETTI_COLOURS),
        animationDuration: `${(1.6 + rnd() * 1.6).toFixed(2)}s`,
        animationTimingFunction: pick(["cubic-bezier(.15,.7,.35,1)", "cubic-bezier(.1,.6,.4,1)", "cubic-bezier(.2,.8,.5,1)"]),
        animationDelay: `${(6.95 + pick([0, 0, 0.12, 0.3, 0.55]) + rnd() * 0.2).toFixed(2)}s`,
        "--dx": `${(left ? dx : -dx).toFixed(0)}px`,
        "--peak": `${(-(45 + rnd() * 50)).toFixed(0)}vh`,
        "--dy": `${(-(8 + rnd() * 48)).toFixed(0)}vh`,
        "--sx": `${((rnd() - 0.5) * 120).toFixed(0)}px`,
        "--r": `${((rnd() > 0.5 ? 1 : -1) * (240 + rnd() * 900)).toFixed(0)}deg`,
      } as CSSProperties,
    });
  }
  // Then a loose shower drifting down from the top.
  for (let i = 0; i < 70; i++) {
    const sh = shape();
    pieces.push({
      kind: "rain",
      style: {
        top: -20,
        left: `${rnd() * 100}%`,
        width: sh.w,
        height: sh.h,
        borderRadius: sh.radius,
        background: pick(CONFETTI_COLOURS),
        animationDuration: `${(2.6 + rnd() * 2.4).toFixed(2)}s`,
        animationDelay: `${(7.2 + rnd() * 1.6).toFixed(2)}s`,
        "--sx": `${((rnd() - 0.5) * 90).toFixed(0)}px`,
        "--r": `${((rnd() > 0.5 ? 1 : -1) * (180 + rnd() * 720)).toFixed(0)}deg`,
      } as CSSProperties,
    });
  }
  return pieces;
})();

export function HodXiReveal({
  players,
  onClose,
  onMeet,
}: {
  players: RevealPlayer[];
  /** Skip, Escape: after the fade-out. */
  onClose: () => void;
  /** "Meet the XI" (a link to /hod-xi). */
  onMeet: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const [run, setRun] = useState(0);
  const skipRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setClosing(true);
    window.setTimeout(onClose, 250);
  }, [onClose]);

  useEffect(() => {
    skipRef.current?.focus();
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    // Hides the mobile dock while the reveal is up (globals.css).
    html.dataset.takeover = "";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = before;
      delete html.dataset.takeover;
      document.removeEventListener("keydown", onKey);
    };
  }, [close]);

  const top = players.reduce<RevealPlayer | null>((best, p) => (!best || p.points > best.points ? p : best), null);
  // Each line as it stands (best in the middle), fading up left to right.
  const lines = ROWS.map((pos) => ({ pos, players: arrangeLine(players.filter((p) => p.position === pos)) }));
  const delay = new Map<string, number>();
  for (const { pos, players: line } of lines) line.forEach((p, i) => delay.set(p.id, LINE_START[pos] + i * STEP));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Unleashing the SEES HOD XI"
      data-closing={closing ? "" : undefined}
      className="xi-overlay xi-backdrop fixed inset-0 z-[100] text-xi-ink"
    >
      <div key={run} className="xi-stage relative mx-auto h-full w-full max-w-md overflow-hidden [perspective:900px]">
        <div className="xi-stripes pointer-events-none absolute inset-0" />
        <div className="xi-flood xi-flood-l pointer-events-none absolute -top-16 -left-[70px] h-[820px] w-[230px]" />
        <div className="xi-flood xi-flood-r pointer-events-none absolute -top-16 -right-[70px] h-[820px] w-[230px]" />
        <div className="xi-shock pointer-events-none absolute top-[45%] left-1/2 -mt-[60px] -ml-[60px] size-[120px] rounded-full border-[3px] border-xi-mint" />

        <div className="relative flex h-full flex-col px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),1.25rem)]">
          <div className="xi-title mt-10 text-center [--xi-drop:28vh]" aria-hidden>
            <p className="font-heading text-xs font-bold tracking-[0.32em] text-xi-amber uppercase">
              {"Unleashing".split("").map((ch, i) => (
                <span key={i} className="xi-blur-in" style={{ "--d": `${(0.25 + i * 0.055).toFixed(3)}s` } as CSSProperties}>
                  {ch}
                </span>
              ))}
            </p>
            <p className="mt-0.5 font-heading text-[22px] leading-none font-bold tracking-[0.04em] uppercase">
              <span className="xi-wipe">The SEES</span>
            </p>
            <p className="font-heading text-[58px] leading-[0.95] font-bold whitespace-nowrap uppercase">
              <span className="xi-slam [--d:1.22s]">HOD</span>{" "}
              <span className="xi-slam [--d:1.4s]">
                <span className="xi-sheen">XI</span>
              </span>
            </p>
          </div>
          <p className="xi-rise mt-1 text-center text-xs font-semibold tracking-[0.14em] text-xi-muted uppercase [--d:2.6s]">
            Top fantasy scorer in every position
          </p>

          <div className="relative my-3 flex flex-1 flex-col justify-evenly">
            <svg className="xi-lines pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              <g fill="none" stroke="var(--xi-mint)" strokeOpacity={0.2} strokeWidth={2} vectorEffect="non-scaling-stroke">
                <rect x="1" y="1" width="98" height="98" pathLength={1} vectorEffect="non-scaling-stroke" />
                <line x1="1" y1="50" x2="99" y2="50" pathLength={1} vectorEffect="non-scaling-stroke" />
                <ellipse cx="50" cy="50" rx="13" ry="7" pathLength={1} vectorEffect="non-scaling-stroke" />
                <rect x="26" y="1" width="48" height="13" pathLength={1} vectorEffect="non-scaling-stroke" />
                <rect x="26" y="86" width="48" height="13" pathLength={1} vectorEffect="non-scaling-stroke" />
              </g>
            </svg>
            {lines.map(({ pos, players: line }) => (
              <ul key={pos} className="relative flex justify-around" aria-label={pos}>
                {line.map((p) => (
                  <PlayerCard key={p.id} player={p} delay={delay.get(p.id) ?? 0} star={p.id === top?.id} dim={!!top && p.id !== top.id} />
                ))}
              </ul>
            ))}
          </div>

          <div className="xi-rise [--d:7.55s]">
            <Link
              href="/hod-xi"
              onClick={onMeet}
              className="xi-cta flex min-h-13 items-center justify-center rounded-2xl bg-xi-mint px-4 font-heading text-xl font-bold tracking-[0.06em] text-xi-pitch uppercase"
            >
              Meet the XI
            </Link>
          </div>
        </div>

        {CONFETTI.map((c, i) => (
          <span key={i} aria-hidden className={`xi-bit pointer-events-none absolute z-[7] xi-${c.kind}`} style={c.style} />
        ))}
        <div className="xi-flash pointer-events-none absolute inset-0 z-[7]" />

        <button
          type="button"
          onClick={() => setRun((n) => n + 1)}
          className="absolute top-3 left-3 z-[8] inline-flex min-h-11 items-center gap-1.5 rounded-full border border-xi-line bg-xi-night/60 px-3.5 text-sm text-xi-muted backdrop-blur"
        >
          <RotateCcw className="size-4" aria-hidden /> Replay
        </button>
        <button
          ref={skipRef}
          type="button"
          onClick={close}
          className="absolute top-3 right-3 z-[8] inline-flex min-h-11 items-center gap-1.5 rounded-full border border-xi-line bg-xi-night/60 px-4 text-sm text-xi-muted backdrop-blur"
        >
          Skip <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

function PlayerCard({ player: p, delay, star, dim }: { player: RevealPlayer; delay: number; star: boolean; dim: boolean }) {
  return (
    <li
      className={`xi-slot relative h-[104px] w-[74px] ${star ? "z-10" : ""}`}
      data-star={star ? "" : undefined}
      data-dim={dim ? "" : undefined}
      style={{ "--d": `${delay.toFixed(2)}s` } as CSSProperties}
    >
      <div className="xi-lift size-full">
        <div
          className="xi-card flex size-full flex-col items-center gap-0.5 overflow-hidden rounded-xl pt-2"
          style={{ "--c": teamColour(p.year) } as CSSProperties}
        >
          <Face player={p} size={46} />
          <p className="max-w-[68px] truncate text-[11px] leading-tight font-bold">{p.name}</p>
          <p className="font-heading text-[17px] leading-none font-bold text-xi-amber">
            {p.points}
            <span className="text-[10px] text-xi-muted"> pts</span>
          </p>
        </div>
      </div>
      {star && (
        <span className="xi-tag absolute top-full left-1/2 mt-2 rounded-full bg-xi-amber px-3.5 py-1.5 font-heading text-base font-bold tracking-[0.05em] whitespace-nowrap text-xi-pitch uppercase">
          Top scorer · {p.points} pts
        </span>
      )}
    </li>
  );
}

/** A player's photo, or their initial on the pitch green. */
export function Face({ player: p, size }: { player: Pick<RevealPlayer, "name" | "photoUrl">; size: number }) {
  return p.photoUrl ? (
    <Image
      src={p.photoUrl}
      alt=""
      width={size}
      height={size}
      sizes={`${size}px`}
      loading="eager"
      className="shrink-0 rounded-full border-2 border-xi-ink bg-xi-night object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-full border-2 border-xi-ink bg-xi-night font-heading font-bold text-xi-ink"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {p.name.charAt(0)}
    </span>
  );
}
