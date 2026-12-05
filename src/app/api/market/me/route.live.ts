import { handler, requireUser, currentUser } from "@/lib/market/server/auth";
import { cartLines } from "@/lib/market/server/cart";
import { myListings } from "@/lib/market/server/listings";
import { listOrders } from "@/lib/market/server/orders";
import { refreshPayoutStatus } from "@/lib/market/server/payouts";
import { updateProfile } from "@/lib/market/server/profile";
import { listWants } from "@/lib/market/server/wants";

export const dynamic = "force-dynamic";

/** Everything the browser keeps in its market state: profile, stock, cart, orders. */
export const GET = handler(async (req: Request) => {
  let user = await currentUser();
  if (!user) return Response.json({ signedIn: false });
  if (user.payoutAccountId && !user.payoutsEnabled && new URL(req.url).searchParams.has("payouts")) {
    await refreshPayoutStatus(user).catch((e) => console.error("payout status", e));
    user = (await currentUser())!;
  }
  const [listings, cart, orders, wants] = await Promise.all([myListings(user), cartLines(user), listOrders(user), listWants(user)]);
  return Response.json({
    signedIn: true,
    payouts: user.payoutsEnabled ? "active" : user.payoutAccountId ? "pending" : "none",
    profile: {
      handle: user.handle,
      name: user.displayName ?? user.handle,
      country: user.country ?? "",
      bio: user.bio ?? "",
      address: null,
    },
    listings: listings.map((l) => l.offer),
    listingTitles: Object.fromEntries(listings.map((l) => [l.offer.id, { title: l.title, setName: l.setName }])),
    cart,
    orders,
    wants,
  });
});

export const PATCH = handler(async (req: Request) => {
  const user = await requireUser();
  await updateProfile(user, await req.json());
  return Response.json({ ok: true });
});
