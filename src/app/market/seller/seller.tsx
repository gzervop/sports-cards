"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ConditionBadge, DemoNote, Price, useSeller } from "@/components/market/bits";
import { Breadcrumbs, Loading } from "@/components/ui";
import { BASE_PATH } from "@/lib/base-path";
import { marketCardHref } from "@/lib/market/catalog";
import { countryName, flag } from "@/lib/market/countries";
import { demoReviews } from "@/lib/market/demo";
import { addToCart, useHydrated, useMarket, withSold } from "@/lib/market/store";
import { LIVE } from "@/lib/market/mode";
import type { Offer, Seller } from "@/lib/market/types";

/** Same shape as OfferRow in src/lib/market-highlights.ts. */
type Row = { offer: Offer; title: string; setName: string; href: string; printRun: number | null };

export function SellerView() {
  const handle = useSearchParams().get("u") ?? "";
  const hydrated = useHydrated();
  const seller = useSeller(handle);
  if (!hydrated) return <Loading />;
  if (LIVE) return <LiveSeller key={handle} handle={handle} />;
  if (!seller) return <p>Seller not found.</p>;
  return (
    <>
      <SellerHeader seller={seller} />
      {seller.demo && <DemoNote className="mt-6" />}
      {seller.demo ? <DemoStock handle={handle} /> : <OwnStock />}
      {seller.demo && <ReviewList reviews={demoReviews(seller)} />}
    </>
  );
}

type Review = { buyer: string; overall: number; comment: string; date: string };

function LiveSeller({ handle }: { handle: string }) {
  const [data, setData] = useState<{ seller: Seller; offers: Row[]; reviews: Review[] } | null | "missing">(null);
  useEffect(() => {
    fetch(`/api/market/sellers/${encodeURIComponent(handle)}`)
      .then((r) => (r.ok ? r.json() : "missing"))
      .then(setData, () => setData("missing"));
  }, [handle]);
  if (data === "missing") return <p>Seller not found.</p>;
  if (!data) return <Loading />;
  return (
    <>
      <SellerHeader seller={data.seller} />
      <Stock rows={data.offers} total={data.offers.length} />
      <ReviewList reviews={data.reviews} />
    </>
  );
}

