/* HOF Pulse ERP — Layouts & Views (2026-12-08, Mohsin; Edit Permissions → Layouts & Views).

   Two kinds of place:
   · Views — a list's views (Leads, Deals, Customers, Quotes, Invoices, Documents, Forms, Workflows
     and every Settings table): many per list. A view is published for Everyone (the company's), for
     Teams & People (any teams — whose members can be unticked — and single users), or for its owner
     alone (Personal). A person's view bar lists the views published for them and their own; whoever
     holds the Shared tick, or published the view, also finds every Teams & People view in
     Layout Settings (off their bar until they show it). The order of the bar, what it hides and the
     person's own default (Make My Default) are each person's own — no tick (Mohsin: only theirs).
     The view that opens: their own default, else a Teams & People view made the default for them
     (one naming them beats one naming their team, then the latest), else the company's default
     (Make Default for Everyone), else the first they see.
   · Layouts — one per person: a record type's Record Layout (Side Panel Settings and the full
     page's Layout Settings — Highlights, Smart Summary, tabs), the Dashboard, My Day. What a person
     sees: their own (while they hold Personal — Mohsin: their own wins), else a Teams & People
     layout naming them, else one naming their team (at each, the latest published — his pick),
     else the layout for Everyone, else the CRM's own — unless they picked one (2026-12-21: with
     Personal a person switches between their own and the shared ones published for them, in the
     Layout picker; without it the shared one applies). A record layout's two parts (side panel, full
     page) fall back each on its own. "Reset My Layout" removes their own. The four Layout
     Settings windows (settingsKit.jsx SettingsModalShell `layoutBar`) have a Layout picker — My
     Layout, the layout for Everyone ("<name> · Everyone" — Default until renamed; it read Company Default), each Teams & People layout, New Layout for Teams & People — as the
     person's ticks allow (all but My Layout: Shared), grouped My Layouts / Shared Layouts. A record layout opens on the layout for Everyone (one setting for every
     record before), the Dashboard and My Day on their own (each person's own before) — unless their
     own or one published for them is what they see. Two rules since 2026-12-18: Apply with nothing
     changed makes no layout of one's own (it would pin the person to a copy of the layout
     published for them); and a shared layout keeps what its editor isn't offered (`keep` — a
     Company-level KPI in a layout a Team Lead edits stays in it, where it was).

   Permissions (`layouts` in a permission matrix): per place two ticks (2026-12-09, Mohsin: "why
   three?" — it was three the day before, Teams & People apart) — Shared (Company-wide until 2026-12-21; publish for
   Everyone or for any teams and people, not only one's own team; edit and delete those; set the
   company's default view and make one their default; the layout for Everyone and the Teams &
   People layouts) and Personal (one's own). Nothing saved: both — what everyone could do before.
   A saved Teams & People tick reads as Shared (`layoutsFrom`). A View Seat: none
   (capBySeat). The Migration presets by role (app.jsx `layoutTicks`, LAYOUT_PRESET_TICKS).

   Stored: a view's `audience` — absent: Everyone (views saved before are the company's) —
   {level:'people', teams:[{id, off}], users}, {level:'personal', ownerId}; `publishedAt`, `by`,
   `byId`; `defaultFor` / `defaultAt` (a Teams & People default). Each person's view bar:
   `viewPrefs:<list>` {<user id>:{order, hidden, defaultId}}. Layouts: hub.layouts[place] =
   {company:{<part>}, people:[{id, name, audience, publishedAt, by, byId, config:{<part>}}],
   personal:{<user id>:{<part>}}}; parts: `panel` and `overview` (a record layout), `dashboard`,
   `myDay`. A record type's layout for Everyone stays where it was (panel:<object>,
   overviewSettings[<object>]), and so do a person's own Dashboard and My Day
   (overviewSettings.userDashboards / userMyDay). */

// "Shared" since 2026-12-21 (Mohsin; it read Company-wide, which didn't say a layout made for one team or a few people): the key stays `company`.
const LAYOUT_LEVELS = [{key:'company', label:'Shared'}, {key:'personal', label:'Personal'}];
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
   first build, 2026-12-08) is Shared now. */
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
// Publishing for teams and people is Shared's (2026-12-09): 'people' reads that tick (`company`).
/* A record type's Record Layout — its side panel and its detail page — has one shared layout, the
   one for Everyone (2026-12-21, Mohsin: "only one layout for side panels and detail pages that we can
   publish"); no Teams & People layouts there. People may still keep their own (Personal). */
const layoutSingle = (place) => /^(contacts|deals|customers)Layout$/.test(place);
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
  // A team with members unticked says how many it's for — "Ali's Team (4 of 5)" (usersTeams.jsx assignedTeamName, as a shared report's).
  const names = [...(a.teams || []).map(t => assignedTeamName(t, data)).filter(Boolean), ...(a.users || []).map(userLabel).filter(Boolean)];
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
    // Theirs — they published it, or it's their own — else shared with them (Layout Settings' My Views / Shared Views).
    isMine:(v) => mine(v) || (audienceOf(v).level === 'personal' && audienceOf(v).ownerId === uid),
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
   and My Day; a record type's layout for Everyone). */
