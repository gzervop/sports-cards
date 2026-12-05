import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { cache } from "react";
import { db, schema as s } from "@/db";

/**
 * Read-only catalog queries. Pages are generated at build time, so these run during
 * `next build`; React `cache` dedupes calls shared by a page and its metadata.
 */

export const SUBSET_TYPE_LABELS: Record<string, string> = {
  base: "Base",
  variation: "Variations",
  insert: "Inserts",
  autograph: "Autographs",
  relic: "Relics",
  autograph_relic: "Autograph relics",
};
export const SUBSET_TYPE_ORDER = Object.keys(SUBSET_TYPE_LABELS);

export type CardThumb = { url: string; thumbUrl: string | null; credit: string | null } | null;

/** Base front image of `cards.id`, as JSON, for list rows. */
const baseThumb = sql<CardThumb>`(
  select json_build_object('url', i.url, 'thumbUrl', i.thumb_url, 'credit', i.credit)
  from card_images i where i.card_id = cards.id and i.parallel_id is null and i.side = 'front')`;

export async function listSets() {
  return db
    .select({
      slug: s.sets.slug,
      name: s.sets.name,
      sport: s.sets.sport,
      league: s.sets.league,
      season: s.sets.season,
      releaseDate: s.sets.releaseDate,
      brand: s.brands.name,
      subsetCount: sql<number>`(select count(*)::int from subsets x where x.set_id = sets.id)`,
      cardCount: sql<number>`(select count(*)::int from cards c join subsets x on x.id = c.subset_id where x.set_id = sets.id)`,
    })
    .from(s.sets)
    .innerJoin(s.brands, eq(s.brands.id, s.sets.brandId))
    .orderBy(asc(s.sets.sport), sql`${s.sets.releaseDate} desc nulls last`, asc(s.sets.name));
}

export const getSet = cache(async (slug: string) => {
  const [set] = await db
    .select({
      id: s.sets.id,
      slug: s.sets.slug,
      name: s.sets.name,
      sport: s.sets.sport,
      league: s.sets.league,
      season: s.sets.season,
      releaseDate: s.sets.releaseDate,
      releaseNotes: s.sets.releaseNotes,
      dataStatus: s.sets.dataStatus,
      sources: s.sets.sources,
      importWarnings: s.sets.importWarnings,
      cardsReported: s.sets.cardsReported,
      brand: s.brands.name,
      manufacturer: s.manufacturers.name,
    })
    .from(s.sets)
    .innerJoin(s.brands, eq(s.brands.id, s.sets.brandId))
    .innerJoin(s.manufacturers, eq(s.manufacturers.id, s.brands.manufacturerId))
    .where(eq(s.sets.slug, slug));
  if (!set) return null;

  const [formats, subsets] = await Promise.all([
    db.select().from(s.boxFormats).where(eq(s.boxFormats.setId, set.id)).orderBy(asc(s.boxFormats.sortOrder)),
    db
      .select({
        slug: s.subsets.slug,
        name: s.subsets.name,
        type: s.subsets.type,
        cardCount: s.subsets.cardCount,
        numberedTo: s.subsets.numberedTo,
        hobbyOdds: s.subsets.hobbyOdds,
        parallelCount: sql<number>`(select count(*)::int from parallels p where p.subset_id = subsets.id)`,
        firstNumber: sql<string | null>`(select c.card_number from cards c where c.subset_id = subsets.id order by c.sort_order limit 1)`,
      })
      .from(s.subsets)
      .where(eq(s.subsets.setId, set.id))
      .orderBy(asc(s.subsets.sortOrder)),
  ]);
  return { ...set, formats: formats.map(({ msrpUsd, ...f }) => ({ ...f, msrpUsd })), subsets };
});

async function formatsByParallel(parallelIds: number[]) {
  if (!parallelIds.length) return new Map<number, string[]>();
  const rows = await db
    .select({ parallelId: s.parallelFormats.parallelId, name: s.boxFormats.name })
    .from(s.parallelFormats)
    .innerJoin(s.boxFormats, eq(s.boxFormats.id, s.parallelFormats.boxFormatId))
    .where(inArray(s.parallelFormats.parallelId, parallelIds))
    .orderBy(asc(s.boxFormats.sortOrder));
  const map = new Map<number, string[]>();
  for (const r of rows) map.set(r.parallelId, [...(map.get(r.parallelId) ?? []), r.name]);
  return map;
}

async function parallelsFor(subsetId: number) {
  const rows = await db
    .select()
    .from(s.parallels)
    .where(eq(s.parallels.subsetId, subsetId))
    .orderBy(asc(s.parallels.sortOrder));
  const fmts = await formatsByParallel(rows.map((r) => r.id));
  return rows.map((p) => ({ ...p, formats: fmts.get(p.id) ?? [] }));
}

