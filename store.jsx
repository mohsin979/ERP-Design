/* HOF Pulse ERP — Saved state, the Organization and its instances, record IDs and the user directory.

   One store per CRM instance for everything that should survive a reload: records (contacts,
   deals, their activity, Customer Profiles), everything in Settings, the CRM navigation, saved
   views and layout settings (card / panel settings) and the workflow engine's state. Each owner
   keeps its own slice (persistSlice / usePersistedState); every change rewrites the whole store
   at once (one key, one JSON), so slices saved together always belong together. Where it's saved:
   DB below — SQLite through serve.py on localhost, else the browser's localStorage.

   Record IDs come from a counter per object that only goes up and is saved with the store, so an
   ID is never handed out twice — not after a delete, not after a reload.

   Owners (and anyone else a record points at) are stored as user IDs from Users; the directory
   turns an ID back into a name wherever one is shown. */

/* ── Where it's saved (DB) ── on this prototype's own server (serve.py, localhost) everything is
   kept in its SQLite database (data/hof-erp.sqlite) through /api/kv; anywhere else (the hosted
   copy) in the browser's localStorage. One interface, synchronous like localStorage — getItem,
   setItem, removeItem, keys: the server's data is read once when the page loads, every write goes
   out at once in the background, each with a version so an older write arriving late never
   replaces a newer one; `flush()` sends what's still on its way before the page reloads, and
   `fresh(key)` reads one value again (something another tab saved). On its first run with SQLite,
   what this browser had saved comes along (localStorage is left as it was).

   In localStorage a long value is kept packed (packText): a browser allows about 5 million
   characters for everything, and one branch with the sample data is more than that. It's packed
   and unpacked right here, so nothing else knows; a value saved before, unpacked, is read as it is.

   A value saved unchanged isn't written again. Saving can't go wrong silently:
     Another tab — when another tab (or, with SQLite, another browser) saves data this page holds,
       this page's copy is out of date: it stops saving that data (it would overwrite the newer
       one) and the app offers a reload (`hof-erp-stale`). Tabs tell each other through a
       BroadcastChannel; the server answers 409 to a save older than the one it has.
     A failed save (no server, storage full) is tried again until it goes through; the app says
       so (`hof-erp-save-failed`, then `hof-erp-save-ok`).
   A form's inbox, a document's signing inbox and a quote's view inbox take other pages' writes by design, so they're left out of this. */
/* A long text packed into a shorter one, and back: what repeats is written once and pointed at
   (LZ77 over its UTF-8 bytes), then the bytes go 15 bits to a character, all of them plain ones.
   The sample data comes to less than a tenth. A short text stays as it is, and one with half a
   character in it (UTF-8 can't hold that; JSON never has one). */
const PACKED = '\u0001packed1:', PACK_FROM = 20000, PACK_MIN = 6, PACK_BITS = 17;
function packText(text){
  if(text.length < PACK_FROM || /\p{Cs}/u.test(text)) return text;
  const src = new TextEncoder().encode(text), n = src.length;
  let out = new Uint8Array(Math.max(1024, n >> 1)), o = 0;
  const room = (k) => { if(o + k > out.length){ const b = new Uint8Array(Math.max(out.length * 2, o + k)); b.set(out); out = b; } };
  const num = (v) => { while(v > 127){ out[o++] = (v & 127) | 128; v >>>= 7; } out[o++] = v; };
  const seen = new Int32Array(1 << PACK_BITS).fill(-1);
  const hash = (i) => (Math.imul(src[i] | src[i+1] << 8 | src[i+2] << 16 | src[i+3] << 24, 2654435761) ^ Math.imul(src[i+4] | src[i+5] << 8, 1540483477)) >>> (32 - PACK_BITS);
  // One step: the bytes written as they are since `from`, then how many repeat and from how far back (0: none, the end).
  const step = (from, to, len, back) => { room(to - from + 20); num(to - from); out.set(src.subarray(from, to), o); o += to - from; num(len); if(len) num(back); };
  let i = 0, from = 0;
  while(i + PACK_MIN <= n){
    const h = hash(i), at = seen[h]; seen[h] = i;
    let len = 0;
    if(at >= 0) while(i + len < n && src[at + len] === src[i + len]) len++;
    if(len < PACK_MIN){ i++; continue; }
    step(from, i, len, i - at);
    const end = i + len;
    for(let k = i + 1; k < end && k + PACK_MIN <= n; k += 2) seen[hash(k)] = k;
    i = from = end;
  }
  step(from, n, 0);
  const chars = new Uint16Array(Math.ceil(o * 8 / 15));
  let c = 0, bits = 0, held = 0;
  for(let k = 0; k < o; k++){ held = held << 8 | out[k]; bits += 8; if(bits >= 15){ bits -= 15; chars[c++] = (held >>> bits) + 32; held &= (1 << bits) - 1; } }
  if(bits) chars[c++] = (held << (15 - bits)) + 32;
  const parts = [`${PACKED}${n}:${o}:`];
  for(let k = 0; k < c; k += 8192) parts.push(String.fromCharCode.apply(null, chars.subarray(k, Math.min(c, k + 8192))));
  const packed = parts.join('');
  return packed.length < text.length ? packed : text;
}
function unpackText(text){
  if(!text || !text.startsWith(PACKED)) return text;
  const a = text.indexOf(':', PACKED.length), b = text.indexOf(':', a + 1);
  const n = +text.slice(PACKED.length, a), m = +text.slice(a + 1, b), src = new Uint8Array(m), out = new Uint8Array(n);
  for(let k = b + 1, s = 0, bits = 0, held = 0; s < m; k++){ held = held << 15 | (text.charCodeAt(k) - 32); bits += 15; while(bits >= 8 && s < m){ bits -= 8; src[s++] = held >>> bits; held &= (1 << bits) - 1; } }
  let i = 0, o = 0;
  const num = () => { let v = 0, sh = 0, x; do { x = src[i++]; v |= (x & 127) << sh; sh += 7; } while(x & 128); return v; };
  while(i < m){
    const plain = num(); out.set(src.subarray(i, i + plain), o); o += plain; i += plain;
    const len = num(); if(!len) break;
    const at = o - num();
    if(at + len <= o) out.copyWithin(o, at, at + len); else for(let k = 0; k < len; k++) out[o + k] = out[at + k];
    o += len;
  }
  return new TextDecoder().decode(out);
}

