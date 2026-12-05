"use client";

/**
 * Browser-only marketplace state for the demo: your profile, your listings, cart and orders,
 * saved in localStorage. When the backend exists this module is the seam to replace: the
 * same actions become API calls against the listings/cart_items/orders tables.
 */
import { useSyncExternalStore } from "react";
import { round2, SELLER_FEE_RATE } from "./config";
import type { Offer } from "./types";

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
  profile: Profile;
  listings: Offer[];
  cart: CartLine[];
  orders: Order[];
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
  sold: {},
};

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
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
    if (e.key !== KEY) return;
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
  return o;
}
export function refreshOrders() {
  const s = get();
  const orders = s.orders.map(advance);
  if (orders.some((o, i) => o !== s.orders[i])) save({ ...s, orders });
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

export function addListing(o: Omit<Offer, "id" | "seller" | "listedAt" | "demo">) {
  const s = get();
  const listing: Offer = { ...o, id: uid("u"), seller: s.profile.handle, listedAt: new Date().toISOString(), demo: false };
  save({ ...s, listings: [listing, ...s.listings] });
  return listing;
}
export function updateListing(id: string, patch: Partial<Pick<Offer, "price" | "quantity" | "comment">>) {
  const s = get();
  save({ ...s, listings: s.listings.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
}
export function removeListing(id: string) {
  const s = get();
  save({ ...s, listings: s.listings.filter((o) => o.id !== id), cart: s.cart.filter((l) => l.offer.id !== id) });
}

export function updateProfile(patch: Partial<Profile>) {
  const s = get();
  const handle = patch.handle ?? s.profile.handle;
  save({
    ...s,
    profile: { ...s.profile, ...patch },
    listings: s.listings.map((o) => ({ ...o, seller: handle })),
  });
}

// --- Cart ----------------------------------------------------------------------------

export function addToCart(line: CartLine) {
  const s = get();
  const existing = s.cart.find((l) => l.offer.id === line.offer.id);
  const cart = existing
    ? s.cart.map((l) => (l === existing ? { ...l, qty: Math.min(line.offer.quantity, l.qty + line.qty) } : l))
    : [...s.cart, { ...line, qty: Math.min(line.offer.quantity, line.qty) }];
  save({ ...s, cart });
}
export function setCartQty(offerId: string, qty: number) {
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
export function checkout(address: Address, shippingBySeller: Record<string, Order["shipping"]>) {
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

export function confirmDelivery(orderId: string) {
  const s = get();
  save({ ...s, orders: s.orders.map((o) => (o.id === orderId ? { ...o, status: "delivered", deliveredAt: new Date().toISOString() } : o)) });
}
export function rateOrder(orderId: string, rating: Omit<Rating, "at">) {
  const s = get();
  save({ ...s, orders: s.orders.map((o) => (o.id === orderId ? { ...o, rating: { ...rating, at: new Date().toISOString() } } : o)) });
}
export function cancelOrder(orderId: string) {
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
