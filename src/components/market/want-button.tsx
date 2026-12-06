"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/market/config";
import { CONDITIONS } from "@/lib/market/conditions";
import { LIVE } from "@/lib/market/mode";
import { removeWant, saveWant, useHydrated, useMarket } from "@/lib/market/store";
import type { Want } from "@/lib/market/types";
import { minConditionLabel, wantKey } from "@/lib/market/wants";

const input = "rounded-md border border-black/15 bg-transparent px-2 py-1 text-sm dark:border-white/20 dark:bg-neutral-900";

/** Price cap + condition floor fields, shared by the card page and the want list page. */
export function WantFields({
  maxPrice,
  minCondition,
  onChange,
}: {
  maxPrice: string;
  minCondition: string;
  onChange: (v: { maxPrice: string; minCondition: string }) => void;
}) {
  return (
    <>
      <label className="flex items-center gap-1.5">
        <span className="text-black/60 dark:text-white/60">Max €</span>
        <input
          type="number"
          inputMode="decimal"
          min="0.02"
          step="0.01"
          placeholder="any"
          className={`${input} w-24`}
          value={maxPrice}
          onChange={(e) => onChange({ maxPrice: e.target.value, minCondition })}
          aria-label="Maximum price"
        />
      </label>
      <select className={input} value={minCondition} onChange={(e) => onChange({ maxPrice, minCondition: e.target.value })} aria-label="Minimum condition">
        <option value="">Any condition</option>
        {CONDITIONS.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} ({c.label}) or better
          </option>
        ))}
        <option value="graded">Graded only</option>
      </select>
    </>
  );
}

export const parseMax = (s: string) => (s.trim() === "" ? null : Math.max(0.02, Number(s)) || null);

/** "Add to want list" on a card page; once added, shows the saved filters with edit/remove. */
export function WantButton({ want }: { want: Omit<Want, "maxPrice" | "minCondition" | "addedAt"> }) {
  const market = useMarket();
  const hydrated = useHydrated();
  const saved = market.wants.find((w) => wantKey(w) === wantKey(want));
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState({ maxPrice: "", minCondition: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!hydrated || (LIVE && market.account?.loading)) return null;

  const btn = "rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10";
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const edit = () => {
    setFields({ maxPrice: saved?.maxPrice != null ? String(saved.maxPrice) : "", minCondition: saved?.minCondition ?? "" });
    setOpen(true);
  };

  if (open)
    return (
      <form
        className="flex w-full flex-wrap items-center gap-2 rounded-md border border-black/10 p-2 text-sm dark:border-white/15"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() =>
            saveWant({ ...want, maxPrice: parseMax(fields.maxPrice), minCondition: fields.minCondition || null, addedAt: new Date().toISOString() }),
          );
        }}
      >
        <WantFields {...fields} onChange={setFields} />
        <button type="submit" disabled={busy} className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700 disabled:opacity-50">
          {saved ? "Save" : "Add to want list"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="link text-sm">
          Cancel
        </button>
        {error && <p className="w-full text-xs text-rose-600">{error}</p>}
      </form>
    );

  if (!saved)
    return (
      <button type="button" className={btn} onClick={edit}>
        ♡ Add to want list
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 rounded-md bg-rose-50 px-3 py-1.5 text-sm dark:bg-rose-950/40">
      <span className="font-medium">♥ On your want list</span>
      <span className="text-black/60 dark:text-white/60">
        {saved.maxPrice != null ? `up to ${formatPrice(saved.maxPrice)}` : "any price"} · {minConditionLabel(saved.minCondition)}
      </span>
      <button type="button" className="link" onClick={edit}>
        Edit
      </button>
      <button type="button" className="link" disabled={busy} onClick={() => void run(() => removeWant(want.cardId, want.parallelId))}>
        Remove
      </button>
      <Link href="/market/wants" className="link">
        View list
      </Link>
      {error && <span className="w-full text-xs text-rose-600">{error}</span>}
    </span>
  );
}
