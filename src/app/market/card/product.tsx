"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CardArt, DemoNote, Price } from "@/components/market/bits";
import { OffersTable } from "@/components/market/offers-table";
import { PriceChart } from "@/components/market/price-chart";
import { WantButton } from "@/components/market/want-button";
import { Badge, Breadcrumbs, Loading } from "@/components/ui";
import { marketCardHref, type MarketSetIndex } from "@/lib/market/catalog";
import { priceGuide } from "@/lib/market/demo";
import { loadSet } from "@/lib/market/load";
import { LIVE } from "@/lib/market/mode";
import { useVariantData, useVersionSummary } from "@/lib/market/offers";
import { variantName, variantPrintRun, type Variant } from "@/lib/market/types";

const SUBSET_TYPE: Record<string, string> = {
  base: "Base",
  variation: "Variation",
  insert: "Insert",
  autograph: "Autograph",
  relic: "Relic",
  autograph_relic: "Autograph relic",
};

export function ProductPage() {
  const params = useSearchParams();
  const setSlug = params.get("set") ?? "";
  const cardId = Number(params.get("id"));
  const parallelId = Number(params.get("v")) || null;
  const [index, setIndex] = useState<MarketSetIndex | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!setSlug) return;
    loadSet(setSlug).then(setIndex, (e: Error) => setError(e.message));
  }, [setSlug]);

  if (!setSlug || !cardId) return <p>Pick a card from a set checklist or search.</p>;
  if (error) return <p>Could not load this set ({error}).</p>;
  if (!index) return <Loading />;
  const variant = index.variant(cardId, parallelId);
  if (!variant) return <p>Card not found.</p>;
  return <Product index={index} variant={variant} />;
}

