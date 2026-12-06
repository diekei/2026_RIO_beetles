/* ---------- plots: RI dot plot, asymmetry, coverage ---------- */
// Colours: the "Mid Century Modern" swatches, in a fixed order where each next colour is the one most different from
// all before it (OKLab distance). The first few are therefore the most distinct; similar shades only come in when there
// are many groups. Pale swatches come last. Dark mode has its own order so dark swatches don't sink into the background.
// Dots get a 2 px ring in the background colour, so overlapping dots stay separate.
const PAL = { light: { s: ["#0e336a", "#fe7e3c", "#01bdb5", "#6e741e", "#710304", "#c31924", "#397995", "#a67650", "#e98398", "#533918", "#d99d24", "#79cec9", "#8b604f", "#e16a63", "#03414e", "#80b2ab", "#d97b23", "#8c8751", "#8f6e07", "#41afc0", "#4e807f", "#facc38", "#feb7bd", "#aae3d2", "#f8b681", "#c7cb54", "#b0d2d4", "#f7e9ce"],
    other: "#acacac", line: "rgba(0,0,0,0.45)", ink: "#191919", ink2: "#666666", grid: "#e7e7e7", axis: "#c2c2c2", bg: "#ffffff" },
  dark: { s: ["#fe7e3c", "#397995", "#aae3d2", "#c31924", "#8f6e07", "#facc38", "#01bdb5", "#feb7bd", "#e98398", "#d99d24", "#8b604f", "#79cec9", "#f8b681", "#e16a63", "#a67650", "#c7cb54", "#80b2ab", "#d97b23", "#8c8751", "#6e741e", "#41afc0", "#4e807f", "#b0d2d4", "#0e336a", "#710304", "#533918", "#03414e", "#f7e9ce"],
    other: "#6f6f6f", line: "rgba(255,255,255,0.45)", ink: "#efefef", ink2: "#9c9c9c", grid: "#303030", axis: "#474747", bg: "#191919" } };
