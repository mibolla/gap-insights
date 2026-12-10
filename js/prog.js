// Ausblick (forecasts): declared models, variant/year selection, fan chart, forecast cards, overview page.
import { S, region, parents, shortName, regionLabel, fmtInt, fmt, prefs, setPrefs, detail, dataUrl, srcLink, compareWord, groupMembers, isPro } from './store.js?v=20261210101557';
import { whyHTML, lean } from './context.js?v=20261210101557';
import { attachMap } from './kpimap.js?v=20261210101557';
import { plot, baseLayout, COLORS as C, rnd, scrollRows, stairs, inkWord } from './cards.js?v=20261210101557';
import { exportItems, exportMenu, FORMATS } from './export.js?v=20261210101557';
import { esc } from './ui.js?v=20261210101557';

let PV = null;
export async function loadProg() {
  if (!PV) PV = fetch(dataUrl('values_prog.json')).then((r) => r.json());
  return PV;
}
export const progState = () => ({ v: (isPro() && prefs().variant) || S.meta.prog.default_variant,   // Basis: always the reference scenario
  j: +(prefs().zieljahr || S.meta.prog.default_year) });
export const isProg = (indId) => (S.ind.get(indId) || {}).zeit === 'ausblick';

export function pval(P, indId, id, v, j) {
  const t = P.v[indId]; const yi = P.years.indexOf(+j); const ri = S.idx.get(id);
  if (!t || yi < 0 || ri === undefined) return null;
  return t[v][yi][ri];
}
const VNAME = { tief: 'tief', mittel: 'mittel', hoch: 'hoch' };
export const model = (mid, v) => S.meta.models.find((m) => m.modell_id === mid && m.variante_id === v) || S.meta.models.find((m) => m.modell_id === mid);

/** round forecasts so they do not suggest false precision */
export function roundProg(x, unit) {
  if (x == null) return null;
  if (unit === '%' || unit === 'pro 100') return Math.round(x * 10) / 10;
  const a = Math.abs(x);
  const step = a < 100 ? 1 : a < 10000 ? 10 : a < 100000 ? 100 : 1000;
  return Math.round(x / step) * step;
}
const fmtP = (x, i) => (x == null ? '–' : i.unit === '%' ? `${fmt(roundProg(x, '%'), { dec: 1 })} %` : i.unit === 'pro 100' ? `${fmt(roundProg(x, i.unit), { dec: 1 })} pro 100` : `${fmtInt(roundProg(x, i.unit))}${i.unit === 'Plätze' ? ' Plätze' : ''}`);
const pct = (a, b) => (b ? (a / b - 1) * 100 : null);
/** round axis step: 1, 2 or 5 × 10^n, about four ticks per side */
const niceStep = (m) => { const r = m / 4; const p = 10 ** Math.floor(Math.log10(r || 1)); return [1, 2, 5, 10].map((f) => f * p).find((s) => s >= r); };
const sign = (x) => (x == null ? '–' : `${x >= 0 ? '+' : '−'}${fmt(Math.abs(x), { dec: 0 })} %`);

// ------------------------------------------------------------------ Prognose-Etikett (declaration + controls)
export function progLabel(mid, onChange) {
  const st = progState(); const m = model(mid, st.v); const src = S.meta.sources[mid === 'aph_epi' ? 'aph_epi' : 'bfs_szen'];
  const ph = m.status === 'platzhalter';
  const el = document.createElement('div'); el.className = `plabel${ph ? ' ph' : ''}`;
  el.innerHTML = `
    <div class="pl-head"><span class="pl-kind">${ph ? 'Platzhalter-Prognose' : 'Prognose'}</span>
      <b>${esc(m.name)}</b><span class="pl-meta">${esc(m.herausgeber)} · Publikation ${m.publikation} · Basisjahr ${m.basisjahr}</span>
      ${ph ? '<span class="pl-warn">nicht für Planungsentscheide – wird durch das Projektmodell ersetzt</span>' : ''}</div>
    <div class="pl-ctrl">
      ${isPro() ? `<div><span class="pl-lab">Variante</span><div class="seg" role="group" aria-label="Variante">${S.meta.prog.variants.slice().reverse().map((v) =>
        `<button type="button" data-v="${v}" aria-pressed="${v === st.v}">BFS ${VNAME[v]}${mid === 'aph_epi' ? ' · ' + ({ tief: 'S−', mittel: 'S=', hoch: 'S+' })[v] : ''}</button>`).join('')}</div></div>` : ''}
      <div><span class="pl-lab">Zieljahr</span><div class="seg" role="group" aria-label="Zieljahr">${S.meta.prog.years.map((y) =>
        `<button type="button" data-j="${y}" aria-pressed="${y === st.j}">${y}</button>`).join('')}</div></div>
    </div>
    <details class="pl-more"><summary>Annahmen, Regionalisierung und Quellen</summary>
      <p><b>Variante:</b> ${esc(m.variante)}${m.code ? ` (${esc(m.code)})` : ''}. ${esc(m.annahmen)}</p>
      <p><b>Regionalisierung:</b> ${esc(m.regionalisierung)}</p>
      <p><b>Grenzen:</b> ${esc(m.grenzen)}</p>
      <p class="pl-links">${src.url ? `<a href="${src.url}" target="_blank" rel="noopener">Daten ↗</a>` : '<span class="muted">Daten: Platzhalter (keine externe Quelle)</span>'}
        ${src.url_method ? `<a href="${src.url_method}" ${src.url_method.startsWith('#') ? '' : 'target="_blank" rel="noopener"'}>${esc(src.method_label || 'Methode')}${src.url_method.startsWith('#') ? ' →' : ' ↗'}</a>` : ''}
        ${src.url_reg ? `<a href="${src.url_reg}">${esc(src.reg_label)} →</a>` : ''}</p>
    </details>`;
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-v],button[data-j]'); if (!b) return;
    if (b.dataset.v) setPrefs({ variant: b.dataset.v }); else setPrefs({ zieljahr: +b.dataset.j });
    onChange();
  });
  return el;
}

