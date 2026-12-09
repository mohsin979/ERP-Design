/* HOF Pulse ERP — Layouts & Views (2026-12-08, Mohsin; Edit Permissions → Layouts & Views).

   Two kinds of place:
   · Views — a list's views (Leads, Deals, Customers, Quotes, Invoices, Documents, Forms, Workflows
     and every Settings table): many per list. A view is published for Everyone (the company's), for
     Teams & People (any teams — whose members can be unticked — and single users), or for its owner
     alone (Personal). A person's view bar lists the views published for them and their own; whoever
     holds the Company-wide tick, or published the view, also finds every Teams & People view in
     Layout Settings (off their bar until they show it). The order of the bar, what it hides and the
     person's own default (Make My Default) are each person's own — no tick (Mohsin: only theirs).
     The view that opens: their own default, else a Teams & People view made the default for them
     (one naming them beats one naming their team, then the latest), else the company's default
     (Make Default for Everyone), else the first they see.
   · Layouts — one per person: a record type's Record Layout (Side Panel Settings and the full
     page's Layout Settings — Highlights, Smart Summary, tabs), the Dashboard, My Day. What a person
     sees: their own (while they hold Personal — Mohsin: their own wins), else a Teams & People
     layout naming them, else one naming their team (at each, the latest published — his pick),
     else the Company Default, else the CRM's own. A record layout's two parts (side panel, full
     page) fall back each on its own. "Return to Company Default" removes their own. The four Layout
     Settings windows (settingsKit.jsx SettingsModalShell `layoutBar`) have a Layout picker — My
     Layout, Company Default, each Teams & People layout, New Layout for Teams & People — as the
     person's ticks allow (all but My Layout: Company-wide). A record layout opens on the Company Default (one setting for every
     record before), the Dashboard and My Day on their own (each person's own before) — unless their
     own or one published for them is what they see.

   Permissions (`layouts` in a permission matrix): per place two ticks (2026-12-09, Mohsin: "why
   three?" — it was three the day before, Teams & People apart) — Company-wide (publish for
   Everyone or for any teams and people, not only one's own team; edit and delete those; set the
   company's default view and make one their default; the Company Default layout and the Teams &
   People layouts) and Personal (one's own). Nothing saved: both — what everyone could do before.
   A saved Teams & People tick reads as Company-wide (`layoutsFrom`). A View Seat: none
   (capBySeat). The Migration presets by role (app.jsx `layoutTicks`, LAYOUT_PRESET_TICKS).

   Stored: a view's `audience` — absent: Everyone (views saved before are the company's) —
   {level:'people', teams:[{id, off}], users}, {level:'personal', ownerId}; `publishedAt`, `by`,
   `byId`; `defaultFor` / `defaultAt` (a Teams & People default). Each person's view bar:
   `viewPrefs:<list>` {<user id>:{order, hidden, defaultId}}. Layouts: hub.layouts[place] =
   {company:{<part>}, people:[{id, name, audience, publishedAt, by, byId, config:{<part>}}],
   personal:{<user id>:{<part>}}}; parts: `panel` and `overview` (a record layout), `dashboard`,
   `myDay`. A record type's Company Default stays where it was (panel:<object>,
   overviewSettings[<object>]), and so do a person's own Dashboard and My Day
   (overviewSettings.userDashboards / userMyDay). */

const LAYOUT_LEVELS = [{key:'company', label:'Company-wide'}, {key:'personal', label:'Personal'}];
const LAYOUT_GROUPS = [{id:'records', label:'Records'}, {id:'tools', label:'Tools'}, {id:'lists', label:'Forms & Workflows'}, {id:'settings', label:'Settings'}, {id:'home', label:'Dashboard & My Day'}];
const recordLayoutPlaces = (o, plural, singular) => [
  {key:`${o}Views`, group:'records', object:o, kind:'views', name:() => `${typePlural(o, plural)} Views`},
  {key:`${o}Layout`, group:'records', object:o, kind:'layout', name:() => `${typeSingular(o, singular)} Record Layout`}];
