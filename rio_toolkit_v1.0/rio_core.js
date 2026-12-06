/* RIO classifier core: question trees, direction lookup, RI calculation.
   Pure functions; used by the web app and by the node tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.RIOCore = factory;
})(this, function (DATA) {
  "use strict";
  const byCode = {};
  [...DATA.components, ...DATA.contexts].forEach(t => (byCode[t.code] = t));
  DATA.directions.forEach(d => (byCode[d.code] = d));
  Object.entries(DATA.direction_fallback).forEach(([c, term]) => (byCode[c] = byCode[c] || { code: c, term }));
  const term = code => (byCode[code] ? byCode[code].term : "?");

  /* ---------------- Component tree ----------------
     Each option: label, code (term selected if you stop here) and optional next node.
     Sub-trees for parental vs F1 generation share wording; codes are [parental, F1]. */
  const pick = (pair, f1) => (Array.isArray(pair) ? pair[f1 ? 1 : 0] : pair);
  function componentNode(id) {
    const f1 = id.startsWith("f1_");
    const k = id.replace(/^f1_/, "");
    const who = f1 ? "F1 hybrids and the parental lineages" : "the two lineages";
    const N = {
      start: { q: "At what stage does the barrier you measured act?",
        help: "A hybrid zygote is a fertilised egg/seed of mixed parentage. Choose the last option if the measure mixes stages (e.g. eggs hatched per cross, which mixes fertilisation and embryo survival).",
        opts: [
          { label: "Before a hybrid zygote forms (prezygotic): habitat/host choice, timing, mate choice, mating, gamete transfer, fertilisation", code: "C0001", next: "pre" },
          { label: "After a hybrid zygote forms (postzygotic): hybrid survival, development, fertility, mating success", code: "C0002", next: "post" },
          { label: "The measure spans both stages, or they can't be separated", code: "C0000" } ] },
      pre: { q: "Which part of the prezygotic sequence does it capture?",
        opts: [
          { label: "Survival/viability of immigrants in the other lineage's environment (e.g. larvae reared on the other race's host plant)", code: "C0004" },
          { label: "Whether individuals of the two lineages meet at all (pre-encounter): where or when they are reproductively active", code: "C0006", next: "preenc" },
          { label: "What happens once they meet (post-encounter): mating, gamete transfer, fertilisation", code: "C0016", next: "postenc" },
          { label: "Not sure / combines several of these", code: "C0001" } ] },
      post: { q: "Is the barrier due to F1 hybrid individuals (their traits, or how they interact with others)?",
        opts: [
          { label: "Yes, F1 hybrids", code: "C0003", next: "f1" },
          { label: "No / can't tell: later generations, backcrosses, hybrids of unknown generation (e.g. hybrid-zone cline fitness)", code: "C0002" } ] },
      f1: { q: "Which aspect of the F1 hybrids?",
        opts: [
          { label: "Viability: survival, development, health of F1 hybrids", code: "C0005" },
          { label: "Whether F1s meet other individuals (pre-encounter): where or when they are reproductively active", code: "C0007", next: "f1_preenc" },
          { label: "What happens once F1s meet others (post-encounter): mating, gamete transfer, F1 fertility, fertilisation", code: "C0017", next: "f1_postenc" },
          { label: "Not sure / combines several of these", code: "C0003" } ] },
      preenc: { q: `Is the separation between ${who} in space or in time?`,
        opts: [
          { label: "Space: habitat, host, range, microhabitat", code: ["C0008", "C0009"], next: "spatial" },
          { label: "Time: season, time of day, tidal/lunar cycle, year", code: ["C0014", "C0015"] },
          { label: "Not sure / both", code: ["C0006", "C0007"] } ] },
      spatial: { q: "How was spatial separation measured?",
        opts: [
          { label: "Habitat or host preference: behavioural choice experiments, or observed dispersal/settling tendency (e.g. host-choice tests)", code: ["C0010", "C0011"] },
          { label: "Predicted: occupancy data combined with niche/environment modelling", code: ["C0012", "C0013"] },
          { label: "Occupancy or overlap data alone (range, habitat, microhabitat such as host plants), a combination of the above, or not sure", code: ["C0008", "C0009"] } ] },
      postenc: { q: "What does the measure capture?",
        opts: [
          { label: "Gametes carried between individuals by a vector (pollinators, other animals, wind, water)", code: ["C0018", "C0019"], next: "vector" },
          { label: "Individuals pairing up or mating (mate choice, courtship, copulation)", code: ["C0036", "C0037"], next: "pairing" },
          { label: "Gamete quantity or performance before any interaction (e.g. egg, sperm or pollen number/viability)", code: ["C0044", "C0045"], next: "fertility" },
          { label: "What happens after gametes/tissues of the two parties interact (fertilisation success, pollen-tube growth, conspecific sperm precedence), with transfer rate, gamete quantity and hybrid viability ruled out", code: ["C0050", "C0051"] },
          { label: "Not sure / combines several of these", code: ["C0016", "C0017"] } ] },
      vector: { q: "Is the vector biotic or abiotic?",
        opts: [
          { label: "Biotic (animal pollinators or other animals)", code: ["C0020", "C0021"], next: "bvec" },
          { label: "Abiotic (wind, water)", code: ["C0028", "C0029"], next: "avec" },
          { label: "Not sure / both", code: ["C0018", "C0019"] } ] },
      bvec: { q: "What exactly was measured?",
        opts: [
          { label: "A proxy for gametes being carried (e.g. pollinator responses to flowers or models, without actual transfer)", code: ["C0022", "C0023"] },
          { label: "The actual rate of carrying between individuals (e.g. sequential visits within vs between lineages, pollen-dye transfer)", code: ["C0024", "C0025"] },
          { label: "Physical transfer success after carrying (mechanical fit of reproductive structures)", code: ["C0026", "C0027"] },
          { label: "Not sure", code: ["C0020", "C0021"] } ] },
      avec: { q: "What exactly was measured?",
        opts: [
          { label: "A proxy for gametes being carried", code: ["C0030", "C0031"] },
          { label: "The actual rate of carrying between individuals", code: ["C0032", "C0033"] },
          { label: "Physical transfer success after carrying (mechanical fit)", code: ["C0034", "C0035"] },
          { label: "Not sure", code: ["C0028", "C0029"] } ] },
      pairing: { q: "What exactly was measured?",
        opts: [
          { label: "A proxy for pairing: preference, attraction, time spent near, response to signals/pheromones", code: ["C0038", "C0039"] },
          { label: "Actual pairing/mating: who paired or mated with whom (choice or no-choice trials, mating observations)", code: ["C0040", "C0041"] },
          { label: "Gamete transfer success after pairing (mechanical / genital incompatibility)", code: ["C0042", "C0043"] },
          { label: "Not sure", code: ["C0036", "C0037"] } ] },
      fertility: { q: "Quantity or performance of gametes?",
        opts: [
          { label: "Quantity produced/released (e.g. number of eggs, sperm, ovules, pollen)", code: ["C0046", "C0047"] },
          { label: "Performance before interacting (e.g. sperm motility, pollen viability)", code: ["C0048", "C0049"] },
          { label: "Not sure / both", code: ["C0044", "C0045"] } ] },
    };
    const n = N[k];
    if (!n) return null;
    return { id, q: n.q, help: n.help || "",
      opts: n.opts.map(o => ({ label: o.label, code: pick(o.code, f1), next: o.next ? (f1 && !o.next.startsWith("f1") ? "f1_" + o.next : o.next) : null })) };
  }

  // Refinements (sex- or timescale-specific terms, C0052-C0077) are direct children by path
  function refinements(code) {
    const t = byCode[code];
    if (!t || !t.path) return [];
    return DATA.components.filter(c => c.path.startsWith(t.path + " < ") && c.path.split(" < ").length === t.path.split(" < ").length + 1 && +c.code.slice(1) >= 52);
  }

  /* ---------------- Context tree ---------------- */
  const L = (s, n) => s.replace(/\{L1\}/g, n[0]).replace(/\{L2\}/g, n[1]);
  function contextNode(id, names) {
    names = names || ["lineage 1", "lineage 2"];
    const N = {
      start: { q: "How were the data collected?",
        opts: [
          { label: "Observation only: natural populations recorded with no manipulation of organisms or environment", code: "T0001", next: "obs" },
          { label: "Experiment: any manipulation or transplant of organisms or their environment (crosses, lab, cages, common garden, transplants)", code: "T0005", next: "exp" },
          { label: "A mixture of observation and experiment, or unclear", code: "T0000" } ] },
      obs: { q: "Where were the observations made?", help: "Range means geographic distribution (latitude, longitude, elevation), not microhabitat. Lineages on different but intermixed host plants count as sympatric.",
        opts: [
          { label: "Where only {L1} occurs (allopatric {L1} range)", code: "T0002" },
          { label: "Where only {L2} occurs (allopatric {L2} range)", code: "T0003" },
          { label: "Where both occur naturally (sympatry)", code: "T0004" },
          { label: "Several of these combined, or unclear", code: "T0001" } ] },
      exp: { q: "Was the experiment done in the actual, unmodified natural habitat?",
        help: "Per the RIO authors (J. Walker, pers. comm. 2026): unless done in the actual unmodified habitat, it is ex-situ, even if the lab or cage lies inside a lineage's native range.",
        opts: [
          { label: "Yes: in the wild, habitat not modified (in-situ)", code: "T0006", next: "insitu" },
          { label: "No: lab, greenhouse, field cage, common garden or otherwise modified setting (ex-situ)", code: "T0010", next: "exsitu" },
          { label: "Mixture of in-situ and ex-situ, or unclear", code: "T0005" } ] },
      insitu: { q: "Where in nature was it done?", help: "Range means geographic distribution, not microhabitat.",
        opts: [
          { label: "Where only {L1} occurs", code: "T0007" },
          { label: "Where only {L2} occurs", code: "T0008" },
          { label: "Where both occur naturally (sympatry)", code: "T0009" },
          { label: "Several of these combined, or unclear", code: "T0006" } ] },
      exsitu: { q: "Was the setup designed to include habitat features that differ between the lineages' native environments (e.g. host, soil, temperature)?",
        opts: [
          { label: "Yes, features of {L1}'s environment only", code: "T0011" },
          { label: "Yes, features of {L2}'s environment only", code: "T0012" },
          { label: "Yes, features of both lineages' environments (e.g. both lineages' hosts present)", code: "T0013" },
          { label: "Deliberately resembles neither (features differ from both natives)", code: "T0014" },
          { label: "No: standard conditions not designed around those features, or unclear", code: "T0010" } ] },
    };
    const n = N[id];
    if (!n) return null;
    return { id, q: n.q, help: n.help || "", opts: n.opts.map(o => ({ label: L(o.label, names), code: o.code, next: o.next || null })) };
  }

  // Walk a tree with a list of chosen option indices -> {code, steps}
  function walk(nodeFn, answers, names) {
    let id = "start", code = null; const steps = [];
    for (const a of answers) {
      const n = nodeFn(id, names);
      if (!n) break;
      const o = n.opts[a];
      if (!o) throw new Error(`Bad answer ${a} at node ${id}`);
      steps.push({ q: n.q, a: o.label, code: o.code });
      code = o.code; id = o.next;
      if (!id) break;
    }
    return { code, steps, done: !id, next: id };
  }

  /* ---------------- Direction ---------------- */
  // Group symbols per measurement type. Interaction symbols are female x male.
  const SYMBOLS = {
    interaction: { C: ["11x11", "22x22"],
      H: ["11x22", "22x11", "11x12", "11x21", "22x12", "22x21", "12x11", "21x11", "12x22", "21x22"] },
    individual: { C: ["11", "22"], H: ["11", "22", "12", "21"] },
    cooccurrence: { C: ["11<22", "22<11", "11<12", "11<21", "22<12", "22<21"] } // U and S share these keys
  };
  function groupLabel(sym, kind, role, names) {
    const [a, b] = names;
    const ind = { "11": a, "22": b, "12": `F1 (${a} mother × ${b} father)`, "21": `F1 (${b} mother × ${a} father)` };
    if (kind === "interaction") { const [f, m] = sym.split("x"); return `${ind[f]} female(s) × ${ind[m]} male(s)`; }
    if (kind === "individual") {
      if (role === "C") return `${ind[sym]} individuals, non-hybrid situation (e.g. in own habitat or on own host / pure offspring)`;
      if (sym === "11" || sym === "22") return `${ind[sym]} individuals in a hybrid-generating situation (e.g. choosing or surviving on the other lineage's host/habitat)`;
      return `${ind[sym]} individuals`;
    }
    const [x, y] = sym.split("<"); return `${ind[x]}'s distribution relative to ${ind[y]}`;
  }
  const sameSet = (a, b) => a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]);
  function lookupDirection(kind, C, H) {
    if (kind === "cooccurrence") H = C; // U and S sets mirror each other
    const hit = DATA.directions.find(d => d.type === kind && sameSet(d.C, C) && sameSet(d.H, H));
    if (hit) return { code: hit.code, term: hit.term, interpretation: hit.interpretation, exact: true };
    // Fallbacks from the "unknown / no appropriate option" rows of Table S5
    const l1 = C.length && C.every(s => s.startsWith("11")), l2 = C.length && C.every(s => s.startsWith("22"));
    const code = !C.length ? "D0000" : l1 ? "D0001" : l2 ? "D0002" : "D0000";
    return { code, term: DATA.direction_fallback[code], interpretation: "No specific RIO term matches this combination; using the coarser fallback term.", exact: false };
  }
  // Swap lineage 1 <-> 2 (and F1 12 <-> 21) to get the mirrored estimate for the other lineage
  const swapSym = s => s.replace(/[12]/g, ch => (ch === "1" ? "2" : "1"));
  const mirror = syms => syms.map(swapSym);
  function suggestedType(code) {
    let t = byCode[code];
    while (t) {
      const m = /(individual-based|interaction-outcome|co-occurr?ence) RI measurement/i.exec(t.example || "");
      if (m) return m[1].toLowerCase().startsWith("individual") ? "individual" : m[1].toLowerCase().startsWith("interaction") ? "interaction" : "cooccurrence";
      const parts = (t.path || "").split(" < "); if (parts.length < 2) return null;
      const parentPath = parts.slice(0, -1).join(" < ");
      t = DATA.components.find(c => c.path === parentPath);
    }
    return null;
  }

  /* ---------------- RI calculation (Sobel & Chen 2014, as given in RIO Table S1) ---------------- */
  function calcRI(kind, a, b) { // kind "HC": a=C, b=H ; kind "SU": a=U, b=S
    a = +a; b = +b;
    if (!isFinite(a) || !isFinite(b) || a < 0 || b < 0 || a + b === 0) return NaN;
    return kind === "SU" ? 1 - b / (a + b) : 1 - (2 * b) / (a + b);
  }
  // Exact (Clopper-Pearson) binomial interval
  function lbeta(a, b) { return lgamma(a) + lgamma(b) - lgamma(a + b); }
  function lgamma(x) { // Lanczos
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
    x -= 1; let s = c[0]; for (let i = 1; i < g + 2; i++) s += c[i] / (x + i);
    const t = x + g + 0.5; return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(s);
  }
  function betacf(a, b, x) {
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - (qab * x) / qap;
    if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m; let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
      aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d;
      const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-14) break;
    }
    return h;
  }
  function ibeta(x, a, b) { // regularised incomplete beta I_x(a,b)
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(a * Math.log(x) + b * Math.log(1 - x) - lbeta(a, b));
    return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b;
  }
  function betaInv(p, a, b) { let lo = 0, hi = 1; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (ibeta(m, a, b) < p) lo = m; else hi = m; } return (lo + hi) / 2; }
  function clopperPearson(k, n, level = 0.95) {
    const al = (1 - level) / 2;
    return [k === 0 ? 0 : betaInv(al, k, n - k + 1), k === n ? 1 : betaInv(1 - al, k + 1, n - k)];
  }
  // Choice test: k of n trials chose the within-lineage option, rest the between-lineage option.
  // C = k/n, H = (n-k)/n  =>  RI = 2k/n - 1 ; exact CI transforms linearly.
  function choiceTestRI(k, n, level = 0.95) {
    k = +k; n = +n; if (!(n > 0) || k < 0 || k > n) return null;
    const [lo, hi] = clopperPearson(k, n, level);
    return { C: k / n, H: (n - k) / n, RI: 2 * k / n - 1, lo: 2 * lo - 1, hi: 2 * hi - 1, method: `exact binomial (Clopper-Pearson) CI; ${k}/${n} within-lineage choices` };
  }
  // Independent groups: C = kC/nC, H = kH/nH ; percentile parametric bootstrap
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function rbinom(n, p, rnd) { let k = 0; for (let i = 0; i < n; i++) if (rnd() < p) k++; return k; }
  function bootstrapRI(kind, kA, nA, kB, nB, opts = {}) {
    const reps = opts.reps || 5000, level = opts.level || 0.95, rnd = mulberry32(opts.seed || 20260527);
    [kA, nA, kB, nB] = [kA, nA, kB, nB].map(Number);
    if (!(nA > 0 && nB > 0) || kA < 0 || kB < 0 || kA > nA || kB > nB) return null;
    const est = calcRI(kind, kA / nA, kB / nB), sims = [];
    for (let i = 0; i < reps; i++) { const v = calcRI(kind, rbinom(nA, kA / nA, rnd) / nA, rbinom(nB, kB / nB, rnd) / nB); if (isFinite(v)) sims.push(v); }
    sims.sort((x, y) => x - y);
    const q = p => sims[Math.min(sims.length - 1, Math.max(0, Math.floor(p * sims.length)))];
    return { RI: est, lo: q((1 - level) / 2), hi: q(1 - (1 - level) / 2), method: `parametric bootstrap (${reps} reps, seed ${opts.seed || 20260527}); ${kA}/${nA} vs ${kB}/${nB}` };
  }

  /* ---------------- Barrier sequence: which life-cycle stages a component term covers ---------------- */
  const STAGES = ["Immigrant viability", "Spatial separation", "Temporal separation", "Transfer of meiotic products (vector or pairing)",
    "Fertility (gamete quantity or performance)", "Cross-fertility", "F1 hybrid viability", "F1 pre-encounter (spatial, temporal)",
    "F1 post-encounter (transfer, fertility)", "Later hybrid generations (not in RIO v1)"];
  const SPAN = { "RI": [0, 9], "Prezygotic": [0, 5], "Immigrant viability": [0, 0], "Pre-encounter": [1, 2], "Spatial separation": [1, 1],
    "Temporal separation": [2, 2], "Post-encounter": [3, 5], "Vector transfer of meiotic products": [3, 3], "Pairing transfer of meiotic products": [3, 3],
    "Fertility": [4, 4], "Cross-fertility": [5, 5], "Postzygotic": [6, 9], "F1 hybrid generation": [6, 8], "F1 hybrid viability": [6, 6],
    "F1 pre-encounter": [7, 7], "F1 post-encounter": [8, 8] };
  function stageSpan(code) {
    const t = byCode[code]; if (!t || !t.path) return null;
    const parts = t.path.split(" < ");
    for (let i = parts.length - 1; i >= 0; i--) if (SPAN[parts[i]]) return SPAN[parts[i]];
    return null;
  }

  /* Plot helpers: a readable barrier-stage label and the prezygotic/postzygotic class of a component */
  function stageLabel(code) {
    const sp = stageSpan(code); if (!sp) return "Unknown";
    return sp[0] === sp[1] ? STAGES[sp[0]] : `${term(code)} (spans ${sp[1] - sp[0] + 1} stages)`;
  }
  function stageOrder(code) { const sp = stageSpan(code); return sp ? sp[0] * 100 + (sp[1] - sp[0]) : 9999; }
  function prePost(code) { const sp = stageSpan(code); if (!sp) return "Unknown"; return sp[1] <= 5 ? "Prezygotic" : sp[0] >= 6 ? "Postzygotic" : "Both (not separable)"; }

  /* ---------------- Reverse: the question path that leads to a code ---------------- */
  function findLeaf(nodeFn, code, names) {
    const seen = new Set();
    const go = (id, path) => {
      if (seen.has(id)) return null; seen.add(id);
      const n = nodeFn(id, names); if (!n) return null;
      for (let i = 0; i < n.opts.length; i++) { const o = n.opts[i];
        if (o.code === code && !o.next) return [...path, i];
        if (o.next) { const r = go(o.next, [...path, i]); if (r) return r; } }
      return null;
    };
    return go("start", []);
  }
  function componentPath(code) { // -> {answers, refine}
    const a = findLeaf(componentNode, code); if (a) return { answers: a, refine: null };
    const t = byCode[code]; if (!t) return null;
    const pp = t.path.split(" < ").slice(0, -1).join(" < "), parent = DATA.components.find(c => c.path === pp);
    const b = parent && findLeaf(componentNode, parent.code); return b ? { answers: b, refine: code } : null;
  }
  /* A Table S1 study (rows sharing taxa and description) as a classifier study with keyed estimates */
  function exampleStudy(rows) {
    const f = rows[0], sid = "ex-" + f.n, names = [f.l1, f.l2];
    const study = { id: sid, name: `${f.l1} × ${f.l2} (Table S1 #${f.n}${rows.length > 1 ? "–" + rows[rows.length - 1].n : ""})`, nameManual: true, example: true,
      ref: f.ref, doi: String(f.doi || "").replace(/^https?:\/\/(dx\.)?doi\.org\//, ""), l1: f.l1, l2: f.l2, setups: [], meta: { pair: { notes: f.description } } };
    [...new Set(rows.map(r => r.T))].forEach(T => { const w = walk(contextNode, findLeaf(contextNode, T, names) || [], names);
      study.setups.push({ id: sid + "-" + T, name: term(T), code: T, answers: findLeaf(contextNode, T, names) || [], steps: w.steps.map(s => s.a) }); });
    const estimates = rows.map((r, i) => {
      const cp = componentPath(r.C) || { answers: [], refine: null };
      let d = DATA.directions.find(x => x.code === r.D), dirType, C, H;
      if (d) { dirType = d.type; C = [...d.C]; H = d.type === "cooccurrence" ? [...d.C] : [...d.H]; }
      else { dirType = "individual"; C = r.D === "D0001" ? ["11"] : r.D === "D0002" ? ["22"] : ["11", "22"]; H = []; }
      const has = r.a !== null && r.a !== undefined && r.b !== null && r.b !== undefined;
      const mode = has ? (r.kind === "SU" ? "SU" : "HC") : "RI";
      const v = has ? (r.kind === "SU" ? { U: String(r.a), S: String(r.b) } : { C: String(r.a), H: String(r.b) }) : { RI: String(r.RI) };
      return { id: `${sid}-${r.n}`, studyId: sid, setupId: sid + "-" + r.T, barrier: `#${r.n} ${term(r.C)}`, notes: r.calc, RI: +r.RI, lo: null, hi: null,
        method: has ? "RI4 from " + (r.kind === "SU" ? "U and S" : "C and H") + " (Table S1)" : "RI as reported (Table S1)", kind: r.kind, a: has ? r.a : null, b: has ? r.b : null,
        compCode: r.C, compOverride: null, compAnswers: cp.answers, compRefine: cp.refine, dirType, C, H, dirCode: r.D, mode, v, created: i };
    });
    return { study, estimates };
  }

  const fmt = (x, dp = 4) => (isFinite(x) ? String(+(+x).toFixed(dp)) : "NA");
  const report = (ri, c, d, t, dp = 4) => `${fmt(ri, dp)} [${c}; ${d}; ${t}]`;

  return { DATA, term, byCode, componentNode, contextNode, refinements, walk, SYMBOLS, groupLabel,
    lookupDirection, mirror, swapSym, suggestedType, STAGES, stageSpan, findLeaf, componentPath, exampleStudy, stageLabel, stageOrder, prePost, calcRI, clopperPearson, choiceTestRI, bootstrapRI, fmt, report };
});
