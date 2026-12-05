#!/usr/bin/env python3
"""Import an official Topps checklist (XLSX / XLS / CSV / PDF) into seed data.

Output matches the schema in sports-cards/seed-data/:
  <set_id>.json  -> set metadata, formats, subsets (with parallels and cards), base_checklist
  and, with --write-csv, regenerated sets/formats/subsets/parallels/cards CSVs for every
  JSON in the output folder.

Usage:
  python3 topps_import.py CHECKLIST_FILE --set-id 2026-topps-chrome-football \
      --name "2026 Topps Chrome Football" --sport football --league NFL --season 2026 \
      [--release-date 2026-11-18] [--existing ../seed-data] [--out ../seed-data/official] \
      [--write-csv] [--debug]

Parsing model (Topps checklists are row-oriented in every format):
  * section header  -> a row whose only text is a subset name ("BASE", "Image Variations",
                       "1991 Topps Autographs - 22 cards"), or a sheet name in multi-sheet XLSX.
  * parallel line   -> "Gold Refractor /50", "Superfractor 1/1", "Parallels: Refractor, Pink /250"
  * card row        -> card number + player [+ team] [+ RC flag]
If a column header row names a subset/set column, that column drives the section instead.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import os
import re
import sys
from collections import OrderedDict

# --------------------------------------------------------------------------------------
# Reference data
# --------------------------------------------------------------------------------------
TEAMS = {
    "NFL": [
        "Arizona Cardinals", "Atlanta Falcons", "Baltimore Ravens", "Buffalo Bills",
        "Carolina Panthers", "Chicago Bears", "Cincinnati Bengals", "Cleveland Browns",
        "Dallas Cowboys", "Denver Broncos", "Detroit Lions", "Green Bay Packers",
        "Houston Texans", "Indianapolis Colts", "Jacksonville Jaguars", "Kansas City Chiefs",
        "Las Vegas Raiders", "Los Angeles Chargers", "Los Angeles Rams", "Miami Dolphins",
        "Minnesota Vikings", "New England Patriots", "New Orleans Saints", "New York Giants",
        "New York Jets", "Philadelphia Eagles", "Pittsburgh Steelers", "San Francisco 49ers",
        "Seattle Seahawks", "Tampa Bay Buccaneers", "Tennessee Titans", "Washington Commanders",
        # legacy names that show up on legends / buyback cards
        "Oakland Raiders", "San Diego Chargers", "St. Louis Rams", "Washington Redskins",
        "Washington Football Team", "Houston Oilers", "Baltimore Colts", "Los Angeles Raiders",
        "St. Louis Cardinals", "Phoenix Cardinals", "Boston Patriots", "Los Angeles Rams",
    ],
    "NBA": [
        "Atlanta Hawks", "Boston Celtics", "Brooklyn Nets", "Charlotte Hornets", "Chicago Bulls",
        "Cleveland Cavaliers", "Dallas Mavericks", "Denver Nuggets", "Detroit Pistons",
        "Golden State Warriors", "Houston Rockets", "Indiana Pacers", "LA Clippers",
        "Los Angeles Clippers", "Los Angeles Lakers", "Memphis Grizzlies", "Miami Heat",
        "Milwaukee Bucks", "Minnesota Timberwolves", "New Orleans Pelicans", "New York Knicks",
        "Oklahoma City Thunder", "Orlando Magic", "Philadelphia 76ers", "Phoenix Suns",
        "Portland Trail Blazers", "Sacramento Kings", "San Antonio Spurs", "Toronto Raptors",
        "Utah Jazz", "Washington Wizards",
        "Seattle SuperSonics", "Seattle Supersonics", "Portland Trailblazers", "New Jersey Nets", "Vancouver Grizzlies", "Charlotte Bobcats",
        "New Orleans Hornets", "Washington Bullets",
    ],
}

# Format keywords -> format codes used in formats.csv
FORMAT_KEYWORDS = [
    (r"breaker'?s delight", "breaker_delight"),
    (r"first day issue|\bfdi\b", "fdi_jumbo"),
    (r"members only", "members_only"),
    (r"fanatics mega", "fanatics_mega"),
    (r"value blaster", "value_blaster"),
    (r"\bjumbo\b", "jumbo"),
    (r"\bhobby\b", "hobby"),
    (r"\bmega\b", "mega"),
    (r"\bvalue\b", "value"),
    (r"\bblaster\b", "blaster"),
    (r"\bhanger\b", "hanger"),
    (r"fat pack", "fat_pack"),
    (r"\bretail\b", "retail"),
]

SECTION_NOISE = re.compile(
    r"\b(checklist|subject to change|card\s*#|card no\.?|player name|team name)\b", re.I)
PARALLEL_HINT = re.compile(
    r"(refractor|parallel|foil|rainbow|sandglitter|holo|wave|prizm|shimmer|mojo|lava|geometric|"
    r"superfractor|printing plate|1/1|\bred\b|\bgold\b|\bblack\b|\borange\b|\bgreen\b|\bblue\b|"
    r"\bpurple\b|\bpink\b|\byellow\b|\baqua\b|\bsilver\b|\bbronze\b|\bwood\b|diamante|"
    r"x-?fractor|speckle|mini-diamond|frozenfractor|\bsepia\b|night vision|\bstorm\b)", re.I)
PRINT_RUN = re.compile(
    r"(?:#\s*/\s*|/\s*|numbered to\s+|#'?d to\s+|#'?d\s*/?\s*)(\d{1,4})\b|\b(1/1)\b|\bone[- ]of[- ]one\b",
    re.I)
CARD_NO = re.compile(r"^(?:[A-Z0-9]{1,7}-[A-Z0-9]{1,6}|[A-Z]{0,5}\d{1,4}[A-Z]{0,2})$")
RC_TOKEN = re.compile(r"(?:^|\s|,)\(?(RC|Rookie|Rookie Card)\)?\.?$", re.I)
COUNT_SUFFIX = re.compile(r"\s*[-–:(]?\s*(\d{1,4})\s*(?:cards?|subjects?)\)?\s*$", re.I)


# Top-level group headers in official Topps checklists. They set the subset type, they are
# not subsets themselves. None = skip the whole group (promo / packaging cards).
CATEGORIES = {
    "BASE": "base", "INSERT": "insert", "INSERTS": "insert", "AUTOGRAPH": "autograph",
    "AUTOGRAPHS": "autograph", "RELIC": "relic", "RELICS": "relic", "MEMORABILIA": "relic",
    "AUTOGRAPH RELIC": "autograph_relic", "AUTOGRAPH RELICS": "autograph_relic",
    "VARIATION": "variation", "VARIATIONS": "variation",
    "PACKAGING": None, "SELL SHEET": None, "SELL SHEETS": None, "PROMO": None, "PROMOS": None,
}
SMALL_WORDS = {"of", "the", "at", "and", "in", "on", "to", "a", "for", "vs"}
KEEP_UPPER = re.compile(r"^(?:[IVX]+|RC|MVP|NBA|NFL|MLB|NHL|FDI|1/1|TV|USA|II|III|IV|GOAT|HOF|ROY|\d+[A-Z]*)$")


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9/ ]+", " ", (s or "").lower())).strip()


# --------------------------------------------------------------------------------------
# Extraction: every source becomes a list of (sheet_name, [cell strings])
# --------------------------------------------------------------------------------------
def rows_from_xlsx(path):
    import openpyxl
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    for ws in wb.worksheets:
        for r in ws.iter_rows(values_only=True):
            yield ws.title, [cell_str(c) for c in r]


def rows_from_xls(path):
    import xlrd
    wb = xlrd.open_workbook(path)
    for sh in wb.sheets():
        for i in range(sh.nrows):
            yield sh.name, [cell_str(c) for c in sh.row_values(i)]


def rows_from_csv(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        for r in csv.reader(f):
            yield "", [c.strip() for c in r]


def rows_from_pdf(path):
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            tables = page.extract_tables()
            used = False
            for t in tables or []:
                if t and max(len(r) for r in t) >= 2:
                    used = True
                    for r in t:
                        yield "", [cell_str(c) for c in r]
            if used:
                continue
            for line in (page.extract_text() or "").splitlines():
                yield "", split_pdf_line(line)


def cell_str(c):
    if c is None:
        return ""
    if isinstance(c, float) and c.is_integer():
        return str(int(c))
    return re.sub(r"\s+", " ", str(c)).strip()


def split_pdf_line(line: str):
    line = line.strip()
    # some Topps PDFs glue the number to the name: "1Marvin Harrison Jr. Arizona Cardinals"
    g = re.match(r"^(\d{1,4})([A-Z][^ ]*\b.*)$", line)
    if g and re.search(r"[a-z]", line) and not re.match(r"^\d{1,4}[A-Z]{1,5}\d*-", line):
        return [g.group(1), g.group(2)]
    m = re.match(r"^((?:[A-Z0-9]{1,7}-[A-Z0-9]{1,6}|[A-Z]{0,5}\d{1,4}[A-Z]{0,2}))\s+(.+)$", line)
    if m:
        return [m.group(1), m.group(2)]
    return [line]


def extract_rows(path):
    ext = os.path.splitext(path)[1].lower()
    if ext in (".xlsx", ".xlsm"):
        return list(rows_from_xlsx(path))
    if ext == ".xls":
        return list(rows_from_xls(path))
    if ext in (".csv", ".txt"):
        return list(rows_from_csv(path))
    if ext == ".pdf":
        return list(rows_from_pdf(path))
    raise SystemExit(f"Unsupported file type: {ext}")


# --------------------------------------------------------------------------------------
# Row classification
# --------------------------------------------------------------------------------------
class Parser:
    def __init__(self, league: str, debug=False):
        self.teams = sorted(TEAMS.get(league, []), key=len, reverse=True)
        self.team_norm = {norm(t): t for t in self.teams}
        self.debug = debug
        self.subsets: "OrderedDict[str, dict]" = OrderedDict()
        self.current = None
        self.colmap = None  # header-driven column mapping
        self.last_sheet = None
        self.category = None
        self.skipping = False
        self.unparsed = []
        self.skipped = 0
        self.pending_note = None

    # ---- helpers
    def subset(self, name):
        name = clean_section_name(name)
        if name not in self.subsets:
            self.subsets[name] = {"name": name, "type": classify_subset(name, self.category),
                                  "card_count": None, "reported_count": None,
                                  "parallels": [], "cards": [], "_category": self.category}
        self.current = self.subsets[name]
        return self.current

    def split_team(self, text):
        """'Patrick Mahomes Kansas City Chiefs RC' -> (player, team, rc)."""
        rc = False
        t = text.strip()
        m = RC_TOKEN.search(t)
        if m:
            rc, t = True, t[:m.start()].strip(" ,")
        tl = t.lower()
        for team in self.teams:
            if tl == team.lower():  # team cards, e.g. Lombardi Trophy
                return team, team, rc
        for team in self.teams:
            if tl.endswith(" " + team.lower()) or tl.endswith("," + team.lower()):
                return t[: -len(team)].strip(" ,-–"), team, rc
        for team in self.teams:  # PDF text sometimes glues player and team: "Konan-NiederhäuserLos Angeles Clippers"
            if tl.endswith(team.lower()) and len(t) > len(team):
                return t[: -len(team)].strip(" ,-–"), team, rc
        # team followed by a note: "Brock Purdy San Francisco 49ers Rookie Silver Pack Auto"
        for team in self.teams:
            m2 = re.search(r"(?:^|\s)" + re.escape(team) + r"\s+(.+)$", t, re.I)
            if m2 and m2.start() > 0:
                note = m2.group(1)
                rm = re.match(r"^(rc|rookie)\b\s*", note, re.I)
                if rm:
                    rc, note = True, note[rm.end():]
                self.pending_note = note.strip() or None
                return t[:m2.start()].strip(" ,-–"), team, rc
        if " - " in t:
            a, b = t.rsplit(" - ", 1)
            return a.strip(), b.strip(), rc
        return t, "", rc

    # ---- header detection
    def try_header(self, cells):
        low = [c.lower() for c in cells]
        has_no = any(re.fullmatch(r"(card\s*)?(#|no\.?|number|num)", c) for c in low)
        has_name = any(c in ("player", "name", "player name", "athlete", "subject", "description")
                       for c in low)
        if not (has_no and has_name):
            return False
        cm = {}
        for i, c in enumerate(low):
            if re.fullmatch(r"(card\s*)?(#|no\.?|number|num)", c):
                cm.setdefault("no", i)
            elif c in ("player", "name", "player name", "athlete", "subject", "description"):
                cm.setdefault("player", i)
            elif c in ("team", "team name", "club"):
                cm.setdefault("team", i)
            elif c in ("rc", "rookie", "rookie card", "notes", "note", "rc/notes"):
                cm.setdefault("rc", i)
            elif c in ("set", "subset", "insert", "set name", "card set", "program", "checklist"):
                cm.setdefault("set", i)
            elif c in ("print run", "serial", "numbered", "#'d", "sn"):
                cm.setdefault("print_run", i)
        self.colmap = cm
        return True

    # ---- main
    def feed(self, sheet, cells):
        cells = [c for c in cells]
        while cells and not cells[-1]:
            cells.pop()
        if sheet != self.last_sheet:
            self.last_sheet = sheet
            self.colmap = None
            if sheet and not re.fullmatch(r"(sheet\d*|checklist|master|full checklist|all)", sheet, re.I):
                self.subset(sheet)
        nonempty = [c for c in cells if c]
        if not nonempty:
            return
        if self.try_header(cells):
            return
        head = " ".join(nonempty).strip()
        if not sheet and self.category is None and head.upper() not in CATEGORIES and not self.subsets:
            self.unparsed.append((sheet, cells))  # title / disclaimer before the first group header
            return
        if head.upper() in CATEGORIES and (head.isupper() or len(nonempty) == 1):
            self.category = CATEGORIES[head.upper()]
            self.skipping = self.category is None
            self.current = None
            return
        if self.skipping:
            self.skipped += 1
            return

        # header-driven rows
        if self.colmap and "no" in self.colmap and "player" in self.colmap:
            cm = self.colmap
            get = lambda k: cells[cm[k]] if k in cm and cm[k] < len(cells) else ""
            no, player = get("no"), get("player")
            if no and player and CARD_NO.match(no.upper().replace(" ", "")):
                if "set" in cm and get("set"):
                    if self.current is None or clean_section_name(get("set")) != self.current["name"]:
                        self.subset(get("set"))
                team = get("team")
                rc = bool(re.search(r"\b(rc|rookie)\b", get("rc"), re.I))
                if not team:
                    player, team, rc2 = self.split_team(player)
                    rc = rc or rc2
                else:
                    p2, _, rc2 = self.split_team(player)
                    if rc2:
                        player, rc = p2, True
                    m = RC_TOKEN.search(team)
                    if m:
                        team, rc = team[:m.start()].strip(" ,"), True
                self.add_card(no, player, team, rc, get("print_run"))
                return
            # fall through: may be a section or parallel row inside a tabular sheet

        first = nonempty[0]
        joined = "; ".join(nonempty)

        # card row: first non-empty cell is a card number
        is_title = bool(re.search(r"checklist", joined, re.I))
        if CARD_NO.match(first.upper()) and len(nonempty) >= 2 and not PRINT_RUN.fullmatch(first) \
                and not is_title and not (not sheet and head.isupper() and len(nonempty) == 2):
            rest = nonempty[1:]
            team, rc = "", False
            if len(rest) >= 2:
                player = rest[0]
                tail = rest[1:]
                for c in tail:
                    if re.fullmatch(r"\(?(rc|rookie|rookie card)\)?", c, re.I):
                        rc = True
                    elif not team and norm(c) in self.team_norm:
                        team = self.team_norm[norm(c)]
                    elif not team and not PRINT_RUN.search(c):
                        team = c
                p2, t2, rc2 = self.split_team(player if team else " ".join(rest))
                if not team:
                    player, team = p2, t2
                elif rc2:
                    player = p2
                rc = rc or rc2
            else:
                player, team, rc = self.split_team(rest[0])
            if self.current is None:
                cat = [k for k, v in CATEGORIES.items() if v and v == self.category]
                self.subset(cat[0] if cat else "Base")
            self.add_card(first, player, team, rc, "")
            return

        # parallel line(s)
        if self.current is not None and self.looks_parallel(joined):
            for p in split_parallels(joined):
                self.add_parallel(p)
            return

        if is_title or re.search(r"intended configuration|actual contents and odds|^vary\.?$|"
                                 r"product at the time of production", joined, re.I):
            self.unparsed.append((sheet, cells))
            return
        # card row without a number (e.g. redemption cards): "Player Team [Rookie]"
        if self.current is not None and len(nonempty) == 1 and not head.isupper():
            player, team, rc = self.split_team(head)
            if team in self.teams:
                self.add_card("", player, team, rc, "")
                return
        # section header
        if len(nonempty) <= 2 and not SECTION_NOISE.search(joined) and len(joined) <= 80 \
                and re.search(r"[A-Za-z]", joined) and (sheet or " ".join(nonempty).isupper()):
            name = nonempty[0] if sheet else " ".join(nonempty)
            joined = " ".join(nonempty)
            m = COUNT_SUFFIX.search(joined)
            sub = self.subset(COUNT_SUFFIX.sub("", name) if COUNT_SUFFIX.search(name) else name)
            if m:
                sub["reported_count"] = int(m.group(1))
            return
        self.unparsed.append((sheet, cells))

    def looks_parallel(self, text):
        if re.match(r"^\s*parallels?\b", text, re.I):
            return True
        return bool(PRINT_RUN.search(text) and PARALLEL_HINT.search(text)) or (
            bool(PARALLEL_HINT.search(text)) and len(text) <= 60 and self.current["cards"] == []
            and self.current["parallels"] != [])

    def add_card(self, no, player, team, rc, pr):
        cards = self.current["cards"]
        if no and cards and cards[-1]["card_number"] == no.strip():
            last = cards[-1]
            last["player"] += " / " + player.strip()
            if team.strip() and team.strip() not in last["team"].split(" / "):
                last["team"] += " / " + team.strip()
            last["rookie"] = last["rookie"] or bool(rc)
            last["multi_player"] = True
            return
        self.current["cards"].append({
            "card_number": no.strip(), "player": player.strip(), "team": team.strip(),
            "rookie": bool(rc)})
        if self.pending_note:
            self.current["cards"][-1]["notes"] = self.pending_note
            self.pending_note = None
        if pr:
            m = PRINT_RUN.search(pr) or re.fullmatch(r"(\d+)", pr)
            if m:
                self.current["cards"][-1]["print_run"] = int(next(g for g in m.groups() if g).split("/")[-1])

    def add_parallel(self, p):
        names = {x["name"].lower() for x in self.current["parallels"]}
        if p["name"].lower() not in names:
            self.current["parallels"].append(p)


def split_parallels(text):
    text = re.sub(r"^\s*parallels?\s*[:\-–]?\s*", "", text, flags=re.I)
    parts = re.split(r"\s*[;,•|]\s*|\s{3,}", text)
    out = []
    for part in parts:
        part = part.strip(" .")
        if not part:
            continue
        pr = None
        m = PRINT_RUN.search(part)
        if m:
            g = m.group(1) or m.group(2)
            pr = 1 if (g == "1/1" or g is None) else int(g)
            name = (part[:m.start()] + part[m.end():])
        else:
            name = part
        excl = [code for rx, code in FORMAT_KEYWORDS if re.search(rx, name, re.I)]
        name = re.sub(r"\((?:[^)]*\b(?:exclusive|only)\b[^)]*)\)", "", name, flags=re.I)
        name = re.sub(r"\b(?:" + "|".join(rx for rx, _ in FORMAT_KEYWORDS) + r")\b\s*(exclusive|only)?",
                      "", name, flags=re.I) if re.search(r"exclusive|only", part, re.I) else name
        name = re.sub(r"[\s\-–:()#]+$", "", re.sub(r"\s+", " ", name)).strip(" -–:()#")
        if not name:
            continue
        p = {"name": name, "print_run": pr}
        if excl and re.search(r"exclusive|only", part, re.I):
            p["exclusive_to_formats"] = excl
        out.append(p)
    return out


def clean_section_name(name):
    n = re.sub(r"\s+", " ", name).strip(" :-–")
    n = COUNT_SUFFIX.sub("", n)
    if n.isupper() and len(n) > 3:
        words = []
        for i, w in enumerate(n.split()):
            if KEEP_UPPER.match(w) and not re.fullmatch(r"[A-Z]*\d+[A-Z]{3,}", w):
                words.append(w)
            elif i and w.lower() in SMALL_WORDS:
                words.append(w.lower())
            else:
                words.append(w[0] + w[1:].lower())
        n = " ".join(words)
    return n


def classify_subset(name, category=None):
    n = name.lower()
    if category in ("autograph", "relic", "autograph_relic"):
        return category
    if category == "base" and not re.search(r"variation|buyback", n):
        return "base"  # refined in build_set by card numbering
    if re.search(r"auto", n) and re.search(r"relic|patch|jersey|memorabilia", n):
        return "autograph_relic"
    if re.search(r"auto|signature|ink\b|signed", n):
        return "autograph"
    if re.search(r"relic|patch|jersey|memorabilia|swatch|shield", n):
        return "relic"
    if re.search(r"variation|\bsp\b|\bssp\b|buyback|image var", n):
        return "variation"
    if re.fullmatch(r"base( set| cards?)?( [ivx]+)?( rookies?)?|rookies?|base rookie cards?", n):
        return "base"
    return "insert"


# --------------------------------------------------------------------------------------
# Subset matching between official names and research names
# --------------------------------------------------------------------------------------
_STOP = {"cards", "card", "set", "the", "of", "topps", "chrome", "and"}
_SING = {"variations": "variation", "autographs": "autograph", "rookies": "rookie", "relics": "relic",
         "patches": "patch", "signatures": "signature", "inserts": "insert", "parallels": "parallel"}


def name_tokens(name):
    toks = re.findall(r"[a-z0-9]+", name.lower().replace("'", "").replace("-", ""))
    toks = [_SING.get(t, t[:-1] if len(t) > 4 and t.endswith("s") and not t.endswith("ss") else t)
            for t in toks]
    toks = [t for t in toks if t not in _STOP]
    if toks == ["base"] or toks == []:
        return {"base"}
    if toks == ["rookie"] or toks == ["base", "rookie"]:
        return {"base", "rookie"}
    return set(toks)


def _score(o, r):
    import difflib
    to, tr = name_tokens(o["name"]), name_tokens(r["name"])
    yo = {t for t in to if re.fullmatch(r"(19|20)\d\d", t)}
    yr = {t for t in tr if re.fullmatch(r"(19|20)\d\d", t)}
    if yo and yr and yo != yr:
        return 0.0
    small, big = (to, tr) if len(to) <= len(tr) else (tr, to)
    contained = len(small) >= 2 and small <= big
    j = max(len(to & tr) / len(to | tr), 0.85 if contained else 0.0)
    d = difflib.SequenceMatcher(None, " ".join(sorted(to)), " ".join(sorted(tr))).ratio()
    sc = 0.75 * j + 0.25 * d
    if o["type"] != r["type"] and not {o["type"], r["type"]} <= {"base", "variation", "insert"}:
        sc -= 0.3
    return sc


def match_subsets(official, research, threshold=0.55):
    """Return {official_name: (research_subset, score)}.

    Greedy best-first assignment. A research subset may serve several official subsets (research
    often merges e.g. base + rookie variations), but an unused candidate is preferred."""
    pairs = sorted(((_score(o, r), i, k) for i, o in enumerate(official) for k, r in enumerate(research)),
                   reverse=True)
    out, used = {}, {}
    pending = {i for i in range(len(official))}
    while pending:
        best = None
        for sc, i, k in pairs:
            if i not in pending:
                continue
            eff = sc - 0.2 * used.get(k, 0)
            if best is None or eff > best[0]:
                best = (eff, sc, i, k)
            if used.get(k, 0) == 0:
                break  # pairs are sorted; nothing later beats an unused candidate for this pass
        if best is None or best[0] < threshold:
            break
        eff, sc, i, k = best
        out[official[i]["name"]] = (research[k], round(sc, 2))
        used[k] = used.get(k, 0) + 1
        pending.discard(i)
    return out


def carry_over_research(subsets, existing):
    """Official checklists have no parallels / odds / print runs: copy them from research."""
    if not existing:
        return {}
    m = match_subsets(subsets, existing.get("subsets", []))
    for s in subsets:
        if s["name"] not in m:
            continue
        r, sc = m[s["name"]]
        s["research_match"] = r["name"]
        if not s["parallels"] and r.get("parallels"):
            s["parallels"] = [dict(p, source="research") for p in r["parallels"]]
        for k in ("hobby_odds", "exclusive_to_formats", "base_numbered_to"):
            if r.get(k) and not s.get(k):
                s[k] = r[k]
        if r.get("notes") and not s.get("notes"):
            s["notes"] = r["notes"]
    return m


# --------------------------------------------------------------------------------------
# Build set JSON
# --------------------------------------------------------------------------------------
def build_set(args, parser: Parser, existing: dict | None):
    subsets = []
    for s in parser.subsets.values():
        cat = s.pop("_category", None)
        if not s["cards"] and not s["parallels"]:
            continue
        # In the BASE group, sections on the plain numbered run (1, 2, ... incl. team cards, league
        # leaders, rookies) are base; sections with their own code prefix (SBC-1, RS-1) are inserts.
        if cat == "base" and s["type"] == "base" and s["cards"]:
            s["type"] = "base" if all(c["card_number"].isdigit() for c in s["cards"]) else "insert"
        s["card_count"] = len(s["cards"]) or s.get("reported_count")
        if s.get("reported_count") and s["cards"] and s["reported_count"] != len(s["cards"]):
            s.setdefault("notes", f"Checklist header says {s['reported_count']} cards, parsed {len(s['cards'])}")
        s.pop("reported_count", None)
        nums = {c.get("print_run") for c in s["cards"]}
        if len(nums) == 1 and None not in nums:
            s["base_numbered_to"] = nums.pop()
        subsets.append(s)
    carry_over_research(subsets, existing)

    warnings = []
    for s in subsets:
        nums = [c["card_number"] for c in s["cards"]]
        if nums and s["type"] in ("base", "insert") and all(n.isdigit() for n in nums):
            ints = [int(n) for n in nums]
            lo, hi = min(ints), max(ints)
            if hi - lo + 1 != len(set(ints)):
                missing = sorted(set(range(lo, hi + 1)) - set(ints))
                if len(missing) > 10:
                    continue
                outliers = [n for n in ints if n > (sorted(ints)[len(ints) // 2] + len(ints))
                            or n < (sorted(ints)[len(ints) // 2] - len(ints))]
                warnings.append(f"{s['name']}: numbers {lo}-{hi} are not contiguous"
                                + (f"; out-of-range cards {outliers}" if outliers else "")
                                + (f"; gaps {missing[:10]}" if missing and len(missing) <= 10 else ""))
        dup = {n for n in nums if n and nums.count(n) > 1}
        if dup:
            warnings.append(f"{s['name']}: duplicate card numbers {sorted(dup)[:10]}")

    base = [dict(c, subset=s["name"]) for s in subsets if s["type"] == "base" for c in s["cards"]]
    total = sum(len(s["cards"]) for s in subsets)
    ex = existing or {}
    data = OrderedDict(
        id=args.set_id,
        manufacturer=args.manufacturer,
        brand=args.brand or ex.get("brand") or " ".join(args.name.split()[1:-1]),
        name=args.name,
        sport=args.sport,
        league=args.league,
        season=args.season,
        release_date=args.release_date or ex.get("release_date"),
        release_notes=ex.get("release_notes"),
        sources=[f"Official Topps checklist: {os.path.basename(args.file)}"] + (
            [args.source_url] if args.source_url else []),
        data_status=f"Imported from official Topps checklist on {dt.date.today().isoformat()}. "
                    "Formats/odds carried over from research data where the checklist has none.",
        totals={"cards_reported": total, "subsets_reported": len(subsets), "base": len(base)},
        formats=ex.get("formats", []),
        subsets=subsets,
        base_checklist=base,
        import_warnings=warnings,
    )
    return data


# --------------------------------------------------------------------------------------
# CSV export (same columns as seed-data/*.csv)
# --------------------------------------------------------------------------------------
def write_csvs(out_dir):
    sets = [json.load(open(os.path.join(out_dir, f), encoding="utf-8"))
            for f in sorted(os.listdir(out_dir)) if f.endswith(".json") and not f.startswith("_")]

    def w(name, header, rows):
        with open(os.path.join(out_dir, name), "w", newline="", encoding="utf-8") as f:
            cw = csv.writer(f)
            cw.writerow(header)
            cw.writerows(rows)

    def v(x):
        return "" if x is None else (";".join(x) if isinstance(x, list) else x)

    w("sets.csv", ["set_id", "name", "manufacturer", "brand", "sport", "league", "season",
                   "release_date", "base_count", "total_cards_reported"],
      [[d["id"], d["name"], d["manufacturer"], d["brand"], d["sport"], d["league"], d["season"],
        v(d["release_date"]), d["totals"]["base"], d["totals"]["cards_reported"]] for d in sets])
    w("formats.csv", ["set_id", "format_code", "name", "packs_per_box", "cards_per_pack",
                      "boxes_per_case", "guaranteed", "msrp_usd"],
      [[d["id"], f["code"], f["name"], v(f.get("packs_per_box")), v(f.get("cards_per_pack")),
        v(f.get("boxes_per_case")), v(f.get("guaranteed")), v(f.get("msrp_usd"))]
       for d in sets for f in d["formats"]])
    w("subsets.csv", ["set_id", "subset", "type", "card_count", "base_numbered_to", "hobby_odds",
                      "exclusive_to_formats", "notes"],
      [[d["id"], s["name"], s["type"], v(s.get("card_count")), v(s.get("base_numbered_to")),
        v(s.get("hobby_odds")), v(s.get("exclusive_to_formats")), v(s.get("notes"))]
       for d in sets for s in d["subsets"]])
    w("parallels.csv", ["set_id", "subset", "parallel", "print_run", "exclusive_to_formats",
                        "hobby_odds", "notes"],
      [[d["id"], s["name"], p["name"], v(p.get("print_run")), v(p.get("exclusive_to_formats")),
        v(p.get("hobby_odds")), v(p.get("notes"))]
       for d in sets for s in d["subsets"] for p in s["parallels"]])
    w("cards.csv", ["set_id", "subset", "card_number", "player", "team", "rookie", "print_run", "notes"],
      [[d["id"], s["name"], c["card_number"], c["player"], c["team"], c["rookie"],
        v(c.get("print_run")), v(c.get("notes"))]
       for d in sets for s in d["subsets"] for c in s["cards"]])


# --------------------------------------------------------------------------------------
def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("file")
    ap.add_argument("--set-id", required=True)
    ap.add_argument("--name", required=True)
    ap.add_argument("--sport", required=True)
    ap.add_argument("--league", required=True, choices=sorted(TEAMS) + ["MLB", "NHL", "OTHER"])
    ap.add_argument("--season", required=True)
    ap.add_argument("--release-date")
    ap.add_argument("--manufacturer", default="Topps (Fanatics)")
    ap.add_argument("--brand")
    ap.add_argument("--source-url")
    ap.add_argument("--existing", help="seed-data folder holding research JSON to carry formats from")
    ap.add_argument("--out", required=True)
    ap.add_argument("--write-csv", action="store_true")
    ap.add_argument("--debug", action="store_true")
    args = ap.parse_args(argv)

    rows = extract_rows(args.file)
    p = Parser(args.league, debug=args.debug)
    for sheet, cells in rows:
        p.feed(sheet, cells)

    existing = None
    if args.existing:
        ep = os.path.join(args.existing, args.set_id + ".json")
        if os.path.exists(ep):
            existing = json.load(open(ep, encoding="utf-8"))

    data = build_set(args, p, existing)
    os.makedirs(args.out, exist_ok=True)
    with open(os.path.join(args.out, args.set_id + ".json"), "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    if p.unparsed:
        with open(os.path.join(args.out, f"_{args.set_id}.unparsed.txt"), "w", encoding="utf-8") as f:
            for sheet, cells in p.unparsed:
                f.write(f"[{sheet}] " + " | ".join(cells) + "\n")
    if args.write_csv:
        write_csvs(args.out)
    print(f"{args.set_id}: {data['totals']['cards_reported']} cards, "
          f"{len(data['subsets'])} subsets, {sum(len(s['parallels']) for s in data['subsets'])} parallels, "
          f"{len(p.unparsed)} unparsed rows")
    for w in data["import_warnings"]:
        print("  warning:", w)


if __name__ == "__main__":
    main()
