import { searchIndex } from "@/lib/catalog";

// Generated once at build time; the search page filters it in the browser.
export const dynamic = "force-static";

export async function GET() {
  return Response.json(await searchIndex());
}
