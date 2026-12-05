import Link from "next/link";
import { notFound } from "next/navigation";
import { CardImage } from "@/components/card-image";
import { ParallelsTable } from "@/components/parallels-table";
import { Badge, Breadcrumbs, Table, Td } from "@/components/ui";
import { cardHref } from "@/lib/env";
import { imageSrc } from "@/lib/images";
import { formatPrice } from "@/lib/market/config";
import { demoOffers } from "@/lib/market/demo";
import { LIVE } from "@/lib/market/mode";
import type { Variant } from "@/lib/market/types";
import { allSubsetParams, getSubset, printRunLabel, SUBSET_TYPE_LABELS } from "@/lib/catalog";

export async function generateStaticParams() {
  return allSubsetParams();
}

export async function generateMetadata({ params }: PageProps<"/sets/[set]/[subset]">) {
  const { set, subset } = await params;
  const sub = await getSubset(set, subset);
  return { title: sub && `${sub.name} · ${sub.setName}` };
}

export default async function SubsetPage({ params }: PageProps<"/sets/[set]/[subset]">) {
  const { set, subset: slug } = await params;
  const sub = await getSubset(set, slug);
  if (!sub) notFound();
  const marketSubset = {
    id: sub.id,
    slug: sub.slug,
    name: sub.name,
    type: sub.type,
    numberedTo: sub.numberedTo,
    parallels: sub.parallels.map((p) => ({ id: p.id, name: p.name, printRun: p.printRun })),
  };
  // Cheapest demo offer for the base version, like a price column in a shop's checklist.
  const fromPrice = (c: (typeof sub.cards)[number]) => {
    const v: Variant = {
      set: { slug: sub.setSlug, name: sub.setName, sport: "" },
      subset: marketSubset,
      card: { id: c.id, n: c.cardNumber, p: c.playerLabel, t: c.teamLabel, rc: c.rookie, s: sub.id },
      parallel: null,
    };
    if (LIVE) return null;
    const offers = demoOffers(v);
    return offers.length ? { n: offers.length, from: Math.min(...offers.map((o) => o.price)) } : null;
  };

  return (
    <>
      <Breadcrumbs
        items={[{ href: "/sets", label: "Sets" }, { href: `/sets/${sub.setSlug}`, label: sub.setName }, { label: sub.name }]}
      />
      <h1 className="text-2xl font-semibold tracking-tight">{sub.name}</h1>
      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
        {SUBSET_TYPE_LABELS[sub.type]} · {sub.cards.length} cards
        {sub.numberedTo && ` · numbered ${printRunLabel(sub.numberedTo)}`}
        {sub.hobbyOdds && ` · hobby odds ${sub.hobbyOdds}`}
        {sub.exclusiveTo.length > 0 && ` · ${sub.exclusiveTo.join(", ")} only`}
      </p>
      {sub.notes && <p className="mt-1 text-sm">{sub.notes}</p>}

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-semibold">Parallels</h2>
        {sub.parallels.length ? (
          <ParallelsTable
            parallels={sub.parallels}
            baseLabel={sub.numberedTo ? printRunLabel(sub.numberedTo) : "Unnumbered"}
            setName={sub.setName}
          />
        ) : (
          <p className="text-sm text-black/60 dark:text-white/60">
            No parallels recorded yet. Official checklists don&apos;t list them.
          </p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-semibold">Checklist</h2>
        <Table head={["", "#", "Player", "Team", "", "Offers"]}>
          {sub.cards.map((c) => (
            <tr key={c.id} id={`card-${c.id}`} className="target:bg-amber-100 dark:target:bg-amber-900/40">
              <Td className="w-12">
                {c.image ? (
                  <a href={imageSrc(c.image.url)} target="_blank" rel="noopener" title="Open full image">
                    <CardImage src={c.image.thumbUrl ?? c.image.url} alt={`${c.playerLabel} #${c.cardNumber}`} />
                  </a>
                ) : (
                  <CardImage alt="" />
                )}
              </Td>
              <Td className="font-mono text-xs whitespace-nowrap">
                <Link href={cardHref({ id: c.id, setSlug: sub.setSlug, subsetSlug: sub.slug })} className="link">
                  {c.cardNumber || "—"}
                </Link>
              </Td>
              <Td>
                {c.players.map((p, i) => (
                  <span key={p.slug}>
                    {i > 0 && " / "}
                    <Link href={`/players/${p.slug}`} className="link">
                      {p.name}
                    </Link>
                  </span>
                ))}
              </Td>
              <Td className="text-black/70 dark:text-white/70">{c.teamLabel}</Td>
              <Td>
                {c.rookie && <Badge tone="green">RC</Badge>}{" "}
                {c.notes && <span className="text-xs text-black/60 dark:text-white/60">{c.notes}</span>}
              </Td>
              <Td className="text-right whitespace-nowrap">
                <MarketCell href={cardHref({ id: c.id, setSlug: sub.setSlug, subsetSlug: sub.slug })} offer={fromPrice(c)} />
              </Td>
            </tr>
          ))}
        </Table>
      </section>
    </>
  );
}

function MarketCell({ href, offer }: { href: string; offer: { n: number; from: number } | null }) {
  return (
    <Link href={href} className="text-xs hover:underline">
      {offer ? (
        <>
          <span className="text-black/50 dark:text-white/50">{offer.n} from </span>
          <span className="font-medium tabular-nums">{formatPrice(offer.from)}</span>
        </>
      ) : (
        <span className="text-black/40 dark:text-white/40">{LIVE ? "offers" : "no offers"}</span>
      )}
    </Link>
  );
}