const DB = (() => {
  const ls = window.localStorage;
  const http = (method, url, body, async) => { const x = new XMLHttpRequest(); x.open(method, url, async); x.setRequestHeader('Content-Type', 'text/plain;charset=utf-8'); return [x, () => x.send(body == null ? null : body)]; };
  const TAB = Math.random().toString(36).slice(2);
  const own = (k) => !/^(hof-erp-form-inbox|hof-erp-sign-inbox|hof-erp-quote-views|meta:)/.test(k);
  const held = new Set();   // the keys this page read or wrote
  let stale = false, failing = false;
  const emit = (type) => { try { window.dispatchEvent(new Event(type)); } catch(e){} };
  const goStale = () => { if(!stale){ stale = true; emit('hof-erp-stale'); } };
  const failed = () => { if(!failing){ failing = true; emit('hof-erp-save-failed'); } };
  const worked = () => { if(failing){ failing = false; emit('hof-erp-save-ok'); } };
  const frozen = (k) => stale && own(k) && held.has(k);
  const hold = (k) => { if(own(k)) held.add(k); };
  const channel = (() => { try { return new BroadcastChannel('hof-erp-saves'); } catch(e){ return null; } })();
  if(channel) channel.onmessage = (e) => { const m = e.data || {}; if(m.tab !== TAB && held.has(m.key)) goStale(); };
  const announce = (k) => { if(channel && own(k)) try { channel.postMessage({key:k, tab:TAB}); } catch(e){} };
  let cache = null, connections = false;
  try {
    const [x, go] = http('GET', '/api/kv', null, false); go();
    if(x.status === 200 && /json/.test(x.getResponseHeader('Content-Type') || '')) cache = JSON.parse(x.responseText);
    // A server that connects real mailboxes and calendars says so; any other runs the design copy (mocks).
    connections = x.status === 200 && x.getResponseHeader('X-Pulse-Connections') === '1';
  } catch(e){}
  if(!cache){
    const waiting = new Map();   // key → the value still to be written (a failed save tries again)
    // Each long value as it's kept (packed) with its text, so one unchanged isn't unpacked or packed again.
    const known = new Map();
    const read = (k) => { const kept = ls.getItem(k); if(!kept || !kept.startsWith(PACKED)) return kept;
      const x = known.get(k); if(x && x.kept === kept) return x.text;
      const text = unpackText(kept); known.set(k, {kept, text}); return text; };
    const put = (k, text) => { const kept = packText(text); ls.setItem(k, kept); if(kept !== text) known.set(k, {kept, text}); else known.delete(k); };
    const write = (k) => {
      if(!waiting.has(k)) return;
      if(frozen(k)) return void waiting.delete(k);
      try { put(k, waiting.get(k)); waiting.delete(k); worked(); announce(k); }
      catch(e){ failed(); setTimeout(() => write(k), 10000); }
    };
    return {sqlite:false,
      getItem:(k) => { hold(k); return read(k); },
      setItem:(k, v) => { v = String(v); hold(k); if(frozen(k) || (!waiting.has(k) && read(k) === v)) return;
        const again = waiting.has(k); waiting.set(k, v); if(!again) write(k); },
      removeItem:(k) => { if(!frozen(k)){ waiting.delete(k); known.delete(k); ls.removeItem(k); } },
      keys:() => Object.keys(ls), flush(){}, fresh:(k) => read(k), isStale:() => stale};
  }
  const IMPORTED = 'meta:imported-localstorage';
  if(!(IMPORTED in cache)){
    const take = {};
    try { Object.keys(ls).filter(k => /^hof-erp/.test(k) && !(k in cache)).forEach(k => { take[k] = unpackText(ls.getItem(k)); }); } catch(e){}
    take[IMPORTED] = new Date().toISOString();
    try { const [, go] = http('POST', '/api/kv', JSON.stringify(take), false); go(); Object.assign(cache, take); } catch(e){ console.warn('HOF ERP: could not bring saved data into SQLite', e); }
  }
  let ver = Date.now() * 1000;
  const pending = new Map();   // key → the version still on its way
  const send = (method, k, value, sync) => {
    if(frozen(k)) return void pending.delete(k);
    // An inbox (written by other pages by design) goes by the time of the write: the latest one wins,
    // whichever page loaded first; this page's own data by its load-time count (a newer page's save wins).
    const v = own(k) ? ++ver : Date.now() * 1000 + (++ver % 1000); pending.set(k, v);
    const [x, go] = http(method, `/api/kv/${encodeURIComponent(k)}`, value, !sync);
    x.setRequestHeader('X-Ver', String(v));
    const done = () => {
      if(x.status >= 200 && x.status < 300){ if(pending.get(k) === v) pending.delete(k); worked(); announce(k); }
      // 409: the server has a newer save from elsewhere — unless this page's own newer save is on its way.
      else if(x.status === 409){ if(pending.get(k) === v){ pending.delete(k); if(own(k)) goStale(); } }
      else { failed(); if(!sync) setTimeout(() => { if(pending.get(k) === v){ if(k in cache) send('PUT', k, cache[k]); else send('DELETE', k, null); } }, 5000); }
    };
    if(!sync) x.onloadend = done;
    go();
    if(sync) done();
  };
  return {
    sqlite:true, connections,
    getItem:(k) => { hold(k); return Object.prototype.hasOwnProperty.call(cache, k) ? cache[k] : null; },
    setItem:(k, v) => { v = String(v); hold(k); if(frozen(k) || cache[k] === v) return; cache[k] = v; send('PUT', k, v); },
    removeItem:(k) => { if(frozen(k) || !(k in cache)) return; delete cache[k]; send('DELETE', k, null); },
    keys:() => Object.keys(cache),
    isStale:() => stale,   // another tab saved data this page holds (see above)
    // Before a reload: anything not confirmed yet goes again, and waits.
    flush:() => { [...pending.keys()].forEach(k => { try { if(k in cache) send('PUT', k, cache[k], true); else send('DELETE', k, null, true); } catch(e){} }); },
    fresh:(k) => { try { const [x, go] = http('GET', `/api/kv/${encodeURIComponent(k)}`, null, false); go();
      if(x.status === 200){ cache[k] = x.responseText; return cache[k]; } if(x.status === 204 || x.status === 404){ delete cache[k]; return null; } } catch(e){} return Object.prototype.hasOwnProperty.call(cache, k) ? cache[k] : null; },
  };
})();

