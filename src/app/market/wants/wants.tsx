"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ConditionBadge, DemoNote, Price, SellerTag } from "@/components/market/bits";
import { parseMax, WantFields } from "@/components/market/want-button";
import { Loading } from "@/components/ui";
import { formatPrice, round2 } from "@/lib/market/config";
import { demoOffers } from "@/lib/market/demo";
import { loadSet } from "@/lib/market/load";
import { LIVE } from "@/lib/market/mode";
import { addManyToCart, addToCart, liveOffers, removeWant, saveWant, useHydrated, useMarket, type MarketState } from "@/lib/market/store";
import type { Offer, Want } from "@/lib/market/types";
import { minConditionLabel, wantKey, wantMatches } from "@/lib/market/wants";

type OffersByWant = Record<string, Offer[]>;

/** Every offer for each wanted card: generated per set in demo mode, one request when live. */
function useWantOffers(market: MarketState): OffersByWant | null {
  const { wants, profile } = market;
  const [demo, setDemo] = useState<{ key: string; data: OffersByWant } | null>(null);
  const [live, setLive] = useState<{ key: string; data: OffersByWant } | null>(null);
  const key = `${wants.map(wantKey).join(",")}|${market.cart.length}|${market.listings.length}|${market.orders.length}`;

  useEffect(() => {
    if (LIVE) return;
    let on = true;
    const slugs = [...new Set(wants.map((w) => w.setSlug))];
    Promise.all(slugs.map((s) => loadSet(s).catch(() => null))).then((indexes) => {
      if (!on) return;
      const bySlug = new Map(indexes.filter((i) => i != null).map((i) => [i.info.slug, i]));
      const data: OffersByWant = {};
      for (const w of wants) {
        const v = bySlug.get(w.setSlug)?.variant(w.cardId, w.parallelId);
        if (v) data[wantKey(w)] = liveOffers(demoOffers(v), w.cardId, w.parallelId, market).filter((o) => o.seller !== profile.handle);
      }
      setDemo({ key, data });
    });
    return () => {
      on = false;
    };
    // `key` captures every input that changes the result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!LIVE || !market.account?.signedIn) return;
    let on = true;
    fetch("/api/market/wants")
      .then((r) => r.json())
      .then((d: { offers: OffersByWant }) => on && setLive({ key, data: d.offers ?? {} }))
      .catch(() => on && setLive({ key, data: {} }));
    return () => {
      on = false;
    };
  }, [key, market.account?.signedIn]);

  const got = LIVE ? live : demo;
  return got?.key === key ? got.data : (got?.data ?? null);
}

