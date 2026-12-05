import "server-only";
import Stripe from "stripe";
import { HttpError } from "./auth";

let client: Stripe | null = null;
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new HttpError(503, "Payments are not configured (STRIPE_SECRET_KEY)");
  client ??= new Stripe(key);
  return client;
}

export const cents = (eur: number) => Math.round(eur * 100);

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
