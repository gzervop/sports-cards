/**
 * "demo": invented offers, everything saved in the browser (GitHub Pages).
 * "live": real accounts, listings and Stripe payments (server deploy with Supabase + Stripe).
 */
export const LIVE = process.env.NEXT_PUBLIC_MARKET_MODE === "live";