const LAYOUT_PLACES = [
  ...recordLayoutPlaces('contacts', 'Leads', 'Lead'), ...recordLayoutPlaces('deals', 'Deals', 'Deal'), ...recordLayoutPlaces('customers', 'Customers', 'Customer'),
  {key:'quotesViews', group:'tools', kind:'views', name:() => 'Quotes Views'},
  {key:'invoicesViews', group:'tools', kind:'views', name:() => 'Invoices Views'},
  {key:'documentsViews', group:'tools', kind:'views', name:() => 'Documents Views'},
  {key:'formsViews', group:'lists', kind:'views', name:() => 'Forms Views'},
  {key:'workflowsViews', group:'lists', kind:'views', name:() => 'Workflows Views'},
  {key:'settingsViews', group:'settings', kind:'views', name:() => 'Settings Views'},
  {key:'dashboardLayout', group:'home', kind:'layout', name:() => 'Dashboard Layout'},
  {key:'myDayLayout', group:'home', kind:'layout', name:() => 'My Day Layout'},
];
const layoutPlacesShown = () => LAYOUT_PLACES.filter(p => !p.object || workspaceHasType(p.object));

/* ── Permissions ── */
const layoutTicks = (company, personal) => ({company:{on:!!company}, personal:{on:!!personal}});
const layoutDefaults = (on = true) => Object.fromEntries(LAYOUT_PLACES.map(p => [p.key, layoutTicks(on, on)]));
/* Saved ticks, read (normalizePermissions): a place not saved has both; a Teams & People tick (the
   first build, 2026-12-08) is Company-wide now. */
const layoutsFrom = (saved) => Object.fromEntries(LAYOUT_PLACES.map(p => { const x = (saved || {})[p.key];
  if(!x) return [p.key, layoutTicks(true, true)];
  const on = (lv) => !!(x[lv] || {}).on;
  return [p.key, layoutTicks(on('company') || on('people'), on('personal'))]; }));
/* The Migration presets (2026-12-08, Mohsin "by role"; two ticks since 2026-12-09): Super Admin,
   Compliance, Head SP, Head CM and Team Lead SP both; Sales Professional and Case Manager Personal;
   Visitor none — every place alike. */
const LAYOUT_PRESET_TICKS = {'pp-super-admin':[1, 1], 'pp-compliance':[1, 1], 'pp-head-sp':[1, 1], 'pp-head-cm':[1, 1],
  'pp-team-lead':[1, 1], 'pp-sales-pro':[0, 1], 'pp-case-manager':[0, 1], 'pp-viewer':[0, 0]};
const layoutsForPreset = (id) => { const t = LAYOUT_PRESET_TICKS[id]; return t ? Object.fromEntries(LAYOUT_PLACES.map(p => [p.key, layoutTicks(...t)])) : null; };
// Once (app.jsx): the presets above take their ticks, and everyone on them.
function withLayoutPresetTicks(people){
  const byName = {};
  const presets = (people.presets || []).map(p => { const l = layoutsForPreset(p.id); if(!l) return p; byName[p.name] = l; return {...p, permissions:{...(p.permissions || {}), layouts:l}}; });
  return {...people, presets, users:(people.users || []).map(u => byName[u.preset] ? {...u, permissions:{...(u.permissions || {}), layouts:JSON.parse(JSON.stringify(byName[u.preset]))}} : u)};
}
// Publishing for teams and people is Company-wide's (2026-12-09): 'people' reads that tick.
const layoutCan = (place, level) => !ACCESS_ON() || !!((((ACCESS.perms || {}).layouts || {})[place] || {})[level === 'people' ? 'company' : level] || {}).on;
const layoutAnyCan = (place) => LAYOUT_LEVELS.some(l => layoutCan(place, l.key));
const layoutUid = () => (accessUser() || {}).id || 'erp-admin';

/* ── Who it's published for ── */
const audienceOf = (x) => (x && x.audience) || {level:'company'};
// An ERP Admin (no CRM user): every Teams & People one, no one's own.
const audienceHas = (x, user) => { const a = audienceOf(x);
  if(a.level === 'company') return true;
  if(!user) return a.level === 'people';
  if(a.level === 'personal') return a.ownerId === user.id;
  return (a.users || []).includes(user.id) || (!!user.teamId && (a.teams || []).some(t => t.id === user.teamId && !(t.off || []).includes(user.id))); };
