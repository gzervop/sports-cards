import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Loading } from "@/components/ui";
import { listSets } from "@/lib/catalog";

export default function Home() {
  return (
    <>
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Sets</h1>
      <p className="mb-8 text-sm text-black/60 dark:text-white/60">
        Every subset, insert, autograph and parallel, with print runs where known.
      </p>
      <Suspense fallback={<Loading />}>
        <SetList />
      </Suspense>
    </>
  );
}

async function SetList() {
  await connection(); // read the DB at request time, not at build time
  const sets = await listSets();
  if (!sets.length) return <p>No sets yet. Run <code>npm run db:seed</code>.</p>;
  const bySport = Map.groupBy(sets, (s) => s.sport);
  return [...bySport].map(([sport, rows]) => (
    <section key={sport} className="mb-10">
      <h2 className="mb-3 text-lg font-semibold capitalize">{sport}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((s) => (
          <li key={s.slug}>
            <Link
              href={`/sets/${s.slug}`}
              className="block rounded-lg border border-black/10 p-4 hover:border-black/30 dark:border-white/15 dark:hover:border-white/40"
            >
              <div className="font-medium">{s.name}</div>
              <div className="mt-1 text-sm text-black/60 dark:text-white/60">
                {s.league} · {s.season}
                {s.releaseDate && ` · released ${s.releaseDate}`}
              </div>
              <div className="mt-2 text-sm">
                {s.cardCount.toLocaleString()} cards · {s.subsetCount} subsets
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ));
}