/** forecast source line as HTML: declaration plus links to data and method */
export function progSourceHTML(mid) {
  const src = S.meta.sources[mid === 'aph_epi' ? 'aph_epi' : 'bfs_szen'];
  const links = [src.url ? srcLink(src.url, 'Daten') : '', src.url_method ? srcLink(src.url_method, src.url_method.startsWith('#') ? (src.method_label || 'Methode') : 'Methode') : '', src.url_reg ? srcLink(src.url_reg, src.reg_label) : ''].filter(Boolean);
  return `<span>${esc(progSourceLine(mid))}</span>${links.length ? ` <span>·</span> ${links.join(' <span>·</span> ')}` : ''}`;
}
export function progSourceLine(mid) {
  const st = progState(); const m = model(mid, st.v);
  return `Prognose: ${m.name} · ${m.variante} · Zieljahr ${st.j}${m.status === 'platzhalter' ? ' · PLATZHALTER' : ''}`;
}

// ------------------------------------------------------------------ forecast card (one indicator, one region)
export async function progCard(indId, id, mode = 'kt', onMap = null, onLevel = null) {
  const P = await loadProg(); const i = S.ind.get(indId); const r = region(id); const { v, j } = progState();
  const base = S.meta.prog.years[0] ? P.years[0] : 2024;
  const val0 = pval(P, indId, id, v, base); const valj = pval(P, indId, id, v, j);
  const r1 = pval(P, indId, id, 'tief', j); const r2 = pval(P, indId, id, 'hoch', j);
  const lo = r1 == null || r2 == null ? null : Math.min(r1, r2); const hi = r1 == null || r2 == null ? null : Math.max(r1, r2);   // range always low → high
  const m = model(i.modell, v); const ph = m.status === 'platzhalter';
  const where = r.e === 'CH' ? 'in der Schweiz' : r.e === 'KT' ? `im Kanton ${r.n}` : r.e === 'BEZ' ? `im Bezirk ${r.n}` : `in ${r.n}`;
  const share = i.unit === '%' || i.unit === 'pro 100';
  const who = ph ? `Gemäss Platzhaltermodell (Basis BFS ${v})` : `Gemäss BFS-Szenario ${v}`;
  const what = i.short.replace(' (Prognose)', '');
  const NOUN = { p_bev: 'Einwohnerinnen und Einwohner', p_b65: 'Menschen ab 65', p_b80: 'Menschen ab 80' };
  const today = (x) => { const a = pval(P, 'p_aph', x, v, j); const b = pval(P, 'p_aph_diff', x, v, j); return a == null || b == null ? null : a - b; };
  const exact = (x) => (x == null ? '–' : fmtInt(Math.round(x)));
  let sent;
  if (valj == null) sent = 'Für diese Region liegt keine Prognose vor.';
  else if (share) sent = `${who} beträgt der Wert «${esc(what)}» ${j} ${where} <b>${fmtP(valj, i)}</b> (${base}: ${fmtP(val0, i)}). Spannweite tief–hoch: ${fmtP(lo, i)} bis ${fmtP(hi, i)}.`;
  else if (indId === 'p_aph_diff') sent = `${who} bräuchte es ${j} ${where} <b>${valj >= 0 ? 'rund ' + fmtP(valj, i) + ' mehr' : 'rund ' + fmtP(-valj, i) + ' weniger'}</b> Pflegeheimplätze als heute. Spannweite tief–hoch: ${fmtP(lo, i)} bis ${fmtP(hi, i)}.`;
  else if (indId === 'p_aph') sent = `${who} bräuchte es ${j} ${where} <b>rund ${fmtP(valj, i)}</b> (Bedarf ${base} gemäss Modell: ${fmtP(val0, i)}; heute vorhanden: ${exact(today(id))} Plätze). Spannweite tief–hoch: ${fmtP(lo, i)} bis ${fmtP(hi, i)}.`;
  else sent = `${who} leben ${j} ${where} <b>rund ${fmtP(valj, i)}</b> ${esc(NOUN[indId] || what)} (${base}: ${exact(val0)}, ${sign(pct(valj, val0))}). Spannweite tief–hoch: ${fmtP(lo, i)} bis ${fmtP(hi, i)}.`;
  const card = document.createElement('article'); card.className = 'card'; card.id = `ind-${indId}`;
  card.innerHTML = `<div class="card-head"><h3>${esc(i.label)}</h3><div class="card-tools no-print">
      <button class="icon-btn" data-act="export" title="Exportieren: Bild, PDF, PowerPoint, Excel, CSV" aria-label="Exportieren" aria-haspopup="menu"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3"/></svg></button></div></div>
    ${ph ? '<p class="ph-flag">Platzhalter – nicht für Planungsentscheide</p>' : ''}
    <p class="key-sentence">${sent}</p><div class="chart"></div>${whyHTML(indId)}
    ${i.note ? `<p class="note">${esc(i.note)}</p>` : ''}
    <details class="how"><summary>Wie wird das berechnet?</summary><p>${esc(i.def)}</p><p>${esc(m.regionalisierung)}</p></details>
    <p class="src-line">${progSourceHTML(i.modell)}</p>`;
  // bars: change 2024 -> j (counts) or value in j (shares) for region, Bezirk, Kanton, Schweiz – or, with «Vergleichen mit»,
  // a ranking of the region and its comparison group, followed by Kanton and Schweiz
  const metric = (x) => {
    const a = pval(P, indId, x, v, base); const b = pval(P, indId, x, v, j);
    if (indId === 'p_aph_diff') { const t = today(x); return { x, y: t ? (b / t) * 100 : null }; }   // in % of today's places
    return { x, y: share ? b : pct(b, a) };
  };
  const members = mode !== 'kt' && r.e !== 'CH' ? groupMembers(mode, id) : [];
  const refIds = r.e === 'KT' ? ['CH'] : [`KT:${r.kt}`, 'CH'];
  const ids = members.length ? [id, ...members, ...refIds] : [id, ...parents(id)];
  // in a ranking, Kanton and Schweiz are sorted in as benchmarks (with distinct labels, a Gemeinde may share the Kanton's name)
  const rows = members.length
    ? [id, ...members, ...refIds].map(metric).filter((d) => d.y != null).sort((a, b) => b.y - a.y)
    : ids.map(metric).filter((d) => d.y != null);
  const lab0 = (x) => (x === 'CH' ? 'Schweiz' : members.length && refIds.includes(x) ? `Kanton ${region(x).kt}` : shortName(x));
  const grpCol = (x) => (x === id ? C.me : x === 'CH' ? C.ch : region(x).e === 'KT' && (members.length === 0 || refIds.includes(x)) ? C.kt : members.length ? C.grey : C.bez);
  const rowH = members.length ? 26 : 46;
  const div = card.querySelector('.chart');
  const lab = share ? `${i.short.replace(' (Prognose)', '')} ${j}` : indId === 'p_aph_diff' ? `Zusätzliche Plätze ${j} in % der heutigen Plätze` : `Veränderung ${base}–${j} in %`;
  requestAnimationFrame(() => {
    plot(div, [{ type: 'bar', orientation: 'h', y: rows.map((d) => (d.x === id ? `<b>${shortName(d.x)}</b>` : lab0(d.x))), x: rows.map((d) => d.y),
      marker: { color: rows.map((d) => grpCol(d.x)) },
      text: rows.map((d) => (share ? fmtP(d.y, i) : sign(d.y))), textposition: 'outside', cliponaxis: false, hoverinfo: 'skip' }],
    baseLayout({ height: rowH * rows.length + 46, margin: { l: 8, r: 70, t: 22, b: 4 }, yaxis: { autorange: 'reversed', automargin: true },
      xaxis: { visible: false, rangemode: 'tozero' }, bargap: 0.35,
      annotations: [{ text: lab, xref: 'paper', yref: 'paper', x: 0, y: 1.02, yanchor: 'bottom', xanchor: 'left', showarrow: false, font: { size: 11, color: C.muted } }] }));
    if (members.length) scrollRows(div, rows.length, rowH, 22, rows.findIndex((d) => d.x === id));
    div._rowIds = rows.map((d) => d.x);
    div._table = { columns: ['Region', `${base}`, ...S.meta.prog.variants.map((vv) => `${j} BFS ${vv}`)],
      rows: ids.map((x) => [x === 'CH' ? 'Schweiz' : shortName(x), rnd(pval(P, indId, x, 'mittel', base), 2), ...S.meta.prog.variants.map((vv) => rnd(pval(P, indId, x, vv, j), 2))]) };
  });
  if (isPro() && valj != null) attachMap(card, div, { id, title: `Karte: ${what} ${j}`, label: lab, value: (x) => metric(x).y,
    fmt: (x) => (share ? fmtP(x, i) : sign(x)), levels: i.levels, onToggle: onMap, onLevel });
  const btn = card.querySelector('[data-act="export"]');
  btn.onclick = () => exportMenu(btn, (f) => exportItems(f, [{ title: `${i.label} – ${r.e === 'CH' ? 'Schweiz' : shortName(id)} – ${j} (${ph ? 'Platzhalter, ' : ''}BFS ${v})`, sheet: i.short,
    sentence: sent, source: progSourceLine(i.modell), definition: `${i.def} Modell: ${m.name}; Variante: ${m.variante}; Regionalisierung: ${m.regionalisierung} Grenzen: ${m.grenzen}`,
    div: div.data ? div : null, table: div._table }]));
  return card;
}

