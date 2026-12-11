// Story «Das Pflegekosten-Rennen der Kantone» (data/kosten_kt.json, GAP-Planungstool: open BAG variant, regionalised;
// 2015–2025 estimated, from 2026 projection, base case, nominal).
//   step 0  Race: CHF pro Einwohner/in 2015 → 2045, sorted bars that overtake; at 2025, 2035, 2045 the race stops and
//           every bar shows the growth of the last ten years (ghost segment + label).
//   step 1  Change of perspective: 100 people (pictograms) – their costs pile up into one sum – only the people 80+
//           light up – the sum is split among them. A ripple opens the new view: CHF pro Person ab 80 as a time series
//           (all Kantone thin, Schweiz red), drawn as a race 2015 → 2045 with stops every ten years.
//   step 2  Example: Stadt Zürich – CHF pro Einwohner/in, base case with the band low–high, drawn from left to right.
import { region, fmt, fmtInt, dataUrl, wappen } from './store.js?v=20261211215914';
import { reduced } from './map.js?v=20261211215914';
import { main } from './ui.js?v=20261211215914';

let KD = null;
const load = () => (KD = KD || fetch(dataUrl('kosten_kt.json')).then((r) => r.json()));
const NS = 'http://www.w3.org/2000/svg';
const FLY = 1.7;                                          // flight of the 2015 circles into the line chart (s)
const STOP_L = 2.2;                                        // pause of the CHF-per-80+ line race at 2025 and 2035 (s)
const SPEED = 3.2, STOP = 2.5, STOPS = [2025, 2035, 2045];
const GCOL = ['#FBEDE0', '#F6C9A0', '#EE9A55', '#D9620F'];   // growth in 10 years: < 20 % · 20–40 · 40–60 · ≥ 60 % (as in the GAP-Planungstool)
const gcls = (p) => (p < 20 ? 0 : p < 40 ? 1 : p < 60 ? 2 : 3);
const chf = (v) => `CHF ${fmtInt(Math.round(v))}`;
const pct = (p) => `${p >= 0 ? '+' : '−'}${fmt(Math.abs(p), { dec: 0 })} %`;
const PERSON = 'M0-9a3.2 3.2 0 1 1 0 .01M-4.2-4.2h8.4a2 2 0 0 1 2 2v7h-2.6v8.2h-2.2v-7h-.8v7h-2.2v-8.2h-2.6v-7a2 2 0 0 1 2-2z';

export const kostenExtra = `<div class="al-big"><b class="num" data-kr="year">2015</b><span data-kr="beat"></span></div>
  <div class="kr-ctrl"><button class="btn small" type="button" data-kr="play">Pause</button><button class="btn small ghost" type="button" data-kr="restart">Von vorn</button></div>`;

export function kostenSteps() {
  return [
    { title: 'Perspektivwechsel: pro Person ab 80', text: 'Gleich viel Geld, andere Rechnung: Wir nehmen 100 Einwohnerinnen und Einwohner, legen ihre Pflegekosten zusammen – und teilen die Summe nur durch die Menschen ab 80. Dann läuft das Rennen weiter, jetzt in CHF pro Person ab 80: Die Kurven steigen viel weniger, denn der Anstieg kommt vor allem daher, dass es mehr Menschen ab 80 gibt.',
      extra: '<div class="al-big"><b class="num" data-kr="year2"></b><span data-kr="beat2"></span></div>' },
    { title: 'Ein Beispiel: die Stadt Zürich', text: 'Die Linie ist der Basisfall, das Band die Spanne der Szenarien: tief (BFS tief, verkürzte Pflegedauer, Heimentlastung, 1 % Kostenwachstum) bis hoch (Wohnkalkulator Sz1, verlängerte Pflegedauer, 2 % Kostenwachstum). Die rote Linie ist die Schweiz. Je weiter in der Zukunft, desto breiter das Band – die Richtung ist aber klar: nach oben.',
      extra: '<div class="al-big"><b class="num" data-kr="ex"></b><span data-kr="exbeat"></span></div>' },
    { title: 'Die ganze Rechnung: wer bezahlt die Pflege?', text: 'Die Kosten der öffentlichen Hand sind nur eine Seite der Münze. Weniger Kosten für die Gemeinde heisst nicht, dass das System günstiger ist. Am Beispiel der Stadt Zürich: Auf die Restfinanzierung von Kanton und Gemeinden (Heime und Spitex; im Kanton Zürich tragen sie die Gemeinden) stapeln sich die Beiträge der Bewohnerinnen und Bewohner – für die Pflege und für Pension und Betreuung im Heim –, der Krankenversicherer und übrige Beiträge.',
      extra: '<div class="al-big"><b class="num" data-kr="vt"></b><span data-kr="vbeat"></span></div>' },
    { title: 'Die ganze Rechnung im Kantonsvergleich', text: 'Jetzt für alle Kantone, pro Person ab 80: Wie gross ist die ganze Rechnung, und wer bezahlt welchen Teil? Die Kantone unterscheiden sich weniger im Total als in der Aufteilung – wo die öffentliche Hand wenig zahlt, zahlen Bewohnende oder Krankenversicherer mehr. Klicken Sie auf einen Zahler, um danach zu sortieren, und wählen Sie das Jahr: 2015 und 2025 geschätzt, 2035 und 2045 Projektion (Basisfall).',
      extra: '<div class="al-big"><b class="num" data-kr="kt"></b><span data-kr="ktbeat"></span></div>' },
  ];
}

