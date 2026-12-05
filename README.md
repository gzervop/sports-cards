# Sports Cards

A catalog of sports card sets down to every variant collectors care about (base, inserts,
autographs, relics, image variations and parallels with print runs), and later a peer-to-peer
marketplace where listings point at an exact catalog variant.

**Phase 1 (done):** browsable catalog. **Phase 2 (in progress):** P2P marketplace in the style of the big
European card marketplaces: per-card offer lists, price guide, multi-seller cart, orders, ratings.

## Marketplace (demo mode)

Until there is a backend, `/market` runs as a **demo** on the static site:

- **Sellers and offers are invented** from the real checklist by `src/lib/market/demo.ts` (seeded, so
  every build produces the same offers). Nothing is real market data; every page says so.
- **Your listings, cart and orders live in `localStorage`** (`src/lib/market/store.ts`). That module is
  the seam to replace with API calls once accounts and a database host exist.
- Pages: `/market` (deals, new listings, risers), `/market/card?set=&id=&v=` (a card's versions, price
  guide, 90-day price chart, offers with condition/grade/country filters), `/market/cart` (one shipment
  per seller, shipping by route), `/market/orders` (paid, shipped, arrived, rating), `/market/sell`
  (list a card with condition or grade, serial, price, photos), `/market/seller?u=`.
- Data for those pages is written at build time to `/market-data/<set>.json` and
  `/market-data/seller-<handle>.json`.

**Live mode** (`NEXT_PUBLIC_MARKET_MODE=live`, deployed on Vercel with Supabase and Stripe Connect)
uses the same pages against the API in `src/app/api/market/` and `src/lib/market/server/`: Supabase
sign-in (email link, Google), listings with photo upload to Supabase Storage, a server-side cart,
Stripe Checkout for the whole cart, and transfers to each seller's connected account when the buyer
confirms delivery. Setup steps: [docs/GO_LIVE.md](docs/GO_LIVE.md). Server-only files are named
`*.live.ts` so the static export skips them.

The real tables are already in the schema (`listings`, `cart_items`, `orders`, `order_items`,
`ratings`, `price_points`, plus seller fields on `users`), migration `drizzle/0002_marketplace.sql`.

## Stack

- Next.js 16 (App Router, TypeScript) + Tailwind CSS
- PostgreSQL 16 with Drizzle ORM (`src/db/schema.ts`, migrations in `drizzle/`)
- Python importer for official manufacturer checklists (`tools/importer/`)

## Getting started

```bash
cp .env.example .env.local
docker compose up -d          # Postgres on localhost:5432
npm install
npm run db:migrate            # create tables
npm run db:seed               # load every set in data/sets/
npm run dev                   # http://localhost:3000
```

Live site: https://gzervop.github.io/sports-cards/ (static build, redeployed on every push to `main`).

Pages: `/` (sets by sport), `/sets/<set>`, `/sets/<set>/<subset>`, `/cards/<id>` (every variant of a
card), `/players/<slug>`, `/search?q=`.

## How pages are built

The catalog is read-only, so every page is generated at build time from Postgres
(`generateStaticParams`). That means **`npm run build` needs a seeded database**; `npm run dev` reads it
live.

- `npm run build:static` (`STATIC_EXPORT=1`) writes a plain static site to `out/`. That's what
  `.github/workflows/pages.yml` deploys to GitHub Pages, with `NEXT_PUBLIC_BASE_PATH=/sports-cards`.
  To keep the site small it skips the one-page-per-card routes; card links go to the marketplace card
  page (`/market/card?...`), one client-rendered page that loads the set's JSON. Search runs in the browser over `search-index.json`.
- `npm run build && npm start` is the server build with card pages, for when the app moves to a
  host with a server (needed anyway for accounts and the marketplace).

## Data model

A physical card is **(card in a checklist) × (parallel)**. Parallels are stored once per subset, not
per card.

