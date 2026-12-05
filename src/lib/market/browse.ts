/**
 * Browse index: one row per card version that has offers. Arrays keep the JSON small
 * (the demo ships ~30k rows to the browser); live mode returns the same shape from the API.
 */
export const SUBSET_TYPES = ["base", "variation", "insert", "autograph", "relic", "autograph_relic"] as const;

/** [setIndex, cardId, parallelId (0 = base), player, number, version, printRun, rookie, type, from, offers, graded] */
export type BrowseRow = [number, number, number, string, string, string, number | null, 0 | 1, number, number, number, 0 | 1];
export type BrowseIndex = { sets: { slug: string; name: string; sport: string }[]; rows: BrowseRow[] };

export type BrowseFilters = {
  q: string;
  sport: string;
  set: string;
  type: string;
  rookie: boolean;
  numbered: boolean;
  graded: boolean;
  min: string;
  max: string;
  sort: "price" | "price-desc" | "offers" | "name";
};
export const DEFAULT_FILTERS: BrowseFilters = { q: "", sport: "", set: "", type: "", rookie: false, numbered: false, graded: false, min: "", max: "", sort: "offers" };

const fold = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function filterRows(index: BrowseIndex, f: BrowseFilters) {
  const terms = fold(f.q.trim()).split(/\s+/).filter(Boolean);
  const min = Number(f.min) || 0;
  const max = Number(f.max) || Infinity;
  const typeIdx = f.type ? SUBSET_TYPES.indexOf(f.type as (typeof SUBSET_TYPES)[number]) : -1;
  const setIdx = f.set ? index.sets.findIndex((s) => s.slug === f.set) : -1;
  const out = index.rows.filter((r) => {
    const set = index.sets[r[0]];
    if (f.sport && set.sport !== f.sport) return false;
    if (setIdx >= 0 && r[0] !== setIdx) return false;
    if (typeIdx >= 0 && r[8] !== typeIdx) return false;
    if (f.rookie && !r[7]) return false;
    if (f.numbered && r[6] == null) return false;
    if (f.graded && !r[11]) return false;
    if (r[9] < min || r[9] > max) return false;
    if (terms.length) {
      const hay = fold(`${r[3]} ${r[4]} ${r[5]} ${set.name}`);
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
  const cmp: Record<BrowseFilters["sort"], (a: BrowseRow, b: BrowseRow) => number> = {
    price: (a, b) => a[9] - b[9],
    "price-desc": (a, b) => b[9] - a[9],
    offers: (a, b) => b[10] - a[10] || b[9] - a[9],
    name: (a, b) => a[3].localeCompare(b[3]) || a[9] - b[9],
  };
  return out.sort(cmp[f.sort]);
}
