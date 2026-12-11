// Boot, router and top bar.
import { S, loadAll, isPro, setMode, applyMode } from './store.js?v=20261211220239';
import { chartTheme } from './cards.js?v=20261211220239';
import * as landing from './landing.js?v=20261211220239';
import * as gemeinde from './gemeinde.js?v=20261211220239';
import * as frage from './frage.js?v=20261211220239';
import * as pages from './pages.js?v=20261211220239';
import { omnibox } from './search.js?v=20261211220239';
import { main } from './ui.js?v=20261211220239';
import { initTracking, pageview, track, takeVia, setVia } from './track.js?v=20261211220239';

/** Basis | Experte switch in the top bar: theme, chart colours, then the current view is drawn again */
function wireMode() {
  const sw = document.getElementById('modeSw');
  const show = () => { applyMode(); chartTheme(isPro()); sw.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.m === 'pro') === isPro()))); };
  sw.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b && (b.dataset.m === 'pro') !== isPro()) setMode(b.dataset.m === 'pro'); });
  document.addEventListener('mode', async (ev) => { show(); track(ev.detail ? 'modus_experte' : 'modus_basis', { seite: location.hash || '#/' }); const y = window.scrollY; await route(true); window.scrollTo(0, y); });
  show();
}

async function route(silent = false) {
  const parts = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/').filter(Boolean);
  landing.teardown(); gemeinde.teardown();
  const lv = document.getElementById('lvlSlot'); if (lv) { lv.hidden = true; lv.innerHTML = ''; }
  // the level control only where results are shown: region pages set it themselves, question pages get the chooser
  if (parts[0] === 'frage') gemeinde.levelChooser();
  const slot = document.getElementById('topSearchSlot');
  slot.style.visibility = parts.length ? 'visible' : 'hidden';
  const [p0, p1, p2, p3] = parts;
  try {
    if (!p0) landing.render();
    else if (p0 === 'gemeinde') await gemeinde.render(p1, p2, p3);
    else if (p0 === 'ausblick') await gemeinde.render(p1 || 'CH', '__ausblick');
    else if (p0 === 'frage') frage.render(p1, p2);
    else if (p0 === 'thema') pages.thema(p1);
    else if (p0 === 'themen') pages.themen();
    else if (p0 === 'stories') landing.render('stories', p1);
    else if (p0 === 'favoriten' || p0 === 'mappe') pages.mappePage();   // old links #/mappe keep working
    else if (p0 === 'daten') pages.daten(p1);
    else if (['story', 'choice', 'sources', 'heroTitle'].includes(p0)) { /* in-page anchor on the landing page */ return; }
    else landing.render();
    document.title = titleFor(p0, p1);
    if (!silent) {
      pageview(p0 === 'stories' ? '/stories' : undefined);   // #/stories/<n>: the position is not a name
      const r = p0 === 'gemeinde' ? S.byId.get(p1) : null;
      if (r) track('gemeinde_view', { id: r.id, name: r.n, ebene: r.e, kt: r.kt, via: takeVia() });
      else takeVia();
    }
  } catch (e) {
    console.error(e);
    // a reload fetches a consistent set of files (right after a new version was published, a browser can hold a mix)
    main().innerHTML = `<div class="wrap page"><p class="empty">Diese Ansicht konnte nicht geladen werden. <a href="#" data-reload>Seite neu laden</a> · <a href="#/">Zur Startseite</a></p></div>`;
    main().querySelector('[data-reload]').addEventListener('click', (ev) => { ev.preventDefault(); location.reload(); });
  }
}

function titleFor(p0, p1) {
  if (p0 === 'gemeinde' && S.byId.get(p1)) return `${S.byId.get(p1).n} · GAP-Insights`;
  if (p0 === 'frage' && S.q.get(p1)) return `${S.q.get(p1).text} · GAP-Insights`;
  if (p0 === 'stories') return 'Stories · GAP-Insights';
  if (p0 === 'thema' && S.sub?.get?.(p1)) return `${S.sub.get(p1).label} · GAP-Insights`;
  if (p0 === 'daten') return 'Methodik und Quellen · GAP-Insights';
  return 'GAP-Insights';
}

// in-page anchors (#story, #choice, …) must not trigger the router
window.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[href^="#"]');
  if (!a) return;
  const h = a.getAttribute('href');
  if (!h.startsWith('#/') && h.length > 1) {
    const t = document.getElementById(h.slice(1));
    if (t) { ev.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
});

(async function boot() {
  try {
    await loadAll();
  } catch (e) {
    main().innerHTML = '<div class="wrap page"><p class="empty">Die Daten konnten nicht geladen werden. Bitte die App über einen Webserver öffnen (z. B. <code>python -m http.server</code>).</p></div>';
    return;
  }
  document.getElementById('footYear').textContent = S.meta.jahr;
  omnibox(document.getElementById('topSearchSlot'), { id: 'omniTop', compact: true });
  wireMode();
  initTracking();
  // clicks worth counting, in one place: story controls, story exports, «Und bei uns?», links leaving the app
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-kr],[data-fw],[data-us],a[download],a[target="_blank"]'); if (!b) return;
    const card = b.closest('.story-card'), story = card ? card.querySelector('h3')?.textContent : undefined;
    if (b.matches('a[download]')) track(/experte/i.test(b.getAttribute('href')) ? 'export_experte' : 'export_basis', { datei: b.getAttribute('href') });
    else if (b.matches('a[target="_blank"]')) { try { track('outbound', { host: new URL(b.href).hostname }); } catch (e) { /* no URL */ } }
    else if (b.dataset.us) { setVia('story'); track('und_bei_uns', { frage: b.dataset.us, story }); }
    else if (b.tagName === 'BUTTON') track('story_control', { story, aktion: b.dataset.kr || b.dataset.fw });
  }, true);
  window.addEventListener('hashchange', () => route());
  route();
})();
