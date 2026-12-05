import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ParallelsTable } from "@/components/parallels-table";
import { Badge, Breadcrumbs, Loading } from "@/components/ui";
import { getCard, printRunLabel, SUBSET_TYPE_LABELS } from "@/lib/catalog";

export default function CardPage({ params }: PageProps<"/cards/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <CardView params={params} />
    </Suspense>
  );
}

async function CardView({ params }: { params: PageProps<"/cards/[id]">["params"] }) {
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