function SellerHeader({ seller }: { seller: Seller }) {
  const since = seller.since && new Date(`${seller.since}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  return (
    <>
      <Breadcrumbs items={[{ href: "/market", label: "Marketplace" }, { label: "Sellers" }, { label: seller.name }]} />
      <header className="flex flex-wrap items-start gap-5">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-2xl font-semibold text-white" aria-hidden>
          {seller.name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {seller.name}{" "}
            {seller.type === "professional" && (
              <span className="rounded bg-indigo-100 px-1.5 py-0.5 align-middle text-xs font-semibold text-indigo-900 uppercase dark:bg-indigo-900/50 dark:text-indigo-200">Professional seller</span>
            )}
          </h1>
          <p className="mt-1 text-sm text-black/60 dark:text-white/60">
            {flag(seller.country)} {countryName(seller.country)}
            {since && ` · member since ${since}`}
          </p>
          {seller.bio && <p className="mt-2 max-w-2xl text-sm">{seller.bio}</p>}
        </div>
        <dl className="grid grid-cols-3 gap-6 text-center text-sm">
          <div>
            <dt className="text-black/60 dark:text-white/60">Rating</dt>
            <dd className="text-lg font-semibold">{seller.ratings ? `★ ${seller.rating.toFixed(1)}` : "–"}</dd>
            <dd className="text-xs text-black/50 dark:text-white/50">{seller.ratings.toLocaleString()} ratings</dd>
          </div>
          <div>
            <dt className="text-black/60 dark:text-white/60">Sales</dt>
            <dd className="text-lg font-semibold">{seller.sales.toLocaleString()}</dd>
          </div>
          <div>
            <dt className="text-black/60 dark:text-white/60">Ships in</dt>
            <dd className="text-lg font-semibold">
              ~{seller.shipsIn} {seller.shipsIn === 1 ? "day" : "days"}
            </dd>
          </div>
        </dl>
      </header>
    </>
  );
}

function DemoStock({ handle }: { handle: string }) {
  const [data, setData] = useState<{ count: number; top: Row[] } | null>(null);
  const market = useMarket();
  useEffect(() => {
    fetch(`${BASE_PATH}/market-data/seller-${handle}.json`)
      .then((r) => r.json())
      .then(setData, () => setData({ count: 0, top: [] }));
  }, [handle]);
  const rows = useMemo(() => {
    if (!data) return null;
    const live = new Set(withSold(data.top.map((r) => r.offer), market).map((o) => o.id));
    return data.top.filter((r) => live.has(r.offer.id));
  }, [data, market]);
  if (!rows) return <Loading />;
  return <Stock rows={rows} total={data!.count} />;
}

function OwnStock() {
  const { listings } = useMarket();
  const rows: Row[] = listings
    .filter((o) => o.quantity > 0)
    .map((o) => ({ offer: o, title: "Your listing", setName: "", href: marketCardHref(o.setSlug, o.cardId, o.parallelId), printRun: null }));
  return (
    <>
      <p className="mt-6 text-sm text-black/60 dark:text-white/60">
        This is how buyers see you. Manage stock on <Link href="/market/sell" className="link">Sell cards</Link>.
      </p>
      <Stock rows={rows} total={rows.length} />
    </>
  );
}

function Stock({ rows, total }: { rows: Row[]; total: number }) {
  const [q, setQ] = useState("");
  const { cart, profile } = useMarket();
  const shown = rows.filter((r) => !q || `${r.title} ${r.setName}`.toLowerCase().includes(q.toLowerCase())).slice(0, 100);
  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">
          For sale <span className="text-sm font-normal text-black/50 dark:text-white/50">({total.toLocaleString()} offers{total > rows.length ? `, top ${rows.length} by price shown` : ""})</span>
        </h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by player or set" className="w-64 rounded-md border border-black/15 bg-transparent px-2.5 py-1 text-sm dark:border-white/20" />
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">No offers.</p>
      ) : (
        <ul className="divide-y divide-black/5 rounded-lg border border-black/10 text-sm dark:divide-white/10 dark:border-white/15">
          {shown.map((r) => {
            const inCart = cart.some((l) => l.offer.id === r.offer.id);
            return (
              <li key={r.offer.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <ConditionBadge offer={r.offer} />
                <div className="min-w-0 flex-1">
                  <Link href={r.href} className="link">
                    {r.title}
                  </Link>
                  <div className="text-xs text-black/50 dark:text-white/50">
                    {r.setName}
                    {r.offer.serial != null && r.printRun != null && ` · serial ${r.printRun === 1 ? "1/1" : `${r.offer.serial}/${r.printRun}`}`}
                  </div>
                </div>
                <Price value={r.offer.price} className="w-20 text-right font-semibold" />
                {r.offer.seller === profile.handle ? null : inCart ? (
                  <span className="w-24 text-right text-xs text-emerald-700 dark:text-emerald-400">✓ In cart</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => addToCart({ offer: r.offer, qty: 1, title: `${r.title} (${r.setName})`, href: r.href })}
                    className="w-24 rounded-md bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Add to cart
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ReviewList({ reviews }: { reviews: Review[] }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-lg font-semibold">Recent ratings</h2>
      {reviews.length === 0 && <p className="text-sm text-black/60 dark:text-white/60">No ratings yet.</p>}
      <ul className="space-y-2 text-sm">
        {reviews.map((r, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-20 shrink-0 text-amber-500" aria-label={`${r.overall} of 5`}>
              {"★".repeat(r.overall)}
              <span className="text-black/20 dark:text-white/25">{"★".repeat(5 - r.overall)}</span>
            </span>
            <span className="flex-1">{r.comment || <span className="text-black/40 dark:text-white/40">No comment</span>}</span>
            <span className="text-xs text-black/50 dark:text-white/50">
              {r.buyer} · {r.date}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
