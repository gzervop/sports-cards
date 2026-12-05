import "server-only";
import { cache } from "react";
import { allMarketSets } from "@/lib/market-data";
import { marketCardHref } from "@/lib/market/catalog";
import { DEMO_SELLERS, demoHistory, demoOffers, demoValue } from "@/lib/market/demo";
import { variantName, variantPrintRun, type Offer, type Variant } from "@/lib/market/types";

/** An offer with enough context to show it outside its card page. */
export type OfferRow = { offer: Offer; title: string; setName: string; href: string; printRun: number | null };

const row = (v: Variant, offer: Offer): OfferRow => ({
  offer,
  title: `${v.card.p}${v.card.n ? ` #${v.card.n}` : ""} · ${variantName(v)}`,
  setName: v.set.name,
  href: marketCardHref(v.set.slug, v.card.id, v.parallel?.id),
  printRun: variantPrintRun(v),
});

/**
 * One pass over every variant in the catalog at build time, collecting what the market home
 * and seller pages show. Demo data only; with a backend these become SQL queries on listings.
 */
export const marketScan = cache(async () => {
  const sets = await allMarketSets();
  const perSet = new Map<string, { offers: number; variantsWithOffers: number }>();
  const bySeller = new Map<string, { count: number; top: OfferRow[] }>(DEMO_SELLERS.map((s) => [s.handle, { count: 0, top: [] }]));
  const deals: { r: OfferRow; ratio: number }[] = [];
  const recent: OfferRow[] = [];
  const movers: { v: Variant; change: number; trend: number }[] = [];

  for (const idx of sets) {
    const stats = { offers: 0, variantsWithOffers: 0 };
    for (const v of idx.allVariants()) {
      const offers = demoOffers(v);
      if (!offers.length) continue;
      stats.offers += offers.length;
      stats.variantsWithOffers++;
      const value = demoValue(v);
      for (const o of offers) {
        const s = bySeller.get(o.seller)!;
        s.count++;
        s.top.push(row(v, o));
        if (value >= 4 && o.condition && ["MT", "NM"].includes(o.condition)) deals.push({ r: row(v, o), ratio: o.price / value });
        if (value >= 2 && o.listedAt >= "2026-11-30") recent.push(row(v, o));
      }
      if ((v.card.rc || v.subset.type !== "base") && value >= 3 && !v.parallel) {
        const h = demoHistory(v, 30);
        const change = h[h.length - 1].avg / h[0].avg - 1;
        movers.push({ v, change, trend: h[h.length - 1].avg });
      }
    }
    perSet.set(idx.set.slug, stats);
  }
  // Seller pages show their most valuable offers; the full stock needs the real backend.
  for (const s of bySeller.values()) s.top = s.top.sort((a, b) => b.offer.price - a.offer.price).slice(0, 150);
  deals.sort((a, b) => a.ratio - b.ratio);
  const seen = new Set<string>();
  const uniqueDeals = deals.filter((d) => !seen.has(d.r.href) && seen.add(d.r.href));
  movers.sort((a, b) => b.change - a.change);
  return {
    sets: sets.map((i) => ({ ...i.info, cards: i.set.cards.length, ...perSet.get(i.set.slug)! })),
    bySeller,
    deals: uniqueDeals.slice(0, 8).map((d) => d.r),
    recent: recent.sort((a, b) => b.offer.price - a.offer.price).slice(0, 8),
    risers: movers.slice(0, 8).map((m) => ({ title: `${m.v.card.p}${m.v.card.n ? ` #${m.v.card.n}` : ""}`, sub: `${m.v.subset.name} · ${m.v.set.name}`, href: marketCardHref(m.v.set.slug, m.v.card.id), change: m.change, trend: m.trend })),
  };
});