export const getSubset = cache(async (setSlug: string, subsetSlug: string) => {
  const [row] = await db
    .select({
      id: s.subsets.id,
      slug: s.subsets.slug,
      name: s.subsets.name,
      type: s.subsets.type,
      cardCount: s.subsets.cardCount,
      numberedTo: s.subsets.numberedTo,
      hobbyOdds: s.subsets.hobbyOdds,
      notes: s.subsets.notes,
      setSlug: s.sets.slug,
      setName: s.sets.name,
    })
    .from(s.subsets)
    .innerJoin(s.sets, eq(s.sets.id, s.subsets.setId))
    .where(and(eq(s.sets.slug, setSlug), eq(s.subsets.slug, subsetSlug)));
  if (!row) return null;

  const [parallels, cards, exclusive] = await Promise.all([
    parallelsFor(row.id),
    db
      .select({
        id: s.cards.id,
        cardNumber: s.cards.cardNumber,
        playerLabel: s.cards.playerLabel,
        teamLabel: s.cards.teamLabel,
        rookie: s.cards.rookie,
        notes: s.cards.notes,
        image: baseThumb,
        players: sql<{ name: string; slug: string }[]>`coalesce((
          select json_agg(json_build_object('name', p.name, 'slug', p.slug) order by cp.position)
          from card_players cp join players p on p.id = cp.player_id
          where cp.card_id = cards.id), '[]'::json)`,
      })
      .from(s.cards)
      .where(eq(s.cards.subsetId, row.id))
      .orderBy(asc(s.cards.sortOrder)),
    db
      .select({ name: s.boxFormats.name })
      .from(s.subsetFormats)
      .innerJoin(s.boxFormats, eq(s.boxFormats.id, s.subsetFormats.boxFormatId))
      .where(eq(s.subsetFormats.subsetId, row.id)),
  ]);
  return { ...row, parallels, cards, exclusiveTo: exclusive.map((e) => e.name) };
});

export const getCard = cache(async (id: number) => {
  const [card] = await db
    .select({
      id: s.cards.id,
      cardNumber: s.cards.cardNumber,
      playerLabel: s.cards.playerLabel,
      teamLabel: s.cards.teamLabel,
      rookie: s.cards.rookie,
      notes: s.cards.notes,
      subsetId: s.subsets.id,
      subsetSlug: s.subsets.slug,
      subsetName: s.subsets.name,
      subsetType: s.subsets.type,
      numberedTo: s.subsets.numberedTo,
      setSlug: s.sets.slug,
      setName: s.sets.name,
    })
    .from(s.cards)
    .innerJoin(s.subsets, eq(s.subsets.id, s.cards.subsetId))
    .innerJoin(s.sets, eq(s.sets.id, s.subsets.setId))
    .where(eq(s.cards.id, id));
  if (!card) return null;
  const [players, parallels, images] = await Promise.all([
    db
      .select({ name: s.players.name, slug: s.players.slug, team: s.teams.name })
      .from(s.cardPlayers)
      .innerJoin(s.players, eq(s.players.id, s.cardPlayers.playerId))
      .leftJoin(s.teams, eq(s.teams.id, s.cardPlayers.teamId))
      .where(eq(s.cardPlayers.cardId, id))
      .orderBy(asc(s.cardPlayers.position)),
    parallelsFor(card.subsetId),
    db
      .select({
        parallelId: s.cardImages.parallelId,
        side: s.cardImages.side,
        url: s.cardImages.url,
        width: s.cardImages.width,
        height: s.cardImages.height,
        source: s.cardImages.source,
        credit: s.cardImages.credit,
      })
      .from(s.cardImages)
      .where(eq(s.cardImages.cardId, id))
      .orderBy(asc(s.cardImages.side)),
  ]);
  return { ...card, players, parallels, images };
});

export const getPlayer = cache(async (slug: string) => {
  const [player] = await db.select().from(s.players).where(eq(s.players.slug, slug));
  if (!player) return null;
  const cards = await db
    .select({
      id: s.cards.id,
      cardNumber: s.cards.cardNumber,
      playerLabel: s.cards.playerLabel,
      teamLabel: s.cards.teamLabel,
      rookie: s.cards.rookie,
      image: baseThumb,
      subsetSlug: s.subsets.slug,
      subsetName: s.subsets.name,
      subsetType: s.subsets.type,
      numberedTo: s.subsets.numberedTo,
      parallelCount: sql<number>`(select count(*)::int from parallels p where p.subset_id = subsets.id)`,
      setSlug: s.sets.slug,
      setName: s.sets.name,
    })
    .from(s.cardPlayers)
    .innerJoin(s.cards, eq(s.cards.id, s.cardPlayers.cardId))
    .innerJoin(s.subsets, eq(s.subsets.id, s.cards.subsetId))
    .innerJoin(s.sets, eq(s.sets.id, s.subsets.setId))
    .where(eq(s.cardPlayers.playerId, player.id))
    .orderBy(sql`${s.sets.releaseDate} desc nulls last`, asc(s.sets.name), asc(s.subsets.sortOrder), asc(s.cards.sortOrder));
  return { ...player, cards };
});


