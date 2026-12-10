// Story «Feuerwerk der Regionen»: a scatter of two indicators, built like a firework.
// The Schweiz rises as a rocket and lands at its position; it bursts and the 26 Kantone fly out to theirs, then every
// Kanton bursts into its Bezirke, and every Bezirk into its Gemeinden – each level more dispersed than the one before.
// Flying Wappen leave a glowing trail and a faint deposit on the chart. Three steps, three diagrams.
import { S, region, val, fmt, fmtInt, wappen } from './store.js?v=20261210101326';
import { reduced } from './map.js?v=20261210101326';
import { main } from './ui.js?v=20261210101326';

export const FW_DIAG = [
  { x: 'a80', y: 'g80', title: 'Wo die Hochbetagten leben – und wo sie mehr werden', xlim: [0, 14], ylim: [-50, 250] },
  { x: 'a80', y: 'aph_ir80', title: 'Mehr Hochbetagte, mehr Heim?', xlim: [0, 14], ylim: [0, 600] },
  { x: 'spx_kl65', y: 'aph_ir80', title: 'Heim oder Spitex?', ylim: [0, 600] },
];
const meta = (id) => S.meta.indicators.find((i) => i.id === id);
const fv = (id, ind) => { const v = val(ind, id); return v == null || !Number.isFinite(v) ? null : v; };
const fmtV = (v, ind) => `${fmt(v, ind)}${meta(ind).unit === '%' ? ' %' : ''}`;
const nm = (id) => region(id)?.n || id;

/** extreme Gemeinden (population ≥ minPop) for the text examples */
function extreme(ind, minPop, hi = true) {
  let best = null;
  for (const r of S.regions) {
    if (r.e !== 'GDE' || (r.pop || 0) < minPop) continue;
    const v = fv(r.id, ind); if (v == null) continue;
    if (!best || (hi ? v > best[1] : v < best[1])) best = [r.id, v];
  }
  return best;
}

export function fwIntro() {
  const [hi, vh] = extreme('a80', 2000, true), [lo, vl] = extreme('a80', 2000, false), ch = fv('CH', 'a80');
  return { big: `${fmt(vh, 'a80')} %`, hi, lo,
    text: `der Menschen in ${nm(hi)} (${region(hi).kt}) sind 80 Jahre oder älter – in ${nm(lo)} (${region(lo).kt}) nur ${fmt(vl, 'a80')} %, in der Schweiz ${fmt(ch, 'a80')} %. Hinter jedem Durchschnitt steckt eine Vielfalt. Das Feuerwerk zeigt sie Ebene für Ebene: Die Schweiz steigt auf und landet an ihrem Platz im Diagramm, zerplatzt in die 26 Kantone, diese in ihre Bezirke und die Bezirke in ihre Gemeinden. Je tiefer die Ebene, desto weiter streuen die Werte. Hier: Anteil der Menschen ab 80 (waagrecht) und ihre Zunahme seit 2012 (senkrecht).` };
}

export function fwSteps() {
  const [h2, v2] = extreme('aph_ir80', 3000, true), [l2, w2] = extreme('aph_ir80', 3000, false);
  const [h3, v3] = extreme('spx_kl65', 3000, true);
  return [
    { title: FW_DIAG[1].title, text: `Jetzt waagrecht der Anteil 80+ und senkrecht die Heimbewohnenden am Wohnort pro 1000 Menschen ab 80. Leben mehr Hochbetagte in einer Region, heisst das nicht, dass mehr von ihnen im Heim sind: ${nm(h2)} kommt auf ${fmt(v2, 'aph_ir80')} Heimbewohnende pro 1000 Menschen ab 80, ${nm(l2)} auf ${fmt(w2, 'aph_ir80')}. Die Kantone liegen nah beieinander – die Gemeinden nicht.`,
      extra: '<div class="fw-ctrl"><button class="btn small" type="button" data-fw="play">Pause</button><button class="btn small ghost" type="button" data-fw="restart">Nochmals zünden</button></div>' },
    { title: FW_DIAG[2].title, text: `Heim (senkrecht) gegen Spitex (waagrecht, Klientinnen und Klienten pro 1000 Menschen ab 65). Kantone mit viel Spitex haben oft weniger Heimbewohnende – die Westschweiz liegt unten rechts, die Zentral- und Ostschweiz oben links. Die Spitex-Leistungen sind auf die Gemeinden ihres Bezirks verteilt; deshalb streuen die Gemeinden waagrecht weniger als senkrecht. Am meisten Spitex: ${nm(h3)} mit ${fmt(v3, 'spx_kl65')} pro 1000.`,
      extra: '<div class="fw-ctrl"><button class="btn small" type="button" data-fw="play">Pause</button><button class="btn small ghost" type="button" data-fw="restart">Nochmals zünden</button></div>' },
  ];
}
export const fwExtra = '<div class="fw-ctrl"><button class="btn small" type="button" data-fw="play">Pause</button><button class="btn small ghost" type="button" data-fw="restart">Nochmals zünden</button></div>';

