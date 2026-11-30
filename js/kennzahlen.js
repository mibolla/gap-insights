// «Kennzahlen-Bericht»: every key figure of a region next to Bezirk, Kanton and Schweiz, as one self-contained HTML
// file. A methodology section opens the report; every key figure has «Details» on demand (definition, year, source,
// notes). Degree of detail: Basis = the core key figures of the Basis mode, Experte = all key figures.
import { S, val, region, parents, regionLabel, shortName, fmtUnit, fmtInt, setPrefs, prefs } from './store.js?v=20261130154011';
import { isCore, PRO_SUBS, WHY } from './context.js?v=20261130154011';
import { esc, toast } from './ui.js?v=20261130154011';

const LEVELS = { basis: { label: 'Basis', what: 'Die wichtigsten Kennzahlen je Thema, mit Erklärung, warum sie zählen.' },
  experte: { label: 'Experte', what: 'Alle Kennzahlen aller Themen, inklusive Kosten, Finanzierung und Bewegungen.' } };

/** the key figures of a region, grouped by Thema and Unterthema (current values; forecasts are in the app) */
function rows(id, level) {
  const out = [];
  S.meta.themen.forEach((t) => t.sub.filter((s) => !s.soon).forEach((s) => {
    if (level === 'basis' && PRO_SUBS.has(s.id)) return;
    const inds = S.meta.indicators.filter((i) => i.sub === s.id && i.zeit !== 'ausblick' && S.values.v[i.id] && (level === 'experte' || isCore(i.id)));
    if (inds.length) out.push({ thema: t.label, sub: s.label, inds });
  }));
  return out;
}

const fv = (i, id) => { const v = val(i.id, id); return v == null ? '–' : fmtUnit(v, i); };

