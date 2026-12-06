import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { AUTO_RELEASE_DAYS, round2, SELLER_FEE_RATE } from "@/lib/market/config";
import { COUNTRIES } from "@/lib/market/countries";
import { SHIPPING_LABELS, shippingOptions } from "@/lib/market/shipping";
import type { Address, CartLine, Order } from "@/lib/market/store";
import { HttpError, type AppUser } from "./auth";
import { listingRows } from "./cart";
import { cents, siteUrl, stripe } from "./stripe";

const ALLOWED_COUNTRIES = new Set<string>(COUNTRIES.map((c) => c[0]));

function cleanAddress(a: Address): Address {
  const t = (v: unknown, max = 120) => String(v ?? "").trim().slice(0, max);
  const out = { name: t(a.name), line1: t(a.line1), line2: t(a.line2), city: t(a.city, 80), postcode: t(a.postcode, 20), country: t(a.country, 2) };
  if (!out.name || !out.line1 || !out.city || !out.postcode) throw new HttpError(400, "Fill in the name and full address");
  if (!ALLOWED_COUNTRIES.has(out.country)) throw new HttpError(400, "We don't ship to that country yet");
  return out;
}

/** Put back stock held by unpaid orders and cancel them. */
async function releaseOrders(orderIds: number[]) {
  if (!orderIds.length) return;
  await db.transaction(async (tx) => {
    const cancelled = await tx
      .update(s.orders)
      .set({ status: "cancelled", cancelledAt: new Date() })
      .where(and(inArray(s.orders.id, orderIds), eq(s.orders.status, "pending_payment")))
      .returning({ id: s.orders.id });
    if (!cancelled.length) return;
    const items = await tx.select().from(s.orderItems).where(inArray(s.orderItems.orderId, cancelled.map((o) => o.id)));
    for (const it of items) {
      if (!it.listingId) continue;
      await tx
        .update(s.listings)
        .set({ quantity: sql`${s.listings.quantity} + ${it.quantity}`, status: sql`case when ${s.listings.status} = 'sold_out' then 'active'::listing_status else ${s.listings.status} end` })
        .where(eq(s.listings.id, it.listingId));
    }
  });
}

/**
 * Turn the cart into one pending order per seller, hold the stock, and open a Stripe Checkout
 * session for the whole amount. Webhooks mark the orders paid or release them.
 */
