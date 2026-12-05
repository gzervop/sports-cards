import { handler, requireUser } from "@/lib/market/server/auth";
import { createListing } from "@/lib/market/server/listings";

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const id = await createListing(user, await req.json());
  return Response.json({ id: String(id) });
});
