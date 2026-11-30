// Stories page, top: an animated overview with one bubble per story. The bubbles float along a winding path in
// reading order over a faint outline of Switzerland; colour = topic group. Hover: the bubble grows and glows;
// click: scroll to the story. Returns a stop function.
import { S } from './store.js?v=20261130151813';
import { reduced } from './map.js?v=20261130151813';
import { esc } from './ui.js?v=20261130151813';

const NS = 'http://www.w3.org/2000/svg';
export const HUB_GROUPS = { pop: ['Älterwerden', '#8e7cc3'], heim: ['Pflegeheime', '#3b82c4'], home: ['Pflege zu Hause', '#2a9d8f'], spital: ['Spitäler', '#e8833a'] };
const groupOf = (c) => (/Spitex|Pflege zu Hause|Ein Tag/.test(c.title) ? 'home' : /Spitäler/.test(c.title) ? 'spital'
  : /Heim|Pflege brauchen/.test(c.title) ? 'heim' : 'pop');
const plain = (h) => String(h || '').replace(/<[^>]+>/g, '').trim();
const wrap = (t, n = 15) => { const w = t.split(' '), out = []; let l = '';
  w.forEach((x) => { if ((l + ' ' + x).trim().length > n && l) { out.push(l); l = x; } else l = (l + ' ' + x).trim(); }); if (l) out.push(l);
  return out.slice(0, 3); };

export function storyHub(el, chapters, onPick) {
  const W = 1000, H = 560, n = chapters.length, half = Math.ceil(n / 2), R = 50;
  // a snake in reading order: first row left → right, second row right → left
  const tgt = chapters.map((_, i) => { const row = i < half ? 0 : 1, j = row ? n - 1 - i : i, m = row ? n - half : half;
    return [110 + (m > 1 ? j * (780 / (m - 1)) : 390), row ? 395 : 165]; });
  const nodes = chapters.map((c, i) => ({ i, c, g: groupOf(c), tx: tgt[i][0], ty: tgt[i][1], x: tgt[i][0] + (Math.random() - 0.5) * 40, y: tgt[i][1] + (Math.random() - 0.5) * 40,
    ph: Math.random() * 6.28, r: R + (c.steps ? 6 : 0) }));
  const G = S.geo, sc = Math.min(W / G.w, H / G.h) * 0.98;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="hub-svg" role="img" aria-label="Übersicht der ${n} Stories">
    <defs>${Object.entries(HUB_GROUPS).map(([k, [, c]]) => `<radialGradient id="hubG-${k}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".85"/></radialGradient>`).join('')}
      <filter id="hubGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <path class="hub-ch" d="${G.ch}" transform="translate(${(W - G.w * sc) / 2},${(H - G.h * sc) / 2}) scale(${sc})"/>
    <path class="hub-path" d=""/><path class="hub-path flow" d=""/>
    <g class="hub-nodes">${nodes.map((d) => { const lines = wrap(d.c.title), big = d.c.big && !String(d.c.big).includes('data-') ? plain(d.c.big) : '';
      return `<g class="hub-b" data-k="${d.i}" tabindex="0" role="button" aria-label="Story ${d.i + 1}: ${esc(d.c.title)}"><g class="hub-in">
        <circle class="halo" r="${d.r + 7}" fill="${HUB_GROUPS[d.g][1]}"/><circle class="core" r="${d.r}" fill="url(#hubG-${d.g})"/>
        <text class="num" y="${-d.r + 22}">${d.i + 1}</text>
        ${lines.map((l, j) => `<text class="ttl" y="${(j - (lines.length - 1) / 2) * 14 + (big ? -4 : 4)}">${esc(l)}</text>`).join('')}
        ${big ? `<text class="big" y="${(lines.length / 2) * 14 + 14}">${esc(big)}</text>` : ''}</g></g>`; }).join('')}</g></svg>`;
  const svg = el.querySelector('svg'), paths = svg.querySelectorAll('.hub-path'), bs = [...svg.querySelectorAll('.hub-b')];
  bs.forEach((b, i) => { b.style.setProperty('--d', `${(i * 0.07).toFixed(2)}s`);
    const go = () => onPick(+b.dataset.k); b.addEventListener('click', go); b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
  const line = d3.line().curve(d3.curveCatmullRom.alpha(0.6));
  let t = 0, run = true;
  const sim = d3.forceSimulation(nodes).alphaDecay(0.01).velocityDecay(0.25)
    .force('x', d3.forceX((d) => d.tx + Math.sin(t * 0.55 + d.ph) * 14).strength(0.14))
    .force('y', d3.forceY((d) => d.ty + Math.cos(t * 0.47 + d.ph) * 11).strength(0.14))
    .force('c', d3.forceCollide((d) => d.r + 6).strength(0.7))
    .on('tick', () => {
      nodes.forEach((d) => { d.x = Math.max(d.r + 8, Math.min(W - d.r - 8, d.x)); d.y = Math.max(d.r + 8, Math.min(H - d.r - 8, d.y)); });
      nodes.forEach((d, i) => bs[i].setAttribute('transform', `translate(${d.x.toFixed(1)},${d.y.toFixed(1)})`));
      const dd = line(nodes.map((d) => [d.x, d.y])); paths.forEach((p) => p.setAttribute('d', dd));
    });
  if (reduced()) { sim.alphaTarget(0); sim.stop(); for (let k = 0; k < 200; k++) sim.tick(); sim.on('tick')(); }
  else {
    sim.alphaTarget(0.12);
    const tm = d3.timer((ms) => { if (!run) { tm.stop(); return; } t = ms / 1000; sim.force('x').x((d) => d.tx + Math.sin(t * 0.55 + d.ph) * 14); sim.force('y').y((d) => d.ty + Math.cos(t * 0.47 + d.ph) * 11); });
  }
  requestAnimationFrame(() => svg.classList.add('on'));
  return () => { run = false; sim.stop(); };
}
