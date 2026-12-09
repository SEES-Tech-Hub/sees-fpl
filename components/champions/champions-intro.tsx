"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { X } from "lucide-react";
import { YearCrest } from "@/components/brand/year-crest";
import { Ball } from "./ball";
import { CountUp } from "./count-up";

// The football champions' takeover. It greets a reader on the first page they
// open, once per device, until `until`; Skip, Escape or either button closes
// it at once (the page is already loaded underneath). About five seconds:
//
//   0.0–0.3 s  lights down, the ball drops in and spins
//   0.3–2.9 s  the ball orbits on a tilted 3D ellipse: small, dim and behind
//              the crest on the far side, big and sharp in front of it
//   2.9–3.0 s  it flies at the camera: lime flash, two rings, a shake
//   3.0–4.5 s  the Year 4 crest slams in, YEAR 4 drops letter by letter,
//              CHAMPIONS shines, the confetti starts, the numbers count up
//   4.5 s on   the squad rolls past in two rows; the reader picks a button
//
// Timings live in globals.css (champ-*). With reduced motion the last frame
// fades in. `?intro=1` on any page, or the "champions:replay" event (the
// Replay buttons), shows it again.

export type ChampionsIntroData = {
  year: number;
  eventName: string;
  played: number;
  goalsFor: number;
  unbeaten: boolean;
  pens: string | null;
  mvp: string | null;
  faces: { name: string; photoUrl: string }[];
  /** ISO time after which it no longer opens by itself. */
  until: string;
};

const SEEN_KEY = "champions-intro:football-2026";
export const REPLAY_EVENT = "champions:replay";

/** Deterministic scatter for the confetti, so every piece differs without Math.random. */
const CONFETTI = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: 3 + ((i * 7) % 13) / 10,
  fall: 2.6 + ((i * 5) % 9) / 6,
  sway: ((i % 5) - 2) * 22,
  tone: (["bg-champion-lime", "bg-champion-deep", "bg-champion-mint"] as const)[i % 3],
  wide: i % 4 === 0,
}));

