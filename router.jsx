/* HOF Pulse ERP — The address (2026-11-30): where the person is, kept in the URL's hash, so a
   reload lands on the same place, the browser's Back / Forward walk the places visited, and a new
   tab opens where this browser was last.

   Routes (all start "#/"; the public links — a form #f~…, a signing #s~…, a quote #q~… — are left
   exactly as they were, app.jsx):
     #/home                                   the ERP home
     #/companies · #/companies/admins          an ERP Admin's companies · a company's ERP Admins
     #/erp-settings/<page>                     ERP Settings: organization, users, branch.<module>
     #/people/<branch>/<page>                  People (dashboard, users, leaves …)
     #/crm/<branch>/<page>                     a CRM page: dashboard, my-day, leads, deals, customers,
                                               calls, tasks, emails, meetings, notes, quotes, invoices,
                                               documents, services, forms, workflows, call-performance,
                                               reports, reports/<report>, settings/<page> (settings/general,
                                               settings/users-teams …)
     #/crm/<branch>/leads/<id>                 a record in the side panel (leads, deals, customers)
     #/crm/<branch>/leads/<id>/full?tab=emails  its full page, on a tab (Overview is no tab)
     #/crm/<branch>/workflows/all · /<id> · /new   All Workflows · a workflow's builder
     ?tab=<id>                                 a page's own tab (Settings → General, Users & Teams …)
     ?spring=<chat id>|new                     Spring full screen over the page
   A route with no page opens the default page; one that can't be shown (no permission, a deleted
   record, an unknown page) gives way to the page's default — the address is replaced, not added.

   How it works: each owner of a piece of the place reports it (`routePart`) — App the area,
   branch and page; a record list its open record (`useRouteRecord`); a record's workspace its tab;
   a page its own tab or sub-place (`useRouteParam`, `useRoutedState`); Spring its chat. The
   address is composed from those pieces a moment after they settle (one entry per navigation).
   A piece changed by the person (after a click or a key) adds a history entry; anything else — the
   first load, a redirect, a page making its own default, what follows Back / Forward — replaces
   the current one. Back / Forward (and an address typed in) are read back (`useRouteApply`): each
   owner takes its piece; another CRM branch reloads the page into it (store.jsx reloadInto).
   The last address is kept per browser (BROWSER_KEY `lastRoute`, store.jsx) — opened with no
   route, the app goes there (store.jsx `ROUTE_HASH_AT_LOAD`). Forms, modals and menus aren't
   places. Every new place is told to `ROUTER.watch` (2026-12-04: Spring Everywhere's trail). */

const ROUTE_REC_SLUG = {contacts:'leads', deals:'deals', customers:'customers'};
const ROUTE_PAGE_SLUG = {contacts:'leads', myDay:'my-day', callPerformance:'call-performance'};
const ROUTE_SETTINGS_SLUG = {defaults:'general'};   // Settings → General (its id stays `settings.defaults`)
const routeKebab = (s) => String(s).replace(/[A-Z]/g, c => '-' + c.toLowerCase());
const routeCamel = (s) => String(s).replace(/-([a-z])/g, (m, c) => c.toUpperCase());
const routeDec = (s) => { try { return decodeURIComponent(s); } catch(e){ return s; } };
const routeKeyOf = (map, slug) => Object.keys(map).find(k => map[k] === slug);

