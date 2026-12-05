# Official Topps checklists vs research data

Imported 2026-12-05 from the official Topps PDFs in `sports-cards/checklists/`. Full per-subset
tables are in `_2026-topps-chrome-football.compare.md` and `_2025-26-topps-stadium-club-basketball.compare.md`.

## Summary

| Set | Official cards | Research cards | Official subsets | Base cards (card-level diffs) |
|---|---|---|---|---|
| 2026 Topps Chrome Football | 2,479 | 2,479 | 58 | 400 vs 400 (0 diffs) |
| 2025-26 Topps Stadium Club Basketball | 1,554 | 1,554 | 38 | 400 vs 400 (0 diffs) |
| 2025 Topps Chrome Football (extra) | 2,407 | none | 43 | no research to compare |
| 2025-26 Topps Chrome Sapphire Basketball (extra) | 536 | none | 12 | no research to compare |
| 2026-27 Topps Basketball (Flagship) | 3,244 | none | 64 | no research to compare |
| 2026 Topps Football (Flagship) | 4,131 | none | 87 | no research to compare |

Every card line in each PDF was parsed (rows in PDF text = parsed player rows).

**Main gap: the official checklists contain no parallels, print runs or odds.** Parallels in the
output come from the research data: 243 for Chrome Football (28 subsets) and 136 for Stadium Club
(18 subsets). The two extra sets have none.

## 2026 Topps Chrome Football

Research data was missing these (now filled with full card lists):
- Fanatical (25), Lightning Leaders (20), 2016 / 2017 / 2018 Chrome Football (5 each)
- 2024 Prem1ere Patch Autographs (59), Gold Shield Autographs (5), Gold Shield Dual Autograph (1)
- Fanatics Authentics Redemption (94 cards, unnumbered)

Counts research had wrong or didn't know:
- **Rookie Variation Autographs: 135 official vs 92 research.** Research listed "Retail Rookie
  Autographs" (43) separately; Topps folds them into one 135-card list. 92 + 43 = 135.
- Previously unknown counts now set: Lightboard Logo and Team Camo Variations (300 base + 100 rookie
  each), Future Stars 25, Helix 15, Tecmo 17, Madden 99 Club 6, Power Players 25, Super Bowl at Night 15,
  Lombardi Trophy Superfractor 1, Gold Shield relics 5.

Name differences (matched automatically): Base → Base Cards, Base Rookies → Rookie, Image Variations →
Base Image Variation, 2025 Base MVP Buyback → MVP Buyback, 1991 Topps Autographs → 1991 Topps Football
Autographs, Lombardi Trophy → Lombardi Trophy Superfractor.

## 2025-26 Topps Stadium Club Basketball

- **Members Only Marks (49 autographs)** is in the official list but not in research.
- **Topps's own PDF lists #113 Payton Pritchard under Base Members Only I** instead of II. The
  importer keeps it as printed (I = 101 cards, II = 99) and flags it in `import_warnings`. It most
  likely belongs in II (#101-200), so we may want to move it by hand.
- Previously unknown counts now set: Base Cards II Autograph Variation 97, Legends of the Lens 23,
  Ink Exposure 22, Abstract Autographs 25, Lonestar Autographs 23.
- Base cards #1-200 match research exactly (player, team, rookie flag).

## 2026-27 Topps Basketball (Flagship)

- Source file is dated 10-9-26 (pre-release version of the checklist). Release date Nov 5, 2026.
- 3,244 cards in 64 subsets: base 800 (Base 300, Base Blackout 300, The Flagship Collection 90,
  The Flagship Collection Chrome 90, Break Point 10, Project Rookie 10), inserts 945, variations 600,
  autographs 614, relics 285.
- The retail "Flagship Collection" hanger product maps to The Flagship Collection subsets (+ Project Rookie / Break Point).
- Cardsmiths Breaks reports 3,251-3,261 cards and 801 base; our count from the official file is 3,244 / 800.
- No parallels yet (no research data for this set). Cardsmiths lists ~30 base parallels incl. Diamante.

## 2026 Topps Football (Flagship)

- 4,131 cards in 87 subsets. Base 400 (Base Cards I 260, Future Stars 10, Team Cards 10, League
  Leaders 10 (3 players per card), Combo Cards 10, Rookies 100).
- Card notes like "Silver Pack Auto" are kept in the card's `notes` field.
- No parallels yet (no research data for this set).
