import { marketSet, marketSetSlugs } from "@/lib/market-data";
import { marketScan } from "@/lib/market-highlights";
import { DEMO_SELLERS } from "@/lib/market/demo";

// One JSON file per set (plus sets.json and one per demo seller), written at build time for the marketplace pages.
export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  const sets = await marketSetSlugs();
  return [
    { file: "sets.json" },
    { file: "browse.json" },
    ...sets.map((x) => ({ file: `${x.slug}.json` })),
    ...DEMO_SELLERS.map((x) => ({ file: `seller-${x.handle}.json` })),
  ];
}

export async function GET(_req: Request, { params }: RouteContext<"/market-data/[file]">) {
  const { file } = await params;
  if (file === "sets.json") return Response.json(await marketSetSlugs());
  if (file === "browse.json") return Response.json((await marketScan()).browse);
  if (file.startsWith("seller-")) {
    const stock = (await marketScan()).bySeller.get(file.slice(7).replace(/\.json$/, ""));
    if (!stock) return new Response("Not found", { status: 404 });
    return Response.json(stock);
  }
  const set = await marketSet(file.replace(/\.json$/, ""));
  if (!set) return new Response("Not found", { status: 404 });
  return Response.json(set);
}
