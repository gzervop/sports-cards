"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ConditionBadge, DemoNote, Price } from "@/components/market/bits";
import { Loading } from "@/components/ui";
import { marketCardHref, type MarketSetIndex } from "@/lib/market/catalog";
import { formatPrice, round2, SELLER_FEE_RATE } from "@/lib/market/config";
import { CONDITIONS, GRADERS, GRADER_CODES } from "@/lib/market/conditions";
import { COUNTRIES } from "@/lib/market/countries";
import { priceGuide } from "@/lib/market/demo";
import { loadSet, loadSetList, type SetSummary } from "@/lib/market/load";
import { LIVE } from "@/lib/market/mode";
import { useVariantData } from "@/lib/market/offers";
import { addListing, removeListing, updateListing, updateProfile, useHydrated, useMarket } from "@/lib/market/store";
import { variantName, variantPrintRun, type Offer } from "@/lib/market/types";

const input = "w-full rounded-md border border-black/15 bg-transparent px-2.5 py-1.5 text-sm dark:border-white/20 dark:bg-neutral-900";
const label = "mb-1 block text-xs font-medium text-black/60 dark:text-white/60";

export function SellView() {
  const hydrated = useHydrated();
  const { account } = useMarket();
  if (!hydrated || account?.loading) return <Loading />;
  const header = (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Sell cards</h1>
      <p className="mb-4 text-sm text-black/60 dark:text-white/60">
        List a specific card and version. Buyers see your offer on the card&apos;s page, sorted by price.
      </p>
      <p className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href="/market/sell/bulk" className="rounded-md border border-black/15 px-3 py-1 font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
          Bulk list from a checklist
        </Link>
        <Link href="/market/dashboard" className="rounded-md border border-black/15 px-3 py-1 font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
          Seller dashboard
        </Link>
      </p>
    </>
  );
  if (LIVE && !account?.signedIn)
    return (
      <>
        {header}
        <p className="text-sm">
          <Link href="/signin?next=/market/sell" className="link">Sign in</Link> to start selling.
        </p>
      </>
    );
  const canList = !LIVE || account?.payouts === "active";
  return (
    <>
      {header}
      {LIVE ? <PayoutsBanner /> : <DemoNote className="mb-6" />}
      <div className="grid gap-10 lg:grid-cols-[1fr_18rem]">
        {canList ? <ListingForm /> : <div />}
        <ProfileForm />
      </div>
      <MyStock />
    </>
  );
}