/* ── The Organization ── one Organization (HOF Global) with module instances: the CRM instances
   (Migration, Pack, Redberry Consultancy — each with a CRM store of its own, everything below) and
   the People instances (Pakistan, Dubai — each with its own employees). The registry (ORG_KEY) is
   what they share:
     org     — its name and logo (the ERP's own mark — white label) and its brand: the brand of
               every CRM branch without one of its own;
     crm     — the CRM branches (instances) [{id, name, sample, template, brand, createdAt}]: `sample`
               the one with the sample data (Migration), `template` a CRM setup to start from
               (Redberry Consultancy: WORKSPACE_TEMPLATES, workspaces.jsx); any other starts empty,
               with the standard record types. `brand` (decided 2026-11-11): the branch's own brand
               (CRM → Settings → Brand: the company logo, colours, email signature and letterhead —
               its quotations, documents and emails); without one, the Organization's, until its
               Brand is first saved (Redberry Consultancy starts with its own);
     people  — the People branches [{id, name, createdAt}];
     branches — the other modules' branches, by module id ({accounting:[{id, name, createdAt}], …}):
               Accounting, Analytics and Complience start with one (HOF Global), Academy with the
               CRM's three (DEFAULT_MODULE_BRANCHES — a module with nothing saved takes its default);
               nothing reads them yet but ERP Settings → Branches;
     users   — one identity per person: {id, name, email, role, peopleId, peopleAccess, crm,
               branches} — their
               Organization role (ORG_ROLES: Super Admin — ERP Settings, users and instances — or
               Member), the one People instance they belong to, a Super Admin's People instances,
               the CRM instances they can open, and their branches of the other modules (by
               module id). What they are in a CRM instance (preset, seat, team, permissions) is in
               that instance's store: its Users & Teams.
   Which CRM and People branches are open, who is signed in (mocked email sign-in,
   workspaces.jsx), the accounts offered at sign-in and each person's time zone (profile menu)
   are this browser's own (BROWSER_KEY,
   localStorage — with SQLite every browser and tab reads one registry). */
const ORG_KEY = 'hof-erp-org-v1';
const BROWSER_KEY = 'hof-erp-browser-v1';
// `openCrm`: the page starts in the CRM (a switch from inside it).
// Each person's time zone (`timeZones`, by email) is the Organization's since 2026-12-23, so it follows them to any computer; what a browser kept before moves over once.
// `lastRoute`: the address this browser was last on (router.jsx) — where a new tab opens.
const BROWSER_FIELDS = ['crmId', 'peopleId', 'openCrm', 'session', 'accounts', 'lastRoute'];
const browserState = (() => { try { return JSON.parse(window.localStorage.getItem(BROWSER_KEY) || 'null'); } catch(e){ return null; } })();
/* The place to open (router.jsx, 2026-11-30): the address's "#/…" route; with no hash at all, the
   last one this browser was on; a public link (#f~ #s~ #q~) has none. A CRM or People route names
   the branch to load — it wins over the branch this browser had open. */