// How closely it names them: their own 3, them by name 2, their team 1, Everyone 0.
const audienceRank = (x, user) => { const a = audienceOf(x); return a.level === 'personal' ? 3 : a.level === 'company' ? 0 : user && (a.users || []).includes(user.id) ? 2 : 1; };
const latestFirst = (user, at = 'publishedAt') => (x, y) => audienceRank(y, user) - audienceRank(x, user) || String(y[at] || '').localeCompare(String(x[at] || ''));
const audienceText = (x, data) => { const a = audienceOf(x);
  if(a.level === 'company') return 'Everyone';
  if(a.level === 'personal'){ const me = accessUser(); return !me || a.ownerId === me.id ? 'Only Me' : userLabel(a.ownerId); }
  const names = [...(a.teams || []).map(t => ((data && data.teams) || []).find(x => x.id === t.id)).filter(Boolean).map(t => t.name), ...(a.users || []).map(userLabel).filter(Boolean)];
  return !names.length ? 'No one' : names.length <= 2 ? names.join(', ') : `${names.slice(0, 2).join(', ')} +${names.length - 2}`; };
const audienceEmpty = (a) => a.level === 'people' && !(a.users || []).length && !(a.teams || []).length;
// Who may change it: the tick for its level (one's own: the owner, with Personal).
const audienceEditCan = (place, x) => { const a = audienceOf(x), me = accessUser();
  return a.level === 'personal' ? (!me || a.ownerId === me.id) && layoutCan(place, 'personal') : layoutCan(place, a.level); };
const audienceFor = (level) => level === 'personal' ? {level, ownerId:layoutUid()} : level === 'people' ? {level, teams:[], users:[]} : {level:'company'};
const publishStamp = () => ({publishedAt:new Date().toISOString(), by:CURRENT_USER.name, byId:layoutUid()});

/* Publish For — Myself, Teams & People (the people picker: teams, whose members can be unticked, and
   single users), Everyone — those `levels` offers; with one, no choice is shown (z 122: over a Layout
   Settings window, 120, under the menus, 125 +). `withName`: the
   name field's label (a new view or layout). */
const PUBLISH_FOR_LABEL = {personal:'Myself', people:'Teams & People', company:'Everyone'};
function PublishForModal({title, primary, levels, withName, name, audience, onCancel, onSave}){
  const hub = useRecordHub(), data = (hub && hub.data) || {};
  const order = ['personal', 'people', 'company'].filter(l => levels.includes(l));
  const [nm, setNm] = React.useState(name || '');
  const [a, setA] = React.useState(() => audience && order.includes(audienceOf({audience}).level) ? audience : audienceFor(order[0]));
  const ok = (!withName || !!nm.trim()) && !!order.length && !audienceEmpty(a);
  const save = () => ok && onSave(nm.trim(), a.level === 'people' ? {level:'people', teams:a.teams || [], users:a.users || []} : a);
  return (
    <StModal title={title} primary={primary} canSubmit={ok} onCancel={onCancel} onSubmit={save} width={480} zIndex={122}>
      {withName && <div><label style={fieldLabel}>{withName}<Req/></label>
        <input autoFocus value={nm} onChange={e=>setNm(e.target.value)} placeholder={`Enter a ${withName.toLowerCase()}`}
          onKeyDown={e=>{ if(e.key === 'Enter') save(); }} style={fieldInput}/></div>}
      {order.length > 1 && <div><label style={fieldLabel}>Publish For<Req/></label>
        <div style={{display:'flex', flexDirection:'column', gap:8}}>
          {order.map(l => <label key={l} style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText, cursor:'pointer'}}>
            <input type="radio" name="publish-for" checked={a.level === l} onChange={()=>setA(a.level === l ? a : audienceFor(l))} style={{margin:0, width:15, height:15, accentColor:T.black}}/>
            {PUBLISH_FOR_LABEL[l]}</label>)}
        </div></div>}
      {a.level === 'people' && <AssignPeopleFields value={a} onChange={(v)=>setA({...v, level:'people'})} data={data}/>}
    </StModal>
  );
}

