import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { MockCard } from "@/components/mock-card";
import { Badge, Breadcrumbs } from "@/components/ui";
import { getRarityGuide, printRunLabel } from "@/lib/catalog";
import { baseLook, FINISHES, isChromeSet, parallelLook, type Finish, type Look } from "@/lib/parallel-look";

export const metadata: Metadata = {
  title: "Rarity guide",
  description:
    "What base cards, parallels, inserts, short prints, serial numbers, 1/1s, autographs, relics and box exclusives are, with an illustration of every parallel finish.",
};

/** A typical flagship color ladder, in the order a checklist lists it (rarest last). */
const EXAMPLE_LADDER: { name: string; printRun: number | null; only?: string }[] = [
  { name: "Base", printRun: null },
  { name: "Night Vision", printRun: null, only: "Hobby box" },
  { name: "Bronze", printRun: null, only: "Hobby box" },
  { name: "Light Blue", printRun: null, only: "Mega box" },
  { name: "Lime Green", printRun: null, only: "Value box" },
  { name: "Pink", printRun: null, only: "Fat pack" },
  { name: "Turquoise", printRun: null },
  { name: "Gray", printRun: 250 },
  { name: "Yellow", printRun: 199 },
  { name: "Blue", printRun: 150 },
  { name: "Green", printRun: 99 },
  { name: "Purple", printRun: 75 },
  { name: "Gold", printRun: 50 },
  { name: "Orange", printRun: 25 },
  { name: "Black", printRun: 10 },
  { name: "Club Reserve", printRun: 10 },
  { name: "Gold Rainbow Foilboard", printRun: 1 },
];

/** A sample serial for the stamp: the 23rd card of the run, or 1/1. */
const serialFor = (printRun: number | null) =>
  printRun == null ? undefined : printRun === 1 ? "1/1" : `${String(Math.min(7, printRun)).padStart(String(printRun).length, "0")}/${printRun}`;

const PAPER_BASE: Look = { finish: "paper", color: "#f4f4f2" };

