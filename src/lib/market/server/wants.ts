import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { marketCardHref } from "@/lib/market/catalog";
import { round2 } from "@/lib/market/config";
import { CONDITIONS } from "@/lib/market/conditions";
import type { Offer, Want } from "@/lib/market/types";
import { HttpError, type AppUser } from "./auth";
import { ensureVariant, offerQuery, toRow, visible } from "./listings";

async function wantRows(user: AppUser): Promise<(Want & { variantId: number })[]> {
  const rows = await db
    .select({
      variantId: s.wantListItems.variantId,
      maxPrice: s.wantListItems.maxPrice,
      minCondition: s.wantListItems.minCondition,
      createdAt: s.wantListItems.createdAt,
      setSlug: s.sets.slug,
      setName: s.sets.name,
      cardId: s.cards.id,
      cardNumber: s.cards.cardNumber,
      playerLabel: s.cards.playerLabel,
      parallelId: s.variants.parallelId,
      parallelName: s.parallels.name,
    })
    .from(s.wantListItems)
    .innerJoin(s.variants, eq(s.variants.id, s.wantListItems.variantId))
    .innerJoin(s.cards, eq(s.cards.id, s.variants.cardId))
    .innerJoin(s.subsets, eq(s.subsets.id, s.cards.subsetId))
    .innerJoin(s.sets, eq(s.sets.id, s.subsets.setId))
    .leftJoin(s.parallels, eq(s.parallels.id, s.variants.parallelId))
    .where(eq(s.wantListItems.userId, user.id))
    .orderBy(desc(s.wantListItems.createdAt));
  return rows.map((r) => ({
    variantId: r.variantId,
    setSlug: r.setSlug,
    cardId: r.cardId,
    parallelId: r.parallelId,
    title: `${r.playerLabel}${r.cardNumber ? ` #${r.cardNumber}` : ""} · ${r.parallelName ?? "Base"} (${r.setName})`,
    href: marketCardHref(r.setSlug, r.cardId, r.parallelId),
    maxPrice: r.maxPrice == null ? null : Number(r.maxPrice),
    minCondition: r.minCondition,
    addedAt: r.createdAt.toISOString(),
  }));
}

export async function listWants(user: AppUser): Promise<Want[]> {
  return (await wantRows(user)).map(({ variantId, ...w }) => (void variantId, w));
}

/** Visible offers (not the user's own) for every wanted variant, grouped by "cardId:parallelId". */
export async function wantOffers(user: AppUser) {
  const rows0 = await wantRows(user);
  const wants = rows0.map(({ variantId, ...w }) => (void variantId, w));
  const out: Record<string, Offer[]> = {};
  if (!rows0.length) return { wants, offers: out };
  const rows = await offerQuery()
    .where(and(visible, inArray(s.listings.variantId, rows0.map((w) => w.variantId)), sql`${s.listings.sellerId} <> ${user.id}`))
    .orderBy(s.listings.price)
    .limit(2000);
  for (const r of rows.map(toRow)) (out[`${r.offer.cardId}:${r.offer.parallelId ?? 0}`] ??= []).push(r.offer);
  return { wants, offers: out };
}

export async function saveWant(user: AppUser, i: { cardId: number; parallelId: number | null; maxPrice: number | null; minCondition: string | null }) {
  if (!Number.isInteger(i.cardId)) throw new HttpError(400, "Pick a card");
  const max = i.maxPrice == null || (i.maxPrice as unknown) === "" ? null : Number(i.maxPrice);
  if (max != null && !(max > 0 && max <= 1_000_000)) throw new HttpError(400, "Max price must be above €0");
  const cond = i.minCondition || null;
  if (cond && cond !== "graded" && !CONDITIONS.some((c) => c.code === cond)) throw new HttpError(400, "Unknown condition");
  const variantId = await ensureVariant(i.cardId, i.parallelId || null);
  const values = { maxPrice: max == null ? null : round2(max).toFixed(2), minCondition: cond };
  const count = await db.$count(s.wantListItems, eq(s.wantListItems.userId, user.id));
  if (count >= 500) throw new HttpError(400, "Your want list is full (500 cards)");
  await db
    .insert(s.wantListItems)
    .values({ userId: user.id, variantId, ...values })
    .onConflictDoUpdate({ target: [s.wantListItems.userId, s.wantListItems.variantId], set: values });
}

export async function removeWant(user: AppUser, cardId: number, parallelId: number | null) {
  const [v] = await db
    .select({ id: s.variants.id })
    .from(s.variants)
    .where(and(eq(s.variants.cardId, cardId), parallelId ? eq(s.variants.parallelId, parallelId) : isNull(s.variants.parallelId)));
  if (v) await db.delete(s.wantListItems).where(and(eq(s.wantListItems.userId, user.id), eq(s.wantListItems.variantId, v.id)));
}
