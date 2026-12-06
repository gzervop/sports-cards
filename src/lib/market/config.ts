/**
 * Marketplace settings. The currency and fee are placeholders until the owner decides
 * (payments provider and commission are open decisions in the project plan).
 */
export const CURRENCY = "EUR";
/** Commission charged to sellers on each sale (items only, not shipping). */
export const SELLER_FEE_RATE = 0.05;

const fmt = new Intl.NumberFormat("en-IE", { style: "currency", currency: CURRENCY });
export function formatPrice(n: number | null | undefined) {
  return n == null ? "–" : fmt.format(n);
}
export const round2 = (n: number) => Math.round(n * 100) / 100;
/**
 * Days after shipping when the seller is paid even if the buyer never confirms delivery.
 * A daily cron (/api/cron/release-payouts) does this in live mode.
 */
export const AUTO_RELEASE_DAYS = 21;
export const autoReleaseDate = (shippedAt: string) => new Date(Date.parse(shippedAt) + AUTO_RELEASE_DAYS * 86_400_000);
