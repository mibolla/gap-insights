// «Kennzahlen-Bericht»: every key figure of a region next to Bezirk, Kanton and Schweiz, as one self-contained HTML
// file. A methodology section opens the report; every key figure has «Details» on demand (definition, year, source,
// notes). Degree of detail: Basis = the core key figures of the Basis mode, Experte = all key figures.
import { S, val, region, regionLabel, fmt, fmtInt, setPrefs, prefs } from './store.js?v=20261130160927';
import { levelTexts } from './report.js?v=20261130160927';
import { isCore, PRO_SUBS, WHY } from './context.js?v=20261130160927';
import { esc, toast } from './ui.js?v=20261130160927';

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
  const css = await fetch(`css/report.css${window.GAP_BUILD ? `?v=${window.GAP_BUILD}` : ''}`).then((x) => (x.ok ? x.text() : '')).catch(() => '');
  const cols = [[id, name], ...(L.mid ? [[L.mid, 'Bezirk']] : []), ...(r.e === 'KT' ? [] : [[L.ref, 'Kanton']]), ['CH', 'Schweiz']];
  const rows = annexRows(level), used = new Set();
  let last = '';
  const body = rows.map(({ t, i }) => {
    used.add(i.src); const s = M.sources[i.src] || {};
    const head = t !== last ? `<tr class="grp"><td colspan="${cols.length + 1}">${esc(t)}</td></tr>` : ''; last = t;
    const det = `<p><b>Was wird gemessen?</b> ${esc(i.def)}</p>${WHY[i.id] ? `<p><b>Warum es zählt:</b> ${esc(WHY[i.id])}</p>` : ''}${i.note ? `<p><b>Hinweis:</b> ${esc(i.note)}</p>` : ''}
      <p class="src-l"><b>Jahr:</b> ${esc(i.jahr || String(M.jahr))} · <b>Quelle:</b> ${esc(s.publisher || '')}, ${s.url ? `<a href="${s.url}">${esc(s.name || '')}</a>` : esc(s.name || '')} (${esc(s.year || '')})</p>`;
    return `${head}<tr class="kz"><td><details><summary>${esc(i.short)} <span class="u">${esc(i.unit)}</span></summary><div class="det">${det}</div></details></td>${cols.map(([c], k) => `<td class="n${k === 0 ? ' own' : ''}">${fmt(val(i.id, c), i)}</td>`).join('')}</tr>`;
  }).join('');
  const srcRows = [...used, 'gemeinden'].filter((k, j, a2) => M.sources[k] && a2.indexOf(k) === j).map((k) => { const x = M.sources[k];
    return `<tr><td>${x.url ? `<a href="${x.url}">${esc(x.name)}</a>` : esc(x.name)}</td><td>${esc(x.publisher)}</td><td>${esc(x.year)}</td><td>${esc(x.use)}</td></tr>`; }).join('');
  const today = new Date().toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' });
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kennzahlen ${esc(name)} · GAP-Insights</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Noto+Sans:ital,wght@0,400;0,500;0,600;1,400&display=swap">
<style>${css}
.kz-wrap { max-width: 980px; margin: 0 auto; padding: 28px 22px 60px; }
.kz-wrap h1 { font-family: var(--font-display, Archivo, sans-serif); font-size: 1.8rem; margin: 4px 0; }
.kz-meta { color: var(--muted, #5b6872); font-size: .9rem; }
.meth { background: var(--ground, #f4f6f8); border-radius: 12px; padding: 12px 18px; margin: 14px 0 26px; }
.meth > p { margin: 6px 0; } .meth details { border-top: 1px solid var(--line, #dbe1e5); padding: 6px 0; }
.meth summary { cursor: pointer; font-weight: 600; } .meth details > *:not(summary) { font-size: .9rem; }
.annex-tab details summary { cursor: pointer; list-style: none; } .annex-tab details summary::-webkit-details-marker { display: none; }
.annex-tab details summary::before { content: '▸'; display: inline-block; width: 13px; color: var(--faint, #8a96a0); transition: transform .15s; }
.annex-tab details[open] summary::before { transform: rotate(90deg); }
.annex-tab .det { padding: 4px 0 4px 13px; font-size: .84rem; color: var(--muted, #5b6872); max-width: 520px; } .annex-tab .det p { margin: 4px 0; }
.annex-tab td.own { font-weight: 700; }
@media print { .annex-tab details:not([open]) .det { display: none; } }
</style></head><body><div class="kz-wrap">
<span class="eyebrow">GAP-Insights · Kennzahlen · ${LEVELS[level].label}</span>
<h1>Alle Kennzahlen für ${esc(name)}</h1>
<p class="kz-meta">${esc(L.art.replace('bericht', ''))} · ${fmtInt(r.pop)} Einwohner · ${today} · <a href="https://mibolla.github.io/gap-insights/#/gemeinde/${encodeURIComponent(id)}">in der App öffnen ↗</a></p>

<h2>Daten und Methode</h2>
<div class="meth">
<p>Die Tabelle entspricht dem Anhang des ausführlichen Berichts: jede Kennzahl für ${esc(name)} und zum Vergleich ${cols.slice(1).map(([c, l]) => esc(l === 'Bezirk' ? L.midName : l === 'Kanton' ? L.refName : 'die Schweiz')).join(', ')}. Ein Klick auf eine Kennzahl zeigt Definition, Bedeutung, Jahr und Quelle.</p>
<details open><summary>Jahre und Datenstand</summary><p>Bevölkerung, Altersstruktur und Haushalte: ${M.pop_jahr || M.jahr} (Entwicklung ab ${(M.pop_jahre || M.alter_jahre)[0]}). Pflegeheime und Spitex: ${M.jahr} – die BAG-Kennzahlen ${M.pop_jahr || M.jahr} sind noch nicht veröffentlicht; Werte pro Einwohner beziehen sich auf die Bevölkerung ${M.jahr}. Bevölkerungsbewegungen: Durchschnitt ${M.periode[0]}–${M.periode[1]}. Datenstand: ${M.built}.</p></details>
<details><summary>Raumbezug</summary><p>Gemeindestand vom 1.1.${M.gde_stand || M.jahr} (${fmtInt(M.n_gde || 0)} Gemeinden); ältere Daten fusionierter Gemeinden sind zusammengezählt. Pflegeheime und Spitex-Organisationen zählen in der Gemeinde ihres Standorts – Werte pro Einwohner sind Standortwerte; ein Heim versorgt auch Nachbargemeinden. Spitex-Organisationen ohne brauchbare Adresse sind nach Bevölkerung auf die Gemeinden ihres Kantons verteilt.</p></details>
<details><summary>Rundung und kleine Zahlen</summary><p>${esc(M.report?.rounding || '')} In kleinen Gemeinden unterdrückt das BFS sehr kleine Zahlen; fehlende Werte erscheinen als «–».</p></details>
<details><summary>Begriffe</summary><dl class="defs">${(M.report?.definitions || []).map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl></details>
<details><summary>Datenquellen</summary><table class="tab src-tab"><thead><tr><th>Daten</th><th>Herausgeber</th><th>Stand</th><th>Verwendet für</th></tr></thead><tbody>${srcRows}</tbody></table></details>
<details><summary>Prognosen</summary><p>Die Tabelle enthält beobachtete Werte. Prognosen (BFS-Szenarien, regionalisiert durch die HSLU) mit ihren Annahmen stehen im Bericht und in der App unter «Ausblick».</p></details>
</div>

<h2>Kennzahlen</h2>
<table class="tab annex-tab"><thead><tr><th>Kennzahl</th>${cols.map(([, l]) => `<th class="n">${esc(l)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>
<p class="kz-meta" style="margin-top:24px">GAP-Insights · Gesundheit und Alter, Gemeinde für Gemeinde · Hochschule Luzern · Daten: BFS, BAG, swisstopo (Open Government Data).</p>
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
