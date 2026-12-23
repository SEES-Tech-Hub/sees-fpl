"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, RotateCcw, Share, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WrappedCardView, WrapTone } from "@/lib/wrapped/cards";
import { prepareCard, shareCard } from "./share-card";

// Wrapped, two ways. On phones and tablets, one card fills the screen at a
// time: tap the sides or swipe, hold to pause, and each moves on by itself
// after six seconds (the progress bar's animation is the timer; with reduced
// motion nothing moves on by itself). On laptops, one long strip. The cards
// touch, because the dotted line drawn on them runs from one to the next.
//
// The card you're on is in the address (#5), so coming back from a match
// lands on the same card, and opening Wrapped again starts at the cover.

const TONE: Record<WrapTone, { bg: string; dark?: boolean }> = {
  green: { bg: "bg-wrap-green", dark: true },
  lime: { bg: "bg-wrap-lime" },
  pink: { bg: "bg-wrap-pink" },
  sky: { bg: "bg-wrap-sky" },
  violet: { bg: "bg-wrap-violet" },
  coral: { bg: "bg-wrap-coral" },
  mint: { bg: "bg-wrap-mint" },
  amber: { bg: "bg-wrap-amber" },
};

/** Sideways travel that counts as a swipe, and what's still a tap. */
const SWIPE_PX = 50;
const TAP_PX = 8;
const TAP_MS = 280;

const MOVED = "wrapped:moved";
const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  window.addEventListener(MOVED, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(MOVED, onChange);
  };
};

/** The card in the address: #5 is the fifth. Anything else is the cover. */
function useCardIndex(count: number) {
  const index = useSyncExternalStore(
    subscribe,
    () => {
      const n = Number(window.location.hash.slice(1));
      return Number.isInteger(n) && n >= 1 && n <= count ? n - 1 : 0;
    },
    () => 0,
  );
  const go = useCallback(
    (to: number) => {
      const i = Math.max(0, Math.min(count - 1, to));
      window.history.replaceState(null, "", i === 0 ? "/wrapped" : `/wrapped#${i + 1}`);
      window.dispatchEvent(new Event(MOVED));
    },
    [count],
  );
  return [index, go] as const;
}

export function WrappedPlayer({ cards }: { cards: WrappedCardView[] }) {
  return (
    <>
      <Player cards={cards} />
      <Strip cards={cards} />
    </>
  );
}

const isLaptop = () => window.matchMedia("(min-width: 64rem)").matches;

