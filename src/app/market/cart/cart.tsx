"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConditionBadge, DemoNote, Price, resolveSeller, SellerTag } from "@/components/market/bits";
import { Loading } from "@/components/ui";
import { formatPrice, round2 } from "@/lib/market/config";
import { LIVE } from "@/lib/market/mode";
import { COUNTRIES } from "@/lib/market/countries";
import { shippingOptions, TRACKED_FROM } from "@/lib/market/shipping";
import { checkout, setCartQty, useHydrated, useMarket, type Address, type CartLine, type MarketState, type Order } from "@/lib/market/store";

const input = "w-full rounded-md border border-black/15 bg-transparent px-2.5 py-1.5 text-sm dark:border-white/20 dark:bg-neutral-900";

export function CartView() {
  const hydrated = useHydrated();
  const { cart, profile, account } = useMarket();
  const router = useRouter();
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [address, setAddress] = useState<Address>(
    () => profile.address ?? { name: "", line1: "", line2: "", city: "", postcode: "", country: profile.country },
  );
  const [step, setStep] = useState<"cart" | "address">("cart");
  const [error, setError] = useState<string | null>(null);

  if (!hydrated || account?.loading) return <Loading />;
  if (LIVE && !account?.signedIn)
    return (
      <>
        <h1 className="mb-4 text-2xl font-semibold tracking-tight">Shopping cart</h1>
        <p className="text-sm">
          <Link href="/signin?next=/market/cart" className="link">Sign in</Link> to see your cart.
        </p>
      </>
    );
  if (!cart.length)
    return (
      <>
        <h1 className="mb-4 text-2xl font-semibold tracking-tight">Shopping cart</h1>
        <p className="text-sm">
          Your cart is empty. <Link href="/market" className="link">Browse the marketplace</Link>.
        </p>
      </>
    );

  const groups = [...Map.groupBy(cart, (l) => l.offer.seller)];
  const shipTo = address.country || profile.country;
  const shipments = groups.map(([seller, lines]) => {
    const value = round2(lines.reduce((a, l) => a + l.offer.price * l.qty, 0));
    return { seller, lines, value };
  });

  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Shopping cart</h1>
      <p className="mb-4 text-sm text-black/60 dark:text-white/60">
        One shipment per seller. Each seller ships their cards separately and is paid separately.
      </p>
      {!LIVE && <DemoNote className="mb-6" />}
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-5">
          {shipments.map((s) => (
            <Shipment
              key={s.seller}
              seller={s.seller}
              lines={s.lines}
              value={s.value}
              shipTo={shipTo}
              choice={choice[s.seller]}
              onChoice={(c) => setChoice({ ...choice, [s.seller]: c })}
            />
          ))}
        </div>
        <Summary
          shipments={shipments}
          shipTo={shipTo}
          choice={choice}
          step={step}
          address={address}
          setAddress={setAddress}
          error={error}
          onNext={() => setStep("address")}
          onPay={async (shipping) => {
            const missing = (["name", "line1", "city", "postcode", "country"] as const).filter((k) => !address[k].trim());
            if (missing.length) return setError("Fill in the name and full address.");
            setError(null);
            try {
              const { redirect } = await checkout(address, shipping);
              if (redirect.startsWith("http")) window.location.href = redirect;
              else router.push(redirect);
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        />
      </div>
    </>
  );
}

function shippingFor(state: MarketState, seller: string, lines: CartLine[], value: number, shipTo: string, choice?: string) {
  const s = resolveSeller(seller, state);
  const opts = shippingOptions(s?.country ?? "US", shipTo, {
    value,
    items: lines.reduce((a, l) => a + l.qty, 0),
    graded: lines.filter((l) => l.offer.grader).reduce((a, l) => a + l.qty, 0),
  });
  return { opts, method: opts.find((o) => o.code === choice) ?? opts[0] };
}

function Shipment(props: { seller: string; lines: CartLine[]; value: number; shipTo: string; choice?: string; onChoice: (c: string) => void }) {
  const { seller, lines, value } = props;
  const { opts, method } = shippingFor(useMarket(), seller, lines, value, props.shipTo, props.choice);
  return (
    <section className="rounded-lg border border-black/10 dark:border-white/15">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-2.5 text-sm dark:border-white/15">
        <SellerTag handle={seller} />
        <span className="text-black/60 dark:text-white/60">
          {lines.length} {lines.length === 1 ? "offer" : "offers"}
        </span>
      </header>
      <ul className="divide-y divide-black/5 dark:divide-white/10">
        {lines.map((l) => (
          <li key={l.offer.id} className="flex items-center gap-3 px-4 py-2 text-sm">
            <ConditionBadge offer={l.offer} />
            <Link href={l.href} className="link min-w-0 flex-1 truncate">
              {l.title}
            </Link>
            <select
              aria-label="Quantity"
              value={l.qty}
              onChange={(e) => setCartQty(l.offer.id, Number(e.target.value))}
              className="rounded-md border border-black/15 bg-transparent px-1 py-0.5 dark:border-white/20 dark:bg-neutral-900"
            >
              {Array.from({ length: Math.min(20, l.offer.quantity) + 1 }, (_, i) => (
                <option key={i} value={i}>
                  {i === 0 ? "Remove" : i}
                </option>
              ))}
            </select>
            <Price value={l.offer.price * l.qty} className="w-20 text-right" />
          </li>
        ))}
      </ul>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-black/10 px-4 py-2.5 text-sm dark:border-white/15">
        <label className="flex items-center gap-2">
          <span className="text-black/60 dark:text-white/60">Shipping</span>
          <select
            value={method.code}
            onChange={(e) => props.onChoice(e.target.value)}
            className="rounded-md border border-black/15 bg-transparent px-1.5 py-0.5 dark:border-white/20 dark:bg-neutral-900"
          >
            {opts.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label} ({formatPrice(o.price)})
              </option>
            ))}
          </select>
        </label>
        <span>
          Subtotal <Price value={value + method.price} className="font-semibold" />
        </span>
      </footer>
      {value >= TRACKED_FROM && (
        <p className="px-4 pb-2 text-xs text-black/50 dark:text-white/50">Shipments over {formatPrice(TRACKED_FROM)} must be tracked.</p>
      )}
    </section>
  );
}

