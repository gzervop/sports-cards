import { handler } from "@/lib/market/server/auth";
import { sellerPage } from "@/lib/market/server/profile";

export const dynamic = "force-dynamic";

/** ?brief=1 returns only the profile (for seller tags in offer lists). */
export const GET = handler(async (req: Request, ctx: { params: Promise<{ handle: string }> }) => {
  const brief = new URL(req.url).searchParams.has("brief");
  return Response.json(await sellerPage((await ctx.params).handle, brief));
});
