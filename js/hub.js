// Stories page, top: an animated overview of the stories in three moods (viewer modes):
//   weg       «Lebensweg»      bubbles on a winding path in reading order; a light travels along the path
//   wolke     «Gedankenwolke»  a floating word cloud: each story is a cluster of its key words
//   nostalgie «Nostalgie»      a vintage stamp album: each story is a postage stamp on yellowed paper
// Hover highlights a story, click opens it (onPick). Returns a stop function.
import { S } from './store.js?v=20261211215914';
import { reduced } from './map.js?v=20261211215914';
import { esc } from './ui.js?v=20261211215914';

export const HUB_GROUPS = { pop: ['Älterwerden', '#8e7cc3'], heim: ['Pflegeheime', '#3b82c4'], home: ['Pflege zu Hause', '#2a9d8f'], spital: ['Spitäler', '#e8833a'] };
export const HUB_MODES = {
  weg: ['Lebensweg', 'Die Stories als Weg, eine nach der anderen',
    '<path d="M3 18c4 0 4-12 9-12s5 12 9 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="3" cy="18" r="2" fill="currentColor"/><circle cx="21" cy="18" r="2" fill="currentColor"/>'],
  wolke: ['Gedankenwolke', 'Die Stories als schwebende Wortwolke',
    '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>'],
  nostalgie: ['Nostalgie', 'Die Stories als Briefmarken in einem alten Album',
    '<rect x="5" y="4" width="14" height="16" rx="1" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="2 1.6"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/>'],
};
const NS = 'http://www.w3.org/2000/svg';
const groupOf = (c) => (/Spitex|Pflege zu Hause|Ein Tag/.test(c.title) ? 'home' : /Spitäler/.test(c.title) ? 'spital'
  : /Heim|Pflege brauchen/.test(c.title) ? 'heim' : 'pop');
const plain = (h) => String(h || '').replace(/<[^>]+>/g, '').trim();
const bigOf = (c) => (c.big && !String(c.big).includes('data-') ? plain(c.big) : '');
const wrap = (t, n = 15) => { const w = t.split(' '), out = []; let l = '';
  w.forEach((x) => { if ((l + ' ' + x).trim().length > n && l) { out.push(l); l = x; } else l = (l + ' ' + x).trim(); }); if (l) out.push(l);
  return out.slice(0, 3); };
const STOP = new Set(['Die', 'Der', 'Das', 'Wie', 'Ein', 'Eine', 'Ins', 'Und', 'Den', 'Dem', 'Mit', 'Für', 'Von', 'Pro', 'Ihre', 'Jede', 'Jeder',
  'Mehr', 'Viele', 'Diese', 'Menschen', 'Schweiz', 'Karte', 'Zahl', 'Prozent', 'Gemeinde', 'Gemeinden', 'Weiter', 'Kantone', 'Kanton', 'Story']);
/** key words of a story: title words, its key number, a few nouns from its text; the weight decides the size */
function keywords(c) {
  const out = [], seen = new Set();
  const add = (w, wt) => { const k = w.toLowerCase(); if (w.length < 3 || seen.has(k)) return; seen.add(k); out.push([w, wt]); };
  c.title.replace(/[?«»]/g, '').split(' ').filter((w) => /^[A-ZÄÖÜ]/.test(w) && !STOP.has(w) && w.length > 3).forEach((w) => add(w, 3));   // nouns only
  if (bigOf(c)) add(bigOf(c), 3.4);
  (plain(c.text).match(/\b[A-ZÄÖÜ][a-zäöüß]{5,}\b/g) || []).filter((w) => !STOP.has(w)).slice(0, 4).forEach((w) => add(w, 1.6));
  return out.slice(0, 5);
}
const pickable = (root, sel, onPick) => root.querySelectorAll(sel).forEach((b) => {
  const go = () => onPick(+b.dataset.k); b.addEventListener('click', go);
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});

export function storyHub(el, chapters, onPick, opts = {}) {
  const mode = opts.mode || 'weg';
  const stop = mode === 'wolke' ? cloud(el, chapters, onPick) : mode === 'nostalgie' ? album(el, chapters, onPick)
    : path(el, chapters, onPick, !!opts.compact);
  const unPreview = preview(el, chapters, mode === 'wolke' ? '.wd' : mode === 'nostalgie' ? '.stamp' : '.hub-b');
  return () => { stop(); unPreview(); };
}

