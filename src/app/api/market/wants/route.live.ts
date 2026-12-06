import { handler, requireUser } from "@/lib/market/server/auth";
import { removeWant, saveWant, wantOffers } from "@/lib/market/server/wants";

export const dynamic = "force-dynamic";

/** Your want list with every visible offer for those cards, grouped by "cardId:parallelId". */
export const GET = handler(async () => {
  const user = await requireUser();
  const { wants, offers } = await wantOffers(user);
  return Response.json({ wants, offers });
});

/** Add or update: { cardId, parallelId, maxPrice, minCondition }. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const b = await req.json();
  await saveWant(user, { cardId: Number(b.cardId), parallelId: b.parallelId ? Number(b.parallelId) : null, maxPrice: b.maxPrice ?? null, minCondition: b.minCondition ?? null });
  return Response.json({ ok: true });
});

/** Remove: ?card=&v= */
export const DELETE = handler(async (req: Request) => {
  const user = await requireUser();
  const p = new URL(req.url).searchParams;
  await removeWant(user, Number(p.get("card")), Number(p.get("v")) || null);
  return Response.json({ ok: true });
});