export async function startCheckout(user: AppUser, email: string | null, rawAddress: Address, methods: Record<string, string>) {
  const address = cleanAddress(rawAddress);
  const lines = await listingRows(user);
  if (!lines.length) throw new HttpError(400, "Your cart is empty");

  // A new checkout replaces any earlier unpaid one.
  const stale = await db
    .select({ id: s.orders.id, ref: s.orders.checkoutRef })
    .from(s.orders)
    .where(and(eq(s.orders.buyerId, user.id), eq(s.orders.status, "pending_payment")));
  for (const ref of new Set(stale.map((o) => o.ref).filter(Boolean))) await stripe().checkout.sessions.expire(ref!).catch(() => {});
  await releaseOrders(stale.map((o) => o.id));

  const groups = Map.groupBy(lines, (l) => l.sellerId);
  const checkoutId = randomUUID();
  const orderIds: number[] = [];
  const stripeLines: { name: string; amount: number; qty: number }[] = [];

  await db.transaction(async (tx) => {
    for (const [sellerId, group] of groups) {
      const seller = group[0];
      if (sellerId === user.id) throw new HttpError(400, "You can't buy your own listings");
      const value = round2(group.reduce((a, l) => a + l.offer.price * l.qty, 0));
      const opts = shippingOptions(seller.sellerCountry ?? "US", address.country, {
        value,
        items: group.reduce((a, l) => a + l.qty, 0),
        graded: group.filter((l) => l.offer.grader).reduce((a, l) => a + l.qty, 0),
      });
      const method = opts.find((o) => o.code === methods[seller.offer.seller]) ?? opts[0];
      for (const l of group) {
        const held = await tx
          .update(s.listings)
          .set({
            quantity: sql`${s.listings.quantity} - ${l.qty}`,
            status: sql`case when ${s.listings.quantity} - ${l.qty} = 0 then 'sold_out'::listing_status else ${s.listings.status} end`,
          })
          .where(and(eq(s.listings.id, Number(l.offer.id)), eq(s.listings.status, "active"), sql`${s.listings.quantity} >= ${l.qty}`))
          .returning({ id: s.listings.id });
        if (!held.length) throw new HttpError(409, `${l.title} is no longer available in that quantity`);
      }
      const [order] = await tx
        .insert(s.orders)
        .values({
          buyerId: user.id,
          sellerId,
          itemsTotal: value.toFixed(2),
          shippingMethod: method.code,
          shippingCost: method.price.toFixed(2),
          sellerFee: round2(value * SELLER_FEE_RATE).toFixed(2),
          shippingAddress: address,
          checkoutRef: checkoutId,
        })
        .returning({ id: s.orders.id });
      orderIds.push(order.id);
      await tx.insert(s.orderItems).values(
        group.map((l) => ({
          orderId: order.id,
          listingId: Number(l.offer.id),
          variantId: l.variantId,
          quantity: l.qty,
          unitPrice: l.offer.price.toFixed(2),
          snapshot: {
            title: l.title,
            href: l.href,
            setSlug: l.offer.setSlug,
            cardId: l.offer.cardId,
            parallelId: l.offer.parallelId,
            condition: l.offer.condition,
            grader: l.offer.grader,
            grade: l.offer.grade,
            serial: l.offer.serial,
          },
        })),
      );
      for (const l of group) stripeLines.push({ name: l.title, amount: cents(l.offer.price), qty: l.qty });
      stripeLines.push({ name: `Shipping from ${seller.offer.seller} (${method.label})`, amount: cents(method.price), qty: 1 });
    }
  });

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      line_items: stripeLines.map((l) => ({
        quantity: l.qty,
        price_data: { currency: "eur", unit_amount: l.amount, product_data: { name: l.name.slice(0, 250) } },
      })),
      customer_email: email ?? undefined,
      payment_intent_data: { transfer_group: `checkout-${checkoutId}`, metadata: { checkout: checkoutId } },
      metadata: { checkout: checkoutId },
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      success_url: `${siteUrl()}/market/orders?placed=1`,
      cancel_url: `${siteUrl()}/market/cart`,
    });
    await db.update(s.orders).set({ checkoutRef: session.id }).where(inArray(s.orders.id, orderIds));
    return session.url!;
  } catch (e) {
    await releaseOrders(orderIds);
    throw e;
  }
}

/** checkout.session.completed / async_payment_succeeded. Idempotent. */
export async function markPaid(sessionId: string, paymentIntentId: string | null) {
  let chargeId: string | null = null;
  if (paymentIntentId) {
    const pi = await stripe().paymentIntents.retrieve(paymentIntentId);
    chargeId = typeof pi.latest_charge === "string" ? pi.latest_charge : (pi.latest_charge?.id ?? null);
  }
  const paid = await db
    .update(s.orders)
    .set({ status: "paid", paidAt: new Date(), paymentRef: chargeId ?? paymentIntentId })
    .where(and(eq(s.orders.checkoutRef, sessionId), eq(s.orders.status, "pending_payment")))
    .returning({ id: s.orders.id, buyerId: s.orders.buyerId });
  if (!paid.length) return;
  const items = await db.select({ listingId: s.orderItems.listingId }).from(s.orderItems).where(inArray(s.orderItems.orderId, paid.map((o) => o.id)));
  const listingIds = items.map((i) => i.listingId).filter((x): x is number => x != null);
  if (listingIds.length) await db.delete(s.cartItems).where(and(eq(s.cartItems.userId, paid[0].buyerId), inArray(s.cartItems.listingId, listingIds)));
}

