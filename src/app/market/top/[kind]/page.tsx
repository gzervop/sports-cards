import { notFound } from "next/navigation";
import { DemoNote } from "@/components/market/bits";
import { CardTileView } from "@/components/market/tiles";
import { Breadcrumbs } from "@/components/ui";
import { marketScan, withImages } from "@/lib/market-highlights";

const LISTS = {
  "best-sellers": { title: "Best Sellers", note: "Most copies sold in the last 30 days.", key: "bestSellers" },
  featured: { title: "Featured", note: "Rookie autographs and low-numbered rookie parallels, one per player.", key: "featured" },
  rising: { title: "Rising this month", note: "Biggest 30-day gains in average sale price.", key: "rising" },
} as const;
type Kind = keyof typeof LISTS;

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(LISTS).map((kind) => ({ kind }));
}

export async function generateMetadata({ params }: PageProps<"/market/top/[kind]">) {
  return { title: LISTS[(await params).kind as Kind]?.title };
}

/** "view all" for a home page carousel. */
export default async function TopList({ params }: PageProps<"/market/top/[kind]">) {
  const list = LISTS[(await params).kind as Kind];
  if (!list) notFound();
  const tiles = await withImages((await marketScan())[list.key]);
  return (
    <>
      <Breadcrumbs items={[{ href: "/", label: "Marketplace" }, { label: list.title }]} />
      <h1 className="text-2xl font-bold tracking-tight">{list.title}</h1>
      <p className="mt-1 mb-4 text-sm text-black/60 dark:text-white/60">{list.note}</p>
      <DemoNote className="mb-6" />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.key}>
            <CardTileView t={t} />
          </li>
        ))}
      </ul>
    </>
  );
}
