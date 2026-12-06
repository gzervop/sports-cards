import { handler } from "@/lib/market/server/auth";
import { browseLive } from "@/lib/market/server/browse";

export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => Response.json(await browseLive(new URL(req.url).searchParams)));
