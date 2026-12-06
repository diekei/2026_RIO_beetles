"""Reproduce C, H and bootstrap CIs for every H. diekei estimate from the paper's public data
(github.com/diekei/2026_EE_diekei_dicliptera_speciation), following 2026_EE_script_RI_estimate.R."""
import csv, json, sys, numpy as np
D = sys.argv[1]; rng = np.random.default_rng(1830); NB = 10000
ri = lambda C, H: 1 - 2 * H / (H + C)
q = lambda v: (float(np.quantile(v, 0.025)), float(np.quantile(v, 0.975)))
def rd(f): return list(csv.DictReader(open(f"{D}/data/{f}")))
def boot_binary(C, H):          # resample individual events (bootstrap_RI_binary)
    x = np.r_[np.zeros(C), np.ones(H)]; s = rng.choice(x, (NB, len(x))).sum(1); return q(1 - 2 * s / len(x))
def boot_probs(pC, pH, nC, nH): # parametric bootstrap from published proportions (bootstrap_RI_from_probs)
    c = rng.binomial(nC, pC, NB) / nC; h = rng.binomial(nH, pH, NB) / nH; return q(ri(c, h))
def boot_weighted(Crows, Hrows):# resample batches/families, weighted proportions
    Cs, Ct = np.array([r[0] for r in Crows], float), np.array([r[1] for r in Crows], float)
    Hs, Ht = np.array([r[0] for r in Hrows], float), np.array([r[1] for r in Hrows], float)
    i = rng.integers(0, len(Cs), (NB, len(Cs))); j = rng.integers(0, len(Hs), (NB, len(Hs)))
    return q(ri(Cs[i].sum(1) / Ct[i].sum(1), Hs[j].sum(1) / Ht[j].sum(1))), Cs.sum() / Ct.sum(), Hs.sum() / Ht.sum()
out = {}
def put(key, C, H, ci, how, C_desc, H_desc): out[key] = dict(C=float(C), H=float(H), RI=round(float(ri(C, H)), 4), lo=round(ci[0], 4), hi=round(ci[1], 4), how=how, C_desc=C_desc, H_desc=H_desc)
# ---- M x D, laboratory
for k, n, who, own, oth in [("MD|lab|habitat|1", 37, "M-race", "Mikania", "Dicliptera"), ("MD|lab|habitat|2", 92, "D-race", "Dicliptera", "Mikania")]:
    out[k] = dict(choice=[n, n], how="exact binomial", C_desc=f"{who} beetles choosing {own}: {n} of {n}", H_desc=f"{who} beetles choosing {oth}: 0 of {n}")
for k, C, H, f, m in [("MD|lab|sexual|1", 18, 4, "M-race", "D-race"), ("MD|lab|sexual|2", 24, 16, "D-race", "M-race")]:
    put(k, C, H, boot_binary(C, H), "bootstrap of mating outcomes", f"{f} females mating with {f} males: {C}", f"{f} females mating with {m} males: {H}")
egg = [r for r in rd("02_2026_EE_vis_egg.csv") if r["htc"] not in ("na", "NA", "") and float(r["prod"]) > 0 and float(r["value"]) > 0]
eggb = lambda p: [(float(r["htc"]), float(r["prod"])) for r in egg for _ in range(int(float(r["value"]))) if r["pair"] == p]
for k, cp, hp, f, m in [("MD|lab|prehatching|1", "mm", "md", "M-race", "D-race"), ("MD|lab|prehatching|2", "dd", "dm", "D-race", "M-race")]:
    ci, C, H = boot_weighted(eggb(cp), eggb(hp)); put(k, C, H, ci, "bootstrap of egg batches",
        f"hatching of eggs from {f} females x {f} males (weighted): {C:.4f}", f"hatching of eggs from {f} females x {m} males (weighted): {H:.4f}")
larv = [r for r in rd("03_2026_EE_vis_larval_performance.csv") if r["stg mik"] == "Reaching adulthood"]
lv = lambda p, food: [(float(r[f"succ {food}"]), float(r[f"tot {food}"])) for r in larv if r["pair"] == p]
for k, cp, hp, food, f, host in [("MD|lab|hybrid inviability|1", "mm", "md", "mik", "M-race", "Mikania"), ("MD|lab|hybrid inviability|2", "dd", "dm", "dic", "D-race", "Dicliptera")]:
    ci, C, H = boot_weighted(lv(cp, food), lv(hp, food)); put(k, C, H, ci, "bootstrap of families",
        f"{f} larvae reaching adulthood on {host}: {C:.4f}", f"F1 larvae ({f} mothers) reaching adulthood on {host}: {H:.4f}")
# ---- M x D, field cages
fid = {}
for r in rd("04_2026_EE_data_fidelity.csv"):
    if r["arr"] in ("sep", "check"): a = fid.setdefault((r["arr"], r["race"]), [0, 0]); a[0] += int(r["mik"]); a[1] += int(r["dic"])
arrname = {"check": "sympatry-like", "sep": "parapatry-like"}
for (arr, race), (mik, dic) in fid.items():
    C, H = (mik, dic) if race == "mrace" else (dic, mik); who = "M-race" if race == "mrace" else "D-race"; own, oth = ("Mikania", "Dicliptera") if race == "mrace" else ("Dicliptera", "Mikania")
    put(f"MD|cage|habitat ({arrname[arr]})|{1 if race == 'mrace' else 2}", C, H, boot_binary(C, H), "bootstrap of host sightings", f"{who} sightings on {own}: {C}", f"{who} sightings on {oth}: {H}")