/** hover / focus on a story element: a small preview card next to it (fixed position, never clipped by the stage) */
function preview(el, chapters, sel) {
  const tip = document.createElement('div'); tip.className = 'hub-tip'; tip.hidden = true; tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  const teaser = (c) => { const t = plain(c.text).replace(/\s+/g, ' '); const cut = t.length > 170 ? `${t.slice(0, 170).replace(/\s\S*$/, '')} …` : t;
    return /^[a-zäöü]/.test(cut) && bigOf(c) ? `${bigOf(c)} ${cut}` : cut; };
  let quiet = 0, inView = true;                       // no previews while the page scrolls or the stage is off screen
  const show = (node) => {
    if (performance.now() < quiet || !inView) return;
    const k = +node.dataset.k, c = chapters[k]; if (!c) return;
    const g = groupOf(c), [gl, col] = HUB_GROUPS[g], big = bigOf(c);
    tip.style.setProperty('--c', col);
    tip.innerHTML = `<div class="ht-top"><span class="ht-n">Story ${k + 1}</span><span class="ht-g">${esc(gl)}</span></div>
      <b class="ht-t">${esc(c.title)}</b>${big && !teaser(c).startsWith(big) ? `<span class="ht-big num">${esc(big)}</span>` : ''}
      <p>${esc(teaser(c))}</p><div class="ht-foot"><span>${c.steps ? `${c.steps.length + 1} Schritte` : '1 Ansicht'} · animiert</span><span class="ht-go">Klicken, um die Story zu öffnen →</span></div>`;
    tip.hidden = false; cur = node; cancelAnimationFrame(watch); watch = requestAnimationFrame(check);
    const r = node.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, m = 12;
    let x = r.right + m, y = r.top + r.height / 2 - h / 2;
    if (x + w > window.innerWidth - 8) x = r.left - w - m;                 // no room right: left of the bubble
    if (x < 8) { x = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)); y = r.bottom + m; if (y + h > window.innerHeight - 8) y = r.top - h - m; }
    tip.style.left = `${Math.round(x)}px`; tip.style.top = `${Math.round(Math.max(8, Math.min(window.innerHeight - h - 8, y)))}px`;
  };
  let px = -1, py = -1, cur = null, watch = 0;
  const hide = () => { tip.hidden = true; cur = null; cancelAnimationFrame(watch); };
  // while the card is up, check every frame that the pointer is still over that bubble (scrolling or swaying can move it away)
  const check = () => { if (!cur) return; const r = cur.getBoundingClientRect();
    const off = px < 0 ? (document.activeElement !== cur || r.bottom < 0 || r.top > innerHeight)      // keyboard: focus kept and on screen
      : (px < r.left - 2 || px > r.right + 2 || py < r.top - 2 || py > r.bottom + 2);                 // mouse: pointer still over it
    if (!cur.isConnected || off) { hide(); return; }
    watch = requestAnimationFrame(check); };
  const nodes = [...el.querySelectorAll(sel)];
  const track = (ev) => { px = ev.clientX; py = ev.clientY; };
  document.addEventListener('pointermove', track, { passive: true, capture: true });
  nodes.forEach((n) => { n.addEventListener('pointerenter', (ev) => { track(ev); show(n); }); n.addEventListener('pointerleave', hide);
    n.addEventListener('focus', () => { if (!n.matches(':focus-visible')) return; px = -1; show(n); });
    n.addEventListener('pointerdown', () => { hide(); quiet = performance.now() + 800; });
    n.addEventListener('click', () => { hide(); quiet = performance.now() + 800; }); n.addEventListener('blur', hide); });
  // scrolling moves the bubbles under a resting pointer, and the browser then fires pointerenter again: hide and stay quiet
  const onScroll = () => { hide(); quiet = performance.now() + 400; };
  document.addEventListener('scroll', onScroll, { passive: true, capture: true });
  window.addEventListener('wheel', onScroll, { passive: true });
  const io = new IntersectionObserver(([e]) => { inView = e.intersectionRatio > 0.25; if (!inView) hide(); }, { threshold: [0, 0.25, 0.5] });
  io.observe(el);
  // moving bubbles/stamps can slip away under a resting pointer without a pointerleave: hide whenever the pointer is
  // anywhere that is not a story bubble, or leaves the stage / the window
  const away = (ev) => { const n = ev.target instanceof Element && el.contains(ev.target) ? ev.target.closest(sel) : null;
    if (!n) { if (!tip.hidden) hide(); } else if (tip.hidden && ev.type === 'pointermove') show(n); };
  document.addEventListener('pointermove', away, { passive: true });
  document.addEventListener('pointerdown', away, { passive: true });
  el.addEventListener('pointerleave', hide);
  document.documentElement.addEventListener('pointerleave', hide);
  window.addEventListener('blur', hide);
  const gone = new MutationObserver(() => { if (!el.isConnected) { hide(); } });
  gone.observe(document.body, { childList: true, subtree: true });
  return () => { hide(); document.removeEventListener('pointermove', track, { capture: true }); tip.remove(); document.removeEventListener('scroll', onScroll, { capture: true }); window.removeEventListener('wheel', onScroll); io.disconnect(); document.removeEventListener('pointermove', away);
    document.removeEventListener('pointerdown', away); document.documentElement.removeEventListener('pointerleave', hide); window.removeEventListener('blur', hide); gone.disconnect(); };
}

