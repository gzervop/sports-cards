import { handler } from "@/lib/market/server/auth";
import { offersForVariant, variantSummary } from "@/lib/market/server/listings";
import { priceHistory } from "@/lib/market/server/prices";

export const dynamic = "force-dynamic";

/** ?card=ID&v=PARALLEL -> offers + price history; add &summary=1 for per-version counts. */
export const GET = handler(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const card = Number(q.get("card"));
  if (!Number.isInteger(card)) return Response.json({ error: "card is required" }, { status: 400 });
  if (q.get("summary")) return Response.json(await variantSummary(card));
  const parallel = Number(q.get("v")) || null;
  const [offers, history] = await Promise.all([offersForVariant(card, parallel), priceHistory(card, parallel)]);
  return Response.json({ offers: offers.map((o) => o.offer), history });
});
