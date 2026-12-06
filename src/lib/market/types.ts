/** Shapes shared by the server (build time) and the browser. Kept short: they ship as JSON. */

export type MarketParallel = { id: number; name: string; printRun: number | null };
export type MarketSubset = {
  id: number;
  slug: string;
  name: string;
  type: string;
  numberedTo: number | null;
  parallels: MarketParallel[];
};
/** n = card number, p = player label as printed, t = team, s = subset id. */
export type MarketCard = { id: number; n: string; p: string; t: string | null; rc: boolean; s: number };
export type MarketSet = {
  slug: string;
  name: string;
  sport: string;
  subsets: MarketSubset[];
  cards: MarketCard[];
};

/** One sellable thing: a checklist card in one finish. parallel null = base. */
export type Variant = {
  set: { slug: string; name: string; sport: string };
  subset: MarketSubset;
  card: MarketCard;
  parallel: MarketParallel | null;
};
export const variantKey = (cardId: number, parallelId: number | null) => `${cardId}:${parallelId ?? 0}`;
export function variantPrintRun(v: Pick<Variant, "subset" | "parallel">) {
  return v.parallel ? v.parallel.printRun : v.subset.numberedTo;
}
export function variantName(v: Pick<Variant, "parallel">) {
  return v.parallel?.name ?? "Base";
}

export type Offer = {
  id: string;
  seller: string;
  setSlug: string;
  cardId: number;
  parallelId: number | null;
  /** Raw condition code; null when graded. */
  condition: string | null;
  grader: string | null;
  grade: string | null;
  serial: number | null;
  price: number;
  quantity: number;
  comment: string | null;
  photos: string[];
  listedAt: string;
  demo: boolean;
};

export type Seller = {
  handle: string;
  name: string;
  country: string;
  type: "private" | "professional";
  /** Average evaluation, 1-5. */
  rating: number;
  ratings: number;
  sales: number;
  since: string;
  /** Typical days from payment to shipment. */
  shipsIn: number;
  bio: string;
  demo: boolean;
};

export type PriceGuide = {
  available: number;
  offers: number;
  from: number | null;
  trend: number | null;
  avg30: number | null;
  avg7: number | null;
  avg1: number | null;
};
export type PricePoint = { daysAgo: number; avg: number; sales: number };

/**
 * A want-list entry: one variant plus what would make an offer good enough.
 * minCondition is the worst acceptable raw condition code, "graded" for slabs only, or null for any.
 */
export type Want = {
  setSlug: string;
  cardId: number;
  parallelId: number | null;
  title: string;
  href: string;
  maxPrice: number | null;
  minCondition: string | null;
  addedAt: string;
};
