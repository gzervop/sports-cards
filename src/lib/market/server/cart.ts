import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { HttpError, type AppUser } from "./auth";
import { toRow } from "./listings";

/** Cart lines with live listing data. Lines whose listing is gone are dropped. */
export async function listingRows(user: AppUser) {
  const cart = await db.select().from(s.cartItems).where(eq(s.cartItems.userId, user.id));
  if (!cart.length) return [];
  const ids = cart.map((c) => c.listingId);
  const rows = await db
    .select({
      id: s.listings.id,
      sellerHandle: s.users.handle,
      sellerId: s.listings.sellerId,
      sellerCountry: s.users.country,
      variantId: s.listings.variantId,
      setSlug: s.sets.slug,
      setName: s.sets.name,
      cardId: s.cards.id,
      cardNumber: s.cards.cardNumber,
      playerLabel: s.cards.playerLabel,
      parallelId: s.variants.parallelId,
      parallelName: s.parallels.name,
      printRun: sql<number | null>`coalesce(${s.parallels.printRun}, case when ${s.variants.parallelId} is null then ${s.subsets.numberedTo} end)`,
      condition: s.listings.condition,
      grader: s.listings.grader,
      grade: s.listings.grade,
      serial: s.listings.serialNumber,
      price: s.listings.price,
      quantity: s.listings.quantity,
      comment: s.listings.comment,
      photos: s.listings.photos,
      createdAt: s.listings.createdAt,
      status: s.listings.status,
    })
    .from(s.listings)
    .innerJoin(s.users, eq(s.users.id, s.listings.sellerId))
    .innerJoin(s.variants, eq(s.variants.id, s.listings.variantId))
    .innerJoin(s.cards, eq(s.cards.id, s.variants.cardId))
    .innerJoin(s.subsets, eq(s.subsets.id, s.cards.subsetId))
    .innerJoin(s.sets, eq(s.sets.id, s.subsets.setId))
    .leftJoin(s.parallels, eq(s.parallels.id, s.variants.parallelId))
    .where(inArray(s.listings.id, ids));
  const qty = new Map(cart.map((c) => [c.listingId, c.quantity]));
  return rows
    .filter((r) => r.status === "active" && r.quantity > 0)
    .map((r) => {
      const row = toRow(r);
      return { ...row, title: `${row.title} (${r.setName})`, qty: Math.min(qty.get(r.id) ?? 1, r.quantity), sellerId: r.sellerId, sellerCountry: r.sellerCountry, variantId: r.variantId };
    });
}

export async function cartLines(user: AppUser) {
  return (await listingRows(user)).map((l) => ({ offer: l.offer, qty: l.qty, title: l.title, href: l.href }));
}

export async function addToCart(user: AppUser, listingId: number, qty: number) {
  const [l] = await db.select().from(s.listings).where(eq(s.listings.id, listingId));
  if (!l || l.status !== "active") throw new HttpError(404, "That offer is gone");
  if (l.sellerId === user.id) throw new HttpError(400, "That's your own offer");
  const n = Math.max(1, Math.min(Math.floor(qty) || 1, l.quantity));
  await db
    .insert(s.cartItems)
    .values({ userId: user.id, listingId, quantity: n })
    .onConflictDoUpdate({ target: [s.cartItems.userId, s.cartItems.listingId], set: { quantity: sql`least(${s.cartItems.quantity} + ${n}, ${l.quantity})` } });
}

export async function setCartQty(user: AppUser, listingId: number, qty: number) {
  const where = and(eq(s.cartItems.userId, user.id), eq(s.cartItems.listingId, listingId));
  if (qty <= 0) await db.delete(s.cartItems).where(where);
  else await db.update(s.cartItems).set({ quantity: Math.floor(qty) }).where(where);
}