function layoutResolve(hub, place, part, {own, company} = {}){
  const store = layoutStoreOf(hub, place), me = accessUser(), uid = layoutUid();
  const personal = layoutCan(place, 'personal');
  const o = personal ? (own !== undefined ? own : ((store.personal || {})[uid] || {})[part]) : null;
  const c = company !== undefined ? company : (store.company || {})[part];
  const forMe = me && !layoutSingle(place) ? (store.people || []).filter(e => e.config && e.config[part] != null && audienceHas(e, me)).sort(latestFirst(me)) : [];
  const everyone = (chosen) => c != null ? {value:c, source:'company', chosen} : {value:null, source:'default', chosen};
  /* Their pick (2026-12-21, Mohsin): with Personal a person switches between their own layout and
     the shared ones published for them (`use[<user id>][<part>]`: personal | company | people:<id>);
     a pick that no longer holds — the layout deleted, no longer for them, no layout of their own —
     gives way to the order below. Without Personal there is no pick: the shared one applies. */
  const pick = personal ? (((store.use || {})[uid]) || {})[part] : null;
  if(pick === 'personal' && o != null) return {value:o, source:'personal', chosen:true};
  if(pick === 'company') return everyone(true);
  if(pick){ const e = forMe.find(x => `people:${x.id}` === pick); if(e) return {value:e.config[part], source:'people', entry:e, chosen:true}; }
  if(o != null) return {value:o, source:'personal'};
  if(forMe[0]) return {value:forMe[0].config[part], source:'people', entry:forMe[0]};
  return everyone(false);
}
const layoutPart = (hub, place, part, opts) => layoutResolve(hub, place, part, opts).value;

/* The editor for one layout window: which layout it edits (the Layout picker), its draft, Apply,
   and the footer's actions — Reset My Layout (their own), Rename Layout (Everyone's), Publish For and Delete Layout (a
   Teams & People one). `prep(value)`: the draft from a saved value (null — none saved). The window
   gets `layoutBar={ed.picker}` and `footerLeft={ed.footerLeft}`; render `ed.modals` beside it.
   `sharedOnly`: only the shared layouts, for someone publishing a place they don't use themself. */
/* A list someone rearranged, with the items they aren't offered put back where they were: each
   after the item it followed before (else first). `was` the saved ids, `now` theirs, `seen(id)`. */
const layoutWeave = (was, now, seen) => { const out = [...now];
  was.forEach((id, i) => { if(seen(id) || out.includes(id)) return;
    let j = i - 1; while(j >= 0 && !out.includes(was[j])) j--;
    out.splice(j >= 0 ? out.indexOf(was[j]) + 1 : 0, 0, id); });
  return out; };
