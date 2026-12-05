/* eslint-disable @next/next/no-img-element -- images are on an external CDN and the static export
   can't optimize them, so a plain lazy <img> is what next/image would render anyway. */
import { imageSrc } from "@/lib/images";

type Size = "thumb" | "large";

/**
 * A card picture, or a card-shaped placeholder when there is none yet, so rows and pages keep the
 * same layout either way. Thumbnails stay tiny in the HTML (one class each, see globals.css), since
 * the static site repeats them on every checklist row.
 */
export function CardImage({
  src,
  alt,
  label,
  size = "thumb",
  credit,
}: {
  src?: string | null;
  alt: string;
  /** Shown on the large placeholder, e.g. the card number. */
  label?: string;
  size?: Size;
  credit?: string | null;
}) {
  if (size === "thumb")
    return src ? (
      <img src={imageSrc(src)} alt={alt} loading="lazy" decoding="async" className="card-thumb" />
    ) : (
      <div className="card-ph" title="No image yet" />
    );

  const box = "aspect-[5/7] w-full max-w-64 overflow-hidden rounded-lg border border-black/10 dark:border-white/15";
  if (!src)
    return (
      <div
        role="img"
        aria-label={`${alt} (no image yet)`}
        className={`${box} flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-black/[0.03] to-black/[0.08] text-black/35 dark:from-white/[0.04] dark:to-white/[0.1] dark:text-white/40`}
      >
        <CardIcon className="size-10" />
        {label && <span className="font-mono text-sm">{label}</span>}
        <span className="text-xs">No image yet</span>
      </div>
    );

  return (
    <figure className="w-full max-w-64">
      <img
        src={imageSrc(src)}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={`${box} bg-black/5 object-cover dark:bg-white/10`}
      />
      {credit && <figcaption className="mt-1 text-xs text-black/50 dark:text-white/50">{credit}</figcaption>}
    </figure>
  );
}

function CardIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden className={className}>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <path d="M8 15.5l2.5-3 2 2.2L14.5 12l2 3.5H8z" strokeLinejoin="round" />
      <circle cx="10" cy="8" r="1.5" />
    </svg>
  );
}
