/**
 * Load set JSON files (the importer's output format) into Postgres.
 *
 *   npm run db:seed                 # every data/sets/*.json
 *   npm run db:seed -- path/to.json # specific files
 *
 * Each set is replaced as a whole inside one transaction (delete by slug, then insert), so
 * re-running is safe. Players and teams are shared across sets and upserted by slug.
 *
 * Card images come from data/images/<set id>.json when it exists (see ImageFile below). They are
 * kept apart from the set file so re-running the importer never drops them.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { config } from "dotenv";
config({ path: [".env.local", ".env"] });

import path from "node:path";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as s from "../src/db/schema";
import { slugify } from "../src/lib/slug";

type SubsetType = (typeof s.subsetType.enumValues)[number];

interface SetFile {
  id: string;
  manufacturer: string;
  brand: string;
  name: string;
  sport: string;
  league: string;
  season: string;
  release_date: string | null;
  release_notes?: string | null;
  sources?: string[];
  data_status?: string | null;
  totals?: { cards_reported?: number | null; base?: number | null };
  formats: {
    code: string;
    name: string;
    packs_per_box: number | null;
    cards_per_pack: number | null;
    boxes_per_case: number | null;
    guaranteed: string | null;
    msrp_usd: number | null;
  }[];
  subsets: {
    name: string;
    type: SubsetType;
    card_count: number | null;
    base_numbered_to?: number | null;
    hobby_odds?: string | null;
    notes?: string | null;
    exclusive_to_formats?: string[];
    research_match?: string | null;
    parallels: {
      name: string;
      print_run: number | null;
      hobby_odds?: string | null;
      notes?: string | null;
      source?: string;
      exclusive_to_formats?: string[];
    }[];
    cards: {
      card_number: string;
      player: string;
      team: string | null;
      rookie: boolean;
      multi_player?: boolean;
      notes?: string | null;
    }[];
  }[];
  import_warnings?: string[];
}

/** data/images/<set id>.json: pictures for cards of one set, matched by subset name + card number. */
interface ImageFile {
  set: string;
  images: {
    subset: string;
    card_number: string;
    /** Parallel name as in the set file; omit for the base card. */
    parallel?: string | null;
    side?: "front" | "back";
    url: string;
    thumb_url?: string | null;
    width?: number | null;
    height?: number | null;
    source: "official" | "licensed" | "seller" | "user";
    credit?: string | null;
    license?: string | null;
  }[];
}

const DATA_DIR = path.join(process.cwd(), "data", "sets");
const IMAGE_DIR = path.join(process.cwd(), "data", "images");
const CHUNK = 1000;