// The Layout picker's place in a settings window's header; `readOnly` tells the window the layout shown can't be changed by this person (settingsKit.jsx).
function LayoutPickerBar({readOnly, children}){
  return <div style={{display:'flex', alignItems:'center', gap:8}}>
    {readOnly && <span data-tip="You can switch to this layout, not change it" aria-label="You can switch to this layout, not change it" tabIndex={0} style={{display:'flex'}}><Icon name="lock" size={14} color={T.gray600}/></span>}
    <div style={{width:300}}>{children}</div></div>;
}
function useLayoutEditor({place, part, prep, company, own, startOwn, keep, sharedOnly}){
  const hub = useRecordHub(), data = (hub && hub.data) || {}, uid = layoutUid();
  const store = layoutStoreOf(hub, place), people = store.people || [];
  const setStore = (fn) => hub && hub.setLayouts && hub.setLayouts(all => ({...(all || {}), [place]:fn(((all || {})[place]) || {})}));
  const ownGet = () => own ? own.get() : (((store.personal || {})[uid]) || {})[part];
  const companyGet = () => company && company.get ? company.get() : (store.company || {})[part];
  const effective = layoutResolve(hub, place, part, {own:own ? own.get() : undefined, company:companyGet()});
  // `sharedOnly`: the place's shared layouts, published from another page (My Day's, from the Dashboard) — no layout of one's own there.
  const can = Object.fromEntries(['company', 'people', 'personal'].map(l => [l, layoutCan(place, l) && !(sharedOnly && l === 'personal') && !(l === 'people' && layoutSingle(place))]));
  /* The picker, in two groups (2026-12-21, Mohsin): My Layouts — their own and the ones they published
     for teams & people — and Shared Layouts — the layout for Everyone and the ones someone else published
     (for someone without the Shared tick: those published for them). */
  const me = accessUser();
  const peopleOption = (e) => ({value:`people:${e.id}`, label:`${e.name} · ${audienceText(e, data)}`});
  // Published for them, with this part in it: a layout they may switch to (with Personal).
  const forMe = (e) => !!e && !!me && audienceHas(e, me) && !!e.config && e.config[part] != null;
  const listed = (e) => !layoutSingle(place) && (can.people || (can.personal && forMe(e)));
  /* The layout for Everyone has a name of its own (2026-12-21, Mohsin: "it could be any name" — it
     read Company Default): `companyName`, "Default" until someone holding Shared renames it. */
  const companyName = String(store.companyName || '').trim() || 'Default';
  const myOptions = [...(can.personal ? [{value:'personal', label:'My Layout'}] : []), ...(can.people ? people.filter(e => e.byId === uid).map(peopleOption) : [])];
  const sharedOptions = [...(can.company || can.personal ? [{value:'company', label:`${companyName} · Everyone`}] : []),
    ...people.filter(e => !(can.people && e.byId === uid) && listed(e)).map(peopleOption)];
  const options = [...myOptions.map(o => ({...o, section:'My Layouts'})), ...sharedOptions.map(o => ({...o, section:'Shared Layouts'})),
    ...(can.people ? [{divider:true}, {value:'new', label:'New Layout for Teams & People'}] : [])];
  const choices = options.filter(o => !o.divider);
  const entryOf = (t) => String(t || '').startsWith('people:') ? people.find(e => `people:${e.id}` === t) : null;
  /* It opens on the layout they picked; with none picked, on the layout they're looking at, where
     they may change it — a record layout's for Everyone as before (one for every record); `startOwn`
     (the Dashboard, My Day — each person's own before): their own, unless one published for them applies. */
  const startTarget = () => {
    // The layout they picked, where they picked one.
    const picked = effective.source === 'personal' ? 'personal' : effective.source === 'people' ? `people:${effective.entry.id}` : 'company';
    if(effective.chosen && choices.some(o => o.value === picked)) return picked;
    if(effective.source === 'personal' && can.personal) return 'personal';
    if(startOwn && can.personal && effective.source !== 'people') return 'personal';
    if(effective.source === 'people' && can.people) return `people:${effective.entry.id}`;
    if(effective.source !== 'personal' && effective.source !== 'people' && can.company) return 'company';
    return can.personal ? 'personal' : (choices[0] || {}).value; };
  const valueOf = (t) => { const e = entryOf(t);
    return t === 'personal' ? (ownGet() != null ? ownGet() : effective.value) : t === 'company' ? companyGet() : e ? ((e.config || {})[part] != null ? e.config[part] : companyGet()) : effective.value; };
  /* `prep(value, {reader})` — reader: the value is a shared layout, not the person's own (a shared
     one picked in the picker, or what their own or a new layout starts from). The Dashboard reads a
     shared layout at the reader's own levels, and `keep` writes their changes back at the saved ones. */
  const readerOf = (t) => t === 'personal' ? ownGet() == null && effective.source !== 'personal'
    : t === 'company' || entryOf(t) ? true : effective.source !== 'personal';
  const draftOf = (t) => prep(valueOf(t) == null ? null : JSON.parse(JSON.stringify(valueOf(t))), {reader:readerOf(t)});
  const [state, setState] = React.useState(null);   // {target, draft} while open
  const [ask, setAsk] = React.useState(null);       // {kind: new | publish | delete, value?}
  /* A shared layout (the one for Everyone, one for Teams & People) may hold what its editor isn't
     offered — a Company-level KPI in a layout a Team Lead edits: `keep(next, stored)` leaves that
     in it (2026-12-18; saving dropped it, for everyone the layout is for). */
  const write = (t, v0) => { const e0 = entryOf(t), stored = t === 'company' ? companyGet() : e0 ? (e0.config || {})[part] : null;
    const v = keep && t !== 'personal' && stored != null ? keep(v0, stored) : v0;
    if(t === 'personal') return own ? own.set(v) : setStore(cur => ({...cur, personal:{...(cur.personal || {}), [uid]:{...(((cur.personal || {})[uid]) || {}), [part]:v}}}));
    if(t === 'company') return company && company.set ? company.set(v) : setStore(cur => ({...cur, company:{...(cur.company || {}), [part]:v}}));
    const e = entryOf(t); if(e) setStore(cur => ({...cur, people:(cur.people || []).map(x => x.id === e.id ? {...x, config:{...(x.config || {}), [part]:v}} : x)}));
  };
  const close = () => setState(null);
  /* Which layouts they may change, and which they may use (2026-12-21): with Personal — their own
     and every shared one published for them; Apply on one of those makes it the layout they see
     (`use`), so they switch between their own and a shared one. A shared layout they may not
     change opens read-only (SettingsModalShell greys its sections) and Apply only switches to it. */
  const editCan = (t) => t === 'personal' ? can.personal : t === 'company' ? can.company : can.people;
  const useCan = (t) => { const e = entryOf(t); return can.personal && !!me && (t === 'personal' || t === 'company' || (!!e && audienceHas(e, me))); };
  const setUse = (t) => setStore(cur => ({...cur, use:{...(cur.use || {}), [uid]:{...(((cur.use || {})[uid]) || {}), [part]:t}}}));
  // The same layout, whatever order its keys were written in.
  const sameLayout = (x, y) => { try { return JSON.stringify(prep(JSON.parse(JSON.stringify(x)))) === JSON.stringify(y); } catch(e){ return false; } };
  const apply = (v) => { if(!state) return; const value = v === undefined ? state.draft : v;
    if(state.target === 'new') return setAsk({kind:'new', value});
    /* Apply with nothing changed, by someone with no layout of their own yet: none is made — an
       own layout would pin them to a copy of the layout published for them, and they'd stop
       following it (their own wins). */
    if(state.target === 'personal' && ownGet() == null && sameLayout(value, state.base)) return close();
    if(editCan(state.target)) write(state.target, value);
    if(useCan(state.target)) setUse(state.target);
    close(); };
  // A value for a layout after the window has closed (the Dashboard's Rearrange → Done).
  const applyTo = (t, v) => { if(t === 'new') return setAsk({kind:'new', value:v}); if(editCan(t)) write(t, v); if(useCan(t)) setUse(t); };
  // Their own, every part of it, goes (a person's own Dashboard or My Day where it's kept).
  const resetOwn = () => { if(own) own.set(null);
    setStore(cur => { const p = {...(cur.personal || {})}; delete p[uid]; return {...cur, personal:p}; });
    close(); hub && hub.toast && hub.toast('Your layout was reset'); };
  const target = state && state.target, entry = entryOf(target);
  const hasOwn = ownGet() != null || !!((store.personal || {})[uid]);
  const footerLeft = state && (target === 'personal' && hasOwn ? <StTextAction label="Reset My Layout" onClick={resetOwn}/>
    : target === 'company' && can.company ? <StTextAction label="Rename Layout" onClick={()=>setAsk({kind:'rename'})}/>
    : entry && can.people ? <span style={{display:'flex', gap:16}}><StTextAction label="Publish For" onClick={()=>setAsk({kind:'publish'})}/><StTextAction label="Delete Layout" danger onClick={()=>setAsk({kind:'delete'})}/></span> : null);
  const readOnly = !!state && target !== 'new' && !editCan(target);
  const picker = state && choices.length > 1 && (
    <LayoutPickerBar readOnly={readOnly}><Dropdown required value={target} options={options} ariaLabel="Layout" onChange={(t)=>{ const d = draftOf(t); setState({target:t, draft:d, base:d}); }}
      controlStyle={{border:`1px solid ${T.borderStrong}`, borderRadius:8, padding:'6px 30px 6px 10px', fontSize:13, fontFamily:'inherit', color:T.attioText, background:'#fff'}}/></LayoutPickerBar>);
  const modals = ask && (ask.kind === 'rename'
    ? <PublishForModal title="Rename Layout" primary="Save" levels={['company']} withName="Layout Name" name={companyName} audience={{level:'company'}} onCancel={()=>setAsk(null)}
        onSave={(name)=>{ setStore(cur => ({...cur, companyName:name})); setAsk(null); }}/>
    : ask.kind === 'delete' && entry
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
  return {any:choices.length > 0, isOpen:!!state, target, readOnly, draft:state && state.draft,
    setDraft:(fn) => setState(s => s && {...s, draft:typeof fn === 'function' ? fn(s.draft) : fn}),
    /* `open(t)`: on a given layout (Settings → Layout Settings) — 'company', 'people:<id>', or 'new' (a
       Teams & People layout, starting from the one for Everyone); else where they are. */
    open:(t0) => { const t = typeof t0 === 'string' && (t0 === 'new' || choices.some(o => o.value === t0)) ? t0 : startTarget(), d = draftOf(t === 'new' ? 'company' : t);
      setState({target:t, draft:d, base:d}); }, close, apply, applyTo, write, picker, footerLeft, modals};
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

/* ── Asking a screen for one of its layouts (2026-12-21) ── Settings → Layout Settings shows and
   opens layouts and views that live with their own screens — a list's table and cards, a record's
   side panel — so it asks that screen (`askLayout`, one request at a time), which draws into the
   place the request names (`node`: a Preview window) or opens its own window (`kind:'edit'`).
   A request naming `object` (Leads, Deals, Customers) has App start that page, hidden, if it
   hasn't been opened yet. */
const LAYOUT_ASK = (() => { let cur = null; const subs = new Set();
  return {get:() => cur, set:(x) => { cur = x; subs.forEach(f => f(x)); }, sub:(f) => { subs.add(f); return () => { subs.delete(f); }; }}; })();
function useLayoutAsk(match){
  const [x, setX] = React.useState(() => LAYOUT_ASK.get());
  React.useEffect(() => LAYOUT_ASK.sub(setX), []);
  return x && match(x) ? x : null;
}
const askLayout = (req) => { const r = {...req, id:`ask-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`};
  LAYOUT_ASK.set(r);
  if(req.object) window.dispatchEvent(new CustomEvent('hof-mount-page', {detail:{id:req.object}}));
  return r.id; };
const endLayoutAsk = (id) => { const cur = LAYOUT_ASK.get(); if(cur && (!id || cur.id === id)) LAYOUT_ASK.set(null); };
// A window a screen opens for Settings while it isn't the page on screen: over everything, and shown.
const liftToBody = (el, lift) => !el || !lift ? el : ReactDOM.createPortal(<PageVisibleCtx.Provider value={true}>{el}</PageVisibleCtx.Provider>, document.body);
// A layout's own window, opened once for the request that asked for it (on the layout it names).
function useAskedEdit(ask, ed){
  React.useEffect(() => { if(ask && ask.kind === 'edit'){ ed.open(ask.target || 'company'); endLayoutAsk(ask.id); } }, [ask && ask.id]);
}
/* What a Preview shows can't be used: a click or a drag stops at it (keys still reach Escape); it scrolls. */
const stopUse = (e) => { e.stopPropagation(); if(e.type === 'click') e.preventDefault(); };
function PreviewInert({children, style}){
  return <div onClickCapture={stopUse} onMouseDownCapture={stopUse} onPointerDownCapture={stopUse} onDragStartCapture={stopUse}
    style={{flex:1, minHeight:0, minWidth:0, display:'flex', flexDirection:'column', ...(style || {})}}>{children}</div>;
}
// A list's view drawn into a Preview (a screen answering `kind:'view'`): its rows, its table or its board.
const askedViewPortal = (ask, el) => ask && ask.node && el ? ReactDOM.createPortal(<PageVisibleCtx.Provider value={true}><PreviewInert>{el}</PreviewInert></PageVisibleCtx.Provider>, ask.node) : null;

/* The Preview window (2026-12-21, Mohsin: "a button to preview these views in the settings … for
   table and for the detail page it will open in a modal … for My Day it also opens in a modal"):
   one window for every layout and view — its name, ×, and the layout as people see it, unusable. */
function LayoutPreviewModal({title, head, width = 1240, ground = '#fff', onClose, bodyRef, children}){
  useEscapeClose(onClose);
  return ReactDOM.createPortal(
    <div style={{position:'fixed', inset:0, zIndex:110, display:'flex', alignItems:'center', justifyContent:'center'}} onMouseDown={onClose}>
      <div className="hof-backdrop-in" style={{position:'absolute', inset:0, background:'rgba(16,24,40,.35)'}}/>
      <div className="hof-card-in" role="dialog" aria-label={title} onMouseDown={e=>e.stopPropagation()} style={{position:'relative', width, maxWidth:'calc(100vw - 48px)', height:'calc(100vh - 80px)',
        background:'#fff', borderRadius:12, boxShadow:'0 16px 40px rgba(16,24,40,.2)', display:'flex', flexDirection:'column', overflow:'hidden'}}>
        <div style={{display:'flex', alignItems:'center', gap:12, padding:'16px 20px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
          <span style={{flex:1, minWidth:0, fontSize:15, fontWeight:600, color:T.attioText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{title}</span>
          {head}
          <button onClick={onClose} data-tip="Close" aria-label="Close" style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4, borderRadius:6}}>
            <Icon name="close" size={14} color={T.gray600}/></button>
        </div>
        <div ref={bodyRef} style={{flex:1, minHeight:0, overflow:'auto', background:ground, display:'flex', flexDirection:'column'}}>{children}</div>
      </div>
    </div>, document.body);
}
/* A Preview of something another screen draws (a list's view, a record's side panel): the window
   asks that screen once it's open — again when what it asks changes (a view's Table / Board) — and
   lets it go when it closes. */
function AskedPreviewModal({title, head, width, req, onClose, children}){
  const body = React.useRef(null), reqKey = JSON.stringify(req);
  React.useEffect(() => { const id = askLayout({...req, node:body.current}); return () => endLayoutAsk(id); }, [reqKey]);
  return <LayoutPreviewModal title={title} head={head} width={width} onClose={onClose} bodyRef={body}>{children}</LayoutPreviewModal>;
}

/* ── Settings → CRM Settings → Layout Settings (2026-12-21, Mohsin) ── every layout and view that can
   be shared, by tab: Navigation (it was its own Settings page), each record type (its Side Panel and
   Detail Page — one shared layout each — and its views), the Dashboard and My Day (several shared
   layouts each; My Day's are set here — they were published from the Dashboard's Layout Settings),
   then the tool lists' views. Each layout or view is a card: who it's for, Preview, and Edit or its
   ⋯ where the person may change it. A view is still made and saved on its own list; here its name,
   who it's for, the default and Delete. Shared layouts are edited here and in place, as before.
   A tab shows with the Shared tick on its place (Navigation with Edit Branch Navigation or Manage
   Own Navigation); the page with any tab. */
const LAYOUT_LIST_TABS = [
  {id:'quotes', name:'Quotes', place:'quotesViews', storeKey:'views:qv-all', first:{id:'qv-all', name:'All Quotes'}, page:() => <QuotesPage/>},
  {id:'invoices', name:'Invoices', place:'invoicesViews', storeKey:'views:invoices', first:{id:'iv-all', name:'All Invoices'}, page:() => <InvoicesPage/>},
  {id:'documents', name:'Documents', place:'documentsViews', storeKey:'views:docv-all', first:{id:'docv-all', name:'All Documents'}, page:() => <DocumentsPage/>},
  {id:'forms', name:'Forms', place:'formsViews', storeKey:'views:marketing-forms', first:{id:'fv-all', name:'All Forms'}, page:() => <FormsPage/>},
  {id:'workflows', name:'Workflows', place:'workflowsViews', storeKey:'views:wfl-all', first:{id:'wfl-all', name:'All Workflows'}, page:(p) => <WorkflowsPage data={p.data} setData={p.setData} previewOnly/>},
];
const RECORD_VIEW_KEYS = {contacts:{storeKey:'views:contacts', first:() => ({id:'v1', name:`All ${typePlural('contacts', 'Leads')}`})},
  deals:{storeKey:'views:dv-all', first:() => ({id:'dv-all', name:`All ${typePlural('deals', 'Deals')}`})},
  customers:{storeKey:'views:cv-all', first:() => ({id:'cv-all', name:`All ${typePlural('customers', 'Customers')}`})}};
function layoutSettingsTabs(){
  const shared = (place) => layoutCan(place, 'company');
  return [
    (navBranchCan() || navOwnCan()) && {id:'navigation', name:'Navigation'},
    ...hubObjects().filter(o => RECORD_VIEW_KEYS[o] && recordTypeCan(o) && (shared(`${o}Views`) || shared(`${o}Layout`))).map(o => ({id:o, name:typePlural(o, {contacts:'Leads', deals:'Deals', customers:'Customers'}[o]), object:o})),
    shared('dashboardLayout') && {id:'dashboard', name:'Dashboard'},
    shared('myDayLayout') && {id:'myDay', name:'My Day'},
    ...LAYOUT_LIST_TABS.filter(t => shared(t.place) && navCan(t.id)),
  ].filter(Boolean);
}
const layoutCardGrid = {display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap:16};
// A tab's cards; with a title where the tab holds more than one kind (a record type: Record Layout, Views).
function LayoutSection({title, children}){
  return <section style={{display:'flex', flexDirection:'column', gap:12}}>
    {title && <span style={{fontSize:14, fontWeight:600, color:T.attioText}}>{title}</span>}
    <div style={layoutCardGrid}>{children}</div>
  </section>;
}
const fmtPublished = (x) => x && x.publishedAt ? `${x.by || 'Someone'} · ${new Date(x.publishedAt).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'})}` : null;
/* One card for every layout and view: its mark, name, who it's for, and under it what it is and
   who published it; Preview always, Edit where the person may change it, the rest in its ⋯. */
// `editMenu`: Edit opens a small menu of what can be edited (a record view: Table Settings, Card Settings).
function LayoutCard({icon, name, meta, sub, onPreview, onEdit, editLabel = 'Edit', editMenu, menu}){
  const [editOpen, setEditOpen] = React.useState(false);
  const editBtn = <StSecondary label={<span style={{display:'inline-flex', alignItems:'center', gap:6}}><Icon name="edit" size={13} color={T.gray800}/>{editLabel}</span>}
    onClick={editMenu ? ()=>setEditOpen(o => !o) : onEdit}/>;
  return (
    <div style={{border:`1px solid ${T.borderStrong}`, borderRadius:12, background:'#fff', padding:16, display:'flex', flexDirection:'column', gap:14, minWidth:0}}>
      <div style={{display:'flex', alignItems:'flex-start', gap:12, minWidth:0}}>
        <span aria-hidden="true" style={{width:32, height:32, borderRadius:10, flexShrink:0, display:'inline-flex', alignItems:'center', justifyContent:'center',
          background:T.headerBg, boxShadow:`inset 0 0 0 1px ${T.attioLine}`}}><Icon name={icon} size={15} color={T.black}/></span>
        <div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:2}}>
          <span style={{fontSize:14, fontWeight:600, color:T.attioText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{name}</span>
          {meta && <span style={{fontSize:12.5, color:T.attioMuted, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{meta}</span>}
          {sub && <span style={{fontSize:12.5, color:T.attioMuted, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{sub}</span>}
        </div>
        {menu && menu.length > 0 && <RowActionsMenu title={`${name} Actions`} width={200} items={menu}/>}
      </div>
      <div style={{display:'flex', gap:8, marginTop:'auto'}}>
        <StSecondary label={<span style={{display:'inline-flex', alignItems:'center', gap:6}}><Icon name="eye" size={13} color={T.gray800}/>Preview</span>} onClick={onPreview}/>
        {editMenu && editMenu.length > 0 ? <div style={{position:'relative'}}>{editBtn}
            <MenuShell open={editOpen} onClose={()=>setEditOpen(false)} width={190}>
              {editMenu.map(it => <MenuItem key={it.label} icon={it.icon && <Icon name={it.icon} size={14} color={T.gray800}/>} label={it.label} onClick={()=>{ setEditOpen(false); it.onClick(); }}/>)}
            </MenuShell></div>
          : onEdit && editBtn}
      </div>
    </div>
  );
}

// Rename: the name only (a view or a shared layout).
function LayoutRenameModal({title, label, name, onCancel, onSave}){
  const [nm, setNm] = React.useState(name || ''), ok = !!nm.trim();
  return <StModal title={title} primary="Save" canSubmit={ok} onCancel={onCancel} onSubmit={()=>ok && onSave(nm.trim())} width={440} zIndex={122}>
    <div><label style={fieldLabel}>{label}<Req/></label>
      <input autoFocus value={nm} onChange={e=>setNm(e.target.value)} onKeyDown={e=>{ if(e.key === 'Enter' && ok) onSave(nm.trim()); }} style={fieldInput}/></div>
  </StModal>;
}

/* A list's views as cards: the shared ones (for Everyone, for Teams & People) — a person's own views
   stay theirs. Rename, Publish For, Make Default for Everyone and Delete where the person may
   change the view (as in the list's own Layout Settings); the last view isn't deleted. A list never
   opened has its first view only, to preview. */
/* `creating` / `onCreated` (the tab row's New View, 2026-12-21): a new view — its name and Publish For —
   a copy of the view for Everyone that opens first (else the first), to change with Edit or on its list.
   Here a view is its table and, on a record type, its board's cards (2026-12-21, Mohsin: "These views
   are only for the tables and the card of the Kanban view … filter is not part of it", nor sorting):
   Preview shows the table — on a record type with a Table / Board switch — over every record, no
   filters, search or sort; Edit opens Table Settings, and on a record type Card Settings too, opened
   by its list (`kind:'viewEdit'`, `section`) and saved straight into the view; a new view takes the
   columns and cards only. On its list a view keeps its filters and sort as before. */
function ViewCards({place, storeKey, first, object, page, pageProps, creating, onCreated}){
  const hub = useRecordHub(), data = (hub && hub.data) || {};
  const [saved, setSaved] = useSlice(storeKey);
  const stored = Array.isArray(saved) && saved.length > 0;
  const views = stored ? saved : [first];
  const setViews = (fn) => setSaved(vs => { const cur = Array.isArray(vs) && vs.length ? vs : [first]; return typeof fn === 'function' ? fn(cur) : fn; });
  const access = useViewAccess({place, storeKey, views, setViews});
  const shared = views.filter(v => audienceOf(v).level !== 'personal');
  const [preview, setPreview] = React.useState(null), [renaming, setRenaming] = React.useState(null), [publishing, setPublishing] = React.useState(null), [deleting, setDeleting] = React.useState(null);
  const [listOn, setListOn] = React.useState(false);   // a list that isn't kept open, mounted (hidden) once a view is edited from here
  const editView = (v, section) => { if(page) setListOn(true); setTimeout(() => askLayout({kind:'viewEdit', place, viewId:v.id, object, section}), page ? 60 : 0); };
  const sharedLevels = access.levels.filter(l => l !== 'personal');
  const createView = (name, audience) => { const src = views.find(v => audienceOf(v).level === 'company' && v.isDefault) || views[0] || first;
    const {defaultFor, defaultAt, isDefault, filters, sort, search, ...rest} = src || {};   // the columns and cards, not what it filters or how it sorts
    setViews(vs => [...vs, {...rest, id:`v-${Date.now().toString(36)}`, name, hidden:false, viewMode:'table', filters:{nodes:[]}, sort:null, search:'', ...access.published(audience)}]); onCreated && onCreated(); };
  return <>
    <LayoutSection title={object ? 'Views' : null}>
      {shared.map(v => { const mine = access.canEdit(v);
        return <LayoutCard key={v.id} icon="tableView" name={v.name || 'Untitled view'} meta={access.audienceLabel(v)}
          sub={fmtPublished(v)} onPreview={()=>setPreview({v, mode:'table'})} onEdit={mine ? ()=>editView(v, 'table') : undefined}
          editMenu={mine && object ? [{label:'Table Settings', icon:'tableView', onClick:()=>editView(v, 'table')}, {label:'Card Settings', icon:'kanbanView', onClick:()=>editView(v, 'cards')}] : undefined}
          menu={!mine ? [] : [
            {label:'Rename', onClick:()=>setRenaming(v)},
            ...(access.levels.length ? [{label:'Publish For', onClick:()=>setPublishing(v)}] : []),
            ...(access.canCompanyDefault(v) ? [{label:'Make Default for Everyone', onClick:()=>access.makeCompanyDefault(v.id)}] : []),
            ...(views.length > 1 ? [{label:'Delete', danger:true, onClick:()=>setDeleting(v)}] : [])]}/>; })}
    </LayoutSection>
    {listOn && page && <div style={{display:'none'}}>{page(pageProps || {})}</div>}
    {creating && <PublishForModal title="New View" primary="Create View" levels={sharedLevels.length ? sharedLevels : access.levels} withName="View Name" name=""
      onCancel={()=>onCreated && onCreated()} onSave={createView}/>}
    {preview && <AskedPreviewModal title={`Preview · ${preview.v.name}`} req={{kind:'view', place, viewId:preview.v.id, object, mode:preview.mode}} onClose={()=>setPreview(null)}
      head={object ? <TableBoardSwitch mode={preview.mode} onChange={(mode)=>setPreview(p => ({...p, mode}))}/> : null}>
      {/* A list that isn't kept open draws its view from here, hidden: only the view shows. */}
      {page && !listOn && <div style={{display:'none'}}>{page(pageProps || {})}</div>}
    </AskedPreviewModal>}
    {renaming && <LayoutRenameModal title="Rename View" label="View Name" name={renaming.name}
      onCancel={()=>setRenaming(null)} onSave={(name)=>{ setViews(vs => vs.map(x => x.id === renaming.id ? {...x, name} : x)); setRenaming(null); }}/>}
    {publishing && <PublishForModal title="Publish For" primary="Publish" levels={access.levels} audience={audienceOf(publishing)}
      onCancel={()=>setPublishing(null)} onSave={(_, audience)=>{ access.republish(publishing.id, audience); setPublishing(null); }}/>}
    {deleting && <StModal title="Delete View" primary="Delete View" danger onCancel={()=>setDeleting(null)}
      onSubmit={()=>{ setViews(vs => { const next = vs.filter(x => x.id !== deleting.id); return next.length ? next : vs; }); setDeleting(null); }}>
      <div style={stTextB}>"{deleting.name}" will be deleted. This can't be undone.</div>
    </StModal>}
  </>;
}

/* A place's shared layouts (the Dashboard, My Day) as cards: the one for Everyone, then each one for
   Teams & People — Edit opens its Layout Settings on it; Rename, Publish For and Delete in its ⋯. */
function SharedLayoutCards({place, part, icon, companyValue, onEdit, onPreview}){
  const hub = useRecordHub(), data = (hub && hub.data) || {};
  const store = layoutStoreOf(hub, place), setStore = (fn) => hub && hub.setLayouts && hub.setLayouts(all => ({...(all || {}), [place]:fn(((all || {})[place]) || {})}));
  const companyName = String(store.companyName || '').trim() || 'Default';
  const people = (store.people || []).filter(e => e.config && e.config[part] != null);
  const [ask, setAsk] = React.useState(null);   // {kind: rename | publish | delete, entry?}
  return <>
    <LayoutSection>
      <LayoutCard icon={icon} name={companyName} meta="Everyone" onPreview={()=>onPreview(companyName, companyValue)} onEdit={()=>onEdit('company')}
        menu={[{label:'Rename', onClick:()=>setAsk({kind:'rename'})}]}/>
      {people.map(e => <LayoutCard key={e.id} icon={icon} name={e.name} meta={audienceText(e, data)} sub={fmtPublished(e)}
        onPreview={()=>onPreview(e.name, e.config[part])} onEdit={()=>onEdit(`people:${e.id}`)}
        menu={[{label:'Rename', onClick:()=>setAsk({kind:'rename', entry:e})}, {label:'Publish For', onClick:()=>setAsk({kind:'publish', entry:e})},
          {label:'Delete Layout', danger:true, onClick:()=>setAsk({kind:'delete', entry:e})}]}/>)}
    </LayoutSection>
    {ask && ask.kind === 'rename' && <LayoutRenameModal title="Rename Layout" label="Layout Name" name={ask.entry ? ask.entry.name : companyName} onCancel={()=>setAsk(null)}
      onSave={(name)=>{ setStore(cur => ask.entry ? {...cur, people:(cur.people || []).map(x => x.id === ask.entry.id ? {...x, name} : x)} : {...cur, companyName:name}); setAsk(null); }}/>}
    {ask && ask.kind === 'publish' && <PublishForModal title="Publish For" primary="Publish" levels={['people']} withName="Layout Name" name={ask.entry.name} audience={ask.entry.audience}
      onCancel={()=>setAsk(null)} onSave={(name, audience)=>{ setStore(cur => ({...cur, people:(cur.people || []).map(x => x.id === ask.entry.id ? {...x, name, audience, ...publishStamp()} : x)})); setAsk(null); }}/>}
    {ask && ask.kind === 'delete' && <StModal title="Delete Layout" primary="Delete Layout" danger onCancel={()=>setAsk(null)}
      onSubmit={()=>{ setStore(cur => ({...cur, people:(cur.people || []).filter(x => x.id !== ask.entry.id)})); setAsk(null); }}>
      <div style={stTextB}>"{ask.entry.name}" will be deleted. {audienceText(ask.entry, data)} will see the layout that comes next.</div>
    </StModal>}
  </>;
}

function LayoutSettingsPage({data, setData, nav, setNav, branchNav, setBranchNav}){
  const hub = useRecordHub();
  const tabs = layoutSettingsTabs();
  const [tabId, setTab] = useRoutedState('tab', (tabs[0] || {}).id, (id) => tabs.some(t => t.id === id));
  const tab = tabs.find(t => t.id === tabId) || tabs[0];
  const [preview, setPreview] = React.useState(null);   // {title, kind, …}
  const [editing, setEditing] = React.useState(null);   // {kind, target?}
  const [creatingView, setCreatingView] = React.useState(false);   // the tab row's New View
  if(!tab) return null;
  const me = accessUser();
  const recordCards = (o) => {
    const one = layoutCan(`${o}Layout`, 'company'), rv = RECORD_VIEW_KEYS[o];
    return <>
      {one && <LayoutSection title="Record Layout">
        <LayoutCard icon="openRecord" name="Side Panel" meta="Everyone" onPreview={()=>setPreview({kind:'panel', object:o, title:`Preview · ${typeSingular(o, 'Record')} Side Panel`})}
          onEdit={()=>askLayout({kind:'edit', place:`${o}Layout`, object:o, target:'company'})}/>
        <LayoutCard icon="expand" name="Detail Page" meta="Everyone" onPreview={()=>setPreview({kind:'detail', object:o, title:`Preview · ${typeSingular(o, 'Record')} Detail Page`})}
          onEdit={()=>setEditing({kind:'detail', object:o})}/>
      </LayoutSection>}
      {layoutCan(`${o}Views`, 'company') && <ViewCards key={o} place={`${o}Views`} storeKey={rv.storeKey} first={rv.first()} object={o}
        creating={creatingView} onCreated={()=>setCreatingView(false)}/>}
    </>;
  };
  const navCards = <LayoutSection>
    {navBranchCan() && <LayoutCard icon="listBullets" name="Company-wide Navigation" meta="Everyone" onPreview={()=>setPreview({kind:'nav', nav:branchNav, title:'Preview · Company-wide Navigation'})}
      onEdit={()=>setEditing({kind:'nav', which:'company'})}/>}
    {navOwnCan() && <LayoutCard icon="listBullets" name="Personal Navigation" meta="Only Me" onPreview={()=>setPreview({kind:'nav', nav, title:'Preview · Personal Navigation'})}
      onEdit={()=>setEditing({kind:'nav', which:'personal'})} editLabel="Customize"/>}
  </LayoutSection>;
  const list = LAYOUT_LIST_TABS.find(t => t.id === tab.id);
  const body = tab.id === 'navigation' ? navCards
    : tab.object ? recordCards(tab.object)
    : tab.id === 'dashboard' ? <SharedLayoutCards place="dashboardLayout" part="dashboard" icon="dashboard" companyValue={dashCompanyOf(hub, me)}
        onEdit={(t)=>setEditing({kind:'dashboard', target:t})} onPreview={(name, value)=>setPreview({kind:'dashboard', value, title:`Preview · ${name}`})}/>
    : tab.id === 'myDay' ? <SharedLayoutCards place="myDayLayout" part="myDay" icon="home" companyValue={(layoutStoreOf(hub, 'myDayLayout').company || {}).myDay || null}
        onEdit={(t)=>setEditing({kind:'myDay', target:t})} onPreview={(name, value)=>setPreview({kind:'myDay', value, title:`Preview · ${name}`})}/>
    : list ? <ViewCards key={list.id} place={list.place} storeKey={list.storeKey} first={list.first} page={list.page} pageProps={{data, setData}}
        creating={creatingView} onCreated={()=>setCreatingView(false)}/> : null;
  // A tab with views (a record type, a list) has New View on its row, for whoever may publish one there.
  const viewsPlace = tab.object ? `${tab.object}Views` : list ? list.place : null;
  const nv = editing && editing.kind === 'nav' ? editing : null;
  return (
    <SettingsPage>
      {/* The tabs that fit, the rest under "<n> More" (shared.jsx FitTabs), as a Settings page's first row. */}
      <div style={{display:'flex', alignItems:'flex-end', gap:8, borderBottom:`1px solid ${T.borderStrong}`}}>
        <FitTabs items={tabs} active={tab.id} onSelect={setTab} look="tab" noun="Tabs" align="flex-end"
          renderTab={(t, on) => <UtTab key={t.id} label={t.name} active={on} onClick={()=>setTab(t.id)}/>}/>
        {/* The Dashboard and My Day have several shared layouts: New Layout (for Teams & People), on the tabs' row. */}
        {(tab.id === 'dashboard' || tab.id === 'myDay') && <div style={{flexShrink:0, paddingBottom:8}}><NewButton label="New Layout" onClick={()=>setEditing({kind:tab.id, target:'new'})}/></div>}
        {viewsPlace && layoutCan(viewsPlace, 'company') && <div style={{flexShrink:0, paddingBottom:8}}><NewButton label="New View" onClick={()=>setCreatingView(true)}/></div>}
      </div>
      <div style={{display:'flex', flexDirection:'column', gap:28, paddingTop:20}}>{body}</div>
      {preview && preview.kind === 'panel' && <AskedPreviewModal title={preview.title} width={520} req={{kind:'panelPreview', place:`${preview.object}Layout`, object:preview.object}} onClose={()=>setPreview(null)}/>}
      {preview && preview.kind === 'detail' && <LayoutPreviewModal title={preview.title} onClose={()=>setPreview(null)}><RecordDetailPreview object={preview.object}/></LayoutPreviewModal>}
      {preview && preview.kind === 'nav' && <LayoutPreviewModal title={preview.title} width={520} ground={T.pageBg} onClose={()=>setPreview(null)}><NavPreview nav={preview.nav}/></LayoutPreviewModal>}
      {preview && (preview.kind === 'dashboard' || preview.kind === 'myDay') && <LayoutPreviewModal title={preview.title} ground={T.pageBg} onClose={()=>setPreview(null)}>
        <PreviewInert><DashboardPage part={preview.kind === 'myDay' ? 'day' : 'full'} preview={preview.value || {}}/></PreviewInert></LayoutPreviewModal>}
      {editing && editing.kind === 'detail' && <RecordLayoutEditor object={editing.object} onClose={()=>setEditing(null)}/>}
      {editing && editing.kind === 'dashboard' && <DashboardLayoutEditor target={editing.target} onClose={()=>setEditing(null)}/>}
      {editing && editing.kind === 'myDay' && <MyDayLayoutPublisher target={editing.target} onClose={()=>setEditing(null)}/>}
      {nv && <NavEditModal nav={nv.which === 'company' ? branchNav : nav} title={nv.which === 'company' ? 'Company-wide Navigation' : 'Personal Navigation'}
        onClose={()=>setEditing(null)} onSave={(next)=>{ (nv.which === 'company' ? setBranchNav : setNav)(next); setEditing(null); }}/>}
    </SettingsPage>
  );
}

Object.assign(window, {LAYOUT_LEVELS, LAYOUT_PLACES, layoutDefaults, layoutsFrom, layoutsForPreset, withLayoutPresetTicks, layoutCan, layoutAnyCan, layoutUid,
  audienceOf, audienceHas, audienceText, audienceEditCan, PublishForModal, useViewAccess, layoutStoreOf, layoutResolve, layoutPart, layoutWeave, useLayoutEditor, LayoutsViewsEditor,
  layoutSingle, useLayoutAsk, askLayout, endLayoutAsk, liftToBody, useAskedEdit, PreviewInert, askedViewPortal, LayoutPreviewModal, LayoutSettingsPage, layoutSettingsTabs});
