"""Extract RIO v1 terms from the Evolution Letters supplement into JSON + CSV.
Usage: python3 -I extract.py <supplement.xlsx> <outdir>
"""
import sys, json, csv, re
import openpyxl

src, out = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(src, data_only=True)
clean = lambda s: re.sub(r"\s+", " ", str(s)).strip() if s is not None else ""

# --- Components (Table S3) and contexts (Table S4)
def terms(sheet, prefix):
    rows = []
    for r in wb[sheet].iter_rows(min_row=3, values_only=True):
        if r[1] and str(r[1]).startswith(prefix):
            path = [p.strip() for p in str(r[2]).split("<")]
            rows.append({"code": r[1], "term": clean(r[0]), "path": " < ".join(path),
                         "definition": clean(r[3]), "example": clean(r[4]),
                         "notes": clean(r[5]) if len(r) > 5 and prefix == "C" else ""})
    return rows

components = terms("Table S3 (RI Component)", "C")
# Sex-/timescale-specific refinements (C0052-C0077) are named only inside parent definitions
for parent in list(components):
    text = parent["definition"] + " " + parent["example"]
    for name, code in re.findall(r"“([^”]+)” \(RIO code: (C\d{4})\)", text):
        components.append({"code": code, "term": name, "path": parent["path"] + " < " + name,
                           "definition": f"Refinement of '{parent['term']}' ({parent['code']}) named in its definition in Table S3.",
                           "example": "", "notes": ""})
components.sort(key=lambda c: c["code"])
contexts = terms("Table S4 (RI Context)", "T")

# --- Directions (Tables S5a/b/c): code | term | C set | H set | interpretation
def parse_set(s):
    s = clean(s)
    return sorted(re.findall(r"[CHSU]\(([^)]*)\)", s))

directions = []
for sheet, kind in [("TabS5a (Direction interactions)", "interaction"),
                    ("TabS5b (Direction individual)", "individual"),
                    ("TabS5c (Direction occurrence)", "cooccurrence")]:
    for r in wb[sheet].iter_rows(values_only=True):
        for j, c in enumerate(r):
            if isinstance(c, str) and re.fullmatch(r"D\d{4}", c):
                term, cval, hval, interp = (clean(x) for x in r[j + 1:j + 5])
                cset, hset = parse_set(cval), parse_set(hval)
                if not hset:  # the "unknown / no appropriate option" fallback rows
                    continue
                directions.append({"code": c, "type": kind, "term": term,
                                   "C": cset, "H": hset, "interpretation": interp})
                break

# Fallback terms (used when no specific row matches)
fallback = {"D0000": "Isolation", "D0001": "Isolation // Isolation of lineage 1",
            "D0002": "Isolation // Isolation of lineage 2"}

glossary = [{"term": clean(r[0]), "definition": clean(r[1])}
            for r in wb["Table S2 (RIO glossary)"].iter_rows(min_row=3, values_only=True) if r[0] and r[1]]
# Quick-start guide (intro sheet)
intro = [str(r[0]).strip() for r in wb["Introduction to using RIO"].iter_rows(values_only=True) if r[0]]

# Worked examples (Table S1): grouped rows share taxa/description/reference via merged cells -> forward fill
examples, last = [], {}
for r in wb["Table S1 (worked RIO examples)"].iter_rows(min_row=4, values_only=True):
    if r[0] is None: continue
    keep = {"l1": r[1], "l2": r[2], "description": r[3], "component": r[6], "context": r[8], "doi": r[10], "ref": r[11]}
    for k, v in keep.items():
        if v not in (None, "", "None"): last[k] = clean(v)
    codes = re.findall(r"[CDT]\d{4}", str(r[9]))
    calc = str(r[5])
    kind = "SU" if re.search(r"S / \(?S \+ U", calc) else "HC"
    num = lambda sym: (lambda m: float(m.group(1)) if m else None)(re.search(r"\n" + sym + r" = [^=\n]*= ~?([0-9.e+]+)", calc))
    va, vb = (num("U"), num("S")) if kind == "SU" else (num("C"), num("H"))
    examples.append({"kind": kind, "a": va, "b": vb, "n": int(r[0]), "l1": last.get("l1", ""), "l2": last.get("l2", ""), "description": last.get("description", ""),
                     "RI": r[4], "calc": str(r[5]).strip(), "component": last.get("component", ""), "direction": clean(r[7]),
                     "context": last.get("context", ""), "report": clean(r[9]), "C": codes[0], "D": codes[1], "T": codes[2],
                     "doi": last.get("doi", ""), "ref": last.get("ref", "")})

version = sys.argv[3] if len(sys.argv) > 3 else "RIO v1"
data = {"version": version, "glossary": glossary, "intro": intro, "examples": examples,
        "components": components, "contexts": contexts,
        "directions": directions, "direction_fallback": fallback}
json.dump(data, open(f"{out}/rio_terms.json", "w"), indent=1)

for name, rows in [("components", components), ("contexts", contexts)]:
    with open(f"{out}/rio_{name}.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=rows[0].keys()); w.writeheader(); w.writerows(rows)
with open(f"{out}/rio_directions.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["code", "type", "term", "C_set", "H_set", "interpretation"])
    for d in directions:
        w.writerow([d["code"], d["type"], d["term"], " & ".join(d["C"]), " & ".join(d["H"]), d["interpretation"]])

print(len(components), "components;", len(contexts), "contexts;", len(directions), "direction rows")
