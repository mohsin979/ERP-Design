/* HOF Pulse ERP — Settings History (2026-11-26, Mohsin): every Settings & Administration change —
   when, by whom, what, before → after — in one list (Settings → CRM Settings → Settings History),
   seen with View Settings History (Edit Permissions → Settings & Administration → Settings History).
   Commission History (Settings → Commission) is this list's Commission rows.

   How it's kept: App watches the CRM's settings data and the branch's navigation
   (useSettingsHistoryWatch) and, whenever a watched part changes, keeps what changed as an entry
   ({id, at, by, byId, area, changes:[{what, before, after}]}) in the `settingsHistory` slice; the
   Brand (kept on the Organization) reports its own changes (logSettingsChange, workspaces.jsx
   updateBrand). Not logged: what the CRM sets up on its own as it loads, a part being filled for
   the first time, and personal settings (a signature, one's own notification cells, one's own
   connections) — those have the person's own history on each Settings → Tools page (settings.jsx
   ToolHistoryTable). Lists are compared item by item (added, removed, each field changed); a change
   inside an object is named by its path, with people's, teams' and pipelines' ids read as names. */

// The parts of the settings data watched, by the area they belong to.
// (`company`, the company's connections, left on 2026-11-30: Settings → Tools is one's own, not logged.)
const SH_AREAS = {defaults:'General', taskDefaults:'General', officeMeetings:'General',
  objects:'Records', associations:'Records', properties:'Properties', pipelines:'Pipelines', users:'Users', teams:'Teams', seats:'Seats',
  presets:'Permission Presets', notificationPresets:'Notification Presets', goals:'Goals', commission:'Commission', metaAds:'Ads'};
const SH_SKIP_FIELDS = ['signature', 'notifOverrides', 'invitedAt', 'photo', 'lastSeen', 'lastActive'];
const shName = (x) => (x && (x.name || x.label || x.email || x.number || x.id)) || '';
const shLabel = (k) => String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
const shClip = (t) => t.length > 90 ? `${t.slice(0, 89)}…` : t;
const shText = (v) => v == null || v === '' ? '—' : typeof v === 'boolean' ? (v ? 'On' : 'Off')
  : Array.isArray(v) ? (!v.length ? '—' : v.every(x => x == null || typeof x !== 'object') ? shClip(v.join(', '))
    : shClip(v.map(o => o && (o.name || o.label) ? shName(o) : Object.entries(o || {}).map(([k, x]) => `${shLabel(k)} ${typeof x === 'object' ? '…' : x}`).join(' ')).join('; ')))
  : typeof v === 'object' ? shClip(JSON.stringify(v)) : shClip(String(v));
// A plain object's leaves, by path (arrays are values).
function shFlat(obj, prefix = '', depth = 0, out = {}){
  if(obj && typeof obj === 'object' && !Array.isArray(obj) && depth < 7) Object.keys(obj).forEach(k => shFlat(obj[k], prefix ? `${prefix}.${k}` : k, depth + 1, out));
  else out[prefix] = obj;
  return out;
}
// Ids in a path read as names (people, teams, pipelines, record types).
const shNamer = (data) => { const m = {};
  [...(data.users || []), ...(data.teams || []), ...(data.objects || [])].forEach(x => { if(x && x.id) m[x.id] = x.name; });
  (data.pipelines || []).forEach(p => { m[p.id] = p.label; });
  return (path) => path.split('.').map(seg => m[seg] || shLabel(seg)).join(' · '); };