function Summary(props: {
  shipments: { seller: string; lines: CartLine[]; value: number }[];
  shipTo: string;
  choice: Record<string, string>;
  step: "cart" | "address";
  address: Address;
  setAddress: (a: Address) => void;
  error: string | null;
  onNext: () => void;
  onPay: (shipping: Record<string, Order["shipping"]>) => void | Promise<void>;
}) {
  const { address, setAddress } = props;
  return (
    <aside className="h-fit rounded-lg border border-black/10 p-4 text-sm lg:sticky lg:top-4 dark:border-white/15">
      <h2 className="mb-3 font-semibold">Summary</h2>
      <Totals {...props} />
      {props.step === "cart" ? (
        <button type="button" onClick={props.onNext} className="mt-4 w-full rounded-md bg-blue-600 py-2 font-medium text-white hover:bg-blue-700">
          Continue to checkout
        </button>
      ) : (
        <form
          className="mt-4 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            (e.currentTarget.querySelector("[data-pay]") as HTMLButtonElement | null)?.click();
          }}
        >
          <h3 className="font-medium">Ship to</h3>
          <input className={input} placeholder="Full name" value={address.name} onChange={(e) => setAddress({ ...address, name: e.target.value })} autoComplete="name" />
          <input className={input} placeholder="Street and number" value={address.line1} onChange={(e) => setAddress({ ...address, line1: e.target.value })} autoComplete="address-line1" />
          <input className={input} placeholder="Apartment, floor (optional)" value={address.line2} onChange={(e) => setAddress({ ...address, line2: e.target.value })} autoComplete="address-line2" />
          <div className="grid grid-cols-[6rem_1fr] gap-2">
            <input className={input} placeholder="Postcode" value={address.postcode} onChange={(e) => setAddress({ ...address, postcode: e.target.value })} autoComplete="postal-code" />
            <input className={input} placeholder="City" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} autoComplete="address-level2" />
          </div>
          <select className={input} value={address.country} onChange={(e) => setAddress({ ...address, country: e.target.value })} aria-label="Country">
            {COUNTRIES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          {props.error && <p className="text-xs text-rose-700 dark:text-rose-400">{props.error}</p>}
          <PayButton {...props} />
          <p className="text-xs text-black/50 dark:text-white/50">
            {LIVE ? "You pay on Stripe's secure page. Each seller gets their share once you confirm the cards arrived." : "Demo: no card is charged. Orders are created in this browser."}
          </p>
        </form>
      )}
    </aside>
  );
}

function useAllShipping(p: { shipments: { seller: string; lines: CartLine[]; value: number }[]; shipTo: string; choice: Record<string, string> }) {
  const state = useMarket();
  const out: Record<string, Order["shipping"]> = {};
  for (const s of p.shipments) {
    const { method } = shippingFor(state, s.seller, s.lines, s.value, p.shipTo, p.choice[s.seller]);
    out[s.seller] = { code: method.code, label: method.label, price: method.price, tracked: method.tracked };
  }
  return out;
}

function Totals(p: Parameters<typeof useAllShipping>[0]) {
  const shipping = useAllShipping(p);
  const items = round2(p.shipments.reduce((a, s) => a + s.value, 0));
  const ship = round2(Object.values(shipping).reduce((a, s) => a + s.price, 0));
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-1">
      <dt>Cards ({p.shipments.reduce((a, s) => a + s.lines.reduce((b, l) => b + l.qty, 0), 0)})</dt>
      <dd className="text-right">
        <Price value={items} />
      </dd>
      <dt>Shipping ({p.shipments.length})</dt>
      <dd className="text-right">
        <Price value={ship} />
      </dd>
      <dt className="mt-1 border-t border-black/10 pt-1 font-semibold dark:border-white/15">Total</dt>
      <dd className="mt-1 border-t border-black/10 pt-1 text-right font-semibold dark:border-white/15">
        <Price value={items + ship} />
      </dd>
    </dl>
  );
}

function PayButton(p: Parameters<typeof useAllShipping>[0] & { onPay: (s: Record<string, Order["shipping"]>) => void | Promise<void> }) {
  const shipping = useAllShipping(p);
  const total = p.shipments.reduce((a, s) => a + s.value, 0) + Object.values(shipping).reduce((a, s) => a + s.price, 0);
  return (
    <button data-pay type="button" onClick={() => p.onPay(shipping)} className="w-full rounded-md bg-blue-600 py-2 font-medium text-white hover:bg-blue-700">
      Pay {formatPrice(total)}
    </button>
  );
}
