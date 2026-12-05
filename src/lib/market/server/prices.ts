import "server-only";
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { PricePoint } from "@/lib/market/types";

/** Daily raw Near Mint/Mint sale averages for the last `days` days, oldest first. */
export async function priceHistory(cardId: number, parallelId: number | null, days = 90): Promise<PricePoint[]> {
  const rows = await db
    .select({ day: s.pricePoints.day, avg: s.pricePoints.avgPrice, sales: s.pricePoints.sales })
    .from(s.pricePoints)
    .innerJoin(s.variants, eq(s.variants.id, s.pricePoints.variantId))
    .where(
      and(
        eq(s.variants.cardId, cardId),
        parallelId ? eq(s.variants.parallelId, parallelId) : isNull(s.variants.parallelId),
        eq(s.pricePoints.bucket, "raw"),
        gte(s.pricePoints.day, sql`current_date - ${days}::int`),
      ),
    )
    .orderBy(s.pricePoints.day);
  const today = Date.now();
  return rows.map((r) => ({ daysAgo: Math.floor((today - Date.parse(r.day)) / 86_400_000), avg: Number(r.avg), sales: r.sales }));
}

/**
 * Roll up a day's paid sales into price_points (raw NM/MT copies in "raw", graded ones per
 * grader + grade). Run daily from the cron route; re-running a day replaces it.
 */
export async function rollUpDay(day: string) {
  await db.execute(sql`
    insert into price_points (variant_id, bucket, day, sales, avg_price, low_price, from_price)
    select oi.variant_id,
           case when oi.snapshot->>'grader' is not null then (oi.snapshot->>'grader') || ' ' || (oi.snapshot->>'grade') else 'raw' end,
           ${day}::date,
           sum(oi.quantity)::int,
           round(sum(oi.unit_price * oi.quantity) / sum(oi.quantity), 2),
           min(oi.unit_price),
           (select min(l.price) from listings l where l.variant_id = oi.variant_id and l.status = 'active' and l.quantity > 0)
    from order_items oi
    join orders o on o.id = oi.order_id
    where o.paid_at >= ${day}::date and o.paid_at < ${day}::date + 1
      and o.status in ('paid', 'shipped', 'delivered')
      and (oi.snapshot->>'grader' is not null or oi.snapshot->>'condition' in ('MT', 'NM'))
    group by 1, 2
    on conflict (variant_id, bucket, day) do update
      set sales = excluded.sales, avg_price = excluded.avg_price, low_price = excluded.low_price, from_price = excluded.from_price
  `);
}
