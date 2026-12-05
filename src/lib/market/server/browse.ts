import "server-only";
import { and, asc, eq, gt, gte, ilike, isNotNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { SUBSET_TYPES, type BrowseIndex, type BrowseRow } from "@/lib/market/browse";

/** Live browse: card versions with visible offers, filtered in SQL. Same shape as the demo index. */
export async function browseLive(p: URLSearchParams): Promise<BrowseIndex> {
  const sets = await db.select({ id: s.sets.id, slug: s.sets.slug, name: s.sets.name, sport: s.sets.sport }).from(s.sets).orderBy(asc(s.sets.sport), asc(s.sets.name));
  const where: SQL[] = [eq(s.listings.status, "active"), gt(s.listings.quantity, 0), eq(s.users.payoutsEnabled, true), eq(s.users.onVacation, false)];
  const q = p.get("q")?.trim();
  if (q) for (const t of q.split(/\s+/).slice(0, 5)) where.push(or(ilike(s.cards.playerLabel, `%${t}%`), ilike(s.cards.cardNumber, `%${t}%`), ilike(s.parallels.name, `%${t}%`))!);
  if (p.get("sport")) where.push(eq(s.sets.sport, p.get("sport")!));
  if (p.get("set")) where.push(eq(s.sets.slug, p.get("set")!));
  const type = p.get("type");
  if (type && (SUBSET_TYPES as readonly string[]).includes(type)) where.push(eq(s.subsets.type, type as (typeof SUBSET_TYPES)[number]));
  if (p.get("rookie") === "1") where.push(eq(s.cards.rookie, true));
  if (p.get("numbered") === "1") where.push(or(isNotNull(s.parallels.printRun), and(sql`${s.variants.parallelId} is null`, isNotNull(s.subsets.numberedTo)))!);
  const min = Number(p.get("min"));
  const max = Number(p.get("max"));
  if (min > 0) where.push(gte(s.listings.price, min.toFixed(2)));
  if (max > 0) where.push(lte(s.listings.price, max.toFixed(2)));

  const rows = await db
    .select({
      setId: s.sets.id,
      cardId: s.cards.id,
      parallelId: s.variants.parallelId,
      player: s.cards.playerLabel,
      number: s.cards.cardNumber,
      version: sql<string>`coalesce(${s.parallels.name}, 'Base')`,
      printRun: sql<number | null>`coalesce(${s.parallels.printRun}, case when ${s.variants.parallelId} is null then ${s.subsets.numberedTo} end)`,
      rookie: s.cards.rookie,
      type: s.subsets.type,
      from: sql<string>`min(${s.listings.price})`,
      offers: sql<number>`count(*)::int`,
      graded: sql<boolean>`bool_or(${s.listings.grader} is not null)`,
    })
    .from(s.listings)
    .innerJoin(s.users, eq(s.users.id, s.listings.sellerId))
    .innerJoin(s.variants, eq(s.variants.id, s.listings.variantId))
    .innerJoin(s.cards, eq(s.cards.id, s.variants.cardId))
    .innerJoin(s.subsets, eq(s.subsets.id, s.cards.subsetId))
    .innerJoin(s.sets, eq(s.sets.id, s.subsets.setId))
    .leftJoin(s.parallels, eq(s.parallels.id, s.variants.parallelId))
    .where(and(...where))
    .groupBy(s.sets.id, s.cards.id, s.variants.parallelId, s.parallels.name, s.parallels.printRun, s.subsets.numberedTo, s.subsets.type)
    .orderBy(sql`count(*) desc`)
    .limit(2000);

  const setIndex = new Map(sets.map((x, i) => [x.id, i]));
  return {
    sets: sets.map(({ slug, name, sport }) => ({ slug, name, sport })),
    rows: rows.map(
      (r): BrowseRow => [
        setIndex.get(r.setId)!,
        r.cardId,
        r.parallelId ?? 0,
        r.player,
        r.number,
        r.version,
        r.printRun,
        r.rookie ? 1 : 0,
        SUBSET_TYPES.indexOf(r.type),
        Number(r.from),
        r.offers,
        r.graded ? 1 : 0,
      ],
    ),
  };
}