/* ── Views ── what one person sees of a list's views and may do with them. `place` null: no
   permission applies (a list outside the CRM). */
function useViewAccess({place, storeKey, views, setViews}){
  const hub = useRecordHub(), data = (hub && hub.data) || {};
  const me = accessUser(), uid = layoutUid();
  const [prefsAll, setPrefsAll] = usePersistedState(`viewPrefs:${storeKey}`, {});
  const prefs = (prefsAll || {})[uid] || {};
  const setPrefs = (patch) => setPrefsAll(all => { const cur = (all || {})[uid] || {}; return {...(all || {}), [uid]:{...cur, ...(typeof patch === 'function' ? patch(cur) : patch)}}; });
  const can = (lv) => !place || layoutCan(place, lv);
  const levels = ['personal', 'people', 'company'].filter(can);
  const canEdit = (v) => !place || audienceEditCan(place, v);
  const mine = (v) => !!v && v.byId === uid;
  const inAudience = (v) => audienceHas(v, me);
  const seen = views.filter(v => inAudience(v) || (audienceOf(v).level === 'people' && (can('people') || mine(v))));
  const order = prefs.order || [];
  const listed = seen.map((v, i) => ({v, i, at:order.indexOf(v.id)})).sort((x, y) => (x.at < 0) - (y.at < 0) || (x.at - y.at) || (x.i - y.i)).map(x => x.v);
  // Hidden from their bar: as they chose; else as saved; one only managed here starts hidden.
  const hiddenOf = (v) => prefs.hidden && v.id in prefs.hidden ? !!prefs.hidden[v.id] : (inAudience(v) || mine(v)) ? !!v.hidden : true;
  const shown = listed.map(v => ({...v, hidden:hiddenOf(v)}));
  const bar = shown.filter(v => !v.hidden);
  const theirs = seen.filter(v => audienceOf(v).level === 'people' && v.defaultFor && inAudience(v)).sort(latestFirst(me, 'defaultAt'))[0];
  const def = seen.find(v => v.id === prefs.defaultId) || theirs || seen.find(v => audienceOf(v).level === 'company' && v.isDefault) || bar[0] || listed[0] || views[0];
  const marks = (v) => [prefs.defaultId === v.id && 'My Default', audienceOf(v).level === 'company' && v.isDefault && 'Default for Everyone',
    audienceOf(v).level === 'people' && v.defaultFor && 'Their Default'].filter(Boolean);
  return {place, levels, canEdit, shown, bar, defaultId:def && def.id, seenIds:new Set(seen.map(v => v.id)),
    audienceLabel:(v) => [audienceText(v, data), ...marks(v)].join(' · '),
    reorder:(from, to) => setPrefs({order:moveItem(listed.map(v => v.id), from, to)}),
    toggleHide:(id) => { const v = views.find(x => x.id === id); if(v) setPrefs(cur => ({hidden:{...(cur.hidden || {}), [id]:!hiddenOf(v)}})); },
    isMyDefault:(v) => prefs.defaultId === v.id,
    setMyDefault:(id) => setPrefs({defaultId:id || null}),
    canCompanyDefault:(v) => audienceOf(v).level === 'company' && can('company') && !v.isDefault,
    makeCompanyDefault:(id) => setViews(vs => vs.map(v => audienceOf(v).level !== 'company' ? v : {...v, isDefault:v.id === id})),
    canPeopleDefault:(v) => audienceOf(v).level === 'people' && can('people'),
    togglePeopleDefault:(id) => setViews(vs => vs.map(v => v.id !== id ? v : v.defaultFor ? {...v, defaultFor:false} : {...v, defaultFor:true, defaultAt:new Date().toISOString()})),
    // A new view's fields for where it's published; the view's own when its Publish For changes.
    published:(audience) => ({audience, ...publishStamp(), isDefault:false, defaultFor:false}),
    republish:(id, audience) => setViews(vs => vs.map(v => v.id !== id ? v : {...v, audience, ...publishStamp(), ...(audience.level !== 'company' ? {isDefault:false} : {}), ...(audience.level !== 'people' ? {defaultFor:false} : {})})),
  };
}