// A "#/…" address as a place ({area, branch, page, sub, record, tab, spring}); null for anything else.
function parseRoute(hash){
  const m = /^#\/([^?]*)(?:\?(.*))?$/.exec(hash || '');
  if(!m) return null;
  const seg = m[1].split('/').filter(Boolean).map(routeDec), q = new URLSearchParams(m[2] || '');
  const r = {area:'home', branch:null, page:null, sub:null, record:null, tab:q.get('tab') || null, spring:q.get('spring') || null};
  const [a, ...rest] = seg;
  if(a === 'companies'){ r.area = rest[0] === 'admins' ? 'erpAdmins' : 'companies'; r.tab = null; return r; }
  if(a === 'erp-settings'){ r.area = 'erpSettings'; r.page = 'erpSettings'; r.tab = rest[0] ? 'erp.' + routeCamel(rest[0]) : null; return r; }
  if(a === 'people'){ r.area = 'people'; r.branch = rest[0] || null; r.page = rest[1] ? 'people.' + routeCamel(rest[1]) : null; return r; }
  if(a !== 'crm'){ r.tab = null; r.spring = null; return r; }   // #/home, and anything unknown
  r.area = 'crm'; r.branch = rest[0] || null;
  const [p, x, y] = rest.slice(1);
  if(!p) return r;
  const object = routeKeyOf(ROUTE_REC_SLUG, p);
  if(object){ r.page = object; if(x) r.record = {id:x, mode: y === 'full' ? 'full' : 'panel'}; if(!r.record || r.record.mode !== 'full') r.tab = null; return r; }
  // The old Templates page (two tabs until 2026-12-10) opens the page its tab became.
  if(p === 'settings' && x === 'templates'){ r.page = r.tab === 'quoteTemplates' ? 'settings.quoteTemplates' : 'settings.emailTemplates'; r.tab = null; return r; }
  // The old Navigation page (until 2026-12-21) opens Layout Settings on its Navigation tab.
  if(p === 'settings' && x === 'navigation'){ r.page = 'settings.layouts'; r.tab = 'navigation'; return r; }
  if(p === 'settings'){ r.page = x ? 'settings.' + (routeKeyOf(ROUTE_SETTINGS_SLUG, x) || routeCamel(x)) : 'settings'; return r; }
  if(p === 'reports'){ r.page = ['reports', ...rest.slice(2)].join('.'); return r; }
  r.page = routeKeyOf(ROUTE_PAGE_SLUG, p) || p;
  if(x) r.sub = x;
  return r;
}
// A place as its "#/…" address.
function formatRoute(r){
  const enc = (list) => list.filter(s => s != null && s !== '').map(s => encodeURIComponent(String(s))).join('/');
  const q = new URLSearchParams();
  let path;
  if(!r || r.area === 'home') path = 'home';
  else if(r.area === 'companies') path = 'companies';
  else if(r.area === 'erpAdmins') path = 'companies/admins';
  else if(r.area === 'erpSettings') path = enc(['erp-settings', r.tab && routeKebab(r.tab.replace(/^erp\./, ''))]);
  else if(r.area === 'people') path = enc(['people', r.branch, r.page && routeKebab(r.page.replace(/^people\./, ''))]);
  else {
    const p = r.page, segs = ['crm', r.branch];
    if(p && ROUTE_REC_SLUG[p]){ segs.push(ROUTE_REC_SLUG[p]); if(r.record){ segs.push(r.record.id); if(r.record.mode === 'full') segs.push('full'); } }
    else if(p && (p === 'settings' || p.startsWith('settings.'))){ const s = p.slice(9); segs.push('settings', s && (ROUTE_SETTINGS_SLUG[s] || routeKebab(s))); }
    else if(p && (p === 'reports' || p.startsWith('reports.'))) segs.push(...p.split('.'));
    else if(p) segs.push(ROUTE_PAGE_SLUG[p] || p, r.sub);
    path = enc(segs);
    if(r.tab) q.set('tab', r.tab);
    if(r.spring) q.set('spring', r.spring);
  }
  const qs = q.toString();
  return '#/' + path + (qs ? '?' + qs : '');
}