export function kostenChapter(map, setTip, alive, opts = {}) {
  const q = (k) => (opts.scope || main()).querySelector(`[data-kr="${k}"]`);
  const set = (k, v) => { const e = q(k); if (e) e.innerHTML = v; };
  const box = map.container;
  const ov = document.createElementNS(NS, 'svg'); ov.setAttribute('class', 'kr-race'); ov.setAttribute('role', 'img');
  ov.setAttribute('aria-label', 'Pflegekosten der Gemeinden pro Kopf nach Kanton, 2015 bis 2045');
  box.appendChild(ov); box.classList.add('kr-mode');
  if (setTip) setTip(() => '');
  let gen = 0, run = !reduced(), D = null, W = 0, H = 0;
  const live = (my) => my === gen && alive();
  const size = () => { const rowMin = box.clientWidth < 560 ? 13 : 15; box.style.height = `${Math.max(box.clientHeight, 56 + 26 * rowMin + 34)}px`;
    W = box.clientWidth; H = box.clientHeight; ov.setAttribute('viewBox', `0 0 ${W} ${H}`); };
  const loop = (my, fn) => { let last = performance.now(); const t = (now) => { if (!live(my)) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; if (fn(dt) !== false) requestAnimationFrame(t); }; requestAnimationFrame(t); };
  const name = (k) => region(`KT:${k}`)?.n || k;
  const at = (arr, yy) => { const Y0 = D.years[0], n = arr.length; const k = Math.min(n - 2, Math.max(0, Math.floor(yy - Y0))), f = Math.max(0, Math.min(1, yy - Y0 - k)); return arr[k] + (arr[k + 1] - arr[k]) * f; };

  // ---------------------------------------------------------------- step 0: bubble race CHF pro Einwohner/in (style of the GAP-Planungstool slide)
  // Schweiz pinned on top, Kantone sorted by the current value. A line runs from 2015 to the current value (runner dot);
  // at 2015 and every ten years a circle is set: rim = year, fill and area = growth in the last ten years; «+xx %» during the pause.
  const race = (my, final = false) => {
    const Y = D.years, Y0 = Y[0], Y1 = Y[Y.length - 1], ids = Object.keys(D.kt), rows_ = ['CH', ...ids], nr = rows_.length;
    const ser = (k) => (k === 'CH' ? D.ch : D.kt[k]);
    const all = rows_.flatMap((k) => ser(k));
    const lo = Math.floor(Math.min(...all) * 0.92 / 100) * 100, hi = Math.ceil(Math.max(...all) * 1.04 / 100) * 100;
    const top = 70, rowH = (H - top - 36) / (nr + 0.6), icon = Math.min(24, rowH * 1.4), x0 = icon + 44, x1 = W - 70;
    const sx = (v) => x0 + (v - lo) / (hi - lo) * (x1 - x0);
    const rY = (r) => top + (r === 0 ? 0 : (r + 0.6)) * rowH;                       // gap below the Schweiz row
    const rmax = Math.min(rowH * 0.62, 15), rad = (p) => (p == null ? 3.2 : Math.max(3.6, Math.min(rmax, rmax * Math.sqrt(Math.max(p, 1) / 70))));
    const fs = Math.max(9.5, Math.min(12.5, rowH * 0.62)), yB = rY(nr - 1) + rowH;
    const ticks = []; for (let t = lo; t <= hi; t += (hi - lo) > 800 ? 200 : 100) ticks.push(t);
    ov.innerHTML = `<g class="kr-bub"><text class="hd" x="${x0}" y="16">CHF pro Einwohner/in und Jahr (Pflegekosten der Gemeinden)</text>
      <text class="yr num" x="${W - 8}" y="30" text-anchor="end"></text><text class="stop" x="${x0}" y="36"></text>
      <g class="ax">${ticks.map((t) => `<line x1="${sx(t)}" x2="${sx(t)}" y1="${top - 6}" y2="${yB}"/><text x="${sx(t)}" y="${yB + 14}" text-anchor="middle">${fmtInt(t)}</text>`).join('')}</g>
      <g class="ylab"></g>
      <g class="rows">${rows_.map((k, j) => `<g class="row${k === 'CH' ? ' chrow' : ''}" data-j="${j}"><title></title>
        <image href="${wappen(k === 'CH' ? 'CH' : `KT:${k}`)}" x="4" y="${rowH * 0.08}" width="${icon}" height="${rowH * 0.84}" preserveAspectRatio="xMidYMid meet"/>
        <text class="ab" x="${icon + 8}" y="${rowH / 2}" dy=".35em" style="font-size:${fs}px">${k}</text>
        <line class="trk" y1="${rowH / 2}" y2="${rowH / 2}"/><g class="cs"></g><circle class="run" cy="${rowH / 2}" r="3"/>
        <text class="gr" y="${rowH / 2}" dy=".35em" style="font-size:${fs}px"></text></g>`).join('')}</g></g>`;
    const G = rows_.map((_, j) => ov.querySelector(`.row[data-j="${j}"]`));
    const rerank = (yy) => { const ord = ids.map((_, i) => i + 1).sort((a, b) => at(ser(rows_[b]), yy) - at(ser(rows_[a]), yy));
      G[0].style.transform = `translate(0px, ${rY(0)}px)`; ord.forEach((j, r) => { G[j].style.transform = `translate(0px, ${rY(r + 1)}px)`; }); };
    const setCircle = (yr) => {                                       // circles of year yr in every row, label of the year above Schweiz
      rows_.forEach((k, j) => {
        const v = at(ser(k), yr), p = yr > Y0 ? (v / at(ser(k), yr - 10) - 1) * 100 : null;
        const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', sx(v)); c.setAttribute('cy', rowH / 2); c.setAttribute('r', rad(p));
        c.setAttribute('class', `bc y${yr}`); if (p != null) c.style.fill = GCOL[gcls(p)];
        G[j].querySelector('.cs').appendChild(c);
        const gr = G[j].querySelector('.gr');
        if (p != null) { gr.setAttribute('x', sx(v) + rad(p) + 5); gr.textContent = pct(p); }
      });
      const t = document.createElementNS(NS, 'text'); t.setAttribute('class', `yl y${yr}`); t.setAttribute('x', sx(at(D.ch, yr))); t.setAttribute('y', top - 10);
      t.setAttribute('text-anchor', 'middle'); t.textContent = `${yr}${yr <= D.obs_to ? '*' : ''}`; ov.querySelector('.ylab').appendChild(t);
    };
    const draw = (yy) => {
      const yi = Math.floor(yy + 1e-6);
      ov.querySelector('.yr').innerHTML = `<tspan class="yr-s">${yi <= D.obs_to ? 'geschätzt ' : 'Projektion '}</tspan><tspan>${yi}</tspan>`;
      rows_.forEach((k, j) => {
        const v = at(ser(k), yy), g = G[j], a = sx(at(ser(k), Y0));
        const l = g.querySelector('.trk'); l.setAttribute('x1', Math.min(a, sx(v))); l.setAttribute('x2', Math.max(a, sx(v)));
        g.querySelector('.run').setAttribute('cx', sx(v));
        g.querySelector('title').textContent = `${k === 'CH' ? 'Schweiz' : `Kanton ${name(k)}`}: ${chf(v)} pro Einwohner/in (${yi})`;
      });
      set('year', yi);
    };
    const pauseText = (st) => {
      const pc = ids.map((k) => [k, (at(D.kt[k], st) / at(D.kt[k], st - 10) - 1) * 100]).sort((a, b) => b[1] - a[1]);
      const chp = (at(D.ch, st) / at(D.ch, st - 10) - 1) * 100;
      ov.querySelector('.stop').textContent = `Halt ${st - 10} → ${st}: Schweiz ${pct(chp)}`;
      set('beat', `<b>${st - 10} → ${st}:</b> Schweiz ${pct(chp)}. Am stärksten wachsen ${pc.slice(0, 3).map(([k, p]) => `${name(k)} (${pct(p)})`).join(', ')}; am wenigsten ${name(pc[pc.length - 1][0])} (${pct(pc[pc.length - 1][1])}).`);
      ov.querySelector('.kr-bub').classList.add('paused');
    };
    const unpause = () => { ov.querySelector('.stop').textContent = ''; ov.querySelector('.kr-bub').classList.remove('paused');
      const a = ids.map((k) => [k, at(D.kt[k], y)]).sort((p, q2) => q2[1] - p[1]); set('beat', `${Math.floor(y)}: vorne ${name(a[0][0])} (${chf(a[0][1])}), hinten ${name(a[a.length - 1][0])} (${chf(a[a.length - 1][1])}).`); };
    let y = Y0, hold = 0, stopAt = null, lastRank = null, shown = null;
    const reset = () => { y = Y0; stopAt = null; hold = 0; shown = null; G.forEach((g) => { g.querySelector('.cs').innerHTML = ''; g.querySelector('.gr').textContent = ''; });
      ov.querySelector('.ylab').innerHTML = ''; rerank(y); draw(y); setCircle(Y0); unpause(); };
    reset();
    if (final) { STOPS.forEach((st) => { y = st; setCircle(st); }); rerank(Y1); draw(Y1); ov.querySelector('.kr-bub').classList.add('final'); return reset; }
    if (reduced()) { STOPS.forEach((st) => { y = st; setCircle(st); }); rerank(Y1); draw(Y1); pauseText(Y1); return reset; }
    loop(my, (dt) => {
      if (run) {
        if (stopAt !== null) { if (stopAt === Y1) return false; hold += dt; if (hold > STOP) { hold = 0; stopAt = null; shown = null; unpause(); } }
        else { const nxt = STOPS.find((st) => st > y + 1e-6); y = Math.min(Y1, y + dt * SPEED); if (nxt !== undefined && y >= nxt) { y = nxt; stopAt = nxt; hold = 0; rerank(y); draw(y); setCircle(nxt); pauseText(nxt); return; } }
      }
      if (stopAt === null) { const k = Math.round(y * 20); if (k !== shown) { shown = k; const r = Math.floor(y * 2); if (r !== lastRank) { lastRank = r; rerank(y); unpause(); } draw(y); } }
    });
    return reset;
  };

  // ---------------------------------------------------------------- step 1: 100 people → sum → split among 80+ → line race CHF pro Person ab 80
  const perspective = (my) => {
    const yb = 2025, i25 = D.years.indexOf(yb), pe = D.ch[i25], n80 = Math.max(1, Math.round(D.a80_ch)), sum = pe * 100, p80 = sum / n80;
    const cols = 10, cw = Math.min(46, (W * 0.56) / cols, (H - 110) / (cols * 1.28)), gx = 26, gy = 70, pile = [W * 0.8, H * 0.45];
    const old = new Set(Array.from({ length: n80 }, (_, i) => 99 - i * 7));   // spread the 80+ through the grid
    ov.innerHTML = `<g class="kr-pp">
      <text class="hd" x="${gx}" y="22">Perspektivwechsel ${yb}: gleiches Geld, andere Rechnung</text>
      <text class="cap" x="${gx}" y="46"></text>
      <g class="ppl">${Array.from({ length: 100 }, (_, i) => `<g class="pp${old.has(i) ? ' o80' : ''}" style="--d:${(i % cols + Math.floor(i / cols)) * 0.025}s" transform="translate(${gx + cw / 2 + (i % cols) * cw} ${gy + 14 + Math.floor(i / cols) * cw * 1.28}) scale(${cw / 28})"><path d="${PERSON}"/></g>`).join('')}</g>
      <g class="coins"></g><g class="lab80"></g>
      <g class="pile" transform="translate(${pile[0]} ${pile[1]})"><circle class="glow" r="10"/><text class="sum num" y="6" text-anchor="middle"></text><text class="sub" y="28" text-anchor="middle"></text></g>
      <circle class="ripple" cx="${pile[0]}" cy="${pile[1]}" r="${Math.hypot(W, H)}"/></g>`;
    const cap = ov.querySelector('.cap'), coins = ov.querySelector('.coins'), sumT = ov.querySelector('.sum'), subT = ov.querySelector('.sub'), glow = ov.querySelector('.glow');
    const pos = (i) => [gx + cw / 2 + (i % cols) * cw, gy + 14 + Math.floor(i / cols) * cw * 1.28];
    const coin = (from, to, delay, cls = '') => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', 4.2); c.setAttribute('class', `coin ${cls}`);
      c.style.setProperty('--fx', `${from[0]}px`); c.style.setProperty('--fy', `${from[1]}px`); c.style.setProperty('--tx', `${to[0]}px`); c.style.setProperty('--ty', `${to[1]}px`);
      c.style.animationDelay = `${delay}s`; coins.appendChild(c); };
    const ph = [[0, () => { cap.textContent = `100 Einwohnerinnen und Einwohner – jede Person steht für ${chf(pe)} Pflegekosten der Gemeinde`; ov.querySelector('.kr-pp').classList.add('in'); }],
      [1.6, () => { cap.textContent = 'Die Kosten aller 100 Personen fliessen zusammen …'; for (let i = 0; i < 100; i++) coin(pos(i), pile, (i % 25) * 0.035 + Math.floor(i / 25) * 0.12); }],
      [3.6, () => { cap.textContent = `… davon sind nur ${n80} Personen 80 Jahre oder älter (${fmt(D.a80_ch, { dec: 1 })} % der Bevölkerung)`; ov.querySelector('.kr-pp').classList.add('sel'); coins.innerHTML = ''; }],
      [5.4, () => { cap.textContent = `Die Summe geteilt durch ${n80}: ${chf(sum)} ÷ ${n80} = ${chf(p80)} pro Person ab 80`;
        [...old].forEach((i, k) => { for (let c = 0; c < 8; c++) coin(pile, pos(i), k * 0.1 + c * 0.05, 'out'); }); ov.querySelector('.kr-pp').classList.add('split');
        setTimeout(() => { if (!live(my)) return; const g = ov.querySelector('.lab80'); if (g) g.innerHTML = [...old].map((i) => { const [x, y] = pos(i); return `<g class="l80" transform="translate(${x} ${y - cw * 0.55})"><rect x="-30" y="-11" width="60" height="18" rx="9"/><text y="3" text-anchor="middle">${fmtInt(Math.round(p80))}</text></g>`; }).join(''); }, 1400); }],
      [7.6, () => { ov.querySelector('.ripple').classList.add('go'); ov.querySelector('.kr-pp').classList.add('away'); }],
      [8.7, () => { race(my, true); ov.querySelector('.kr-bub').classList.add('bub-in'); cap2('Zurück zum Rennen: die Kreise 2015 bis 2045 in CHF pro Einwohner/in'); }],
      [10.4, () => { ov.querySelector('.kr-bub').classList.add('only15'); cap2('Ausgangspunkt 2015: jeder Kanton startet neu – jetzt in CHF pro Person ab 80'); }],
      [11.6, () => { const from = capture(); lines(my, from); }]];
    const cap2 = (t) => { const b = ov.querySelector('.kr-bub .stop'); if (b) b.textContent = t; };
    // positions of the 2015 circles and the coats of arms in the finished bubble image (same SVG coordinates as the line chart)
    const capture = () => {
      const out = {};
      ov.querySelectorAll('.kr-bub .row').forEach((g) => {
        const k = g.querySelector('.ab')?.textContent; const m = /translate\(0px, ([\d.\-]+)px\)/.exec(g.style.transform || ''); const ty = m ? +m[1] : 0;
        const c = g.querySelector('.bc.y2015'), im = g.querySelector('image');
        if (!k || !c) return;
        out[k] = { cx: +c.getAttribute('cx'), cy: ty + +c.getAttribute('cy'), r: +c.getAttribute('r'), ix: +im.getAttribute('x'), iy: ty + +im.getAttribute('y'),
          iw: +im.getAttribute('width'), ih: +im.getAttribute('height'), v0: at(k === 'CH' ? D.ch : D.kt[k], D.years[0]) };
      });
      return out;
    };
    let t = 0, k = 0, acc = 0;
    loop(my, (dt) => {
      t += run ? dt : 0;
      while (k < ph.length && t >= ph[k][0]) { ph[k][1](); k++; }
      if (t > 1.7 && t < 3.6) { acc = Math.min(sum, acc + dt * sum / 1.6); sumT.textContent = chf(acc); subT.textContent = '100 Personen'; glow.setAttribute('r', 10 + 26 * acc / sum); }
      if (t >= 5.4 && t < 7.6) { const f = Math.min(1, (t - 5.4) / 1.6); sumT.textContent = `${chf(sum)} ÷ ${n80}`; subT.textContent = `= ${chf(sum / (1 + (n80 - 1) * f))} pro Person`; }
      return k < ph.length;
    });
  };

  // line race: CHF pro Person ab 80, all Kantone, Schweiz red, stops every ten years
  const lines = (my, from = null) => {
    const Y = D.years, Y0 = Y[0], Y1 = Y[Y.length - 1], ids = Object.keys(D.kt80);
    const vals = ids.flatMap((k) => D.kt80[k]).concat(D.ch80); const lo = Math.floor(Math.min(...vals) * 0.9 / 1000) * 1000, hi = Math.ceil(Math.max(...vals) * 1.05 / 1000) * 1000;
    const x0 = 56, x1 = W - 150, y0 = H - 40, y1 = 54, sx = (yy) => x0 + (yy - Y0) / (Y1 - Y0) * (x1 - x0), sy = (v) => y0 - (v - lo) / (hi - lo) * (y0 - y1);
    const WS = Math.max(11, Math.min(18, (y0 - y1) / 30)), GAP = WS + 1.5, HK = [...ids, 'CH'];
    const ticks = []; for (let t = lo; t <= hi; t += (hi - lo) > 12000 ? 4000 : 2000) ticks.push(t);
    const path = (arr, yy) => { let d = ''; for (let i = 0; i < Y.length && Y[i] <= yy; i++) d += `${i ? 'L' : 'M'}${sx(Y[i]).toFixed(1)} ${sy(arr[i]).toFixed(1)}`; const yi = Math.floor(yy); if (yy > yi && yi < Y1) d += `L${sx(yy).toFixed(1)} ${sy(at(arr, yy)).toFixed(1)}`; return d; };
    ov.innerHTML = `<g class="kr-ln"><text class="hd" x="${x0}" y="22">CHF pro Person ab 80 und Jahr – gleiches Geld, geteilt durch weniger Menschen</text>
      <text class="yr num" x="${W - 8}" y="30" text-anchor="end"></text><text class="stop" x="${x0}" y="42"></text>
      <g class="ax">${ticks.map((t) => `<line x1="${x0}" x2="${x1}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${x0 - 6}" y="${sy(t) + 4}" text-anchor="end">${fmtInt(t)}</text>`).join('')}
        ${[2015, 2025, 2035, 2045].map((t) => `<text x="${sx(t)}" y="${y0 + 16}" text-anchor="middle">${t}</text>`).join('')}<line class="v25" x1="${sx(2025)}" x2="${sx(2025)}" y1="${y1}" y2="${y0}"/></g>
      <g class="kl">${ids.map((k) => `<path class="kt" data-k="${k}"><title>Kanton ${name(k)}</title></path>`).join('')}</g>
      <path class="chl"/><circle class="chd" r="5"/>
      <g class="heads">${HK.map((k) => `<g class="hd${k === 'CH' ? ' chh' : ''}" data-k="${k}"><line class="ld"/><circle r="2.4"/><image href="${wappen(k === 'CH' ? 'CH' : `KT:${k}`)}" width="${WS}" height="${WS}" preserveAspectRatio="xMidYMid meet"><title>${k === 'CH' ? 'Schweiz' : `Kanton ${name(k)}`}</title></image><text class="v num" y="${WS * 0.72}"></text></g>`).join('')}</g>
      <g class="lab"></g></g>${from ? '<g class="fly"></g>' : `<circle class="ripple2" cx="${W * 0.78}" cy="${H * 0.42}" r="${Math.hypot(W, H)}"/>`}`;
    if (!from) requestAnimationFrame(() => ov.querySelector('.ripple2')?.classList.add('go'));
    const chl = ov.querySelector('.chl'), chd = ov.querySelector('.chd'), lab = ov.querySelector('.lab');
    let y = Y0, hold = 0, stopAt = null;
    const HD = Object.fromEntries(HK.map((k) => [k, ov.querySelector(`.hd[data-k="${k}"]`)]));
    const val = (k, yy) => at(k === 'CH' ? D.ch80 : D.kt80[k], yy);
    const spread = (vals) => {                                   // Wappen next to the line ends, kept GAP apart
      const ks = [...HK].sort((a, b) => vals[b] - vals[a]), pos = ks.map((k) => sy(vals[k]) - WS / 2);
      for (let it = 0; it < 60; it++) for (let i = 1; i < pos.length; i++) if (pos[i] - pos[i - 1] < GAP) { const d = (GAP - (pos[i] - pos[i - 1])) / 2; pos[i - 1] -= d; pos[i] += d; }
      return Object.fromEntries(ks.map((k, i) => [k, pos[i]]));
    };
    const heads = (yy) => {
      const x = sx(yy), v = Object.fromEntries(HK.map((k) => [k, val(k, yy)])), py = spread(v), wx = x + 14;
      HK.forEach((k) => { const g = HD[k], c = g.querySelector('circle'), im = g.querySelector('image'), ld = g.querySelector('.ld'), tx = g.querySelector('.v');
        const pyv = sy(v[k]); c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', pyv.toFixed(1));
        im.setAttribute('x', wx.toFixed(1)); im.setAttribute('y', py[k].toFixed(1));
        ld.setAttribute('x1', x.toFixed(1)); ld.setAttribute('y1', pyv.toFixed(1)); ld.setAttribute('x2', wx.toFixed(1)); ld.setAttribute('y2', (py[k] + WS / 2).toFixed(1));
        tx.setAttribute('x', (wx + WS + 3).toFixed(1)); tx.setAttribute('y', (py[k] + WS * 0.75).toFixed(1)); tx.textContent = `${k} ${fmtInt(Math.round(v[k]))}`; });
    };
    const draw = (yy, stopY) => {
      ids.forEach((k) => ov.querySelector(`.kt[data-k="${k}"]`).setAttribute('d', path(D.kt80[k], yy)));
      heads(yy);
      chl.setAttribute('d', path(D.ch80, yy)); chd.setAttribute('cx', sx(yy)); chd.setAttribute('cy', sy(at(D.ch80, yy)));
      const yi = Math.floor(yy + 1e-6);
      ov.querySelector('.yr').innerHTML = `<tspan class="yr-s">${yi <= D.obs_to ? 'geschätzt ' : 'Projektion '}</tspan><tspan>${yi}</tspan>`;
      set('year2', yi);
      if (stopY) {
        const c0 = at(D.ch80, stopY - 10), c1 = at(D.ch80, stopY), e0 = at(D.ch, stopY - 10), e1 = at(D.ch, stopY);
        ov.querySelector('.stop').textContent = `Halt ${stopY - 10} → ${stopY}: Schweiz ${pct((c1 / c0 - 1) * 100)} pro Person ab 80 – aber ${pct((e1 / e0 - 1) * 100)} pro Einwohner/in`;
        const pc = ids.map((k) => [k, (at(D.kt80[k], stopY) / at(D.kt80[k], stopY - 10) - 1) * 100]).sort((a, b) => b[1] - a[1]);
        set('beat2', `<b>${stopY - 10} → ${stopY}:</b> pro Person ab 80 ${pct((c1 / c0 - 1) * 100)}, pro Einwohner/in ${pct((e1 / e0 - 1) * 100)} (Schweiz). Die Kosten wachsen vor allem, weil es mehr Menschen ab 80 gibt. Am stärksten: ${name(pc[0][0])} (${pct(pc[0][1])}).`);
      } else { ov.querySelector('.stop').textContent = ''; lab.innerHTML = ''; }
    };
    draw(y);
    const startRace = () => loop(my, (dt) => {
      if (run) {
        if (stopAt !== null) { if (stopAt === Y1) return false; hold += dt; if (hold > STOP_L) { hold = 0; stopAt = null; } }
        else { const nxt = STOPS.find((s) => s > y + 1e-6); y = Math.min(Y1, y + dt * SPEED); if (nxt !== undefined && y >= nxt) { y = nxt; stopAt = nxt; hold = 0; draw(y, nxt); return; } }
      }
      if (stopAt === null) draw(y);
    });
    if (!from) { startRace(); return; }
    // intro: the 2015 circles and coats of arms of the bubble image fly to the 2015 start of the lines; the value turns
    // from CHF pro Einwohner/in into CHF pro Person ab 80; axes and lines fade in, then the race starts
    const root = ov.querySelector('.kr-ln'); root.classList.add('intro');
    const fly = ov.querySelector('.fly'), x = sx(Y0), v80 = Object.fromEntries(HK.map((k) => [k, val(k, Y0)])), py = spread(v80), wx = x + 14;
    const F = HK.filter((k) => from[k]).map((k) => {
      const f = from[k], g = document.createElementNS(NS, 'g'); g.setAttribute('class', `fl${k === 'CH' ? ' chh' : ''}`);
      g.innerHTML = `<circle/><image href="${wappen(k === 'CH' ? 'CH' : `KT:${k}`)}" preserveAspectRatio="xMidYMid meet"/><text class="num"></text>`; fly.appendChild(g);
      return { k, g, f, to: { cx: x, cy: sy(v80[k]), r: 2.4, ix: wx, iy: py[k], iw: WS, ih: WS }, v1: v80[k] };
    });
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), L2 = (a, b, t) => a + (b - a) * t;
    let t = 0;
    loop(my, (dt) => {
      t += dt; const e = ease(Math.min(1, t / FLY));
      F.forEach(({ k, g, f, to, v1 }, i) => {
        const d = Math.max(0, Math.min(1, (t - i * 0.018) / FLY)), q2 = ease(d);
        const c = g.querySelector('circle'), im = g.querySelector('image'), tx = g.querySelector('text');
        c.setAttribute('cx', L2(f.cx, to.cx, q2)); c.setAttribute('cy', L2(f.cy, to.cy, q2)); c.setAttribute('r', L2(f.r, to.r, q2));
        im.setAttribute('x', L2(f.ix, to.ix, q2)); im.setAttribute('y', L2(f.iy, to.iy, q2)); im.setAttribute('width', L2(f.iw, to.iw, q2)); im.setAttribute('height', L2(f.ih, to.ih, q2));
        tx.setAttribute('x', L2(f.ix, to.ix, q2) + L2(f.iw, to.iw, q2) + 3); tx.setAttribute('y', L2(f.iy, to.iy, q2) + L2(f.ih, to.ih, q2) * 0.75);
        tx.textContent = `${k} ${fmtInt(Math.round(L2(f.v0, v1, q2)))}`;
      });
      root.style.setProperty('--intro', e.toFixed(3));
      if (t >= FLY + F.length * 0.018 + 0.2) { fly.remove(); root.classList.remove('intro'); root.style.removeProperty('--intro'); startRace(); return false; }
    });
  };

  // ---------------------------------------------------------------- step 2: example Stadt Zürich, base case and band low–high
  const example = (my) => {
    const B = D.beispiel; if (!B) { ov.innerHTML = ''; return; }
    const Y = B.years, Y0 = Y[0], Y1 = Y[Y.length - 1], chv = Y.map((yy) => at(D.ch, yy));
    const hi = Math.ceil(Math.max(...B.hoch) * 1.08 / 200) * 200, lo = 0;
    const x0 = 64, x1 = W - 150, y0 = H - 46, y1 = 60, sx = (yy) => x0 + (yy - Y0) / (Y1 - Y0) * (x1 - x0), sy = (v) => y0 - (v - lo) / (hi - lo) * (y0 - y1);
    const ln = (arr) => arr.map((v, i) => `${i ? 'L' : 'M'}${sx(Y[i]).toFixed(1)} ${sy(v).toFixed(1)}`).join('');
    const band = `${ln(B.hoch)}L${[...Y].reverse().map((yy, i) => `${sx(yy).toFixed(1)} ${sy(B.tief[Y.length - 1 - i]).toFixed(1)}`).join('L')}Z`;
    const ticks = []; for (let t = 0; t <= hi; t += 400) ticks.push(t);
    const e = (arr) => arr[arr.length - 1];
    ov.innerHTML = `<defs><clipPath id="krClip"><rect class="rv" x="${x0}" y="0" width="0" height="${H}"/></clipPath></defs>
      <g class="kr-ex"><image href="${wappen('GDE:261')}" x="${x0}" y="12" width="26" height="30"/><text class="hd big" x="${x0 + 34}" y="32">${B.name}: CHF pro Einwohner/in ${Y0}–${Y1}</text>
      <g class="ax">${ticks.map((t) => `<line x1="${x0}" x2="${x1}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${x0 - 6}" y="${sy(t) + 4}" text-anchor="end">${fmtInt(t)}</text>`).join('')}
        ${[2015, 2020, 2025, 2030, 2035, 2040, 2045].filter((t) => t >= Y0 && t <= Y1).map((t) => `<text x="${sx(t)}" y="${y0 + 16}" text-anchor="middle">${t}</text>`).join('')}<rect class="est" x="${sx(Y0)}" y="${y1}" width="${sx(B.obs_to || 2025) - sx(Y0)}" height="${y0 - y1}"/><line class="v25" x1="${sx(B.obs_to || 2025)}" x2="${sx(B.obs_to || 2025)}" y1="${y1}" y2="${y0}"/><text class="note" x="${sx(B.obs_to || 2025) - 6}" y="${y1 + 12}" text-anchor="end">geschätzt</text><text class="note" x="${sx(B.obs_to || 2025) + 6}" y="${y1 + 12}">Projektion</text></g>
      <g clip-path="url(#krClip)"><path class="band" d="${band}"/><path class="chx" d="${ln(chv)}"/><path class="bas" d="${ln(B.basis)}"/></g>
      <g class="ends"><text class="e hi" x="${sx(Y1) + 8}" y="${sy(e(B.hoch)) + 4}">hoch ${fmtInt(Math.round(e(B.hoch)))}</text>
        <text class="e bs" x="${sx(Y1) + 8}" y="${sy(e(B.basis)) + 4}">Basis ${fmtInt(Math.round(e(B.basis)))}</text>
        <text class="e lo" x="${sx(Y1) + 8}" y="${sy(e(B.tief)) + 4}">tief ${fmtInt(Math.round(e(B.tief)))}</text>
        <text class="e ch" x="${sx(Y1) + 8}" y="${sy(e(chv)) + 4}">Schweiz ${fmtInt(Math.round(e(chv)))}</text></g></g>`;
    set('ex', chf(B.basis[Y.indexOf(2035)] ?? e(B.basis)));
    set('exbeat', `pro Einwohner/in 2035 im Basisfall (2015 geschätzt ${chf(B.basis[0])}, 2025 ${chf(B.basis[Y.indexOf(2025)])}); Spanne ${Y1}: ${chf(e(B.tief))} bis ${chf(e(B.hoch))}.`);
    const rv = ov.querySelector('.rv'), ends = ov.querySelector('.ends'); let t = 0;
    loop(my, (dt) => { t += dt; const f = Math.min(1, t / 3.2); rv.setAttribute('width', Math.max(0, (x1 - x0 + 4) * f)); ends.style.opacity = f >= 1 ? 1 : 0; if (f >= 1 && t > 9) t = 0; });
  };


  // ---------------------------------------------------------------- step 3: the whole bill – Stadt Zürich, costs of the system by payer (stacked areas)
  const VL = [['gemeinde', 'Kanton + Gemeinden', '#1b67b2'], ['pat_pflege', 'Bewohnende: Pflege', '#f2b705'],
    ['pat_pension', 'Bewohnende: Pension, Betreuung', '#f7dc8c'], ['kv', 'Krankenversicherer', '#2a9d8f'], ['uebrige', 'Übrige', '#9aa7b0']];
  const full = (my, still = false) => {
    const V = D.voll; if (!V) { ov.innerHTML = ''; return; }
    const Y = V.years, Y0 = Y[0], Y1 = Y[Y.length - 1], n = Y.length, P = V.parts;
    const tot = Y.map((_, i) => VL.reduce((a, [k]) => a + P[k][i], 0)), hi = Math.ceil(Math.max(...tot) * 1.08 / 200) * 200;
    const x0 = 66, x1 = W - 220, y0 = H - 46, y1 = 60, sx = (yy) => x0 + (yy - Y0) / (Y1 - Y0) * (x1 - x0), sy = (v) => y0 - v / hi * (y0 - y1);
    const ticks = []; for (let t = 0; t <= hi; t += hi > 1600 ? 400 : 200) ticks.push(t);
    ov.innerHTML = `<defs><clipPath id="krVClip"><rect class="rv" x="${x0 - 2}" y="0" width="0" height="${H}"/></clipPath></defs>
      <g class="kr-voll"><image href="${wappen(`GDE:${V.gdenr}`)}" x="${x0}" y="12" width="26" height="30"/>
      <text class="hd big" x="${x0 + 34}" y="32">${V.name}: Pflegekosten des ganzen Systems nach Zahler, ${Y0}–${Y1} (Mio. CHF)</text>
      <g class="ax">${ticks.map((t) => `<line x1="${x0}" x2="${x1}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${x0 - 6}" y="${sy(t) + 4}" text-anchor="end">${fmtInt(t)}</text>`).join('')}
        ${[2015, 2025, 2035, 2045].map((t) => `<text x="${sx(t)}" y="${y0 + 16}" text-anchor="middle">${t}</text>`).join('')}
        <rect class="est" x="${sx(Y0)}" y="${y1}" width="${sx(V.obs_to) - sx(Y0)}" height="${y0 - y1}"/><line class="v25" x1="${sx(V.obs_to)}" x2="${sx(V.obs_to)}" y1="${y1}" y2="${y0}"/><text class="note" x="${sx(V.obs_to) - 6}" y="${y1 + 12}" text-anchor="end">geschätzt</text><text class="note" x="${sx(V.obs_to) + 6}" y="${y1 + 12}">Projektion</text></g>
      <g clip-path="url(#krVClip)">${VL.map(([k], j) => `<path class="ar" data-j="${j}"/>`).join('')}<path class="gl"/></g>
      <g class="ends">${VL.map(([k, lab, col], j) => `<g class="en" data-j="${j}"><rect width="10" height="10" rx="2" fill="${col}"/><text x="14" y="9"></text></g>`).join('')}
        <text class="tt" x="${sx(Y1) + 10}"></text></g></g>`;
    const AR = [...ov.querySelectorAll('.kr-voll .ar')], EN = [...ov.querySelectorAll('.kr-voll .en')];
    AR.forEach((a, j) => a.setAttribute('fill', VL[j][2]));
    const draw = (f) => {                                        // f[j] = growth 0..1 of layer j
      let base = Array(n).fill(0);
      AR.forEach((a, j) => {
        const top = base.map((b, i) => b + P[VL[j][0]][i] * f[j]);
        a.setAttribute('d', `M${Y.map((yy, i) => `${sx(yy).toFixed(1)} ${sy(top[i]).toFixed(1)}`).join('L')}L${[...Y].reverse().map((yy, i) => `${sx(yy).toFixed(1)} ${sy(base[n - 1 - i]).toFixed(1)}`).join('L')}Z`);
        a.style.opacity = f[j] > 0 ? 1 : 0;
        base = top;
      });
      ov.querySelector('.kr-voll .gl').setAttribute('d', `M${Y.map((yy, i) => `${sx(yy).toFixed(1)} ${sy(P.gemeinde[i]).toFixed(1)}`).join('L')}`);
      let cum = 0; const last = n - 1, tl = VL.reduce((a2, [k], j) => a2 + P[k][last] * f[j], 0);
      const pos = VL.map(([k], j) => { const mid = sy(cum + P[k][last] * f[j] / 2); cum += P[k][last] * f[j]; return mid; });
      for (let i = 1; i < pos.length; i++) if (pos[i - 1] - pos[i] < 15) pos[i] = pos[i - 1] - 15;           // keep labels apart (upwards)
      EN.forEach((g, j) => { g.style.opacity = f[j] >= 1 ? 1 : 0; g.setAttribute('transform', `translate(${sx(Y1) + 10} ${pos[j] - 5})`);
        g.querySelector('text').textContent = `${VL[j][1]} ${fmt(P[VL[j][0]][last], { dec: 0 })} (${fmt(P[VL[j][0]][last] / tot[last] * 100, { dec: 0 })} %)`; });
      const tt = ov.querySelector('.kr-voll .tt'); tt.setAttribute('y', Math.min(sy(tl), pos[pos.length - 1] - 5) - 12); tt.textContent = f[f.length - 1] >= 1 ? `Total ${fmtInt(Math.round(tot[last]))} Mio.` : '';
    };
    const i25 = Y.indexOf(2025), g25 = P.gemeinde[i25];
    set('vt', `${fmt(g25 / tot[i25] * 100, { dec: 0 })} %`);
    set('vbeat', `der Pflegekosten der Stadt Zürich trägt die öffentliche Hand (2025: CHF ${fmtInt(Math.round(g25))} von ${fmtInt(Math.round(tot[i25]))} Mio.). Den grössten Teil zahlen die Bewohnerinnen und Bewohner – vor allem Pension und Betreuung im Heim –, danach die Krankenversicherer. ${Y1}: Total CHF ${fmt(tot[n - 1] / 1000, { dec: 1 })} Mrd.`);
    const rv = ov.querySelector('.rv'); let t = 0;
    if (still) { rv.setAttribute('width', x1 - x0 + 6); draw(VL.map(() => 1)); const i = Y.indexOf(2025); let c = 0;
      return VL.map(([k]) => { const a = sy(c), b = sy(c + P[k][i]); c += P[k][i]; return { x: sx(2025) - 7, y: b, w: 14, h: a - b }; }); }
    const f = VL.map(() => 0); f[0] = 1; draw(f);
    loop(my, (dt) => {
      t += run ? dt : 0;
      rv.setAttribute('width', Math.max(0, Math.min(1, t / 2.2) * (x1 - x0 + 6)));
      for (let j = 1; j < VL.length; j++) { const s0 = 2.6 + (j - 1) * 1.3; f[j] = Math.max(0, Math.min(1, (t - s0) / 1.0)); f[j] = f[j] < 0.5 ? 2 * f[j] * f[j] : 1 - Math.pow(-2 * f[j] + 2, 2) / 2; }
      draw(f);
      return t < 2.6 + VL.length * 1.3 + 0.5;
    });
  };

  // ---------------------------------------------------------------- step 4: the whole bill for every Kanton, CHF pro Person ab 80, by payer
  const cantons = (my) => {
    const K = D.voll_kt, V = D.voll; if (!K || !V) { ov.innerHTML = ''; return; }
    // transition: the finished Zürich chart, its 2025 slice lights up and flies into the first bar (Stadt Zürich, pro Person ab 80)
    const from = full(my, true);
    ov.querySelector('.kr-voll').classList.add('dimout');
    const zcY = (y) => { const i = V.years.indexOf(+y); return i < 0 ? null : Object.fromEntries(VL.map(([k]) => [k, V.parts[k][i] * 1e6 / V.bev80[i]])); }, zc = zcY(2025);
    const YRS = ['2015', '2025', '2035', '2045'];
    let yr = '2025', sortBy = 'total';
    const ids = Object.keys(K), rowsK = ['CH', 'ZHS', ...ids];
    const val = (k, y = yr) => (k === 'CH' ? D.voll_ch[y] : k === 'ZHS' ? zcY(y) : K[k][y]);
    const sum = (o) => (o ? VL.reduce((a, [k]) => a + o[k], 0) : 0);
    const mx = Math.max(...rowsK.flatMap((k) => YRS.map((y) => sum(val(k, y))))) * 1.02;
    // HTML toolbar: line 1 payers (click = sort), line 2 year switch
    box.querySelector('.kr-kvbar')?.remove();
    const bar = document.createElement('div'); bar.className = 'kr-kvbar'; bar.style.left = '92px'; bar.style.right = '12px';
    bar.innerHTML = `<div class="kv-leg" role="group" aria-label="Sortieren nach Zahler">${VL.map(([k, lab, col]) => `<button type="button" class="lg" data-k="${k}"><i style="background:${col}"></i>${lab}</button>`).join('')}<button type="button" class="lg" data-k="total">Total</button></div>
      <div class="kv-yr"><span>Jahr</span><div class="seg" role="radiogroup" aria-label="Jahr">${YRS.map((y) => `<button type="button" class="yb" role="radio" data-y="${y}">${y}${y <= '2025' ? '<small>geschätzt</small>' : '<small>Projektion</small>'}</button>`).join('')}</div>
      <span class="hint">Klick auf einen Zahler sortiert danach</span></div>`;
    box.appendChild(bar);
    const barH = bar.offsetHeight || 60;                       // the payers may wrap onto two lines: rows start below the bar
    const top = 34 + barH + 16, nr = rowsK.length, rowH = (H - top - 40) / (nr + 1.2), x0 = 92, x1 = W - 70, sx = (v) => x0 + v / mx * (x1 - x0);
    const rY = (r) => top + (r < 2 ? r : r + 1) * rowH + (r >= 2 ? 0.2 * rowH : 0);
    const ticks = []; for (let t = 0; t <= mx; t += 10000) ticks.push(t);
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'kr-kv'); ov.appendChild(g);
    g.innerHTML = `<text class="hd big" x="${x0}" y="24">Pflegekosten des ganzen Systems pro Person ab 80, nach Zahler (CHF, <tspan class="yrt">${yr}</tspan>)</text>
      <g class="ax">${ticks.map((t) => `<line x1="${sx(t)}" x2="${sx(t)}" y1="${top - 4}" y2="${rY(nr - 1) + rowH}"/><text x="${sx(t)}" y="${rY(nr - 1) + rowH + 13}" text-anchor="middle">${fmtInt(t)}</text>`).join('')}</g>
      <g class="rows">${rowsK.map((k) => `<g class="row${k === 'CH' ? ' chrow' : ''}${k === 'ZHS' ? ' zrow' : ''}" data-k="${k}"><title></title>
        ${k === 'ZHS' ? `<image href="${wappen('GDE:261')}" x="4" y="${rowH * 0.1}" width="${rowH * 0.8}" height="${rowH * 0.8}"/>` : `<image href="${wappen(k === 'CH' ? 'CH' : `KT:${k}`)}" x="4" y="${rowH * 0.1}" width="${rowH * 0.8}" height="${rowH * 0.8}"/>`}
        <text class="ab" x="${rowH + 8}" y="${rowH / 2}" dy=".35em">${k === 'ZHS' ? 'Stadt ZH' : k}</text>
        ${VL.map(([kk, , col]) => `<rect class="sg" data-p="${kk}" y="${rowH * 0.14}" height="${rowH * 0.72}" fill="${col}" width="0" x="${x0}"/>`).join('')}
        <text class="tv num" y="${rowH / 2}" dy=".35em"></text></g>`).join('')}</g>
      <g class="fly">${from.map((r, j) => `<rect fill="${VL[j][2]}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>`).join('')}</g>`;
    const R = Object.fromEntries(rowsK.map((k) => [k, g.querySelector(`.row[data-k="${k}"]`)]));
    const order = () => { const ks = ids.slice().sort((a, b) => (sortBy === 'total' ? sum(val(b)) - sum(val(a)) : val(b)[sortBy] - val(a)[sortBy]));
      R.CH.style.transform = `translate(0px, ${rY(0)}px)`; R.ZHS.style.transform = `translate(0px, ${rY(1)}px)`;
      ks.forEach((k, i) => { R[k].style.transform = `translate(0px, ${rY(i + 2)}px)`; }); return ks; };
    const draw = (grow) => {                                     // grow[k] 0..1 per row
      rowsK.forEach((k) => {
        const o = val(k), e = R[k]; let c = 0;
        e.style.opacity = o ? 1 : 0.25;
        e.querySelectorAll('.sg').forEach((r) => { const v = o ? o[r.dataset.p] * (grow[k] ?? 1) : 0; r.setAttribute('x', sx(c)); r.setAttribute('width', Math.max(0, sx(c + v) - sx(c))); c += v; });
        const tv = e.querySelector('.tv'); tv.setAttribute('x', sx(c) + 5); tv.textContent = o && (grow[k] ?? 1) >= 1 ? fmtInt(Math.round(sum(o))) : '';
        e.querySelector('title').textContent = o ? `${k === 'CH' ? 'Schweiz' : k === 'ZHS' ? 'Stadt Zürich' : `Kanton ${name(k)}`} ${yr}: ${VL.map(([kk, lab]) => `${lab} ${chf(o[kk])}`).join(' · ')} · Total ${chf(sum(o))}` : '';
      });
      g.querySelector('.yrt').textContent = yr;
      bar.querySelectorAll('.yb').forEach((e) => { e.classList.toggle('on', e.dataset.y === yr); e.setAttribute('aria-checked', e.dataset.y === yr); });
      bar.querySelectorAll('.lg').forEach((e) => e.classList.toggle('on', e.dataset.k === sortBy));
    };
    const story = () => {
      const ks = ids, tot = ks.map((k) => [k, sum(val(k))]).sort((a, b) => b[1] - a[1]);
      const sp = (p) => { const v = ks.map((k) => [k, val(k)[p]]).sort((a, b) => b[1] - a[1]); return [v[0], v[v.length - 1], v[0][1] / v[v.length - 1][1]]; };
      const [gh, gl, gf] = sp('gemeinde'), [ph, pl, pf] = sp('pat_pension'), [kh, kl, kf] = sp('kv');
      const ch = val('CH');
      set('kt', chf(sum(ch)));
      set('ktbeat', `pro Person ab 80 kostet die Pflege ${yr} in der Schweiz insgesamt; davon trägt die öffentliche Hand ${fmt(ch.gemeinde / sum(ch) * 100, { dec: 0 })} %. Das Total reicht von ${name(tot[tot.length - 1][0])} (${chf(tot[tot.length - 1][1])}) bis ${name(tot[0][0])} (${chf(tot[0][1])}, Faktor ${fmt(tot[0][1] / tot[tot.length - 1][1], { dec: 1 })}). Stärker streuen die Teile: Kanton + Gemeinden ${chf(gl[1])} (${gl[0]}) bis ${chf(gh[1])} (${gh[0]}, Faktor ${fmt(gf, { dec: 1 })}), Pension und Betreuung Faktor ${fmt(pf, { dec: 1 })} (${pl[0]}–${ph[0]}), Krankenversicherer Faktor ${fmt(kf, { dec: 1 })} (${kl[0]}–${kh[0]}).`);
    };
    order(); const grow = Object.fromEntries(rowsK.map((k) => [k, 0])); draw(grow); story();
    const wire = () => {
      bar.querySelectorAll('.lg').forEach((e) => { e.onclick = () => { sortBy = e.dataset.k; order(); draw({}); }; });
      bar.querySelectorAll('.yb').forEach((e) => { e.onclick = () => { yr = e.dataset.y; order(); draw({}); story(); }; });
    };
    // animation: 0–1.0 s dim Zürich chart · 1.0–2.4 s 2025 slice flies to the «Stadt ZH» row · then the Kantone grow row by row
    const fl = [...g.querySelectorAll('.fly rect')], zr = R.ZHS, zy = rY(1);
    const to = (() => { let c = 0; return VL.map(([k]) => { const r = { x: sx(c), y: zy + rowH * 0.14, w: sx(c + zc[k]) - sx(c), h: rowH * 0.72 }; c += zc[k]; return r; }); })();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), L = (a, b, t) => a + (b - a) * t;
    g.classList.add('intro');
    if (reduced()) { bar.classList.add('in'); ov.querySelector('.kr-voll')?.remove(); g.querySelector('.fly').remove(); g.classList.remove('intro'); draw({}); wire(); return; }
    const ks = order(); let t = 0;
    loop(my, (dt) => {
      t += run ? dt : 0;
      const e = ease(Math.max(0, Math.min(1, (t - 1.0) / 1.4)));
      fl.forEach((r, j) => { r.setAttribute('x', L(from[j].x, to[j].x, e)); r.setAttribute('y', L(from[j].y, to[j].y, e)); r.setAttribute('width', L(from[j].w, to[j].w, e)); r.setAttribute('height', L(from[j].h, to[j].h, e)); });
      if (t > 1.0) ov.querySelector('.kr-voll')?.classList.add('gone');
      if (t > 1.6) { g.classList.remove('intro'); bar.classList.add('in'); }
      if (t > 2.4) { g.querySelector('.fly')?.remove(); grow.ZHS = 1; }
      const t2 = t - 2.5;
      grow.CH = Math.max(0, Math.min(1, t2 / 0.6));
      ks.forEach((k, i) => { grow[k] = ease(Math.max(0, Math.min(1, (t2 - 0.4 - i * 0.07) / 0.6))); });
      draw(grow);
      if (t2 > 0.4 + ks.length * 0.07 + 0.7) { ov.querySelector('.kr-voll')?.remove(); draw({}); wire(); return false; }
    });
  };

  // ---------------------------------------------------------------- control
  let restartRace = null, cur = 0;
  const go = async (st) => {
    cur = st || 0; const my = ++gen; D = D || await load(); if (!live(my)) return;
    size(); ov.innerHTML = ''; box.querySelector('.kr-kvbar')?.remove();
    const leg = document.querySelector('.kr-leg'); if (leg) leg.hidden = (st || 0) !== 0;   // the bubble legend belongs to the race only
    if (st === 1) perspective(my); else if (st === 2) example(my); else if (st === 3) full(my); else if (st === 4) cantons(my); else restartRace = race(my);
  };
  (async () => { D = await load(); if (!alive()) return; go(opts.initStep ? opts.initStep() || 0 : 0); })();
  const watch = () => { if (!alive()) { gen++; ov.remove(); box.querySelector('.kr-kvbar')?.remove(); box.classList.remove('kr-mode'); box.style.height = ''; return; } requestAnimationFrame(watch); };
  requestAnimationFrame(watch);
  if (opts.ctl) opts.ctl.go = (st) => go(st || 0);
  setTimeout(() => {
    const b = q('play'), rs = q('restart');
    if (b) { b.textContent = run ? 'Pause' : 'Abspielen'; b.onclick = () => { run = !run; b.textContent = run ? 'Pause' : 'Abspielen'; }; }
    if (rs) rs.onclick = () => { run = true; if (b) b.textContent = 'Pause'; go(cur); };
  }, 0);
  const sw = GCOL.map((c, i) => `<span class="kr-sw" style="background:${c}"></span>${['unter +20 %', '+20 bis +40 %', '+40 bis +60 %', 'über +60 %'][i]}`).join(' ');
  const rim = [2015, 2025, 2035, 2045].map((yr) => `<span class="kr-rim y${yr}"></span>${yr}${yr <= 2025 ? '*' : ''}`).join(' ');
  return `<div class="legend kr-leg"><span><b>Rand = Jahr:</b></span> ${rim}<span><b>Füllung und Fläche = Zunahme in 10 Jahren:</b></span> ${sw}<span class="small muted">* geschätzt, danach Projektion (Basisfall)</span></div>`;
}
