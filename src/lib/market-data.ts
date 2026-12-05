import "server-only";
import { asc, eq } from "drizzle-orm";
import { cache } from "react";
import { db, schema as s } from "@/db";
import { indexSet } from "@/lib/market/catalog";
import type { MarketSet } from "@/lib/market/types";

/** Compact per-set catalog the marketplace pages load in the browser. */
export const marketSet = cache(async (slug: string): Promise<MarketSet | null> => {
  const [set] = await db
    .select({ id: s.sets.id, slug: s.sets.slug, name: s.sets.name, sport: s.sets.sport })
    .from(s.sets)
    .where(eq(s.sets.slug, slug));
  if (!set) return null;
  const [subsets, parallels, cards] = await Promise.all([
    db
      .select({ id: s.subsets.id, slug: s.subsets.slug, name: s.subsets.name, type: s.subsets.type, numberedTo: s.subsets.numberedTo })
      .from(s.subsets)
      .where(eq(s.subsets.setId, set.id))
      .orderBy(asc(s.subsets.sortOrder)),
    db
      .select({ id: s.parallels.id, subsetId: s.parallels.subsetId, name: s.parallels.name, printRun: s.parallels.printRun })
      .from(s.parallels)
      .innerJoin(s.subsets, eq(s.subsets.id, s.parallels.subsetId))
      .where(eq(s.subsets.setId, set.id))
      .orderBy(asc(s.parallels.sortOrder)),
    db
      .select({ id: s.cards.id, n: s.cards.cardNumber, p: s.cards.playerLabel, t: s.cards.teamLabel, rc: s.cards.rookie, s: s.cards.subsetId })
      .from(s.cards)
      .innerJoin(s.subsets, eq(s.subsets.id, s.cards.subsetId))
      .where(eq(s.subsets.setId, set.id))
      .orderBy(asc(s.subsets.sortOrder), asc(s.cards.sortOrder)),
  ]);
  const bySubset = Map.groupBy(parallels, (p) => p.subsetId);
  return {
    slug: set.slug,
    name: set.name,
    sport: set.sport,
    subsets: subsets.map((x) => ({
      ...x,
      parallels: (bySubset.get(x.id) ?? []).map(({ id, name, printRun }) => ({ id, name, printRun })),
    })),
    cards,
  };
});

export const marketSetSlugs = cache(async () =>
  db.select({ slug: s.sets.slug, name: s.sets.name, sport: s.sets.sport }).from(s.sets).orderBy(asc(s.sets.sport), asc(s.sets.name)),
);

/** Every set, indexed. Used at build time by the market home and seller pages. */
export const allMarketSets = cache(async () => {
  const slugs = await marketSetSlugs();
  const sets = await Promise.all(slugs.map((x) => marketSet(x.slug)));
  return sets.filter((x) => x != null).map(indexSet);
});
