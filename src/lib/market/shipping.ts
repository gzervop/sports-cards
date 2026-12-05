import { round2 } from "./config";
import { countryRegion, type Region } from "./countries";

export type ShippingMethod = { code: string; label: string; tracked: boolean; price: number; maxValue: number | null };

/**
 * Shipping options for one shipment, cheapest first. Prices are rough postal rates by route:
 * domestic, within the EU, rest of Europe, rest of world. Raw cards go in a letter; slabs or
 * high-value shipments need a tracked parcel.
 */
const TABLE: Record<"domestic" | Region, { letter: number; tracked: number; parcel: number }> = {
  domestic: { letter: 1.6, tracked: 4.9, parcel: 6.5 },
  eu: { letter: 3.2, tracked: 8.9, parcel: 12.5 },
  europe: { letter: 4.5, tracked: 11.5, parcel: 16 },
  world: { letter: 6, tracked: 16, parcel: 24 },
};
/** Above this value a shipment must be tracked. */
export const TRACKED_FROM = 25;

export function shippingOptions(from: string, to: string, opts: { value: number; items: number; graded: number }) {
  const route = from === to ? "domestic" : countryRegion(from) === "eu" && countryRegion(to) === "eu" ? "eu" : countryRegion(to) === "world" || countryRegion(from) === "world" ? "world" : "europe";
  const t = TABLE[route];
  const bulk = Math.max(0, Math.ceil((opts.items - 4) / 10)) * 0.5; // heavier letters
  const out: ShippingMethod[] = [];
  if (!opts.graded && opts.value < TRACKED_FROM)
    out.push({ code: "letter", label: "Standard letter", tracked: false, price: round2(t.letter + bulk), maxValue: TRACKED_FROM });
  if (!opts.graded) out.push({ code: "tracked", label: "Tracked letter", tracked: true, price: round2(t.tracked + bulk), maxValue: null });
  out.push({ code: "parcel", label: "Tracked parcel", tracked: true, price: round2(t.parcel + opts.graded * 0.8), maxValue: null });
  return out;
}

export const SHIPPING_LABELS: Record<string, { label: string; tracked: boolean }> = {
  letter: { label: "Standard letter", tracked: false },
  tracked: { label: "Tracked letter", tracked: true },
  parcel: { label: "Tracked parcel", tracked: true },
};