function ListingForm() {
  const params = useSearchParams();
  const [sets, setSets] = useState<SetSummary[]>([]);
  const [setSlug, setSetSlug] = useState(params.get("set") ?? "");
  const [index, setIndex] = useState<MarketSetIndex | null>(null);
  const [cardId, setCardId] = useState<number | null>(Number(params.get("id")) || null);
  const [parallelId, setParallelId] = useState<number | null>(Number(params.get("v")) || null);
  const [query, setQuery] = useState("");
  const [created, setCreated] = useState<Offer | null>(null);

  useEffect(() => {
    loadSetList().then((s) => {
      setSets(s);
      setSetSlug((cur) => cur || s[0]?.slug || "");
    });
  }, []);
  useEffect(() => {
    if (!setSlug) return;
    let live = true;
    loadSet(setSlug).then((i) => live && setIndex(i));
    return () => {
      live = false;
    };
  }, [setSlug]);

  const matches = useMemo(() => {
    if (!index || query.trim().length < 2) return [];
    const terms = query.toLowerCase().split(/\s+/);
    return index.set.cards
      .filter((c) => terms.every((t) => `${c.p} ${c.n} ${index.subsets.get(c.s)?.name}`.toLowerCase().includes(t)))
      .slice(0, 25);
  }, [index, query]);

  const variant = index && cardId && index.set.slug === setSlug ? index.variant(cardId, parallelId) : null;

  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">1. Pick the card</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="set">
            Set
          </label>
          <select
            id="set"
            className={input}
            value={setSlug}
            onChange={(e) => {
              setSetSlug(e.target.value);
              setCardId(null);
              setParallelId(null);
            }}
          >
            {sets.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="relative">
          <label className={label} htmlFor="q">
            Player or card number
          </label>
          <input id="q" className={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Wembanyama or RA-CF" autoComplete="off" />
          {matches.length > 0 && (
            <ul className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-black/15 bg-white text-sm shadow-lg dark:border-white/20 dark:bg-neutral-900">
              {matches.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="w-full px-2.5 py-1.5 text-left hover:bg-black/5 dark:hover:bg-white/10"
                    onClick={() => {
                      setCardId(c.id);
                      setParallelId(null);
                      setQuery("");
                    }}
                  >
                    <span className="font-mono text-xs">#{c.n}</span> {c.p}
                    <span className="block text-xs text-black/50 dark:text-white/50">{index?.subsets.get(c.s)?.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {variant && index && (
        <div className="mt-4 rounded-lg border border-black/10 p-3 dark:border-white/15">
          <p className="text-sm font-medium">
            #{variant.card.n} {variant.card.p}{" "}
            <span className="font-normal text-black/60 dark:text-white/60">
              · {variant.subset.name} · {variant.set.name}
            </span>
          </p>
          <label className={`${label} mt-3`} htmlFor="variant">
            Version
          </label>
          <select id="variant" className={input} value={parallelId ?? 0} onChange={(e) => setParallelId(Number(e.target.value) || null)}>
            {index.variantsOf(variant.card.id).map((v) => {
              const pr = variantPrintRun(v);
              return (
                <option key={v.parallel?.id ?? 0} value={v.parallel?.id ?? 0}>
                  {variantName(v)}
                  {pr != null ? ` (${pr === 1 ? "1/1" : `/${pr}`})` : ""}
                </option>
              );
            })}
          </select>
        </div>
      )}

      {created ? (
        <div className="mt-6 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm dark:border-emerald-800 dark:bg-emerald-950/40">
          Listed at {formatPrice(created.price)}.{" "}
          <Link href={marketCardHref(created.setSlug, created.cardId, created.parallelId)} className="link font-medium">
            See it on the card page
          </Link>{" "}
          or{" "}
          <button type="button" className="link" onClick={() => setCreated(null)}>
            list another
          </button>
          .
        </div>
      ) : (
        variant && <OfferForm key={`${variant.card.id}:${parallelId}`} variant={variant} onCreated={setCreated} />
      )}
    </section>
  );
}

function OfferForm({ variant, onCreated }: { variant: NonNullable<ReturnType<MarketSetIndex["variant"]>>; onCreated: (o: Offer) => void }) {
  const printRun = variantPrintRun(variant);
  const data = useVariantData(variant);
  const guide = priceGuide(data?.offers ?? [], data?.history ?? []);
  const [graded, setGraded] = useState(false);
  const [condition, setCondition] = useState("NM");
  const [grader, setGrader] = useState("PSA");
  const [grade, setGrade] = useState(GRADERS.PSA[0]);
  const [cert, setCert] = useState("");
  const [serial, setSerial] = useState("");
  const [price, setPrice] = useState(guide.trend ? String(guide.trend) : "");
  const [quantity, setQuantity] = useState(1);
  const [comment, setComment] = useState("");
  /** url to show; value to save (a data URL in demo mode, a storage path when live). */
  const [photos, setPhotos] = useState<{ url: string; value: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unique = printRun != null || graded;
  const p = Number(price);

  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (!(p >= 0.02)) return setError("Enter a price of at least €0.02.");
        const s = Number(serial);
        if (printRun != null && printRun > 1 && serial && !(s >= 1 && s <= printRun)) return setError(`Serial must be between 1 and ${printRun}.`);
        setBusy(true);
        try {
          onCreated(
            await addListing({
              setSlug: variant.set.slug,
              cardId: variant.card.id,
              parallelId: variant.parallel?.id ?? null,
              condition: graded ? null : condition,
              grader: graded ? grader : null,
              grade: graded ? grade : null,
              serial: printRun === 1 ? 1 : serial ? s : null,
              price: round2(p),
              quantity: unique ? 1 : quantity,
              comment: [comment.trim(), graded && cert.trim() ? `Cert #${cert.trim()}` : ""].filter(Boolean).join(" · ") || null,
              photos: photos.map((x) => x.value),
            }),
          );
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <h2 className="mb-3 text-lg font-semibold">2. Describe your copy</h2>
        <div className="mb-3 inline-flex rounded-md border border-black/15 p-0.5 text-sm dark:border-white/20" role="radiogroup">
          {[false, true].map((g) => (
            <button key={String(g)} type="button" role="radio" aria-checked={graded === g} onClick={() => setGraded(g)} className={`rounded px-3 py-1 ${graded === g ? "bg-blue-600 text-white" : ""}`}>
              {g ? "Graded" : "Raw"}
            </button>
          ))}
        </div>
        {graded ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={label}>Grader</label>
              <select
                className={input}
                value={grader}
                onChange={(e) => {
                  setGrader(e.target.value);
                  setGrade(GRADERS[e.target.value][0]);
                }}
              >
                {GRADER_CODES.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label}>Grade</label>
              <select className={input} value={grade} onChange={(e) => setGrade(e.target.value)}>
                {GRADERS[grader].map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label}>Cert number</label>
              <input className={input} value={cert} onChange={(e) => setCert(e.target.value)} inputMode="numeric" />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Condition">
            {CONDITIONS.map((c) => (
              <button
                key={c.code}
                type="button"
                role="radio"
                aria-checked={condition === c.code}
                onClick={() => setCondition(c.code)}
                className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm ${condition === c.code ? "border-blue-600 ring-1 ring-blue-600" : "border-black/15 dark:border-white/20"}`}
              >
                <ConditionBadge offer={{ condition: c.code, grader: null, grade: null }} /> {c.label}
              </button>
            ))}
          </div>
        )}
        {printRun != null && printRun > 1 && (
          <div className="mt-3 w-40">
            <label className={label}>Serial number (of {printRun})</label>
            <input className={input} value={serial} onChange={(e) => setSerial(e.target.value)} inputMode="numeric" placeholder={`1–${printRun}`} />
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">3. Price and photos</h2>
        <div className="grid gap-3 sm:grid-cols-[10rem_7rem_1fr]">
          <div>
            <label className={label}>Price per card (€)</label>
            <input className={input} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" />
          </div>
          <div>
            <label className={label}>Quantity</label>
            <input className={input} type="number" min={1} max={99} value={unique ? 1 : quantity} disabled={unique} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))} />
          </div>
          <div className="text-xs text-black/60 dark:text-white/60 sm:pt-5">
            Trend <Price value={guide.trend} /> · cheapest offer <Price value={guide.from} />
            {p > 0 && (
              <span className="block">
                You receive {formatPrice(round2(p * (1 - SELLER_FEE_RATE)))} per card after the {SELLER_FEE_RATE * 100}% fee.
              </span>
            )}
          </div>
        </div>
        <div className="mt-3">
          <label className={label}>Comment for buyers</label>
          <input className={input} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={140} placeholder="e.g. Sharp corners, slightly off-center" />
        </div>
        <div className="mt-3">
          <label className={label}>Photos (front and back, up to 3){uploading && " · uploading…"}</label>
          <div className="flex flex-wrap items-center gap-2">
            {photos.map(({ url: src }, i) => (
              <button key={i} type="button" onClick={() => setPhotos(photos.filter((_, j) => j !== i))} title="Remove photo" className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Photo ${i + 1}`} className="h-24 w-[4.3rem] rounded object-cover ring-1 ring-black/10" />
                <span className="absolute top-0.5 right-0.5 rounded-full bg-black/60 px-1 text-xs text-white">×</span>
              </button>
            ))}
            {photos.length < 3 && (
              <label className="flex h-24 w-[4.3rem] cursor-pointer items-center justify-center rounded border border-dashed border-black/25 text-2xl text-black/40 dark:border-white/30 dark:text-white/40">
                +
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    setUploading(true);
                    try {
                      const data = await shrink(f);
                      setPhotos([...photos, LIVE ? await uploadPhoto(data) : { url: data, value: data }]);
                    } catch (err) {
                      setError((err as Error).message);
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
            )}
          </div>
        </div>
      </div>

      {photos.length > 0 && (
        <p className="text-xs text-black/50 dark:text-white/50">
          Photos must be of the card you&apos;re selling. By uploading them you let the site show them on this listing and on the card&apos;s catalog page.
        </p>
      )}
      {error && <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p>}
      <button disabled={busy || uploading} className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
        Put on sale
      </button>
    </form>
  );
}

async function uploadPhoto(data: string) {
  const r = await fetch("/api/market/photos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data }) });
  const body = await r.json();
  if (!r.ok) throw new Error(body.error ?? "Upload failed");
  return { url: body.url as string, value: body.path as string };
}

function PayoutsBanner() {
  const { account, profile } = useMarket();
  const params = useSearchParams();
  const err = params.get("payouts_error");
  if (account?.payouts === "active") return null;
  return (
    <div className="mb-6 rounded-lg border border-blue-300 bg-blue-50 p-4 text-sm dark:border-blue-800 dark:bg-blue-950/40">
      <p className="font-medium">Set up payouts to start selling</p>
      <p className="mt-1 text-black/70 dark:text-white/70">
        Buyers pay the marketplace, and your share goes to your bank once they confirm the cards arrived. Stripe handles the
        identity check and bank details.
        {account?.payouts === "pending" && " Your setup isn't finished yet."}
      </p>
      {!profile.country && <p className="mt-2 text-rose-700 dark:text-rose-400">First pick the country you ship from on the right.</p>}
      {err && <p className="mt-2 text-rose-700 dark:text-rose-400">{err}</p>}
      {profile.country && (
        <a href="/api/market/payouts/onboard" className="mt-3 inline-block rounded-md bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700">
          {account?.payouts === "pending" ? "Continue payout setup" : "Set up payouts"}
        </a>
      )}
    </div>
  );
}

/** Downscale a photo to a small JPEG data URL (stored in the browser, or uploaded when live). */
function shrink(file: File, max = 560): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function ProfileForm() {
  const { profile, account } = useMarket();
  const [error, setError] = useState<string | null>(null);
  const save = (patch: Parameters<typeof updateProfile>[0]) => updateProfile(patch).then(() => setError(null), (e: Error) => setError(e.message));
  return (
    <aside className="h-fit rounded-lg border border-black/10 p-4 text-sm dark:border-white/15">
      <h2 className="mb-3 font-semibold">Your seller profile</h2>
      <div className="space-y-2.5">
        <div>
          <label className={label}>Display name</label>
          <input className={input} defaultValue={profile.name} key={`n-${profile.name}`} onBlur={(e) => e.target.value !== profile.name && save({ name: e.target.value })} />
        </div>
        <div>
          <label className={label}>Ships from</label>
          <select
            className={input}
            value={profile.country}
            disabled={LIVE && account?.payouts !== "none"}
            onChange={(e) => save({ country: e.target.value })}
          >
            {!profile.country && <option value="">Pick a country</option>}
            {COUNTRIES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={label}>About</label>
          <textarea className={input} rows={3} defaultValue={profile.bio} key={`b-${profile.bio}`} onBlur={(e) => e.target.value !== profile.bio && save({ bio: e.target.value })} />
        </div>
        {error && <p className="text-xs text-rose-700 dark:text-rose-400">{error}</p>}
        <Link href={`/market/seller?u=${profile.handle}`} className="link text-xs">
          View your public profile
        </Link>
      </div>
    </aside>
  );
}

export function MyStock() {
  const { listings } = useMarket();
  return (
    <section className="mt-12">
      <h2 className="mb-3 text-lg font-semibold">Your stock ({listings.length})</h2>
      {listings.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">Nothing listed yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-black/10 text-black/60 dark:border-white/15 dark:text-white/60">
              <tr>
                <th className="py-2 pr-3 font-medium">Card</th>
                <th className="py-2 pr-3 font-medium">Condition</th>
                <th className="py-2 pr-3 font-medium">Price</th>
                <th className="py-2 pr-3 font-medium">Qty</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/10">
              {listings.map((o) => (
                <StockRow key={`${o.id}:${o.quantity}:${o.price}`} offer={o} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function StockRow({ offer: o }: { offer: Offer }) {
  const [index, setIndex] = useState<MarketSetIndex | null>(null);
  useEffect(() => {
    loadSet(o.setSlug).then(setIndex, () => {});
  }, [o.setSlug]);
  const v = index?.variant(o.cardId, o.parallelId);
  const num = "w-20 rounded-md border border-black/15 bg-transparent px-1.5 py-0.5 tabular-nums dark:border-white/20";
  return (
    <tr className={o.quantity === 0 ? "opacity-50" : ""}>
      <td className="py-1.5 pr-3">
        <Link href={marketCardHref(o.setSlug, o.cardId, o.parallelId)} className="link">
          {v ? `#${v.card.n} ${v.card.p} · ${variantName(v)}` : "…"}
        </Link>
        <div className="text-xs text-black/50 dark:text-white/50">{v?.set.name}</div>
      </td>
      <td className="py-1.5 pr-3">
        <ConditionBadge offer={o} />
      </td>
      <td className="py-1.5 pr-3">
        <input
          aria-label="Price"
          className={num}
          defaultValue={o.price}
          inputMode="decimal"
          onBlur={(e) => {
            const p = Number(e.target.value);
            if (p >= 0.02) updateListing(o.id, { price: round2(p) });
            else e.target.value = String(o.price);
          }}
        />
      </td>
      <td className="py-1.5 pr-3">
        {o.quantity === 0 ? (
          "Sold out"
        ) : (
          <input aria-label="Quantity" className={num} type="number" min={1} defaultValue={o.quantity} onBlur={(e) => updateListing(o.id, { quantity: Math.max(1, Number(e.target.value) || 1) })} />
        )}
      </td>
      <td className="py-1.5 text-right">
        <button type="button" className="link text-rose-700 dark:text-rose-400" onClick={() => removeListing(o.id)}>
          Remove
        </button>
      </td>
    </tr>
  );
}
