"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Offer } from "@/lib/market/types";
import { ConditionBadge, Price, SellerTag } from "./bits";

type Row = { offer: Offer; title: string; setName: string; href: string };

/** Live mode: newest real listings. */
export function LiveHome() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    fetch("/api/market/recent")
      .then((r) => r.json())
      .then(setRows, () => setRows([]));
  }, []);
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">Newly listed</h2>
      {!rows ? (
        <p className="text-sm text-black/50 dark:text-white/50">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">
          No listings yet. <Link href="/market/sell" className="link">Be the first to sell a card</Link>.
        </p>
      ) : (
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
      )}
    </section>
  );
}
