// Story «Das Pflegekosten-Rennen der Kantone» (data/kosten_kt.json, GAP-Planungstool: open BAG variant, regionalised;
// 2015–2025 estimated, from 2026 projection, base case, nominal).
//   step 0  Race: CHF pro Einwohner/in 2015 → 2045, sorted bars that overtake; at 2025, 2035, 2045 the race stops and
//           every bar shows the growth of the last ten years (ghost segment + label).
//   step 1  Change of perspective: 100 people (pictograms) – their costs pile up into one sum – only the people 80+
//           light up – the sum is split among them. A ripple opens the new view: CHF pro Person ab 80 as a time series
//           (all Kantone thin, Schweiz red), drawn as a race 2015 → 2045 with stops every ten years.
//   step 2  Example: Stadt Zürich – CHF pro Einwohner/in, base case with the band low–high, drawn from left to right.
import { region, fmt, fmtInt, dataUrl, wappen } from './store.js?v=20261210023032';
import { reduced } from './map.js?v=20261210023032';
import { main } from './ui.js?v=20261210023032';

let KD = null;
const load = () => (KD = KD || fetch(dataUrl('kosten_kt.json')).then((r) => r.json()));
const NS = 'http://www.w3.org/2000/svg';
const SPEED = 2.2, STOP = 4.2, STOPS = [2025, 2035, 2045];
const GCOL = ['#f6d9bd', '#efb27c', '#e08a45', '#c2621f'];   // growth in 10 years: < 20 % · 20–40 · 40–60 · ≥ 60 %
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

  // ---------------------------------------------------------------- step 0: bar race CHF pro Einwohner/in
  const race = (my) => {
    const Y = D.years, Y0 = Y[0], Y1 = Y[Y.length - 1], ids = Object.keys(D.kt), nk = ids.length;
    const VMAX = Math.ceil(Math.max(...ids.map((k) => Math.max(...D.kt[k]))) / 100) * 100 + 60;
    const top = 56, rowH = (H - top - 34) / nk, icon = Math.min(28, rowH * 1.8), x0 = icon + 38, x1 = W - 92, sx = (v) => x0 + Math.max(0, v) / VMAX * (x1 - x0);
    const fs = Math.max(9.5, Math.min(12.5, rowH * 0.7)), yB = top + nk * rowH;
    const ticks = []; for (let t = 0; t <= VMAX; t += 200) ticks.push(t);
    ov.innerHTML = `<g class="kr-fade"><text class="hd" x="${x0}" y="16">CHF pro Einwohner/in und Jahr (Pflegekosten der Gemeinden)</text>
      <text class="yr num" x="${W - 8}" y="30" text-anchor="end"></text><text class="stop" x="${x0}" y="38"></text>
      <g class="ax">${ticks.map((t) => `<line x1="${sx(t)}" x2="${sx(t)}" y1="${top - 4}" y2="${yB}"/><text x="${sx(t)}" y="${yB + 14}" text-anchor="middle">${fmtInt(t)}</text>`).join('')}</g>
      <g class="rows">${ids.map((k, j) => `<g class="row" data-j="${j}"><title></title>
        <image href="${wappen(`KT:${k}`)}" x="4" y="${rowH * 0.06}" width="${icon}" height="${rowH * 0.88}" preserveAspectRatio="xMidYMid meet"/>
        <text class="ab" x="${icon + 8}" y="${rowH / 2}" dy=".35em" style="font-size:${fs}px">${k}</text>
        <rect class="bar" x="${x0}" y="${rowH * 0.16}" height="${rowH * 0.68}" width="0" rx="2"/><rect class="gh" y="${rowH * 0.16}" height="${rowH * 0.68}" width="0" rx="2"/>
        <text class="val" y="${rowH / 2}" dy=".35em" style="font-size:${fs}px"></text><text class="gr" y="${rowH / 2}" dy=".35em" style="font-size:${fs}px"></text></g>`).join('')}</g>
      <g class="ch"><line class="cl" y1="${top - 6}" y2="${yB + 2}"/><g class="pin"><rect y="-9" height="18" rx="9"/><text y="4" text-anchor="middle"></text></g></g></g>`;
    let rank = [];
    const rerank = (yy) => { rank = ids.map((_, j) => j).sort((a, b) => at(D.kt[ids[b]], yy) - at(D.kt[ids[a]], yy));
      rank.forEach((j, r) => { ov.querySelector(`.row[data-j="${j}"]`).style.transform = `translate(0px, ${top + r * rowH}px)`; }); };
    const draw = (yy, stopY = null) => {
      const yi = Math.floor(yy + 1e-6);
      ov.querySelector('.yr').innerHTML = `<tspan class="yr-s">${yi <= D.obs_to ? 'geschätzt ' : 'Projektion '}</tspan><tspan>${yi}</tspan>`;
      ids.forEach((k, j) => {
        const g = ov.querySelector(`.row[data-j="${j}"]`), v = at(D.kt[k], yy), x = sx(v);
        g.querySelector('.bar').setAttribute('width', Math.max(0, x - x0));
        const gh = g.querySelector('.gh'), gr = g.querySelector('.gr');
        if (stopY) { const v0 = at(D.kt[k], stopY - 10), p = (v / v0 - 1) * 100;
          gh.setAttribute('x', sx(v0)); gh.setAttribute('width', Math.max(0, x - sx(v0))); gh.style.fill = GCOL[gcls(p)]; gr.setAttribute('x', x + 54); gr.textContent = pct(p);
        } else { gh.setAttribute('width', 0); gr.textContent = ''; }
        g.classList.toggle('stopped', !!stopY);
        const vt = g.querySelector('.val'); vt.setAttribute('x', x + 5); vt.textContent = fmtInt(Math.round(v));
        g.querySelector('title').textContent = `Kanton ${name(k)}: ${chf(v)} pro Einwohner/in (${yi})`;
      });
      const cv = at(D.ch, yy), cx = sx(cv), c = ov.querySelector('.ch');
      c.querySelector('.cl').setAttribute('x1', cx); c.querySelector('.cl').setAttribute('x2', cx);
      const t = `Schweiz ${chf(cv)}`, pw = t.length * 6.2 + 16, pin = c.querySelector('.pin'), bx = Math.max(4, Math.min(W - pw - 4, cx - pw / 2));
      pin.setAttribute('transform', `translate(0 ${top - 14})`); pin.querySelector('rect').setAttribute('x', bx); pin.querySelector('rect').setAttribute('width', pw);
      pin.querySelector('text').setAttribute('x', bx + pw / 2); pin.querySelector('text').textContent = t;
      set('year', yi);
      if (stopY) {
        const pc = ids.map((k) => [k, (at(D.kt[k], stopY) / at(D.kt[k], stopY - 10) - 1) * 100]).sort((a, b) => b[1] - a[1]);
        const chp = (at(D.ch, stopY) / at(D.ch, stopY - 10) - 1) * 100;
        ov.querySelector('.stop').textContent = `Halt ${stopY - 10} → ${stopY}: Schweiz ${pct(chp)}`;
        set('beat', `<b>${stopY - 10} → ${stopY}:</b> Schweiz ${pct(chp)}. Am stärksten wachsen ${pc.slice(0, 3).map(([k, p]) => `${name(k)} (${pct(p)})`).join(', ')}; am wenigsten ${name(pc[pc.length - 1][0])} (${pct(pc[pc.length - 1][1])}).`);
      } else {
        ov.querySelector('.stop').textContent = '';
        const a = rank[0], b = rank[rank.length - 1];
        if (a != null) set('beat', `${yi}: vorne ${name(ids[a])} (${chf(at(D.kt[ids[a]], yy))}), hinten ${name(ids[b])} (${chf(at(D.kt[ids[b]], yy))}).`);
      }
    };
    let y = reduced() ? Y1 : Y0, hold = 0, stopAt = reduced() ? Y1 : null, lastRank = null, shown = null;
    rerank(y); draw(y, stopAt);
    const restart = () => { y = Y0; stopAt = null; hold = 0; shown = null; rerank(y); draw(y); };
    loop(my, (dt) => {
      if (run) {
        if (stopAt !== null) { hold += dt; if (hold > STOP + (stopAt === Y1 ? 2 : 0)) { hold = 0; if (stopAt === Y1) { y = Y0; rerank(y); } stopAt = null; shown = null; } }
        else { const nxt = STOPS.find((s) => s > y + 1e-6); y = Math.min(Y1, y + dt * SPEED); if (nxt !== undefined && y >= nxt) { y = nxt; stopAt = nxt; hold = 0; rerank(y); draw(y, nxt); } }
      }
      if (stopAt === null) { const k = Math.round(y * 20); if (k !== shown) { shown = k; const r = Math.floor(y); if (r !== lastRank) { lastRank = r; rerank(y); } draw(y); } }
    });
    return restart;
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
      [8.8, () => lines(my)]];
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
  const lines = (my) => {
    const Y = D.years, Y0 = Y[0], Y1 = Y[Y.length - 1], ids = Object.keys(D.kt80);
    const vals = ids.flatMap((k) => D.kt80[k]).concat(D.ch80); const lo = Math.floor(Math.min(...vals) * 0.9 / 1000) * 1000, hi = Math.ceil(Math.max(...vals) * 1.05 / 1000) * 1000;
    const x0 = 56, x1 = W - 120, y0 = H - 40, y1 = 54, sx = (yy) => x0 + (yy - Y0) / (Y1 - Y0) * (x1 - x0), sy = (v) => y0 - (v - lo) / (hi - lo) * (y0 - y1);
    const ticks = []; for (let t = lo; t <= hi; t += (hi - lo) > 12000 ? 4000 : 2000) ticks.push(t);
    const path = (arr, yy) => { let d = ''; for (let i = 0; i < Y.length && Y[i] <= yy; i++) d += `${i ? 'L' : 'M'}${sx(Y[i]).toFixed(1)} ${sy(arr[i]).toFixed(1)}`; const yi = Math.floor(yy); if (yy > yi && yi < Y1) d += `L${sx(yy).toFixed(1)} ${sy(at(arr, yy)).toFixed(1)}`; return d; };
    ov.innerHTML = `<g class="kr-ln"><text class="hd" x="${x0}" y="22">CHF pro Person ab 80 und Jahr – gleiches Geld, geteilt durch weniger Menschen</text>
      <text class="yr num" x="${W - 8}" y="30" text-anchor="end"></text><text class="stop" x="${x0}" y="42"></text>
      <g class="ax">${ticks.map((t) => `<line x1="${x0}" x2="${x1}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${x0 - 6}" y="${sy(t) + 4}" text-anchor="end">${fmtInt(t)}</text>`).join('')}
        ${[2015, 2025, 2035, 2045].map((t) => `<text x="${sx(t)}" y="${y0 + 16}" text-anchor="middle">${t}</text>`).join('')}<line class="v25" x1="${sx(2025)}" x2="${sx(2025)}" y1="${y1}" y2="${y0}"/></g>
      <g class="kl">${ids.map((k) => `<path class="kt" data-k="${k}"><title>Kanton ${name(k)}</title></path>`).join('')}</g>
      <path class="chl"/><circle class="chd" r="5"/><g class="lab"></g></g><circle class="ripple2" cx="${W * 0.78}" cy="${H * 0.42}" r="${Math.hypot(W, H)}"/>`;
    requestAnimationFrame(() => ov.querySelector('.ripple2')?.classList.add('go'));
    const chl = ov.querySelector('.chl'), chd = ov.querySelector('.chd'), lab = ov.querySelector('.lab');
    let y = Y0, hold = 0, stopAt = null;
    const draw = (yy, stopY) => {
      ids.forEach((k) => ov.querySelector(`.kt[data-k="${k}"]`).setAttribute('d', path(D.kt80[k], yy)));
      chl.setAttribute('d', path(D.ch80, yy)); chd.setAttribute('cx', sx(yy)); chd.setAttribute('cy', sy(at(D.ch80, yy)));
      const yi = Math.floor(yy + 1e-6);
      ov.querySelector('.yr').innerHTML = `<tspan class="yr-s">${yi <= D.obs_to ? 'geschätzt ' : 'Projektion '}</tspan><tspan>${yi}</tspan>`;
      set('year2', yi);
      if (stopY) {
        const c0 = at(D.ch80, stopY - 10), c1 = at(D.ch80, stopY), e0 = at(D.ch, stopY - 10), e1 = at(D.ch, stopY);
        ov.querySelector('.stop').textContent = `Halt ${stopY - 10} → ${stopY}: Schweiz ${pct((c1 / c0 - 1) * 100)} pro Person ab 80 – aber ${pct((e1 / e0 - 1) * 100)} pro Einwohner/in`;
        lab.innerHTML = `<text class="chv" x="${sx(stopY) + 8}" y="${sy(c1) - 8}">${chf(c1)}</text>`;
        const pc = ids.map((k) => [k, (at(D.kt80[k], stopY) / at(D.kt80[k], stopY - 10) - 1) * 100]).sort((a, b) => b[1] - a[1]);
        set('beat2', `<b>${stopY - 10} → ${stopY}:</b> pro Person ab 80 ${pct((c1 / c0 - 1) * 100)}, pro Einwohner/in ${pct((e1 / e0 - 1) * 100)} (Schweiz). Die Kosten wachsen vor allem, weil es mehr Menschen ab 80 gibt. Am stärksten: ${name(pc[0][0])} (${pct(pc[0][1])}).`);
      } else { ov.querySelector('.stop').textContent = ''; lab.innerHTML = ''; }
    };
    draw(y);
    loop(my, (dt) => {
      if (run) {
        if (stopAt !== null) { hold += dt; if (hold > STOP + (stopAt === Y1 ? 2.5 : 0)) { hold = 0; if (stopAt === Y1) y = Y0; stopAt = null; } }
        else { const nxt = STOPS.find((s) => s > y + 1e-6); y = Math.min(Y1, y + dt * SPEED); if (nxt !== undefined && y >= nxt) { y = nxt; stopAt = nxt; hold = 0; draw(y, nxt); return; } }
      }
      if (stopAt === null) draw(y);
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
        ${[2025, 2030, 2035, 2040, 2045].filter((t) => t <= Y1).map((t) => `<text x="${sx(t)}" y="${y0 + 16}" text-anchor="middle">${t}</text>`).join('')}</g>
      <g clip-path="url(#krClip)"><path class="band" d="${band}"/><path class="chx" d="${ln(chv)}"/><path class="bas" d="${ln(B.basis)}"/></g>
      <g class="ends"><text class="e hi" x="${sx(Y1) + 8}" y="${sy(e(B.hoch)) + 4}">hoch ${fmtInt(Math.round(e(B.hoch)))}</text>
        <text class="e bs" x="${sx(Y1) + 8}" y="${sy(e(B.basis)) + 4}">Basis ${fmtInt(Math.round(e(B.basis)))}</text>
        <text class="e lo" x="${sx(Y1) + 8}" y="${sy(e(B.tief)) + 4}">tief ${fmtInt(Math.round(e(B.tief)))}</text>
        <text class="e ch" x="${sx(Y1) + 8}" y="${sy(e(chv)) + 4}">Schweiz ${fmtInt(Math.round(e(chv)))}</text></g></g>`;
    set('ex', chf(B.basis[Y.indexOf(2035)] ?? e(B.basis)));
    set('exbeat', `pro Einwohner/in 2035 im Basisfall (heute ${chf(B.basis[0])}); Spanne ${Y1}: ${chf(e(B.tief))} bis ${chf(e(B.hoch))}.`);
    const rv = ov.querySelector('.rv'), ends = ov.querySelector('.ends'); let t = 0;
    loop(my, (dt) => { t += dt; const f = Math.min(1, t / 3.2); rv.setAttribute('width', Math.max(0, (x1 - x0 + 4) * f)); ends.style.opacity = f >= 1 ? 1 : 0; if (f >= 1 && t > 9) t = 0; });
  };

  // ---------------------------------------------------------------- control
  let restartRace = null;
  const go = async (st) => {
    const my = ++gen; D = D || await load(); if (!live(my)) return;
    size(); ov.innerHTML = '';
    if (st === 1) perspective(my); else if (st === 2) example(my); else restartRace = race(my);
  };
  (async () => { D = await load(); if (!alive()) return; go(opts.initStep ? opts.initStep() || 0 : 0); })();
  const watch = () => { if (!alive()) { gen++; ov.remove(); box.classList.remove('kr-mode'); box.style.height = ''; return; } requestAnimationFrame(watch); };
  requestAnimationFrame(watch);
  if (opts.ctl) opts.ctl.go = (st) => go(st || 0);
  setTimeout(() => {
    const b = q('play'), rs = q('restart');
    if (b) { b.textContent = run ? 'Pause' : 'Abspielen'; b.onclick = () => { run = !run; b.textContent = run ? 'Pause' : 'Abspielen'; }; }
    if (rs) rs.onclick = () => { run = true; if (b) b.textContent = 'Pause'; if (restartRace && gen) go(0); };
  }, 0);
  const sw = GCOL.map((c, i) => `<span class="kr-sw" style="background:${c}"></span>${['unter 20 %', '20–40 %', '40–60 %', 'ab 60 %'][i]}`).join(' ');
  return `<div class="legend kr-leg"><span>Halt alle 10 Jahre – Zunahme in 10 Jahren:</span> ${sw} <span class="kr-ch"><i></i> Schweiz</span></div>`;
}