function Product({ index, variant }: { index: MarketSetIndex; variant: Variant }) {
  const { card, subset, set, parallel } = variant;
  const variants = useMemo(() => index.variantsOf(card.id), [index, card.id]);
  const printRun = variantPrintRun(variant);
  const title = `${card.p}${card.n ? ` #${card.n}` : ""} · ${variantName(variant)}`;
  const href = marketCardHref(set.slug, card.id, parallel?.id);

  const data = useVariantData(variant);
  const summary = useVersionSummary(variants);
  const offers = data?.offers ?? [];
  const history = data?.history ?? [];
  const guide = priceGuide(offers, history);
  const today = useMemo(() => new Date(), []);

  useEffect(() => {
    document.title = `${title} · ${set.name} · Card Catalog`;
  }, [title, set.name]);

  return (
    <>
      <Breadcrumbs
        items={[
          { href: "/", label: "Marketplace" },
          { href: `/sets/${set.slug}`, label: set.name },
          { href: `/sets/${set.slug}/${subset.slug}`, label: subset.name },
          { label: card.n ? `#${card.n}` : card.p },
        ]}
      />
      <div className="grid gap-8 md:grid-cols-[13rem_1fr] lg:grid-cols-[15rem_1fr_17rem]">
        <div className="mx-auto w-48 md:w-full">
          <CardArt label={card.p} sub={`${set.name} · ${subset.name}`} finish={parallel?.name ?? null} number={card.n} />
        </div>

        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {card.p} {card.rc && <Badge tone="green">RC</Badge>}
          </h1>
          <p className="mt-1 text-sm text-black/60 dark:text-white/60">
            {set.name} · {subset.name}
            {card.n && ` · #${card.n}`}
          </p>
          <dl className="mt-4 grid grid-cols-[8rem_1fr] gap-y-1.5 text-sm">
            <dt className="text-black/60 dark:text-white/60">Version</dt>
            <dd className="font-medium">{variantName(variant)}</dd>
            <dt className="text-black/60 dark:text-white/60">Print run</dt>
            <dd>{printRun == null ? "Unnumbered" : printRun === 1 ? "1/1" : `Numbered /${printRun}`}</dd>
            <dt className="text-black/60 dark:text-white/60">Type</dt>
            <dd>{SUBSET_TYPE[subset.type] ?? subset.type}</dd>
            {card.t && (
              <>
                <dt className="text-black/60 dark:text-white/60">Team</dt>
                <dd>{card.t}</dd>
              </>
            )}
            <dt className="text-black/60 dark:text-white/60">Checklist</dt>
            <dd>
              <Link href={`/sets/${set.slug}/${subset.slug}#card-${card.id}`} className="link">
                {subset.name}
              </Link>
            </dd>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href={`/market/sell?set=${set.slug}&id=${card.id}${parallel ? `&v=${parallel.id}` : ""}`}
              className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
            >
              Sell this card
            </Link>
            <WantButton want={{ setSlug: set.slug, cardId: card.id, parallelId: parallel?.id ?? null, title: `${title} (${set.name})`, href }} />
          </div>
        </div>

        <aside className="rounded-lg border border-black/10 p-4 text-sm md:col-span-2 lg:col-span-1 dark:border-white/15">
          <h2 className="mb-2 font-semibold">Price guide</h2>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1.5">
            <dt>Available</dt>
            <dd className="text-right tabular-nums">
              {guide.available} from {guide.offers} {guide.offers === 1 ? "seller" : "sellers"}
            </dd>
            <dt>From</dt>
            <dd className="text-right">
              <Price value={guide.from} className="font-semibold" />
            </dd>
            <dt>Price trend</dt>
            <dd className="text-right">
              <Price value={guide.trend} />
            </dd>
            <dt>30-day average</dt>
            <dd className="text-right">
              <Price value={guide.avg30} />
            </dd>
            <dt>7-day average</dt>
            <dd className="text-right">
              <Price value={guide.avg7} />
            </dd>
            <dt>1-day average</dt>
            <dd className="text-right">
              <Price value={guide.avg1} />
            </dd>
          </dl>
          <p className="mt-3 text-xs text-black/50 dark:text-white/50">Averages are of Near Mint raw sales. Graded sales are tracked separately.</p>
        </aside>
      </div>

      {!LIVE && <DemoNote className="mt-6" />}

      <section className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        {history.length > 1 ? (
          <PriceChart points={history} today={today} label="Average sale price" demo={!LIVE} />
        ) : (
          <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-black/15 text-sm text-black/50 dark:border-white/20 dark:text-white/50">
            {data ? "No sales recorded yet. The price chart starts with the first sale." : "Loading…"}
          </div>
        )}
        <div>
          <h2 className="mb-2 text-sm font-medium">Versions of this card</h2>
          <ul className="max-h-60 overflow-y-auto rounded-lg border border-black/10 text-sm dark:border-white/15">
            {variants.map((v) => {
              const o = summary?.[String(v.parallel?.id ?? 0)];
              const pr = variantPrintRun(v);
              const active = (v.parallel?.id ?? null) === (parallel?.id ?? null);
              return (
                <li key={v.parallel?.id ?? 0}>
                  <Link
                    href={marketCardHref(set.slug, card.id, v.parallel?.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-1.5 ${active ? "bg-blue-50 font-medium dark:bg-blue-950/50" : "hover:bg-black/5 dark:hover:bg-white/5"}`}
                    aria-current={active ? "page" : undefined}
                  >
                    <span className="truncate">
                      {variantName(v)}
                      {pr != null && <span className="ml-1 text-xs text-black/50 dark:text-white/50">{pr === 1 ? "1/1" : `/${pr}`}</span>}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums">
                      {o ? (
                        <>
                          {o.n} · from <Price value={o.from} />
                        </>
                      ) : (
                        <span className="text-black/40 dark:text-white/40">no offers</span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">
          Offers <span className="text-sm font-normal text-black/50 dark:text-white/50">({offers.length})</span>
        </h2>
        {data ? <OffersTable offers={offers} printRun={printRun} title={`${title} (${set.name})`} href={href} /> : <Loading />}
      </section>
    </>
  );
}
