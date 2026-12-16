"use client";

import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { HodXiReveal, type RevealPlayer } from "./hod-xi-reveal";

// Opens the HOD XI reveal. On Home, the first tap plays it and every tap after
// that goes straight to /hod-xi (remembered on this device). On the page
// itself (`always`), it's a replay button.

const SEEN_KEY = "hod-xi:2026";

export function HodXiLauncher({
  players,
  always = false,
  className,
  children,
}: {
  players: RevealPlayer[];
  /** Play the reveal on every tap (the page's Replay), instead of only the first. */
  always?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  const markSeen = useCallback(() => {
    try {
      localStorage.setItem(SEEN_KEY, new Date().toISOString());
    } catch {}
  }, []);

  const onClick = () => {
    let seen = false;
    try {
      seen = localStorage.getItem(SEEN_KEY) !== null;
    } catch {}
    if (seen && !always) router.push("/hod-xi");
    else setOpen(true);
  };

  const onClose = useCallback(() => {
    markSeen();
    setOpen(false);
    opener.current?.focus();
  }, [markSeen]);

  const onMeet = useCallback(() => {
    markSeen();
    setOpen(false);
  }, [markSeen]);

  return (
    <>
      <button ref={opener} type="button" onClick={onClick} className={className}>
        {children}
      </button>
      {/* Into <body>: the Home card's entrance animation would otherwise pin a fixed overlay to the card. */}
      {open && createPortal(<HodXiReveal players={players} onClose={onClose} onMeet={onMeet} />, document.body)}
    </>
  );
}