function chunks<T>(rows: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

const splitNames = (v: string | null | undefined) =>
  (v ?? "").split(" / ").map((x) => x.trim()).filter(Boolean);

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  const client = postgres(url, { max: 1, onnotice: () => {} });
  const db = drizzle(client);

  const args = process.argv.slice(2);
  const files = args.length
    ? args
    : readdirSync(DATA_DIR)
        .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
        .sort()
        .map((f) => path.join(DATA_DIR, f));

  for (const file of files) {
    const data: SetFile = JSON.parse(readFileSync(file, "utf8"));
    const started = Date.now();
    let cardTotal = 0;
    let parallelTotal = 0;
    let imageTotal = 0;
    const imageWarnings: string[] = [];

    await db.transaction(async (tx) => {
      // Manufacturer + brand
      const mSlug = slugify(data.manufacturer.replace(/\s*\(.*\)$/, ""));
      const [m] = await tx
        .insert(s.manufacturers)
        .values({ slug: mSlug, name: data.manufacturer })
        .onConflictDoUpdate({ target: s.manufacturers.slug, set: { name: data.manufacturer } })
        .returning();
      const [b] = await tx
        .insert(s.brands)
        .values({ manufacturerId: m.id, slug: slugify(data.brand), name: data.brand })
        .onConflictDoUpdate({ target: s.brands.slug, set: { name: data.brand } })
        .returning();

      // Replace the set
      await tx.delete(s.sets).where(eq(s.sets.slug, data.id));
      const [set] = await tx
        .insert(s.sets)
        .values({
          slug: data.id,
          name: data.name,
          brandId: b.id,
          sport: data.sport,
          league: data.league,
          season: data.season,
          releaseDate: data.release_date || null,
          releaseNotes: data.release_notes ?? null,
          dataStatus: data.data_status ?? null,
          sources: data.sources ?? [],
          importWarnings: data.import_warnings ?? [],
          cardsReported: data.totals?.cards_reported ?? null,
          baseCount: data.totals?.base ?? null,
        })
        .returning();

      // Box formats
      const formatIds = new Map<string, number>();
      if (data.formats.length) {
        const rows = await tx
          .insert(s.boxFormats)
          .values(
            data.formats.map((f, i) => ({
              setId: set.id,
              code: f.code,
              name: f.name,
              packsPerBox: f.packs_per_box,
              cardsPerPack: f.cards_per_pack,
              boxesPerCase: f.boxes_per_case,
              guaranteed: f.guaranteed,
              msrpUsd: f.msrp_usd == null ? null : String(f.msrp_usd),
              sortOrder: i,
            })),
          )
          .returning({ id: s.boxFormats.id, code: s.boxFormats.code });
        rows.forEach((r) => formatIds.set(r.code, r.id));
      }
      const fmt = (code: string) => {
        const id = formatIds.get(code);
        if (id == null) throw new Error(`${data.id}: unknown box format "${code}"`);
        return id;
      };

      // Teams and players used anywhere in this set
      const teamNames = new Set<string>();
      const playerNames = new Map<string, string>(); // slug -> name
      for (const sub of data.subsets)
        for (const c of sub.cards) {
          splitNames(c.team).forEach((t) => teamNames.add(t));
          splitNames(c.player).forEach((p) => playerNames.set(slugify(p), p));
        }
      const teamIds = new Map<string, number>();
      for (const part of chunks([...teamNames])) {
        const rows = await tx
          .insert(s.teams)
          .values(part.map((name) => ({ league: data.league, name, slug: slugify(name) })))
          .onConflictDoUpdate({ target: [s.teams.league, s.teams.slug], set: { league: data.league } })
          .returning({ id: s.teams.id, name: s.teams.name });
        rows.forEach((r) => teamIds.set(r.name, r.id));
      }
      const playerIds = new Map<string, number>();
      for (const part of chunks([...playerNames.entries()])) {
        await tx
          .insert(s.players)
          .values(part.map(([slug, name]) => ({ slug, name })))
          .onConflictDoNothing({ target: s.players.slug });
        const rows = await tx
          .select({ id: s.players.id, slug: s.players.slug })
          .from(s.players)
          .where(inArray(s.players.slug, part.map(([slug]) => slug)));
        rows.forEach((r) => playerIds.set(r.slug, r.id));
      }

      // Ids by subset slug, for matching images afterwards
      const cardIds = new Map<string, number>(); // "<subset slug>|<card number>" -> card id
      const parallelIds = new Map<string, number>(); // "<subset slug>|<parallel name>" -> parallel id

      // Subsets, parallels, cards
      for (const [i, sub] of data.subsets.entries()) {
        const [subset] = await tx
          .insert(s.subsets)
          .values({
            setId: set.id,
            slug: slugify(sub.name),
            name: sub.name,
            type: sub.type,
            cardCount: sub.card_count ?? sub.cards.length,
            numberedTo: sub.base_numbered_to ?? null,
            hobbyOdds: sub.hobby_odds ?? null,
            notes: sub.notes ?? null,
            researchMatch: sub.research_match ?? null,
            sortOrder: i,
          })
          .returning();

        if (sub.exclusive_to_formats?.length)
          await tx
            .insert(s.subsetFormats)
            .values(sub.exclusive_to_formats.map((code) => ({ subsetId: subset.id, boxFormatId: fmt(code) })));

        if (sub.parallels.length) {
          const pRows = await tx
            .insert(s.parallels)
            .values(
              sub.parallels.map((p, j) => ({
                subsetId: subset.id,
                name: p.name,
                printRun: p.print_run,
                hobbyOdds: p.hobby_odds ?? null,
                notes: p.notes ?? null,
                source: p.source ?? "official",
                sortOrder: j,
              })),
            )
            .returning({ id: s.parallels.id });
          const links = sub.parallels.flatMap((p, j) =>
            (p.exclusive_to_formats ?? []).map((code) => ({ parallelId: pRows[j].id, boxFormatId: fmt(code) })),
          );
          if (links.length) await tx.insert(s.parallelFormats).values(links);
          sub.parallels.forEach((p, j) => parallelIds.set(`${subset.slug}|${p.name}`, pRows[j].id));
          parallelTotal += pRows.length;
        }

        for (const [k, part] of chunks(sub.cards).entries()) {
          const cRows = await tx
            .insert(s.cards)
            .values(
              part.map((c, j) => ({
                subsetId: subset.id,
                cardNumber: c.card_number ?? "",
                playerLabel: c.player,
                teamLabel: c.team || null,
                rookie: !!c.rookie,
                multiPlayer: !!c.multi_player,
                notes: c.notes || null,
                sortOrder: k * CHUNK + j,
              })),
            )
            .returning({ id: s.cards.id });
          const cp = part.flatMap((c, j) => {
            const ps = splitNames(c.player);
            const ts = splitNames(c.team);
            const seen = new Set<number>();
            return ps.flatMap((name, pos) => {
              const playerId = playerIds.get(slugify(name))!;
              if (seen.has(playerId)) return [];
              seen.add(playerId);
              // One team for all players, or one team per player.
              const team = ts.length === ps.length ? ts[pos] : ts.length === 1 ? ts[0] : undefined;
              return [{ cardId: cRows[j].id, playerId, teamId: team ? teamIds.get(team) ?? null : null, position: pos }];
            });
          });
          if (cp.length) await tx.insert(s.cardPlayers).values(cp);
          part.forEach((c, j) => {
            const key = `${subset.slug}|${c.card_number ?? ""}`;
            if (!cardIds.has(key)) cardIds.set(key, cRows[j].id);
          });
          cardTotal += cRows.length;
        }
      }

      // Images
      const imageFile = path.join(IMAGE_DIR, `${data.id}.json`);
      if (existsSync(imageFile)) {
        const imgs: ImageFile = JSON.parse(readFileSync(imageFile, "utf8"));
        const rows = imgs.images.flatMap((img) => {
          const subsetSlug = slugify(img.subset);
          const cardId = cardIds.get(`${subsetSlug}|${img.card_number}`);
          const parallelId = img.parallel ? parallelIds.get(`${subsetSlug}|${img.parallel}`) : null;
          if (cardId == null || parallelId === undefined) {
            imageWarnings.push(`no match for ${img.subset} #${img.card_number}${img.parallel ? ` (${img.parallel})` : ""}`);
            return [];
          }
          return [
            {
              cardId,
              parallelId,
              side: img.side ?? "front",
              url: img.url,
              thumbUrl: img.thumb_url ?? null,
              width: img.width ?? null,
              height: img.height ?? null,
              source: img.source,
              credit: img.credit ?? null,
              license: img.license ?? null,
            },
          ];
        });
        for (const part of chunks(rows))
          await tx
            .insert(s.cardImages)
            .values(part)
            .onConflictDoNothing({ target: [s.cardImages.cardId, s.cardImages.parallelId, s.cardImages.side] });
        imageTotal = rows.length;
      }
    });

    console.log(
      `${data.id}: ${data.subsets.length} subsets, ${cardTotal} cards, ${parallelTotal} parallels, ${imageTotal} images (${Date.now() - started} ms)`,
    );
    imageWarnings.slice(0, 10).forEach((w) => console.warn(`  image skipped: ${w}`));
    if (imageWarnings.length > 10) console.warn(`  ...and ${imageWarnings.length - 10} more`);
  }
  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