const ROUTE_HASH_AT_LOAD = (() => { const h = window.location.hash || ''; if(/^#\//.test(h)) return h; if(h && h !== '#') return null;
  const last = browserState && browserState.lastRoute; return typeof last === 'string' && /^#\//.test(last) ? last : null; })();
const routeBranchAtLoad = (area) => { const m = new RegExp('^#/' + area + '/([^/?]+)').exec(ROUTE_HASH_AT_LOAD || ''); try { return m ? decodeURIComponent(m[1]) : null; } catch(e){ return null; } };
const DEFAULT_BRAND = () => ({primary:'#15141B', secondary:'#FF0004'});
// HOF's brand colours: black primary, blue secondary.
const HOF_BRAND = () => ({primary:'#000000', secondary:'#1869EC'});
const CRM_MIGRATION = 'crm-migration', CRM_PARTNERS = 'crm-partners', CRM_PACK = 'crm-pack';
const PEOPLE_PAKISTAN = 'people-pakistan', PEOPLE_DUBAI = 'people-dubai';
/* Redberry Consultancy's brand (was the Partners branch, renamed 2026-11-11): its logo, red and
   blue, and its letterhead (the ITIN is a sample). */
const REDBERRY_BRAND = () => ({logo:'assets/brand/redberry-logo.png', colors:{primary:'#C9363E', secondary:'#3C7DC0'},
  letterhead:{companyName:'Red Berry Consultancy LLC', address:'1408, Opal Tower, Burj Khalifa Blvd\nBusiness Bay, Dubai, UAE', additional:'ITIN: 100-4521-7863-003',
    phone:'+971-52 82 61877', email:'info@redberryaccountservices.com', website:'www.redberryaccounting.com', footer:'Accounting, Audit & Tax Consultancy'}});
const ORG_ROLES = ['Super Admin', 'Member'];
const DEFAULT_ORG = () => ({id:'hof-global', name:'HOF Global', logo:null, brand:{logo:null, colors:HOF_BRAND()}});
const DEFAULT_CRM_INSTANCES = () => [
  {id:CRM_MIGRATION, name:'Migration', sample:true, createdAt:'2026-08-01'},
  {id:CRM_PACK,      name:'Pack',      createdAt:'2026-11-09'},
  {id:CRM_PARTNERS,  name:'Redberry Consultancy', template:'accounting', brand:REDBERRY_BRAND(), createdAt:'2026-11-06'},
];
const DEFAULT_PEOPLE_INSTANCES = () => [{id:PEOPLE_PAKISTAN, name:'Pakistan', createdAt:'2026-11-09'}, {id:PEOPLE_DUBAI, name:'Dubai', createdAt:'2026-11-09'}];
/* The other modules' branches at first: one company-wide branch each, named after the
   Organization (confirmed 2026-11-10), Academy the CRM's three. */
const DEFAULT_MODULE_BRANCHES = () => ({
  accounting:[{id:'accounting-hof-global', name:'HOF Global', createdAt:'2026-11-10'}],
  analytics: [{id:'analytics-hof-global',  name:'HOF Global', createdAt:'2026-11-10'}],
  academy:   [{id:'academy-migration', name:'Migration', createdAt:'2026-11-10'}, {id:'academy-pack', name:'Pack', createdAt:'2026-11-10'}, {id:'academy-partners', name:'Partners', createdAt:'2026-11-10'}],
  complience:[{id:'complience-hof-global', name:'HOF Global', createdAt:'2026-11-10'}],
});
// Who is there at first: the Super Admin, in Pakistan with both People branches and every CRM (Migration's sample users join when its CRM first opens — syncOrgUsers, workspaces.jsx).
const DEFAULT_ORG_USERS = () => [{id:'waleed-bin-zaman', name:'Waleed bin Zaman', email:'waleed.binzaman@hof-global.com', role:'Super Admin',
  peopleId:PEOPLE_PAKISTAN, peopleAccess:[PEOPLE_PAKISTAN, PEOPLE_DUBAI], crm:[CRM_MIGRATION, CRM_PACK, CRM_PARTNERS]}];
// A CRM branch's store, and a People branch's employees.
const crmStoreKey = (crmId) => `hof-erp-crm:${crmId}`;
const peopleStoreKey = (peopleId) => `hof-erp-people:${peopleId}`;
// A saved JSON value (other instances' stores, People), and saving one.
const readStore = (key) => { try { const raw = DB.getItem(key); return raw ? JSON.parse(raw) : null; } catch(e){ return null; } };
const writeStore = (key, value) => DB.setItem(key, JSON.stringify(value));

/* Saved before the Organization (hof-erp-workspaces-v1: five organizations — HOF Global, HOF
   Migration, HOF Migration Dubai, HOF Pack, HOF Partners — and module linkage groups sharing a
   module's data between them): HOF Migration's CRM (its group's store when linked) becomes the
   Migration branch's, HOF Partners' the Partners branch's; HOF Migration's People become
   Pakistan's (each person once); every user starts in Pakistan as the Organization's Super Admin
   with both People branches and every CRM branch (for now everyone is — workspaces.jsx
   EVERYONE_SUPER_ADMIN); HOF Migration's brand becomes the Organization's. The other
   organizations' stores (empty) and the old keys go. The browser's open organization becomes its
   CRM instance (LEGACY_CRM_OF — public form links from before open the same way, forms.jsx). */
const LEGACY_WORKSPACES_KEY = 'hof-erp-workspaces-v1';
const LEGACY_CRM_OF = {'ws-hof-migration':CRM_MIGRATION, 'ws-hof-migration-dubai':CRM_MIGRATION, 'ws-hof-global':CRM_MIGRATION, 'ws-accounting':CRM_PARTNERS, 'ws-hof-pack':CRM_PACK};
function migrateWorkspacesToOrg(){
  const old = readStore(LEGACY_WORKSPACES_KEY);
  if(!old) return null;
  const groupOf = (mod, ws) => ((((old.modules || {})[mod] || {}).groups) || []).find(g => (g.orgs || []).includes(ws)) || null;
  const ownKey = (ws) => ws === 'ws-hof-migration' ? 'hof-erp-store-v2' : `hof-erp-store-v2:${ws}`;
  const crmKey = (ws) => { const g = groupOf('crm', ws); return g ? `hof-erp-space:crm:${g.id}` : ownKey(ws); };
  // Each store moves (not copied: the browser's storage may not hold two of the largest).
  const move = (from, to) => { const v = DB.getItem(from); if(v == null) return; DB.removeItem(from); DB.setItem(to, v); };
  move(crmKey('ws-hof-migration'), crmStoreKey(CRM_MIGRATION));
  move(crmKey('ws-accounting'), crmStoreKey(CRM_PARTNERS));
  const pg = groupOf('people', 'ws-hof-migration');
  const peopleRaw = readStore(pg ? `hof-erp-space:people:${pg.id}` : 'hof-erp-space:people:org:ws-hof-migration') || (((readStore(ownKey('ws-hof-migration')) || {}).settings || {}).people) || [];
  const seen = new Set(), people = [];
  peopleRaw.forEach(p => { const em = String(p.email || '').toLowerCase(); if(!p || seen.has(em)) return; seen.add(em); const {org, ...x} = p; people.push({...x, id:String(x.id).split('--')[0], peopleId:PEOPLE_PAKISTAN}); });
  writeStore(peopleStoreKey(PEOPLE_PAKISTAN), people);
  const users = (old.users || []).map(u => ({id:u.id, name:u.name, email:u.email, role:'Super Admin', peopleId:PEOPLE_PAKISTAN, peopleAccess:[PEOPLE_PAKISTAN, PEOPLE_DUBAI], crm:[CRM_MIGRATION, CRM_PACK, CRM_PARTNERS]}));
  const mig = (old.workspaces || []).find(w => w.id === 'ws-hof-migration') || {};
  const brand = {logo:mig.logo || null, colors:mig.colors || HOF_BRAND(), ...Object.fromEntries(['palette', 'signature', 'letterhead'].filter(k => mig[k]).map(k => [k, mig[k]]))};
  // Responses left for an organization's forms go to its CRM instance's inbox (forms.jsx).
  Object.entries(LEGACY_CRM_OF).forEach(([ws, crmId]) => { const k = `hof-erp-form-inbox:${ws}`, v = readStore(k); if(v == null) return;
    writeStore(`hof-erp-form-inbox:${crmId}`, [...(readStore(`hof-erp-form-inbox:${crmId}`) || []), ...(Array.isArray(v) ? v : [])]); DB.removeItem(k); });
  DB.keys().filter(k => k === LEGACY_WORKSPACES_KEY || /^hof-erp-store-v2(:|$)|^hof-erp-space:|^hof-erp-people-shared-v1$/.test(k)).forEach(k => DB.removeItem(k));
  return {org:{...DEFAULT_ORG(), brand}, crm:DEFAULT_CRM_INSTANCES(), people:DEFAULT_PEOPLE_INSTANCES(), users, browser:{activeId:old.activeId, session:old.session, accounts:old.accounts}};
}
const ORG_LAYOUT = 1;
const ORG_REGISTRY = (() => {
  let r = readStore(ORG_KEY), legacy = null;
  if(!r){ const m = migrateWorkspacesToOrg(); if(m){ ({browser:legacy, ...r} = m); } }
  // The Partners branch is Redberry Consultancy, with its own brand (once: a branch still named Partners, without a brand).
  const renamed = (list) => list.map(c => c.id === CRM_PARTNERS && c.name === 'Partners' && !c.brand ? {...c, name:'Redberry Consultancy', brand:REDBERRY_BRAND()} : c);
  const reg = {org:{...DEFAULT_ORG(), ...((r && r.org) || {})}, crm: r && Array.isArray(r.crm) && r.crm.length ? renamed(r.crm) : DEFAULT_CRM_INSTANCES(),
    people: r && Array.isArray(r.people) && r.people.length ? r.people : DEFAULT_PEOPLE_INSTANCES(), branches:{...DEFAULT_MODULE_BRANCHES(), ...((r && r.branches) || {})}, users:(r && r.users) || DEFAULT_ORG_USERS(),
    erpAdmins:(r && r.erpAdmins) || [], layout:ORG_LAYOUT};   // the ERP Admins invited (workspaces.jsx ERP_ADMIN)
  const b = browserState || legacy || {}, crmOf = (id) => reg.crm.some(c => c.id === id) ? id : reg.crm.some(c => c.id === LEGACY_CRM_OF[id]) ? LEGACY_CRM_OF[id] : null;
  const routeCrm = reg.crm.some(c => c.id === routeBranchAtLoad('crm')) ? routeBranchAtLoad('crm') : null, routePeople = routeBranchAtLoad('people');
  const crmId = routeCrm || crmOf(b.crmId) || crmOf(b.activeId) || reg.crm[0].id;
  const peopleId = reg.people.some(p => p.id === routePeople) ? routePeople : reg.people.some(p => p.id === b.peopleId) ? b.peopleId : reg.people[0].id;   // the open People branch
  const out = {...reg, crmId, peopleId, openCrm:!!b.openCrm, session:b.session || null, accounts:b.accounts || [], timeZones:{...(b.timeZones || {}), ...((r && r.timeZones) || {})}, lastRoute:b.lastRoute || null};
  // Migrated, renamed (or nothing saved yet): saved now, so every browser and tab reads the same.
  if(!readStore(ORG_KEY) || (r && Array.isArray(r.crm) && JSON.stringify(r.crm) !== JSON.stringify(reg.crm)) || Object.keys(b.timeZones || {}).some(k => !((r && r.timeZones) || {})[k])){ try { DB.setItem(ORG_KEY, JSON.stringify(Object.fromEntries(Object.entries(out).filter(([k]) => !BROWSER_FIELDS.includes(k))))); DB.flush(); } catch(e){ console.warn('HOF ERP: could not save the organization', e); } }
  return out;
})();
const ACTIVE_CRM = ORG_REGISTRY.crm.find(c => c.id === ORG_REGISTRY.crmId) || ORG_REGISTRY.crm[0];
/* Act As (2026-12-01, Mohsin — the Compliance preset's permission, usersTeams.jsx actAsCan): this
   browser's session is another user's, opened by `actingAs` {id, name, email, preset} — who is acting.
   A full stand-in: the CRM reads as that user, with their permissions and their own settings. What's
   recorded shows as theirs with the actor's preset in brackets — "Ali Noor (Compliance)" (actorName;
   app.jsx stamps activities and replies). Exit (the header's chip) signs the actor back in. */
const ACTING_AS = (ORG_REGISTRY.session && ORG_REGISTRY.session.actingAs) || null;
const actorName = () => ACTING_AS ? `${CURRENT_USER.name} (${ACTING_AS.preset || 'Compliance'})` : CURRENT_USER.name;
const settingsRouteOf = (crmId) => `#/crm/${crmId}/settings/users-teams?tab=users`;
function startActingAs(user, actor){
  if(!user || !user.email || !actor || ACTING_AS) return;
  reloadInto({session:{email:user.email, signedInAt:Date.now(), actingAs:{id:actor.id, name:actor.name, email:actor.email, preset:actor.preset || ''}}, openCrm:true});
}
function stopActingAs(){
  if(!ACTING_AS) return;
  try { history.replaceState(null, '', settingsRouteOf(ORG_REGISTRY.crmId)); } catch(e){}
  reloadInto({session:{email:ACTING_AS.email, signedInAt:Date.now()}, openCrm:true});
}
// The open CRM branch's template (its CRM setup when it starts), if it was made from one.
const CRM_TEMPLATE = ACTIVE_CRM.template || null;
/* This browser's choices (BROWSER_KEY) in its localStorage; false when they couldn't be saved.
   With SQLite (localhost), what the browser kept in localStorage before (brought into SQLite once,
   never read again) can leave no room: when a save fails it's cleared and the save tried again.
   Elsewhere (the hosted copy) localStorage is where the data lives, so it's left as it is. */
function saveBrowserState(){
  const ls = window.localStorage, value = JSON.stringify(Object.fromEntries(BROWSER_FIELDS.map(k => [k, ORG_REGISTRY[k]])));
  try { ls.setItem(BROWSER_KEY, value); return true; }
  catch(e){
    if(DB.sqlite){ try { Object.keys(ls).filter(k => /^hof-erp/.test(k) && k !== BROWSER_KEY).forEach(k => ls.removeItem(k)); ls.setItem(BROWSER_KEY, value); return true; } catch(e2){} }
    console.warn('HOF ERP: could not save this browser’s choices', e);
    return false;
  }
}
// Returns whether this browser's choices were saved (sign-in checks it).
function saveOrgRegistry(patch){
  Object.assign(ORG_REGISTRY, patch);
  const saved = saveBrowserState();
  try { DB.setItem(ORG_KEY, JSON.stringify(Object.fromEntries(Object.entries(ORG_REGISTRY).filter(([k]) => !BROWSER_FIELDS.includes(k))))); } catch(e){ console.warn('HOF ERP: could not save the organization', e); }
  return saved;
}
// Opening another CRM branch (or signing in or out) loads its own store: the page starts over.
// Another branch: the address names it first (router.jsx routeToBranch — a history entry when the person switched).
function reloadInto(patch){ if(appStoreTimer) writeAppStore(); saveOrgRegistry(patch);
  if(patch && patch.crmId && typeof routeToBranch === 'function') routeToBranch(patch.crmId, !!patch.openCrm);
  DB.flush(); window.location.reload(); }
// The open CRM branch's brand (CRM → Settings → Brand; without its own, the Organization's), its colours filled in — quotations, documents, emails.
const crmBrandOf = (crmId) => { const c = ORG_REGISTRY.crm.find(x => x.id === crmId); return (c && c.brand) || ORG_REGISTRY.org.brand || {}; };
const orgBrand = () => { const b = crmBrandOf(ORG_REGISTRY.crmId); return {...b, name:ORG_REGISTRY.org.name, colors:{...DEFAULT_BRAND(), ...(b.colors || {})}}; };
const APP_STORE_KEY = crmStoreKey(ACTIVE_CRM.id);
// Dates are saved as ISO strings (JSON) and come back as Dates.
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const APP_SAVED = (() => {
  try {
    const raw = DB.getItem(APP_STORE_KEY);
    return raw ? JSON.parse(raw, (k, v) => typeof v === 'string' && ISO_DATE_RE.test(v) ? new Date(v) : v) : null;
  } catch(e){ return null; }
})();
/* A person renamed (2026-12-10, Mohsin: "everywhere, past too" — usersTeams.jsx renameUser): this
   branch's users take the Organization's name for them (by email), and wherever their old name was
   written as a person — who did it, who a task is for, who organised, an owner change's from and to,
   a colleague on Cc — it becomes the new one, in every slice, before anything reads them. A record's
   own name is never touched; nor are sentences (a notification's text). Saved at once. */
const RENAMED_PERSON_FIELDS = new Set(['by', 'assignee', 'organizer', 'host', 'from', 'to', 'cc', 'bcc', 'attendees', 'pointOfContact', 'createdBy', 'savedBy',
  'recordedBy', 'reversedBy', 'connectedBy', 'ownerSetBy', 'ownerAssignedBy']);
const RENAMED_AT_LOAD = (() => {
  const s = APP_SAVED && APP_SAVED.settings;
  if(!s || !Array.isArray(s.users)) return false;
  const mail = (x) => String((x && x.email) || '').toLowerCase();
  const org = new Map(((ORG_REGISTRY && ORG_REGISTRY.users) || []).filter(u => mail(u)).map(u => [mail(u), u]));
  const names = {};
  s.users.forEach(u => { const o = org.get(mail(u)); if(o && o.name && u.name && o.name !== u.name){ names[u.name] = o.name; u.name = o.name; } });
  if(!Object.keys(names).length) return false;
  (s.people || []).forEach(e => { const o = org.get(mail(e)); if(o && o.name && names[e.name] === o.name) e.name = o.name; });
  const renamed = (v) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(names, v) ? names[v] : v;
  const walk = (o) => {
    if(!o || typeof o !== 'object' || o instanceof Date) return;
    if(Array.isArray(o)){ o.forEach(walk); return; }
    Object.keys(o).forEach(k => { const v = o[k];
      if(RENAMED_PERSON_FIELDS.has(k)){
        if(typeof v === 'string'){ o[k] = renamed(v); return; }
        if(Array.isArray(v)){ o[k] = v.map(renamed); o[k].forEach(walk); return; }
      }
      walk(v); });
  };
  Object.keys(APP_SAVED).forEach(k => walk(APP_SAVED[k]));
  return true;
})();
const appStore = {...(APP_SAVED || {})};
let appStoreTimer = null, appStoreCleared = false;
// What was last saved (without its time): a store saved unchanged isn't written again — one renamed at load is written.
let appStoreBody = APP_SAVED && !RENAMED_AT_LOAD ? JSON.stringify({...appStore, version:2}) : null;
function writeAppStore(){
  clearTimeout(appStoreTimer); appStoreTimer = null;
  if(appStoreCleared) return;
  const body = JSON.stringify({...appStore, version:2});
  if(body === appStoreBody) return;
  appStoreBody = body;
  try { DB.setItem(APP_STORE_KEY, JSON.stringify({...appStore, version:2, savedAt:Date.now()})); }
  catch(e){ console.warn('HOF ERP: could not save', e); }
}
function persistSlice(name, value){
  appStore[name] = value;
  if(!appStoreTimer) appStoreTimer = setTimeout(writeAppStore, 120);
}
if(RENAMED_AT_LOAD) appStoreTimer = setTimeout(writeAppStore, 120);
// Anything not yet written goes out before the page closes.
window.addEventListener('beforeunload', () => { if(appStoreTimer) writeAppStore(); });
// Stop saving (before the page reloads into a store rewritten outside the app).
function freezeAppStore(){ if(appStoreTimer) writeAppStore(); appStoreCleared = true; DB.flush(); }
// Start over with the sample data (testing): forget the saved store, and don't save it back.
function resetAppStore(){ appStoreCleared = true; try { DB.removeItem(APP_STORE_KEY); if(ACTIVE_CRM.sample) DB.removeItem('hof-erp-workflow-engine-v1'); } catch(e){} }
const savedSlice = (name) => APP_SAVED && Object.prototype.hasOwnProperty.call(APP_SAVED, name) ? APP_SAVED[name] : undefined;
/* useState that's saved: starts from the saved slice when there is one (else `init`), and saves
   every change. `name` is the slice — one per piece of state. */
// `adapt` (optional): applied to the value it starts from — saved or initial (e.g. sample records added once).
// `pack` (optional): the form it's saved in (`adapt` reads it back).
/* The slice as it is now — what this session last saved, else what was loaded. A screen opened
   again starts from it (it read what was loaded, so a change made since was lost on its return). */
const liveSlice = (name) => Object.prototype.hasOwnProperty.call(appStore, name) ? appStore[name] : undefined;
/* Two screens holding the same slice stay in step (2026-12-21): a change one makes reaches the
   other at once — Settings → Layout Settings and a list's own page share its views and its side
   panel layout. `SLICE_PEERS[name]`: who holds it now. */
const SLICE_PEERS = {};
const slicePeers = (name) => SLICE_PEERS[name] || (SLICE_PEERS[name] = new Set());
function useSlicePeer(name, v, setV){
  const self = React.useRef(null), now = React.useRef(v), got = React.useRef(undefined);
  now.current = v;
  if(!self.current) self.current = (x) => { if(x === now.current) return; got.current = x; setV(x); };
  React.useEffect(() => { const set = slicePeers(name); set.add(self.current); return () => set.delete(self.current); }, [name]);
  // Tells the others of a change of its own (not one it was told, and not what it started from).
  return (x) => { if(x === got.current) return; slicePeers(name).forEach(f => f !== self.current && f(x)); };
}
function usePersistedState(name, init, adapt, pack){
  const [v, setV] = React.useState(() => { const s = liveSlice(name); const v0 = s !== undefined ? s : (typeof init === 'function' ? init() : init); return adapt ? adapt(v0) : v0; });
  const tell = useSlicePeer(name, v, setV), started = React.useRef(false);
  React.useEffect(() => { persistSlice(name, pack ? pack(v) : v);
    if(started.current) tell(v); started.current = true; }, [v]);
  return [v, setV];
}
/* A saved slice read and changed from another screen than its owner's (Settings → Layout Settings):
   nothing is written until it's changed, and the owner's screen, if open, takes the change. */
function useSlice(name){
  const [v, setV] = React.useState(() => liveSlice(name));
  const tell = useSlicePeer(name, v, setV);
  const set = (fn) => setV(cur => { const next = typeof fn === 'function' ? fn(cur) : fn; persistSlice(name, next); setTimeout(() => tell(next)); return next; });
  return [v, set];
}

/* ── Record IDs ── `floor`: the lowest ID still free (from the records that exist), so the counter
   never starts below an ID already in use. Contacts are numbered (1, 2, …); other objects are
   "<prefix>-<n>". */
const RECORD_ID_PREFIX = {deals:'deal', customers:'cust'};
function ensureIdFloor(object, floor){
  const ids = appStore.ids || {};
  if((ids[object] || 0) >= floor) return;
  persistSlice('ids', {...ids, [object]:floor});
}
function newRecordId(object){
  const ids = appStore.ids || {};
  const n = ids[object] || 1;
  persistSlice('ids', {...ids, [object]:n + 1});
  return RECORD_ID_PREFIX[object] ? `${RECORD_ID_PREFIX[object]}-${n}` : n;
}
// The number the next newRecordId(object) gives, without taking it (a preview).
const peekRecordId = (object) => (appStore.ids || {})[object] || 1;
// The next free number after the records' own IDs (numbers, or "<prefix>-<n>").
const idFloorOf = (records) => records.reduce((mx, r) => {
  const n = typeof r.id === 'number' ? r.id : Number(String(r.id).split('-').pop());
  return Number.isFinite(n) && n < 1e9 ? Math.max(mx, n) : mx;   // timestamp IDs from older saves don't move the counter
}, 0) + 1;

/* ── User directory ── App registers Users on every render; records hold user IDs. */
let USER_DIRECTORY = [];
const setUserDirectory = (users) => { USER_DIRECTORY = users || []; };
// The name for a stored user reference (an ID; older data may hold a name — shown as it is).
const userLabel = (v) => { if(!v) return ''; const u = USER_DIRECTORY.find(x => x.id === v); return u ? u.name : String(v); };
/* A person as every person picker lists them (2026-12-21, Mohsin: "designation along with the name
   of the person and their email … everywhere"): the name, and under it "<Designation> · <email>".
   Designation is the user property only (Settings → Users & Teams) — never their Permission Preset
   (Mohsin: "We need to show designation with the user"); without one, the email alone. Read by
   shared.jsx Dropdown and propertyTypes.jsx MultiSelectMenu for any option that is a person, and by
   the hand-built lists. */
const userDesignation = (u) => { const d = u && u.profile && u.profile.designation; return d ? String(d).trim() : ''; };
const userSubLine = (u) => u ? [userDesignation(u), u.email].filter(Boolean).join(' · ') : '';
// The user an option stands for: its value is their ID ("user:<id>" too), or their name with the name as its label ("Arwa Zafar (Owner)" too).
const optionUser = (o) => { if(!o || o.value == null || o.value === '') return null;
  const v = String(o.value), id = v.startsWith('user:') ? v.slice(5) : v, label = String(o.label);
  return USER_DIRECTORY.find(u => u.id === id) || ((label === v || label.startsWith(`${v} (`)) && USER_DIRECTORY.find(u => u.name === v)) || null; };
// An option with its person's line added (and found by their designation and email); any other option as it is.
const withPersonLine = (o) => { if(!o || typeof o !== 'object' || o.sub || o.header) return o; const u = optionUser(o); if(!u) return o;
  return {...o, sub:userSubLine(u), search:[o.search, u.email, userDesignation(u)].filter(Boolean).join(' ')}; };
/* ── Team directory ── App registers Teams alongside Users. Filtering by a person can be by a team
   too (2026-11-18): a person filter lists the teams above the people, as values "team:<id>"; a team
   stands for its members — their IDs and names, as person values are held either way. */
let TEAM_DIRECTORY = [];
const setTeamDirectory = (teams) => { TEAM_DIRECTORY = teams || []; };
const TEAM_VALUE = 'team:';
const isTeamValue = (v) => typeof v === 'string' && v.startsWith(TEAM_VALUE);
const teamValueMembers = (v) => { const id = String(v).slice(TEAM_VALUE.length); return USER_DIRECTORY.filter(u => !u.deleted && u.teamId === id).flatMap(u => [u.id, u.name]); };
const expandTeamValues = (list) => (list || []).flatMap(v => isTeamValue(v) ? teamValueMembers(v) : [v]);
const teamFilterOptions = () => TEAM_DIRECTORY.map(t => ({value:TEAM_VALUE + t.id, label:t.name, section:'Teams'}));
const isPeopleValues = (values) => (values || []).some(v => USER_DIRECTORY.some(u => u.name === (v && v.value !== undefined ? v.value : v) || u.id === (v && v.value !== undefined ? v.value : v)));
// A user reference as an ID: an ID stays, a name is looked up, anything else is no user.
const userIdOf = (v, users = USER_DIRECTORY) => { if(!v) return ''; if(users.some(u => u.id === v)) return v; const u = users.find(x => x.name === v); return u ? u.id : ''; };

Object.assign(window, {DB, BROWSER_KEY, ROUTE_HASH_AT_LOAD, crmStoreKey, peopleStoreKey, readStore, writeStore, APP_STORE_KEY, freezeAppStore, CRM_TEMPLATE, ORG_REGISTRY, ACTIVE_CRM, ORG_ROLES, CRM_MIGRATION, CRM_PARTNERS, CRM_PACK, PEOPLE_PAKISTAN, PEOPLE_DUBAI, LEGACY_CRM_OF,
  DEFAULT_BRAND, HOF_BRAND, saveOrgRegistry, reloadInto, orgBrand, APP_SAVED, persistSlice, usePersistedState, useSlice, liveSlice, savedSlice, resetAppStore, newRecordId, peekRecordId, ensureIdFloor, idFloorOf, setUserDirectory, setTeamDirectory, isTeamValue, teamValueMembers, expandTeamValues, teamFilterOptions, isPeopleValues, userLabel, userIdOf, userDesignation, userSubLine, optionUser, withPersonLine, writeAppStore});
