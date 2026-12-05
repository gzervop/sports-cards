import Link from "next/link";
import { notFound } from "next/navigation";
import { CardImage } from "@/components/card-image";
import { Badge, Breadcrumbs, Table, Td } from "@/components/ui";
import { cardHref } from "@/lib/env";
import { allPlayerSlugs, getPlayer, printRunLabel, SUBSET_TYPE_LABELS } from "@/lib/catalog";

export async function generateStaticParams() {
  return (await allPlayerSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/players/[slug]">) {
  const player = await getPlayer((await params).slug);
  return { title: player?.name };
}

export default async function PlayerPage({ params }: PageProps<"/players/[slug]">) {
  const { slug } = await params;
  const player = await getPlayer(slug);
  if (!player) notFound();
  const bySet = Map.groupBy(player.cards, (c) => c.setSlug);

  return (
    <>
      <Breadcrumbs items={[{ href: "/sets", label: "Sets" }, { label: player.name }]} />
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
          <Table head={["", "Subset", "#", "Card", "Numbered", "Parallels"]}>
            {cards.map((c) => (
              <tr key={c.id}>
                <Td className="w-12">
                  <CardImage
                    src={c.image && (c.image.thumbUrl ?? c.image.url)}
                    alt={`${c.playerLabel} #${c.cardNumber}`}
                  />
                </Td>
                <Td>
                  <Link href={`/sets/${setSlug}/${c.subsetSlug}`} className="link">
                    {c.subsetName}
                  </Link>{" "}
                  <span className="text-xs text-black/50 dark:text-white/50">{SUBSET_TYPE_LABELS[c.subsetType]}</span>
                </Td>
                <Td className="font-mono text-xs whitespace-nowrap">
                  <Link href={cardHref({ id: c.id, setSlug, subsetSlug: c.subsetSlug })} className="link">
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
