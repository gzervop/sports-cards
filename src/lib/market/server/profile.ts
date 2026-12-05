import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { COUNTRIES } from "@/lib/market/countries";
import type { Seller } from "@/lib/market/types";
import { HttpError, type AppUser } from "./auth";
import { sellerOffers } from "./listings";

export async function sellerStats(userId: number) {
  const [r] = await db
    .select({
      rating: sql<number | null>`avg(${s.ratings.overall})::float`,
      ratings: sql<number>`count(${s.ratings.orderId})::int`,
      sales: sql<number>`(select count(*)::int from orders o where o.seller_id = ${userId} and o.status in ('shipped','delivered'))`,
    })
    .from(s.ratings)
    .where(eq(s.ratings.sellerId, userId));
  return r;
}

export function toSeller(u: AppUser, stats: Awaited<ReturnType<typeof sellerStats>>): Seller {
  return {
    handle: u.handle,
    name: u.displayName || u.handle,
    country: u.country ?? "",
    type: u.accountType,
    rating: stats.rating ?? 0,
    ratings: stats.ratings,
    sales: stats.sales,
    since: u.createdAt.toISOString().slice(0, 7),
    shipsIn: 2,
    bio: u.bio ?? "",
    demo: false,
  };
}

export async function sellerPage(handle: string, brief = false) {
  const [u] = await db.select().from(s.users).where(eq(s.users.handle, handle));
  if (!u) throw new HttpError(404, "Seller not found");
  if (brief) return { seller: toSeller(u, await sellerStats(u.id)) };
  const [stats, offers, reviews] = await Promise.all([
    sellerStats(u.id),
    sellerOffers(u.id),
    db
      .select({
        buyer: sql<string>`(select handle from users b where b.id = ${s.ratings.raterId})`,
        overall: s.ratings.overall,
        comment: s.ratings.comment,
        date: sql<string>`to_char(${s.ratings.createdAt}, 'YYYY-MM-DD')`,
      })
      .from(s.ratings)
      .where(eq(s.ratings.sellerId, u.id))
      .orderBy(desc(s.ratings.createdAt))
      .limit(20),
  ]);
  return { seller: toSeller(u, stats), offers, reviews: reviews.map((r) => ({ ...r, comment: r.comment ?? "" })) };
}

const HANDLE = /^[a-z0-9][a-z0-9_-]{2,23}$/;
export async function updateProfile(user: AppUser, p: { handle?: string; name?: string; country?: string; bio?: string; accountType?: string; onVacation?: boolean }) {
  const set: Partial<typeof s.users.$inferInsert> = {};
  if (p.handle != null && p.handle !== user.handle) {
    const h = p.handle.toLowerCase();
    if (!HANDLE.test(h)) throw new HttpError(400, "Handles are 3–24 letters, numbers, - or _");
    const [taken] = await db.select({ id: s.users.id }).from(s.users).where(and(eq(s.users.handle, h)));
    if (taken) throw new HttpError(409, "That handle is taken");
    set.handle = h;
  }
  if (p.name != null) set.displayName = p.name.trim().slice(0, 40) || null;
  if (p.bio != null) set.bio = p.bio.slice(0, 500);
  if (p.country != null) {
    if (!COUNTRIES.some((c) => c[0] === p.country)) throw new HttpError(400, "Unsupported country");
    // The payout account is tied to a country; changing it later needs a new account.
    if (user.payoutAccountId && p.country !== user.country) throw new HttpError(409, "Your payout account is set up for another country");
    set.country = p.country;
  }
  if (p.accountType === "private" || p.accountType === "professional") set.accountType = p.accountType;
  if (typeof p.onVacation === "boolean") set.onVacation = p.onVacation;
  if (Object.keys(set).length) await db.update(s.users).set(set).where(eq(s.users.id, user.id));
}
