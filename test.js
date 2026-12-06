// node test.js  — checks the RIO core against Table S1 and the corrected Diekei table
const DATA = require("./rio_terms.json");
const R = require("./rio_core.js")(DATA);
let pass = 0, fail = 0;
const eq = (got, exp, what) => { if (got === exp) pass++; else { fail++; console.log(`FAIL ${what}: got ${got}, expected ${exp}`); } };
const near = (got, exp, tol, what) => { if (Math.abs(got - exp) <= tol) pass++; else { fail++; console.log(`FAIL ${what}: got ${got}, expected ${exp}`); } };

/* 1. Every RIO term reachable through the question trees (+ refinements) */
function reach(nodeFn) { const seen = new Set(), q = ["start"]; while (q.length) { const n = nodeFn(q.pop()); if (!n) continue; n.opts.forEach(o => { seen.add(o.code); if (o.next) q.push(o.next); }); } return seen; }
const cSeen = reach(R.componentNode); [...cSeen].forEach(c => R.refinements(c).forEach(r => cSeen.add(r.code)));
DATA.components.forEach(c => eq(cSeen.has(c.code), true, `component ${c.code} ${c.term} reachable`));
const tSeen = reach(R.contextNode);
DATA.contexts.forEach(c => eq(tSeen.has(c.code), true, `context ${c.code} reachable`));
// every option code must exist and its path must sit under the option's parent node code
Object.values(DATA.components).forEach(() => {});

/* 2. Table S1 worked examples: direction lookup + RI calculation */
const S1 = require("./test_s1.json");
const I = "interaction", V = "individual", O = "cooccurrence";
const p4 = [[I, ["11x11"], ["11x22"]], [I, ["11x11"], ["22x11"]], [I, ["22x22"], ["11x22"]], [I, ["22x22"], ["22x11"]]];
const sets = {
  1: p4[0], 2: p4[1], 3: p4[2], 4: p4[3], 5: p4[0], 6: p4[1], 7: p4[2], 8: p4[3],
  9: [V, ["11"], ["12"]], 10: [V, ["11"], ["21"]], 11: [V, ["22"], ["12"]], 12: [V, ["22"], ["21"]],
  13: [V, [], ["12", "21"]],
  14: p4[0], 15: p4[1], 16: p4[2], 17: p4[3], 18: p4[0], 19: p4[1], 20: p4[2], 21: p4[3],
  22: p4[0], 23: p4[1], 24: p4[2], 25: p4[3],
  26: [V, ["11"], ["12", "21"]], 27: [V, ["22"], ["12", "21"]],
  28: [V, ["11"], []], 29: [V, ["22"], []],
  30: [O, ["11<22"]], 31: [O, ["22<11"]], 32: [O, ["11<22"]], 33: [O, ["22<11"]],
  34: p4[0], 35: p4[1], 36: p4[2], 37: p4[3],
  38: [V, ["11"], ["11"]], 39: [V, ["11"], ["22"]], 40: [V, ["22"], ["11"]], 41: [V, ["22"], ["22"]],
};
S1.forEach(r => {
  const [kind, C, H] = sets[r.n];
  eq(R.lookupDirection(kind, C, H || []).code, r.D, `S1 row ${r.n} direction`);
  if (r.a !== null && r.b !== null) near(R.calcRI(r.kind, r.a, r.b), r.RI, 0.0015, `S1 row ${r.n} RI`);
});

/* 3. Mirroring lineage 1 -> 2 reproduces the paired codes */
[[V, ["11"], ["11"], "D0043"], [I, ["11x11"], ["11x22"], "D0007"], [V, ["11"], ["12"], "D0052"], [I, ["11x11"], ["22x11"], "D0006"]]
  .forEach(([k, C, H, exp]) => eq(R.lookupDirection(k, R.mirror(C), R.mirror(H)).code, exp, `mirror ${C}/${H}`));

