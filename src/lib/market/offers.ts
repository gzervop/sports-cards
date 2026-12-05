"use client";

import { useEffect, useMemo, useState } from "react";
import { demoHistory, demoOffers } from "./demo";
import { LIVE } from "./mode";
import { liveOffers, useMarket } from "./store";
import type { Offer, PricePoint, Variant } from "./types";

type VariantData = { offers: Offer[]; history: PricePoint[] };

/** Offers and price history for one variant: generated in demo mode, from the API when live. */
export function useVariantData(v: Variant): VariantData | null {
  const market = useMarket();
  const cardId = v.card.id;
  const parallelId = v.parallel?.id ?? null;
  const demo = useMemo(
    () => (LIVE ? null : { offers: liveOffers(demoOffers(v), cardId, parallelId, market), history: demoHistory(v) }),
    [v, cardId, parallelId, market],
  );
  const [live, setLive] = useState<{ key: string; data: VariantData } | null>(null);
  const key = `${cardId}:${parallelId ?? 0}:${market.cart.length}:${market.listings.length}`;
  useEffect(() => {
    if (!LIVE) return;
    let on = true;
    fetch(`/api/market/offers?card=${cardId}${parallelId ? `&v=${parallelId}` : ""}`)
      .then((r) => r.json())
      .then((data: VariantData) => on && setLive({ key, data }))
      .catch(() => on && setLive({ key, data: { offers: [], history: [] } }));
    return () => {
      on = false;
    };
  }, [cardId, parallelId, key]);
  if (!LIVE) return demo;
  return live?.key === key ? live.data : null;
}

/** Offer count and "from" price per version of a card, keyed by parallel id (0 = base). */
export function useVersionSummary(variants: Variant[]): Record<string, { n: number; from: number }> | null {
  const market = useMarket();
  const cardId = variants[0]?.card.id;
  const demo = useMemo(() => {
    if (LIVE) return null;
    const out: Record<string, { n: number; from: number }> = {};
    for (const v of variants) {
      const o = liveOffers(demoOffers(v), v.card.id, v.parallel?.id ?? null, market);
      if (o.length) out[String(v.parallel?.id ?? 0)] = { n: o.length, from: Math.min(...o.map((x) => x.price)) };
    }
    return out;
  }, [variants, market]);
  const [live, setLive] = useState<{ cardId: number; data: Record<string, { n: number; from: number }> } | null>(null);
  useEffect(() => {
    if (!LIVE || !cardId) return;
    let on = true;
    fetch(`/api/market/offers?card=${cardId}&summary=1`)
      .then((r) => r.json())
      .then((data) => on && setLive({ cardId, data }))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [cardId]);
  if (!LIVE) return demo;
  return live?.cardId === cardId ? live.data : null;
}