mat = {}
for r in rd("06_2026_EE_data_choice_mating.csv"):
    if r["arr"] in ("sep", "check"): a = mat.setdefault((r["arr"], r["male"]), [0, 0]); a[0] += int(r["par"]); a[1] += int(r["hyb"])
for arr in ("check", "sep"):
    mP, mH = mat[(arr, "mrace")]; dP, dH = mat[(arr, "drace")]
    put(f"MD|cage|sexual ({arrname[arr]}, male-based)|1", mP, mH, boot_binary(mP, mH), "bootstrap of mating pairs", f"M-race males paired with M-race females: {mP}", f"M-race males paired with D-race females: {mH}")
    put(f"MD|cage|sexual ({arrname[arr]}, male-based)|2", dP, dH, boot_binary(dP, dH), "bootstrap of mating pairs", f"D-race males paired with D-race females: {dP}", f"D-race males paired with M-race females: {dH}")
    put(f"MD|cage|sexual ({arrname[arr]}, female-based)|1", mP, dH, boot_binary(mP, dH), "bootstrap of mating pairs", f"M-race females paired with M-race males: {mP}", f"M-race females paired with D-race males: {dH}")
    put(f"MD|cage|sexual ({arrname[arr]}, female-based)|2", dP, mH, boot_binary(dP, mH), "bootstrap of mating pairs", f"D-race females paired with D-race males: {dP}", f"D-race females paired with M-race males: {mH}")
# ---- M x L (Matsubayashi et al. 2011, published summaries)
for k, n, who, own, oth in [("ML|lab|habitat|1", 86, "M-race", "Mikania", "Leucas"), ("ML|lab|habitat|2", 68, "L-race", "Leucas", "Mikania")]:
    out[k] = dict(choice=[n, n], how="exact binomial", C_desc=f"{who} beetles choosing {own}: {n} of {n}", H_desc=f"{who} beetles choosing {oth}: 0 of {n}")
for k, pC, pH, nC, nH, cd, hd, how in [
    ("ML|lab|sexual|1", .63, .74, 59, 64, "mating success, M-race male x M-race female: 0.63 (59 attempts)", "mating success, L-race male x M-race female: 0.74 (64 attempts)", "parametric bootstrap from published proportions"),
    ("ML|lab|sexual|2", .79, .76, 64, 59, "mating success, L-race male x L-race female: 0.79 (64 attempts)", "mating success, M-race male x L-race female: 0.76 (59 attempts)", "parametric bootstrap from published proportions"),
    ("ML|lab|prehatching|1", .723, .702, 1302, 1130, "hatching, M-race female x M-race male: 0.723 (1302 eggs)", "hatching, M-race female x L-race male: 0.702 (1130 eggs)", "parametric bootstrap from published proportions"),
    ("ML|lab|prehatching|2", .643, .678, 1075, 978, "hatching, L-race female x L-race male: 0.643 (1075 eggs)", "hatching, L-race female x M-race male: 0.678 (978 eggs)", "parametric bootstrap from published proportions"),
    ("ML|lab|hybrid inviability|1", .64, .65, 100, 60, "M-race larvae reaching adulthood on Mikania: 0.64 (100 larvae)", "F1 (M-race mothers) reaching adulthood on Mikania: 0.65 (60 larvae)", "parametric bootstrap from published proportions"),
    ("ML|lab|hybrid inviability|2", .81, .79, 100, 70, "L-race larvae reaching adulthood on Leucas: 0.81 (100 larvae)", "F1 (L-race mothers) reaching adulthood on Leucas: 0.79 (70 larvae)", "parametric bootstrap from published proportions")]:
    put(k, pC, pH, boot_probs(pC, pH, nC, nH), how, cd, hd)
for arr, cage, mC, mH, lC, lH in [("parapatry-like", "S-cage", 12, 0, 16, 0), ("sympatry-like", "C-cage", 16, 1, 15, 2)]:
    put(f"ML|cage|sexual ({arr})|1", mC, mH, boot_binary(mC, mH), "bootstrap of mating pairs", f"M-race females paired with M-race males: {mC}", f"M-race females paired with L-race males: {mH}")
    put(f"ML|cage|sexual ({arr})|2", lC, lH, boot_binary(lC, lH), "bootstrap of mating pairs", f"L-race females paired with L-race males: {lC}", f"L-race females paired with M-race males: {lH}")
# ML field cages: Matsubayashi et al. 2013 BJLS (host sightings: Table 3, sexes pooled; mating pairs: Table 2)
for arr, mC, mH, lC, lH in [("parapatry-like", 167 + 192, 8 + 5, 156 + 166, 2 + 1), ("sympatry-like", 206 + 195, 2 + 0, 148 + 157, 0 + 0)]:
    put(f"ML|cage|habitat ({arr})|1", mC, mH, boot_binary(mC, mH), "bootstrap of host sightings", f"M-race sightings on Mikania: {mC}", f"M-race sightings on Leucas: {mH}")
    put(f"ML|cage|habitat ({arr})|2", lC, lH, boot_binary(lC, lH), "bootstrap of host sightings", f"L-race sightings on Leucas: {lC}", f"L-race sightings on Mikania: {lH}")
json.dump(out, open(sys.argv[2], "w"), indent=1)
for k, v in out.items(): print(k, "RI", v.get("RI", "choice " + str(v.get("choice"))), "CI", v.get("lo"), v.get("hi"))
