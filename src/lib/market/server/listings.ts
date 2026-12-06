import "server-only";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/db";
import { marketCardHref } from "@/lib/market/catalog";
import { round2 } from "@/lib/market/config";
import { CONDITIONS, GRADERS } from "@/lib/market/conditions";
import type { Offer } from "@/lib/market/types";
import { photoUrl } from "@/lib/supabase/server";
import { HttpError, type AppUser } from "./auth";

/** Offer plus the context to show it away from its card page. Same shape as OfferRow. */
export type LiveOfferRow = { offer: Offer; title: string; setName: string; href: string; printRun: number | null };

/** Find or create the variants row for card + parallel (parallel null = base). */
export async function ensureVariant(cardId: number, parallelId: number | null) {
  const [card] = await db.select({ subsetId: s.cards.subsetId }).from(s.cards).where(eq(s.cards.id, cardId));
  if (!card) throw new HttpError(404, "Card not found");
  if (parallelId) {
    const [p] = await db.select({ subsetId: s.parallels.subsetId }).from(s.parallels).where(eq(s.parallels.id, parallelId));
    if (!p || p.subsetId !== card.subsetId) throw new HttpError(400, "That parallel doesn't belong to this card");
  }
  await db.insert(s.variants).values({ cardId, parallelId }).onConflictDoNothing();
  const [v] = await db
    .select({ id: s.variants.id })
    .from(s.variants)
    .where(and(eq(s.variants.cardId, cardId), parallelId ? eq(s.variants.parallelId, parallelId) : isNull(s.variants.parallelId)));
  return v.id;
}

