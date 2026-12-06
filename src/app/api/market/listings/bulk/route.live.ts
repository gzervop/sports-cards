import { handler, requireUser } from "@/lib/market/server/auth";
import { createListings } from "@/lib/market/server/listings";

/** { items: ListingInput[] }: raw cards from a checklist, up to 200 per request. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const { items } = await req.json();
  const ids = await createListings(user, items);
  return Response.json({ ids });
});
