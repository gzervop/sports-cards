import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { search } from "@/lib/catalog";

export const metadata = { title: "Search" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <Suspense fallback={<Loading />}>
      <Results searchParams={searchParams} />
    </Suspense>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
  if (q.length < 2) return <p>Type at least two characters to search.</p>;
  const { players, sets } = await search(q);

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Results for “{q}”</h1>
      {sets.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-2 text-lg font-semibold">Sets</h2>
          <ul className="space-y-1">
            {sets.map((s) => (
              <li key={s.slug}>
                <Link href={`/sets/${s.slug}`} className="link">
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-2 text-lg font-semibold">Players</h2>
        {players.length ? (
          <ul className="space-y-1">
            {players.map((p) => (
              <li key={p.slug}>
                <Link href={`/players/${p.slug}`} className="link">
                  {p.name}
                </Link>{" "}
                <span className="text-sm text-black/50 dark:text-white/50">{p.cardCount} cards</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">No players found.</p>
        )}
      </section>
    </>
  );
}