// ------------------------------------------------------------------ fan chart: observed past + tief–hoch band + selected variant
export function fanChart(div, id, d, key, opts = {}) {
  const { v, j } = progState(); const p = d.prog; if (!p) return;
  const lab = { bev: 'Bevölkerung', b65: 'Menschen ab 65', b80: 'Menschen ab 80', aph: 'Benötigte Pflegeheimplätze' }[key];
  const data = [];
  // observed: population 2012–2024, or for 'aph' the long-term places at the location 2012–2024 (if there was a Heim)
  const obs = key !== 'aph' ? { y: d.ts.y, v: d.ts[key], name: 'beobachtet' }
    : d.aph_ts && d.aph_ts.pl.some((x) => x > 0) ? { y: d.aph_ts.y, v: d.aph_ts.pl, name: 'Plätze beobachtet' } : null;
  if (obs) data.push({ type: 'scatter', mode: key === 'aph' ? 'lines+markers' : 'lines', x: obs.y, y: obs.v, name: obs.name, line: { color: C.ink, width: 2.5 }, marker: { size: 4 },
    hovertemplate: `%{x}: %{y:,.0f} ${key === 'aph' ? 'Plätze (beobachtet)' : '(beobachtet)'}<extra></extra>` });
  data.push({ type: 'scatter', mode: 'lines', x: p.y, y: p.tief[key], name: 'BFS tief', line: { width: 0 }, showlegend: false, hoverinfo: 'skip' });
  data.push({ type: 'scatter', mode: 'lines', x: p.y, y: p.hoch[key], name: 'Spannweite tief–hoch', fill: 'tonexty', fillcolor: C.band, line: { width: 0 }, hoverinfo: 'skip' });
  for (const vv of ['tief', 'mittel', 'hoch']) {
    data.push({ type: 'scatter', mode: 'lines', x: p.y, y: p[vv][key], name: `${key === 'aph' ? 'Basis ' : ''}BFS ${vv}`,
      line: { color: vv === v ? C.me : C.kt, width: vv === v ? 3 : 1.2, dash: vv === v ? 'solid' : 'dot' },
      hovertemplate: `BFS ${vv} %{x}: %{y:,.0f}<extra></extra>` });
  }
  const yi = p.y.indexOf(j); const yj = p[v][key][yi];
  const shapes = [{ type: 'line', x0: 2024, x1: 2024, yref: 'paper', y0: 0, y1: 1, line: { color: C.muted, width: 1, dash: 'dash' } }];
  const ann = [{ x: 2024, yref: 'paper', y: 1, text: 'heute', showarrow: false, yanchor: 'bottom', font: { size: 11, color: C.muted } },
    { x: j, y: yj, text: `${j}: ${fmtInt(roundProg(yj))}`, showarrow: true, arrowhead: 0, ax: 0, ay: -34, font: { size: 12, color: C.me }, bgcolor: C.annbg }];
  if (key === 'aph') {
    shapes.push({ type: 'line', x0: 2024, x1: 2055, y0: p.aph_heute, y1: p.aph_heute, line: { color: C.ink, width: 2 } });
    ann.push({ x: 2055, y: p.aph_heute, text: `Plätze heute: ${fmtInt(p.aph_heute)}`, showarrow: false, xanchor: 'right', yanchor: 'bottom', font: { size: 11, color: C.ink } });
  }
  plot(div, data, baseLayout({ height: 360, showlegend: true, legend: { orientation: 'h', y: -0.16 }, margin: { l: 56, r: 16, t: 24, b: 50 },
    xaxis: { gridcolor: C.grid, dtick: 5 }, yaxis: { gridcolor: C.grid, rangemode: 'tozero', title: { text: lab, font: { size: 11 } } }, shapes, annotations: ann }));
  div._table = { columns: ['Jahr', ...(obs ? [obs.name] : []), `${key === 'aph' ? 'Bedarf ' : ''}BFS tief`, `${key === 'aph' ? 'Bedarf ' : ''}BFS mittel`, `${key === 'aph' ? 'Bedarf ' : ''}BFS hoch`],
    rows: [...(obs ? obs.y.filter((y) => y < 2024).map((y, k) => [y, obs.v[k], null, null, null]) : []),
      ...p.y.map((y, k) => [y, ...(obs ? [y === 2024 ? obs.v[obs.y.indexOf(2024)] : null] : []), p.tief[key][k], p.mittel[key][k], p.hoch[key][k]])] };
  div._title = `${lab} ${(obs || { y: [2024] }).y[0]}–2055 – ${shortName(id)}`;
}

