/**
 * Demo marketplace: invented sellers and offers generated from the real catalog, so the
 * static site can show how card pages, the price guide and the cart work before there is a
 * backend. Everything is deterministic (seeded by card + parallel), so server-rendered pages
 * and the browser agree. None of it is real market data.
 */
import { round2 } from "./config";
import { CONDITIONS, GRADERS, conditionInfo, gradeFactor } from "./conditions";
import { pick, rng, type Rand } from "./rng";
import type { Offer, PriceGuide, PricePoint, Seller, Variant } from "./types";
import { variantKey, variantPrintRun } from "./types";

/** Demo listings are dated relative to this day so builds are reproducible. */
export const DEMO_TODAY = "2026-12-01";

export const DEMO_SELLERS: Seller[] = [
  { handle: "aegean-breaks", name: "Aegean Breaks", country: "GR", type: "professional", rating: 4.9, ratings: 1840, sales: 12450, since: "2019-03", shipsIn: 1, bio: "Hobby boxes broken live every week. Cards ship in penny sleeve + toploader.", demo: true },
  { handle: "rookie-vault", name: "Rookie Vault", country: "DE", type: "professional", rating: 4.8, ratings: 3210, sales: 25890, since: "2017-11", shipsIn: 1, bio: "Rookies and numbered parallels. Combined shipping on every order.", demo: true },
  { handle: "chrome-and-co", name: "Chrome & Co", country: "NL", type: "professional", rating: 4.7, ratings: 960, sales: 7120, since: "2020-06", shipsIn: 2, bio: "Refractors only. Every card checked under a lamp before listing.", demo: true },
  { handle: "slabhouse", name: "SlabHouse", country: "GB", type: "professional", rating: 4.9, ratings: 1205, sales: 4380, since: "2018-01", shipsIn: 2, bio: "Graded cards: PSA, BGS, SGC. Slabs ship in bubble-wrapped boxes.", demo: true },
  { handle: "northside-cards", name: "Northside Cards", country: "US", type: "professional", rating: 4.6, ratings: 2210, sales: 18030, since: "2016-08", shipsIn: 2, bio: "US-based. International shipping tracked.", demo: true },
  { handle: "iberia-hobby", name: "Iberia Hobby", country: "ES", type: "professional", rating: 4.8, ratings: 640, sales: 3900, since: "2021-02", shipsIn: 1, bio: "Football and basketball singles from Madrid.", demo: true },
  { handle: "nikos-pc", name: "nikos_pc", country: "GR", type: "private", rating: 5, ratings: 87, sales: 214, since: "2022-09", shipsIn: 2, bio: "Selling doubles from my personal collection.", demo: true },
  { handle: "dunkfolder", name: "dunkfolder", country: "FR", type: "private", rating: 4.9, ratings: 142, sales: 380, since: "2021-05", shipsIn: 3, bio: "Basketball collector, trading NBA rookies.", demo: true },
  { handle: "gridiron-greg", name: "gridiron_greg", country: "IE", type: "private", rating: 4.7, ratings: 55, sales: 120, since: "2023-01", shipsIn: 2, bio: "", demo: true },
  { handle: "milan-swaps", name: "milan_swaps", country: "IT", type: "private", rating: 4.8, ratings: 203, sales: 610, since: "2020-10", shipsIn: 2, bio: "Spedizione rapida. Fast shipping across the EU.", demo: true },
  { handle: "vienna-pulls", name: "vienna_pulls", country: "AT", type: "private", rating: 4.5, ratings: 34, sales: 77, since: "2024-04", shipsIn: 3, bio: "", demo: true },
  { handle: "baltic-boxbreaker", name: "BalticBoxBreaker", country: "PL", type: "professional", rating: 4.6, ratings: 510, sales: 5230, since: "2019-12", shipsIn: 2, bio: "Cheapest base cards in the EU, bulk discounts on request.", demo: true },
  { handle: "lisbon-legends", name: "lisbon_legends", country: "PT", type: "private", rating: 4.9, ratings: 98, sales: 260, since: "2022-03", shipsIn: 2, bio: "", demo: true },
  { handle: "nordic-numbered", name: "nordic_numbered", country: "SE", type: "private", rating: 4.8, ratings: 66, sales: 140, since: "2023-06", shipsIn: 3, bio: "Only numbered cards.", demo: true },
  { handle: "brussels-binder", name: "brussels_binder", country: "BE", type: "private", rating: 4.4, ratings: 41, sales: 95, since: "2024-01", shipsIn: 4, bio: "", demo: true },
  { handle: "maple-slabs", name: "Maple Slabs", country: "CA", type: "professional", rating: 4.7, ratings: 330, sales: 2100, since: "2020-01", shipsIn: 2, bio: "PSA submissions every month. Graded only.", demo: true },
];
export const demoSeller = (handle: string) => DEMO_SELLERS.find((s) => s.handle === handle);

