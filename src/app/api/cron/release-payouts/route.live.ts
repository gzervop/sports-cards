import { autoReleaseShipped } from "@/lib/market/server/orders";

/** Daily (vercel.json cron): pay sellers for shipped orders the buyer never confirmed. */
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("Unauthorized", { status: 401 });
  const result = await autoReleaseShipped();
  if (result.failed.length) console.error("auto release failed", result.failed);
  return Response.json(result);
}