/** checkout.session.expired / async_payment_failed. */
export async function releaseCheckout(sessionId: string) {
  const rows = await db.select({ id: s.orders.id }).from(s.orders).where(and(eq(s.orders.checkoutRef, sessionId), eq(s.orders.status, "pending_payment")));
  await releaseOrders(rows.map((r) => r.id));
}

async function ownOrder(user: AppUser, id: number, as: "buyer" | "seller") {
  const [o] = await db
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.id, id), eq(as === "buyer" ? s.orders.buyerId : s.orders.sellerId, user.id)));
  if (!o) throw new HttpError(404, "Order not found");
  return o;
}

export async function shipOrder(user: AppUser, id: number, tracking: string | null) {
  const o = await ownOrder(user, id, "seller");
  if (o.status !== "paid") throw new HttpError(409, "Only paid orders can be shipped");
  await db.update(s.orders).set({ status: "shipped", shippedAt: new Date(), trackingNumber: tracking?.trim().slice(0, 60) || null }).where(eq(s.orders.id, id));
}

/** Buyer confirms arrival: the seller's share is released. */
export async function confirmDelivery(user: AppUser, id: number) {
  const o = await ownOrder(user, id, "buyer");
  if (o.status !== "shipped") throw new HttpError(409, "This order hasn't shipped yet");
  await releaseToSeller(o);
}

/**
 * Transfer the seller's share (items − fee + shipping) and mark the order delivered. The transfer
 * uses an idempotency key per order, so a retry after a crash can't pay twice.
 */
async function releaseToSeller(o: typeof s.orders.$inferSelect) {
  const [seller] = await db.select().from(s.users).where(eq(s.users.id, o.sellerId));
  const amount = cents(Number(o.itemsTotal) - Number(o.sellerFee) + Number(o.shippingCost));
  let transferRef = o.transferRef;
  if (!transferRef && seller.payoutAccountId && amount > 0) {
    const t = await stripe().transfers.create(
      {
        amount,
        currency: "eur",
        destination: seller.payoutAccountId,
        transfer_group: o.checkoutRef ?? undefined,
        source_transaction: o.paymentRef?.startsWith("ch_") ? o.paymentRef : undefined,
        metadata: { order: String(o.id) },
      },
      { idempotencyKey: `order-transfer-${o.id}` },
    );
    transferRef = t.id;
  }
  await db
    .update(s.orders)
    .set({ status: "delivered", deliveredAt: new Date(), transferRef })
    .where(and(eq(s.orders.id, o.id), eq(s.orders.status, "shipped")));
}

/**
 * Daily cron: pay sellers for orders shipped more than AUTO_RELEASE_DAYS ago that the buyer
 * never confirmed. Disputed orders are not "shipped", so they're left alone.
 */
export async function autoReleaseShipped(now = new Date()) {
  const cutoff = new Date(now.getTime() - AUTO_RELEASE_DAYS * 86_400_000);
  const due = await db
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.status, "shipped"), lt(s.orders.shippedAt, cutoff)))
    .limit(200);
  const failed: { id: number; error: string }[] = [];
  for (const o of due) {
    try {
      await releaseToSeller(o);
    } catch (e) {
      failed.push({ id: o.id, error: (e as Error).message });
    }
  }
  return { released: due.length - failed.length, failed };
}

/** Buyer cancels before shipping: full refund of this seller's part, stock goes back. */
export async function cancelPaidOrder(user: AppUser, id: number) {
  const o = await ownOrder(user, id, "buyer");
  if (o.status !== "paid") throw new HttpError(409, "Only orders that haven't shipped can be cancelled");
  const charge = o.paymentRef;
  if (charge) {
    await stripe().refunds.create(
      { ...(charge.startsWith("ch_") ? { charge } : { payment_intent: charge }), amount: cents(Number(o.itemsTotal) + Number(o.shippingCost)) },
      { idempotencyKey: `order-refund-${o.id}` },
    );
  }
  await db.update(s.orders).set({ status: "pending_payment" }).where(eq(s.orders.id, id));
  await releaseOrders([id]);
}

