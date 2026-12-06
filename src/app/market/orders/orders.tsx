"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ConditionBadge, Price, SellerTag } from "@/components/market/bits";
import { Loading } from "@/components/ui";
import { countryName } from "@/lib/market/countries";
import { autoReleaseDate } from "@/lib/market/config";
import { LIVE } from "@/lib/market/mode";
import { cancelOrder, confirmDelivery, rateOrder, refreshOrders, shipOrder, useHydrated, useMarket, type Order } from "@/lib/market/store";

const STEPS = [
  { key: "paid", label: "Paid" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Arrived" },
] as const;

export function OrdersView() {
  const hydrated = useHydrated();
  const { orders, profile, account } = useMarket();
  const params = useSearchParams();
  const placed = params.get("placed");
  const [tab, setTab] = useState<"purchases" | "sales">(params.get("tab") === "sales" ? "sales" : "purchases");

  useEffect(() => {
    refreshOrders();
    const t = setInterval(refreshOrders, LIVE ? 60_000 : 10_000);
    return () => clearInterval(t);
  }, []);

  if (!hydrated || account?.loading) return <Loading />;
  if (LIVE && !account?.signedIn)
    return (
      <p className="text-sm">
        <Link href="/signin?next=/market/orders" className="link">Sign in</Link> to see your orders.
      </p>
    );
  const purchases = orders.filter((o) => o.buyer === profile.handle);
  const sales = orders.filter((o) => o.seller === profile.handle);
  const list = tab === "purchases" ? purchases : sales;

  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Orders</h1>
      {placed && (
        <p className="mb-4 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          Payment received. Each seller has been notified and will ship their part.
          {!LIVE && " (Demo sellers mark orders as shipped after about a minute.)"}
        </p>
      )}
      <div className="mb-5 flex gap-1 border-b border-black/10 text-sm dark:border-white/15" role="tablist">
        {(["purchases", "sales"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 capitalize ${tab === t ? "border-blue-600 font-medium" : "border-transparent text-black/60 dark:text-white/60"}`}
          >
            {t} ({t === "purchases" ? purchases.length : sales.length})
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">
          {tab === "purchases" ? (
            <>
              No purchases yet. <Link href="/" className="link">Find cards</Link>.
            </>
          ) : (
            <>
              When someone buys one of <Link href="/market/sell" className="link">your listings</Link>, the order shows up here with the buyer&apos;s address to ship to.
            </>
          )}
        </p>
      ) : (
        <ul className="space-y-5">
          {list.map((o) => (
            <OrderCard key={o.id} order={o} role={tab === "purchases" ? "buyer" : "seller"} />
          ))}
        </ul>
      )}
    </>
  );
}

function OrderCard({ order: o, role }: { order: Order; role: "buyer" | "seller" }) {
  const step = o.status === "cancelled" ? -1 : STEPS.findIndex((s) => s.key === o.status);
  return (
    <li className="rounded-lg border border-black/10 dark:border-white/15">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-2.5 text-sm dark:border-white/15">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-black/50 dark:text-white/50">#{o.id.slice(2).toUpperCase()}</span>
          {role === "buyer" ? <SellerTag handle={o.seller} compact /> : <span>Buyer: {o.buyer}</span>}
        </span>
        <span className="text-black/60 dark:text-white/60">{new Date(o.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span>
      </header>

      <div className="px-4 py-3">
        {o.status === "cancelled" ? (
          <p className="mb-3 text-sm font-medium text-rose-700 dark:text-rose-400">Cancelled, payment refunded.</p>
        ) : (
          <ol className="mb-3 flex items-center gap-2 text-xs">
            {STEPS.map((s, i) => (
              <li key={s.key} className="flex items-center gap-2">
                {i > 0 && <span className={`h-px w-8 ${i <= step ? "bg-blue-600" : "bg-black/15 dark:bg-white/20"}`} />}
                <span className={`rounded-full px-2 py-0.5 ${i <= step ? "bg-blue-600 text-white" : "bg-black/5 text-black/50 dark:bg-white/10 dark:text-white/50"}`}>
                  {i <= step ? "✓ " : ""}
                  {s.label}
                </span>
              </li>
            ))}
            {o.tracking && <li className="ml-2 font-mono text-black/60 dark:text-white/60">Tracking {o.tracking}</li>}
          </ol>
        )}
        <ul className="space-y-1 text-sm">
          {o.items.map((l) => (
            <li key={l.offer.id} className="flex items-center gap-2">
              <ConditionBadge offer={l.offer} />
              <span className="tabular-nums">{l.qty}×</span>
              <Link href={l.href} className="link min-w-0 flex-1 truncate">
                {l.title}
              </Link>
              <Price value={l.offer.price * l.qty} />
            </li>
          ))}
        </ul>
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-0.5 border-t border-black/10 pt-2 text-sm dark:border-white/15">
          <dt className="text-black/60 dark:text-white/60">Shipping: {o.shipping.label}</dt>
          <dd className="text-right">
            <Price value={o.shipping.price} />
          </dd>
          {role === "seller" && (
            <>
              <dt className="text-black/60 dark:text-white/60">Marketplace fee</dt>
              <dd className="text-right">
                −<Price value={o.sellerFee} />
              </dd>
            </>
          )}
          <dt className="font-semibold">{role === "buyer" ? "Total paid" : "You receive"}</dt>
          <dd className="text-right font-semibold">
            <Price value={role === "buyer" ? o.total : o.total - o.sellerFee} />
          </dd>
        </dl>
        <p className="mt-2 text-xs text-black/50 dark:text-white/50">
          Ship to {o.address.name}, {o.address.city}, {countryName(o.address.country)}
        </p>
      </div>

      {role === "seller" && o.status === "paid" && <ShipForm orderId={o.id} tracked={o.shipping.tracked} />}
      {role === "seller" && o.status === "shipped" && o.shippedAt && (
        <footer className="border-t border-black/10 px-4 py-2.5 text-xs text-black/55 dark:border-white/15 dark:text-white/55">
          You&apos;re paid when the buyer confirms it arrived, or automatically on {autoReleaseDate(o.shippedAt).toLocaleDateString()}.
        </footer>
      )}
      {role === "buyer" && (
        <footer className="flex flex-wrap items-center gap-3 border-t border-black/10 px-4 py-2.5 text-sm dark:border-white/15">
          {o.status === "paid" && (
            <button type="button" className="link text-rose-700 dark:text-rose-400" onClick={() => cancelOrder(o.id)}>
              Cancel order
            </button>
          )}
          {o.status === "shipped" && (
            <button type="button" className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700" onClick={() => confirmDelivery(o.id)}>
              Confirm it arrived
            </button>
          )}
          {o.status === "shipped" && o.shippedAt && (
            <span className="text-xs text-black/55 dark:text-white/55">
              If you don&apos;t confirm, the seller is paid automatically on {autoReleaseDate(o.shippedAt).toLocaleDateString()}.
            </span>
          )}
          {o.status === "delivered" && (o.rating ? <RatingSummary order={o} /> : <RateForm orderId={o.id} />)}
        </footer>
      )}
    </li>
  );
}

function RatingSummary({ order }: { order: Order }) {
  const r = order.rating!;
  return (
    <span className="text-black/70 dark:text-white/70">
      You rated this order {"★".repeat(r.overall)}
      {"☆".repeat(5 - r.overall)}
      {r.comment && <> · “{r.comment}”</>}
    </span>
  );
}

function Stars({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <fieldset className="flex items-center gap-2">
      <legend className="sr-only">{label}</legend>
      <span className="w-28 text-black/60 dark:text-white/60" aria-hidden>
        {label}
      </span>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-label={`${label}: ${n} of 5`} aria-pressed={value === n} onClick={() => onChange(n)} className={`text-lg leading-none ${n <= value ? "text-amber-500" : "text-black/20 dark:text-white/25"}`}>
          ★
        </button>
      ))}
    </fieldset>
  );
}

function RateForm({ orderId }: { orderId: string }) {
  const [r, setR] = useState({ overall: 5, description: 5, packaging: 5, comment: "" });
  return (
    <form
      className="w-full space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        rateOrder(orderId, r);
      }}
    >
      <p className="font-medium">Rate this seller</p>
      <Stars label="Overall" value={r.overall} onChange={(overall) => setR({ ...r, overall })} />
      <Stars label="Item as described" value={r.description} onChange={(description) => setR({ ...r, description })} />
      <Stars label="Packaging" value={r.packaging} onChange={(packaging) => setR({ ...r, packaging })} />
      <div className="flex gap-2 pt-1">
        <input
          value={r.comment}
          onChange={(e) => setR({ ...r, comment: e.target.value })}
          placeholder="Comment (optional)"
          className="flex-1 rounded-md border border-black/15 bg-transparent px-2.5 py-1 dark:border-white/20"
        />
        <button className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700">Submit</button>
      </div>
    </form>
  );
}

function ShipForm({ orderId, tracked }: { orderId: string; tracked: boolean }) {
  const [tracking, setTracking] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-wrap items-center gap-2 border-t border-black/10 px-4 py-2.5 text-sm dark:border-white/15"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await shipOrder(orderId, tracking).finally(() => setBusy(false));
      }}
    >
      <input
        value={tracking}
        onChange={(e) => setTracking(e.target.value)}
        required={tracked}
        placeholder={tracked ? "Tracking number (required)" : "Tracking number (optional)"}
        className="w-64 rounded-md border border-black/15 bg-transparent px-2.5 py-1 dark:border-white/20"
      />
      <button disabled={busy} className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700 disabled:opacity-50">
        Mark as shipped
      </button>
    </form>
  );
}
