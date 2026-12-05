"use client";

import Link from "next/link";
import { cartCount, useMarket } from "@/lib/market/store";

export function CartLink() {
  const n = cartCount(useMarket());
  return (
    <Link href="/market/cart" className="relative rounded-md px-2 py-1 text-sm hover:bg-black/5 dark:hover:bg-white/10" aria-label={`Cart, ${n} items`}>
      Cart
      {n > 0 && (
        <span className="ml-1 inline-block min-w-5 rounded-full bg-blue-600 px-1.5 text-center text-xs font-semibold text-white tabular-nums">{n}</span>
      )}
    </Link>
  );
}