const BASE_VALUE: Record<string, number> = {
  base: 0.25,
  variation: 6,
  insert: 1.2,
  autograph: 22,
  relic: 7,
  autograph_relic: 35,
};

/** Popularity of a player, from very low to star. Same for every card of that player label. */
function playerFactor(label: string) {
  const r = rng(`player:${label.toLowerCase()}`)();
  return round2(0.45 * Math.exp(r * r * 3.2));
}

function printRunFactor(printRun: number | null, isParallel: boolean) {
  if (printRun == null) return isParallel ? 1.8 : 1;
  return Math.max(2, Math.pow(1000 / printRun, 0.8));
}

/** Near Mint raw value the demo market gravitates to. */
export function demoValue(v: Variant) {
  const pr = variantPrintRun(v);
  let value = (BASE_VALUE[v.subset.type] ?? 1) * playerFactor(v.card.p) * printRunFactor(pr, !!v.parallel);
  if (v.card.rc) value *= 2.4;
  if (v.parallel && v.subset.numberedTo && v.parallel.printRun == null) value *= 1.2;
  // Compress the top end so random players' 1/1s don't land at six figures.
  if (value > 40) value = 40 * Math.pow(value / 40, 0.55);
  return Math.max(0.05, round2(value));
}

const COMMENTS = [
  "Pulled from a hobby box, straight into a sleeve.",
  "Well centered.",
  "Slight edge wear on the back, see photos.",
  "Ships in toploader + team bag.",
  "Combined shipping available.",
  "Sharp corners.",
  "Light surface scratch, only visible under light.",
  "From a sealed case break.",
];

function offerCount(r: Rand, v: Variant, value: number) {
  const pr = variantPrintRun(v);
  if (pr === 1) return r() < 0.2 ? 1 : 0;
  if (pr != null) return Math.floor(r() * Math.min(6, 1 + pr / 25));
  return Math.floor(2 + r() * (value < 3 ? 16 : value < 20 ? 9 : 5));
}

function makeOffer(r: Rand, v: Variant, value: number, i: number): Offer {
  const graded = r() < (value > 20 ? 0.35 : value > 5 ? 0.15 : 0.03);
  const slabShops = ["slabhouse", "maple-slabs"];
  const sellers = graded ? DEMO_SELLERS.filter((s) => s.type === "professional") : DEMO_SELLERS.filter((s) => !slabShops.includes(s.handle));
  const seller = graded && r() < 0.5 ? pick(r, DEMO_SELLERS.filter((s) => slabShops.includes(s.handle))) : pick(r, sellers);
  let condition: string | null = null;
  let grader: string | null = null;
  let grade: string | null = null;
  let factor: number;
  if (graded) {
    grader = r() < 0.6 ? "PSA" : pick(r, ["BGS", "SGC", "CGC"]);
    const grades = GRADERS[grader];
    grade = grades[Math.min(grades.length - 1, Math.floor(Math.pow(r(), 1.8) * 5) + (r() < 0.1 ? 0 : 1))];
    factor = gradeFactor(grader, grade);
  } else {
    const c = r();
    condition = c < 0.18 ? "MT" : c < 0.72 ? "NM" : c < 0.88 ? "EX" : c < 0.95 ? "VG" : pick(r, CONDITIONS.slice(4)).code;
    factor = conditionInfo(condition).factor;
  }
  const sellerBias = seller.type === "professional" ? 1.04 : 0.96;
  const price = Math.max(0.05, round2(value * factor * sellerBias * (0.82 + r() * 0.5)));
  const pr = variantPrintRun(v);
  const qty = pr == null && !graded && value < 5 ? 1 + Math.floor(Math.pow(r(), 3) * 6) : 1;
  const daysAgo = Math.floor(Math.pow(r(), 2) * 120);
  const listed = new Date(`${DEMO_TODAY}T12:00:00Z`);
  listed.setUTCDate(listed.getUTCDate() - daysAgo);
  return {
    id: `d-${v.card.id}-${v.parallel?.id ?? 0}-${i}`,
    seller: seller.handle,
    setSlug: v.set.slug,
    cardId: v.card.id,
    parallelId: v.parallel?.id ?? null,
    condition,
    grader,
    grade,
    serial: pr != null && pr > 1 ? 1 + Math.floor(r() * pr) : pr === 1 ? 1 : null,
    price,
    quantity: qty,
    comment: r() < 0.3 ? pick(r, COMMENTS) : null,
    photos: [],
    listedAt: listed.toISOString(),
    demo: true,
  };
}