/** age structure 2024 vs target year (selected variant), counts per 5-year group */
export function pyrCompare(div, id, d) {
  const { v, j } = progState(); const p = d.prog; if (!p) return;
  // population pyramid: men left (negative x), women right; bars = target year, black step line = 2024
  const a = p.pyr_mf[v]['2024']; const b = p.pyr_mf[v][String(j)];
  const neg = (arr) => arr.map((x) => -x);
  const yi = p.groups.map((_, k) => k);   // numeric y axis: the 2024 staircase sits exactly over each bar
  const line = (x, show) => ({ type: 'scatter', mode: 'lines', ...stairs(x), name: '2024', showlegend: show, line: { color: C.ink, width: 1.5 }, hoverinfo: 'skip' });
  const hov = (sx) => `${sx} %{customdata[2]} · ${j}: %{customdata[0]:,.0f} (2024: %{customdata[1]:,.0f})<extra></extra>`;
  const cd = (arr1, arr0) => arr1.map((x, k) => [x, arr0[k], p.groups[k]]);
  const m = Math.max(...a.m, ...a.f, ...b.m, ...b.f) * 1.08;
  const step = niceStep(m);
  const ticks = []; for (let t = 0; t <= m; t += step) { ticks.push(t); if (t) ticks.unshift(-t); }
  plot(div, [
    { type: 'bar', orientation: 'h', y: yi, x: neg(b.m), name: `Männer ${j} (BFS ${v})`, marker: { color: '#7eaed9' }, customdata: cd(b.m, a.m), hovertemplate: hov('Männer') },
    { type: 'bar', orientation: 'h', y: yi, x: b.f, name: `Frauen ${j} (BFS ${v})`, marker: { color: '#f2a46a' }, customdata: cd(b.f, a.f), hovertemplate: hov('Frauen') },
    line(neg(a.m), true), line(a.f, false)],
  baseLayout({ height: 460, barmode: 'overlay', bargap: 0.08, showlegend: true, legend: { orientation: 'h', y: -0.14, font: { size: 12 } }, margin: { l: 8, r: 10, t: 6, b: 66 },
    yaxis: { automargin: true, tickfont: { size: 11 }, tickvals: yi, ticktext: p.groups, range: [-0.6, p.groups.length - 0.4], zeroline: false, showgrid: false },
    xaxis: { range: [-m, m], tickvals: ticks, ticktext: ticks.map((t) => fmtInt(Math.abs(t))), zeroline: true, zerolinecolor: C.line, gridcolor: C.grid,
      title: { text: 'Personen  ·  ◀ Männer   |   Frauen ▶', font: { size: 11 } } } }));
  div._table = { columns: ['Altersgruppe', 'Männer 2024', `Männer ${j} BFS ${v}`, 'Frauen 2024', `Frauen ${j} BFS ${v}`, 'Veränderung total %'],
    rows: p.groups.map((g, k) => [g, rnd(a.m[k], 0), rnd(b.m[k], 0), rnd(a.f[k], 0), rnd(b.f[k], 0), rnd(pct(b.m[k] + b.f[k], a.m[k] + a.f[k]), 1)]) };
}

