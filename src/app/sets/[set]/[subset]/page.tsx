import Link from "next/link";
import { notFound } from "next/navigation";
import { CardImage } from "@/components/card-image";
import { ParallelsTable } from "@/components/parallels-table";
import { Badge, Breadcrumbs, Table, Td } from "@/components/ui";
import { cardHref } from "@/lib/env";
import { imageSrc } from "@/lib/images";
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

  return (
    <>
      <Breadcrumbs
        items={[{ href: "/", label: "Sets" }, { href: `/sets/${sub.setSlug}`, label: sub.setName }, { label: sub.name }]}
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
          />
        ) : (
          <p className="text-sm text-black/60 dark:text-white/60">
            No parallels recorded yet. Official checklists don&apos;t list them.
          </p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-semibold">Checklist</h2>
        <Table head={["", "#", "Player", "Team", ""]}>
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
            </tr>
          ))}
        </Table>
      </section>
    </>
  );
}
