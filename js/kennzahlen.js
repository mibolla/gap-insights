// «Kennzahlen-Bericht»: every key figure of a region next to Bezirk, Kanton and Schweiz, as one self-contained HTML
// file. A methodology section opens the report; every key figure has «Details» on demand (definition, year, source,
// notes). Degree of detail: Basis = the core key figures of the Basis mode, Experte = all key figures.
import { S, val, region, regionLabel, fmt, fmtInt, setPrefs, prefs } from './store.js?v=20261130164246';
import { levelTexts, HSLU, logoDataUrl, wappenDataUrl, appBase, TOC_JS } from './report.js?v=20261130164246';
import { locatorKanton, locatorCH } from './report_svg.js?v=20261130164246';
import { isCore, PRO_SUBS, WHY } from './context.js?v=20261130164246';
import { esc, toast } from './ui.js?v=20261130164246';

const LEVELS = { basis: { label: 'Basis', what: 'Die wichtigsten Kennzahlen je Thema, mit Erklärung, warum sie zählen.' },
  experte: { label: 'Experte', what: 'Alle Kennzahlen aller Themen, inklusive Kosten, Finanzierung und Bewegungen.' } };

/** the rows of the detailed report's annex («Anhang: alle Kennzahlen»): same selection and order;
 *  Basis keeps the core key figures of the Basis mode */
function annexRows(level) {
  return S.meta.themen.flatMap((t) => t.sub.flatMap((sub) => S.meta.indicators
    .filter((i) => i.sub === sub.id && i.src !== 'bfs_szen' && i.src !== 'aph_dummy' && i.report !== false && S.values.v[i.id])
    .filter((i) => level === 'experte' || (isCore(i.id) && !PRO_SUBS.has(sub.id)))
    .map((i) => ({ t: `${t.label} › ${sub.label}`, i }))));
}