/** chart card helper with export menu */
export function progChartCard(title, sub, mid, draw, wide = true) {
  const card = document.createElement('article'); card.className = wide ? 'card wide' : 'card';
  card.innerHTML = `<div class="card-head"><h3>${esc(title)}</h3><div class="card-tools no-print"><button class="icon-btn" data-act="export" aria-label="Exportieren" aria-haspopup="menu" title="Exportieren: Bild, PDF, PowerPoint, Excel, CSV"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3"/></svg></button></div></div>
    ${sub ? `<p class="key-sentence">${sub}</p>` : ''}<div class="chart"></div>
    <details class="how"><summary>Wie wird das berechnet?</summary>${(() => { const m = model(mid, progState().v);
      return `<p><b>${esc(m.name)}</b> – ${esc(m.variante)}.</p><p>${esc(m.annahmen)}</p><p><b>Regionalisierung:</b> ${esc(m.regionalisierung)}</p><p><b>Grenzen:</b> ${esc(m.grenzen)}</p><p><a href="#/daten/prognosen">Prognosen in Daten und Methodik</a></p>`; })()}</details>
    <p class="src-line">${progSourceHTML(mid)}</p>`;
  const div = card.querySelector('.chart');
  requestAnimationFrame(() => draw(div));
  const btn = card.querySelector('[data-act="export"]');
  btn.onclick = () => exportMenu(btn, (f) => exportItems(f, [{ title: div._title || title, sheet: title, sentence: sub || '', source: progSourceLine(mid),
    definition: `${model(mid, progState().v).regionalisierung}`, div, table: div._table || { columns: [], rows: [] } }]));
  return card;
}

