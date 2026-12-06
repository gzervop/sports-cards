"use client";

/**
 * Browser-only marketplace state for the demo: your profile, your listings, cart and orders,
 * saved in localStorage. When the backend exists this module is the seam to replace: the
 * same actions become API calls against the listings/cart_items/orders tables.
 */
import { useSyncExternalStore } from "react";
import { autoReleaseDate, round2, SELLER_FEE_RATE } from "./config";
import { LIVE } from "./mode";
import type { Offer, Seller, Want } from "./types";
import { marketCardHref } from "./catalog";
import { DEMO_SELLERS } from "./demo";
import { loadSet } from "./load";
import { shippingOptions } from "./shipping";
import { variantName } from "./types";
import { wantKey } from "./wants";

export type Address = { name: string; line1: string; line2: string; city: string; postcode: string; country: string };
export type CartLine = { offer: Offer; qty: number; title: string; href: string };
export type OrderItem = CartLine;
export type Rating = { overall: number; description: number; packaging: number; comment: string; at: string };
export type OrderStatus = "paid" | "shipped" | "delivered" | "cancelled";
export type Order = {
  id: string;
  seller: string;
  buyer: string;
  items: OrderItem[];
  itemsTotal: number;
  shipping: { code: string; label: string; price: number; tracked: boolean };
  total: number;
  sellerFee: number;
  address: Address;
  status: OrderStatus;
  createdAt: string;
  shippedAt?: string;
  deliveredAt?: string;
  tracking?: string;
  rating?: Rating;
};
export type Profile = { handle: string; name: string; country: string; bio: string; address: Address | null };
export type MarketState = State;
type State = {
  v: 1;
  /** Live mode only: who is signed in and whether they can sell. */
  account?: { signedIn: boolean; payouts: "none" | "pending" | "active"; loading: boolean };
  /** Live mode only: profiles of sellers seen in offer lists. */
  sellers?: Record<string, Seller>;
  profile: Profile;
  listings: Offer[];
  cart: CartLine[];
  orders: Order[];
  /** Cards you're looking for, with a price cap and condition floor. */
  wants: Want[];
  /** Demo only: your listings a demo buyer has already bought from. */
  demoBought?: Record<string, true>;
  /** Units bought from demo offers, so their stock goes down. */
  sold: Record<string, number>;
};

const KEY = "sports-cards-market-v1";
const EMPTY: State = {
  v: 1,
  profile: { handle: "you", name: "You", country: "GR", bio: "", address: null },
  listings: [],
  cart: [],
  orders: [],
  wants: [],
  sold: {},
};

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  if (LIVE) {
    state = { ...EMPTY, account: { signedIn: false, payouts: "none", loading: true } };
    void refreshLive();
    return;
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...EMPTY, ...(JSON.parse(raw) as State) };
  } catch {
    state = EMPTY;
  }
  state = { ...state, orders: state.orders.map(advance) };
}

