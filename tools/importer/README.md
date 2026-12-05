# Topps checklist importer

Turns an official Topps checklist (the PDFs from topps.com/pages/checklists; XLSX/XLS/CSV also
accepted) into set JSON files in `data/sets/`, which `npm run db:seed` loads.

## Run

```bash
pip install pdfplumber openpyxl xlrd

python3 topps_import.py ../../data/checklists/CheckList_26TCFB.pdf \
  --set-id 2026-topps-chrome-football --name "2026 Topps Chrome Football" \
  --sport football --league NFL --season 2026 --brand "Topps Chrome" \
  --existing ../../data/research --out ../../data/sets --write-csv

python3 compare.py ../../data/sets/2026-topps-chrome-football.json \
  ../../data/research/2026-topps-chrome-football.json > ../../data/reports/_2026-topps-chrome-football.compare.md
```

`--write-csv` rebuilds `sets / formats / subsets / parallels / cards .csv` from every set JSON in
the output folder, so run it on the last import.

## What it reads from Topps's format

Official Topps PDFs are plain row lists:

- Group headers `BASE`, `INSERT`, `AUTOGRAPH`, `RELIC`, `AUTOGRAPH RELIC` set the subset type.
  `PACKAGING` and `SELL SHEET` groups are skipped.
- Upper-case lines are subset names (`1991 TOPPS FOOTBALL AUTOGRAPHS` → "1991 Topps Football Autographs").
- Card rows are `<number> <player> <team> [Rookie]`. Player and team are split using the league's
  team list (current and legacy names). A trailing `Rookie` sets `rookie: true`.
- Rows with no number (e.g. Fanatics Authentics redemption lists) are kept with an empty `card_number`.
- Text after the team ("Silver Pack Auto") is kept in the card's `notes`. Numbers glued to names
  ("1Marvin Harrison Jr.") are split.
- In the BASE group, sections on the plain number run (team cards, league leaders, rookies) are typed
  `base`; sections with their own code prefix (SBC-1) are typed `insert`.
- Dual/triple cards appear as repeated numbers; they are merged into one card with players joined by
  ` / ` and `multi_player: true`.

## What the official file does not have

Topps's checklists list **no parallels, print runs, odds or box configurations**. The importer copies
those from the research JSON (`--existing`) for subsets it can match by name, tagging each parallel
`"source": "research"`. Subsets with no match get no parallels. Topps sometimes publishes separate odds
sheets; those can be fed in later to replace the research values.

## Output additions vs the research schema

- `subsets[].cards`: full card list for every subset (research only had base cards).
- `subsets[].research_match`: which research subset parallels were copied from.
- `cards.csv` has a `print_run` column and covers all subsets.
- `import_warnings`: numbering problems in the source (e.g. a card listed under the wrong section).
- `_<set>.unparsed.txt`: every line the parser skipped, for review (normally just the disclaimer).

A sanity check on all six PDFs: every card line in the PDF text maps to exactly one parsed player row.