/** bar chart state for an animated switch: region id -> {y centre, bar width, label y} (screen px) */
function barState(div) {
  if (!div || !div._rowIds) return null;
  const pts = div.querySelectorAll('.bars .point'); const ticks = div.querySelectorAll('.ytick');
  const st = new Map();
  div._rowIds.forEach((rid, k) => {
    const p = pts[k]?.querySelector('path'); const t = ticks[k]; if (!p) return;
    const b = p.getBoundingClientRect(); st.set(rid, { y: b.top + b.height / 2, w: b.width, ty: t ? t.getBoundingClientRect().top : null });
  });
  return st;
}
/** FLIP: bars, values and names start where they were and slide to their new rank and length */
function animateBars(div, prev) {
  if (!div || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let tries = 0;
  const run = () => {
    const pts = div.querySelectorAll('.bars .point');
    if (!div._rowIds || pts.length < div._rowIds.length) { if (tries++ < 40) requestAnimationFrame(run); return; }
    const ticks = div.querySelectorAll('.ytick'); const moves = [];
    div._rowIds.forEach((rid, k) => {
      const g = pts[k]; const path = g.querySelector('path'); const txt = g.querySelector('text'); const t = ticks[k];
      const b = path.getBoundingClientRect(); const o = prev.get(rid);
      if (!o) { moves.push([g, 'opacity:0', 'opacity:1']); if (t) moves.push([t, 'opacity:0', 'opacity:1']); return; }
      const dy = o.y - (b.top + b.height / 2); const sx = b.width ? o.w / b.width : 1;
      moves.push([g, `transform:translateY(${dy}px)`, 'transform:none']);
      path.style.transformBox = 'fill-box'; path.style.transformOrigin = '0 50%';
      moves.push([path, `transform:scaleX(${sx})`, 'transform:none']);
      if (txt) moves.push([txt, 'opacity:0', 'opacity:1']);   // values are positioned by Plotly's own transform: fade, don't move
      if (t && o.ty != null) moves.push([t, `transform:translateY(${o.ty - t.getBoundingClientRect().top}px)`, 'transform:none']);
    });
    moves.forEach(([el, from]) => { el.style.transition = 'none'; el.setAttribute('data-flip', ''); el.style.cssText += ';' + from; });
    div.getBoundingClientRect();   // apply the start state
    requestAnimationFrame(() => moves.forEach(([el, , to]) => { el.style.transition = 'transform .6s cubic-bezier(.2,.7,.2,1), opacity .5s ease .25s'; el.style.cssText += ';' + to; }));
    setTimeout(() => moves.forEach(([el]) => { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; }), 1000);   // back to Plotly's own styling
  };
  requestAnimationFrame(run);
}

const KEEP = { key: null, cur: null, map: false, level: null };
/** content of a topic's Ausblick view */
export async function ausblickSection(box, r, d, subId, rerender, mode = 'kt') {
  if (!d.prog) { box.innerHTML = '<p class="empty">Für diese Region liegt keine Prognose vor.</p>'; return; }
  const { v, j } = progState();
  const mid = subId === 'inanspruchnahme' ? 'aph_epi' : 'lustatm2';
  box.appendChild(progLabel(mid, rerender));
  const grid = document.createElement('div'); grid.className = 'cards'; box.appendChild(grid);
  const pro = isPro();
  if (subId === 'alter') {
    const FAN = { b80: 'Menschen ab 80', b65: 'Menschen ab 65', bev: 'Bevölkerung' };
    const fan = progChartCard(`Menschen ab 80 – beobachtet und Szenarien bis 2055`, `${inkWord(true)}: beobachtet ${d.ts.y[0]}–2024. Band: Spannweite BFS tief bis hoch. Orange: ${pro ? `gewählte Variante (BFS ${v})` : 'das mittlere Szenario des BFS'}.`, mid, (div) => fanChart(div, r.id, d, 'b80'), false);
    if (pro) {   // Experte: the fan for all three age groups
      const seg = document.createElement('div'); seg.className = 'seg no-print'; seg.setAttribute('role', 'group');
      seg.innerHTML = Object.entries(FAN).map(([k, l], n) => `<button type="button" data-k="${k}" aria-pressed="${n === 0}">${l}</button>`).join('');
      fan.querySelector('.card-head').after(seg);
      seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
        fanChart(fan.querySelector('.chart'), r.id, d, b.dataset.k); fan.querySelector('h3').textContent = `${FAN[b.dataset.k]} – beobachtet und Szenarien bis 2055`;
        seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    }
    grid.appendChild(fan);
    if (pro) grid.appendChild(progChartCard(`Altersaufbau 2024 und ${j}`, `Personen je Altersgruppe, Männer links, Frauen rechts. Balken: ${j} (BFS ${v}), ${inkWord()} Linie: 2024.`, mid, (div) => pyrCompare(div, r.id, d), false));
  } else {
    grid.appendChild(progChartCard('Benötigte Pflegeheimplätze bis 2055', `${inkWord(true)}: Langzeitplätze am Standort, beobachtet ${S.meta.alter_jahre[0]}–2024, und als Linie «Plätze heute» bis 2055. Band: Spannweite auf Basis BFS tief bis hoch. Orange: Basis BFS ${v}.`, mid, (div) => fanChart(div, r.id, d, 'aph'), false));
  }
  // all forecast indicators of the topic in one card; buttons switch the indicator (sentence, bars, explanation follow)
  // Basis: the card sits beside the fan chart and offers the core indicators only
  let cards = grid;
  if (pro) { cards = document.createElement('div'); cards.className = 'cards'; box.appendChild(cards); }
  const inds = lean(S.meta.indicators.filter((x) => x.sub === subId && x.zeit === 'ausblick'), (x) => x.id);
  const LAB = { p_bev: 'Bevölkerung', p_b65: 'ab 65', p_b80: 'ab 80', p_a80: 'Anteil 80+', p_aq: 'Altersquotient', p_aph: 'Benötigte Plätze', p_aph_diff: 'Zusätzliche Plätze' };
  let slot = null;
  // a redraw of the same view (other Zieljahr, Variante or comparison) keeps the indicator and an open map
  const key = `${r.id}|${subId}`;
  if (KEEP.key !== key) Object.assign(KEEP, { key, cur: null, map: false, level: null });
  const prevCard = document.querySelector('#ausblick .card.has-map'); if (prevCard?._map?.isOpen()) { KEEP.map = true; KEEP.level = prevCard._map.level(); }
  let cur = inds.find((i) => i.id === KEEP.cur) ? KEEP.cur : inds.find((i) => i.id === 'p_b80') ? 'p_b80' : inds[0]?.id;
  const show = async (iid) => {
    const prev = barState(slot?.querySelector('.chart'));
    // an open map follows the indicator – swapped in place, without the opening animation
    const mapOpen = slot?._map?.isOpen(); const mapLevel = slot?._map?.level(); slot?._map?.close({ quiet: true });
    cur = iid; KEEP.cur = iid; const card = await progCard(iid, r.id, mode, (on) => { KEEP.map = on; }, (l) => { KEEP.level = l; });
    if (inds.length > 1) {
      const seg = document.createElement('div'); seg.className = 'seg no-print'; seg.setAttribute('role', 'group');
      seg.innerHTML = inds.map((i) => `<button type="button" data-k="${i.id}" aria-pressed="${i.id === iid}">${esc(LAB[i.id] || i.short)}</button>`).join('');
      card.querySelector('.card-head').after(seg);
      seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.k !== cur) show(b.dataset.k); });
    }
    if (slot) slot.replaceWith(card); else cards.appendChild(card);
    slot = card;
    if (mapOpen) card._map?.open({ quiet: true, level: mapLevel });
    if (prev) animateBars(card.querySelector('.chart'), prev);
  };
  if (cur) await show(cur);
  if (KEEP.map && slot?._map && !slot._map.isOpen()) slot._map.open({ quiet: true, level: KEEP.level });
}

