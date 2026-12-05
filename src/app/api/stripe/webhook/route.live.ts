import type Stripe from "stripe";
import { markPaid, releaseCheckout } from "@/lib/market/server/orders";
import { stripe } from "@/lib/market/server/stripe";

/**
 * Stripe webhook. Subscribe to checkout.session.completed, checkout.session.async_payment_succeeded,
 * checkout.session.async_payment_failed and checkout.session.expired.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook secret not configured", { status: 503 });
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
  const session = event.data.object as Stripe.Checkout.Session;
  const pi = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  switch (event.type) {
    case "checkout.session.completed":
      if (session.payment_status === "paid") await markPaid(session.id, pi);
      break;
    case "checkout.session.async_payment_succeeded":
      await markPaid(session.id, pi);
      break;
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired":
      await releaseCheckout(session.id);
      break;
  }
  return Response.json({ received: true });
}