| Table | What it holds |
|---|---|
| `manufacturers` → `brands` | Topps (Fanatics) → Topps Chrome, Stadium Club… |
| `sets` | One product release (sport, league, season, release date, sources) |
| `box_formats` | Hobby, Jumbo, FDI, Mega, Value Blaster… with pack config and MSRP |
| `subsets` | Checklists inside a set, typed `base / variation / insert / autograph / relic / autograph_relic` |
| `subset_formats`, `parallel_formats` | Format exclusivity (e.g. Prism Refractor = hobby only) |
| `parallels` | Per subset: name, print run (null = unnumbered, 1 = 1/1), odds, `source` |
| `cards` | Checklist rows: card number (text, e.g. `RA-CF`), RC flag, labels as printed |
| `players`, `teams`, `card_players` | Many-to-many so dual/triple cards link to each player |
| `variants` | card + parallel (null = base). Created lazily when a user collects or lists one |
| `users`, `collection_items`, `want_list_items` | Collections and want lists (auth provider still to pick) |

Phase 2 tables (`listings`, `orders`, `payouts`, `reviews`, `disputes`) will reference `variants`.

After changing `src/db/schema.ts`, run `npm run db:generate -- --name <change>` and commit the new
migration.

## Data

- `data/sets/*.json`: one file per set, produced by the importer from the official Topps checklist.
  This is what `npm run db:seed` loads. Re-seeding replaces each set in full.
- `data/research/`: the earlier research data (from secondary sources). The importer uses it to fill in
  parallels, print runs, odds and box formats, which official checklists don't publish. Those rows are
  tagged `source: "research"` and shown with a "research" badge in the UI.
- `data/reports/`: import reports. `DISCREPANCIES.md` summarizes official vs research differences.

Current sets: 2026 Topps Chrome Football, 2025 Topps Chrome Football, 2026 Topps Football,
2025-26 Topps Stadium Club Basketball, 2025-26 Topps Chrome Sapphire Basketball, 2026-27 Topps
Basketball.

### Adding a set

1. Download the official checklist (PDF/XLSX) into `data/checklists/` (git-ignored).
2. Run the importer (see `tools/importer/README.md`), writing to `data/sets/`.
3. `npm run db:seed -- data/sets/<new-set>.json`

Don't scrape checklist sites (Beckett, TCDB, etc.); their terms forbid it.

### Card images

Card pictures are copyrighted (Topps/Fanatics), so only add images you have permission to show:
licensed feeds, official press assets, or photos people upload of their own cards. Never copy them
from checklist or price-guide sites.

- `card_images` holds one row per card × parallel (null = base) × side (`front`/`back`), with
  `source` (`official` / `licensed` / `seller` / `user`), `credit` and `license`.
- The files themselves are **not** in this repo or the Pages build. Host them on object storage /
  a CDN (e.g. Cloudflare R2 or S3 + CloudFront) and store the URL. Relative URLs are resolved
  against `NEXT_PUBLIC_IMAGE_BASE_URL`, so the bucket can move without rewriting data.
- `data/images/<set id>.json` lists the images for a set; `npm run db:seed` loads it after the set
  (see `ImageFile` in `scripts/seed.ts`). Rows are matched by subset name + card number (+ parallel
  name), and unmatched rows are reported.
- Cards without an image show a card-shaped placeholder, on subset, player and card pages.
- In live mode, a seller's listing photos become the card's image (front, then back) when that card
  version has none yet: `onListingPhotosSaved` in `src/lib/market/server/listings.ts`, source
  `seller`, credited to the seller's handle.

```json
{
  "set": "2026-topps-chrome-football",
  "images": [
    { "subset": "Base Cards", "card_number": "1", "url": "2026-tcf/base/1-front.webp",
      "thumb_url": "2026-tcf/base/1-thumb.webp", "source": "licensed", "credit": "© Topps" }
  ]
}
```

## Scripts

| Command | Does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js (build needs a seeded DB) |
| `npm run build:static` | Static site in `out/` (GitHub Pages) |
| `npm run lint` / `typecheck` | ESLint / tsc |
| `npm run db:generate` | Generate a migration from the schema |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Load `data/sets/*.json` (or given files) |
| `npm run db:studio` | Drizzle Studio DB browser |