/** #/ausblick/<id>: all forecasts of a region on one page (time first) */
export async function ausblickPage(page, r, d, rerender) {
  const { v, j } = progState();
  page.innerHTML = `<div class="page-head"><div><span class="eyebrow">Ausblick</span><h2>Was kommt auf ${esc(shortName(r.id))} zu?</h2></div></div>
    <p class="prose muted">Alle Prognosen für ${esc(regionLabel(r.id, false))} auf einer Seite. Jede Prognose nennt ihr Modell und ihre Variante; Werte sind gerundet, weil sie Schätzungen sind.</p>`;
  if (!d.prog) { page.insertAdjacentHTML('beforeend', '<p class="empty">Für diese Region liegt keine Prognose vor.</p>'); return; }
  const sec = (title, mid, subId) => {
    const s = document.createElement('section'); s.className = 'aus-sec';
    s.innerHTML = `<div class="aus-head"><h3>${esc(title)}</h3><a class="btn small" href="#/gemeinde/${r.id}/${subId}/ausblick">Im Thema öffnen →</a></div>`;
    page.appendChild(s); return s;
  };
  const s1 = sec('Bevölkerung', 'lustatm2', 'alter');
  s1.appendChild(progLabel('lustatm2', rerender));
  const g1 = document.createElement('div'); g1.className = 'cards'; s1.appendChild(g1);
  g1.appendChild(progChartCard('Menschen ab 80 bis 2055', '', 'lustatm2', (div) => fanChart(div, r.id, d, 'b80')));
  g1.appendChild(await progCard('p_b80', r.id));
  g1.appendChild(await progCard('p_a80', r.id));
  if (isPro()) g1.appendChild(await progCard('p_aq', r.id));
  const s2 = sec('Pflegeheime', 'aph_epi', 'inanspruchnahme');
  s2.appendChild(progLabel('aph_epi', rerender));
  const g2 = document.createElement('div'); g2.className = 'cards'; s2.appendChild(g2);
  g2.appendChild(progChartCard('Benötigte Pflegeheimplätze bis 2055', '', 'aph_epi', (div) => fanChart(div, r.id, d, 'aph')));
  g2.appendChild(await progCard('p_aph', r.id));
}