export function printRunLabel(printRun: number | null | undefined) {
  if (printRun == null) return "Unnumbered";
  return printRun === 1 ? "1/1" : `/${printRun}`;
}

/** Every route param, for generateStaticParams. */
export async function allSubsetParams() {
  return db
    .select({ set: s.sets.slug, subset: s.subsets.slug })
    .from(s.subsets)
    .innerJoin(s.sets, eq(s.sets.id, s.subsets.setId));
}
export async function allCardIds() {
  return (await db.select({ id: s.cards.id }).from(s.cards)).map((r) => String(r.id));
}
export async function allPlayerSlugs() {
  return (await db.select({ slug: s.players.slug }).from(s.players)).map((r) => r.slug);
}

/** Small index the client-side search loads: players and sets. */
export async function searchIndex() {
  const [players, sets] = await Promise.all([
    db
      .select({
        slug: s.players.slug,
        name: s.players.name,
        cards: sql<number>`(select count(*)::int from card_players cp where cp.player_id = players.id)`,
      })
      .from(s.players)
      .orderBy(asc(s.players.name)),
    db
      .select({ slug: s.sets.slug, name: s.sets.name, brand: s.brands.name })
      .from(s.sets)
      .innerJoin(s.brands, eq(s.brands.id, s.sets.brandId))
      .orderBy(asc(s.sets.name)),
  ]);
  return { players, sets };
}
export type SearchIndex = Awaited<ReturnType<typeof searchIndex>>;

/**
 * Data for the rarity guide: each set's main parallel ladder (the base subset with the most
 * parallels), every distinct parallel name, and one real example photo per parallel name where
 * the catalog has one (seller or licensed uploads), which replaces the illustration.
 */
export const getRarityGuide = cache(async () => {
  const rows = await db
    .select({
      id: s.parallels.id,
      name: s.parallels.name,
      printRun: s.parallels.printRun,
      subsetId: s.subsets.id,
      subsetSlug: s.subsets.slug,
      subsetName: s.subsets.name,
      subsetType: s.subsets.type,
      subsetNumberedTo: s.subsets.numberedTo,
      setSlug: s.sets.slug,
      setName: s.sets.name,
    })
    .from(s.parallels)
    .innerJoin(s.subsets, eq(s.subsets.id, s.parallels.subsetId))
    .innerJoin(s.sets, eq(s.sets.id, s.subsets.setId))
    .orderBy(asc(s.sets.name), asc(s.subsets.sortOrder), asc(s.parallels.sortOrder));

  const bySubset = new Map<number, typeof rows>();
  for (const r of rows) if (r.subsetType === "base") bySubset.set(r.subsetId, [...(bySubset.get(r.subsetId) ?? []), r]);
  const ladders = new Map<string, typeof rows>();
  for (const list of bySubset.values()) {
    const cur = ladders.get(list[0].setSlug);
    if (!cur || list.length > cur.length) ladders.set(list[0].setSlug, list);
  }
  const fmts = await formatsByParallel([...ladders.values()].flat().map((r) => r.id));

  const photos = await db
    .selectDistinctOn([s.parallels.name], {
      name: s.parallels.name,
      url: s.cardImages.url,
      thumbUrl: s.cardImages.thumbUrl,
      credit: s.cardImages.credit,
    })
    .from(s.cardImages)
    .innerJoin(s.parallels, eq(s.parallels.id, s.cardImages.parallelId))
    .where(eq(s.cardImages.side, "front"))
    .orderBy(asc(s.parallels.name), asc(s.cardImages.id));

  return {
    ladders: [...ladders.values()].map((list) => ({
      setSlug: list[0].setSlug,
      setName: list[0].setName,
      subsetSlug: list[0].subsetSlug,
      subsetName: list[0].subsetName,
      baseNumberedTo: list[0].subsetNumberedTo,
      parallels: list.map((p) => ({ id: p.id, name: p.name, printRun: p.printRun, formats: fmts.get(p.id) ?? [] })),
    })),
    parallelNames: [...new Set(rows.map((r) => r.name))],
    photos: new Map(photos.map((p) => [p.name, { url: p.url, credit: p.credit }])),
  };
});
