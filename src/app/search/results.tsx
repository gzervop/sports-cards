"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Loading } from "@/components/ui";
import { BASE_PATH } from "@/lib/base-path";
import type { SearchIndex } from "@/lib/catalog";

let indexPromise: Promise<SearchIndex> | null = null;
function loadIndex() {
  indexPromise ??= fetch(`${BASE_PATH}/search-index.json`).then((r) => {
    if (!r.ok) throw new Error(`search index: HTTP ${r.status}`);
    return r.json();
  });
  return indexPromise;
}

const fold = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function SearchResults() {
  const q = (useSearchParams().get("q") ?? "").trim();
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadIndex().then(setIndex, (e: Error) => setError(e.message));
  }, []);

  const results = useMemo(() => {
    if (!index || q.length < 2) return null;
    const terms = fold(q).split(/\s+/);
    const hit = (s: string) => terms.every((t) => fold(s).includes(t));
    return {
      sets: index.sets.filter((s) => hit(`${s.name} ${s.brand}`)).slice(0, 20),
      players: index.players.filter((p) => hit(p.name)).slice(0, 100),
    };
  }, [index, q]);

  if (q.length < 2) return <p>Type at least two characters to search.</p>;
  if (error) return <p>Search is unavailable ({error}).</p>;
  if (!results) return <Loading />;

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Results for “{q}”</h1>
      {results.sets.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-2 text-lg font-semibold">Sets</h2>
          <ul className="space-y-1">
            {results.sets.map((s) => (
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
        {results.players.length ? (
          <ul className="space-y-1">
            {results.players.map((p) => (
              <li key={p.slug}>
                <Link href={`/players/${p.slug}`} className="link">
                  {p.name}
                </Link>{" "}
                <span className="text-sm text-black/50 dark:text-white/50">{p.cards} cards</span>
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