export function ChampionsIntro({ data }: { data: ChampionsIntroData }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [run, setRun] = useState(0);
  const skipRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<Element | null>(null);

  const show = useCallback(() => {
    returnFocus.current = document.activeElement;
    setClosing(false);
    setRun((n) => n + 1);
    setOpen(true);
  }, []);

  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get("intro") === "1";
    let seen = false;
    try {
      seen = localStorage.getItem(SEEN_KEY) !== null;
    } catch {}
    const expired = Date.now() > Date.parse(data.until);
    const timer = forced || (!seen && !expired) ? window.setTimeout(show, 0) : 0;
    window.addEventListener(REPLAY_EVENT, show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(REPLAY_EVENT, show);
    };
  }, [data.until, show]);

  const close = useCallback(() => {
    try {
      localStorage.setItem(SEEN_KEY, new Date().toISOString());
    } catch {}
    setClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      if (returnFocus.current instanceof HTMLElement) returnFocus.current.focus();
    }, 250);
  }, []);

  useEffect(() => {
    if (!open) return;
    skipRef.current?.focus();
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    // Hides the mobile dock while the intro is up (globals.css), so it can't show through the fades.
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
  }, [open, close]);

  if (!open) return null;

  const title = `Year ${data.year}`;
  const rowA = data.faces.filter((_, i) => i % 2 === 0);
  const rowB = data.faces.filter((_, i) => i % 2 === 1);

  return (
    <div
      key={run}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} are the ${data.eventName} champions`}
      data-closing={closing ? "" : undefined}
      className="champ-overlay fixed inset-0 z-[100] bg-champion-night text-champion-ink"
    >
      <div className="champ-stage champ-backdrop relative h-full w-full overflow-hidden">
        {/* Light rays turning slowly behind everything once the title lands. */}
        <div className="champ-rays pointer-events-none absolute top-[40%] left-1/2 size-[160vmax] -translate-x-1/2 -translate-y-1/2 rounded-full" />

        {/* A faint crest in the middle: the ball passes behind it on the far side of the orbit. */}
        <div className="pointer-events-none absolute top-[48%] left-1/2 z-[2] -translate-x-1/2 -translate-y-1/2 opacity-[0.12]">
          <YearCrest year={data.year} size={260} variant="mark" label="" />
        </div>

        <div className="champ-orbit pointer-events-none absolute top-[52%] left-1/2 -mt-[50px] -ml-[50px] size-[100px] drop-shadow-[0_18px_22px_rgb(0_0_0/0.7)]">
          <div className="champ-spin size-full">
            <Ball size={100} />
          </div>
        </div>
        <div className="champ-orbit-shadow pointer-events-none absolute top-[calc(52%+64px)] left-1/2 -ml-[40px] h-[12px] w-[80px] rounded-[50%] bg-black/60 blur-[4px]" />

        <div className="champ-flash pointer-events-none absolute inset-0 z-[4]" />
        <div className="champ-ring pointer-events-none absolute top-[42%] left-1/2 z-[4] -mt-[60px] -ml-[60px] size-[120px] rounded-full border-[5px] border-champion-ink" />
        <div className="champ-ring champ-ring-2 pointer-events-none absolute top-[42%] left-1/2 z-[4] -mt-[60px] -ml-[60px] size-[120px] rounded-full border-[3px] border-champion-lime" />

        {CONFETTI.map((c, i) => (
          <span
            key={i}
            aria-hidden
            className={`champ-confetti pointer-events-none absolute top-0 z-[5] ${c.tone} ${c.wide ? "h-2.5 w-3.5" : "h-3.5 w-2"}`}
            style={{ left: `${c.left}%`, "--delay": `${c.delay}s`, "--fall": `${c.fall}s`, "--sway": `${c.sway}px` } as CSSProperties}
          />
        ))}

        <div className="relative z-[6] mx-auto flex h-full max-w-md flex-col overflow-y-auto overscroll-contain px-6 pt-14 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex flex-col items-start gap-1">
            <div className="champ-slam mb-2">
              <YearCrest year={data.year} size={96} variant="crest" tone="dark" label={`${title} crest`} />
            </div>
            <p className="champ-rise text-xs font-semibold tracking-[0.2em] text-champion-lime uppercase [--d:3.1s]">
              SEES Games 2026 · {data.eventName}
            </p>
            <h2 className="font-heading text-[clamp(3.75rem,11vh,5.5rem)] leading-[0.92] font-bold text-champion-lime uppercase" aria-hidden>
              {title.split("").map((ch, i) => (
                <span key={i} className="champ-drop" style={{ animationDelay: `${3.1 + i * 0.08}s` }}>
                  {ch === " " ? " " : ch}
                </span>
              ))}
            </h2>
            <p className="champ-shine font-heading text-5xl leading-none font-medium tracking-[0.08em] uppercase">Champions</p>
            <ul className="champ-rise mt-4 flex flex-wrap gap-2 text-sm [--d:4s]">
              {data.unbeaten && (
                <li className="rounded-full bg-champion-surface px-3 py-1.5">
                  Unbeaten in <CountUp to={data.played} delayMs={4000} durationMs={500} />
                </li>
              )}
              <li className="rounded-full bg-champion-surface px-3 py-1.5">
                <CountUp to={data.goalsFor} delayMs={4000} /> goals
              </li>
              {data.pens && <li className="rounded-full bg-champion-surface px-3 py-1.5">Won the final {data.pens} on pens</li>}
              {data.mvp && <li className="rounded-full bg-champion-lime px-3 py-1.5 font-semibold text-champion-night">MVP: {data.mvp}</li>}
            </ul>
          </div>

          {data.faces.length > 0 && (
            <div className="champ-rise -mx-6 mt-6 flex flex-col gap-2.5 [--d:4.5s]" aria-hidden>
              <FaceRow faces={rowA} ring="border-champion-lime" />
              <FaceRow faces={rowB} ring="border-champion-deep" reverse />
            </div>
          )}

          <div className="champ-rise mt-auto flex flex-col gap-3 pt-6 [--d:5s]">
            <Link
              href="/champions/football"
              onClick={close}
              className="champ-pulse flex min-h-12 items-center justify-center rounded-xl bg-champion-lime px-4 font-semibold text-champion-night"
            >
              See how they won it
            </Link>
            <button
              type="button"
              onClick={close}
              className="min-h-12 rounded-xl border border-champion-line px-4 text-champion-ink hover:bg-champion-surface"
            >
              Enter the Games Hub
            </button>
          </div>
        </div>

        <button
          ref={skipRef}
          type="button"
          onClick={close}
          className="absolute top-4 right-4 z-[7] inline-flex min-h-11 items-center gap-1.5 rounded-full border border-champion-line bg-champion-night/60 px-4 text-sm text-champion-ink backdrop-blur hover:bg-champion-surface"
        >
          Skip <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

function FaceRow({ faces, ring, reverse = false }: { faces: { name: string; photoUrl: string }[]; ring: string; reverse?: boolean }) {
  if (faces.length === 0) return null;
  const loop = [...faces, ...faces];
  return (
    <div className="overflow-hidden">
      <div className={`champ-track flex w-max gap-3 ${reverse ? "champ-track-rev" : ""}`}>
        {loop.map((f, i) => (
          <Image
            key={i}
            src={f.photoUrl}
            alt=""
            width={64}
            height={64}
            sizes="64px"
            loading="eager"
            className={`size-16 shrink-0 rounded-full border-[3px] object-cover ${ring}`}
          />
        ))}
      </div>
    </div>
  );
}
