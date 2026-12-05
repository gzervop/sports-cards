import { handler, requireUser } from "@/lib/market/server/auth";
import { startCheckout } from "@/lib/market/server/orders";
import { supabaseServer } from "@/lib/supabase/server";

/** Body: { address, methods: { [sellerHandle]: methodCode } }. Returns the Stripe Checkout URL. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const { address, methods } = await req.json();
  const { data } = await (await supabaseServer()).auth.getClaims();
  const email = typeof data?.claims.email === "string" ? data.claims.email : null;
  return Response.json({ url: await startCheckout(user, email, address, methods ?? {}) });
});