export function buildKennzahlen(id, level = 'basis') {
  const r = region(id), M = S.meta, P = parents(id), name = r.e === 'GDE' ? r.n : regionLabel(id, false);
  const cols = [id, ...P];
  const head = cols.map((c) => `<th>${esc(c === id ? name : c === 'CH' ? 'Schweiz' : shortName(c))}</th>`).join('');
  const used = new Set();
  const groups = rows(id, level).map((g) => `<section><h3>${esc(g.thema)} · ${esc(g.sub)}</h3>
    <div class="tbl"><div class="hrow"><span>Kennzahl</span>${head.replace(/<th>/g, '<span>').replace(/<\/th>/g, '</span>')}</div>
    ${g.inds.map((i) => { used.add(i.src); const s = M.sources[i.src] || {};
      return `<details class="ind"><summary><span class="lab">${esc(i.label)}<span class="yr">${esc(i.jahr || String(M.jahr))}</span></span>${cols.map((c, k) => `<span class="v${k === 0 ? ' own' : ''}">${esc(fv(i, c))}</span>`).join('')}</summary>
        <div class="det"><p><b>Was wird gemessen?</b> ${esc(i.def)}</p>${WHY[i.id] ? `<p><b>Warum es zählt:</b> ${esc(WHY[i.id])}</p>` : ''}
        ${i.note ? `<p><b>Hinweis:</b> ${esc(i.note)}</p>` : ''}
        <p class="src"><b>Quelle:</b> ${esc(s.publisher || '')}, ${s.url ? `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.name || '')}</a>` : esc(s.name || '')} · ${esc(s.year || '')} · Einheit: ${esc(i.unit)}${i.levels && !i.levels.includes(r.e) ? ` · für ${r.e === 'GDE' ? 'Gemeinden' : 'diese Ebene'} nicht ausgewiesen` : ''}</p></div></details>`; }).join('')}
    </div></section>`).join('');
  const srcList = [...used].filter((k) => M.sources[k]).map((k) => { const s = M.sources[k];
    return `<li><b>${esc(s.publisher)}</b>, ${s.url ? `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name)} · ${esc(s.year)} – ${esc(s.use)}</li>`; }).join('');
  const today = new Date().toLocaleDateString('de-CH');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kennzahlen ${esc(name)} · GAP-Insights</title>
<style>
:root { --ink: #17232c; --muted: #5b6872; --line: #dbe1e5; --soft: #f4f6f8; --blue: #1b67b2; }
* { box-sizing: border-box; } body { margin: 0; font: 15px/1.5 "Noto Sans", Helvetica, Arial, sans-serif; color: var(--ink); background: #fff; }
.wrap { max-width: 980px; margin: 0 auto; padding: 28px 22px 60px; }
h1 { font-size: 1.7rem; margin: 4px 0 2px; } h2 { font-size: 1.2rem; margin: 34px 0 10px; } h3 { font-size: 1rem; margin: 26px 0 8px; color: var(--blue); }
.eyebrow { font-size: .75rem; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.muted { color: var(--muted); } .small { font-size: .85rem; }
.meth { background: var(--soft); border-radius: 12px; padding: 14px 18px; } .meth > p { margin: 6px 0; }
.meth details { border-top: 1px solid var(--line); padding: 6px 0; } .meth summary { cursor: pointer; font-weight: 600; }
.meth details p, .meth details ul { margin: 6px 0 4px; font-size: .9rem; }
.tbl { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
.hrow, summary { display: grid; grid-template-columns: minmax(220px, 2.2fr) repeat(${cols.length}, minmax(80px, 1fr)); gap: 8px; align-items: baseline; padding: 7px 12px; }
.hrow { background: var(--soft); font-size: .78rem; font-weight: 600; color: var(--muted); } .hrow span:not(:first-child) { text-align: right; }
details.ind { border-top: 1px solid var(--line); } details.ind summary { cursor: pointer; list-style: none; }
details.ind summary::-webkit-details-marker { display: none; }
details.ind summary .lab::before { content: '▸'; color: var(--muted); display: inline-block; width: 14px; transition: transform .15s; }
details.ind[open] summary .lab::before { transform: rotate(90deg); }
details.ind summary:hover { background: #f8fafb; }
.lab .yr { margin-left: 8px; font-size: .74rem; color: var(--muted); }
.v { text-align: right; font-variant-numeric: tabular-nums; } .v.own { font-weight: 700; }
.det { padding: 2px 14px 10px 26px; font-size: .88rem; color: #33414b; } .det p { margin: 5px 0; } .det .src { color: var(--muted); }
a { color: var(--blue); } ul { padding-left: 1.2em; }
@media print { details.ind { break-inside: avoid; } .meth details, details.ind { } details:not([open]) .det { display: none; } }
</style></head><body><div class="wrap">
<span class="eyebrow">GAP-Insights · Kennzahlen-Bericht · ${LEVELS[level].label}</span>
<h1>${esc(name)}${r.e !== 'KT' && r.e !== 'CH' ? ` <span class="muted" style="font-size:1rem">(${esc(r.kt)})</span>` : ''}</h1>
<p class="muted small">${esc({ GDE: 'Gemeinde', BEZ: 'Bezirk', KT: 'Kanton', CH: 'Land' }[r.e])} · ${fmtInt(r.pop)} Einwohner · Vergleich mit ${P.map((c) => esc(c === 'CH' ? 'Schweiz' : regionLabel(c, false))).join(', ')} · erstellt ${today} · <a href="https://mibolla.github.io/gap-insights/#/gemeinde/${encodeURIComponent(id)}" target="_blank" rel="noopener">in der App öffnen ↗</a></p>

<h2>Methodik</h2>
<div class="meth">
<p>Die Tabellen zeigen jede Kennzahl für ${esc(name)} und zum Vergleich für ${P.map((c) => esc(c === 'CH' ? 'die Schweiz' : regionLabel(c, false))).join(', ')}. Alle Werte stammen aus öffentlichen Statistiken des Bundes (Open Government Data) und werden für alle Regionen gleich berechnet. Ein Klick auf eine Kennzahl zeigt Definition, Jahr, Quelle und Hinweise.</p>
<details open><summary>Jahre und Datenstand</summary><p>Bevölkerung, Altersstruktur und Haushalte: ${M.pop_jahr || M.jahr} (Entwicklung ab ${(M.pop_jahre || M.alter_jahre)[0]}). Pflegeheime und Spitex: ${M.jahr} – die BAG-Kennzahlen ${M.pop_jahr || M.jahr} sind noch nicht veröffentlicht; Werte pro Einwohner beziehen sich deshalb auf die Bevölkerung ${M.jahr}. Bevölkerungsbewegungen: Durchschnitt ${M.periode[0]}–${M.periode[1]}. Datenstand der App: ${M.built}.</p></details>
<details><summary>Gemeindestand</summary><p>Alle Werte beziehen sich auf den Gemeindestand vom 1.1.${M.gde_stand || M.jahr} (${fmtInt(M.n_gde || 0)} Gemeinden, 143 Bezirke, 26 Kantone). Ältere Daten von Gemeinden, die seither fusioniert haben, sind zusammengezählt.</p></details>
<details><summary>Pflegeheime und Spitex: Zuordnung zu Gemeinden</summary><p>Pflegeheime sind über die Postleitzahl ihrer Adresse einer Gemeinde zugeordnet; Plätze pro Einwohner sind Standortwerte – ein Heim versorgt auch Nachbargemeinden. 80 untypische Betriebe (mittlere Aufenthaltsdauer ab 8 Jahren oder Eintrittsalter bis 65) sind nicht mitgezählt. Spitex-Organisationen sind über ihre Adresse zugeordnet; Organisationen ohne brauchbare Adresse werden nach Bevölkerung auf die Gemeinden ihres Kantons verteilt. Gemeindewerte sind deshalb Näherungen, Kantonswerte genau.</p></details>
<details><summary>Kleine Zahlen und Datenschutz</summary><p>In kleinen Gemeinden unterdrückt oder rundet das BFS sehr kleine Zahlen. Fehlende Werte erscheinen als «–». Bei kleinen Gemeinden schwanken Anteile von Jahr zu Jahr stärker; der Vergleich mit Bezirk und Kanton hilft bei der Einordnung.</p></details>
<details><summary>Vergleiche lesen</summary><p>Die Werte bewerten nicht, ob eine Zahl gut oder schlecht ist. Unterschiede zum Kanton und zur Schweiz zeigen, wo genauer hingeschaut werden sollte – etwa beim Angebot an Heimplätzen im Verhältnis zu den Menschen ab 80.</p></details>
<details><summary>Prognosen</summary><p>Dieser Bericht enthält beobachtete Werte. Prognosen (BFS-Szenarien, regionalisiert durch die HSLU) und ihre Annahmen finden Sie in der App unter «Ausblick» und im Gemeindebericht.</p></details>
<details><summary>Quellen dieses Berichts</summary><ul>${srcList}</ul></details>
</div>

<h2>Kennzahlen</h2>
<p class="muted small">${LEVELS[level].what} Fett: ${esc(name)}. Klick auf eine Zeile: Details.</p>
${groups}
<p class="muted small" style="margin-top:30px">GAP-Insights · Gesundheit und Alter, Gemeinde für Gemeinde · Hochschule Luzern · Daten: BFS, BAG, swisstopo (Open Government Data).</p>
</div></body></html>`;
}