export default async function GuidePage() {
  const guide = await getRarityGuide();
  const finishExamples = new Map<Finish, string[]>();
  for (const name of guide.parallelNames) {
    const f = parallelLook(name).finish;
    finishExamples.set(f, [...(finishExamples.get(f) ?? []), name]);
  }

  return (
    <>
      <Breadcrumbs items={[{ href: "/", label: "Marketplace" }, { label: "Rarity guide" }]} />
      <h1 className="text-2xl font-semibold tracking-tight">Rarity guide</h1>
      <p className="mt-2 max-w-3xl text-black/70 dark:text-white/70">
        Every card in a checklist comes in several versions. They share the player, the photo and the card number, but
        differ in color, finish and how many were printed. This page explains the words you see in our parallel tables
        and shows roughly what each version looks like.
      </p>
      <p className="mt-3 max-w-3xl rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-100">
        The cards on this page are our own illustrations, not photos of real cards, so colors and patterns are
        approximate. Where a seller or licensed source has given us a real example, it replaces the drawing.
      </p>

      <nav className="mt-6 flex flex-wrap gap-2 text-sm">
        {[
          ["#ladder", "A color ladder"],
          ["#rarity", "How rare is rare?"],
          ["#concepts", "Card types"],
          ["#numbering", "Serial numbers and 1/1s"],
          ["#exclusives", "Box exclusives"],
          ["#finishes", "Every finish"],
          ["#catalog", "Ladders in our catalog"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full border border-black/10 px-3 py-1 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10">
            {label}
          </a>
        ))}
      </nav>

      <Section id="ladder" title="A color ladder, card by card">
        <p className="max-w-3xl">
          This is a typical flagship paper set. The base card comes first, then unnumbered color parallels (some only
          found in one kind of box), then serial-numbered colors that get rarer down the list, ending with a one-of-one.
          Tilt a real card and the foil ones shine; hover these to get the idea.
        </p>
        <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-5 lg:grid-cols-9">
          {EXAMPLE_LADDER.map((p) => (
            <figure key={p.name} className="text-xs">
              <MockCard
                look={p.name === "Base" ? PAPER_BASE : parallelLook(p.name)}
                serial={serialFor(p.printRun)}
                label={p.name}
                className="w-full"
                photo={guide.photos.get(p.name)}
              />
              <figcaption className="mt-1.5 leading-tight">
                <span className="font-medium">{p.name}</span>
                <br />
                <span className="text-black/60 dark:text-white/60">
                  {printRunLabel(p.printRun)}
                  {p.only && ` · ${p.only}`}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section id="rarity" title="How rare is rare?">
        <p className="max-w-3xl">
          Rarity comes from two things: how many copies exist (the print run) and how often they come out of packs (the
          odds). A rough ladder, from most to least common:
        </p>
        <ol className="mt-4 space-y-1.5 text-sm">
          {[
            ["Base", "Several in every pack. Tens of thousands of each card.", "100%"],
            ["Unnumbered parallels and inserts", "One every few packs to one per box. Print run not disclosed.", "80%"],
            ["Short prints and image variations", "Look like base (or close to it) but are seeded at long odds, e.g. 1:100 packs.", "62%"],
            ["Numbered /499 to /99", "Serial-numbered, a few hundred copies of each card.", "48%"],
            ["Numbered /75 to /25", "Gold, Orange and similar. A few per case.", "34%"],
            ["Numbered /10 to /2", "Black, Red and similar. A handful exist.", "20%"],
            ["1/1", "Exactly one copy: SuperFractor, Foilboard, printing plates.", "8%"],
          ].map(([tier, text, width]) => (
            <li key={tier} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
              <div className="w-72 shrink-0">
                <div className="h-7 rounded bg-gradient-to-r from-sky-500/70 to-amber-500/80" style={{ width }} />
              </div>
              <div>
                <span className="font-medium">{tier}.</span> <span className="text-black/70 dark:text-white/70">{text}</span>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 max-w-3xl text-sm text-black/70 dark:text-white/70">
          Odds like <strong>1:24</strong> mean one card from that group in every 24 packs on average, across the whole
          print run. They are per pack and per box format: hobby odds are usually better than retail odds for the same
          card. A player&apos;s popularity matters too: a /99 of a star rookie can be harder to find than a /25 of a
          veteran.
        </p>
      </Section>

      <Section id="concepts" title="Card types">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Concept id="base" title="Base" card={<MockCard look={PAPER_BASE} label="Base card" />}>
            The main checklist of a set, one card per player numbered 1 to 300 or so. Base cards are the most common
            version and the one every parallel is a copy of. RC marks a player&apos;s rookie card, the base card most
            collectors chase first.
          </Concept>
          <Concept
            id="parallel"
            title="Parallel"
            card={
              <div className="flex gap-1.5">
                <MockCard look={parallelLook("Gold")} serial="07/50" label="Gold parallel" className="w-20" />
                <MockCard look={parallelLook("Refractor", { chrome: true })} label="Refractor parallel" className="w-20" />
              </div>
            }
          >
            The same card as base, same photo and number, with a different color or finish: a gold border, a refractor
            shine, a foil pattern. Each parallel is a separate collectible with its own print run and price. A set&apos;s
            parallels form a &ldquo;color ladder&rdquo; from common to 1/1.
          </Concept>
          <Concept
            id="insert"
            title="Insert"
            card={<MockCard look={{ finish: "refractor", color: "#8a3fd1" }} kind="insert" label="Insert card" />}
          >
            A separate mini-set with its own design and numbering (e.g. &ldquo;Future Stars FS-12&rdquo;), mixed into
            packs at stated odds. Inserts often have their own parallels too.
          </Concept>
          <Concept
            id="short-print"
            title="Short print (SP, SSP) and image variations"
            card={
              <div className="flex gap-1.5">
                <MockCard look={PAPER_BASE} label="Base photo" className="w-20" />
                <MockCard look={PAPER_BASE} kind="variation" label="Image variation" className="w-20" />
              </div>
            }
          >
            A short print is printed in smaller numbers than base without being serial-numbered. Image variations are
            the common case: the same card number with a different photo (celebration, throwback uniform). SSP means
            super short print, rarer still. Check the code on the back to tell them apart.
          </Concept>
          <Concept
            id="autograph"
            title="Autographs"
            card={<MockCard look={{ finish: "refractor", color: "#c7ccd3" }} kind="auto" label="Autograph card" />}
          >
            Signed by the player. <strong>On-card</strong> autos are signed directly on the card;{" "}
            <strong>sticker</strong> autos are signed on a clear sticker that is applied later. Many autograph sets are
            serial-numbered and have their own color parallels.
          </Concept>
          <Concept
            id="relic"
            title="Relics (memorabilia)"
            card={<MockCard look={{ finish: "paper", color: "#1f2937" }} kind="relic" label="Relic card" />}
          >
            A piece of game-worn or event-used jersey, patch, bat or ball embedded in a window. Multi-color patches
            and logo pieces are worth more than a plain one-color swatch. Auto relics (RPA = rookie patch auto) combine
            both.
          </Concept>
        </div>
      </Section>

      <Section id="numbering" title="Serial numbers and 1/1s">
        <div className="flex flex-col gap-6 sm:flex-row">
          <MockCard look={parallelLook("Gold Refractor")} serial="007/250" label="Serial-numbered card" className="w-40" />
          <div className="max-w-2xl space-y-3">
            <p>
              A numbered parallel has its serial stamped in foil, usually on the back (sometimes on the front):{" "}
              <strong>007/250</strong> means this is copy 7 of 250. In our tables the print run is shown as{" "}
              <strong>/250</strong>; <strong>Unnumbered</strong> means no serial and no published print run.
            </p>
            <p>
              Collectors pay extra for a card whose serial matches the player&apos;s jersey number, and for the first
              (001) and last copy of a run.
            </p>
            <p>
              A <strong>1/1</strong> (one-of-one) is the only copy of that card in existence. Common 1/1s:
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-4">
          {(
            [
              ["SuperFractor", parallelLook("SuperFractor")],
              ["Gold Rainbow Foilboard", parallelLook("Gold Rainbow Foilboard")],
              ["Printing plate (cyan)", { finish: "plates", color: "#2cc7e0" }],
              ["Printing plate (magenta)", { finish: "plates", color: "#e0358f" }],
            ] as [string, Look][]
          ).map(([name, look]) => (
            <figure key={name} className="w-28 text-xs">
              <MockCard look={look} serial="1/1" label={name} className="w-full" photo={guide.photos.get(name)} />
              <figcaption className="mt-1.5 font-medium">{name}</figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section id="exclusives" title="Box exclusives">
        <p className="max-w-3xl">
          The same set is sold in several box formats, and some parallels and inserts are only packed in one of them.
          That is the <strong>Exclusive to</strong> column in our tables. An exclusive isn&apos;t automatically rare:
          retail exclusives can be plentiful. It just tells you where it can come from.
        </p>
        <dl className="mt-4 grid max-w-4xl gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {[
            ["Hobby box", "Sold by card shops and online. More hits per box (autos, relics) and better odds on numbered parallels."],
            ["Jumbo / HTA", "Hobby boxes with bigger packs. Often guarantee several autos or relics."],
            ["Breaker's Delight, Delight, FDI", "Hobby formats aimed at case breakers and distributors, with their own exclusives."],
            ["Mega box", "Retail box with a few bonus packs of exclusive parallels or inserts."],
            ["Value box / blaster, hanger, fat pack", "Smaller retail formats. Each usually has one exclusive color parallel."],
            ["Store and member exclusives", "Walmart, Fanatics, London Mega, members-only boxes: sold in one place only."],
          ].map(([term, text]) => (
            <div key={term}>
              <dt className="font-medium">{term}</dt>
              <dd className="text-black/70 dark:text-white/70">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 max-w-3xl text-sm text-black/70 dark:text-white/70">
          Rows marked <Badge tone="amber">research</Badge> come from release previews and collector research rather
          than the manufacturer&apos;s official checklist, so treat their print runs and exclusives as likely, not
          certain.
        </p>
      </Section>

      <Section id="finishes" title="Every finish">
        <p className="max-w-3xl">
          Parallel names are usually <em>color + finish</em>: &ldquo;Blue Wave Refractor&rdquo; is the wave finish in
          blue. In Chrome sets every color parallel is a refractor even if the name only says the color. Each swatch in
          a parallel table links here.
        </p>
        <div className="mt-4 grid gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          <Finish id="base" look={PAPER_BASE} title="Base (paper)" serial={undefined}>
            White or full-bleed photo on card stock, glossy or matte. No foil. (Chrome base cards are shown under Chrome
            below.)
          </Finish>
          {(Object.keys(FINISHES) as Finish[]).map((f) => {
            const info = FINISHES[f];
            const sampleName = info.examples[0];
            const look = f === "chrome" ? baseLook("Chrome") : f === "sapphire" ? baseLook("Sapphire") : parallelLook(sampleName, { chrome: true });
            const inCatalog = finishExamples.get(f) ?? [];
            return (
              <Finish
                key={f}
                id={`finish-${f}`}
                look={look}
                title={info.label}
                photo={guide.photos.get(sampleName)}
                variants={info.examples.slice(1).map((n) => parallelLook(n, { chrome: true }))}
              >
                {info.description}
                {inCatalog.length > 0 && (
                  <span className="mt-1 block text-xs text-black/55 dark:text-white/55">
                    In our catalog: {inCatalog.slice(0, 6).join(", ")}
                    {inCatalog.length > 6 && ` and ${inCatalog.length - 6} more`}
                  </span>
                )}
              </Finish>
            );
          })}
        </div>
      </Section>

      <Section id="catalog" title="Ladders in our catalog">
        {guide.ladders.length === 0 ? (
          <p className="text-sm text-black/60 dark:text-white/60">No parallels recorded yet.</p>
        ) : (
          <div className="space-y-8">
            {guide.ladders.map((l) => {
              const chrome = isChromeSet(l.setName);
              return (
                <div key={l.setSlug}>
                  <h3 className="font-medium">
                    <Link href={`/sets/${l.setSlug}/${l.subsetSlug}`} className="link">
                      {l.setName} · {l.subsetName}
                    </Link>{" "}
                    <span className="text-sm font-normal text-black/60 dark:text-white/60">
                      {l.parallels.length + 1} versions of every card
                    </span>
                  </h3>
                  <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
                    {[
                      { id: 0, name: "Base", printRun: l.baseNumberedTo, formats: [] as string[], look: baseLook(l.setName) },
                      ...l.parallels.map((p) => ({ ...p, look: parallelLook(p.name, { chrome }) })),
                    ].map((p) => (
                      <figure key={p.id} className="w-20 shrink-0 text-xs">
                        <MockCard
                          look={p.look}
                          serial={serialFor(p.printRun)}
                          label={p.name}
                          className="w-full"
                          photo={guide.photos.get(p.name)}
                        />
                        <figcaption className="mt-1.5 leading-tight">
                          <span className="font-medium">{p.name}</span>
                          <br />
                          <span className="text-black/60 dark:text-white/60">
                            {printRunLabel(p.printRun)}
                            {p.formats.length > 0 && ` · ${p.formats.join(", ")}`}
                          </span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-6">
      <h2 className="mb-3 text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Concept({ id, title, card, children }: { id: string; title: string; card: ReactNode; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-6 rounded-xl border border-black/10 p-4 target:ring-2 target:ring-amber-400 dark:border-white/15">
      <div className="flex h-44 items-center">{card}</div>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-black/70 dark:text-white/70">{children}</p>
    </div>
  );
}

function Finish({
  id,
  look,
  title,
  serial,
  photo,
  variants = [],
  children,
}: {
  id: string;
  look: Look;
  title: string;
  serial?: string;
  photo?: { url: string; credit: string | null } | null;
  variants?: Look[];
  children: ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-6 rounded-xl p-2 target:ring-2 target:ring-amber-400">
      <div className="flex items-end gap-1.5">
        <MockCard look={look} serial={serial} label={title} className="w-24" photo={photo} />
        {variants.slice(0, 2).map((v, i) => (
          <MockCard key={i} look={v} className="w-14" />
        ))}
      </div>
      <div className="mt-2 text-sm">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-black/70 dark:text-white/70">{children}</p>
      </div>
    </div>
  );
}
