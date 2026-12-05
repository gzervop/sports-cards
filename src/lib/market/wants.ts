import { conditionRank } from "./conditions";
import type { Offer, Want } from "./types";

export const wantKey = (w: Pick<Want, "cardId" | "parallelId">) => `${w.cardId}:${w.parallelId ?? 0}`;

/** Does this offer satisfy the want's price cap and condition floor? Graded copies pass any raw floor. */
export function matchesWant(o: Offer, w: Pick<Want, "maxPrice" | "minCondition">) {
  if (w.maxPrice != null && o.price > w.maxPrice) return false;
  if (w.minCondition === "graded") return !!o.grader;
  if (w.minCondition && o.condition) return conditionRank(o.condition) <= conditionRank(w.minCondition);
  return true;
}

/** Matching offers for a want, cheapest first. */
export function wantMatches(offers: Offer[], w: Pick<Want, "maxPrice" | "minCondition">) {
  return offers.filter((o) => o.quantity > 0 && matchesWant(o, w)).sort((a, b) => a.price - b.price);
}

/** Labels for the condition picker. */
export function minConditionLabel(code: string | null) {
  if (!code) return "Any condition";
  if (code === "graded") return "Graded only";
  return `${code} or better`;
}
