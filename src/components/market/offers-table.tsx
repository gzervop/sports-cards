"use client";

import { useMemo, useState } from "react";
import { CONDITIONS, GRADER_CODES, conditionRank } from "@/lib/market/conditions";
import { countryName } from "@/lib/market/countries";
import { demoSeller } from "@/lib/market/demo";
import { addToCart, useMarket } from "@/lib/market/store";
import type { Offer } from "@/lib/market/types";
import { ConditionBadge, Price, SellerTag } from "./bits";

type Props = {
  offers: Offer[];
  /** Print run, to show serials as 17/50. */
  printRun: number | null;
  /** Label and link stored on cart lines. */
  title: string;
  href: string;
};

/** Offer list for one variant: filters on top, cheapest first, add to cart per row. */
export function OffersTable({ offers, printRun, title, href }: Props) {
  const { profile, cart } = useMarket();
  const [kind, setKind] = useState<"all" | "raw" | "graded">("all");
  const [minCond, setMinCond] = useState("PO");
  const [grader, setGrader] = useState("");
  const [country, setCountry] = useState("");
  const [sort, setSort] = useState<"price" | "rating" | "newest">("price");
  const [photo, setPhoto] = useState<string | null>(null);

  const countries = useMemo(
    () => [...new Set(offers.map((o) => (o.seller === profile.handle ? profile.country : demoSeller(o.seller)?.country)).filter(Boolean))].sort() as string[],
    [offers, profile],
  );

  const rows = useMemo(() => {
    const out = offers.filter((o) => {
      if (kind === "raw" && o.grader) return false;
      if (kind === "graded" && !o.grader) return false;
      if (o.condition && conditionRank(o.condition) > conditionRank(minCond)) return false;
      if (grader && o.grader !== grader) return false;
      const c = o.seller === profile.handle ? profile.country : demoSeller(o.seller)?.country;
      if (country && c !== country) return false;
      return true;
    });
    if (sort === "rating") out.sort((a, b) => (demoSeller(b.seller)?.rating ?? 0) - (demoSeller(a.seller)?.rating ?? 0) || a.price - b.price);
    else if (sort === "newest") out.sort((a, b) => b.listedAt.localeCompare(a.listedAt));
    else out.sort((a, b) => a.price - b.price);
    return out;
  }, [offers, kind, minCond, grader, country, sort, profile]);

  const select = "rounded-md border border-black/15 bg-transparent px-2 py-1 text-sm dark:border-white/20 dark:bg-neutral-900";

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-0.5">
          <span className="text-xs text-black/60 dark:text-white/60">Type</span>
          <select className={select} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="all">Raw and graded</option>
            <option value="raw">Raw only</option>
            <option value="graded">Graded only</option>
          </select>
        </label>
        {kind !== "graded" && (
          <label className="flex flex-col gap-0.5">
            <span className="text-xs text-black/60 dark:text-white/60">Min. condition</span>
            <select className={select} value={minCond} onChange={(e) => setMinCond(e.target.value)}>
              {CONDITIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label} ({c.code})
                </option>
              ))}
            </select>
          </label>
        )}
        {kind !== "raw" && (
          <label className="flex flex-col gap-0.5">
            <span className="text-xs text-black/60 dark:text-white/60">Grader</span>
            <select className={select} value={grader} onChange={(e) => setGrader(e.target.value)}>
              <option value="">Any</option>
              {GRADER_CODES.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-0.5">
          <span className="text-xs text-black/60 dark:text-white/60">Seller location</span>
          <select className={select} value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">Anywhere</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {countryName(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="ml-auto flex flex-col gap-0.5">
          <span className="text-xs text-black/60 dark:text-white/60">Sort</span>
          <select className={select} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="price">Price, low to high</option>
            <option value="rating">Seller rating</option>
            <option value="newest">Newest</option>
          </select>
        </label>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-black/15 p-6 text-center text-sm text-black/60 dark:border-white/20 dark:text-white/60">
          {offers.length ? "No offers match these filters." : "Nobody is selling this card right now."}
        </p>
      ) : (
        <ul className="divide-y divide-black/5 rounded-lg border border-black/10 dark:divide-white/10 dark:border-white/15">
          {rows.map((o) => {
            const own = o.seller === profile.handle;
            const inCart = cart.find((l) => l.offer.id === o.id)?.qty ?? 0;
            return (
              <li key={o.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-3 py-2.5 sm:grid-cols-[minmax(0,14rem)_5.5rem_minmax(0,1fr)_6rem_auto]">
                <div className="min-w-0 text-sm">
                  <SellerTag handle={o.seller} />
                </div>
                <div className="order-3 flex items-center gap-1.5 sm:order-none">
                  <ConditionBadge offer={o} />
                  {o.serial != null && printRun != null && (
                    <span className="font-mono text-xs text-black/60 dark:text-white/60" title="Serial number">
                      {printRun === 1 ? "1/1" : `${o.serial}/${printRun}`}
                    </span>
                  )}
                </div>
                <div className="order-4 col-span-2 flex min-w-0 items-center gap-2 text-xs text-black/60 sm:order-none sm:col-span-1 dark:text-white/60">
                  {o.photos.length > 0 && (
                    <button type="button" onClick={() => setPhoto(o.photos[0])} className="shrink-0" aria-label="View photos">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={o.photos[0]} alt="" className="h-9 w-7 rounded object-cover ring-1 ring-black/10" />
                    </button>
                  )}
                  <span className="truncate" title={o.comment ?? undefined}>
                    {o.comment}
                  </span>
                </div>
                <div className="order-2 text-right sm:order-none">
                  <Price value={o.price} className="font-semibold" />
                  <div className="text-xs text-black/50 dark:text-white/50">{o.quantity} avail.</div>
                </div>
                <div className="order-5 col-span-2 flex justify-end sm:order-none sm:col-span-1">
                  {own ? (
                    <span className="text-xs text-black/50 dark:text-white/50">Your offer</span>
                  ) : (
                    <AddButton
                      max={o.quantity - inCart}
                      inCart={inCart}
                      onAdd={(qty) => addToCart({ offer: o, qty, title, href })}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {photo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onClick={() => setPhoto(null)} role="dialog" aria-label="Photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="Listing photo" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}

function AddButton({ max, inCart, onAdd }: { max: number; inCart: number; onAdd: (qty: number) => void }) {
  const [qty, setQty] = useState(1);
  if (max <= 0) return <span className="text-xs text-emerald-700 dark:text-emerald-400">✓ {inCart} in cart</span>;
  return (
    <div className="flex items-center gap-1.5">
      {max > 1 && (
        <select
          aria-label="Quantity"
          className="rounded-md border border-black/15 bg-transparent px-1 py-1 text-sm dark:border-white/20 dark:bg-neutral-900"
          value={Math.min(qty, max)}
          onChange={(e) => setQty(Number(e.target.value))}
        >
          {Array.from({ length: Math.min(max, 20) }, (_, i) => (
            <option key={i + 1}>{i + 1}</option>
          ))}
        </select>
      )}
      <button
        type="button"
        onClick={() => onAdd(Math.min(qty, max))}
        className="rounded-md bg-blue-600 px-3 py-1 text-sm font-medium text-white hover:bg-blue-700"
      >
        {inCart ? `Add more (${inCart})` : "Add to cart"}
      </button>
    </div>
  );
}
