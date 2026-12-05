/* eslint-disable @next/next/no-img-element -- external image host, static export */
import Link from "next/link";
import type { ReactNode } from "react";
import { imageSrc } from "@/lib/images";
import { formatPrice } from "@/lib/market/config";
import type { CardTile } from "@/lib/market-highlights";

/** Section title with a "view all" link on the right. */
export function Section({ title, href, children, note }: { title: string; href?: string; children: ReactNode; note?: string }) {
  return (
    <section className="mt-12 first:mt-0">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
          {note && <p className="mt-0.5 text-sm text-black/55 dark:text-white/55">{note}</p>}
        </div>
        {href && (
          <Link href={href} className="shrink-0 text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
            view all ›
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const FINISH: [RegExp, string][] = [
  [/super ?fractor|platinum/i, "from-zinc-200 via-white to-zinc-400"],
  [/gold/i, "from-amber-300 via-yellow-200 to-amber-500"],
  [/orange/i, "from-orange-400 via-orange-200 to-orange-600"],
  [/red|ruby/i, "from-rose-500 via-rose-300 to-rose-700"],
  [/blue|sapphire|aqua/i, "from-sky-500 via-sky-300 to-blue-700"],
  [/green|emerald/i, "from-emerald-500 via-emerald-300 to-emerald-700"],
  [/purple/i, "from-violet-500 via-violet-300 to-violet-700"],
  [/black/i, "from-neutral-800 via-neutral-600 to-black"],
  [/refractor|prism|wave/i, "from-cyan-200 via-fuchsia-200 to-amber-200"],
];

/** Card picture, or a finish-coloured card shape with the player's initials. */
function TileArt({ t }: { t: CardTile }) {
  if (t.image) return <img src={imageSrc(t.image)} alt="" loading="lazy" className="aspect-[5/7] w-24 shrink-0 rounded-md object-cover shadow-sm ring-1 ring-black/10" />;
  const grad = FINISH.find(([re]) => re.test(t.variant))?.[1] ?? "from-slate-300 via-slate-100 to-slate-400";
  const initials = t.player
    .split(/[\s/]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <div aria-hidden className={`aspect-[5/7] w-24 shrink-0 rounded-md bg-gradient-to-br p-1 shadow-sm ${grad}`}>
      <div className="flex h-full flex-col items-center justify-center rounded border border-white/70 bg-white/40 text-black/70">
        <span className="text-xl font-bold">{initials}</span>
        {t.number && <span className="mt-1 font-mono text-[10px]">#{t.number}</span>}
      </div>
    </div>
  );
}

export function CardTileView({ t }: { t: CardTile }) {
  return (
    <Link
      href={t.href}
      className="flex h-full gap-4 rounded-lg border border-black/10 bg-white p-3 shadow-sm transition hover:border-blue-400 hover:shadow-md dark:border-white/15 dark:bg-neutral-900"
    >
      <TileArt t={t} />
      <div className="flex min-w-0 flex-col">
        <div className="truncate font-semibold" title={t.player}>
          {t.player}
          {t.rookie && <span className="ml-1.5 rounded bg-emerald-100 px-1 text-[10px] font-semibold text-emerald-900 align-middle dark:bg-emerald-900/50 dark:text-emerald-200">RC</span>}
        </div>
        <div className="mt-0.5 line-clamp-2 text-xs text-black/60 dark:text-white/60">{t.setName}</div>
        <div className="text-xs text-black/60 dark:text-white/60">
          {t.number && `#${t.number}`}
          {t.number && " | "}
          {t.variant}
          {t.printRun != null && ` ${t.printRun === 1 ? "1/1" : `/${t.printRun}`}`}
        </div>
        <div className="mt-auto pt-2">
          {t.note && <div className="text-[11px] text-black/50 dark:text-white/50">{t.note}</div>}
          <div className="text-xs text-black/60 dark:text-white/60">Starting from:</div>
          <div className="text-lg font-bold text-blue-700 tabular-nums dark:text-blue-400">{formatPrice(t.from)}</div>
        </div>
      </div>
    </Link>
  );
}
