import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge, Breadcrumbs, Loading, Table, Td } from "@/components/ui";
import { getPlayer, printRunLabel, SUBSET_TYPE_LABELS } from "@/lib/catalog";

export default function PlayerPage({ params }: PageProps<"/players/[slug]">) {
  return (
    <Suspense fallback={<Loading />}>
      <PlayerView params={params} />
    </Suspense>
  );
}

async function PlayerView({ params }: { params: PageProps<"/players/[slug]">["params"] }) {
  const { slug } = await params;
  const player = await getPlayer(slug);
  if (!player) notFound();
  const bySet = Map.groupBy(player.cards, (c) => c.setSlug);

  return (
    <>
      <Breadcrumbs items={[{ href: "/", label: "Sets" }, { label: player.name }]} />
      <h1 className="text-2xl font-semibold tracking-tight">{player.name}</h1>
      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
        {player.cards.length} cards in {bySet.size} sets
      </p>
      {[...bySet].map(([setSlug, cards]) => (
        <section key={setSlug} className="mt-8">
          <h2 className="mb-2 text-lg font-semibold">
            <Link href={`/sets/${setSlug}`} className="link">
              {cards[0].setName}
            </Link>
          </h2>
          <Table head={["Subset", "#", "Card", "Numbered", "Parallels"]}>
            {cards.map((c) => (
              <tr key={c.id}>
                <Td>
                  <Link href={`/sets/${setSlug}/${c.subsetSlug}`} className="link">
                    {c.subsetName}
                  </Link>{" "}
                  <span className="text-xs text-black/50 dark:text-white/50">{SUBSET_TYPE_LABELS[c.subsetType]}</span>
                </Td>
                <Td className="font-mono text-xs whitespace-nowrap">
                  <Link href={`/cards/${c.id}`} className="link">
                    {c.cardNumber || "—"}
                  </Link>
                </Td>
                <Td>
                  {c.playerLabel !== player.name && <span>{c.playerLabel} </span>}
                  <span className="text-black/60 dark:text-white/60">{c.teamLabel}</span>{" "}
                  {c.rookie && <Badge tone="green">RC</Badge>}
                </Td>
                <Td>{c.numberedTo ? printRunLabel(c.numberedTo) : "–"}</Td>
                <Td>{c.parallelCount || "–"}</Td>
              </tr>
            ))}
          </Table>
        </section>
      ))}
    </>
  );
}
