CREATE TABLE "card_images" (
	"id" serial PRIMARY KEY NOT NULL,
	"card_id" integer NOT NULL,
	"parallel_id" integer,
	"side" text DEFAULT 'front' NOT NULL,
	"url" text NOT NULL,
	"thumb_url" text,
	"width" integer,
	"height" integer,
	"source" text NOT NULL,
	"credit" text,
	"license" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "card_images_card_parallel_side" UNIQUE NULLS NOT DISTINCT("card_id","parallel_id","side")
);
--> statement-breakpoint
ALTER TABLE "card_images" ADD CONSTRAINT "card_images_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_images" ADD CONSTRAINT "card_images_parallel_id_parallels_id_fk" FOREIGN KEY ("parallel_id") REFERENCES "public"."parallels"("id") ON DELETE cascade ON UPDATE no action;