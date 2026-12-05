"use client";

import { BASE_PATH } from "@/lib/base-path";
import { indexSet, type MarketSetIndex } from "./catalog";
import type { MarketSet } from "./types";

/** Set files are generated at build time by src/app/market-data/[file]/route.ts. */
const cache = new Map<string, Promise<MarketSetIndex>>();
export function loadSet(slug: string) {
  let p = cache.get(slug);
  if (!p) {
    p = fetch(`${BASE_PATH}/market-data/${slug}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return indexSet((await r.json()) as MarketSet);
    });
    p.catch(() => cache.delete(slug));
    cache.set(slug, p);
  }
  return p;
}

export type SetSummary = { slug: string; name: string; sport: string };
let setsPromise: Promise<SetSummary[]> | null = null;
export function loadSetList() {
  setsPromise ??= fetch(`${BASE_PATH}/market-data/sets.json`).then((r) => r.json());
  return setsPromise;
}
