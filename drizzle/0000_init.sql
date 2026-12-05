CREATE TYPE "public"."subset_type" AS ENUM('base', 'variation', 'insert', 'autograph', 'relic', 'autograph_relic');--> statement-breakpoint
CREATE TABLE "box_formats" (
	"id" serial PRIMARY KEY NOT NULL,
	"set_id" integer NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"packs_per_box" integer,
	"cards_per_pack" integer,
	"boxes_per_case" integer,
	"guaranteed" text,
	"msrp_usd" numeric(10, 2),
	"sort_order" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "brands" (
	"id" serial PRIMARY KEY NOT NULL,
	"manufacturer_id" integer NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "brands_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "card_players" (
	"card_id" integer NOT NULL,
	"player_id" integer NOT NULL,
	"team_id" integer,
	"position" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "card_players_card_id_player_id_pk" PRIMARY KEY("card_id","player_id")
);
--> statement-breakpoint
CREATE TABLE "cards" (
	"id" serial PRIMARY KEY NOT NULL,
	"subset_id" integer NOT NULL,
	"card_number" text NOT NULL,
	"player_label" text NOT NULL,
	"team_label" text,
	"rookie" boolean DEFAULT false NOT NULL,
	"multi_player" boolean DEFAULT false NOT NULL,
	"short_print" boolean DEFAULT false NOT NULL,
	"super_short_print" boolean DEFAULT false NOT NULL,
	"notes" text,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collection_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"variant_id" integer NOT NULL,
	"grader" text DEFAULT 'raw' NOT NULL,
	"grade" text,
	"cert_number" text,
	"serial_number" integer,
	"quantity" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manufacturers" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "manufacturers_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "parallel_formats" (
	"parallel_id" integer NOT NULL,
	"box_format_id" integer NOT NULL,
	CONSTRAINT "parallel_formats_parallel_id_box_format_id_pk" PRIMARY KEY("parallel_id","box_format_id")
);
--> statement-breakpoint
CREATE TABLE "parallels" (
	"id" serial PRIMARY KEY NOT NULL,
	"subset_id" integer NOT NULL,
	"name" text NOT NULL,
	"print_run" integer,
	"hobby_odds" text,
	"notes" text,
	"source" text DEFAULT 'official' NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "players_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "sets" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"brand_id" integer NOT NULL,
	"sport" text NOT NULL,
	"league" text NOT NULL,
	"season" text NOT NULL,
	"release_date" date,
	"release_notes" text,
	"data_status" text,
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"import_warnings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cards_reported" integer,
	"base_count" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sets_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "subset_formats" (
	"subset_id" integer NOT NULL,
	"box_format_id" integer NOT NULL,
	CONSTRAINT "subset_formats_subset_id_box_format_id_pk" PRIMARY KEY("subset_id","box_format_id")
);
--> statement-breakpoint
CREATE TABLE "subsets" (
	"id" serial PRIMARY KEY NOT NULL,
	"set_id" integer NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"type" "subset_type" NOT NULL,
	"card_count" integer,
	"numbered_to" integer,
	"hobby_odds" text,
	"notes" text,
	"research_match" text,
	"sort_order" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" serial PRIMARY KEY NOT NULL,
	"league" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"auth_id" text NOT NULL,
	"handle" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_auth_id_unique" UNIQUE("auth_id"),
	CONSTRAINT "users_handle_unique" UNIQUE("handle")
);
--> statement-breakpoint
CREATE TABLE "variants" (
	"id" serial PRIMARY KEY NOT NULL,
	"card_id" integer NOT NULL,
	"parallel_id" integer,
	CONSTRAINT "variants_card_parallel" UNIQUE NULLS NOT DISTINCT("card_id","parallel_id")
);
--> statement-breakpoint
CREATE TABLE "want_list_items" (
	"user_id" integer NOT NULL,
	"variant_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "want_list_items_user_id_variant_id_pk" PRIMARY KEY("user_id","variant_id")
);
--> statement-breakpoint
ALTER TABLE "box_formats" ADD CONSTRAINT "box_formats_set_id_sets_id_fk" FOREIGN KEY ("set_id") REFERENCES "public"."sets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brands" ADD CONSTRAINT "brands_manufacturer_id_manufacturers_id_fk" FOREIGN KEY ("manufacturer_id") REFERENCES "public"."manufacturers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_players" ADD CONSTRAINT "card_players_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_players" ADD CONSTRAINT "card_players_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_players" ADD CONSTRAINT "card_players_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_subset_id_subsets_id_fk" FOREIGN KEY ("subset_id") REFERENCES "public"."subsets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parallel_formats" ADD CONSTRAINT "parallel_formats_parallel_id_parallels_id_fk" FOREIGN KEY ("parallel_id") REFERENCES "public"."parallels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parallel_formats" ADD CONSTRAINT "parallel_formats_box_format_id_box_formats_id_fk" FOREIGN KEY ("box_format_id") REFERENCES "public"."box_formats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parallels" ADD CONSTRAINT "parallels_subset_id_subsets_id_fk" FOREIGN KEY ("subset_id") REFERENCES "public"."subsets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sets" ADD CONSTRAINT "sets_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subset_formats" ADD CONSTRAINT "subset_formats_subset_id_subsets_id_fk" FOREIGN KEY ("subset_id") REFERENCES "public"."subsets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subset_formats" ADD CONSTRAINT "subset_formats_box_format_id_box_formats_id_fk" FOREIGN KEY ("box_format_id") REFERENCES "public"."box_formats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subsets" ADD CONSTRAINT "subsets_set_id_sets_id_fk" FOREIGN KEY ("set_id") REFERENCES "public"."sets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variants" ADD CONSTRAINT "variants_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variants" ADD CONSTRAINT "variants_parallel_id_parallels_id_fk" FOREIGN KEY ("parallel_id") REFERENCES "public"."parallels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "want_list_items" ADD CONSTRAINT "want_list_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "want_list_items" ADD CONSTRAINT "want_list_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "box_formats_set_code" ON "box_formats" USING btree ("set_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "brands_manufacturer_name" ON "brands" USING btree ("manufacturer_id","name");--> statement-breakpoint
CREATE INDEX "card_players_player" ON "card_players" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "cards_subset_sort" ON "cards" USING btree ("subset_id","sort_order");--> statement-breakpoint
CREATE INDEX "cards_player_label_lower" ON "cards" USING btree (lower("player_label"));--> statement-breakpoint
CREATE INDEX "collection_items_user" ON "collection_items" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "parallels_subset_name" ON "parallels" USING btree ("subset_id","name");--> statement-breakpoint
CREATE INDEX "players_name_lower" ON "players" USING btree (lower("name"));--> statement-breakpoint
CREATE INDEX "sets_sport_season" ON "sets" USING btree ("sport","season");--> statement-breakpoint
CREATE UNIQUE INDEX "subsets_set_slug" ON "subsets" USING btree ("set_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "teams_league_slug" ON "teams" USING btree ("league","slug");