function Player({ cards }: { cards: WrappedCardView[] }) {
  const last = cards.length - 1;
  const [index, go] = useCardIndex(cards.length);
  const [drag, setDrag] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const gesture = useRef<{ x: number; at: number; dx: number } | null>(null);
  const pictures = useRef<(HTMLImageElement | null)[]>([]);
  const dark = TONE[cards[index].tone].dark;

  // Once a card has settled, get its picture ready for the share button.
  useEffect(() => {
    if (index === 0 || isLaptop()) return;
    const timer = setTimeout(() => void prepareCard(pictures.current[index], index + 1).catch(() => {}), 500);
    return () => clearTimeout(timer);
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isLaptop() || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { x: e.clientX, at: e.timeStamp, dx: 0 };
    setHeld(true);
  };
  const onPointerMove = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    g.dx = e.clientX - g.x;
    // Nothing past the first and last cards, so the pull goes stiff.
    const atEnd = (index === 0 && g.dx > 0) || (index === last && g.dx < 0);
    setDrag(atEnd ? g.dx / 4 : g.dx);
  };
  const settle = () => {
    gesture.current = null;
    setDrag(null);
    setHeld(false);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    settle();
    if (!g) return;
    if (Math.abs(g.dx) > SWIPE_PX) go(index + (g.dx < 0 ? 1 : -1));
    else if (Math.abs(g.dx) < TAP_PX && e.timeStamp - g.at < TAP_MS) {
      const box = e.currentTarget.getBoundingClientRect();
      go(index + (e.clientX - box.left < box.width / 3 ? -1 : 1));
    }
  };

  const share = async () => {
    setHeld(true);
    await shareCard(pictures.current[index], index + 1);
    setHeld(false);
  };

  return (
    <div className="absolute inset-0 overflow-hidden select-none lg:hidden" role="group" aria-roledescription="carousel" aria-label="Wrapped cards">
      <div
        className="wrap-track flex h-full"
        data-dragging={drag !== null ? "" : undefined}
        style={{ transform: `translateX(calc(${-100 * index}% + ${drag ?? 0}px))` }}
      >
        {cards.map((card, i) => {
          const tone = TONE[card.tone];
          return (
            <div
              key={card.src}
              inert={i !== index}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${cards.length}`}
              className={cn(
                "relative flex h-full w-full shrink-0 flex-col items-center justify-center gap-[clamp(0.75rem,3dvh,2rem)] px-0 pt-[4.5rem] pb-[max(1.25rem,env(safe-area-inset-bottom))]",
                tone.bg,
                tone.dark ? "text-wrap-paper" : "text-wrap-ink",
              )}
            >
              <p className="absolute top-[max(1.75rem,calc(env(safe-area-inset-top)+1rem))] left-4 font-heading text-[1.0625rem] font-semibold">SEES HOD Games Wrapped</p>
              <div
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={settle}
                className="flex w-full touch-none justify-center"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- shared as is, and already compressed */}
                <img
                  ref={(el) => {
                    pictures.current[i] = el;
                  }}
                  src={card.src}
                  alt={card.alt}
                  width={1080}
                  height={1350}
                  draggable={false}
                  loading={i <= index + 2 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : "auto"}
                  className="wrap-card block h-auto w-[min(100vw,calc((100dvh-11rem)*0.8))] [-webkit-touch-callout:none]"
                />
              </div>
              <div className="flex w-full max-w-md gap-2.5 px-5">
                {i === 0 ? (
                  <button type="button" onClick={() => go(1)} className="flex min-h-13 flex-1 items-center justify-center gap-2.5 rounded-xl bg-highlight text-lg font-bold text-wrap-ink">
                    Start <ArrowRight className="size-5" aria-hidden />
                  </button>
                ) : (
                  <>
                    {card.link ? (
                      <CardLink card={card} className="min-h-13 flex-1" />
                    ) : (
                      <button type="button" onClick={() => go(0)} className="flex min-h-13 flex-1 items-center justify-center gap-2.5 rounded-xl bg-wrap-green font-semibold text-wrap-paper">
                        <RotateCcw className="size-4" aria-hidden /> Watch it again
                      </button>
                    )}
                    <button type="button" onClick={share} aria-label="Share this card" className="flex min-h-13 w-13 items-center justify-center rounded-xl border-2 border-current">
                      <Share className="size-5" aria-hidden />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div
        className={cn(
          "pointer-events-none absolute inset-x-3.5 top-[max(0.875rem,env(safe-area-inset-top))] transition-colors duration-300",
          dark ? "text-wrap-paper" : "text-wrap-ink",
        )}
      >
        <div className="flex gap-1" aria-hidden>
          {cards.map((card, i) => (
            <span key={card.src} className="relative h-1 flex-1 overflow-hidden rounded-full bg-current/25">
              <span
                // Moving to a card mounts its bar again, so its time starts over.
                key={i === index ? "now" : "idle"}
                className={cn("absolute inset-0 bg-current", i === index && i > 0 && i < last && "wrap-fill")}
                data-held={held ? "" : undefined}
                onAnimationEnd={() => go(index + 1)}
                style={{ transform: `scaleX(${i < index || (i === index && i === last) ? 1 : 0})` }}
              />
            </span>
          ))}
        </div>
        <Link href="/" aria-label="Close Wrapped" className="pointer-events-auto absolute top-2 -right-1.5 flex size-11 items-center justify-center">
          <X className="size-6" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

function CardLink({ card, className }: { card: WrappedCardView; className?: string }) {
  if (!card.link) return null;
  return (
    <Link
      href={card.link.href}
      className={cn(
        "flex items-center justify-center gap-2.5 rounded-xl px-4 font-semibold",
        TONE[card.tone].dark ? "bg-highlight text-wrap-ink" : "bg-wrap-green text-wrap-paper",
        className,
      )}
    >
      {card.link.label} <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

function Strip({ cards }: { cards: WrappedCardView[] }) {
  const strip = useRef<HTMLUListElement>(null);
  const pictures = useRef<(HTMLImageElement | null)[]>([]);

  const move = useCallback((by: 1 | -1) => {
    const el = strip.current;
    const width = el?.firstElementChild?.getBoundingClientRect().width;
    if (!el || !width) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // To the next card's edge, however far the reader has scrolled by hand.
    const at = el.scrollLeft / width;
    const to = by > 0 ? Math.floor(at + 0.05) + 1 : Math.ceil(at - 0.05) - 1;
    el.scrollTo({ left: to * width, behavior: calm ? "auto" : "smooth" });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isLaptop() || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      move(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  const round = "flex size-12 items-center justify-center rounded-full border-2 border-wrap-paper transition-colors hover:bg-wrap-paper hover:text-wrap-green";
  return (
    <div className="absolute inset-0 hidden flex-col justify-center gap-7 overflow-y-auto bg-wrap-night py-6 text-wrap-paper lg:flex">
      <div className="flex items-center justify-between px-12">
        <p className="font-heading text-[2.5rem] leading-tight font-bold">
          SEES HOD Games <span className="inline-block -rotate-2 bg-highlight px-3.5 pb-1 text-wrap-green">Wrapped</span>
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={() => move(-1)} aria-label="Previous card" className={round}>
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <button type="button" onClick={() => move(1)} aria-label="Next card" className={round}>
            <ArrowRight className="size-5" aria-hidden />
          </button>
          <Link href="/" aria-label="Close Wrapped" className={cn(round, "ml-3")}>
            <X className="size-5" aria-hidden />
          </Link>
        </div>
      </div>
      <ul ref={strip} className="flex shrink-0 overflow-x-auto [scrollbar-width:none]">
        {cards.map((card, i) => (
          <li key={card.src} className="flex w-[clamp(20rem,calc((100dvh-14rem)*0.8),33rem)] shrink-0 flex-col">
            {/* eslint-disable-next-line @next/next/no-img-element -- shared as is, and already compressed */}
            <img
              ref={(el) => {
                pictures.current[i] = el;
              }}
              src={card.src}
              alt={card.alt}
              width={1080}
              height={1350}
              // The same first three the phone player loads, so neither view fetches extra.
              loading={i < 3 ? "eager" : "lazy"}
              className={cn("block h-auto w-full", TONE[card.tone].bg)}
            />
            <div className="flex gap-2 px-4 pt-4">
              {card.link && <CardLink card={{ ...card, tone: "green" }} className="min-h-11 flex-1 text-sm" />}
              <button
                type="button"
                onPointerEnter={() => void prepareCard(pictures.current[i], i + 1).catch(() => {})}
                onClick={() => shareCard(pictures.current[i], i + 1)}
                aria-label={`Share card ${i + 1}`}
                className="flex size-11 items-center justify-center rounded-xl border-2 border-wrap-paper/60 hover:border-wrap-paper"
              >
                <Share className="size-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
