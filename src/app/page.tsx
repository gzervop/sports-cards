import Link from "next/link";
import { ConditionBadge, DemoNote, Price, SellerTag } from "@/components/market/bits";
import { Carousel } from "@/components/market/carousel";
import { LiveHome } from "@/components/market/live-home";
import { CardTileView, Section } from "@/components/market/tiles";
import { boxCategories, marketScan, withImages, type OfferRow } from "@/lib/market-highlights";
import { DEMO_SELLERS } from "@/lib/market/demo";
import { LIVE } from "@/lib/market/mode";

export const metadata = { title: { absolute: "Card Catalog · Sports card marketplace" } };

/** Landing page: the marketplace. The catalog's set list lives at /sets. */
export default async function Home() {
  return (
    <>
      <Hero />
      {LIVE ? (
        <>
          <LiveHome />
          <Categories />
        </>
      ) : (
        <DemoHome />
      )}
    </>
  );
}

async function DemoHome() {
  const scan = await marketScan();
  const [bestSellers, featured, rising] = await Promise.all([
    withImages(scan.bestSellers.slice(0, 16)),
    withImages(scan.featured.slice(0, 16)),
    withImages(scan.rising.slice(0, 16)),
  ]);
  const topSellers = [...DEMO_SELLERS].sort((a, b) => b.sales - a.sales).slice(0, 6);
  return (
    <>
      <DemoNote className="mb-10" />
      <Section title="Best Sellers" href="/market/top/best-sellers">
        <Carousel label="Best sellers">
          {bestSellers.map((t) => (
            <CardTileView key={t.key} t={t} />
          ))}
        </Carousel>
      </Section>
      <Section title="Featured" note="Rookie autographs and low-numbered rookie parallels." href="/market/top/featured">
        <Carousel label="Featured">
          {featured.map((t) => (
            <CardTileView key={t.key} t={t} />
          ))}
        </Carousel>
      </Section>
      <Section title="Rising this month" note="Biggest 30-day gains in average sale price." href="/market/top/rising">
        <Carousel label="Rising this month">
          {rising.map((t) => (
            <CardTileView key={t.key} t={t} />
          ))}
        </Carousel>
      </Section>

      <Categories />

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <OfferList title="Best deals" note="Near Mint and Mint copies listed furthest below their trend price." rows={scan.deals} />
        <OfferList title="Newly listed" note="High-value cards put up for sale in the last few days." rows={scan.recent} />
      </div>

      <Section title="Shop by set" href="/sets">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {scan.sets.map((s) => (
            <li key={s.slug}>
              <Link href={`/sets/${s.slug}`} className="block rounded-lg border border-black/10 p-4 hover:border-blue-400 dark:border-white/15">
                <div className="font-medium">{s.name}</div>
                <div className="mt-1 text-sm text-black/60 dark:text-white/60">
                  {s.offers.toLocaleString()} offers on {s.variantsWithOffers.toLocaleString()} cards
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Top sellers">
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {topSellers.map((s) => (
            <li key={s.handle} className="rounded-lg border border-black/10 px-3 py-2 text-sm dark:border-white/15">
              <SellerTag handle={s.handle} />
              <div className="mt-0.5 text-xs text-black/55 dark:text-white/55">{scan.bySeller.get(s.handle)?.count.toLocaleString()} offers</div>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function Hero() {
  return (
    <section className="mb-8 flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-800 px-6 py-7 text-white">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Buy and sell sports cards</h1>
        <p className="mt-2 max-w-2xl text-white/85">
          Every card down to the parallel and serial number. Compare offers from many sellers, check the price trend, and pay once
          for a cart that ships from each seller.
        </p>
      </div>
      <div className="flex flex-wrap gap-3 text-sm font-medium">
        <Link href="/market/sell" className="rounded-md bg-white px-4 py-2 text-blue-800 hover:bg-white/90">
          Sell a card
        </Link>
        <Link href="/sets" className="rounded-md border border-white/50 px-4 py-2 hover:bg-white/10">
          Browse sets
        </Link>
      </div>
    </section>
  );
}

function BoxIcon() {
  return (
    <svg viewBox="0 0 64 64" className="size-20 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden>
      <path d="M8 20 32 10l24 10v26L32 56 8 46z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
      <path d="M8 20l24 10 24-10M32 30v26" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
      <path d="M20 15l24 10" fill="none" stroke="currentColor" strokeWidth={2} />
    </svg>
  );
}

/** Sealed product formats. Sealed listings come later; for now each links to its set. */
async function Categories() {
  const cats = await boxCategories();
  if (!cats.length) return null;
  return (
    <Section title="Suggested categories" href="/sets">
      <Carousel label="Suggested categories">
        {cats.map((c) => (
          <Link
            key={c.name}
            href={`/sets/${c.suggestion.setSlug}`}
            className="flex h-full items-center gap-4 rounded-lg border border-black/10 bg-white p-4 shadow-sm hover:border-blue-400 hover:shadow-md dark:border-white/15 dark:bg-neutral-900"
          >
            <BoxIcon />
            <div className="min-w-0">
              <div className="text-lg font-semibold">{plural(c.name)}</div>
              <div className="mt-1 text-xs text-black/55 dark:text-white/55">You might like:</div>
              <div className="text-sm leading-snug">
                {c.suggestion.setName} {c.name}
              </div>
              <div className="mt-2 text-xs font-medium underline">Find out more</div>
            </div>
          </Link>
        ))}
      </Carousel>
    </Section>
  );
}

function OfferList({ title, note, rows }: { title: string; note: string; rows: OfferRow[] }) {
  return (
    <section>
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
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

function plural(name: string) {
  if (/box$/i.test(name)) return `${name}es`;
  if (/(pack|blaster|box mega)$/i.test(name)) return `${name}s`;
  return name;
}