const SHAPES = ["circle", "square", "triangle", "diamond", "tdown", "plus", "star"];
// One marker, centred on (x, y); r is the circle radius and other shapes are sized to match it visually
function marker(shape, x, y, fill, line, r = 5) {
  const a = `fill="${fill}" stroke="${line}" stroke-width="${line === "none" ? 0 : 4}" stroke-linejoin="round" paint-order="stroke"`, f = n => n.toFixed(1);
  switch (shape) {
    case "square": return `<rect x="${f(x - r * 0.9)}" y="${f(y - r * 0.9)}" width="${f(r * 1.8)}" height="${f(r * 1.8)}" ${a}/>`;
    case "triangle": return `<path d="M${f(x)} ${f(y - r * 1.2)}L${f(x + r * 1.1)} ${f(y + r * 0.8)}L${f(x - r * 1.1)} ${f(y + r * 0.8)}Z" ${a}/>`;
    case "tdown": return `<path d="M${f(x)} ${f(y + r * 1.2)}L${f(x + r * 1.1)} ${f(y - r * 0.8)}L${f(x - r * 1.1)} ${f(y - r * 0.8)}Z" ${a}/>`;
    case "diamond": return `<path d="M${f(x)} ${f(y - r * 1.3)}L${f(x + r * 1.1)} ${f(y)}L${f(x)} ${f(y + r * 1.3)}L${f(x - r * 1.1)} ${f(y)}Z" ${a}/>`;
    case "plus": { const t = r * 0.42, e = r * 1.15; return `<path d="M${f(x - t)} ${f(y - e)}H${f(x + t)}V${f(y - t)}H${f(x + e)}V${f(y + t)}H${f(x + t)}V${f(y + e)}H${f(x - t)}V${f(y + t)}H${f(x - e)}V${f(y - t)}H${f(x - t)}Z" ${a}/>`; }
    case "star": { let p = ""; for (let i = 0; i < 10; i++) { const g = Math.PI / 5 * i - Math.PI / 2, q = i % 2 ? r * 0.55 : r * 1.35; p += (i ? "L" : "M") + f(x + q * Math.cos(g)) + " " + f(y + q * Math.sin(g)); } return `<path d="${p}Z" ${a}/>`; }
    default: return `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" ${a}/>`;
  }
}
const markerSVG = (st, P) => `<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">${marker(st.s, 7, 7, st.c, "none", 4.5)}</svg>`;
const isDark = () => { const t = document.documentElement.dataset.theme; return t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches); };
const NR = "Not recorded";
function taxVal(st, lvl) {
  const m = st.meta || {}, v = g => { const x = m[g] || {}; return lvl === "species" ? (x.genus && x.species ? `${x.genus} ${x.species}` : x.acceptedName || x.sciName || "") : x[lvl] || ""; };
  const a = v("l1"), b = v("l2"); return !a && !b ? NR : a && b && a !== b ? `${a} / ${b}` : a || b;
}
const FIELDS = {
  stage: { label: "Barrier stage", get: r => r.stage, ord: r => r.stageOrd },
  component: { label: "RIO component term", get: r => R.term(r.e.compCode) },
  prepost: { label: "Prezygotic or postzygotic", get: r => R.prePost(r.e.compCode) },
  context: { label: "Context", get: r => r.su ? R.term(r.su.code) : NR },
  direction: { label: "Direction (isolated lineage)", get: r => r.focal === 1 ? (S.plot.scope === "study" ? r.names[0] : "Lineage 1") : r.focal === 2 ? (S.plot.scope === "study" ? r.names[1] : "Lineage 2") : "Both" },
  study: { label: "Study", get: r => r.st.name || r.st.ref || "Untitled" },
  pair: { label: "Lineage pair", get: r => `${r.names[0]} × ${r.names[1]}` },
  geo: { label: "Geographic relationship", get: r => ((r.st.meta || {}).pair || {}).geo || NR },
  order: { label: "Order", get: r => taxVal(r.st, "order") },
  family: { label: "Family", get: r => taxVal(r.st, "family") },
  genus: { label: "Genus", get: r => taxVal(r.st, "genus") },
  species: { label: "Species", get: r => taxVal(r.st, "species") },
  coder: { label: "Coder", get: r => r.e.coder || NR },
  none: { label: "None", get: () => "All" }
};
S.plot = { type: "dots", scope: "all", family: "", context: "", coder: "", group: "stage", color: "prepost", unit: "estimates", form: "bar" };
function plotRows(all) {
  return S.estimates.filter(e => all || S.plot.scope === "all" || e.studyId === S.studyId).map(e => {
    const st = S.studies.find(s => s.id === e.studyId); if (!st) return null;
    const su = setupOf(e.setupId, st);
    return { e, st, su, names: names(st), RI: +e.RI, focal: focalOf(e.dirCode), stage: R.stageLabel(e.compCode), stageOrd: R.stageOrder(e.compCode) };
  }).filter(r => r && isFinite(r.RI));
}
function filtered() {
  return plotRows().filter(r => (!S.plot.family || FIELDS.family.get(r) === S.plot.family) && (!S.plot.context || FIELDS.context.get(r) === S.plot.context) && (!S.plot.coder || FIELDS.coder.get(r) === S.plot.coder));
}
function sortCats(vals, field, rows) {
  const f = FIELDS[field], ord = new Map();
  if (f.ord) rows.forEach(r => { const k = f.get(r); if (!ord.has(k)) ord.set(k, f.ord(r)); });
  return [...new Set(vals)].sort((a, b) => (a === NR) - (b === NR) || (f.ord ? ord.get(a) - ord.get(b) : String(a).localeCompare(String(b))));
}
// Colour and shape follow the entity: groups are ranked by count across the whole database (not the filtered view),
// so filtering never repaints. Group i gets colour i and shape i (shapes cycle every 7). Beyond the palette, "Other" grey.
// If groups are picked in the legend, only those keep their colour; the rest turn grey and are drawn behind.
function colourMap(field) {
  const all = plotRows(true), cnt = new Map();
  all.forEach(r => { const k = FIELDS[field].get(r); cnt.set(k, (cnt.get(k) || 0) + 1); });
  const P = PAL[isDark() ? "dark" : "light"], ranked = [...cnt.keys()].filter(k => k !== NR).sort((a, b) => cnt.get(b) - cnt.get(a) || String(a).localeCompare(String(b)));
  const idx = new Map(); ranked.slice(0, P.s.length).forEach((k, i) => idx.set(k, i));
  const pk = S.plot.pick && S.plot.pick.field === field && S.plot.pick.keys.length ? new Set(S.plot.pick.keys) : null;
  return k => { const i = idx.get(k); if (i == null) return { c: P.other, s: "circle", grey: true }; if (pk && !pk.has(k)) return { c: P.other, s: SHAPES[i % SHAPES.length], grey: true, dim: true }; return { c: P.s[i], s: SHAPES[i % SHAPES.length] }; };
}
const plainStyle = P => () => ({ c: P.s[0], s: "circle" });
const optList = (sel, keys) => keys.map(k => `<option value="${k}"${S.plot[sel] === k ? " selected" : ""}>${esc(FIELDS[k] ? FIELDS[k].label : k)}</option>`).join("");
function renderPlotControls() {
  const p = S.plot, rows = plotRows(), vals = f => sortCats(rows.map(r => FIELDS[f].get(r)), f, rows);
  const sel = (id, label, inner) => `<label class="f">${label}<select id="${id}">${inner}</select></label>`;
  const filt = (id, f) => sel(id, FIELDS[f].label, `<option value="">All</option>` + vals(f).map(v => `<option${S.plot[id.slice(1)] === v ? " selected" : ""}>${esc(v)}</option>`).join(""));
  const groupKeys = ["stage", "component", "prepost", "context", "direction", "study", "pair", "geo", "order", "family", "genus", "species", "coder"];
  document.querySelectorAll("#ptabs [data-ptype]").forEach(b => b.setAttribute("aria-selected", b.dataset.ptype === p.type));
  $("pctl").innerHTML = sel("pScope", "Show", `<option value="study"${p.scope === "study" ? " selected" : ""}>This study</option><option value="all"${p.scope === "all" ? " selected" : ""}>All studies</option>`)
    + filt("pfamily", "family") + filt("pcontext", "context") + filt("pcoder", "coder")
    + (p.type === "asym" ? "" : sel("pGroup", p.type === "cover" ? "Count by" : "Group by", optList("group", groupKeys)))
    + (p.type === "cover" ? sel("pUnit", "Count", ["estimates", "studies", "pairs"].map(u => `<option${p.unit === u ? " selected" : ""}>${u}</option>`).join("")) + sel("pForm", "Chart", `<option value="bar"${p.form === "bar" ? " selected" : ""}>Bars</option><option value="pie"${p.form === "pie" ? " selected" : ""}>Pie (top 6 + other)</option>`)
      : sel("pColor", "Colour by", optList("color", ["none", ...groupKeys.filter(k => p.type !== "asym" || k !== "direction")])));
}
function drawPlot() {
  const svg = $("psvg"); if (!svg) return;
  renderPlotControls();
  const W = Math.max(300, $("pfig").clientWidth), P = PAL[isDark() ? "dark" : "light"], p = S.plot, rows = filtered();
  const note = $("pnote"), tbl = $("ptable"), leg = $("plegend");
  const empty = msg => { svg.setAttribute("viewBox", `0 0 ${W} 120`); svg.setAttribute("height", 120); svg.innerHTML = `<text x="${W / 2}" y="64" text-anchor="middle" fill="${P.ink2}" font-size="15">${esc(msg)}</text>`; leg.innerHTML = ""; tbl.innerHTML = ""; S.plotPts = []; };
  if (!rows.length) return empty(p.scope === "study" && !study() ? "Choose a study first." : "No estimates to plot with these settings.");
  const txt = (x, y, t, o = {}) => `<text x="${x}" y="${y}" fill="${o.fill || P.ink2}" font-size="${o.size || 13}" text-anchor="${o.anchor || "start"}"${o.weight ? ` font-weight="${o.weight}"` : ""}${o.halo ? ` stroke="${P.bg}" stroke-width="4" paint-order="stroke"` : ""}>${esc(t)}</text>`;
  const fit = (t, px) => { const n = Math.max(4, Math.floor(px / 7)); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
  let out = "", H = 0, pts = [], legendItems = [], tableHTML = "";
  if (p.type === "dots") {
    const gf = p.group, cats = sortCats(rows.map(r => FIELDS[gf].get(r)), gf, rows), col = p.color === "none" ? plainStyle(P) : colourMap(p.color), back = [], front = [];
    const LW = Math.min(260, Math.round(W * 0.38)), m = { l: LW + 12, r: 22, t: 14, b: 46 }, row = 34;
    H = m.t + m.b + cats.length * row;
    const lo = Math.min(-1, ...rows.map(r => r.RI)), hi = Math.max(1, ...rows.map(r => r.RI)), X = v => m.l + (v - lo) / (hi - lo) * (W - m.l - m.r);
    [-1, -0.5, 0, 0.5, 1].forEach(v => { out += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}" stroke="${v === 0 ? P.axis : P.grid}" stroke-width="1"/>` + txt(X(v), H - m.b + 18, String(v), { anchor: "middle" }); });
    out += txt((m.l + W - m.r) / 2, H - 8, "RI (−1 to 1; 0 = no isolation, 1 = complete)", { anchor: "middle" });
    cats.forEach((c, i) => {
      const y0 = m.t + i * row + row / 2, rs = rows.filter(r => FIELDS[gf].get(r) === c);
      out += `<text x="${LW}" y="${y0 + 4}" fill="${P.ink}" font-size="13" text-anchor="end"><title>${esc(c)}</title>${esc(fit(c, LW))}</text>`;
      if (i) out += `<line x1="${m.l}" x2="${W - m.r}" y1="${y0 - row / 2}" y2="${y0 - row / 2}" stroke="${P.grid}" stroke-width="1"/>`;
      const v = rs.map(r => r.RI).sort((a, b) => a - b), med = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
      if (v.length >= 3) out += `<line x1="${X(med)}" x2="${X(med)}" y1="${y0 - 11}" y2="${y0 + 11}" stroke="${P.ink}" stroke-width="2" stroke-linecap="round"/>`;
      rs.forEach((r, j) => { const jit = ((j * 7919) % 13 - 6) * 1.2, cx = X(r.RI), cy = y0 + jit, k = p.color === "none" ? "" : FIELDS[p.color].get(r);
        const st = col(k); pts.push({ x: cx, y: cy, r, k }); (st.dim ? back : front).push(marker(st.s, cx, cy, st.c, P.bg)); });
    });
    out += back.join("") + front.join("");
    if (p.color !== "none") legendItems = sortCats(rows.map(r => FIELDS[p.color].get(r)), p.color, rows).map(k => [k, col(k)]);
    tableHTML = `<table><thead><tr><th>${esc(FIELDS[gf].label)}</th>${p.color !== "none" ? `<th>${esc(FIELDS[p.color].label)}</th>` : ""}<th>Study</th><th>Barrier</th><th style="text-align:right">RI</th><th>RIO codes</th></tr></thead><tbody>${pts.map(q => `<tr><td>${esc(FIELDS[gf].get(q.r))}</td>${p.color !== "none" ? `<td>${esc(q.k)}</td>` : ""}<td>${esc(q.r.st.name)}</td><td>${esc(q.r.e.barrier)}</td><td class="n">${R.fmt(q.r.RI)}</td><td><code>${esc(q.r.e.compCode)}; ${esc(q.r.e.dirCode)}; ${esc(q.r.su ? q.r.su.code : "")}</code></td></tr>`).join("")}</tbody></table>`;
    note.textContent = `${rows.length} estimate${rows.length === 1 ? "" : "s"}. Black ticks mark the median where a group has 3 or more estimates.`;
  }
  if (p.type === "asym" && p.color === "direction") p.color = "prepost";
  if (p.type === "asym") {
    const key = r => [r.st.id, (r.su ? r.su.name : "").toLowerCase(), String(r.e.barrier || "").trim().toLowerCase(), r.e.coder || ""].join("|"), map = new Map();
    rows.forEach(r => { if (!r.focal) return; const k = key(r); if (!map.has(k)) map.set(k, {}); const g = map.get(k); if (!g[r.focal]) g[r.focal] = r; });
    const pairs = [...map.values()].filter(g => g[1] && g[2]);
    if (!pairs.length) return empty("No barriers estimated in both directions with these settings.");
    const col = p.color === "none" ? plainStyle(P) : colourMap(p.color), back = [], front = [], side = Math.min(W, 560), m = { l: 58, r: 18, t: 14, b: 52 }, Wp = side - m.l - m.r;
    H = side; const lo = Math.min(-1, ...pairs.flatMap(g => [g[1].RI, g[2].RI])), hi = Math.max(1, ...pairs.flatMap(g => [g[1].RI, g[2].RI]));
    const X = v => m.l + (v - lo) / (hi - lo) * Wp, Y = v => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b), ox = (W - side) / 2;
    out += `<g transform="translate(${ox},0)">`;
    [-1, -0.5, 0, 0.5, 1].forEach(v => { out += `<line x1="${X(v)}" x2="${X(v)}" y1="${Y(hi)}" y2="${Y(lo)}" stroke="${v === 0 ? P.axis : P.grid}"/><line x1="${X(lo)}" x2="${X(hi)}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? P.axis : P.grid}"/>`
      + txt(X(v), H - m.b + 18, String(v), { anchor: "middle" }) + txt(m.l - 8, Y(v) + 4, String(v), { anchor: "end" }); });
    out += `<line x1="${X(lo)}" y1="${Y(lo)}" x2="${X(hi)}" y2="${Y(hi)}" stroke="${P.ink2}" stroke-width="1.5" stroke-dasharray="5 4"/>` + txt(X(lo + (hi - lo) * 0.3) + 8, Y(lo + (hi - lo) * 0.3) + 4, "1:1 line (symmetric)", { halo: true });
    const nm = p.scope === "study" && study() ? names(study()) : ["lineage 1", "lineage 2"];
    out += txt(m.l + Wp / 2, H - 10, `Isolation of ${nm[0]} (RI)`, { anchor: "middle" }) + `<text transform="translate(16,${(m.t + H - m.b) / 2}) rotate(-90)" fill="${P.ink2}" font-size="13" text-anchor="middle">${esc(`Isolation of ${nm[1]} (RI)`)}</text>`;
    pairs.forEach(g => { const k = p.color === "none" ? "" : FIELDS[p.color].get(g[1]), cx = X(g[1].RI), cy = Y(g[2].RI); pts.push({ x: cx + ox, y: cy, r: g[1], r2: g[2], k });
      const st = col(k); (st.dim ? back : front).push(marker(st.s, cx, cy, st.c, P.bg)); });
    out += back.join("") + front.join("") + `</g>`;
    if (p.color !== "none") legendItems = sortCats(pairs.map(g => FIELDS[p.color].get(g[1])), p.color, pairs.map(g => g[1])).map(k => [k, col(k)]);
    tableHTML = `<table><thead><tr><th>Study</th><th>Setup</th><th>Barrier</th><th style="text-align:right">RI, lineage 1</th><th style="text-align:right">RI, lineage 2</th><th style="text-align:right">Difference</th></tr></thead><tbody>${pts.map(q => `<tr><td>${esc(q.r.st.name)}</td><td>${esc(q.r.su ? q.r.su.name : "")}</td><td>${esc(q.r.e.barrier)}</td><td class="n">${R.fmt(q.r.RI)}</td><td class="n">${R.fmt(q.r2.RI)}</td><td class="n">${R.fmt(q.r.RI - q.r2.RI)}</td></tr>`).join("")}</tbody></table>`;
    note.textContent = `${pairs.length} barrier${pairs.length === 1 ? "" : "s"} estimated in both directions (matched by study, setup, barrier name and coder). Points off the dashed line are asymmetric.`;
  }
  if (p.type === "cover") {
    const gf = p.group, unitKey = r => p.unit === "studies" ? r.st.id : p.unit === "pairs" ? [r.names[0], r.names[1]].sort().join("|") : r.e.id;
    const sets = new Map(); rows.forEach(r => { const k = FIELDS[gf].get(r); if (!sets.has(k)) sets.set(k, new Set()); sets.get(k).add(unitKey(r)); });
    let items = [...sets.entries()].map(([k, s]) => [k, s.size]);
    items = FIELDS[gf].ord ? sortCats(items.map(i => i[0]), gf, rows).map(k => [k, sets.get(k).size]) : items.sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
    if (p.form === "pie") {
      let top = items.slice().sort((a, b) => b[1] - a[1]); if (top.length > 7) { const rest = top.slice(6).reduce((s, i) => s + i[1], 0); top = [...top.slice(0, 6), [`Other (${items.length - 6})`, rest]]; }
      const tot = top.reduce((s, i) => s + i[1], 0), side = Math.min(W, 380), cx = W / 2, cy = side / 2, R0 = side / 2 - 12; H = side; let a0 = -Math.PI / 2;
      top.forEach(([k, n], i) => { const a1 = a0 + n / tot * 2 * Math.PI, c = /^Other \(/.test(k) ? P.other : P.s[i], large = a1 - a0 > Math.PI ? 1 : 0;
        const d = top.length === 1 ? `M${cx - R0},${cy}a${R0},${R0} 0 1,0 ${2 * R0},0a${R0},${R0} 0 1,0 ${-2 * R0},0` : `M${cx},${cy}L${cx + R0 * Math.cos(a0)},${cy + R0 * Math.sin(a0)}A${R0},${R0} 0 ${large},1 ${cx + R0 * Math.cos(a1)},${cy + R0 * Math.sin(a1)}Z`;
        out += `<path d="${d}" fill="${c}" stroke="${P.bg}" stroke-width="2"/>`; pts.push({ pie: true, k, n, tot, mid: (a0 + a1) / 2, cx, cy, R0 }); legendItems.push([`${k}: ${n}`, { c, s: "square" }]); a0 = a1; });
    } else {
      const LW = Math.min(260, Math.round(W * 0.38)), m = { l: LW + 12, r: 48, t: 10, b: 34 }, row = 32, max = Math.max(...items.map(i => i[1]));
      H = m.t + m.b + items.length * row; const X = v => (v / max) * (W - m.l - m.r);
      items.forEach(([k, n], i) => { const y = m.t + i * row + (row - 20) / 2, w = Math.max(2, X(n));
        out += `<text x="${LW}" y="${y + 14}" fill="${P.ink}" font-size="13" text-anchor="end"><title>${esc(k)}</title>${esc(fit(k, LW))}</text>`
          + `<path d="M${m.l},${y}h${Math.max(0, w - 4)}a4,4 0 0 1 4,4v12a4,4 0 0 1 -4,4h${-Math.max(0, w - 4)}z" fill="${P.s[0]}"/>` + txt(m.l + w + 6, y + 14, String(n), { fill: P.ink });
        pts.push({ bar: true, k, n, x0: m.l, x1: m.l + w, y0: y, y1: y + 20 }); });
      out += `<line x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${H - m.b + 4}" stroke="${P.axis}"/>` + txt(m.l, H - 8, `Number of ${p.unit}`, {});
    }
    tableHTML = `<table><thead><tr><th>${esc(FIELDS[gf].label)}</th><th style="text-align:right">${esc(p.unit)}</th></tr></thead><tbody>${items.map(([k, n]) => `<tr><td>${esc(k)}</td><td class="n">${n}</td></tr>`).join("")}</tbody></table>`;
    note.textContent = `Counting ${p.unit}${p.unit === "estimates" ? " (one study can contribute many)" : ""}, by ${FIELDS[gf].label.replace(/^(?!RIO)(\w)/, c => c.toLowerCase())}.`;
  }
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", W); svg.setAttribute("height", H); svg.innerHTML = out; S.plotPts = pts;
  const pickable = p.type !== "cover" && p.color !== "none", pk = S.plot.pick && S.plot.pick.field === p.color ? S.plot.pick.keys : [];
  leg.innerHTML = legendItems.length > 1 || p.type === "cover" && p.form === "pie"
    ? legendItems.map(([k, st]) => pickable && k !== NR
        ? `<button type="button" class="lg lgb${pk.includes(k) ? " on" : ""}" data-lgkey="${esc(k)}" aria-pressed="${pk.includes(k)}" title="Click to highlight this group; click more to add">${markerSVG(st, P)}${esc(k)}</button>`
        : `<span class="lg">${markerSVG(st, P)}${esc(k)}</span>`).join("")
      + (pickable && pk.length ? `<button type="button" class="lg lgclear" data-lgclear="1">Show all colours</button>` : "")
      + (pickable && !pk.length && legendItems.length > 3 ? `<span class="lg lghint">Click a group to highlight it</span>` : "")
    : "";
  tbl.innerHTML = tableHTML;
}
function plotTip(ev) {
  const tip = $("ptip"), svg = $("psvg"), b = svg.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
  let best = null, bd = 14 * 14;
  (S.plotPts || []).forEach(q => {
    if (q.bar) { if (x >= q.x0 - 4 && x <= Math.max(q.x1, q.x0 + 20) + 30 && y >= q.y0 - 4 && y <= q.y1 + 4) { best = q; bd = 0; } return; }
    if (q.pie) { const dx = x - q.cx, dy = y - q.cy, d = Math.hypot(dx, dy); if (d <= q.R0) { let a = Math.atan2(dy, dx); if (a < -Math.PI / 2) a += 2 * Math.PI; const half = q.n / q.tot * Math.PI; if (Math.abs(a - q.mid) <= half) { best = q; bd = 0; } } return; }
    const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = q; } });
  if (!best) { tip.hidden = true; return; }
  const r = best.r;
  tip.innerHTML = best.bar || best.pie ? `<b>${esc(best.k)}</b><br>${best.n} ${esc(S.plot.unit)}`
    : best.r2 ? `<b>${esc(r.st.name)}</b><br>${esc(r.su ? r.su.name : "")}: ${esc(r.e.barrier)}<br>Lineage 1: ${R.fmt(r.RI)} · Lineage 2: ${R.fmt(best.r2.RI)}`
    : `<b>${esc(r.st.name)}</b><br>${esc(r.su ? r.su.name : "")}: ${esc(r.e.barrier)}<br><code>${esc(R.report(r.RI, r.e.compCode, r.e.dirCode, r.su ? r.su.code : ""))}</code>${r.e.coder ? `<br>Coder: ${esc(r.e.coder)}` : ""}`;
  tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = Math.min(Math.max(0, x + 14), b.width - tw) + "px"; tip.style.top = (y + 14) + "px";
}
function plotSVGString() {
  const svg = $("psvg"), P = PAL[isDark() ? "dark" : "light"], W = svg.getAttribute("width"), H = svg.getAttribute("height");
  const items = [...document.querySelectorAll("#plegend .lg")].filter(el => el.querySelector("svg"));
  const legend = items.map((el, i) => `<g transform="translate(${10 + (i % 3) * 200},${+H + 9 + Math.floor(i / 3) * 20})">${el.querySelector("svg").innerHTML}</g><text x="${28 + (i % 3) * 200}" y="${+H + 21 + Math.floor(i / 3) * 20}" font-size="12" fill="${P.ink2}">${esc(el.textContent)}</text>`).join("");
  const n = items.length, extra = n ? 18 + Math.ceil(n / 3) * 20 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${+H + extra}" viewBox="0 0 ${W} ${+H + extra}" font-family="Source Sans 3, Helvetica, Arial, sans-serif"><rect width="100%" height="100%" fill="${P.bg}"/>${svg.innerHTML}${legend}</svg>`;
}
async function plotDownload(kind) {
  const name = `rio_${S.plot.type}_${new Date().toISOString().slice(0, 10)}`, str = plotSVGString();
  if (kind === "svg") {
    const dl = window.claude && window.claude.use ? await window.claude.use("downloads") : null;
    if (dl) { try { await dl.save({ filename: name + ".svg", data: str }); toast("Plot saved"); } catch (e) { toast("Download declined"); } return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([str], { type: "image/svg+xml" })); a.download = name + ".svg"; document.body.appendChild(a); a.click(); a.remove(); return;
  }
  const img = new Image(), url = URL.createObjectURL(new Blob([str], { type: "image/svg+xml" }));
  img.onload = () => { const c = document.createElement("canvas"); c.width = img.width * 2; c.height = img.height * 2; const g = c.getContext("2d"); g.scale(2, 2); g.drawImage(img, 0, 0); URL.revokeObjectURL(url);
    c.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name + ".png"; document.body.appendChild(a); a.click(); a.remove(); }, "image/png"); };
  img.src = url;
}

// Legend pick: click groups to keep their colour; everything else turns grey
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("#plegend [data-lgkey], #plegend [data-lgclear]"); if (!b) return;
  const f = S.plot.color; if (!S.plot.pick || S.plot.pick.field !== f) S.plot.pick = { field: f, keys: [] };
  if (b.dataset.lgclear) S.plot.pick.keys = [];
  else { const k = b.dataset.lgkey, ks = S.plot.pick.keys, i = ks.indexOf(k); i < 0 ? ks.push(k) : ks.splice(i, 1); }
  drawPlot();
});