export function openKennzahlenDialog(id) {
  const r = region(id); if (!r) return;
  const name = r.e === 'GDE' ? r.n : regionLabel(id, false);
  let level = prefs().kzLevel || 'basis';
  document.querySelector('dialog.rdlg')?.remove();
  const dlg = document.createElement('dialog'); dlg.className = 'rdlg'; dlg.setAttribute('aria-labelledby', 'kzTitle');
  dlg.innerHTML = `<form method="dialog" class="rdlg-in">
    <button type="button" class="rdlg-x" data-act="close" aria-label="Schliessen">×</button>
    <div class="rdlg-head"><span class="eyebrow">Kennzahlen-Bericht</span><h2 id="kzTitle">Kennzahlen für ${esc(name)}</h2>
      <p class="muted small">Eine HTML-Datei mit allen Kennzahlen im Vergleich zu Bezirk, Kanton und Schweiz – mit Methodik und Details zu jeder Kennzahl.</p></div>
    <fieldset class="rd-level"><legend>Detailgrad</legend>${Object.entries(LEVELS).map(([k, l]) =>
      `<label class="lvl"><input type="radio" name="kzlevel" value="${k}" ${k === level ? 'checked autofocus' : ''}><span><span><b>${l.label}</b></span><span class="muted small">${esc(l.what)}</span></span></label>`).join('')}</fieldset>
    <div class="rdlg-foot"><button type="button" class="btn ghost" data-act="close">Abbrechen</button>
      <button type="button" class="btn primary" data-act="download">Kennzahlen herunterladen</button></div></form>`;
  document.body.appendChild(dlg);
  dlg.addEventListener('change', (ev) => { if (ev.target.name === 'kzlevel') level = ev.target.value; });
  dlg.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'close') { dlg.close(); return; }
    if (b.dataset.act === 'download') {
      try {
        setPrefs({ kzLevel: level });
        const url = URL.createObjectURL(new Blob([buildKennzahlen(id, level)], { type: 'text/html;charset=utf-8' }));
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
