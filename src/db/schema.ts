/**
 * Catalog schema (Phase 1) plus the user/collection tables that Phase 2's marketplace builds on.
 *
 * Core idea from the plan: a physical card = (card in a checklist) x (parallel/finish).
 * Parallels are stored once per subset; a `variant` row is created lazily when something
 * (a collection item, a want, later a listing) points at a specific card + parallel.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const subsetType = pgEnum("subset_type", [
  "base",
  "variation",
  "insert",
  "autograph",
  "relic",
  "autograph_relic",
]);

export const manufacturers = pgTable("manufacturers", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const brands = pgTable(
  "brands",
  {
    id: serial("id").primaryKey(),
    manufacturerId: integer("manufacturer_id")
      .notNull()
      .references(() => manufacturers.id),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("brands_manufacturer_name").on(t.manufacturerId, t.name)],
);

/** One product release, e.g. "2026 Topps Chrome Football". */
export const sets = pgTable(
  "sets",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    brandId: integer("brand_id")
      .notNull()
      .references(() => brands.id),
    sport: text("sport").notNull(),
    league: text("league").notNull(),
    season: text("season").notNull(),
    releaseDate: date("release_date"),
    releaseNotes: text("release_notes"),
    dataStatus: text("data_status"),
    sources: jsonb("sources").$type<string[]>().notNull().default([]),
    importWarnings: jsonb("import_warnings").$type<string[]>().notNull().default([]),
    cardsReported: integer("cards_reported"),
    baseCount: integer("base_count"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sets_sport_season").on(t.sport, t.season)],
);

/** Hobby, Jumbo, FDI, Mega, Value Blaster, Hanger, Members Only... */
export const boxFormats = pgTable(
  "box_formats",
  {
    id: serial("id").primaryKey(),
    setId: integer("set_id")
      .notNull()
      .references(() => sets.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    packsPerBox: integer("packs_per_box"),
    cardsPerPack: integer("cards_per_pack"),
    boxesPerCase: integer("boxes_per_case"),
    guaranteed: text("guaranteed"),
    msrpUsd: numeric("msrp_usd", { precision: 10, scale: 2 }),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("box_formats_set_code").on(t.setId, t.code)],
);

/** A checklist inside a set: Base, Rookies, an insert, an autograph set, a relic set. */
export const subsets = pgTable(
  "subsets",
  {
    id: serial("id").primaryKey(),
    setId: integer("set_id")
      .notNull()
      .references(() => sets.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    type: subsetType("type").notNull(),
    cardCount: integer("card_count"),
    /** Print run when every card in the subset is serial-numbered (e.g. autos /99). */
    numberedTo: integer("numbered_to"),
    hobbyOdds: text("hobby_odds"),
    notes: text("notes"),
    /** Name of the research-data subset that parallels were copied from, if any. */
    researchMatch: text("research_match"),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("subsets_set_slug").on(t.setId, t.slug)],
);

export const subsetFormats = pgTable(
  "subset_formats",
  {
    subsetId: integer("subset_id")
      .notNull()
      .references(() => subsets.id, { onDelete: "cascade" }),
    boxFormatId: integer("box_format_id")
      .notNull()
      .references(() => boxFormats.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.subsetId, t.boxFormatId] })],
);

/** A finish that applies to every card in a subset: "Gold Refractor /50", "SuperFractor 1/1". */
export const parallels = pgTable(
  "parallels",
  {
    id: serial("id").primaryKey(),
    subsetId: integer("subset_id")
      .notNull()
      .references(() => subsets.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** null = unnumbered, 1 = one-of-one. */
    printRun: integer("print_run"),
    hobbyOdds: text("hobby_odds"),
    notes: text("notes"),
    /** "official" | "research" | "user" - where this row came from. */
    source: text("source").notNull().default("official"),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("parallels_subset_name").on(t.subsetId, t.name)],
);

export const parallelFormats = pgTable(
  "parallel_formats",
  {
    parallelId: integer("parallel_id")
      .notNull()
      .references(() => parallels.id, { onDelete: "cascade" }),
    boxFormatId: integer("box_format_id")
      .notNull()
      .references(() => boxFormats.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.parallelId, t.boxFormatId] })],
);

