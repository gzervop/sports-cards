import { handler, requireUser } from "@/lib/market/server/auth";
import { addToCart, setCartQty } from "@/lib/market/server/cart";

/** Add: { listingId, qty }. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const { listingId, qty } = await req.json();
  await addToCart(user, Number(listingId), Number(qty));
  return Response.json({ ok: true });
});

/** Set quantity (0 removes): { listingId, qty }. */
export const PATCH = handler(async (req: Request) => {
  const user = await requireUser();
  const { listingId, qty } = await req.json();
  await setCartQty(user, Number(listingId), Number(qty));
  return Response.json({ ok: true });
});
