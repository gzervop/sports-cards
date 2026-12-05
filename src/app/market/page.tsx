import Link from "next/link";
import { ConditionBadge, DemoNote, Price, SellerTag } from "@/components/market/bits";
import { marketScan, type OfferRow } from "@/lib/market-highlights";
import { LiveHome } from "@/components/market/live-home";
import { DEMO_SELLERS } from "@/lib/market/demo";
import { LIVE } from "@/lib/market/mode";

export const metadata = { title: "Marketplace" };

export default async function MarketHome() {
  if (LIVE) return <LiveMarketHome />;
  const scan = await marketScan();
  const topSellers = [...DEMO_SELLERS].sort((a, b) => b.sales - a.sales).slice(0, 6);
  return (
    <>
      <Hero />
      <DemoNote className="mb-8" />

      <div className="grid gap-10 lg:grid-cols-2">
        <OfferList title="Best deals" note="Near Mint and Mint copies listed furthest below their trend price." rows={scan.deals} />
        <OfferList title="Newly listed" note="High-value cards put up for sale in the last few days." rows={scan.recent} />
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Rising this month</h2>
        <p className="mb-3 text-sm text-black/60 dark:text-white/60">Biggest 30-day gains in average sale price.</p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {scan.risers.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="block rounded-lg border border-black/10 p-3 hover:border-black/30 dark:border-white/15 dark:hover:border-white/40">
                <div className="truncate font-medium">{r.title}</div>
                <div className="truncate text-xs text-black/55 dark:text-white/55">{r.sub}</div>
                <div className="mt-1 flex items-baseline justify-between text-sm">
                  <Price value={r.trend} />
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">▲ {Math.round(r.change * 100)}%</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-lg font-semibold">Shop by set</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {scan.sets.map((s) => (
            <li key={s.slug}>
              <Link href={`/sets/${s.slug}`} className="block rounded-lg border border-black/10 p-4 hover:border-black/30 dark:border-white/15 dark:hover:border-white/40">
                <div className="font-medium">{s.name}</div>
                <div className="mt-1 text-sm text-black/60 dark:text-white/60">
                  {s.offers.toLocaleString()} offers on {s.variantsWithOffers.toLocaleString()} cards
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-lg font-semibold">Top sellers</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {topSellers.map((s) => (
            <li key={s.handle} className="rounded-lg border border-black/10 px-3 py-2 text-sm dark:border-white/15">
              <SellerTag handle={s.handle} />
              <div className="mt-0.5 text-xs text-black/55 dark:text-white/55">{scan.bySeller.get(s.handle)?.count.toLocaleString()} offers</div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function OfferList({ title, note, rows }: { title: string; note: string; rows: OfferRow[] }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mb-3 text-sm text-black/60 dark:text-white/60">{note}</p>
      <ul className="divide-y divide-black/5 rounded-lg border border-black/10 text-sm dark:divide-white/10 dark:border-white/15">
        {rows.map((r) => (
          <li key={r.offer.id} className="flex items-center gap-3 px-3 py-2">
            <ConditionBadge offer={r.offer} />
            <div className="min-w-0 flex-1">
              <Link href={r.href} className="link block truncate">
                {r.title}
              </Link>
              <div className="truncate text-xs text-black/50 dark:text-white/50">
                {r.setName} · <SellerTag handle={r.offer.seller} compact />
              </div>
            </div>
            <Price value={r.offer.price} className="font-semibold" />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Hero() {
  return (
    <section className="mb-8 rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-800 px-6 py-8 text-white">
        <h1 className="text-3xl font-semibold tracking-tight">Marketplace</h1>
        <p className="mt-2 max-w-2xl text-white/85">
          Buy and sell exact cards, down to the parallel and serial number. Compare offers from many sellers, check the price
          trend, and pay once for a cart that ships from each seller separately.
        </p>
        <div className="mt-5 flex flex-wrap gap-3 text-sm font-medium">
          <Link href="/market/sell" className="rounded-md bg-white px-4 py-2 text-blue-800 hover:bg-white/90">
            Sell a card
          </Link>
          <Link href="/" className="rounded-md border border-white/50 px-4 py-2 hover:bg-white/10">
            Browse sets
          </Link>
          <Link href="/market/orders" className="rounded-md border border-white/50 px-4 py-2 hover:bg-white/10">
            Your orders
          </Link>
        </div>
      </section>
  );
}

function LiveMarketHome() {
  return (
    <>
      <Hero />
      <LiveHome />
    </>
  );
}