export const teams = pgTable(
  "teams",
  {
    id: serial("id").primaryKey(),
    league: text("league").notNull(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
  },
  (t) => [uniqueIndex("teams_league_slug").on(t.league, t.slug)],
);

export const players = pgTable(
  "players",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
  },
  (t) => [index("players_name_lower").on(sql`lower(${t.name})`)],
);

/** One line of a checklist. */
export const cards = pgTable(
  "cards",
  {
    id: serial("id").primaryKey(),
    subsetId: integer("subset_id")
      .notNull()
      .references(() => subsets.id, { onDelete: "cascade" }),
    /** String, e.g. "155", "RA-CF". Empty for unnumbered redemption cards. */
    cardNumber: text("card_number").notNull(),
    /** Players and teams as printed, e.g. "Josh Allen / Jim Kelly". */
    playerLabel: text("player_label").notNull(),
    teamLabel: text("team_label"),
    rookie: boolean("rookie").notNull().default(false),
    multiPlayer: boolean("multi_player").notNull().default(false),
    shortPrint: boolean("short_print").notNull().default(false),
    superShortPrint: boolean("super_short_print").notNull().default(false),
    /** Extra text from the checklist row, e.g. "Silver Pack Auto". */
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    index("cards_subset_sort").on(t.subsetId, t.sortOrder),
    index("cards_player_label_lower").on(sql`lower(${t.playerLabel})`),
  ],
);

export const cardPlayers = pgTable(
  "card_players",
  {
    cardId: integer("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id),
    teamId: integer("team_id").references(() => teams.id),
    position: smallint("position").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.cardId, t.playerId] }), index("card_players_player").on(t.playerId)],
);

/**
 * Pictures of a card. Files are hosted outside this repo (object storage / CDN), so only URLs are
 * stored: absolute (https://...) or a path relative to NEXT_PUBLIC_IMAGE_BASE_URL.
 * parallel_id null = the base version. Loaded by the seed from data/images/<set>.json.
 */
export const cardImages = pgTable(
  "card_images",
  {
    id: serial("id").primaryKey(),
    cardId: integer("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    parallelId: integer("parallel_id").references(() => parallels.id, { onDelete: "cascade" }),
    /** "front" | "back". */
    side: text("side").notNull().default("front"),
    url: text("url").notNull(),
    /** Small version for list rows; falls back to url. */
    thumbUrl: text("thumb_url"),
    width: integer("width"),
    height: integer("height"),
    /** Where the picture came from: "official" | "licensed" | "seller" | "user". */
    source: text("source").notNull(),
    /** Shown under the image, e.g. "© Topps" or "Photo: @seller". */
    credit: text("credit"),
    /** The permission it is shown under, e.g. "Topps press kit" or "Uploaded under site terms". */
    license: text("license"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("card_images_card_parallel_side").on(t.cardId, t.parallelId, t.side).nullsNotDistinct()],
);

/**
 * What users own, want and (Phase 2) sell: card + parallel. parallel_id null = base version.
 * Created lazily when first referenced.
 */
export const variants = pgTable(
  "variants",
  {
    id: serial("id").primaryKey(),
    cardId: integer("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    parallelId: integer("parallel_id").references(() => parallels.id, { onDelete: "cascade" }),
  },
  (t) => [unique("variants_card_parallel").on(t.cardId, t.parallelId).nullsNotDistinct()],
);

// --- Users & collections (Phase 1, auth provider TBD) ---------------------------------

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  /** Id from the auth provider (Clerk / Auth0 / Supabase Auth). */
  authId: text("auth_id").notNull().unique(),
  handle: text("handle").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const collectionItems = pgTable(
  "collection_items",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    variantId: integer("variant_id")
      .notNull()
      .references(() => variants.id),
    /** "raw" or a grader code, e.g. "PSA". */
    grader: text("grader").notNull().default("raw"),
    grade: text("grade"),
    certNumber: text("cert_number"),
    serialNumber: integer("serial_number"),
    quantity: integer("quantity").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("collection_items_user").on(t.userId)],
);

export const wantListItems = pgTable(
  "want_list_items",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    variantId: integer("variant_id")
      .notNull()
      .references(() => variants.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.variantId] })],
);