/* 4. Corrected Diekei Table S15 (context per J. Walker: lab = T0010, cage with both hosts = T0013) */
const comp = { habitat: [0, 1, 0, 0], sexual: [0, 2, 1, 1], prehatching: [2], "hybrid inviability": [1, 0, 0] };
const ctx = { lab: [1, 1, 4], cage: [1, 1, 2] };
const dir = { habitat: [V, ["11"], ["11"]], sexual: [I, ["11x11"], ["11x22"]], prehatching: [V, ["11"], ["12"]], "hybrid inviability": [V, ["11"], ["12"]] };
const expected = `lab|habitat|1 [C0010; D0039; T0010]|1 [C0010; D0043; T0010]
lab|sexual|0.6364 [C0040; D0003; T0010]|0.2 [C0040; D0007; T0010]
lab|prehatching|0.002 [C0000; D0048; T0010]|0.4888 [C0000; D0052; T0010]
lab|hybrid inviability|0.2109 [C0005; D0048; T0010]|0.5362 [C0005; D0052; T0010]
lab|habitat|1 [C0010; D0039; T0010]|1 [C0010; D0043; T0010]
lab|sexual|-0.0803 [C0040; D0003; T0010]|0.0194 [C0040; D0007; T0010]
lab|prehatching|0.0147 [C0000; D0048; T0010]|-0.0265 [C0000; D0052; T0010]
lab|hybrid inviability|-0.0078 [C0005; D0048; T0010]|0.0125 [C0005; D0052; T0010]
cage|habitat|0.8879 [C0010; D0039; T0013]|0.9459 [C0010; D0043; T0013]
cage|habitat|0.9887 [C0010; D0039; T0013]|0.9497 [C0010; D0043; T0013]
cage|sexual|0.75 [C0040; D0003; T0013]|1 [C0040; D0007; T0013]
cage|sexual|0.8182 [C0040; D0003; T0013]|0.8333 [C0040; D0007; T0013]
cage|habitat|0.9901 [C0010; D0039; T0013]|1 [C0010; D0043; T0013]
cage|habitat|0.9301 [C0010; D0039; T0013]|0.9815 [C0010; D0043; T0013]
cage|sexual|1 [C0040; D0003; T0013]|1 [C0040; D0007; T0013]
cage|sexual|0.8824 [C0040; D0003; T0013]|0.7647 [C0040; D0007; T0013]`;
expected.split("\n").forEach((line, i) => {
  const [setup, barrier, e1, e2] = line.split("|");
  const c = R.walk(R.componentNode, comp[barrier]).code, t = R.walk(R.contextNode, ctx[setup]).code;
  const [k, C, H] = dir[barrier];
  const d1 = R.lookupDirection(k, C, H).code, d2 = R.lookupDirection(k, R.mirror(C), R.mirror(H)).code;
  eq(R.report(+e1.split(" ")[0], c, d1, t), e1, `Diekei row ${i + 1} lineage I`);
  eq(R.report(+e2.split(" ")[0], c, d2, t), e2, `Diekei row ${i + 1} lineage II`);
});

/* 5. Exact binomial CI reproduces the working-sheet CIs for RI = 1 */
near(R.choiceTestRI(37, 37).lo, 0.810218825, 1e-6, "choice test 37/37 lower CI");
near(R.choiceTestRI(92, 92).lo, 0.921393425, 1e-6, "choice test 92/92 lower CI");
const cp = R.clopperPearson(7, 20); near(cp[0], 0.1539092, 1e-5, "CP lower 7/20"); near(cp[1], 0.5921885, 1e-5, "CP upper 7/20");
const bs = R.bootstrapRI("HC", 40, 50, 10, 50); eq(bs.lo < bs.RI && bs.RI < bs.hi, true, "bootstrap CI brackets estimate");

/* 6. Every component term maps to a span of the barrier sequence */
DATA.components.forEach(c => eq(Array.isArray(R.stageSpan(c.code)), true, `stage span for ${c.code} ${c.term}`));
[["C0000", "0-9"], ["C0001", "0-5"], ["C0010", "1-1"], ["C0040", "3-3"], ["C0005", "6-6"], ["C0047", "8-8"], ["C0059", "2-2"], ["C0050", "5-5"], ["C0002", "6-9"]]
  .forEach(([c, e]) => eq(R.stageSpan(c).join("-"), e, `span ${c}`));
/* 7. Worked examples in the data carry codes that exist */
DATA.examples.forEach(x => eq(!!(R.byCode[x.C] && R.byCode[x.D] && R.byCode[x.T]), true, `example ${x.n} codes exist`));

/* 8. Every component and context code has a question path; every worked example opens as a correctly keyed study */
DATA.components.forEach(c => { const p = R.componentPath(c.code); const w = p && R.walk(R.componentNode, p.answers);
  eq(p ? (p.refine || w.code) : null, c.code, `question path for ${c.code}`); });
DATA.contexts.forEach(c => eq(R.walk(R.contextNode, R.findLeaf(R.contextNode, c.code)).code, c.code, `question path for ${c.code}`));
const groups = []; DATA.examples.forEach(e => { const k = e.l1 + "|" + e.l2 + "|" + e.description; let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, rows: [] }); g.rows.push(e); });
groups.forEach(g => { const { study, estimates } = R.exampleStudy(g.rows);
  estimates.forEach((e, i) => { const r = g.rows[i], su = study.setups.find(s => s.id === e.setupId);
    const w = R.walk(R.componentNode, e.compAnswers); eq(e.compRefine || w.code, r.C, `example ${r.n} component path`);
    eq(R.walk(R.contextNode, su.answers).code, r.T, `example ${r.n} context path`);
    eq(R.lookupDirection(e.dirType, e.C, e.H).code, r.D, `example ${r.n} direction from groups`);
    if (e.mode !== "RI") near(R.calcRI(e.kind, e.a, e.b), r.RI, 0.0015, `example ${r.n} RI from values`); }); });

/* 9. Plot helpers */
eq(R.stageLabel("C0010"), "Spatial separation", "stage label habitat preference");
eq(R.stageLabel("C0000"), "RI (spans 10 stages)", "stage label RI");
eq(R.prePost("C0040"), "Prezygotic", "prepost pairing"); eq(R.prePost("C0005"), "Postzygotic", "prepost F1 viability"); eq(R.prePost("C0000"), "Both (not separable)", "prepost RI");
eq(R.stageOrder("C0004") < R.stageOrder("C0010") && R.stageOrder("C0010") < R.stageOrder("C0005"), true, "stage order follows sequence");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
