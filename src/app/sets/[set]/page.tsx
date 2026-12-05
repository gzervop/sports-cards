import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Breadcrumbs, Table, Td } from "@/components/ui";
import { getSet, listSets, printRunLabel, SUBSET_TYPE_LABELS, SUBSET_TYPE_ORDER } from "@/lib/catalog";

export async function generateStaticParams() {
  return (await listSets()).map((s) => ({ set: s.slug }));
}

export async function generateMetadata({ params }: PageProps<"/sets/[set]">) {
  const set = await getSet((await params).set);
  return { title: set?.name };
}

export default async function SetPage({ params }: PageProps<"/sets/[set]">) {
  const { set: slug } = await params;
  const set = await getSet(slug);
  if (!set) notFound();
  const byType = Map.groupBy(set.subsets, (s) => s.type);
  const cardTotal = set.subsets.reduce((n, s) => n + (s.cardCount ?? 0), 0);

  return (
    <>
      <Breadcrumbs items={[{ href: "/sets", label: "Sets" }, { label: set.name }]} />
      <h1 className="text-2xl font-semibold tracking-tight">{set.name}</h1>
      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
        {set.manufacturer} · {set.brand} · {set.league} {set.season}
        {set.releaseDate && ` · released ${set.releaseDate}`}
      </p>
      {set.releaseNotes && <p className="mt-1 text-sm text-black/60 dark:text-white/60">{set.releaseNotes}</p>}
      <p className="mt-3 text-sm">
        {cardTotal.toLocaleString()} cards in {set.subsets.length} subsets
      </p>

      {set.importWarnings.length > 0 && (
        <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-700 dark:bg-amber-950/40">
          <strong>Checklist warnings:</strong>
          <ul className="ml-5 list-disc">
            {set.importWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {set.formats.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-lg font-semibold">Box formats</h2>
          <Table head={["Format", "Packs/box", "Cards/pack", "Boxes/case", "Guaranteed", "MSRP"]}>
            {set.formats.map((f) => (
              <tr key={f.code}>
                <Td>{f.name}</Td>
                <Td>{f.packsPerBox ?? "–"}</Td>
                <Td>{f.cardsPerPack ?? "–"}</Td>
                <Td>{f.boxesPerCase ?? "–"}</Td>
                <Td>{f.guaranteed ?? "–"}</Td>
                <Td>{f.msrpUsd ? `$${f.msrpUsd}` : "–"}</Td>
              </tr>
            ))}
          </Table>
        </section>
      )}

      {SUBSET_TYPE_ORDER.filter((t) => byType.has(t as never)).map((type) => (
        <section key={type} className="mt-8">
          <h2 className="mb-2 text-lg font-semibold">{SUBSET_TYPE_LABELS[type]}</h2>
          <Table head={["Subset", "Cards", "Numbering", "Numbered to", "Parallels", "Odds (hobby)"]}>
            {byType.get(type as never)!.map((s) => (
              <tr key={s.slug}>
                <Td>
                  <Link href={`/sets/${set.slug}/${s.slug}`} className="link">
                    {s.name}
                  </Link>
                </Td>
                <Td>{s.cardCount ?? "?"}</Td>
                <Td className="font-mono text-xs">{s.firstNumber || "–"}</Td>
                <Td>{s.numberedTo ? printRunLabel(s.numberedTo) : "–"}</Td>
                <Td>{s.parallelCount || "–"}</Td>
                <Td>{s.hobbyOdds ?? "–"}</Td>
              </tr>
            ))}
          </Table>
        </section>
      ))}

      <section className="mt-10 text-xs text-black/50 dark:text-white/50">
        {set.dataStatus && <p>{set.dataStatus}</p>}
        {set.sources.length > 0 && <p>Sources: {set.sources.join("; ")}</p>}
        {set.subsets.some((s) => s.parallelCount > 0) && (
          <p className="mt-1">
            <Badge tone="amber">research</Badge> parallels come from secondary sources, not the official checklist.
          </p>
        )}
      </section>
    </>
  );
}
