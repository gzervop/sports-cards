import { handler, HttpError, requireUser } from "@/lib/market/server/auth";
import { cancelPaidOrder, confirmDelivery, rateOrder, shipOrder } from "@/lib/market/server/orders";

/** Body: { action: "ship" | "deliver" | "cancel" | "rate", tracking?, rating? }. */
export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const id = Number((await ctx.params).id.replace(/^o-/, ""));
  const body = await req.json();
  if (body.action === "ship") await shipOrder(user, id, body.tracking ?? null);
  else if (body.action === "deliver") await confirmDelivery(user, id);
  else if (body.action === "cancel") await cancelPaidOrder(user, id);
  else if (body.action === "rate") await rateOrder(user, id, body.rating);
  else throw new HttpError(400, "Unknown action");
  return Response.json({ ok: true });
});