// ---------------------------------------------------------------------------------------------------------------- engine
const KTS = ['ZH', 'BE', 'LU', 'UR', 'SZ', 'OW', 'NW', 'GL', 'ZG', 'FR', 'SO', 'BS', 'BL', 'SH', 'AR', 'AI', 'SG', 'GR', 'AG', 'TG', 'TI', 'VD', 'VS', 'NE', 'GE', 'JU'];
const ktCol = (kt, a = 1, l = 52) => { const i = KTS.indexOf(kt); const h = (i * 137.508 + 200) % 360; return `hsla(${h.toFixed(0)},72%,${l}%,${a})`; };
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeBack = (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
let GEO = null;                                         // Path2D of the Swiss map (data/geo.json: 1000 px wide box)
const geo = () => { if (GEO || !S.geo) return GEO; const G = S.geo, P = (d) => new Path2D(d), M = (o) => Object.fromEntries(Object.entries(o).map(([k, d]) => [k, P(d)]));
  GEO = { w: G.w, h: G.h, ch: P(G.ch), kt: M(G.kt), bez: M(G.bez), gde: M(G.gde), c: G.c }; return GEO; };
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function fwChapter(map, setTip, alive, opts = {}) {
  const q = (k) => [...(opts.scope || main()).querySelectorAll(`[data-fw="${k}"]`)];
  const box = map.container;
  box.classList.add('fw-mode');
  if (setTip) setTip(() => '');
  const cv = document.createElement('canvas'); cv.className = 'fw-cv'; cv.setAttribute('role', 'img');
  const tip = document.createElement('div'); tip.className = 'fw-tip'; tip.hidden = true;
  box.append(cv, tip);
  const ctx = cv.getContext('2d');
  const dep = document.createElement('canvas'), dctx = dep.getContext('2d');     // permanent deposit of the trails
  const bg = document.createElement('canvas'), bctx = bg.getContext('2d');       // axes
  let W = 0, H = 0, DPR = 1, gen = 0, run = !reduced(), cur = 0;
  const css = (v, d) => getComputedStyle(box).getPropertyValue(v).trim() || d;
  const live = (my) => my === gen && alive();
  const imgs = new Map();
  const img = (id) => { const u = wappen(id); if (!u) return null; if (!imgs.has(u)) { const im = new Image(); im.decoding = 'async'; im.src = u; imgs.set(u, im); } return imgs.get(u); };

  const size = () => {
    box.style.height = `${Math.max(box.clientHeight, 560)}px`;
    W = box.clientWidth; H = box.clientHeight; DPR = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [cv, dep, bg]) { c.width = W * DPR; c.height = H * DPR; }
    cv.style.width = `${W}px`; cv.style.height = `${H}px`;
    for (const c of [ctx, dctx, bctx]) c.setTransform(DPR, 0, 0, DPR, 0, 0);
  };

  // ---------------------------------------------------------------- one firework for diagram d
  const play = (my, d) => {
    const D = FW_DIAG[d], mx = meta(D.x), my_ = meta(D.y);
    cv.setAttribute('aria-label', `${D.title}: ${mx.short} gegen ${my_.short}, Schweiz, Kantone, Bezirke und Gemeinden`);
    const pts = (e) => S.regions.filter((r) => r.e === e && fv(r.id, D.x) != null && fv(r.id, D.y) != null);
    const GD = pts('GDE'), BZ = pts('BEZ'), KT = pts('KT');
    const qtl = (a, p) => { const s = a.slice().sort((u, v) => u - v); return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]; };
    const ext = (ind) => { const a = GD.map((r) => fv(r.id, ind)); const lo = Math.min(qtl(a, 0.01), ...KT.map((r) => fv(r.id, ind))), hi = Math.max(qtl(a, 0.99), ...KT.map((r) => fv(r.id, ind))); const p = (hi - lo) * 0.06; return [lo - p, hi + p]; };
    const [x0v, x1v] = D.xlim || ext(D.x), [y0v, y1v] = D.ylim || ext(D.y);   // fixed limits where set (values beyond sit on the edge)
    const L = 62, R = W - 22, T = 58, B = H - 52;
    const px = (v) => L + Math.max(0, Math.min(1, (v - x0v) / (x1v - x0v))) * (R - L);
    const py = (v) => B - Math.max(0, Math.min(1, (v - y0v) / (y1v - y0v))) * (B - T);
    const ink = css('--ink', '#17232c'), faint = css('--faint', '#7b8892'), line = css('--line', '#e3e8ee');

    // axes
    bctx.clearRect(0, 0, W, H); dctx.clearRect(0, 0, W, H);
    const nice = (lo, hi, n) => { const r = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(r))), m = r / p; const st = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; const out = []; for (let t = Math.ceil(lo / st) * st; t <= hi + 1e-9; t += st) out.push(+t.toFixed(6)); out.dec = st < 1 ? 1 : 0; return out; };
    const tl = (v, d) => fmt(v, { dec: d });
    bctx.font = '10px system-ui, sans-serif'; bctx.fillStyle = faint; bctx.strokeStyle = line; bctx.lineWidth = 1;
    const TX = nice(x0v, x1v, 7), TY = nice(y0v, y1v, 6);
    for (const t of TX) { bctx.beginPath(); bctx.moveTo(px(t), T); bctx.lineTo(px(t), B); bctx.stroke(); bctx.textAlign = 'center'; bctx.fillText(tl(t, TX.dec), px(t), B + 14); }
    for (const t of TY) { bctx.beginPath(); bctx.moveTo(L, py(t)); bctx.lineTo(R, py(t)); bctx.stroke(); bctx.textAlign = 'right'; bctx.fillText(tl(t, TY.dec), L - 6, py(t) + 3); }
    bctx.fillStyle = ink; bctx.font = '600 11.5px system-ui, sans-serif'; bctx.textAlign = 'right';
    bctx.fillText(`${mx.short}${mx.unit === '%' ? ' (%)' : ` (${mx.unit})`}, ${mx.jahr} →`, R, B + 32);
    bctx.textAlign = 'left'; bctx.fillText(`↑ ${my_.short}${my_.unit === '%' ? ' (%)' : ` (${my_.unit})`}, ${my_.jahr}`, L - 40, T - 10);
    bctx.font = '700 15px system-ui, sans-serif'; bctx.fillText(D.title, L - 40, 22); const titleW = bctx.measureText(D.title).width;

    // nodes
    const N = []; const byId = new Map();
    const node = (r, lvl, parent) => { const n = { id: r.id, r, lvl, parent, tx: px(fv(r.id, D.x)), ty: py(fv(r.id, D.y)), x: 0, y: 0, st: 'wait', trail: [], kids: [],
      col: r.e === 'CH' ? '#d62828' : ktCol(r.kt), im: lvl < 3 ? img(r.id) : null }; N.push(n); byId.set(r.id, n); if (parent) parent.kids.push(n); return n; };
    const ch = node(region('CH'), 0, null);
    KT.forEach((r) => node(r, 1, ch));
    BZ.forEach((r) => { const p = byId.get(`KT:${r.kt}`); if (p) node(r, 2, p); });
    GD.forEach((r) => { const p = byId.get(r.bez) || byId.get(`KT:${r.kt}`); if (p) node(r, 3, p); });
    // sizes follow the population (power law, clamped): Wappen width in px (Schweiz, Kantone, Bezirke), dot radius for Gemeinden
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    N.forEach((n) => { const p = n.r.pop || 1;
      n.sz = [40, clamp(1.25 * Math.pow(p, 0.23), 14, 34), clamp(0.9 * Math.pow(p, 0.25), 8, 22), clamp(0.11 * Math.pow(p, 0.35), 1.3, 9)][n.lvl]; });
    const GDS = N.filter((n) => n.lvl === 3).sort((a, b) => b.sz - a.sz);      // big Gemeinden first, small ones stay visible on top
    let tDone = 1e9;
    // ---- silhouette of the Schweiz (top right): borders draw on, Kantone wash in, Gemeinden fill as their dots land
    const Gm = geo(), mw = Math.min(430, (R - L) * 0.45), ms = Gm ? mw / Gm.w : 1, mh = Gm ? Gm.h * ms : 0, mx0 = R - mw - 8, my0 = T + 8;
    const mini = document.createElement('canvas'), mctx = mini.getContext('2d');
    mini.width = mw * DPR; mini.height = mh * DPR; mctx.setTransform(DPR * ms, 0, 0, DPR * ms, 0, 0);
    const surf = css('--surface', '#fff'), mAnim = [];
    // borders on their own layer: one line width for Schweiz, lakes and Kantone; drawn opaque, then blended once (no darker double edges)
    const mb = document.createElement('canvas'), bx = mb.getContext('2d'); mb.width = mw * DPR; mb.height = mh * DPR;
    let mbDone = false;
    const borders = (prog) => {
      bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, mb.width, mb.height); bx.setTransform(DPR * ms, 0, 0, DPR * ms, 0, 0);
      const dash = 2600; bx.lineJoin = 'round'; bx.lineCap = 'round'; bx.strokeStyle = ink; bx.lineWidth = 0.9 / ms;
      if (prog < 1) { bx.setLineDash([dash, dash]); bx.lineDashOffset = dash * (1 - easeIO(prog)); }
      for (const p of Object.values(Gm.kt)) bx.stroke(p);
      bx.stroke(Gm.ch); bx.setLineDash([]);
    };
    const mPush = (n) => { if (!Gm) return; const k = n.id.split(':')[1];
      if (n.lvl === 1 && Gm.kt[k]) mAnim.push({ kind: 'wash', p: Gm.kt[k], kt: n.r.kt, t0: t, dur: n.dur + 0.3 });
      if (n.lvl === 2 && Gm.bez[k]) mAnim.push({ kind: 'bez', p: Gm.bez[k], kt: n.r.kt, t0: t, dur: n.dur });
      if (n.lvl === 3 && Gm.gde[k]) mAnim.push({ kind: 'gde', p: Gm.gde[k], kt: n.r.kt, c: Gm.c[k], t0: t, dur: n.dur + 0.35 }); };   // starts with the launch, the ink settles just after the landing
    const mBake = (a) => {                                  // finished animation → permanent layer
      if (a.kind === 'wash') { mctx.fillStyle = ktCol(a.kt, 0.13, 60); mctx.fill(a.p); }
      if (a.kind === 'bez') { mctx.strokeStyle = ktCol(a.kt, 0.45, 40); mctx.lineWidth = 0.6 / ms; mctx.stroke(a.p); }
      if (a.kind === 'gde') { mctx.fillStyle = ktCol(a.kt, 0.92, 52); mctx.fill(a.p); mctx.strokeStyle = surf; mctx.globalAlpha = 0.55; mctx.lineWidth = 0.35 / ms; mctx.stroke(a.p); mctx.globalAlpha = 1; } };
    const mDraw = () => {
      if (!Gm) return;
      ctx.save();
      ctx.globalAlpha = 0.86; ctx.fillStyle = surf; ctx.beginPath(); ctx.roundRect(mx0 - 8, my0 - 8, mw + 16, mh + 24, 10); ctx.fill(); ctx.globalAlpha = 1;
      ctx.drawImage(mini, mx0, my0, mw, mh);
      ctx.translate(mx0, my0); ctx.scale(ms, ms);
      for (let i = mAnim.length - 1; i >= 0; i--) {            // live strokes of the brush
        const a = mAnim[i], u = Math.min(1, (t - a.t0) / a.dur);
        if (u < 0) continue;
        if (u >= 1) { mBake(a); mAnim.splice(i, 1); continue; }
        if (a.kind === 'wash') { ctx.fillStyle = ktCol(a.kt, 0.13 * u, 60); ctx.fill(a.p); ctx.strokeStyle = ktCol(a.kt, 0.9 * (1 - u), 45); ctx.lineWidth = 2.2 / ms; ctx.stroke(a.p); }
        if (a.kind === 'bez') { ctx.strokeStyle = ktCol(a.kt, 0.45 * u + 0.5 * (1 - u), 40); ctx.lineWidth = (0.6 + 1.6 * (1 - u)) / ms; ctx.stroke(a.p); }
        if (a.kind === 'gde') { const e = easeBack(u), [cx, cy] = a.c || [0, 0];
          ctx.save(); ctx.translate(cx, cy); ctx.scale(Math.max(0.05, e), Math.max(0.05, e)); ctx.translate(-cx, -cy);
          ctx.globalAlpha = 1; ctx.fillStyle = ktCol(a.kt, 0.25 + 0.67 * u * u, 52 + 30 * (1 - u)); ctx.fill(a.p);
          if (u < 0.5) { ctx.globalAlpha = 1 - u * 2; ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 1.4 / ms; ctx.stroke(a.p); }
          ctx.restore(); ctx.globalAlpha = 1; }
      }
      // borders on top: the outline of the Schweiz and the Kantone draw on at the start (pen stroke)
      const draw0 = Math.min(1, t / 1.8);
      if (!mbDone) { borders(draw0); mbDone = draw0 >= 1; }
      ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 0.8; ctx.drawImage(mb, mx0, my0, mw, mh); ctx.restore();
      ctx.globalAlpha = 1;
      if (hover && hover.lvl === 3 && Gm.gde[hover.id.split(':')[1]]) { ctx.strokeStyle = ink; ctx.lineWidth = 2 / ms; ctx.stroke(Gm.gde[hover.id.split(':')[1]]); }
      if (hover && hover.lvl === 1 && Gm.kt[hover.r.kt]) { ctx.strokeStyle = ink; ctx.lineWidth = 2 / ms; ctx.stroke(Gm.kt[hover.r.kt]); }
      ctx.restore();
      const nG = GDS.filter((n) => n.st === 'land' || n.st === 'burst').length;
      ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = faint; ctx.textAlign = 'left';
      ctx.fillText(nG ? `${fmtInt(nG)} von ${fmtInt(GDS.length)} Gemeinden · Farbe = Kanton` : 'Kantone und Gemeinden · Farbe = Kanton', mx0, my0 + mh + 10);
    };
    const sparks = [], rings = [];
    let t = 0; const ev = [];                          // scheduled events [time, fn]
    let ei = 0;
    const at = (time, fn) => {                         // keep the queue sorted (events scheduled during an explosion land in place)
      let lo = ei, hi = ev.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ev[m][0] <= time) lo = m + 1; else hi = m; }
      ev.splice(lo, 0, [time, fn]); };

    const launch = (n, from, dur, lift = 0.28) => {
      n.st = 'fly'; n.t0 = t; n.dur = dur; n.fx = from.x; n.fy = from.y;
      const dx = n.tx - n.fx, dy = n.ty - n.fy, dist = Math.hypot(dx, dy) || 1, side = (Math.random() - 0.5) * 0.9;
      n.cx = (n.fx + n.tx) / 2 - dy / dist * dist * side * 0.5; n.cy = (n.fy + n.ty) / 2 - dist * lift - 18 * Math.random();
      n.x = n.fx; n.y = n.fy;
      mPush(n);                                       // the map is painted in sync: the brush starts when the Wappen or dot leaves home
    };
    const burst = (n, k, power, col) => {
      rings.push({ x: n.x, y: n.y, t0: t, col, r: 18 + power * 26 });
      for (let i = 0; i < k; i++) { const a = Math.random() * Math.PI * 2, v = power * (60 + Math.random() * 170);
        sparks.push({ x: n.x, y: n.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.6 + Math.random() * 0.9, age: 0, col: Math.random() < 0.25 ? '#fff6d8' : col, s: 0.8 + Math.random() * 1.6 }); }
    };
    const explode = (n, stagger, dur, power) => {
      n.st = 'burst'; n.tb = t;
      burst(n, n.lvl === 0 ? 160 : n.lvl === 1 ? 46 : 16, power, n.lvl === 0 ? '#ffd166' : ktCol(n.r.kt, 1, 62));
      const kids = n.kids.slice().sort((a, b) => Math.atan2(a.ty - n.y, a.tx - n.x) - Math.atan2(b.ty - n.y, b.tx - n.x));   // spiral sweep
      kids.forEach((c, i) => at(t + i * stagger, () => launch(c, n, dur * (0.85 + Math.random() * 0.3), n.lvl === 0 ? 0.35 : 0.22)));
    };

    // ---- timeline: rocket → CH lands → CH bursts → Kantone burst (accelerating) → Bezirke burst (crescendo) → finale
    at(0, () => launch(ch, { x: (L + R) / 2 + 40, y: B + 30 }, 1.25, 0.05));
    at(1.9, () => explode(ch, 0.028, 1.55, 1.5));
    const ktOrder = KT.map((r) => byId.get(r.id)).sort((a, b) => Math.hypot(a.tx - ch.tx, a.ty - ch.ty) - Math.hypot(b.tx - ch.tx, b.ty - ch.ty));
    let s = 5.0, gap = 0.36;
    ktOrder.forEach((k) => { const tt = s; at(tt, () => explode(k, 0.05, 1.25, 0.75)); s += gap; gap = Math.max(0.09, gap * 0.9); });
    s += 1.6; gap = 0.16;
    const bzOrder = N.filter((n) => n.lvl === 2).sort((a, b) => ktOrder.indexOf(a.parent) - ktOrder.indexOf(b.parent) || a.tx - b.tx);
    bzOrder.forEach((b) => { const tt = s; at(tt, () => explode(b, 0.006, 1.05, 0.42)); s += gap; gap = Math.max(0.022, gap * 0.965); });
    // single-Bezirk Kantone: their Gemeinden hang on the Kanton directly
    N.filter((n) => n.lvl === 1 && n.kids.some((c) => c.lvl === 3)).forEach((k) => at(s - 0.2, () => explode(k, 0.006, 1.05, 0.42)));
    const tEnd = s + 1.6;
    at(tEnd, () => { done = true; tDone = t; rings.push({ x: ch.tx, y: ch.ty, t0: t, col: '#d62828', r: Math.max(W, H) * 0.6, slow: true }); });
    let done = false, hover = null, looping = false;

    const deposit = (n) => {
      const a = [0.5, 0.22, 0.1, 0.05][n.lvl], r = [2.2, 1.4, 0.9, 0.6][n.lvl];
      dctx.fillStyle = n.lvl === 0 ? `rgba(214,40,40,${a})` : ktCol(n.r.kt, a, 55);
      dctx.beginPath(); dctx.arc(n.x + (Math.random() - 0.5) * 2, n.y + (Math.random() - 0.5) * 2, r, 0, 6.283); dctx.fill();
    };
    const step = (dt) => {
      t += dt;
      while (ei < ev.length && ev[ei][0] <= t) ev[ei++][1]();
      for (const n of N) {
        if (n.st !== 'fly') continue;
        const u = Math.min(1, (t - n.t0) / n.dur), e = n.lvl === 0 ? easeIO(u) : easeOut(u), v = 1 - e;
        n.x = v * v * n.fx + 2 * v * e * n.cx + e * e * n.tx; n.y = v * v * n.fy + 2 * v * e * n.cy + e * e * n.ty;
        n.trail.push([n.x, n.y]); if (n.trail.length > [26, 18, 14, 10][n.lvl]) n.trail.shift();
        if (Math.random() < [1, 0.7, 0.45, 0.3][n.lvl]) deposit(n);
        if (u >= 1) { n.st = 'land'; n.tl = t; n.x = n.tx; n.y = n.ty; if (n.lvl === 0) burst(n, 24, 0.35, '#ffd166'); }
      }
      for (const p of sparks) { p.age += dt; p.vx *= 0.985; p.vy = p.vy * 0.985 + 140 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].age > sparks[i].life) sparks.splice(i, 1);
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(bg, 0, 0, W, H); ctx.drawImage(dep, 0, 0, W, H);
      // reference cross of the Schweiz
      // rings
      for (let i = rings.length - 1; i >= 0; i--) { const g = rings[i], a = (t - g.t0) / (g.slow ? 2.2 : 0.7); if (a > 1) { rings.splice(i, 1); continue; }
        ctx.strokeStyle = g.col; ctx.globalAlpha = (1 - a) * (g.slow ? 0.25 : 0.7); ctx.lineWidth = g.slow ? 2 : 2.5 * (1 - a) + 0.5;
        ctx.beginPath(); ctx.arc(g.x, g.y, g.r * easeOut(a), 0, 6.283); ctx.stroke();
        if (!g.slow && a < 0.25) { ctx.globalAlpha = (0.25 - a) * 2.4; ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(g.x, g.y, g.r * 0.45 * (1 - a), 0, 6.283); ctx.fill(); } }
      ctx.globalAlpha = 1;
      // trails (fade out after landing)
      ctx.lineCap = 'round';
      for (const n of N) {
        if (n.trail.length < 2) continue;
        const fade = n.st === 'fly' ? 1 : Math.max(0, 1 - (t - n.tl) / [1.4, 1.2, 1.0, 0.8][n.lvl]);
        if (fade <= 0) { n.trail.length = 0; continue; }
        const w = [3.2, 2.2, 1.4, 0.9][n.lvl], m = n.trail.length;
        for (let i = 1; i < m; i++) { const k = i / m; ctx.strokeStyle = n.lvl === 0 ? `rgba(255,190,80,${k * fade})` : ktCol(n.r.kt, k * fade * 0.9, 58); ctx.lineWidth = w * k;
          ctx.beginPath(); ctx.moveTo(n.trail[i - 1][0], n.trail[i - 1][1]); ctx.lineTo(n.trail[i][0], n.trail[i][1]); ctx.stroke(); }
      }
      // sparks (additive glow)
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const p of sparks) { const a = 1 - p.age / p.life; ctx.globalAlpha = a; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (0.6 + a), 0, 6.283); ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1;
      // Gemeinden (dots), then Bezirke, Kantone, Schweiz (Wappen)
      for (const n of GDS) { if (n.st === 'wait') continue;
        const tw = n.st === 'land' ? Math.max(0, 1 - (t - n.tl) / 0.5) : 1, r = n.sz + tw * Math.min(1.4, 0.6 + n.sz * 0.25);
        ctx.fillStyle = ktCol(n.r.kt, n.sz > 4 ? 0.7 : 0.85, 50); ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 6.283); ctx.fill();
        if (n.sz > 4) { ctx.strokeStyle = ktCol(n.r.kt, 0.95, 38); ctx.lineWidth = 0.8; ctx.stroke(); }
        if (tw > 0) { ctx.fillStyle = `rgba(255,255,240,${tw * 0.8})`; ctx.beginPath(); ctx.arc(n.x, n.y, Math.max(0.9, n.sz * 0.45), 0, 6.283); ctx.fill(); } }
      const fin = Math.max(0, Math.min(1, (t - tDone) / 0.9));        // finale: Schweiz and Kantone come back in full
      for (const lvl of [2, 1, 0]) for (const n of N) {
        if (n.lvl !== lvl || n.st === 'wait') continue;
        let sz = n.sz, a = 1;
        if (n.st === 'burst') { const u = Math.min(1, (t - n.tb) / 0.5), back = lvl < 2 ? fin : 0;
          a = lvl === 0 ? 1 - 0.15 * u * (1 - back) : 1 - 0.62 * u * (1 - back); sz *= 1 + 0.5 * Math.sin(Math.min(1, u * 2) * Math.PI) - (lvl === 0 ? 0 : 0.25 * u * (1 - back)); }
        const halo = lvl < 2 && fin > 0; if (halo) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 5 * fin; }
        if (n.st === 'land') { const u = Math.min(1, (t - n.tl) / 0.35); sz *= 1 + 0.25 * Math.sin(u * Math.PI); }
        ctx.globalAlpha = a;
        if (n.im && n.im.complete && n.im.naturalWidth) { const r = n.im.naturalHeight / n.im.naturalWidth; const w = sz / Math.max(1, r), h = w * r;
          ctx.drawImage(n.im, n.x - w / 2, n.y - h / 2, w, h); }
        else { ctx.fillStyle = n.col; ctx.beginPath(); ctx.arc(n.x, n.y, sz / 3, 0, 6.283); ctx.fill(); }
        if (halo) ctx.restore();
        if (lvl === 1 && n.st !== 'fly' && t > 4.2) { ctx.font = '700 9.5px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.globalAlpha = a * 0.9; ctx.fillText(n.r.kt, n.x + sz / 2 + 2, n.y + 3); }
      }
      ctx.globalAlpha = 1;
      mDraw();
      stages();
      if (hover) { ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(hover.x, hover.y, hover.lvl === 3 ? hover.sz + 4 : hover.sz / 2 + 4, 0, 6.283); ctx.stroke(); }
    };

    // ---- orientation: the three ignitions Schweiz → Kantone → Bezirke → Gemeinden (done · now · still to come)
    const LV = [1, 2, 3].map((l) => N.filter((n) => n.lvl === l));
    const ST = [['Schweiz', ''], ['Kantone', fmtInt(LV[0].length)], ['Bezirke', fmtInt(LV[1].length)], ['Gemeinden', fmtInt(LV[2].length)]];
    const amber = '#f2a541';
    const stages = () => {
      const xa = Math.max(L - 40 + titleW + 44, W * 0.42), xb = R - 6, y = 17;
      if (xb - xa < 260) return;
      const xs = ST.map((_, i) => xa + (xb - xa) * i / (ST.length - 1));
      const prog = [ch.st === 'wait' ? 0 : ch.st === 'fly' ? 0.5 : 1, ...LV.map((a) => a.length ? a.filter((n) => n.st !== 'wait').length / a.length : 1)];
      const landed = [ch.st === 'land' || ch.st === 'burst', ...LV.map((a) => a.every((n) => n.st === 'land' || n.st === 'burst'))];
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 1; i < ST.length; i++) {                      // segment i = ignition i
        const a = xs[i - 1] + 9, b = xs[i] - 9, p = prog[i];
        ctx.strokeStyle = line; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(b, y); ctx.stroke();
        if (p > 0) { ctx.strokeStyle = amber; ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(a + (b - a) * p, y); ctx.stroke(); }
        if (p > 0 && p < 1) { const hx = a + (b - a) * p, gl = 0.6 + 0.4 * Math.sin(t * 12);
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,200,90,${0.5 * gl})`; ctx.beginPath(); ctx.arc(hx, y, 6, 0, 6.283); ctx.fill();
          ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(hx, y, 2.2, 0, 6.283); ctx.fill(); }
        ctx.font = `${p > 0 && p < 1 ? 800 : 600} 9px system-ui, sans-serif`; ctx.textAlign = 'center';
        ctx.fillStyle = p > 0 && p < 1 ? amber : faint; ctx.fillText(`✷ ${i}. Zündung`, (a + b) / 2, y - 7);
      }
      ST.forEach(([lab, cnt], i) => {
        const done = landed[i], now = !done && prog[i] > 0, x = xs[i];
        if (now) { ctx.strokeStyle = amber; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 9.5, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.283);
        if (done) { ctx.fillStyle = i === 0 ? '#d62828' : amber; ctx.fill(); }
        else { ctx.fillStyle = css('--surface', '#fff'); ctx.fill(); ctx.strokeStyle = now ? amber : faint; ctx.lineWidth = 1.5; ctx.stroke(); }
        ctx.font = `${done || now ? 700 : 500} 10px system-ui, sans-serif`; ctx.textAlign = i === 0 ? 'left' : i === ST.length - 1 ? 'right' : 'center';
        ctx.fillStyle = done || now ? ink : faint; ctx.fillText(cnt ? `${cnt} ${lab}` : lab, i === 0 ? x - 6 : i === ST.length - 1 ? x + 6 : x, y + 20);
      });
      ctx.restore();
    };
    const reducedRun = () => { N.forEach((n) => { n.x = n.tx; n.y = n.ty; n.st = n.kids.length ? 'burst' : 'land'; n.tb = -9; n.tl = -9; }); t = 99; tDone = 0; done = true; N.forEach((n) => { mPush(n); }); mAnim.splice(0).forEach(mBake); draw(); };
    if (reduced()) { reducedRun(); }
    else {
      let last = performance.now(); looping = true;
      const quiet = () => done && !mAnim.length && !sparks.length && !rings.length && N.every((n) => n.st !== 'fly' && !n.trail.length);
      const frame = (now) => { if (!live(my)) { looping = false; return; } const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (run) step(dt); draw(); if (quiet()) { looping = false; return; } requestAnimationFrame(frame); };
      requestAnimationFrame(frame);
    }
    // hover: nearest Gemeinde / Bezirk / Kanton after landing
    cv.onmousemove = (e) => {
      const b = cv.getBoundingClientRect(), mx0 = e.clientX - b.left, my0 = e.clientY - b.top;
      let best = null, bd = 12;
      for (const n of N) { if (n.st === 'wait' || n.st === 'fly') continue; const d0 = Math.hypot(n.x - mx0, n.y - my0) - (n.lvl < 3 ? n.sz / 3 : n.sz); if (d0 < bd) { bd = d0; best = n; } }
      hover = best;
      if (!best) { tip.hidden = true; if (!looping) draw(); return; }
      const lab = { 0: 'Schweiz', 1: 'Kanton', 2: 'Bezirk', 3: 'Gemeinde' }[best.lvl];
      tip.innerHTML = `<b>${best.lvl === 0 ? 'Schweiz' : `${lab} ${best.r.n}`}</b>${best.lvl === 3 ? ` <span class="muted">(${best.r.kt})</span>` : ''}<br>${mx.short}: ${fmtV(fv(best.id, D.x), D.x)}<br>${my_.short}: ${fmtV(fv(best.id, D.y), D.y)}`;
      tip.hidden = false; tip.style.left = `${Math.min(W - 190, mx0 + 12)}px`; tip.style.top = `${Math.max(0, my0 - 10)}px`;
      if (!looping) draw();
    };
    cv.onmouseleave = () => { hover = null; tip.hidden = true; if (!looping) draw(); };
  };

  const go = (st) => { cur = st || 0; const my = ++gen; size(); play(my, Math.min(FW_DIAG.length - 1, cur)); };
  setTimeout(() => go(opts.initStep ? opts.initStep() || 0 : 0), 0);
  const watch = () => { if (!alive()) { gen++; cv.remove(); tip.remove(); box.classList.remove('fw-mode'); box.style.height = ''; return; } requestAnimationFrame(watch); };
  requestAnimationFrame(watch);
  if (opts.ctl) opts.ctl.go = (st) => go(st || 0);
  setTimeout(() => {
    q('play').forEach((b) => { b.textContent = run ? 'Pause' : 'Abspielen'; b.onclick = () => { run = !run; q('play').forEach((x) => { x.textContent = run ? 'Pause' : 'Abspielen'; }); }; });
    q('restart').forEach((b) => { b.onclick = () => { run = true; q('play').forEach((x) => { x.textContent = 'Pause'; }); go(cur); }; });
  }, 0);
  return `<div class="legend fw-leg"><span><b>Wappen:</b> Schweiz → Kantone → Bezirke</span><span><i class="fw-dot"></i> Gemeinden (Farbe = Kanton)</span><span class="small muted">Fahren Sie mit der Maus über einen Punkt.</span></div>`;
}