/* The router: the pieces reported, the address composed from them, Back / Forward read back. */
const ROUTER = (() => {
  const parts = new Map(), subs = new Set(), watchers = new Set();   // watchers: told of every new place (Spring Everywhere's trail)
  const told = (r) => watchers.forEach(f => { try { f(r); } catch(e){} });
  let now = parseRoute(typeof ROUTE_HASH_AT_LOAD === 'string' ? ROUTE_HASH_AT_LOAD : window.location.hash);
  let current = null, timer = null, wantPush = false, started = false, input = 0, inputAtPush = 0;
  // A click or a key: what changes next is the person's navigation (a new entry); without one, a replacement.
  const touch = () => { input++; };
  window.addEventListener('pointerdown', touch, true);
  window.addEventListener('keydown', touch, true);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const compose = () => {
    const app = parts.get('app');
    if(!app) return null;
    const r = {area:app.area, branch:app.branch || null, page:app.page || null, sub:null, record:null, tab:null, spring:null};
    if(r.area === 'people' && parts.get('peopleBranch')) r.branch = parts.get('peopleBranch');
    const param = (name) => { const p = parts.get('param:' + name); return p && p.page === r.page && !p.isDefault && p.value != null ? String(p.value) : null; };
    if(r.area === 'crm' && ROUTE_REC_SLUG[r.page] && parts.get('record:' + r.page)){
      const rec = parts.get('record:' + r.page), t = rec.mode === 'full' && parts.get(`rtab:${r.page}:${rec.id}`);
      r.record = {id:rec.id, mode:rec.mode};
      if(t && !t.isDefault) r.tab = t.value;
    } else if(r.area === 'crm' || r.area === 'erpSettings' || r.area === 'people'){ r.tab = param('tab'); r.sub = param('sub'); }
    const sp = r.area === 'crm' && parts.get('spring');
    if(sp && sp.page === r.page) r.spring = sp.value;
    return r;
  };
  // Keeps the address in this browser's choices (store.jsx BROWSER_KEY) — only that field, so another tab's choices stay.
  const remember = (h) => {
    try { ORG_REGISTRY.lastRoute = h; const ls = window.localStorage, b = JSON.parse(ls.getItem(BROWSER_KEY) || '{}') || {};
      if(b.lastRoute !== h) ls.setItem(BROWSER_KEY, JSON.stringify({...b, lastRoute:h})); } catch(e){}
  };
  const flush = () => {
    timer = null;
    const r = compose(), push = wantPush && started && input > inputAtPush;
    wantPush = false;
    if(!r) return;
    const h = formatRoute(r);
    if(h !== window.location.hash){
      try { window.history[push ? 'pushState' : 'replaceState'](null, '', h); } catch(e){}
      if(push) inputAtPush = input;
    }
    const moved = h !== current;
    started = true; current = h; now = parseRoute(h);
    remember(h);
    if(moved) told(now);
  };
  const schedule = () => { clearTimeout(timer); timer = setTimeout(flush, 60); };
  const set = (key, value, opts) => {
    if(value == null){ if(!parts.has(key)) return; parts.delete(key); }
    else { if(parts.has(key) && same(parts.get(key), value)) return; parts.set(key, value); }
    if(opts && opts.push) wantPush = true;
    schedule();
  };
  // Back / Forward, or an address typed in: every owner takes its piece; what follows replaces.
  const onPop = () => {
    const h = window.location.hash;
    if(h === current) return;
    const r = parseRoute(h);
    if(!r) return;   // a public link (app.jsx reloads into it)
    current = h; now = r; inputAtPush = input; wantPush = false;
    clearTimeout(timer); timer = null;
    subs.forEach(f => { try { f(r); } catch(e){ console.warn('HOF ERP: could not open', h, e); } });
    told(r);
    schedule();
  };
  window.addEventListener('popstate', onPop);
  window.addEventListener('hashchange', onPop);
  return {
    now:() => now,
    set,
    // Removes a piece only while it is still `owner`'s (the next page may have reported it already).
    drop:(key, owner) => { const p = parts.get(key); if(p && (!owner || p.owner === owner)) set(key, null); },
    listen:(f) => { subs.add(f); return () => subs.delete(f); },
    watch:(f) => { watchers.add(f); return () => watchers.delete(f); },   // every place the address takes, the person's or not
    remember,
  };
})();
/* Leaving something not saved (2026-12-25): the screen that holds it says so (`useLeaveGuard(dirty, ask)`
   — the workflow builder), and what moves the person away goes through `leaveAsk(go)`: straight on, or
   asked first, then `go`. A reload or closing the tab asks through the browser. */