function save(next: State) {
  state = next;
  if (LIVE) {
    listeners.forEach((l) => l());
    return;
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (e) {
    // Most likely photos filled the ~5 MB quota.
    console.warn("Could not save marketplace data", e);
    throw new Error("Browser storage is full. Remove some photos or listings and try again.");
  } finally {
    listeners.forEach((l) => l());
  }
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (LIVE || e.key !== KEY) return;
    loaded = false;
    load();
    l();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useMarket() {
  return useSyncExternalStore(
    subscribe,
    () => (load(), state),
    () => EMPTY,
  );
}
/** True once the browser state has been read (false during prerender/hydration). */
export function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

const get = () => (load(), state);
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Demo sellers "ship" a minute after payment so the order timeline can be tried out. */
function advance(o: Order): Order {
  if (o.status === "paid" && o.seller !== get().profile.handle && Date.now() - Date.parse(o.createdAt) > 60_000) {
    return {
      ...o,
      status: "shipped",
      shippedAt: new Date(Date.parse(o.createdAt) + 60_000).toISOString(),
      tracking: o.shipping.tracked ? `RR${Math.floor(1e8 + Math.random() * 9e8)}GR` : undefined,
    };
  }
  // Demo buyers confirm arrival two minutes after you ship, and leave a rating.
  if (o.status === "shipped" && o.shippedAt && o.seller === get().profile.handle && DEMO_SELLERS.some((d) => d.handle === o.buyer) && Date.now() - Date.parse(o.shippedAt) > 120_000) {
    const at = new Date(Date.parse(o.shippedAt) + 120_000).toISOString();
    const stars = 4 + (hash(o.id) % 2);
    return { ...o, status: "delivered", deliveredAt: at, rating: { overall: stars, description: stars, packaging: 5, comment: stars === 5 ? "Fast and well packed, thanks!" : "All good.", at } };
  }
  if (o.status === "shipped" && o.shippedAt && autoReleaseDate(o.shippedAt).getTime() < Date.now()) {
    return { ...o, status: "delivered", deliveredAt: autoReleaseDate(o.shippedAt).toISOString() };
  }
  return o;
}
function demo_refreshOrders() {
  const s = get();
  const orders = s.orders.map(advance);
  if (orders.some((o, i) => o !== s.orders[i])) save({ ...s, orders });
  void demo_simulateBuyers();
}

const hash = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/**
 * Demo buyers: about two thirds of your listings get one copy bought a couple of minutes after
 * you list them, so selling, shipping and the dashboard can be tried out.
 */
let simulating = false;
async function demo_simulateBuyers() {
  if (LIVE || simulating) return;
  const due = get().listings.filter(
    (o) => o.quantity > 0 && !get().demoBought?.[o.id] && Date.now() - Date.parse(o.listedAt) > 120_000 && hash(o.id) % 3 !== 0,
  );
  if (!due.length) return;
  simulating = true;
  try {
    const made: Order[] = [];
    for (const o of due) {
      const v = (await loadSet(o.setSlug).catch(() => null))?.variant(o.cardId, o.parallelId);
      if (!v) continue;
      const s = get();
      const buyer = DEMO_SELLERS[hash(o.id) % DEMO_SELLERS.length];
      const ship = shippingOptions(s.profile.country || "GR", buyer.country, { value: o.price, items: 1, graded: o.grader ? 1 : 0 })[0];
      const createdAt = new Date(Date.parse(o.listedAt) + 120_000).toISOString();
      made.push({
        id: uid("o"),
        seller: s.profile.handle,
        buyer: buyer.handle,
        items: [{ offer: o, qty: 1, title: `${v.card.p}${v.card.n ? ` #${v.card.n}` : ""} · ${variantName(v)} (${v.set.name})`, href: marketCardHref(o.setSlug, o.cardId, o.parallelId) }],
        itemsTotal: o.price,
        shipping: { code: ship.code, label: ship.label, price: ship.price, tracked: ship.tracked },
        total: round2(o.price + ship.price),
        sellerFee: round2(o.price * SELLER_FEE_RATE),
        address: { name: buyer.name, line1: "1 Demo Street", line2: "", city: "Demo City", postcode: "00000", country: buyer.country },
        status: "paid",
        createdAt,
      });
    }
    if (!made.length) return;
    const s = get();
    const ids = new Set(made.map((m) => m.items[0].offer.id));
    save({
      ...s,
      orders: [...made, ...s.orders],
      demoBought: { ...s.demoBought, ...Object.fromEntries([...ids].map((id) => [id, true as const])) },
      listings: s.listings.map((o) => (ids.has(o.id) ? { ...o, quantity: o.quantity - 1 } : o)),
    });
  } finally {
    simulating = false;
  }
}

function demo_shipOrder(id: string, tracking: string) {
  const s = get();
  save({ ...s, orders: s.orders.map((o) => (o.id === id && o.status === "paid" ? { ...o, status: "shipped", shippedAt: new Date().toISOString(), tracking: tracking.trim() || undefined } : o)) });
}

// --- Offers --------------------------------------------------------------------------

/** Demo offers minus what was bought here, plus your own listings for the same variant. */
export function liveOffers(demo: Offer[], cardId: number, parallelId: number | null, s: State = get()) {
  const adjusted = demo.map((o) => (s.sold[o.id] ? { ...o, quantity: Math.max(0, o.quantity - s.sold[o.id]) } : o));
  const mine = s.listings.filter((o) => o.cardId === cardId && o.parallelId === parallelId);
  return [...adjusted, ...mine].filter((o) => o.quantity > 0).sort((a, b) => a.price - b.price);
}

/** Apply units bought in this browser to demo offers listed elsewhere (seller pages). */
export function withSold(offers: Offer[], s: State = get()) {
  return offers.map((o) => (s.sold[o.id] ? { ...o, quantity: Math.max(0, o.quantity - s.sold[o.id]) } : o)).filter((o) => o.quantity > 0);
}

function demo_addListing(o: Omit<Offer, "id" | "seller" | "listedAt" | "demo">) {
  const s = get();
  const listing: Offer = { ...o, id: uid("u"), seller: s.profile.handle, listedAt: new Date().toISOString(), demo: false };
  save({ ...s, listings: [listing, ...s.listings] });
  return listing;
}
function demo_updateListing(id: string, patch: Partial<Pick<Offer, "price" | "quantity" | "comment">>) {
  const s = get();
  save({ ...s, listings: s.listings.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
}
function demo_removeListing(id: string) {
  const s = get();
  save({ ...s, listings: s.listings.filter((o) => o.id !== id), cart: s.cart.filter((l) => l.offer.id !== id) });
}

function demo_updateProfile(patch: Partial<Profile>) {
  const s = get();
  const handle = patch.handle ?? s.profile.handle;
  save({
    ...s,
    profile: { ...s.profile, ...patch },
    listings: s.listings.map((o) => ({ ...o, seller: handle })),
  });
}

// --- Want list ---------------------------------------------------------------------

function demo_saveWant(w: Want) {
  const s = get();
  const k = wantKey(w);
  const exists = s.wants.some((x) => wantKey(x) === k);
  save({ ...s, wants: exists ? s.wants.map((x) => (wantKey(x) === k ? { ...w, addedAt: x.addedAt } : x)) : [w, ...s.wants] });
}
function demo_removeWant(cardId: number, parallelId: number | null) {
  const s = get();
  const k = wantKey({ cardId, parallelId });
  save({ ...s, wants: s.wants.filter((x) => wantKey(x) !== k) });
}

// --- Cart ----------------------------------------------------------------------------

function demo_addToCart(line: CartLine) {
  const s = get();
  const existing = s.cart.find((l) => l.offer.id === line.offer.id);
  const cart = existing
    ? s.cart.map((l) => (l === existing ? { ...l, qty: Math.min(line.offer.quantity, l.qty + line.qty) } : l))
    : [...s.cart, { ...line, qty: Math.min(line.offer.quantity, line.qty) }];
  save({ ...s, cart });
}
function demo_setCartQty(offerId: string, qty: number) {
  const s = get();
  save({
    ...s,
    cart: qty <= 0 ? s.cart.filter((l) => l.offer.id !== offerId) : s.cart.map((l) => (l.offer.id === offerId ? { ...l, qty: Math.min(l.offer.quantity, qty) } : l)),
  });
}
export const cartCount = (s: State) => s.cart.reduce((a, l) => a + l.qty, 0);

/**
 * Pay for the cart: one order per seller, like a real checkout would create. Payment is
 * simulated; with a payments provider this is where the payment intent gets confirmed.
 */
function demo_checkout(address: Address, shippingBySeller: Record<string, Order["shipping"]>) {
  const s = get();
  const bySeller = Map.groupBy(s.cart, (l) => l.offer.seller);
  const now = new Date().toISOString();
  const orders: Order[] = [...bySeller].map(([seller, items]) => {
    const itemsTotal = round2(items.reduce((a, l) => a + l.offer.price * l.qty, 0));
    const shipping = shippingBySeller[seller];
    return {
      id: uid("o"),
      seller,
      buyer: s.profile.handle,
      items,
      itemsTotal,
      shipping,
      total: round2(itemsTotal + shipping.price),
      sellerFee: round2(itemsTotal * SELLER_FEE_RATE),
      address,
      status: "paid",
      createdAt: now,
    };
  });
  const sold = { ...s.sold };
  let listings = s.listings;
  for (const l of s.cart) {
    if (l.offer.demo) sold[l.offer.id] = (sold[l.offer.id] ?? 0) + l.qty;
    else listings = listings.map((o) => (o.id === l.offer.id ? { ...o, quantity: o.quantity - l.qty } : o));
  }
  save({ ...s, cart: [], orders: [...orders, ...s.orders], sold, listings, profile: { ...s.profile, address } });
  return orders;
}

function demo_confirmDelivery(orderId: string) {
  const s = get();
  save({ ...s, orders: s.orders.map((o) => (o.id === orderId ? { ...o, status: "delivered", deliveredAt: new Date().toISOString() } : o)) });
}
function demo_rateOrder(orderId: string, rating: Omit<Rating, "at">) {
  const s = get();
  save({ ...s, orders: s.orders.map((o) => (o.id === orderId ? { ...o, rating: { ...rating, at: new Date().toISOString() } } : o)) });
}
function demo_cancelOrder(orderId: string) {
  const s = get();
  const order = s.orders.find((o) => o.id === orderId);
  if (!order || order.status !== "paid") return;
  const sold = { ...s.sold };
  let listings = s.listings;
  for (const l of order.items) {
    if (l.offer.demo) sold[l.offer.id] = Math.max(0, (sold[l.offer.id] ?? 0) - l.qty);
    else listings = listings.map((o) => (o.id === l.offer.id ? { ...o, quantity: o.quantity + l.qty } : o));
  }
  save({ ...s, sold, listings, orders: s.orders.map((o) => (o.id === orderId ? { ...o, status: "cancelled" } : o)) });
}

// --- Live mode: the same actions against the API ----------------------------------------

async function api<T = unknown>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const r = await fetch(path, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: init?.body ? { "content-type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && typeof window !== "undefined") {
    // Full navigation on purpose: the sign-in page reads the session fresh.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/signin?next=${encodeURIComponent(location.pathname + location.search)}`;
  }
  if (!r.ok) throw new Error((data as { error?: string }).error ?? `HTTP ${r.status}`);
  return data as T;
}

type Me = {
  signedIn: boolean;
  payouts?: "none" | "pending" | "active";
  profile?: Profile;
  listings?: Offer[];
  cart?: CartLine[];
  orders?: Order[];
  wants?: Want[];
};

export async function refreshLive() {
  const q = typeof window !== "undefined" && new URLSearchParams(location.search).has("payouts") ? "?payouts=1" : "";
  try {
    const me = await api<Me>(`/api/market/me${q}`);
    save({
      ...state,
      account: { signedIn: me.signedIn, payouts: me.payouts ?? "none", loading: false },
      profile: me.profile ? { ...me.profile, address: state.profile.address } : EMPTY.profile,
      listings: me.listings ?? [],
      cart: me.cart ?? [],
      orders: me.orders ?? [],
      wants: me.wants ?? [],
    });
  } catch (e) {
    console.warn("Could not load your account", e);
    save({ ...state, account: { signedIn: false, payouts: "none", loading: false } });
  }
}

const inflight = new Set<string>();
/** Fetch a seller's public profile once; offer lists re-render when it arrives. */
export function requestSeller(handle: string) {
  if (!LIVE || inflight.has(handle) || state.sellers?.[handle]) return;
  inflight.add(handle);
  api<{ seller: Seller }>(`/api/market/sellers/${encodeURIComponent(handle)}?brief=1`)
    .then(({ seller }) => save({ ...state, sellers: { ...state.sellers, [handle]: seller } }))
    .catch(() => {})
    .finally(() => inflight.delete(handle));
}

function live<A extends unknown[]>(fn: (...a: A) => Promise<unknown>) {
  return async (...a: A) => {
    await fn(...a);
    await refreshLive();
  };
}

export type NewListing = Omit<Offer, "id" | "seller" | "listedAt" | "demo">;

export async function addListing(o: NewListing): Promise<Offer> {
  if (!LIVE) return demo_addListing(o);
  const { id } = await api<{ id: string }>("/api/market/listings", { body: o });
  await refreshLive();
  return { ...o, id, seller: state.profile.handle, listedAt: new Date().toISOString(), demo: false };
}
/** List many raw cards at once (bulk listing from a checklist). */
export async function addListings(items: NewListing[]): Promise<number> {
  if (!LIVE) {
    const s = get();
    const now = new Date().toISOString();
    const made: Offer[] = items.map((o) => ({ ...o, id: uid("u"), seller: s.profile.handle, listedAt: now, demo: false }));
    save({ ...s, listings: [...made, ...s.listings] });
    return made.length;
  }
  const { ids } = await api<{ ids: string[] }>("/api/market/listings/bulk", { body: { items } });
  await refreshLive();
  return ids.length;
}
export const updateListing = (id: string, patch: Partial<Pick<Offer, "price" | "quantity" | "comment">>) =>
  LIVE ? live(() => api(`/api/market/listings/${id}`, { method: "PATCH", body: patch }))() : Promise.resolve(demo_updateListing(id, patch));
export const removeListing = (id: string) =>
  LIVE ? live(() => api(`/api/market/listings/${id}`, { method: "DELETE" }))() : Promise.resolve(demo_removeListing(id));
export const updateProfile = (patch: Partial<Profile>) => {
  if (!LIVE) return Promise.resolve(demo_updateProfile(patch));
  save({ ...state, profile: { ...state.profile, ...patch } });
  return live(() => api("/api/market/me", { method: "PATCH", body: patch }))();
};
export const addToCart = (line: CartLine) =>
  LIVE ? live(() => api("/api/market/cart", { body: { listingId: line.offer.id, qty: line.qty } }))() : Promise.resolve(demo_addToCart(line));
/** Add a card to the want list, or update its price cap and condition floor. */
export const saveWant = (w: Want) =>
  LIVE
    ? live(() => api("/api/market/wants", { body: { cardId: w.cardId, parallelId: w.parallelId, maxPrice: w.maxPrice, minCondition: w.minCondition } }))()
    : Promise.resolve(demo_saveWant(w));
export const removeWant = (cardId: number, parallelId: number | null) =>
  LIVE
    ? live(() => api(`/api/market/wants?card=${cardId}${parallelId ? `&v=${parallelId}` : ""}`, { method: "DELETE" }))()
    : Promise.resolve(demo_removeWant(cardId, parallelId));
/** Add several offers to the cart at once (e.g. every best match from the want list). */
export async function addManyToCart(lines: CartLine[]) {
  if (!LIVE) return lines.forEach(demo_addToCart);
  for (const l of lines) await api("/api/market/cart", { body: { listingId: l.offer.id, qty: l.qty } });
  await refreshLive();
}
export const setCartQty = (offerId: string, qty: number) =>
  LIVE ? live(() => api("/api/market/cart", { method: "PATCH", body: { listingId: offerId, qty } }))() : Promise.resolve(demo_setCartQty(offerId, qty));

/**
 * Pay for the cart. Demo: orders are created here. Live: the server holds the stock and returns
 * a Stripe Checkout URL to send the buyer to.
 */
export async function checkout(address: Address, shippingBySeller: Record<string, Order["shipping"]>): Promise<{ redirect: string }> {
  if (!LIVE) {
    demo_checkout(address, shippingBySeller);
    return { redirect: "/market/orders?placed=1" };
  }
  save({ ...state, profile: { ...state.profile, address } });
  const methods = Object.fromEntries(Object.entries(shippingBySeller).map(([k, v]) => [k, v.code]));
  const { url } = await api<{ url: string }>("/api/market/checkout", { body: { address, methods } });
  return { redirect: url };
}

const orderAction = (id: string, body: Record<string, unknown>) => live(() => api(`/api/market/orders/${id}`, { body }))();
export const confirmDelivery = (id: string) => (LIVE ? orderAction(id, { action: "deliver" }) : Promise.resolve(demo_confirmDelivery(id)));
export const rateOrder = (id: string, rating: Omit<Rating, "at">) => (LIVE ? orderAction(id, { action: "rate", rating }) : Promise.resolve(demo_rateOrder(id, rating)));
export const cancelOrder = (id: string) => (LIVE ? orderAction(id, { action: "cancel" }) : Promise.resolve(demo_cancelOrder(id)));
/** The seller marks an order shipped. */
export const shipOrder = (id: string, tracking: string) => (LIVE ? orderAction(id, { action: "ship", tracking }) : Promise.resolve(demo_shipOrder(id, tracking)));
export const refreshOrders = () => (LIVE ? refreshLive() : Promise.resolve(demo_refreshOrders()));
