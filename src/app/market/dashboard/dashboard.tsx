"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { MyStock } from "@/app/market/sell/sell";
import { DemoNote, Price, useSeller } from "@/components/market/bits";
import { Breadcrumbs, Loading } from "@/components/ui";
import { autoReleaseDate, formatPrice, round2 } from "@/lib/market/config";
import { LIVE } from "@/lib/market/mode";
import { refreshOrders, useHydrated, useMarket, type Order } from "@/lib/market/store";

const DAY = 86_400_000;
/** What the seller receives for an order: items minus the fee, plus the shipping the buyer paid. */
const net = (o: Order) => round2(o.itemsTotal - o.sellerFee + o.shipping.price);
const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0));

function Tile({ label, value, sub, href, tone }: { label: string; value: ReactNode; sub?: ReactNode; href?: string; tone?: "alert" }) {
  const body = (
    <>
      <div className="text-xs font-medium text-black/60 dark:text-white/60">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${tone === "alert" ? "text-amber-700 dark:text-amber-400" : ""}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-black/55 dark:text-white/55">{sub}</div>}
    </>
  );
  const cls = "block rounded-lg border border-black/10 p-4 dark:border-white/15";
  return href ? (
    <Link href={href} className={`${cls} hover:bg-black/[0.03] dark:hover:bg-white/[0.04]`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function DashboardView() {
  const hydrated = useHydrated();
  const market = useMarket();
  const { account, profile, orders, listings } = market;
  const me = useSeller(profile.handle);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = () => {
      void refreshOrders();
      setNow(Date.now());
    };
    tick();
    const t = setInterval(tick, LIVE ? 60_000 : 15_000);
    return () => clearInterval(t);
  }, []);

  if (!hydrated || account?.loading) return <Loading />;
  const head = (
    <>
      <Breadcrumbs items={[{ href: "/market/sell", label: "Sell" }, { label: "Dashboard" }]} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Seller dashboard</h1>
        <div className="flex gap-2 text-sm">
          <Link href="/market/sell" className="rounded-md border border-black/15 px-3 py-1 font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
            List a card
          </Link>
          <Link href="/market/sell/bulk" className="rounded-md border border-black/15 px-3 py-1 font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
            Bulk list
          </Link>
        </div>
      </div>
    </>
  );
  if (LIVE && !account?.signedIn)
    return (
      <>
        {head}
        <p className="text-sm">
          <Link href="/signin?next=/market/dashboard" className="link">
            Sign in
          </Link>{" "}
          to see your sales.
        </p>
      </>
    );

  const sales = orders.filter((o) => o.seller === profile.handle && o.status !== "cancelled");
  const toShip = sales.filter((o) => o.status === "paid").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const inTransit = sales.filter((o) => o.status === "shipped").sort((a, b) => (a.shippedAt ?? "").localeCompare(b.shippedAt ?? ""));
  const recent = sales.filter((o) => now - Date.parse(o.createdAt) < 30 * DAY);
  const paid30 = sales.filter((o) => o.status === "delivered" && o.deliveredAt && now - Date.parse(o.deliveredAt) < 30 * DAY);
  const active = listings.filter((o) => o.quantity > 0);
  const units = active.reduce((a, o) => a + o.quantity, 0);
  const rated = sales.filter((o) => o.rating).sort((a, b) => b.rating!.at.localeCompare(a.rating!.at));
  const late = toShip.filter((o) => now - Date.parse(o.createdAt) > 2 * DAY).length;

  return (
    <>
      {head}
      {!LIVE && (
        <DemoNote className="mb-5" />
      )}
      {!LIVE && (
        <p className="-mt-3 mb-5 text-xs text-black/55 dark:text-white/55">
          In the demo, buyers pick up about two thirds of your listings a couple of minutes after you list them, and confirm arrival two minutes after you ship.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Tile label="To ship" value={toShip.length} sub={late ? `${late} waiting over 2 days` : toShip.length ? "Ship within 2 days" : "All caught up"} href="/market/orders?tab=sales" tone={late ? "alert" : undefined} />
        <Tile label="Awaiting buyer" value={formatPrice(sum(inTransit.map(net)))} sub={`${inTransit.length} shipped ${inTransit.length === 1 ? "order" : "orders"}`} />
        <Tile label="Paid to you, 30 days" value={formatPrice(sum(paid30.map(net)))} sub={`${paid30.length} ${paid30.length === 1 ? "order" : "orders"}`} />
        <Tile label="Sales, 30 days" value={formatPrice(sum(recent.map((o) => o.itemsTotal)))} sub={`${recent.length} ${recent.length === 1 ? "order" : "orders"}, ${recent.reduce((a, o) => a + o.items.reduce((b, l) => b + l.qty, 0), 0)} cards`} />
        <Tile label="In stock" value={units.toLocaleString()} sub={`${active.length} listings · ${formatPrice(sum(active.map((o) => o.price * o.quantity)))}`} />
        <Tile
          label="Rating"
          value={me && me.ratings > 0 ? `★ ${me.rating.toFixed(1)}` : "–"}
          sub={me && me.ratings > 0 ? `${me.ratings} ${me.ratings === 1 ? "rating" : "ratings"}` : "No ratings yet"}
          href={`/market/seller?u=${profile.handle}`}
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 text-lg font-semibold">Orders to ship</h2>
          {toShip.length === 0 ? (
            <p className="text-sm text-black/60 dark:text-white/60">Nothing to ship right now.</p>
          ) : (
            <ul className="divide-y divide-black/10 rounded-lg border border-black/10 text-sm dark:divide-white/10 dark:border-white/15">
              {toShip.slice(0, 8).map((o) => {
                const days = Math.floor((now - Date.parse(o.createdAt)) / DAY);
                return (
                  <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate">
                      {o.items.length === 1 ? o.items[0].title : `${o.items.reduce((a, l) => a + l.qty, 0)} cards`}
                      <span className="block text-xs text-black/55 dark:text-white/55">
                        to {o.address.name}, {o.address.country} · {o.shipping.label}
                      </span>
                    </span>
                    <span className={`text-xs ${days >= 2 ? "font-medium text-amber-700 dark:text-amber-400" : "text-black/55 dark:text-white/55"}`}>
                      {days === 0 ? "today" : `${days} ${days === 1 ? "day" : "days"} ago`}
                    </span>
                    <Price value={o.total} className="font-medium" />
                  </li>
                );
              })}
            </ul>
          )}
          {toShip.length > 0 && (
            <Link href="/market/orders?tab=sales" className="link mt-2 inline-block text-sm">
              Mark orders shipped
            </Link>
          )}
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">Payouts on the way</h2>
          {inTransit.length === 0 ? (
            <p className="text-sm text-black/60 dark:text-white/60">No shipped orders waiting for the buyer.</p>
          ) : (
            <ul className="divide-y divide-black/10 rounded-lg border border-black/10 text-sm dark:divide-white/10 dark:border-white/15">
              {inTransit.slice(0, 8).map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-x-3 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate">
                    {o.items.length === 1 ? o.items[0].title : `${o.items.reduce((a, l) => a + l.qty, 0)} cards`}
                    <span className="block text-xs text-black/55 dark:text-white/55">
                      when {o.address.name} confirms, or on {autoReleaseDate(o.shippedAt!).toLocaleDateString()}
                    </span>
                  </span>
                  <Price value={net(o)} className="font-medium" />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-black/55 dark:text-white/55">Amounts are after the marketplace fee and include the shipping the buyer paid.</p>
        </section>
      </div>

      {rated.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-lg font-semibold">Latest ratings</h2>
          <ul className="space-y-1.5 text-sm">
            {rated.slice(0, 5).map((o) => (
              <li key={o.id}>
                <span className="text-amber-600">{"★".repeat(o.rating!.overall)}</span>
                <span className="text-black/25 dark:text-white/25">{"★".repeat(5 - o.rating!.overall)}</span>{" "}
                {o.rating!.comment && <span>&ldquo;{o.rating!.comment}&rdquo;</span>}{" "}
                <span className="text-xs text-black/55 dark:text-white/55">{o.address.name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <MyStock />
    </>
  );
}