// ------------------------------------------------------------------------------------------ Lebensweg
function path(el, chapters, onPick, C) {
  const W = 1000, H = C ? 250 : 560, n = chapters.length, half = Math.ceil(n / 2), R = C ? 36 : 50;
  // a snake in reading order: first row left → right, second row right → left (compact: one wavy row)
  const tgt = chapters.map((_, i) => { if (C) return [55 + i * (890 / (n - 1)), 125 + (i % 2 ? 42 : -42)];
    const row = i < half ? 0 : 1, j = row ? n - 1 - i : i, m = row ? n - half : half;
    return [110 + (m > 1 ? j * (780 / (m - 1)) : 390), row ? 395 : 165]; });
  const nodes = chapters.map((c, i) => ({ i, c, g: groupOf(c), tx: tgt[i][0], ty: tgt[i][1], x: tgt[i][0] + (Math.random() - 0.5) * 40,
    y: tgt[i][1] + (Math.random() - 0.5) * 40, ph: Math.random() * 6.28, r: R + (c.steps && !C ? 6 : 0) }));
  const G = S.geo, sc = Math.min(W / G.w, H / G.h) * 0.98;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="hub-svg${C ? ' compact' : ''}" role="img" aria-label="Übersicht der ${n} Stories">
    <defs>${Object.entries(HUB_GROUPS).map(([k, [, c]]) => `<radialGradient id="hubG-${k}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".85"/></radialGradient>`).join('')}
      <filter id="hubGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <radialGradient id="hubComet"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></radialGradient></defs>
    ${C ? '' : `<path class="hub-ch" d="${G.ch}" transform="translate(${(W - G.w * sc) / 2},${(H - G.h * sc) / 2}) scale(${sc})"/>`}
    <path class="hub-path" d=""/><path class="hub-path flow" d=""/><circle class="hub-comet" r="${C ? 10 : 16}" fill="url(#hubComet)"/>
    <g class="hub-nodes">${nodes.map((d) => { const lines = wrap(d.c.title, C ? 11 : 15), big = C ? '' : bigOf(d.c);
      return `<g class="hub-b" data-k="${d.i}" tabindex="0" role="button" aria-label="Story ${d.i + 1}: ${esc(d.c.title)}" style="--d:${(d.i * 0.07).toFixed(2)}s"><g class="hub-in">
        <circle class="halo" r="${d.r + 7}" fill="${HUB_GROUPS[d.g][1]}"/><circle class="core" r="${d.r}" fill="url(#hubG-${d.g})"/>
        <text class="num" y="${-d.r + (C ? 15 : 22)}">${d.i + 1}</text>
        ${lines.map((l, j) => `<text class="ttl" y="${(j - (lines.length - 1) / 2) * (C ? 11 : 14) + (big ? -4 : C ? 6 : 4)}">${esc(l)}</text>`).join('')}
        ${big ? `<text class="big" y="${(lines.length / 2) * 14 + 14}">${esc(big)}</text>` : ''}</g></g>`; }).join('')}</g></svg>`;
  const svg = el.querySelector('svg'), paths = svg.querySelectorAll('.hub-path'), bs = [...svg.querySelectorAll('.hub-b')], comet = svg.querySelector('.hub-comet');
  pickable(svg, '.hub-b', onPick);
  const line = d3.line().curve(d3.curveCatmullRom.alpha(0.6));
  let run = true, litK = -1;
  const sim = d3.forceSimulation(nodes).alphaDecay(0.01).velocityDecay(0.25)
    .force('x', d3.forceX((d) => d.tx).strength(0.14)).force('y', d3.forceY((d) => d.ty).strength(0.14))
    .force('c', d3.forceCollide((d) => d.r + 6).strength(0.7))
    .on('tick', () => {
      nodes.forEach((d) => { d.x = Math.max(d.r + 8, Math.min(W - d.r - 8, d.x)); d.y = Math.max(d.r + 8, Math.min(H - d.r - 8, d.y)); });
      nodes.forEach((d, i) => bs[i].setAttribute('transform', `translate(${d.x.toFixed(1)},${d.y.toFixed(1)})`));
      const dd = line(nodes.map((d) => [d.x, d.y])); paths.forEach((p) => p.setAttribute('d', dd));
    });
  if (reduced()) { sim.stop(); for (let k = 0; k < 200; k++) sim.tick(); sim.on('tick')(); comet.style.display = 'none'; }
  else {
    sim.alphaTarget(0.12);
    const tm = d3.timer((ms) => {
      if (!run) { tm.stop(); return; } const t = ms / 1000;
      sim.force('x').x((d) => d.tx + Math.sin(t * 0.55 + d.ph) * 14); sim.force('y').y((d) => d.ty + Math.cos(t * 0.47 + d.ph) * 11);
      // a light travels along the path; the story it passes lights up
      const p = paths[0], L = p.getTotalLength ? p.getTotalLength() : 0;
      if (L) { const u = (t * 0.05) % 1, pt = p.getPointAtLength(u * L); comet.setAttribute('cx', pt.x.toFixed(1)); comet.setAttribute('cy', pt.y.toFixed(1));
        const k = Math.round(u * (n - 1)); if (k !== litK) { bs[litK]?.classList.remove('lit'); bs[k].classList.add('lit'); litK = k; } }
    });
  }
  requestAnimationFrame(() => svg.classList.add('on'));
  return () => { run = false; sim.stop(); };
}

// ------------------------------------------------------------------------------------------ Gedankenwolke
function cloud(el, chapters, onPick) {
  const W = 1000, H = 560, n = chapters.length;
  const ctr = chapters.map((_, i) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2, ring = i % 2 ? 0.6 : 0.95;
    return [W / 2 + Math.cos(a) * 390 * ring, H / 2 + Math.sin(a) * 205 * ring]; });
  const words = chapters.flatMap((c, i) => keywords(c).map(([w, wt], j) => ({ k: i, w, fs: 8 + wt * 5.6, g: groupOf(c), first: j === 0,
    x: ctr[i][0] + (Math.random() - 0.5) * 80, y: ctr[i][1] + (Math.random() - 0.5) * 60 })));
  words.forEach((d) => { d.rw = d.w.length * d.fs * 0.29 + 4; d.rh = d.fs * 0.55; });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="hub-svg cloud" role="img" aria-label="Die ${n} Stories als Wortwolke">
    <g class="nums">${ctr.map(([x, y], i) => `<text class="cn" x="${x}" y="${y}">${i + 1}</text>`).join('')}</g>
    <g class="words">${words.map((d, j) => `<text class="wd${d.first ? ' first' : ''}" data-k="${d.k}" tabindex="${d.first ? 0 : -1}" role="button" aria-label="Story ${d.k + 1}: ${esc(chapters[d.k].title)}"
      font-size="${d.fs.toFixed(1)}" fill="${HUB_GROUPS[d.g][1]}" style="--d:${(j * 0.02).toFixed(2)}s">${esc(d.w)}</text>`).join('')}</g></svg>`;
  const svg = el.querySelector('svg'), te = [...svg.querySelectorAll('.wd')], ns = [...svg.querySelectorAll('.cn')];
  pickable(svg, '.wd', onPick);
  const hl = (k) => { svg.classList.toggle('focus', k != null); te.forEach((e) => e.classList.toggle('hl', +e.dataset.k === k)); ns.forEach((e, i) => e.classList.toggle('hl', i === k)); };
  te.forEach((e) => { e.addEventListener('pointerenter', () => hl(+e.dataset.k)); e.addEventListener('pointerleave', () => hl(null));
    e.addEventListener('focus', () => hl(+e.dataset.k)); e.addEventListener('blur', () => hl(null)); });
  let run = true;
  const sim = d3.forceSimulation(words).alphaDecay(0.008).velocityDecay(0.3)
    .force('x', d3.forceX((d) => ctr[d.k][0]).strength(0.06)).force('y', d3.forceY((d) => ctr[d.k][1]).strength(0.09))
    .force('c', d3.forceCollide((d) => Math.max(d.rw * 0.92, d.rh * 1.6)).strength(1).iterations(4))
    .on('tick', () => words.forEach((d, i) => { d.x = Math.max(d.rw, Math.min(W - d.rw, d.x)); d.y = Math.max(d.rh * 2, Math.min(H - d.rh, d.y));
      te[i].setAttribute('x', d.x.toFixed(1)); te[i].setAttribute('y', d.y.toFixed(1)); }));
  sim.stop(); for (let k = 0; k < 350; k++) sim.tick(); sim.on('tick')();   // settle before showing: no overlaps at the start
  if (!reduced()) {
    sim.alpha(0.05).alphaTarget(0.04).restart();
    const tm = d3.timer((ms) => { if (!run) { tm.stop(); return; } const t = ms / 1000;
      const sway = (i) => [Math.sin(t * 0.22 + i) * 18, Math.cos(t * 0.19 + i * 1.3) * 12];
      sim.force('x').x((d) => ctr[d.k][0] + sway(d.k)[0]); sim.force('y').y((d) => ctr[d.k][1] + sway(d.k)[1]);
      ns.forEach((e, i) => { e.setAttribute('x', (ctr[i][0] + sway(i)[0]).toFixed(1)); e.setAttribute('y', (ctr[i][1] + sway(i)[1]).toFixed(1)); }); });
  }
  requestAnimationFrame(() => svg.classList.add('on'));
  return () => { run = false; sim.stop(); };
}