let LEAVE_GUARD = null;
const leaveAsk = (go) => { const g = LEAVE_GUARD; if(!g || !g.dirty) return go(); g.ask(() => { LEAVE_GUARD = null; go(); }); };
function useLeaveGuard(dirty, ask){
  const mine = React.useRef({}).current;
  // On a page kept while you're elsewhere (records), only while that page shows.
  const shows = React.useContext(PageVisibleCtx);
  mine.dirty = dirty; mine.ask = ask;
  React.useEffect(() => { if(shows) LEAVE_GUARD = mine; else if(LEAVE_GUARD === mine) LEAVE_GUARD = null; });
  React.useEffect(() => () => { if(LEAVE_GUARD === mine) LEAVE_GUARD = null; }, []);
  React.useEffect(() => { if(!dirty) return; const on = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', on); return () => window.removeEventListener('beforeunload', on); }, [dirty]);
}
const routeNow = () => ROUTER.now();
const routePart = (key, value, opts) => ROUTER.set(key, value, opts);

/* Moving to another CRM branch (store.jsx reloadInto, before the page reloads): the address names
   it — a new entry when the person switched (`push`), else (a redirect) the current one replaced.
   Already there (Back / Forward, a link): nothing to change. */
// A page of the open CRM branch, put in the address right before a reload (the Persona Switcher).
function routeToPage(page){
  const to = formatRoute({area:'crm', branch:ORG_REGISTRY.crmId, page});
  try { window.history.pushState(null, '', to); } catch(e){}
  ROUTER.remember(to);
}
function routeToBranch(crmId, push){
  const h = window.location.hash || '';
  if(h && h !== '#' && !/^#\//.test(h)) return;   // a public link: left alone
  const r = parseRoute(h);
  if(r && r.area === 'crm' && r.branch === crmId) return;
  const to = formatRoute({area:'crm', branch:crmId});
  if(!push && !(r && r.area === 'crm')) return;
  try { window.history[push ? 'pushState' : 'replaceState'](null, '', to); } catch(e){}
  ROUTER.remember(to);
}

// Back / Forward: `fn(route)` for each place read back (the latest `fn` — it may read the render's state).
function useRouteApply(fn){
  const ref = React.useRef(fn); ref.current = fn;
  React.useEffect(() => ROUTER.listen((r) => ref.current(r)), []);
}
// The page a piece of a place belongs to (App: the CRM page, 'erpSettings', the People page).
const RoutePageCtx = React.createContext(null);

/* A page's own piece of its place — `name` 'tab' (?tab=) or 'sub' (a path segment: workflows/all).
   `value`: what it is now; `isDefault`: left out of the address; `apply(v)`: Back / Forward to
   this page with `v` (null when the address has none); `push(prev, next)`: whether a change by
   the person is a new entry (default: every change). */
// `off`: says nothing and takes nothing (a page drawn only for a Preview — Settings → Layout Settings).
function useRouteParam(name, value, {isDefault, apply, push:pushWhen, off} = {}){
  const page = React.useContext(RoutePageCtx);
  const owner = React.useRef('o' + Math.random().toString(36).slice(2)).current;
  const prev = React.useRef(undefined);
  React.useEffect(() => {
    if(off) return;
    const push = prev.current !== undefined && prev.current !== value && (!pushWhen || pushWhen(prev.current, value));
    prev.current = value;
    routePart('param:' + name, {page, value:value == null ? null : value, isDefault:!!isDefault, owner}, {push});
  }, [value, page, !!isDefault]);
  React.useEffect(() => () => { if(!off) ROUTER.drop('param:' + name, owner); }, []);
  useRouteApply((r) => { if(!off && apply && r.page === page) apply(r[name] || null); });
}
// What the address held for this page's `name` when it opened (null when it's another page's).
function useRouteInitial(name){
  const page = React.useContext(RoutePageCtx);
  const ref = React.useRef(undefined);
  if(ref.current === undefined){ const r = routeNow(); ref.current = r && r.page === page && r[name] ? r[name] : null; }
  return ref.current;
}
/* useState for a page's own tab kept in the address: starts from it (when `valid`), else `initial`. */
function useRoutedState(name, initial, valid){
  const ok = (v) => v != null && (!valid || valid(v));
  const start = useRouteInitial(name);
  const [v, setV] = React.useState(() => ok(start) ? start : initial);
  useRouteParam(name, v, {isDefault: v === initial, apply:(x) => setV(ok(x) ? x : initial)});
  return [v, setV];
}

/* A record list's open record (Leads, Deals, Customers): `detail` {id, mode, tab?} and its setter;
   `findId(text)` the record's own id for the address's (undefined when it's gone or not theirs). */
const routeRecordAtLoad = (object, findId) => {
  const r = routeNow();
  if(!r || r.area !== 'crm' || r.page !== object || !r.record) return null;
  const id = findId(r.record.id);
  return id === undefined ? null : {id, mode:r.record.mode, ...(r.record.mode === 'full' && r.tab ? {tab:{id:r.tab, nonce:1}} : {})};
};
function useRouteRecord(object, detail, setDetail, findId){
  const visible = React.useContext(PageVisibleCtx);
  const key = detail ? `${detail.id}|${detail.mode}` : '';
  const prev = React.useRef(undefined);
  React.useEffect(() => {
    const push = visible && prev.current !== undefined && prev.current !== key;
    prev.current = key;
    routePart('record:' + object, detail ? {id:String(detail.id), mode:detail.mode} : null, {push});
  }, [key, visible]);
  const find = React.useRef(findId); find.current = findId;
  useRouteApply((r) => {
    if(r.area !== 'crm' || r.page !== object) return;
    const id = r.record ? find.current(r.record.id) : undefined;
    if(id === undefined) return void setDetail(null);
    const full = r.record.mode === 'full';
    setDetail(d => ({...(d && String(d.id) === String(id) ? d : {}), id, mode:r.record.mode, tab: full ? {id:r.tab || 'overview', nonce:Date.now()} : undefined}));
  });
}
// A record's workspace tab (contactDetail.jsx ContactWorkspace) — in the address on its full page.
function useRouteRecordTab(object, id, tabId){
  const prev = React.useRef(undefined), key = object && id != null ? `rtab:${object}:${id}` : null;
  React.useEffect(() => {
    if(!key) return;
    const push = prev.current !== undefined && prev.current !== tabId;
    prev.current = tabId;
    routePart(key, {value:tabId, isDefault:tabId === 'overview'}, {push});
  }, [key, tabId]);
  React.useEffect(() => () => { if(key) ROUTER.drop(key); }, [key]);
}
// A record's own id for an id read from the address, in `list` (undefined when it isn't there).
const routeFindIn = (list) => (text) => { const x = (list || []).find(r => r && String(r.id) === String(text)); return x ? x.id : undefined; };

Object.assign(window, {leaveAsk, useLeaveGuard, parseRoute, formatRoute, ROUTER, routeNow, routePart, routeToBranch, routeToPage, useRouteApply, RoutePageCtx, useRouteParam, useRouteInitial, useRoutedState,
  routeRecordAtLoad, useRouteRecord, useRouteRecordTab, routeFindIn});
