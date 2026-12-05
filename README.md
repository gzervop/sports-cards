# Sports Cards

A catalog of sports card sets down to every variant collectors care about (base, inserts,
autographs, relics, image variations and parallels with print runs), and later a peer-to-peer
marketplace where listings point at an exact catalog variant.

**Phase 1 (now):** browsable catalog. **Phase 2:** P2P marketplace (listings, checkout via Stripe
Connect, ratings, disputes). See the project plan for the full roadmap.

## Stack

- Next.js 16 (App Router, TypeScript, Cache Components) + Tailwind CSS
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

Pages: `/` (sets by sport), `/sets/<set>`, `/sets/<set>/<subset>`, `/cards/<id>` (every variant of a
card), `/players/<slug>`, `/search?q=`.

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

Don't scrape checklist sites (Beckett, TCDB, etc.); their terms forbid it. Card images are
copyrighted, so the catalog shows none for now.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `typecheck` | ESLint / tsc |
| `npm run db:generate` | Generate a migration from the schema |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Load `data/sets/*.json` (or given files) |
| `npm run db:studio` | Drizzle Studio DB browser |
