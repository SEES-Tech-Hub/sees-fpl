"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { allSportPhotos } from "@/lib/design/sport-photos";
import { cn } from "@/lib/utils";

// The festival's photos, one at a time: each fades in over the last and
// drifts slowly closer while it's up. Fades only, no sliding. With reduced
// motion it holds the first photo. Fills its (relative) parent.
const SHOW_MS = 5000;

export function PhotoSlideshow({ className }: { className?: string }) {
  const photos = allSportPhotos();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (photos.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % photos.length), SHOW_MS);
    return () => clearInterval(timer);
  }, [photos.length]);

  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)} aria-hidden>
      {photos.map((p, i) => (
        <Image
          key={p.sport}
          src={p.src}
          alt=""
          fill
          sizes="(min-width: 1024px) 896px, 100vw"
          priority={i === 0}
          placeholder="blur"
          className={cn(
            "object-cover transition-opacity duration-[1400ms] ease-in-out",
            i === index ? "opacity-100" : "opacity-0",
            i === index && "slide-drift",
          )}
          style={{ objectPosition: p.position }}
        />
      ))}
    </div>
  );
}

