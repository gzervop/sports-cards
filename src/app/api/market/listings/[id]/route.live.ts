import { handler, requireUser } from "@/lib/market/server/auth";
import { removeListing, updateListing } from "@/lib/market/server/listings";

export const PATCH = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  await updateListing(user, Number((await ctx.params).id), await req.json());
  return Response.json({ ok: true });
});

export const DELETE = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  await removeListing(user, Number((await ctx.params).id));
  return Response.json({ ok: true });
});
