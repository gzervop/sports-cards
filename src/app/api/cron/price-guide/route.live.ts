import { rollUpDay } from "@/lib/market/server/prices";

/** Daily (vercel.json cron): roll yesterday's and today's sales into the price guide. */
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("Unauthorized", { status: 401 });
  const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);
  await rollUpDay(day(1));
  await rollUpDay(day(0));
  return Response.json({ ok: true });
}
