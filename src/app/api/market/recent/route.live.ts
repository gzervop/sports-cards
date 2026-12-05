import { handler } from "@/lib/market/server/auth";
import { recentOffers } from "@/lib/market/server/listings";

export const dynamic = "force-dynamic";

export const GET = handler(async () => Response.json(await recentOffers(16)));