function shObjectChanges(before, after, name, prefix){
  const fb = shFlat(before || {}), fa = shFlat(after || {}), out = [];
  // A group being filled for the first time (the exchange rates saved once) isn't a change.
  const firstFill = (k) => { const top = k.split('.')[0]; return k.includes('.') && (before || {})[top] === undefined; };
  [...new Set([...Object.keys(fb), ...Object.keys(fa)])].forEach(k => {
    if(SH_SKIP_FIELDS.includes(k.split('.').pop()) || firstFill(k) || JSON.stringify(fb[k]) === JSON.stringify(fa[k])) return;
    out.push({what:[prefix, name(k)].filter(Boolean).join(' · '), before:shText(fb[k]), after:shText(fa[k])}); });
  return out;
}
function shListChanges(before, after, name){
  const key = (x, i) => (x && x.id) || (x && x.key ? `${x.objectId || ''}:${x.key}` : `#${i}`);
  const mb = new Map((before || []).map((x, i) => [key(x, i), x])), ma = new Map((after || []).map((x, i) => [key(x, i), x])), out = [];
  ma.forEach((x, k) => { if(!mb.has(k)) out.push({what:`Added ${shName(x)}`, before:'—', after:shName(x)}); });
  mb.forEach((x, k) => { if(!ma.has(k)) out.push({what:`Removed ${shName(x)}`, before:shName(x), after:'—'}); });
  ma.forEach((x, k) => { const b = mb.get(k); if(!b || b === x || JSON.stringify(b) === JSON.stringify(x)) return;
    Object.keys({...b, ...x}).forEach(f => { if(f === 'id' || SH_SKIP_FIELDS.includes(f) || JSON.stringify(b[f]) === JSON.stringify(x[f])) return;
      const v = x[f] !== undefined ? x[f] : b[f];
      if(v && typeof v === 'object' && !Array.isArray(v)) out.push(...shObjectChanges(b[f], x[f], name, `${shName(x)} · ${shLabel(f)}`).slice(0, 12));
      else out.push({what:`${shName(x)} · ${shLabel(f)}`, before:shText(b[f]), after:shText(x[f])}); }); });
  return out;
}
const shChanges = (before, after, name) => Array.isArray(before) || Array.isArray(after) ? shListChanges(before, after, name)
  : before && typeof before === 'object' ? shObjectChanges(before, after, name, '') : [{what:'Value', before:shText(before), after:shText(after)}];
// The navigation's entries, flat, with where each sits — for its changes.
const shNavItems = (nav) => (nav || []).flatMap((e, i) => e.group ? [{id:e.id, name:e.label, shown:!e.hidden, place:i + 1}, ...(e.items || []).map((x, j) => ({id:x.id, name:x.label, shown:!x.hidden, place:`${i + 1}.${j + 1}`}))]
  : [{id:e.id, name:e.label, shown:!e.hidden, place:i + 1}]);