/** Base select for offers with their card, set and seller. */
export function offerQuery() {
  return db
    .select({
      id: s.listings.id,
      sellerHandle: s.users.handle,
      sellerId: s.listings.sellerId,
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
    .leftJoin(s.parallels, eq(s.parallels.id, s.variants.parallelId));
}
type Raw = Awaited<ReturnType<typeof offerQuery>>[number];

export function toRow(r: Raw): LiveOfferRow {
  return {
    offer: {
      id: String(r.id),
      seller: r.sellerHandle,
      setSlug: r.setSlug,
      cardId: r.cardId,
      parallelId: r.parallelId,
      condition: r.condition,
      grader: r.grader,
      grade: r.grade,
      serial: r.serial,
      price: Number(r.price),
      quantity: r.status === "active" ? r.quantity : 0,
      comment: r.comment,
      photos: r.photos.map(photoUrl),
      listedAt: r.createdAt.toISOString(),
      demo: false,
    },
    title: `${r.playerLabel}${r.cardNumber ? ` #${r.cardNumber}` : ""} · ${r.parallelName ?? "Base"}`,
    setName: r.setName,
    href: marketCardHref(r.setSlug, r.cardId, r.parallelId),
    printRun: r.printRun,
  };
}

/** Offers buyers can see: active, in stock, seller can be paid and isn't away. */
export const visible = and(eq(s.listings.status, "active"), gt(s.listings.quantity, 0), eq(s.users.payoutsEnabled, true), eq(s.users.onVacation, false));

export async function offersForVariant(cardId: number, parallelId: number | null) {
  const rows = await offerQuery()
    .where(and(visible, eq(s.variants.cardId, cardId), parallelId ? eq(s.variants.parallelId, parallelId) : isNull(s.variants.parallelId)))
    .orderBy(s.listings.price);
  return rows.map(toRow);
}

/** Offer count and cheapest price per version of a card. Key "0" = base. */
export async function variantSummary(cardId: number) {
  const rows = await db
    .select({ parallelId: s.variants.parallelId, n: sql<number>`count(*)::int`, from: sql<string>`min(${s.listings.price})` })
    .from(s.listings)
    .innerJoin(s.users, eq(s.users.id, s.listings.sellerId))
    .innerJoin(s.variants, eq(s.variants.id, s.listings.variantId))
    .where(and(visible, eq(s.variants.cardId, cardId)))
    .groupBy(s.variants.parallelId);
  return Object.fromEntries(rows.map((r) => [String(r.parallelId ?? 0), { n: r.n, from: Number(r.from) }]));
}

export async function recentOffers(limit = 12) {
  return (await offerQuery().where(visible).orderBy(desc(s.listings.createdAt)).limit(limit)).map(toRow);
}

export async function sellerOffers(sellerId: number, limit = 150) {
  return (await offerQuery().where(and(visible, eq(s.listings.sellerId, sellerId))).orderBy(desc(s.listings.price)).limit(limit)).map(toRow);
}

export async function myListings(user: AppUser) {
  const rows = await offerQuery()
    .where(and(eq(s.listings.sellerId, user.id), sql`${s.listings.status} <> 'removed'`))
    .orderBy(desc(s.listings.createdAt));
  return rows.map(toRow);
}

export type ListingInput = {
  cardId: number;
  parallelId: number | null;
  condition: string | null;
  grader: string | null;
  grade: string | null;
  serial: number | null;
  price: number;
  quantity: number;
  comment: string | null;
  photos: string[];
};

export function validateListing(i: ListingInput) {
  if (!Number.isInteger(i.cardId)) throw new HttpError(400, "Pick a card");
  if (i.grader) {
    if (!GRADERS[i.grader]?.includes(i.grade ?? "")) throw new HttpError(400, "Pick a valid grade");
  } else if (!CONDITIONS.some((c) => c.code === i.condition)) throw new HttpError(400, "Pick a condition");
  if (!(i.price >= 0.02 && i.price <= 1_000_000)) throw new HttpError(400, "Price must be between €0.02 and €1,000,000");
  if (!(Number.isInteger(i.quantity) && i.quantity >= 1 && i.quantity <= 999)) throw new HttpError(400, "Quantity must be 1–999");
  if (i.photos.length > 3 || i.photos.some((p) => typeof p !== "string" || p.includes(".."))) throw new HttpError(400, "Up to 3 photos");
}

export async function createListing(user: AppUser, i: ListingInput) {
  validateListing(i);
  if (!user.payoutsEnabled) throw new HttpError(403, "Set up payouts before listing cards");
  const variantId = await ensureVariant(i.cardId, i.parallelId);
  const [row] = await db
    .insert(s.listings)
    .values({
      sellerId: user.id,
      variantId,
      condition: i.grader ? null : (i.condition as (typeof s.cardCondition.enumValues)[number]),
      grader: i.grader,
      grade: i.grader ? i.grade : null,
      serialNumber: i.serial,
      price: round2(i.price).toFixed(2),
      quantity: i.grader || i.serial ? 1 : i.quantity,
      comment: i.comment?.slice(0, 140) || null,
      photos: i.photos,
    })
    .returning({ id: s.listings.id });
  // The listing is saved either way; a failed catalog-image copy shouldn't fail the request.
  if (i.photos.length) await onListingPhotosSaved(row.id).catch((err) => console.error("card image from listing", err));
  return row.id;
}

/** Bulk listing from a checklist: raw cards only, no photos, all validated before any is saved. */
export async function createListings(user: AppUser, items: ListingInput[]) {
  if (!user.payoutsEnabled) throw new HttpError(403, "Set up payouts before listing cards");
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, "Nothing to list");
  if (items.length > 200) throw new HttpError(400, "List up to 200 cards at a time");
  const clean = items.map((i) => ({ ...i, grader: null, grade: null, serial: null, photos: [] as string[], comment: i.comment ?? null }));
  clean.forEach((i, n) => {
    try {
      validateListing(i);
    } catch (e) {
      throw new HttpError(400, `Row ${n + 1}: ${(e as Error).message}`);
    }
  });
  const values = [];
  for (const i of clean) {
    values.push({
      sellerId: user.id,
      variantId: await ensureVariant(i.cardId, i.parallelId),
      condition: i.condition as (typeof s.cardCondition.enumValues)[number],
      price: round2(i.price).toFixed(2),
      quantity: i.quantity,
      comment: i.comment?.slice(0, 140) || null,
      photos: [],
    });
  }
  const rows = await db.insert(s.listings).values(values).returning({ id: s.listings.id });
  return rows.map((r) => String(r.id));
}

/**
 * Give the catalog a picture from a seller's listing: the listing's front photo (and back, if
 * there is a second one) becomes the card's image for that version when it has none yet. Sellers
 * grant this through the photo licence in the upload terms on the sell form. listings.photos paths
 * are relative to the public listing-photos bucket, which NEXT_PUBLIC_IMAGE_BASE_URL points at, so
 * they are stored as they are.
 */
export async function onListingPhotosSaved(listingId: number) {
  const [l] = await db
    .select({
      photos: s.listings.photos,
      cardId: s.variants.cardId,
      parallelId: s.variants.parallelId,
      seller: s.users.handle,
      setSlug: s.sets.slug,
      subsetSlug: s.subsets.slug,
    })
    .from(s.listings)
    .innerJoin(s.users, eq(s.users.id, s.listings.sellerId))
    .innerJoin(s.variants, eq(s.variants.id, s.listings.variantId))
    .innerJoin(s.cards, eq(s.cards.id, s.variants.cardId))
    .innerJoin(s.subsets, eq(s.subsets.id, s.cards.subsetId))
    .innerJoin(s.sets, eq(s.sets.id, s.subsets.setId))
    .where(eq(s.listings.id, listingId));
  if (!l?.photos.length) return;

  const sides = (["front", "back"] as const).flatMap((side, i) => (l.photos[i] ? [{ side, url: l.photos[i] }] : []));
  const added = await db
    .insert(s.cardImages)
    .values(
      sides.map(({ side, url }) => ({
        cardId: l.cardId,
        parallelId: l.parallelId,
        side,
        url,
        source: "seller",
        credit: `Photo: ${l.seller}`,
        license: "Uploaded under site terms",
      })),
    )
    .onConflictDoNothing({ target: [s.cardImages.cardId, s.cardImages.parallelId, s.cardImages.side] })
    .returning({ id: s.cardImages.id });
  if (!added.length) return;

  // Catalog pages are prerendered; refresh the ones that show this card.
  const players = await db
    .select({ slug: s.players.slug })
    .from(s.cardPlayers)
    .innerJoin(s.players, eq(s.players.id, s.cardPlayers.playerId))
    .where(eq(s.cardPlayers.cardId, l.cardId));
  revalidatePath(`/cards/${l.cardId}`);
  revalidatePath(`/sets/${l.setSlug}/${l.subsetSlug}`);
  players.forEach((p) => revalidatePath(`/players/${p.slug}`));
}

export async function updateListing(user: AppUser, id: number, patch: { price?: number; quantity?: number; comment?: string | null }) {
  const set: Partial<typeof s.listings.$inferInsert> = { updatedAt: new Date() };
  if (patch.price != null) {
    if (!(patch.price >= 0.02)) throw new HttpError(400, "Price must be at least €0.02");
    set.price = round2(patch.price).toFixed(2);
  }
  if (patch.quantity != null) {
    if (!(Number.isInteger(patch.quantity) && patch.quantity >= 0 && patch.quantity <= 999)) throw new HttpError(400, "Bad quantity");
    set.quantity = patch.quantity;
    set.status = patch.quantity > 0 ? "active" : "sold_out";
  }
  if (patch.comment !== undefined) set.comment = patch.comment?.slice(0, 140) || null;
  const res = await db.update(s.listings).set(set).where(and(eq(s.listings.id, id), eq(s.listings.sellerId, user.id))).returning({ id: s.listings.id });
  if (!res.length) throw new HttpError(404, "Listing not found");
}

export async function removeListing(user: AppUser, id: number) {
  await db.update(s.listings).set({ status: "removed", updatedAt: new Date() }).where(and(eq(s.listings.id, id), eq(s.listings.sellerId, user.id)));
}