// ------------------------------------------------------------------------------------------ Nostalgie
function album(el, chapters, onPick) {
  const W = 1000, H = 560, n = chapters.length, cols = 6, sw = 128, sh = 158;
  const G = S.geo, sc = Math.min(W / G.w, H / G.h) * 0.95;
  const pos = chapters.map((_, i) => { const r = Math.floor(i / cols), c = i % cols;
    return [95 + c * 162 + (r ? 30 : 0), 150 + r * 255, (Math.random() - 0.5) * 9]; });
  // perforated stamp edge: a rectangle with small semicircle bites along every side
  const perf = (w, h, r = 4.2, step = 12) => { let d = `M${-w / 2} ${-h / 2}`;
    const side = (len, dx, dy, nx, ny) => { const k = Math.floor(len / step), pad = (len - k * step) / 2;
      d += ` l${dx * pad} ${dy * pad}`; for (let i = 0; i < k; i++) d += ` l${dx * (step / 2 - r)} ${dy * (step / 2 - r)} a${r} ${r} 0 0 ${nx > 0 || ny < 0 ? 0 : 1} ${dx * 2 * r} ${dy * 2 * r} l${dx * (step / 2 - r)} ${dy * (step / 2 - r)}`;
      d += ` l${dx * pad} ${dy * pad}`; };
    side(w, 1, 0, 0, 1); side(h, 0, 1, -1, 0); side(w, -1, 0, 0, -1); side(h, 0, -1, 1, 0); return `${d}Z`; };
  const P = perf(sw, sh);
  const VINT = { pop: '#7d6596', heim: '#46698c', home: '#4f8577', spital: '#b0623a' };   // muted vintage inks per topic
  const VAL = ['5', '10', '20', '30', '40', '50', '60', '70', '80', '90', '1.20', '1.50'];
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="hub-svg album" role="img" aria-label="Die ${n} Stories als Briefmarkenalbum">
    <defs><filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="4" result="nz"/>
        <feColorMatrix in="nz" type="matrix" values="0 0 0 0 .45  0 0 0 0 .33  0 0 0 0 .18  0 0 0 .09 0"/><feComposite in2="SourceGraphic" operator="in"/><feBlend in="SourceGraphic" mode="multiply"/></filter>
      <radialGradient id="vign" cx="50%" cy="50%" r="70%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#5a3d1a" stop-opacity=".35"/></radialGradient>
      <filter id="sepia"><feColorMatrix type="matrix" values=".39 .77 .19 0 0  .35 .69 .17 0 0  .27 .53 .13 0 0  0 0 0 1 0"/></filter>
      <filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="2" dy="3" stdDeviation="2.5" flood-color="#3b2a12" flood-opacity=".35"/></filter></defs>
    <rect width="${W}" height="${H}" fill="#efe2c4" filter="url(#paper)"/>
    <path class="old-ch" d="${G.ch}" transform="translate(${(W - G.w * sc) / 2},${(H - G.h * sc) / 2}) scale(${sc})"/>
    <text class="alb-t" x="${W / 2}" y="44">· Helvetia · Album des Älterwerdens ·</text>
    <rect width="${W}" height="${H}" fill="url(#vign)" pointer-events="none"/>
    ${chapters.map((c, i) => { const g = groupOf(c), [x, y, rot] = pos[i], lines = wrap(c.title, 13), big = bigOf(c);
      return `<g class="stamp" data-k="${i}" tabindex="0" role="button" aria-label="Story ${i + 1}: ${esc(c.title)}" transform="translate(${x},${y}) rotate(${rot.toFixed(1)})" style="--d:${(i * 0.09).toFixed(2)}s">
        <g class="st-in"><rect class="hinge" x="-22" y="${-sh / 2 - 9}" width="44" height="16" rx="1"/>
        <path d="${P}" fill="#fbf6ea" filter="url(#drop)"/>
        <rect x="${-sw / 2 + 9}" y="${-sh / 2 + 9}" width="${sw - 18}" height="${sh - 18}" fill="${VINT[g]}"/>
        <rect x="${-sw / 2 + 13}" y="${-sh / 2 + 13}" width="${sw - 26}" height="${sh - 26}" fill="none" stroke="#fbf6ea" stroke-width="1.2" opacity=".8"/>
        <text class="st-c" x="${-sw / 2 + 17}" y="${-sh / 2 + 30}">HELVETIA</text><text class="st-v" x="${sw / 2 - 17}" y="${-sh / 2 + 32}" text-anchor="end">${VAL[i] || i + 1}</text>
        <text class="st-n" y="${-14}">${i + 1}</text>
        ${lines.map((l, j) => `<text class="st-t" y="${12 + j * 13}">${esc(l)}</text>`).join('')}
        ${big ? `<text class="st-b" y="${sh / 2 - 20}">${esc(big)}</text>` : ''}
        ${i % 3 === 1 ? `<g class="pm" transform="translate(${sw / 2 - 18},${sh / 2 - 26}) rotate(-18)"><circle r="24"/><circle r="17"/><text y="3">${2012 + i}</text><path d="M24 -6h40M24 0h44M24 6h40"/></g>` : ''}</g></g>`; }).join('')}
  </svg>`;
  const svg = el.querySelector('svg'), st = [...svg.querySelectorAll('.stamp')];
  pickable(svg, '.stamp', onPick);
  let run = true;
  if (!reduced()) {
    const ph = st.map(() => Math.random() * 6.28);
    const tm = d3.timer((ms) => { if (!run) { tm.stop(); return; } const t = ms / 1000;     // stamps sway slightly, as if loosely mounted
      st.forEach((e, i) => { const [x, y, rot] = pos[i]; e.setAttribute('transform', `translate(${x},${(y + Math.sin(t * 0.7 + ph[i]) * 2.5).toFixed(1)}) rotate(${(rot + Math.sin(t * 0.5 + ph[i]) * 1.4).toFixed(2)})`); }); });
  }
  requestAnimationFrame(() => svg.classList.add('on'));
  return () => { run = false; };
}
