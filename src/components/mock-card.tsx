import type { CSSProperties } from "react";
import { CardImage } from "@/components/card-image";
import { FINISHES, type Look } from "@/lib/parallel-look";

export type MockKind = "base" | "insert" | "auto" | "relic" | "variation";

/**
 * An illustrated stand-in for a card: an original drawing (not a real card design) whose frame,
 * finish and stamp show what a parallel looks like. Styles live in globals.css (`.mc-*`) and scale
 * with the card's width, so the same markup works as a 20px table chip or a 200px example.
 *
 * Pass `photo` to show a real example picture instead, once we have one we are allowed to show.
 */
export function MockCard({
  look,
  kind = "base",
  serial,
  className = "w-28",
  label,
  photo,
  mini,
}: {
  look: Look;
  kind?: MockKind;
  /** Stamp in the corner, e.g. "023/250" or "1/1". */
  serial?: string;
  className?: string;
  /** Accessible name; defaults to the finish name. */
  label?: string;
  photo?: { url: string; credit: string | null } | null;
  /** A small chip for table rows: just the frame color and finish, no drawing. */
  mini?: boolean;
}) {
  const name = label ?? FINISHES[look.finish].label;
  if (photo)
    return (
      <div className={className}>
        <CardImage size="large" src={photo.url} alt={name} credit={photo.credit} />
      </div>
    );

  const style = { "--c": look.color, ...(look.color2 ? { "--c2": look.color2 } : {}) } as CSSProperties;
  return (
    <div
      role="img"
      aria-label={`Illustration: ${name}${serial ? `, numbered ${serial}` : ""}`}
      title={name}
      className={`mc mc-${look.finish} mc-k-${kind} ${mini ? "mc-mini" : ""} ${className}`}
      data-two={look.color2 ? "" : undefined}
      style={style}
    >
      <div className="mc-photo">
        <Athlete flip={kind === "variation"} />
      </div>
      {kind === "relic" && <div className="mc-relic" />}
      <div className="mc-plate">
        {kind === "auto" && (
          <svg viewBox="0 0 100 30" className="mc-sig" aria-hidden>
            <path
              d="M4 22c6-14 10-18 12-12s-4 14 2 8 8-16 12-12-2 12 4 9 6-10 10-8-1 8 5 6 9-8 14-7 3 6 9 4 10-6 16-5"
              fill="none"
              stroke="#1d3fbf"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>
      <div className="mc-sheen" />
      {serial && <span className="mc-serial">{serial}</span>}
    </div>
  );
}

/** A generic player silhouette (no league, team or real person). */
function Athlete({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 100 120" aria-hidden className="mc-athlete" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <circle cx="76" cy="14" r="8" />
      <circle cx="50" cy="36" r="10" />
      <path d="M22 120C22 82 28 60 42 53h16c6 2 10-2 12-10l2-21 8 1-1 25c-1 12-5 18-7 22 6 14 6 30 6 50z" />
    </svg>
  );
}
