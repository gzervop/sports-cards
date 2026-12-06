"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DemoNote } from "@/components/market/bits";
import { CardTileView } from "@/components/market/tiles";
import { Breadcrumbs, Loading } from "@/components/ui";
import { BASE_PATH } from "@/lib/base-path";
import { DEFAULT_FILTERS, filterRows, SUBSET_TYPES, type BrowseFilters, type BrowseIndex, type BrowseRow } from "@/lib/market/browse";
import { marketCardHref } from "@/lib/market/catalog";
import { LIVE } from "@/lib/market/mode";
import type { CardTile } from "@/lib/market-highlights";

const TYPE_LABELS: Record<string, string> = {
  base: "Base",
  variation: "Variations",
  insert: "Inserts",
  autograph: "Autographs",
  relic: "Relics",
  autograph_relic: "Autograph relics",
};
const PAGE = 48;

function readFilters(p: URLSearchParams): BrowseFilters {
  const sort = p.get("sort");
  return {
    q: p.get("q") ?? "",
    sport: p.get("sport") ?? "",
    set: p.get("set") ?? "",
    type: p.get("type") ?? "",
    rookie: p.get("rookie") === "1",
    numbered: p.get("numbered") === "1",
    graded: p.get("graded") === "1",
    min: p.get("min") ?? "",
    max: p.get("max") ?? "",
    sort: sort === "price" || sort === "price-desc" || sort === "name" ? sort : "offers",
  };
}
function toQuery(f: BrowseFilters) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (v === DEFAULT_FILTERS[k as keyof BrowseFilters] || v === "" || v === false) continue;
    p.set(k, v === true ? "1" : String(v));
  }
  return p.toString();
}

function toTile(index: BrowseIndex, r: BrowseRow): CardTile {
  const set = index.sets[r[0]];
  return {
    key: `${r[1]}:${r[2]}`,
    player: r[3],
    setName: set.name,
    number: r[4],
    variant: r[5],
    printRun: r[6],
    rookie: !!r[7],
    from: r[9],
    href: marketCardHref(set.slug, r[1], r[2] || null),
    cardId: r[1],
    note: `${r[10]} ${r[10] === 1 ? "offer" : "offers"}`,
  };
}

let demoIndex: Promise<BrowseIndex> | null = null;
function loadIndex(f: BrowseFilters): Promise<BrowseIndex> {
  if (LIVE) return fetch(`/api/market/browse?${toQuery(f)}`).then((r) => r.json());
  demoIndex ??= fetch(`${BASE_PATH}/market-data/browse.json`).then((r) => r.json());
  return demoIndex;
}

export function BrowseView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = useMemo(() => readFilters(new URLSearchParams(params.toString())), [params]);
  const [index, setIndex] = useState<BrowseIndex | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [q, setQ] = useState(filters.q);
  const liveKey = LIVE ? toQuery({ ...filters, sort: "offers" }) : "";

  useEffect(() => {
    let on = true;
    loadIndex(filters).then((i) => on && setIndex(i));
    return () => {
      on = false;
    };
    // Demo loads once; live refetches when the server-side filters change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKey]);

  const set = (patch: Partial<BrowseFilters>) => {
    setShown(PAGE);
    const qs = toQuery({ ...filters, ...patch });
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const rows = useMemo(() => (index ? filterRows(index, filters) : null), [index, filters]);
  const sports = useMemo(() => [...new Set(index?.sets.map((s) => s.sport))].sort(), [index]);
  const sets = index?.sets.filter((s) => !filters.sport || s.sport === filters.sport) ?? [];
  const select = "rounded-md border border-black/15 bg-transparent px-2 py-1.5 text-sm dark:border-white/20 dark:bg-neutral-900";
  const label = "flex flex-col gap-0.5 text-xs text-black/60 dark:text-white/60";

  return (
    <>
      <Breadcrumbs items={[{ href: "/", label: "Marketplace" }, { label: "Browse" }]} />
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Browse cards</h1>
      {!LIVE && <DemoNote className="mb-5" />}
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q });
        }}
      >
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Player, card number or parallel, e.g. Wembanyama gold"
          aria-label="Search cards"
          className="w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20"
        />
        <button className="rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700">Search</button>
      </form>
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <label className={label}>
          Sport
          <select className={select} value={filters.sport} onChange={(e) => set({ sport: e.target.value, set: "" })}>
            <option value="">All</option>
            {sports.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Set
          <select className={`${select} max-w-64`} value={filters.set} onChange={(e) => set({ set: e.target.value })}>
            <option value="">All sets</option>
            {sets.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Type
          <select className={select} value={filters.type} onChange={(e) => set({ type: e.target.value })}>
            <option value="">All</option>
            {SUBSET_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Price (€)
          <span className="flex items-center gap-1">
            <input className={`${select} w-20`} inputMode="decimal" placeholder="min" defaultValue={filters.min} onBlur={(e) => set({ min: e.target.value })} />
            –
            <input className={`${select} w-20`} inputMode="decimal" placeholder="max" defaultValue={filters.max} onBlur={(e) => set({ max: e.target.value })} />
          </span>
        </label>
        {(
          [
            ["rookie", "Rookies"],
            ["numbered", "Numbered"],
            ["graded", "Graded available"],
          ] as const
        ).map(([k, text]) => (
          <label key={k} className="flex items-center gap-1.5 pb-1.5 text-sm">
            <input type="checkbox" checked={filters[k]} onChange={(e) => set({ [k]: e.target.checked })} />
            {text}
          </label>
        ))}
        <label className={`${label} ml-auto`}>
          Sort
          <select className={select} value={filters.sort} onChange={(e) => set({ sort: e.target.value as BrowseFilters["sort"] })}>
            <option value="offers">Most offers</option>
            <option value="price">Price, low to high</option>
            <option value="price-desc">Price, high to low</option>
            <option value="name">Player A–Z</option>
          </select>
        </label>
      </div>

      {!rows || !index ? (
        <Loading />
      ) : rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-black/15 p-8 text-center text-sm text-black/60 dark:border-white/20 dark:text-white/60">
          No cards with offers match these filters.
        </p>
      ) : (
        <>
          <p className="mb-3 text-sm text-black/60 dark:text-white/60">{rows.length.toLocaleString()} cards</p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {rows.slice(0, shown).map((r) => {
              const t = toTile(index, r);
              return (
                <li key={t.key}>
                  <CardTileView t={t} />
                </li>
              );
            })}
          </ul>
          {shown < rows.length && (
            <div className="mt-6 text-center">
              <button type="button" onClick={() => setShown(shown + PAGE)} className="rounded-md border border-black/15 px-4 py-2 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
                Show more
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
