// Cookie-free usage statistics with Umami Cloud (https://umami.is): no cookies, no IP addresses stored, no personal data.
// Off unless UMAMI.id is set AND the app runs on its public host (local builds, test pages and exported story files are
// never tracked); browsers with «Do Not Track» are respected.
//
// What is sent (journeys stay readable in the raw session activity, also without event data):
//   page views     /gemeinde/<id>, /thema/<id>, /frage/<id>[/<region>], /stories, /daten, … (+ UTM query of the landing link)
//   story steps    virtual page views /stories/<story-id>/<step>   (title: «Story n · Titel · Schritt s/m»)
//   events         gemeinde_view {id, name, ebene, kt, via} · search_pick {ziel} · modus_basis | modus_experte ·
//                  export_basis | export_experte · story_control {story, aktion} · und_bei_uns {frage} · outbound {host}
// Never sent: search text, free text, anything typed by the user.
export const UMAMI = {
  id: '51a1b7d5-d628-4653-bd9b-b75590c76077',                                   // Umami Cloud website ID (Settings › Websites); empty = tracking off
  host: 'mibolla.github.io',
  src: 'https://cloud.umami.is/script.js',
};

const on = () => !!UMAMI.id && location.hostname === UMAMI.host && !window.GAP_EXPORT;
let loaded = false, via = 'link', first = true;
const queue = [];

export function initTracking() {
  if (!on() || document.querySelector('script[data-website-id]')) return;
  const s = document.createElement('script');
  s.defer = true; s.src = UMAMI.src;
  s.dataset.websiteId = UMAMI.id;
  s.dataset.autoTrack = 'false';            // the app reports its own page views (hash routes, story steps)
  s.dataset.domains = UMAMI.host;
  s.dataset.doNotTrack = 'true';
  s.onload = () => { loaded = true; queue.splice(0).forEach((f) => f()); };
  document.head.appendChild(s);
}

const send = (f) => { if (!on()) return; const run = () => { try { if (window.umami) f(window.umami); } catch (e) { /* statistics never break the app */ } };
  if (loaded) run(); else queue.push(run); };
const clean = (o = {}) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => [k, typeof v === 'string' ? v.slice(0, 200) : v]));
const routePath = () => `/${decodeURIComponent(location.hash.replace(/^#\/?/, ''))}`.replace(/\/$/, '') || '/';

/** where the next navigation comes from (search, story, map, choice …); reported with the next region view */
export const setVia = (v) => { via = v; };
export const takeVia = () => { const v = via; via = 'link'; return v; };

/** page view of the current hash route, or of a virtual path (story steps) */
export function pageview(path, title) {
  const url = (path || routePath()) + (first ? location.search || '' : '');   // UTM parameters only with the landing view
  first = false;
  send((u) => u.track((p) => ({ ...p, url, title: title || document.title })));
}

export function track(name, data) { send((u) => u.track(name, clean(data))); }