const shEntry = (area, changes) => ({id:`sh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, at:new Date().toISOString(),
  by:actorName(), byId:(typeof accessUser === 'function' && accessUser() || {}).id || null,   // acting as someone: "Ali Noor (Compliance)" (store.jsx)
  // An ERP Admin's change is the client's to see as "ERP Admin", no name (2026-12-01, decision 21).
  ...(typeof isErpAdmin === 'function' && isErpAdmin() ? {byErp:true} : {}), area, changes:changes.slice(0, 40)});
let SH_APPEND = null;
// A change reported by a part kept outside the settings data (the Brand).
const logSettingsChange = (area, before, after) => { if(!SH_APPEND) return; const ch = shChanges(before, after, (p) => p.split('.').map(shLabel).join(' · '));
  if(ch.length) SH_APPEND([shEntry(area, ch)]); };

/* App: watch the settings data and the branch's navigation; append what changes to the log. */
function useSettingsHistoryWatch(data, branchNav, setLog){
  const prev = React.useRef(null);
  React.useEffect(() => { SH_APPEND = (entries) => setLog(l => [...(l || []), ...entries].slice(-2000)); return () => { SH_APPEND = null; }; }, []);
  React.useEffect(() => {
    const now = {data, nav:branchNav};
    if(!prev.current){ prev.current = now; return; }
    const before = prev.current; prev.current = now;
    const name = shNamer(data), byArea = {};
    Object.keys(SH_AREAS).forEach(k => { const b = before.data[k], a = data[k];
      if(b === a || b === undefined || JSON.stringify(b) === JSON.stringify(a)) return;
      // General's Working Days (goals.jsx): none saved reads Monday to Friday, so its first change says what it was.
      const full = (x) => k === 'defaults' && x && typeof x === 'object' ? {...x, workingDays:workingDaysOf(x), ...(x.timeZone ? {timeZone:zoneLabel(x.timeZone)} : {})} : x;
      const ch = shChanges(full(b), full(a), name); if(ch.length) (byArea[SH_AREAS[k]] = byArea[SH_AREAS[k]] || []).push(...ch); });
    if(before.nav !== branchNav && before.nav && JSON.stringify(before.nav) !== JSON.stringify(branchNav)){
      const ch = shListChanges(shNavItems(before.nav), shNavItems(branchNav), name); if(ch.length) byArea['Navigation'] = ch; }
    const entries = Object.entries(byArea).map(([area, ch]) => shEntry(area, ch));
    if(entries.length) setLog(l => [...(l || []), ...entries].slice(-2000));
  }, [data, branchNav]);
}

// One row per change, newest first.
const shRows = (log, area) => [...(log || [])].filter(e => !area || e.area === area).sort((a, b) => String(b.at).localeCompare(String(a.at)))
  .flatMap(e => e.changes.map((c, i) => ({id:`${e.id}:${i}`, at:e.at, when:e.at, by: e.byErp && !(typeof isErpAdmin === 'function' && isErpAdmin()) ? 'ERP Admin' : e.by, area:e.area, what:c.what, before:c.before, after:c.after})));
const shWhen = (iso) => new Date(iso).toLocaleString('en-US', {month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'});

const SH_COLUMNS = [{key:'when', label:'When', width:180}, {key:'by', label:'By', width:170}, {key:'area', label:'Area', width:170},
  {key:'what', label:'Change', width:320}, {key:'before', label:'Before', width:220}, {key:'after', label:'After', width:220}];
function SettingsHistorySettings(){
  const hub = useRecordHub();
  const rows = React.useMemo(() => shRows(hub && hub.settingsHistory), [hub && hub.settingsHistory]);
  const schema = {properties:SH_COLUMNS, noun:'change', searchKeys:['what', 'by', 'area', 'before', 'after'], fillWidth:true, canCreateProperty:false, boards:false, selectable:false,
    filterProps:[{key:'area', label:'Area', type:'select'}, {key:'by', label:'By', type:'select'}, {key:'what', label:'Change', type:'text'}],
    selectValues:{area:[...new Set(rows.map(r => r.area))], by:[...new Set(rows.map(r => r.by).filter(Boolean))]},
    renderCell:(key, r) => key === 'when' ? <span style={{whiteSpace:'nowrap'}}>{shWhen(r.at)}</span> : undefined};
  return (
    <SettingsPage fill>
      <div style={{display:'flex', flexDirection:'column', flex:1, minHeight:0}}>
        <RecordViewsModule flushTop schema={schema} rows={rows} columns={SH_COLUMNS.map(c => c.key)} storeKey="views:settings-history" savedViews={false} saveView={false}
          defaultViews={[{id:'shv-all', name:'All Changes'}]}/>
      </div>
    </SettingsPage>
  );
}
SETTINGS_PAGES['settings.history'] = SettingsHistorySettings;

// One area's changes as a plain table (Settings → Commission → Commission History, a tab since 2026-11-30).
// The plain history table (settings.jsx HistoryTable), as Settings → Tools' History tabs.
const SH_TABLE_COLUMNS = [{key:'date', label:'Date', nowrap:true}, {key:'what', label:'Change'}, {key:'before', label:'Before'}, {key:'after', label:'After'}, {key:'by', label:'By', nowrap:true}];
function SettingsHistoryTable({area, emptyTitle = 'No changes yet'}){
  const hub = useRecordHub(), rows = shRows(hub && hub.settingsHistory, area).map(r => ({...r, date:shWhen(r.at)}));
  return <HistoryTable compact columns={SH_TABLE_COLUMNS} rows={rows} emptyTitle={emptyTitle}/>;
}
// The same, in a window.
function SettingsHistoryModal({area, title, onClose}){
  return (
    <StModal title={title} width={860} onCancel={onClose}>
      <div style={{maxHeight:'60vh', overflow:'auto', margin:'-4px -6px'}}><SettingsHistoryTable area={area}/></div>
    </StModal>
  );
}

Object.assign(window, {SH_AREAS, shChanges, logSettingsChange, useSettingsHistoryWatch, SettingsHistorySettings, SettingsHistoryModal, SettingsHistoryTable});