export async function rateOrder(user: AppUser, id: number, r: { overall: number; description: number; packaging: number; comment: string }) {
  const o = await ownOrder(user, id, "buyer");
  if (o.status !== "delivered") throw new HttpError(409, "Rate an order after it arrives");
  const score = (n: number) => Math.max(1, Math.min(5, Math.round(Number(n) || 0)));
  await db
    .insert(s.ratings)
    .values({ orderId: id, raterId: user.id, sellerId: o.sellerId, overall: score(r.overall), itemDescription: score(r.description), packaging: score(r.packaging), comment: String(r.comment ?? "").slice(0, 500) || null })
    .onConflictDoNothing();
}

/** Orders as the client Order shape (same as demo mode). */
export async function listOrders(user: AppUser): Promise<Order[]> {
  const rows = await db
    .select({
      o: s.orders,
      buyer: sql<string>`(select handle from users u where u.id = ${s.orders.buyerId})`,
      seller: sql<string>`(select handle from users u where u.id = ${s.orders.sellerId})`,
      rating: s.ratings,
    })
    .from(s.orders)
    .leftJoin(s.ratings, eq(s.ratings.orderId, s.orders.id))
    .where(and(or(eq(s.orders.buyerId, user.id), eq(s.orders.sellerId, user.id)), sql`${s.orders.paidAt} is not null`))
    .orderBy(desc(s.orders.createdAt))
    .limit(200);
  const items = rows.length ? await db.select().from(s.orderItems).where(inArray(s.orderItems.orderId, rows.map((r) => r.o.id))) : [];
  const byOrder = Map.groupBy(items, (i) => i.orderId);
  return rows.map(({ o, buyer, seller, rating }) => {
    const ship = SHIPPING_LABELS[o.shippingMethod];
    return {
      id: `o-${o.id}`,
      seller,
      buyer,
      items: (byOrder.get(o.id) ?? []).map((it): CartLine => {
        const snap = it.snapshot as Record<string, string | number | null>;
        return {
          qty: it.quantity,
          title: String(snap.title ?? ""),
          href: String(snap.href ?? "/market"),
          offer: {
            id: String(it.listingId ?? `item-${it.id}`),
            seller,
            setSlug: String(snap.setSlug ?? ""),
            cardId: Number(snap.cardId),
            parallelId: snap.parallelId == null ? null : Number(snap.parallelId),
            condition: (snap.condition as string | null) ?? null,
            grader: (snap.grader as string | null) ?? null,
            grade: (snap.grade as string | null) ?? null,
            serial: snap.serial == null ? null : Number(snap.serial),
            price: Number(it.unitPrice),
            quantity: it.quantity,
            comment: null,
            photos: [],
            listedAt: o.createdAt.toISOString(),
            demo: false,
          },
        };
      }),
      itemsTotal: Number(o.itemsTotal),
      shipping: { code: o.shippingMethod, label: ship?.label ?? o.shippingMethod, price: Number(o.shippingCost), tracked: ship?.tracked ?? false },
      total: round2(Number(o.itemsTotal) + Number(o.shippingCost)),
      sellerFee: Number(o.sellerFee),
      address: o.shippingAddress as Address,
      status: o.status === "disputed" ? "shipped" : (o.status as Order["status"]),
      createdAt: o.createdAt.toISOString(),
      shippedAt: o.shippedAt?.toISOString(),
      deliveredAt: o.deliveredAt?.toISOString(),
      tracking: o.trackingNumber ?? undefined,
      rating: rating
        ? { overall: rating.overall, description: rating.itemDescription, packaging: rating.packaging, comment: rating.comment ?? "", at: rating.createdAt.toISOString() }
        : undefined,
    };
  });
}
