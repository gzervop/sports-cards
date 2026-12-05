#!/usr/bin/env python3
"""Compare an imported (official) set JSON against the research JSON and print a Markdown report.

Usage: python3 compare.py OFFICIAL.json RESEARCH.json > report.md
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from topps_import import match_subsets  # noqa: E402


def norm(s):
    s = (s or "").lower().replace("&", "and")
    s = re.sub(r"\b(cards?|set|the)\b", " ", s)
    return re.sub(r"[^a-z0-9]+", "", s)


def pnorm(s):
    import unicodedata
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def main(off_path, res_path):
    off, res = json.load(open(off_path)), json.load(open(res_path))
    out = [f"# {off['name']}: official checklist vs research data", ""]
    t_o, t_r = off["totals"], res["totals"]
    out += ["| | Official | Research |", "|---|---|---|",
            f"| Total cards | {t_o['cards_reported']} | {t_r.get('cards_reported')} |",
            f"| Subsets | {t_o['subsets_reported']} | {t_r.get('subsets_reported')} |",
            f"| Base cards | {t_o['base']} | {t_r.get('base')} |", ""]

    m = match_subsets(off["subsets"], res["subsets"])
    used = {r["name"] for r, _ in m.values()}
    only_o = [o for o in off["subsets"] if o["name"] not in m]
    only_r = [r for r in res["subsets"] if r["name"] not in used]
    out += ["## Subsets only in the official checklist", ""]
    out += [f"- {o['name']} ({o['type']}, {o.get('card_count')} cards)" for o in only_o] or ["- none"]
    out += ["", "## Subsets only in the research data", ""]
    out += [f"- {r['name']} ({r['type']}, {r.get('card_count')} cards)" for r in only_r] or ["- none"]
    out += ["", "## Matched subsets (official name → research name)", "",
            "| Official | Research | Official cards | Research cards | Match score |", "|---|---|---|---|---|"]
    for o in off["subsets"]:
        if o["name"] in m:
            r, sc = m[o["name"]]
            flag = " ⚠️" if (r.get("card_count") is not None and r.get("card_count") != o.get("card_count")) else ""
            out.append(f"| {o['name']} | {r['name']} | {o.get('card_count')} | {r.get('card_count')}{flag} | {sc} |")
    out.append("")
    O = {o["name"]: o for o in off["subsets"]}
    R = {o["name"]: m[o["name"]][0] for o in off["subsets"] if o["name"] in m}
    out += ["## Parallels", ""]
    has_official = any(p.get("source") != "research" for o in off["subsets"] for p in o["parallels"])
    if not has_official:
        carried = sum(1 for o in off["subsets"] if o["parallels"])
        no_par = [o["name"] for o in off["subsets"] if not o["parallels"]]
        out.append(f"The official checklist lists no parallels or print runs. Parallels were carried over from "
                   f"the research data for {carried} matched subsets. Subsets with no parallel data: "
                   + (", ".join(no_par) or "none") + ".")
    else:
        for k in O:
            if k not in R:
                continue
            po = {pnorm(p["name"]): p for p in O[k]["parallels"] if p.get("source") != "research"}
            pr = {pnorm(p["name"]): p for p in R[k]["parallels"]}
            lines = [f"  - only official: {po[n]['name']} ({po[n].get('print_run') or 'unnumbered'})" for n in po if n not in pr]
            lines += [f"  - print run: {po[n]['name']} official {po[n].get('print_run')} vs research {pr[n].get('print_run')}"
                      for n in po if n in pr and po[n].get("print_run") != pr[n].get("print_run")]
            lines += [f"  - only research: {pr[n]['name']} ({pr[n].get('print_run') or 'unnumbered'})" for n in pr if n not in po]
            if lines:
                out += [f"- **{O[k]['name']}**"] + lines
    out.append("")

    out += ["## Card-level differences", "",
            "Research data only has card lists for its base subsets, so only those can be compared card by card.", ""]
    rcards = {}
    for c in res["base_checklist"]:
        rcards.setdefault(c["subset"], {})[c["card_number"]] = c
    diffs = []
    for o in off["subsets"]:
        if o["name"] not in R or R[o["name"]]["name"] not in rcards:
            continue
        rc = rcards[R[o["name"]]["name"]]
        oc = {c["card_number"]: c for c in o["cards"]}
        for n in sorted(set(oc) | set(rc), key=lambda x: (len(x), x)):
            a, b = oc.get(n), rc.get(n)
            if not a:
                diffs.append(f"| {o['name']} | {n} | not in official | {b['player']} |")
            elif not b:
                diffs.append(f"| {o['name']} | {n} | {a['player']} | not in research |")
            else:
                d = []
                if pnorm(a["player"]) != pnorm(b["player"]):
                    d.append(f"player: {b['player']}")
                if a["team"] and b["team"] and pnorm(a["team"]) != pnorm(b["team"]):
                    d.append(f"team: {b['team']} (official {a['team']})")
                if a["rookie"] != b["rookie"]:
                    d.append(f"rookie flag: {b['rookie']} (official {a['rookie']})")
                if d:
                    diffs.append(f"| {o['name']} | {n} | {a['player']} | {'; '.join(d)} |")
    out.append(f"{len(diffs)} differences.")
    out.append("")
    if diffs:
        out += ["| Subset | # | Official | Research |", "|---|---|---|---|"] + diffs[:300]
    print("\n".join(out))


if __name__ == "__main__":
    main(*sys.argv[1:3])