/* ── Layouts ── */
const layoutStoreOf = (hub, place) => (((hub && hub.layouts) || {})[place]) || {};
/* What the signed-in person sees of one part: {value, source: personal | people | company | default,
   entry}. `own` / `company`: where they're kept when not in hub.layouts (a person's own Dashboard
   and My Day; a record type's Company Default). */
function layoutResolve(hub, place, part, {own, company} = {}){
  const store = layoutStoreOf(hub, place), me = accessUser(), uid = layoutUid();
  if(layoutCan(place, 'personal')){ const o = own !== undefined ? own : ((store.personal || {})[uid] || {})[part]; if(o != null) return {value:o, source:'personal'}; }
  const entry = me && (store.people || []).filter(e => e.config && e.config[part] != null && audienceHas(e, me)).sort(latestFirst(me))[0];
  if(entry) return {value:entry.config[part], source:'people', entry};
  const c = company !== undefined ? company : (store.company || {})[part];
  return c != null ? {value:c, source:'company'} : {value:null, source:'default'};
}
const layoutPart = (hub, place, part, opts) => layoutResolve(hub, place, part, opts).value;

/* The editor for one layout window: which layout it edits (the Layout picker), its draft, Apply,
   and the footer's actions — Return to Company Default (their own), Publish For and Delete Layout (a
   Teams & People one). `prep(value)`: the draft from a saved value (null — none saved). The window
   gets `layoutBar={ed.picker}` and `footerLeft={ed.footerLeft}`; render `ed.modals` beside it. */
