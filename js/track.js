// Cookie-free usage statistics with Umami Cloud (https://umami.is): no cookies, no IP addresses stored, no personal data.
// Off unless UMAMI.id is set AND the app runs on its public host (local builds, test pages and exported story files are
// never tracked); browsers with «Do Not Track» are respected; ?notrack excludes a browser for good (own visits), ?track undoes it.
//
// What is sent (every event carries the clean path of the page it happened on):
//   page views     /gemeinde/<id>[/<thema>[/<ind>]], /thema/<id>, /frage/<id>[/<region>], /stories, /daten, … (UTM and
//                  referrer only with the landing view of a visit)
//   story steps    virtual page views /stories/<story-name>/<step> after 3 s on screen
//   events         gemeinde_view {id, name, ebene, kt, via} – main page of a region only
//                  indikator_view {id, name, ebene, thema, ind} – topic, indicator, Rückblick and Ausblick pages
//                  story_open {story, titel, via, ansicht} · story_dwell {story, schritt, sekunden} · story_complete {story, schritte}
//                  search_pick {ziel} · modus_basis | modus_experte · export_story_basis | export_story_experte ·
//                  download {format, objekte} · story_control {story, aktion} · und_bei_uns {frage} · outbound {host}
//   session        modus (basis | experte), bewegung (normal | reduziert)
// Never sent: search text, free text, anything typed by the user.
export const UMAMI = {
  id: '51a1b7d5-d628-4653-bd9b-b75590c76077',   // Umami Cloud website ID (Settings › Websites); empty = tracking off
  host: 'mibolla.github.io',
  src: 'https://cloud.umami.is/script.js',
};
const OPT_OUT = 'gap_notrack';

const optOut = () => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('notrack')) localStorage.setItem(OPT_OUT, '1');
    if (q.has('track')) localStorage.removeItem(OPT_OUT);
    return localStorage.getItem(OPT_OUT) === '1';
  } catch (e) { return false; }
};
const excluded = optOut();
const on = () => !!UMAMI.id && location.hostname === UMAMI.host && !window.GAP_EXPORT && !excluded;
let loaded = false, via = 'link', first = true, curPath = '/';
const queue = [];
let session = {};

export function initTracking(props = {}) {
  session = props;
  if (!on() || document.querySelector('script[data-website-id]')) return;
  const s = document.createElement('script');
  s.defer = true; s.src = UMAMI.src;
  s.dataset.websiteId = UMAMI.id;
  s.dataset.autoTrack = 'false';            // the app reports its own page views (hash routes, story steps)
  s.dataset.domains = UMAMI.host;
  s.dataset.doNotTrack = 'true';
  s.onload = () => { loaded = true; identify(); queue.splice(0).forEach((f) => f()); };
  document.head.appendChild(s);
}

const send = (f) => { if (!on()) return; const run = () => { try { if (window.umami) f(window.umami); } catch (e) { /* statistics never break the app */ } };
  if (loaded) run(); else queue.push(run); };
const clean = (o = {}) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => [k, typeof v === 'string' ? v.slice(0, 200) : v]));
const routePath = () => `/${decodeURIComponent(location.hash.replace(/^#\/?/, ''))}`.replace(/\/$/, '') || '/';

/** session properties (no personal data): mode and motion setting; sent again when they change */
export function identify(props) {
  if (props) session = { ...session, ...props };
  send((u) => { if (typeof u.identify === 'function') u.identify(clean(session)); });
}

/** where the next navigation comes from (suche, karte, story-karte, nachbar …); reported with the next region view */
export const setVia = (v) => { via = v; };
export const takeVia = () => { const v = via; via = 'link'; return v; };

/** page view of the current hash route, or of a virtual path (story steps) */
export function pageview(path, title) {
  curPath = path || routePath();
  const q = first ? location.search.replace(/[?&](no)?track(=[^&]*)?/g, '').replace(/^&/, '?') : '';   // UTM only with the landing view
  const url = curPath + q;
  const landing = first; first = false;
  send((u) => u.track((p) => ({ ...p, url, title: title || document.title, referrer: landing ? p.referrer : '' })));
}

/** event on the page it happened on (same clean path as the page view), without repeating the landing referrer */
export function track(name, data) {
  const url = curPath;
  send((u) => u.track((p) => ({ ...p, url, referrer: '', name, data: clean(data) })));
}
