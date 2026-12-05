import Link from "next/link";
import { notFound } from "next/navigation";
import { ParallelsTable } from "@/components/parallels-table";
import { Badge, Breadcrumbs } from "@/components/ui";
import { IS_STATIC_EXPORT } from "@/lib/env";
import { allCardIds, getCard, printRunLabel, SUBSET_TYPE_LABELS } from "@/lib/catalog";

export async function generateStaticParams() {
  const ids = await allCardIds();
  // The static site skips card pages (see src/lib/env.ts), but `output: "export"` needs at least
  // one generated path per dynamic route, so it gets a single sample page.
  return (IS_STATIC_EXPORT ? ids.slice(0, 1) : ids).map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/cards/[id]">) {
  const card = await getCard(Number((await params).id));
  return { title: card && `${card.cardNumber ? `#${card.cardNumber} ` : ""}${card.playerLabel} · ${card.setName}` };
}

export default async function CardPage({ params }: PageProps<"/cards/[id]">) {
  const { id } = await params;
  const cardId = Number(id);
  if (!Number.isInteger(cardId) || cardId <= 0) notFound();
  const card = await getCard(cardId);
  if (!card) notFound();

  return (
    <>
      <Breadcrumbs
        items={[
          { href: "/", label: "Sets" },
          { href: `/sets/${card.setSlug}`, label: card.setName },
          { href: `/sets/${card.setSlug}/${card.subsetSlug}`, label: card.subsetName },
          { label: card.cardNumber ? `#${card.cardNumber}` : card.playerLabel },
        ]}
      />
      <h1 className="text-2xl font-semibold tracking-tight">
        {card.cardNumber && <span className="font-mono">#{card.cardNumber} </span>}
        {card.players.map((p, i) => (
          <span key={p.slug}>
            {i > 0 && " / "}
            <Link href={`/players/${p.slug}`} className="link">
              {p.name}
            </Link>
          </span>
        ))}{" "}
        {card.rookie && <Badge tone="green">RC</Badge>}
      </h1>
      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
        {card.setName} · {card.subsetName} ({SUBSET_TYPE_LABELS[card.subsetType]})
        {card.teamLabel && ` · ${card.teamLabel}`}
      </p>
      {card.notes && <p className="mt-1 text-sm">{card.notes}</p>}
      <p className="mt-4">
        <Link href={`/market/card?set=${card.setSlug}&id=${card.id}`} className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700">
          See offers
        </Link>
      </p>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-semibold">Variants ({card.parallels.length + 1})</h2>
        <p className="mb-3 text-sm text-black/60 dark:text-white/60">
          Each row is a distinct physical card that can be collected or listed.
        </p>
        <ParallelsTable
          parallels={card.parallels}
          baseLabel={card.numberedTo ? printRunLabel(card.numberedTo) : "Unnumbered"}
        />
      </section>
    </>
  );
}