export async function buildKennzahlen(id, level = 'basis') {
  const r = region(id), M = S.meta, L = levelTexts(r), name = L.name;
  const [css, logo, wap] = await Promise.all([
    fetch(`css/report.css${window.GAP_BUILD ? `?v=${window.GAP_BUILD}` : ''}`).then((x) => (x.ok ? x.text() : '')).catch(() => ''),
    logoDataUrl().catch(() => ''), wappenDataUrl(id)]);
  const link = `${location.protocol.startsWith('http') ? appBase() : 'https://mibolla.github.io/gap-insights/'}#/gemeinde/${id}`;
  const cols = [[id, name], ...(L.mid ? [[L.mid, 'Bezirk']] : []), ...(r.e === 'KT' ? [] : [[L.ref, 'Kanton']]), ['CH', 'Schweiz']];
  const rows = annexRows(level), used = new Set();
  // one chapter per Thema, a table per chapter (same rows and grouping as the report's annex)
  const themen = [];
  rows.forEach(({ t, i }) => { const th = t.split(' › ')[0]; let g = themen.find((x) => x.th === th); if (!g) themen.push(g = { th, rows: [] }); g.rows.push({ t, i }); });
  const table = (rs) => { let last = ''; return `<div class="tw"><table class="tab annex-tab"><thead><tr><th>Kennzahl</th>${cols.map(([, l], k) => `<th class="n">${esc(k === 0 ? name : l)}</th>`).join('')}</tr></thead><tbody>${rs.map(({ t, i }) => {
    used.add(i.src); const s = M.sources[i.src] || {};
    const sub = t.split(' › ')[1];
    const head = sub !== last ? `<tr class="grp"><td colspan="${cols.length + 1}">${esc(sub)}</td></tr>` : ''; last = sub;
    const det = `<p><b>Was wird gemessen?</b> ${esc(i.def)}</p>${WHY[i.id] ? `<p><b>Warum es zählt:</b> ${esc(WHY[i.id])}</p>` : ''}${i.note ? `<p><b>Hinweis:</b> ${esc(i.note)}</p>` : ''}
      <p><b>Jahr:</b> ${esc(i.jahr || String(M.jahr))} · <b>Quelle:</b> ${esc(s.publisher || '')}, ${s.url ? `<a href="${s.url}">${esc(s.name || '')}</a>` : esc(s.name || '')} (${esc(s.year || '')})</p>`;
    return `${head}<tr class="kz"><td><details><summary>${esc(i.short)} <span class="u">${esc(i.unit)}</span></summary><div class="det">${det}</div></details></td>${cols.map(([c], k) => `<td class="n${k === 0 ? ' own' : ''}">${fmt(val(i.id, c), i)}</td>`).join('')}</tr>`;
  }).join('')}</tbody></table></div>`; };
  const chapters = themen.map((g) => ({ id: `t-${g.th.toLowerCase().replace(/[^a-zäöü]+/g, '-')}`, q: `${g.rows.length} Kennzahlen`, title: g.th,
    intro: `${name} im Vergleich mit ${cols.slice(1).map(([, l]) => (l === 'Bezirk' ? L.midName : l === 'Kanton' ? L.refName : 'der Schweiz')).join(', ')}. Ein Klick auf eine Kennzahl zeigt Definition, Bedeutung, Jahr und Quelle.`,
    body: table(g.rows) }));
  const srcRows = [...used, 'gemeinden'].filter((k, j, a2) => M.sources[k] && a2.indexOf(k) === j).map((k) => { const x = M.sources[k];
    return `<tr><td>${x.url ? `<a href="${x.url}">${esc(x.name)}</a>` : esc(x.name)}</td><td>${esc(x.publisher)}</td><td>${esc(x.year)}</td><td>${esc(x.use)}</td></tr>`; }).join('');
  chapters.push({ id: 'methode', q: 'Woher stammen die Zahlen?', title: 'Daten und Methode', intro: 'Jahre, Raumbezug, Rundung, Begriffe und Quellen der Kennzahlen.',
    body: `<h3>Jahre und Datenstand</h3><p>Bevölkerung, Altersstruktur und Haushalte: ${M.pop_jahr || M.jahr} (Entwicklung ab ${(M.pop_jahre || M.alter_jahre)[0]}). Pflegeheime und Spitex: ${M.jahr} – die BAG-Kennzahlen ${M.pop_jahr || M.jahr} sind noch nicht veröffentlicht; Werte pro Einwohner beziehen sich auf die Bevölkerung ${M.jahr}. Bevölkerungsbewegungen: Durchschnitt ${M.periode[0]}–${M.periode[1]}. Datenstand: ${M.built}.</p>
<h3>Raumbezug</h3><p>Gemeindestand vom 1.1.${M.gde_stand || M.jahr} (${fmtInt(M.n_gde || 0)} Gemeinden); ältere Daten fusionierter Gemeinden sind zusammengezählt. Pflegeheime und Spitex-Organisationen zählen in der Gemeinde ihres Standorts – Werte pro Einwohner sind Standortwerte; ein Heim versorgt auch Nachbargemeinden. Spitex-Organisationen ohne brauchbare Adresse sind nach Bevölkerung auf die Gemeinden ihres Kantons verteilt.</p>
<h3>Rundung und kleine Zahlen</h3><p>${esc(M.report?.rounding || '')} In kleinen Gemeinden unterdrückt das BFS sehr kleine Zahlen; fehlende Werte erscheinen als «–».</p>
<h3>Prognosen</h3><p>Die Tabellen enthalten beobachtete Werte. Prognosen (BFS-Szenarien, regionalisiert durch die HSLU) mit ihren Annahmen stehen im Gemeindebericht und in der App unter «Ausblick».</p>
<h3>Begriffe</h3><dl class="defs">${(M.report?.definitions || []).map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>
<div class="tw"><table class="tab src-tab"><caption>Datenquellen</caption><thead><tr><th>Daten</th><th>Herausgeber</th><th>Stand</th><th>Verwendet für</th></tr></thead><tbody>${srcRows}</tbody></table></div>` });
  const sections = chapters.map((c, k) => `
  <section class="ch" id="${c.id}" aria-labelledby="h-${c.id}">
    <header class="ch-head"><span class="ch-nr">${k + 1}</span><div><p class="ch-q">${esc(c.q)}</p><h2 id="h-${c.id}">${esc(c.title)}</h2></div></header>
    <p class="ch-intro">${esc(c.intro)}</p>
    ${c.body}
  </section>`).join('');
  const ind = (short) => M.indicators.find((i) => i.short === short);
  const kv = (short, unit = '') => { const i = ind(short); const x = i && val(i.id, id); return x == null ? '–' : `${fmt(x, i)}${unit}`; };
  const today = new Date().toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' });
  const lvl = LEVELS[level].label;
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kennzahlen ${esc(name)} · GAP-Insights</title>
<meta name="generator" content="GAP-Insights ${esc(window.GAP_BUILD || '')}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Noto+Sans:ital,wght@0,400;0,500;0,600;1,400&display=swap">
<style>${css}
.annex-tab details summary { cursor: pointer; list-style: none; } .annex-tab details summary::-webkit-details-marker { display: none; }
.annex-tab details summary::before { content: '▸'; display: inline-block; width: 13px; color: var(--faint, #8a96a0); transition: transform .15s; }
.annex-tab details[open] summary::before { transform: rotate(90deg); }
.annex-tab .det { padding: 4px 0 4px 13px; font-size: .84rem; color: var(--muted); max-width: 520px; } .annex-tab .det p { margin: 4px 0; }
.annex-tab td.own { font-weight: 700; }
@media print { .annex-tab details:not([open]) .det { display: none; } }
</style></head>
<body>
<div class="bar"><a class="brand" href="${esc(link)}" aria-label="GAP-Insights: ${esc(name)} in der App öffnen"><span class="brand-mark" aria-hidden="true"></span><span class="brand-name">GAP-Insights</span></a>
  <span class="bar-what">Kennzahlen ${esc(name)}</span>
  ${logo ? `<a class="org" href="${HSLU}" title="Hochschule Luzern – Gesundheit"><img src="${logo}" alt="HSLU Hochschule Luzern" width="170" height="26"></a>` : ''}</div>
<header class="cover"><div class="cover-in">
  <div class="cover-text">
    <p class="eyebrow">Kennzahlen · ${esc(lvl)}</p>
    <h1>${wap ? `<img class="wappen" src="${wap}" alt="Wappen ${esc(name)}">` : ''}Kennzahlen für ${esc(name)}</h1>
    <p class="sub">Alle Kennzahlen zu Bevölkerung, Wohnen und Pflege – im Vergleich mit Umgebung und Schweiz</p>
    <p class="where">${esc(L.where)}</p>
    <div class="kf"><span><b>${fmtInt(r.pop)}</b>Einwohner ${M.pop_jahr || M.jahr}</span><span><b>${kv('Anteil 65+', ' %')}</b>ab 65 Jahren</span><span><b>${kv('Anteil 80+', ' %')}</b>ab 80 Jahren</span><span><b>${rows.length}</b>Kennzahlen</span></div>
  </div>
  <div class="cover-maps">${locatorKanton(id)}${locatorCH(id)}</div>
</div>
<dl class="meta"><div><dt>Umfang</dt><dd>${esc(lvl)} (${rows.length} Kennzahlen)</dd></div><div><dt>Vergleich</dt><dd>${cols.slice(1).map(([, l]) => esc(l)).join(', ')}</dd></div>
  <div><dt>Datenstand</dt><dd>Bevölkerung ${M.pop_jahr || M.jahr}, Pflege ${M.jahr}</dd></div><div><dt>Erstellt</dt><dd>${esc(today)}</dd></div>
  <div><dt>In der App</dt><dd><a href="${esc(link)}">${esc(name)} in GAP-Insights öffnen</a></dd></div></dl>
</header>
<div class="layout">
  <nav class="toc no-print" aria-label="Inhalt"><p>Inhalt</p><ol>${chapters.map((c, k) => `<li><a href="#${c.id}"><span class="tt"><span class="tn">${k + 1}</span>${esc(c.title)}</span><span class="tq">${esc(c.q)}</span></a></li>`).join('')}</ol></nav>
  <main>${sections}</main>
</div>
<footer class="foot">${logo ? `<a class="org-small" href="${HSLU}" title="Hochschule Luzern – Gesundheit"><img src="${logo}" alt="HSLU Hochschule Luzern" width="118" height="18"></a>` : ''}<p>GAP-Insights · Hochschule Luzern – Gesundheit · Kennzahlen für ${esc(name)}${r.e === 'KT' ? '' : ` (${esc(r.kt)})`}, erstellt am ${esc(today)}. Daten: BFS, BAG, swisstopo (Open Government Data).</p>
<p><a href="${esc(link)}">${esc(link)}</a></p></footer>
<script>
${TOC_JS}</script>
</body></html>`;
}

export function openKennzahlenDialog(id) {
  const r = region(id); if (!r) return;
  const name = r.e === 'GDE' ? r.n : regionLabel(id, false);
  let level = prefs().kzLevel || 'basis';
  document.querySelector('dialog.rdlg')?.remove();
  const dlg = document.createElement('dialog'); dlg.className = 'rdlg'; dlg.setAttribute('aria-labelledby', 'kzTitle');
  dlg.innerHTML = `<form method="dialog" class="rdlg-in">
    <button type="button" class="rdlg-x" data-act="close" aria-label="Schliessen">×</button>
    <div class="rdlg-head"><span class="eyebrow">Kennzahlen</span><h2 id="kzTitle">Kennzahlen für ${esc(name)}</h2>
      <p class="muted small">Eine HTML-Datei mit allen Kennzahlen im Vergleich zu Bezirk, Kanton und Schweiz – mit Methodik und Details zu jeder Kennzahl.</p></div>
    <fieldset class="rd-level"><legend>Detailgrad</legend>${Object.entries(LEVELS).map(([k, l]) =>
      `<label class="lvl"><input type="radio" name="kzlevel" value="${k}" ${k === level ? 'checked autofocus' : ''}><span><span><b>${l.label}</b></span><span class="muted small">${esc(l.what)}</span></span></label>`).join('')}</fieldset>
    <div class="rdlg-foot"><button type="button" class="btn ghost" data-act="close">Abbrechen</button>
      <button type="button" class="btn primary" data-act="download">Kennzahlen herunterladen</button></div></form>`;
  document.body.appendChild(dlg);
  dlg.addEventListener('change', (ev) => { if (ev.target.name === 'kzlevel') level = ev.target.value; });
  dlg.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'close') { dlg.close(); return; }
    if (b.dataset.act === 'download') {
      try {
        setPrefs({ kzLevel: level });
        const url = URL.createObjectURL(new Blob([await buildKennzahlen(id, level)], { type: 'text/html;charset=utf-8' }));
        const a = document.createElement('a'); a.href = url;
        a.download = `GAP-Insights_Kennzahlen_${name.replace(/[^\p{L}\p{N}]+/gu, '-')}_${LEVELS[level].label}.html`;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
        toast('Kennzahlen-Bericht heruntergeladen'); dlg.close();
      } catch (e) { console.error(e); toast('Der Kennzahlen-Bericht konnte nicht erstellt werden.'); }
    }
  });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}
