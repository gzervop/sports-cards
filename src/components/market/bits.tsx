"use client";

import Link from "next/link";
import { formatPrice } from "@/lib/market/config";
import { conditionInfo } from "@/lib/market/conditions";
import { countryName, flag } from "@/lib/market/countries";
import { demoSeller } from "@/lib/market/demo";
import { LIVE } from "@/lib/market/mode";
import { requestSeller, useMarket, type MarketState } from "@/lib/market/store";
import type { Offer, Seller } from "@/lib/market/types";

export function ConditionBadge({ offer }: { offer: Pick<Offer, "condition" | "grader" | "grade"> }) {
  if (offer.grader)
    return (
      <span className="inline-block rounded bg-neutral-900 px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white dark:bg-white dark:text-black" title={`Graded ${offer.grader} ${offer.grade}`}>
        {offer.grader} {offer.grade}
      </span>
    );
  const c = conditionInfo(offer.condition ?? "NM");
  return (
    <span className={`inline-block w-8 rounded px-1 py-0.5 text-center text-xs font-semibold ${c.tone}`} title={c.label}>
      {c.code}
    </span>
  );
}

/** Seller as shown in offer rows and orders: a demo seller, or you. */
export function resolveSeller(handle: string, state: MarketState): Seller | null {
  const { profile, orders } = state;
  if (handle === profile.handle) {
    const rated = orders.filter((o) => o.seller === handle && o.rating);
    if (LIVE && state.sellers?.[handle]) return { ...state.sellers[handle], name: profile.name || handle, country: profile.country, bio: profile.bio };
    return {
      handle,
      name: profile.name || handle,
      country: profile.country,
      type: "private",
      rating: rated.length ? rated.reduce((a, o) => a + o.rating!.overall, 0) / rated.length : 0,
      ratings: rated.length,
      sales: 0,
      since: "",
      shipsIn: 2,
      bio: profile.bio,
      demo: false,
    };
  }
  if (LIVE) {
    const known = state.sellers?.[handle];
    if (!known) requestSeller(handle);
    return known ?? null;
  }
  return demoSeller(handle) ?? null;
}
export function useSeller(handle: string) {
  return resolveSeller(handle, useMarket());
}

export function SellerTag({ handle, compact = false }: { handle: string; compact?: boolean }) {
  const s = useSeller(handle);
  if (!s) return <span>{handle}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      <span title={countryName(s.country)} aria-label={countryName(s.country)}>
        {flag(s.country)}
      </span>
      <Link href={`/market/seller?u=${s.handle}`} className="link font-medium">
        {s.name}
      </Link>
      {s.type === "professional" && (
        <span className="rounded bg-indigo-100 px-1 text-[10px] font-semibold tracking-wide text-indigo-900 uppercase dark:bg-indigo-900/50 dark:text-indigo-200" title="Professional seller">
          Pro
        </span>
      )}
      {!compact && s.ratings > 0 && (
        <span className="text-xs text-black/55 dark:text-white/55" title={`${s.ratings.toLocaleString()} ratings`}>
          ★ {s.rating.toFixed(1)} · {s.sales.toLocaleString()} sales
        </span>
      )}
    </span>
  );
}

export function Price({ value, className = "" }: { value: number | null | undefined; className?: string }) {
  return <span className={`tabular-nums ${className}`}>{formatPrice(value)}</span>;
}

/** Stand-in artwork until listings carry photos: colored by the parallel name. */
const FINISHES: [RegExp, string][] = [
  [/super ?fractor|1\/1|platinum/i, "from-zinc-200 via-white to-zinc-400"],
  [/gold/i, "from-amber-300 via-yellow-200 to-amber-500"],
  [/orange/i, "from-orange-400 via-orange-200 to-orange-600"],
  [/red|ruby/i, "from-rose-500 via-rose-300 to-rose-700"],
  [/blue|sapphire|aqua/i, "from-sky-500 via-sky-300 to-blue-700"],
  [/green|emerald/i, "from-emerald-500 via-emerald-300 to-emerald-700"],
  [/purple/i, "from-violet-500 via-violet-300 to-violet-700"],
  [/pink/i, "from-pink-400 via-pink-200 to-pink-600"],
  [/black/i, "from-neutral-800 via-neutral-600 to-black"],
  [/refractor|prism|wave|chrome/i, "from-cyan-200 via-fuchsia-200 to-amber-200"],
];
export function CardArt({ label, sub, finish, number }: { label: string; sub: string; finish: string | null; number: string }) {
  const grad = (finish && FINISHES.find(([re]) => re.test(finish))?.[1]) || "from-slate-300 via-slate-100 to-slate-400";
  return (
    <div className={`relative aspect-[5/7] w-full rounded-xl bg-gradient-to-br p-2 shadow-md ${grad}`} aria-hidden>
      <div className="flex h-full flex-col justify-between rounded-lg border-2 border-white/70 bg-white/35 p-3 text-black backdrop-blur-[1px]">
        <div className="text-[10px] font-semibold tracking-wide uppercase opacity-70">{sub}</div>
        <div>
          <div className="text-lg leading-tight font-bold">{label}</div>
          <div className="mt-1 text-xs opacity-70">
            {number && `#${number} · `}
            {finish ?? "Base"}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DemoNote({ className = "" }: { className?: string }) {
  return (
    <p className={`rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 ${className}`}>
      <strong>Demo marketplace.</strong> Sellers, offers and prices are invented from the checklist so you can try
      browsing, listing and checkout. Your listings, cart and orders are saved only in this browser. No payments happen.
    </p>
  );
}