const offerCache = new Map<string, Offer[]>();
export function demoOffers(v: Variant): Offer[] {
  const key = variantKey(v.card.id, v.parallel?.id ?? null);
  const hit = offerCache.get(key);
  if (hit) return hit;
  const r = rng(`offers:${key}`);
  const value = demoValue(v);
  const n = offerCount(r, v, value);
  const offers = Array.from({ length: n }, (_, i) => makeOffer(r, v, value, i));
  if (offerCache.size > 5000) offerCache.clear();
  offerCache.set(key, offers);
  return offers;
}

/** 90 days of daily average sale prices for Near Mint raw copies, oldest first. */
export function demoHistory(v: Variant, days = 90): PricePoint[] {
  const key = variantKey(v.card.id, v.parallel?.id ?? null);
  const r = rng(`history:${key}`);
  const value = demoValue(v);
  const pr = variantPrintRun(v);
  const liquidity = pr == null ? (value < 3 ? 3 : 1.2) : pr > 50 ? 0.4 : 0.12;
  const drift = (r() - 0.45) * 0.006; // slow trend up or down
  let level = value * (1 - drift * days * 0.9);
  const out: PricePoint[] = [];
  for (let d = days; d >= 0; d--) {
    level = Math.max(0.03, level * (1 + drift + (r() - 0.5) * 0.04));
    const sales = Math.floor(liquidity * (0.4 + r() * 1.2) + r());
    out.push({ daysAgo: d, avg: round2(level * (0.94 + r() * 0.12)), sales });
  }
  // End on the current value so the trend agrees with what offers are listed at.
  const scale = value / out[out.length - 1].avg;
  return out.map((p) => ({ ...p, avg: Math.max(0.02, round2(p.avg * scale)) }));
}

function weightedAvg(points: PricePoint[]) {
  const sold = points.filter((p) => p.sales > 0);
  const n = sold.reduce((a, p) => a + p.sales, 0);
  return n ? round2(sold.reduce((a, p) => a + p.avg * p.sales, 0) / n) : null;
}

/** Price guide box: cheapest offer, trend and rolling averages of sales. */
export function priceGuide(offers: Offer[], history: PricePoint[]): PriceGuide {
  const live = offers.filter((o) => o.quantity > 0);
  const last = (d: number) => history.filter((p) => p.daysAgo < d);
  const recent = history.slice(-14);
  return {
    available: live.reduce((a, o) => a + o.quantity, 0),
    offers: live.length,
    from: live.length ? Math.min(...live.map((o) => o.price)) : null,
    trend: recent.length ? round2(recent.reduce((a, p) => a + p.avg, 0) / recent.length) : null,
    avg30: weightedAvg(last(30)),
    avg7: weightedAvg(last(7)),
    avg1: weightedAvg(last(1)),
  };
}

/** Invented buyer feedback for a demo seller's profile. */
export function demoReviews(seller: Seller, n = 8) {
  const r = rng(`reviews:${seller.handle}`);
  const notes = [
    "Fast shipping, card exactly as described.",
    "Great packaging, toploader and bubble mailer.",
    "Smooth trade, would buy again.",
    "Arrived quickly. Thanks!",
    "Card in better shape than listed.",
    "Took a few days to ship but all good.",
    "Perfect, thank you.",
    "",
  ];
  const buyers = ["kostas_k", "card_fiend", "hoopsnerd", "td_tony", "mvp_maria", "pc_builder", "rcjunkie", "slabby"];
  return Array.from({ length: n }, (_, i) => {
    const low = r() > seller.rating / 5 + 0.04;
    const d = new Date(`${DEMO_TODAY}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - Math.floor(i * 4 + r() * 4));
    return {
      buyer: pick(r, buyers),
      overall: low ? 3 + Math.floor(r() * 2) : 5,
      comment: low ? "Slow to ship, card fine." : pick(r, notes),
      date: d.toISOString().slice(0, 10),
    };
  });
}