function useLayoutEditor({place, part, prep, company, own, startOwn}){
  const hub = useRecordHub(), data = (hub && hub.data) || {}, uid = layoutUid();
  const store = layoutStoreOf(hub, place), people = store.people || [];
  const setStore = (fn) => hub && hub.setLayouts && hub.setLayouts(all => ({...(all || {}), [place]:fn(((all || {})[place]) || {})}));
  const ownGet = () => own ? own.get() : (((store.personal || {})[uid]) || {})[part];
  const companyGet = () => company && company.get ? company.get() : (store.company || {})[part];
  const effective = layoutResolve(hub, place, part, {own:own ? own.get() : undefined, company:companyGet()});
  const can = Object.fromEntries(['company', 'people', 'personal'].map(l => [l, layoutCan(place, l)]));
  const options = [...(can.personal ? [{value:'personal', label:'My Layout'}] : []), ...(can.company ? [{value:'company', label:'Company Default'}] : []),
    ...(can.people ? people.map(e => ({value:`people:${e.id}`, label:`${e.name} · ${audienceText(e, data)}`})) : []),
    ...(can.people ? [{value:'new', label:'New Layout for Teams & People'}] : [])];
  const entryOf = (t) => String(t || '').startsWith('people:') ? people.find(e => `people:${e.id}` === t) : null;
  /* It opens on the layout they're looking at, where they may change it — a record layout's Company
     Default as before (one for every record); `startOwn` (the Dashboard, My Day — each person's own
     before): their own, unless one published for them applies. */
  const startTarget = () => {
    if(effective.source === 'personal' && can.personal) return 'personal';
    if(startOwn && can.personal && effective.source !== 'people') return 'personal';
    if(effective.source === 'people' && can.people) return `people:${effective.entry.id}`;
    if(effective.source !== 'personal' && effective.source !== 'people' && can.company) return 'company';
    return can.personal ? 'personal' : (options[0] || {}).value; };
  const valueOf = (t) => { const e = entryOf(t);
    return t === 'personal' ? (ownGet() != null ? ownGet() : effective.value) : t === 'company' ? companyGet() : e ? ((e.config || {})[part] != null ? e.config[part] : companyGet()) : effective.value; };
  const draftOf = (t) => prep(valueOf(t) == null ? null : JSON.parse(JSON.stringify(valueOf(t))));
  const [state, setState] = React.useState(null);   // {target, draft} while open
  const [ask, setAsk] = React.useState(null);       // {kind: new | publish | delete, value?}
  const write = (t, v) => {
    if(t === 'personal') return own ? own.set(v) : setStore(cur => ({...cur, personal:{...(cur.personal || {}), [uid]:{...(((cur.personal || {})[uid]) || {}), [part]:v}}}));
    if(t === 'company') return company && company.set ? company.set(v) : setStore(cur => ({...cur, company:{...(cur.company || {}), [part]:v}}));
    const e = entryOf(t); if(e) setStore(cur => ({...cur, people:(cur.people || []).map(x => x.id === e.id ? {...x, config:{...(x.config || {}), [part]:v}} : x)}));
  };
  const close = () => setState(null);
  const apply = (v) => { if(!state) return; const value = v === undefined ? state.draft : v;
    if(state.target === 'new') return setAsk({kind:'new', value});
    write(state.target, value); close(); };
  // A value for a layout after the window has closed (the Dashboard's Rearrange → Done).
  const applyTo = (t, v) => t === 'new' ? setAsk({kind:'new', value:v}) : write(t, v);
  // Their own, every part of it, goes (a person's own Dashboard or My Day where it's kept).
  const returnToCompany = () => { if(own) own.set(null);
    setStore(cur => { const p = {...(cur.personal || {})}; delete p[uid]; return {...cur, personal:p}; });
    close(); hub && hub.toast && hub.toast('Back to the company default'); };
  const target = state && state.target, entry = entryOf(target);
  const hasOwn = ownGet() != null || !!((store.personal || {})[uid]);
  const footerLeft = state && (target === 'personal' && hasOwn ? <StTextAction label="Return to Company Default" onClick={returnToCompany}/>
    : entry && can.people ? <span style={{display:'flex', gap:16}}><StTextAction label="Publish For" onClick={()=>setAsk({kind:'publish'})}/><StTextAction label="Delete Layout" danger onClick={()=>setAsk({kind:'delete'})}/></span> : null);
  const picker = state && options.length > 1 && (
    <div style={{width:300}}><Dropdown required value={target} options={options} ariaLabel="Layout" onChange={(t)=>setState({target:t, draft:draftOf(t)})}
      controlStyle={{border:`1px solid ${T.borderStrong}`, borderRadius:8, padding:'6px 30px 6px 10px', fontSize:13, fontFamily:'inherit', color:T.attioText, background:'#fff'}}/></div>);
  const modals = ask && (ask.kind === 'delete' && entry
    ? <StModal title="Delete Layout" primary="Delete Layout" danger zIndex={122} onCancel={()=>setAsk(null)}
        onSubmit={()=>{ setStore(cur => ({...cur, people:(cur.people || []).filter(x => x.id !== entry.id)})); setAsk(null); close(); }}>
        <div style={stTextB}>"{entry.name}" will be deleted. {audienceText(entry, data)} will see the layout that comes next.</div>
      </StModal>
    : <PublishForModal title={ask.kind === 'new' ? 'New Layout' : 'Publish For'} primary="Publish" levels={['people']} withName="Layout Name"
        name={ask.kind === 'publish' && entry ? entry.name : ''} audience={ask.kind === 'publish' && entry ? entry.audience : null} onCancel={()=>setAsk(null)}
        onSave={(name, audience)=>{
          if(ask.kind === 'new'){ const id = `lay-${Date.now()}`;
            setStore(cur => ({...cur, people:[...(cur.people || []), {id, name, audience, ...publishStamp(), config:{[part]:ask.value}}]})); close(); }
          else if(entry) setStore(cur => ({...cur, people:(cur.people || []).map(x => x.id === entry.id ? {...x, name, audience, ...publishStamp()} : x)}));
          setAsk(null); }}/>);
  return {any:options.length > 0, isOpen:!!state, target, draft:state && state.draft,
    setDraft:(fn) => setState(s => s && {...s, draft:typeof fn === 'function' ? fn(s.draft) : fn}),
    open:() => { const t = startTarget(); setState({target:t, draft:draftOf(t)}); }, close, apply, applyTo, write, picker, footerLeft, modals};
}

