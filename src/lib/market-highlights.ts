import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { cache } from "react";
import { db, schema as sc } from "@/db";
import { allMarketSets } from "@/lib/market-data";
import { marketCardHref } from "@/lib/market/catalog";
import { DEMO_SELLERS, demoHistory, demoOffers, demoValue } from "@/lib/market/demo";
import { SUBSET_TYPES, type BrowseRow } from "@/lib/market/browse";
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

/** A card tile on the home page carousels: one version of a card and its cheapest offer. */
export type CardTile = {
  key: string;
  player: string;
  setName: string;
  number: string;
  variant: string;
  printRun: number | null;
  rookie: boolean;
  from: number;
  href: string;
  cardId: number;
  image?: string | null;
  /** Extra line, e.g. "42 sold this month" or "▲ 31%". */
  note?: string;
};

const tile = (v: Variant, from: number, note?: string): CardTile => ({
  key: `${v.card.id}:${v.parallel?.id ?? 0}`,
  player: v.card.p,
  setName: v.set.name,
  number: v.card.n,
  variant: variantName(v),
  printRun: variantPrintRun(v),
  rookie: v.card.rc,
  from,
  href: marketCardHref(v.set.slug, v.card.id, v.parallel?.id),
  cardId: v.card.id,
  note,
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
  const movers: { v: Variant; change: number; trend: number; from: number }[] = [];
  const sellers: { t: CardTile; sold: number }[] = [];
  const featured: { t: CardTile; value: number; player: string }[] = [];
  const browse: BrowseRow[] = [];

  for (const [setIndex, idx] of sets.entries()) {
    const stats = { offers: 0, variantsWithOffers: 0 };
    for (const v of idx.allVariants()) {
      const offers = demoOffers(v);
      if (!offers.length) continue;
      stats.offers += offers.length;
      stats.variantsWithOffers++;
      const value = demoValue(v);
      const from = Math.min(...offers.map((o) => o.price));
      browse.push([
        setIndex,
        v.card.id,
        v.parallel?.id ?? 0,
        v.card.p,
        v.card.n,
        variantName(v),
        variantPrintRun(v),
        v.card.rc ? 1 : 0,
        SUBSET_TYPES.indexOf(v.subset.type as (typeof SUBSET_TYPES)[number]),
        from,
        offers.length,
        offers.some((o) => o.grader) ? 1 : 0,
      ]);
      const sold = demoHistory(v)
        .filter((p) => p.daysAgo < 30)
        .reduce((a, p) => a + p.sales, 0);
      if (sold > 0) sellers.push({ t: tile(v, from, `${sold} sold this month`), sold });
      if (v.card.rc && (v.subset.type.startsWith("autograph") || (variantPrintRun(v) ?? 999) <= 99) && value >= 15 && value <= 600)
        featured.push({ t: tile(v, from), value, player: v.card.p });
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
        movers.push({ v, change, trend: h[h.length - 1].avg, from });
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
  sellers.sort((a, b) => b.sold - a.sold || b.t.from - a.t.from);
  featured.sort((a, b) => b.value - a.value);
  const players = new Set<string>();
  const featuredTiles = featured.filter((f) => !players.has(f.player) && players.add(f.player)).map((f) => f.t);
  return {
    sets: sets.map((i) => ({ ...i.info, cards: i.set.cards.length, ...perSet.get(i.set.slug)! })),
    bySeller,
    browse: { sets: sets.map((i) => i.info), rows: browse },
    deals: uniqueDeals.slice(0, 8).map((d) => d.r),
    recent: recent.sort((a, b) => b.offer.price - a.offer.price).slice(0, 8),
    bestSellers: sellers.slice(0, TOP_N).map((x) => x.t),
    featured: featuredTiles.slice(0, TOP_N),
    rising: movers.slice(0, TOP_N).map((m) => tile(m.v, m.from, `▲ ${Math.round(m.change * 100)}% in 30 days`)),
    risers: movers.slice(0, 8).map((m) => ({ title: `${m.v.card.p}${m.v.card.n ? ` #${m.v.card.n}` : ""}`, sub: `${m.v.subset.name} · ${m.v.set.name}`, href: marketCardHref(m.v.set.slug, m.v.card.id), change: m.change, trend: m.trend })),
  };
});

const TOP_N = 60;

/** Attach front images (base version) where the catalog has one. */
export async function withImages(tiles: CardTile[]) {
  const ids = [...new Set(tiles.map((t) => t.cardId))];
  if (!ids.length) return tiles;
  const rows = await db
    .select({ cardId: sc.cardImages.cardId, url: sc.cardImages.url, thumb: sc.cardImages.thumbUrl })
    .from(sc.cardImages)
    .where(and(inArray(sc.cardImages.cardId, ids), isNull(sc.cardImages.parallelId), eq(sc.cardImages.side, "front")));
  const byCard = new Map(rows.map((r) => [r.cardId, r.thumb ?? r.url]));
  return tiles.map((t) => ({ ...t, image: byCard.get(t.cardId) ?? null }));
}

/** Box formats per set for "Shop sealed" style category tiles. */
export const boxCategories = cache(async () => {
  const rows = await db
    .select({ code: sc.boxFormats.code, name: sc.boxFormats.name, msrp: sc.boxFormats.msrpUsd, setSlug: sc.sets.slug, setName: sc.sets.name, release: sc.sets.releaseDate })
    .from(sc.boxFormats)
    .innerJoin(sc.sets, eq(sc.sets.id, sc.boxFormats.setId))
    .orderBy(asc(sc.boxFormats.sortOrder));
  // One tile per format name (Hobby, Jumbo, Blaster...), suggesting the newest set that has it.
  const byName = new Map<string, (typeof rows)[number][]>();
  for (const r of rows) byName.set(r.name, [...(byName.get(r.name) ?? []), r]);
  return [...byName]
    .map(([name, list]) => {
      const newest = [...list].sort((a, b) => String(b.release).localeCompare(String(a.release)))[0];
      return { name, sets: list.length, suggestion: newest };
    })
    .sort((a, b) => b.sets - a.sets);
});
