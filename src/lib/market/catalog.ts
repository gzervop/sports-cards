import type { MarketSet, Variant } from "./types";

/** Index a set file so card pages can resolve variants quickly. */
export type MarketSetIndex = ReturnType<typeof indexSet>;
export function indexSet(set: MarketSet) {
  const subsets = new Map(set.subsets.map((s) => [s.id, s]));
  const cards = new Map(set.cards.map((c) => [c.id, c]));
  const info = { slug: set.slug, name: set.name, sport: set.sport };
  function variant(cardId: number, parallelId: number | null): Variant | null {
    const card = cards.get(cardId);
    const subset = card && subsets.get(card.s);
    if (!card || !subset) return null;
    const parallel = parallelId ? (subset.parallels.find((p) => p.id === parallelId) ?? null) : null;
    if (parallelId && !parallel) return null;
    return { set: info, subset, card, parallel };
  }
  /** Base + every parallel of a card. */
  function variantsOf(cardId: number): Variant[] {
    const base = variant(cardId, null);
    if (!base) return [];
    return [base, ...base.subset.parallels.map((p) => ({ ...base, parallel: p }))];
  }
  function* allVariants() {
    for (const c of set.cards) yield* variantsOf(c.id);
  }
  return { set, info, subsets, cards, variant, variantsOf, allVariants };
}

/** Link to a card's market page. Query params keep it a single static page. */
export function marketCardHref(setSlug: string, cardId: number, parallelId?: number | null) {
  return `/market/card?set=${setSlug}&id=${cardId}${parallelId ? `&v=${parallelId}` : ""}`;
}