/* ── Edit Permissions → Layouts & Views ── a row per place, by group (each an accordion, the first
   open), and the two ticks; a group's row ticks a column for all of it (as Reports'). */
function LayoutsViewsEditor({value, viewOnly, onChange}){
  const v = value || {};
  const on = (place, lv) => !!(((v[place] || {})[lv]) || {}).on;
  const set = (places, lv, to) => onChange({...v, ...Object.fromEntries(places.map(p => [p, {...layoutTicks(on(p, 'company'), on(p, 'personal')), [lv]:{on:to}}]))});
  const [open, setOpen] = React.useState(() => new Set([LAYOUT_GROUPS[0].id]));
  const line = `1px solid ${T.attioLine}`, cols = `minmax(140px, 1fr) repeat(${LAYOUT_LEVELS.length}, minmax(84px, 130px))`;
  const box = (lv, places) => { const n = places.filter(p => on(p, lv)).length, all = n === places.length && n > 0;
    return <span onClick={e=>e.stopPropagation()} style={{display:'flex', alignItems:'center', opacity: viewOnly ? .45 : 1}}>
      <RowCheckbox checked={all} indeterminate={n > 0 && !all} onChange={()=>!viewOnly && set(places, lv, !all)}/></span>; };
  const groups = LAYOUT_GROUPS.map(g => ({...g, places:layoutPlacesShown().filter(p => p.group === g.id)})).filter(g => g.places.length);
  return (
    <div style={{border:line, borderRadius:8, overflow:'hidden'}}>
      <div style={{display:'grid', gridTemplateColumns:cols, columnGap:12, alignItems:'center', padding:'8px 14px', background:T.headerBg, fontSize:12.5, fontWeight:500, color:T.gray600}}>
        <span>Place</span>{LAYOUT_LEVELS.map(l => <span key={l.key}>{l.label}</span>)}
      </div>
      {groups.map(g => { const keys = g.places.map(p => p.key), isOpen = open.has(g.id);
        const flip = () => setOpen(o => { const n = new Set(o); n.has(g.id) ? n.delete(g.id) : n.add(g.id); return n; });
        return (
          <div key={g.id} role="group" aria-label={g.label}>
            <div onClick={flip} style={{display:'grid', gridTemplateColumns:cols, columnGap:12, alignItems:'center', padding:'10px 14px', borderTop:line, cursor:'pointer', fontSize:13, fontWeight:500, color:T.black}}>
              <span style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
                <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{flexShrink:0, transform: isOpen ? 'none' : 'rotate(-90deg)', transition:'transform var(--hof-base) var(--hof-inout)'}}/>{g.label}
                <span style={{fontWeight:400, color:T.attioMuted}}>{g.places.length}</span></span>
              {LAYOUT_LEVELS.map(l => <span key={l.key}>{box(l.key, keys)}</span>)}
            </div>
            <Collapse open={isOpen}>{g.places.map(p => (
              <div key={p.key} style={{display:'grid', gridTemplateColumns:cols, columnGap:12, alignItems:'center', padding:'8px 14px', borderTop:line, fontSize:13, color:T.attioText}}>
                <span style={{minWidth:0, paddingLeft:22}}>{p.name()}</span>
                {LAYOUT_LEVELS.map(l => <span key={l.key}>{box(l.key, [p.key])}</span>)}
              </div>
            ))}</Collapse>
          </div>); })}
    </div>
  );
}

Object.assign(window, {LAYOUT_LEVELS, LAYOUT_PLACES, layoutDefaults, layoutsFrom, layoutsForPreset, withLayoutPresetTicks, layoutCan, layoutAnyCan, layoutUid,
  audienceOf, audienceHas, audienceText, audienceEditCan, PublishForModal, useViewAccess, layoutStoreOf, layoutResolve, layoutPart, useLayoutEditor, LayoutsViewsEditor});