/** portrait: tile row 'Ausblick' */
export async function ausblickTiles(r) {
  const P = await loadProg(); const { v, j } = progState();
  const ref = r.e === 'KT' ? 'CH' : r.e === 'CH' ? null : `KT:${r.kt}`;
  const pool = S.regions.filter((x) => x.e === r.e && (r.e === 'KT' || x.kt === r.kt)).map((x) => x.id);
  const t = (indId) => {
    const i = S.ind.get(indId); const a = pval(P, indId, r.id, v, 2024); const b = pval(P, indId, r.id, v, j);
    const share = i.unit === '%'; const ph = model(i.modell, v).status === 'platzhalter';
    // the orange point: shares -> value in the target year; counts -> change 2024 -> target year (comparable across sizes)
    const m = (x) => { const xa = pval(P, indId, x, v, 2024); const xb = pval(P, indId, x, v, j); return share ? xb : pct(xb, xa); };
    const f = (x) => (share ? `${fmt(roundProg(x, '%'), { dec: 1 })} %` : sign(x));
    const me = m(r.id); const vr = ref ? m(ref) : null;
    const w = me != null && vr != null ? compareWord(me, vr, share ? 'p_a80' : 'g80') : null;
    const vals = pool.map(m).filter((x) => x != null && Number.isFinite(x));
    const lo = Math.min(...vals); const hi = Math.max(...vals);
    const pos = hi > lo ? ((me - lo) / (hi - lo)) * 100 : 50;
    const cmp = w ? ` – ${esc(w)} ${ref === 'CH' ? 'in der Schweiz' : 'im Kanton'} (${f(vr)})` : '';
    const range = r.e !== 'CH' && vals.length > 2 && me != null
      ? `<div class="range" aria-hidden="true"><span class="bar"></span><span class="me prog" style="left:${Math.max(0, Math.min(100, pos)).toFixed(1)}%"></span></div>
        <div class="range-lab num"><span>${f(lo)}</span><span>${f(hi)}</span></div>` : '';
    return `<a class="tile ${i.sub === 'inanspruchnahme' ? 'blue' : 'slate'}" href="#/gemeinde/${r.id}/${i.sub}/ausblick"><span class="tl">${esc(i.short)} ${j}${ph ? ' <span class="ph-mini">Platzhalter</span>' : ''}</span>
      <span class="tv">${b == null ? '–' : share ? `${fmt(roundProg(b, '%'), { dec: 1 })}<small>%</small>` : fmtInt(roundProg(b))}</span>
      <p class="ts">${b == null ? '' : share ? `2024: ${fmt(a, { dec: 1 })} %${cmp}` : `2024: ${fmtInt(a)} · ${sign(pct(b, a))}${cmp}`}</p>${range}</a>`;
  };
  return `<div class="aus-tiles"><div class="aus-tiles-head"><h3>Ausblick ${j} <span class="muted small">(BFS ${v})</span></h3><a class="btn small" href="#/ausblick/${r.id}">Alle Prognosen →</a></div>
    <div class="tiles">${['p_bev', 'p_b80', 'p_a80', 'p_aph'].map(t).join('')}</div></div>`;
}
