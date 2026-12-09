import { cn } from "@/lib/utils";

// A football: a shaded sphere with pentagon panels. Colours are the --ball-*
// tokens (globals.css). Spin it with `champ-spin` on a wrapper.
export function Ball({ size = 100, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={cn("block", className)} aria-hidden>
      <defs>
        <radialGradient id="champ-ball" cx="35%" cy="30%" r="75%">
          <stop offset="0" className="ball-light" />
          <stop offset="0.6" className="ball-mid" />
          <stop offset="1" className="ball-shade" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#champ-ball)" />
      <g className="ball-panel">
        <polygon points="50,33 65,44 59,62 41,62 35,44" />
        <polygon points="50,3 60,10 50,18 40,10" />
        <polygon points="88,40 97,48 92,62 84,52" />
        <polygon points="12,40 16,52 8,62 3,48" />
        <polygon points="30,86 40,80 46,92 36,97" />
        <polygon points="70,86 64,97 54,92 60,80" />
      </g>
    </svg>
  );
}