export function WantsView() {
  const market = useMarket();
  const hydrated = useHydrated();
  const offers = useWantOffers(market);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      market.wants.map((w) => {
        const matches = offers ? wantMatches(offers[wantKey(w)] ?? [], w) : [];
        const inCart = new Set(market.cart.map((l) => l.offer.id));
        return { want: w, all: offers?.[wantKey(w)]?.length ?? 0, matches, best: matches[0] ?? null, inCart: matches.some((m) => inCart.has(m.id)) };
      }),
    [market.wants, market.cart, offers],
  );
  const toAdd = rows.filter((r) => r.best && !r.inCart);
  const total = round2(toAdd.reduce((a, r) => a + r.best!.price, 0));

  if (!hydrated || (LIVE && market.account?.loading)) return <Loading />;
  if (LIVE && !market.account?.signedIn)
    return (
      <p>
        <Link href="/signin?next=/market/wants" className="link">
          Sign in
        </Link>{" "}
        to keep a want list.
      </p>
    );

  async function addAll() {
    setBusy(true);
    setMsg(null);
    try {
      await addManyToCart(toAdd.map((r) => ({ offer: r.best!, qty: 1, title: r.want.title, href: r.want.href })));
      setMsg(`Added ${toAdd.length} ${toAdd.length === 1 ? "card" : "cards"} to your cart.`);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Want list</h1>
          <p className="mt-1 text-sm text-black/60 dark:text-white/60">
            Cards you&apos;re looking for. Set a price cap and the worst condition you&apos;d accept, and the cheapest offer that fits shows up here.
          </p>
        </div>
        {toAdd.length > 0 && (
          <button type="button" disabled={busy} onClick={() => void addAll()} className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            Add {toAdd.length} best {toAdd.length === 1 ? "match" : "matches"} to cart · {formatPrice(total)}
          </button>
        )}
      </div>
      {msg && (
        <p className="mb-3 text-sm" role="status">
          {msg}{" "}
          <Link href="/market/cart" className="link">
            Go to cart
          </Link>
        </p>
      )}
      {!LIVE && <DemoNote className="mb-4" />}

      {market.wants.length === 0 ? (
        <p className="rounded-lg border border-dashed border-black/15 p-6 text-center text-sm text-black/60 dark:border-white/20 dark:text-white/60">
          Your want list is empty. Open any card and press <strong>♡ Add to want list</strong>, or{" "}
          <Link href="/market/browse" className="link">
            browse the marketplace
          </Link>
          .
        </p>
      ) : (
        <ul className="divide-y divide-black/10 rounded-lg border border-black/10 dark:divide-white/10 dark:border-white/15">
          {rows.map((r) => (
            <WantRow key={wantKey(r.want)} {...r} loading={!offers} />
          ))}
        </ul>
      )}
    </>
  );
}

function WantRow({ want, all, matches, best, inCart, loading }: { want: Want; all: number; matches: Offer[]; best: Offer | null; inCart: boolean; loading: boolean }) {
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState({ maxPrice: "", minCondition: "" });
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <li className="grid gap-3 p-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="min-w-0">
        <Link href={want.href} className="link font-medium">
          {want.title}
        </Link>
        {editing ? (
          <form
            className="mt-2 flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => saveWant({ ...want, maxPrice: parseMax(fields.maxPrice), minCondition: fields.minCondition || null }));
            }}
          >
            <WantFields {...fields} onChange={setFields} />
            <button type="submit" className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700">
              Save
            </button>
            <button type="button" className="link" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <p className="mt-0.5 text-black/60 dark:text-white/60">
            {want.maxPrice != null ? `Up to ${formatPrice(want.maxPrice)}` : "Any price"} · {minConditionLabel(want.minCondition)} ·{" "}
            <button
              type="button"
              className="link"
              onClick={() => {
                setFields({ maxPrice: want.maxPrice != null ? String(want.maxPrice) : "", minCondition: want.minCondition ?? "" });
                setEditing(true);
              }}
            >
              Edit
            </button>{" "}
            ·{" "}
            <button type="button" className="link" onClick={() => void run(() => removeWant(want.cardId, want.parallelId))}>
              Remove
            </button>
          </p>
        )}
        {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
        {loading ? (
          <span className="text-black/50 dark:text-white/50">Checking offers…</span>
        ) : best ? (
          <>
            <span className="text-xs text-black/55 dark:text-white/55">
              {matches.length} of {all} {all === 1 ? "offer fits" : "offers fit"}
            </span>
            <ConditionBadge offer={best} />
            <SellerTag handle={best.seller} compact />
            <Price value={best.price} className="font-semibold" />
            {inCart ? (
              <span className="text-xs text-emerald-700 dark:text-emerald-400">✓ In cart</span>
            ) : (
              <button
                type="button"
                className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700"
                onClick={() => void run(() => addToCart({ offer: best, qty: 1, title: want.title, href: want.href }))}
              >
                Add to cart
              </button>
            )}
          </>
        ) : (
          <span className="text-black/50 dark:text-white/50">{all ? `${all} ${all === 1 ? "offer" : "offers"}, none fit yet` : "No offers yet"}</span>
        )}
      </div>
    </li>
  );
}
