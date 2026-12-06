"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DemoNote, Price } from "@/components/market/bits";
import { Breadcrumbs, Loading } from "@/components/ui";
import { type BrowseIndex } from "@/lib/market/browse";
import { type MarketSetIndex } from "@/lib/market/catalog";
import { formatPrice, round2, SELLER_FEE_RATE } from "@/lib/market/config";
import { CONDITIONS, conditionInfo } from "@/lib/market/conditions";
import { demoOffers } from "@/lib/market/demo";
import { loadSet, loadSetList, type SetSummary } from "@/lib/market/load";
import { LIVE } from "@/lib/market/mode";
import { addListings, liveOffers, useHydrated, useMarket, type NewListing } from "@/lib/market/store";
import { variantPrintRun, type Variant } from "@/lib/market/types";

const input = "rounded-md border border-black/15 bg-transparent px-2 py-1 text-sm dark:border-white/20 dark:bg-neutral-900";
const label = "mb-1 block text-xs font-medium text-black/60 dark:text-white/60";

type Row = { qty: string; cond: string; price: string };

/** Lowest current offer per card id for one checklist section + version. */
function useLowest(variants: Variant[], setSlug: string, parallelId: number | null) {
  const market = useMarket();
  const demo = useMemo(() => {
    if (LIVE) return null;
    const out = new Map<number, number>();
    for (const v of variants) {
      const o = liveOffers(demoOffers(v), v.card.id, parallelId, market).filter((x) => !x.grader);
      if (o.length) out.set(v.card.id, o[0].price);
    }
    return out;
  }, [variants, parallelId, market]);
  const [live, setLive] = useState<{ key: string; data: Map<number, number> } | null>(null);
  const key = `${setSlug}:${parallelId ?? 0}`;
  useEffect(() => {
    if (!LIVE || !setSlug) return;
    let on = true;
    fetch(`/api/market/browse?set=${encodeURIComponent(setSlug)}`)
      .then((r) => r.json())
      .then((i: BrowseIndex) => {
        const data = new Map<number, number>();
        for (const r of i.rows) if (r[2] === (parallelId ?? 0)) data.set(r[1], r[9]);
        if (on) setLive({ key, data });
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [key, setSlug, parallelId]);
  return LIVE ? (live?.key === key ? live.data : null) : demo;
}

export function BulkView() {
  const hydrated = useHydrated();
  const { account } = useMarket();
  if (!hydrated || account?.loading) return <Loading />;
  const head = (
    <>
      <Breadcrumbs items={[{ href: "/market/sell", label: "Sell" }, { label: "Bulk listing" }]} />
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Bulk listing</h1>
      <p className="mb-4 text-sm text-black/60 dark:text-white/60">
        List many raw cards from one checklist at once: set a quantity on each card you have, adjust condition and price, and list them together.
        For graded or serial-numbered copies with photos, use the{" "}
        <Link href="/market/sell" className="link">
          single listing form
        </Link>
        .
      </p>
    </>
  );
  if (LIVE && !account?.signedIn)
    return (
      <>
        {head}
        <p className="text-sm">
          <Link href="/signin?next=/market/sell/bulk" className="link">
            Sign in
          </Link>{" "}
          to start selling.
        </p>
      </>
    );
  if (LIVE && account?.payouts !== "active")
    return (
      <>
        {head}
        <p className="text-sm">
          <Link href="/market/sell" className="link">
            Set up payouts
          </Link>{" "}
          before listing cards.
        </p>
      </>
    );
  return (
    <>
      {head}
      {!LIVE && <DemoNote className="mb-6" />}
      <BulkForm />
    </>
  );
}

function BulkForm() {
  const [sets, setSets] = useState<SetSummary[]>([]);
  const [setSlug, setSetSlug] = useState("");
  const [index, setIndex] = useState<MarketSetIndex | null>(null);
  const [subsetId, setSubsetId] = useState<number | null>(null);
  const [parallelId, setParallelId] = useState<number | null>(null);
  const [rows, setRows] = useState<Record<number, Row>>({});
  const [defCond, setDefCond] = useState("NM");
  const [pct, setPct] = useState("100");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    loadSetList().then((s) => {
      setSets(s);
      setSetSlug((cur) => cur || s[0]?.slug || "");
    });
  }, []);
  useEffect(() => {
    if (!setSlug) return;
    let on = true;
    loadSet(setSlug).then((i) => {
      if (!on) return;
      setIndex(i);
      setSubsetId(i.set.subsets[0]?.id ?? null);
      setParallelId(null);
      setRows({});
    });
    return () => {
      on = false;
    };
  }, [setSlug]);

  const subset = index && subsetId != null ? index.subsets.get(subsetId) : undefined;
  const variants = useMemo(() => {
    if (!index || !subset) return [];
    return index.set.cards.filter((c) => c.s === subset.id).map((c) => index.variant(c.id, parallelId)).filter((v): v is Variant => v != null);
  }, [index, subset, parallelId]);
  const lowest = useLowest(variants, setSlug, parallelId);

  const row = (id: number): Row => rows[id] ?? { qty: "", cond: defCond, price: "" };
  const patch = (id: number, p: Partial<Row>) => setRows((r) => ({ ...r, [id]: { ...row(id), ...p } }));

  /** Suggested price: lowest raw offer adjusted for condition, times the chosen percentage. */
  function suggest(cardId: number, cond: string) {
    const low = lowest?.get(cardId);
    if (low == null) return "";
    const f = conditionInfo(cond).factor / conditionInfo("NM").factor;
    return String(Math.max(0.02, round2(low * Math.min(1, f) * (Number(pct) / 100 || 1))));
  }
  function fillPrices(onlyEmpty: boolean) {
    setRows((r) => {
      const next = { ...r };
      for (const v of variants) {
        const cur = next[v.card.id] ?? { qty: "", cond: defCond, price: "" };
        if (onlyEmpty && cur.price) continue;
        const s = suggest(v.card.id, cur.cond);
        if (s) next[v.card.id] = { ...cur, price: s };
      }
      return next;
    });
  }
  function selectAll(qty: string) {
    setRows((r) => {
      const next = { ...r };
      for (const v of variants) next[v.card.id] = { ...(next[v.card.id] ?? { qty: "", cond: defCond, price: suggest(v.card.id, defCond) }), qty };
      return next;
    });
  }
  function applyCondition(cond: string) {
    setDefCond(cond);
    setRows((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { ...v, cond }])));
  }

  const chosen = variants
    .map((v) => ({ v, r: row(v.card.id) }))
    .filter(({ r }) => Number(r.qty) > 0);
  const problems = chosen.filter(({ r }) => !(Number(r.price) >= 0.02));
  const units = chosen.reduce((a, { r }) => a + Math.floor(Number(r.qty)), 0);
  const value = round2(chosen.reduce((a, { r }) => a + Math.floor(Number(r.qty)) * (Number(r.price) || 0), 0));

  async function submit() {
    setBusy(true);
    setMsg(null);
    try {
      const items: NewListing[] = chosen.map(({ v, r }) => ({
        setSlug,
        cardId: v.card.id,
        parallelId,
        condition: r.cond,
        grader: null,
        grade: null,
        serial: null,
        price: round2(Number(r.price)),
        quantity: Math.min(999, Math.floor(Number(r.qty))),
        comment: null,
        photos: [],
      }));
      let n = 0;
      for (let i = 0; i < items.length; i += 200) n += await addListings(items.slice(i, i + 200));
      setRows({});
      setMsg({ ok: true, text: `Listed ${n} ${n === 1 ? "card" : "cards"}.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className={label} htmlFor="b-set">
            Set
          </label>
          <select id="b-set" className={`${input} w-full`} value={setSlug} onChange={(e) => setSetSlug(e.target.value)}>
            {sets.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="b-subset">
            Checklist
          </label>
          <select
            id="b-subset"
            className={`${input} w-full`}
            value={subsetId ?? ""}
            onChange={(e) => {
              setSubsetId(Number(e.target.value));
              setParallelId(null);
              setRows({});
            }}
          >
            {index?.set.subsets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="b-version">
            Version
          </label>
          <select
            id="b-version"
            className={`${input} w-full`}
            value={parallelId ?? 0}
            onChange={(e) => {
              setParallelId(Number(e.target.value) || null);
              setRows({});
            }}
          >
            <option value={0}>Base{subset?.numberedTo ? ` (/${subset.numberedTo})` : ""}</option>
            {subset?.parallels.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.printRun ? ` (${p.printRun === 1 ? "1/1" : `/${p.printRun}`})` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-lg bg-black/[0.03] p-3 text-sm dark:bg-white/[0.04]">
        <label>
          <span className={label}>Condition for all</span>
          <select className={input} value={defCond} onChange={(e) => applyCondition(e.target.value)}>
            {CONDITIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} · {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={label}>Price at % of lowest offer</span>
          <input className={`${input} w-20`} type="number" min="10" max="300" value={pct} onChange={(e) => setPct(e.target.value)} />
        </label>
        <button type="button" className="rounded-md border border-black/15 px-3 py-1 font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10" onClick={() => fillPrices(false)}>
          Fill prices
        </button>
        <button type="button" className="rounded-md border border-black/15 px-3 py-1 font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10" onClick={() => selectAll("1")}>
          1 of every card
        </button>
        <button type="button" className="link" onClick={() => setRows({})}>
          Clear
        </button>
      </div>

      {!index || !lowest ? (
        <Loading />
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border border-black/10 dark:border-white/15">
          <table className="w-full text-left text-sm">
            <thead className="bg-black/[0.03] text-xs text-black/60 dark:bg-white/[0.04] dark:text-white/60">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Player</th>
                <th className="px-3 py-2 text-right">Lowest offer</th>
                <th className="px-3 py-2">Qty</th>
                <th className="px-3 py-2">Condition</th>
                <th className="px-3 py-2">Your price (€)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/10">
              {variants.map((v) => {
                const r = row(v.card.id);
                const on = Number(r.qty) > 0;
                return (
                  <tr key={v.card.id} className={on ? "bg-blue-50/60 dark:bg-blue-950/30" : ""}>
                    <td className="px-3 py-1.5 font-mono text-xs">{v.card.n}</td>
                    <td className="px-3 py-1.5">
                      {v.card.p}
                      {v.card.rc && <span className="ml-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">RC</span>}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <Price value={lowest.get(v.card.id)} />
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        aria-label={`Quantity of ${v.card.p}`}
                        className={`${input} w-16`}
                        type="number"
                        min="0"
                        max="999"
                        placeholder="0"
                        value={r.qty}
                        onChange={(e) => patch(v.card.id, { qty: e.target.value, price: r.price || (Number(e.target.value) > 0 ? suggest(v.card.id, r.cond) : "") })}
                      />
                    </td>
                    <td className="px-3 py-1.5">
                      <select aria-label={`Condition of ${v.card.p}`} className={input} value={r.cond} onChange={(e) => patch(v.card.id, { cond: e.target.value })}>
                        {CONDITIONS.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        aria-label={`Price of ${v.card.p}`}
                        className={`${input} w-24 ${on && !(Number(r.price) >= 0.02) ? "border-rose-500" : ""}`}
                        type="number"
                        min="0.02"
                        step="0.01"
                        value={r.price}
                        onChange={(e) => patch(v.card.id, { price: e.target.value })}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-3 border-t border-black/10 bg-white/95 py-3 text-sm backdrop-blur dark:border-white/15 dark:bg-neutral-950/95">
        <span>
          {chosen.length} {chosen.length === 1 ? "card" : "cards"} · {units} {units === 1 ? "copy" : "copies"} · {formatPrice(value)}
          <span className="text-black/55 dark:text-white/55">
            {" "}
            · you&apos;d receive {formatPrice(round2(value * (1 - SELLER_FEE_RATE)))} after the {Math.round(SELLER_FEE_RATE * 100)}% fee
          </span>
        </span>
        {problems.length > 0 && <span className="text-rose-600">{problems.length} without a price</span>}
        <button
          type="button"
          disabled={busy || !chosen.length || problems.length > 0}
          onClick={() => void submit()}
          className="ml-auto rounded-md bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? "Listing…" : `List ${chosen.length || ""} ${chosen.length === 1 ? "card" : "cards"}`}
        </button>
        {msg && (
          <p className={`w-full ${msg.ok ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600"}`} role="status">
            {msg.text}{" "}
            {msg.ok && (
              <Link href="/market/dashboard" className="link">
                See your stock
              </Link>
            )}
          </p>
        )}
      </div>
      {variants[0] && variantPrintRun(variants[0]) != null && (
        <p className="mt-1 text-xs text-black/50 dark:text-white/50">
          This version is serial-numbered. Buyers usually want the serial and photos, so the single listing form is the better fit.
        </p>
      )}
    </section>
  );
}
