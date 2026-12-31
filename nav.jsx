/* HOF Pulse ERP — CRM navigation.

   Default structure (product definition): Dashboard and My Day (each shown by its permission —
   2026-11-26, `navCan`), then five expandable/collapsible groups — Marketing, Pre-Sales, Sales,
   Tools, Administrative (Reports, Team Call Performance, Workflows, Settings). Settings is
   always shown: it can't be hidden, nor can the Administrative group. In Marketing only Forms
   shows by default (Campaigns, SEO, Socials and Ads are hidden until an
   admin shows them — Customize, or Settings → Layout Settings → Navigation). Brand is a CRM Settings page
   (Settings → Brand, 2026-11-16; it was in Marketing). Groups are set apart by
   generous negative space so the sidebar reads as calm, distinct sections. Customize, pinned at the
   bottom, opens Navigation Management: hide / unhide any entry or item, and reorder the
   top-level entries and the items inside each group (items stay in their group, so the
   hierarchy holds). Changes apply on Save, as in Settings → Layout Settings → Navigation. The collapsed sidebar is the standard icons-only
   rail with tooltips. Since 2026-11-26 everyone has their own navigation, starting from the branch's:
   Customize changes one's own (Manage Own Navigation), Settings → Layout Settings → Navigation the branch's (Edit
   Branch Navigation) — app.jsx `userNavs`.

   Every item navigates; pages whose content isn't specified say so on the canvas. */

const CRM_NAV_DEFAULT = () => ([
  {id:'dashboard', label:'Dashboard', icon:'dashboard', hidden:false},
  {id:'myDay', label:'My Day', icon:'home', hidden:false},
  {id:'marketing', label:'Marketing', group:true, hidden:false, items:[
    {id:'campaigns',   label:'Campaigns',    icon:'campaigns', hidden:true},
    {id:'seo',         label:'SEO',          icon:'seo',       hidden:true},
    {id:'socials',     label:'Socials',      icon:'socials',   hidden:true},
    {id:'ads',         label:'Ads',          icon:'ads',       hidden:true},
    {id:'forms',       label:'Forms',        icon:'forms',     hidden:false},
  ]},
  {id:'preSales', label:'Pre-Sales', group:true, hidden:false, items:[
    {id:'contacts', label:'Leads', icon:'contacts', hidden:false},
    {id:'deals',    label:'Deals',    icon:'deals',    hidden:false},
  ]},
  {id:'sales', label:'Sales', group:true, hidden:false, items:[
    {id:'customers', label:'Customers', icon:'customers', hidden:false},
  ]},
  {id:'tools', label:'Tools', group:true, hidden:false, items:[
    {id:'calls',    label:'Calls',    icon:'call',        hidden:false},
    {id:'tasks',    label:'Tasks',    icon:'tasks',       hidden:false},
    {id:'emails',   label:'Emails',   icon:'envelope',    hidden:false},
    {id:'whatsapp', label:'WhatsApp', icon:'whatsapp',    hidden:false},
    {id:'meetings', label:'Meetings', icon:'videoCamera', hidden:false},
    {id:'notes',    label:'Notes',    icon:'notepad',     hidden:false},
    {id:'quotes',   label:'Quotes',   icon:'quote',       hidden:false},
    {id:'invoices', label:'Invoices', icon:'invoice',       hidden:false},
    {id:'documents', label:'Documents', icon:'files',     hidden:false},
  ]},
  {id:'automation', label:'Administrative', group:true, hidden:false, items:[
    {id:'reports',   label:'Reports',   icon:'analytical',   hidden:false},
    {id:'callPerformance', label:'Team Call Performance', icon:'gauge', hidden:false},
    {id:'workflows', label:'Workflows', icon:'workflows',    hidden:false},
    {id:'settings',  label:'Settings',  icon:'settingsGear', hidden:false},
  ]},
]);
// Always in the navigation: Settings, and the group it's in.
const NAV_ALWAYS_SHOWN = ['settings', 'automation'];

/* Settings' secondary navigation (product definition): four collapsible groups, in this
   order. Ids are prefixed so they never collide with main-nav ids (Tasks, Calls, …).
   Tools (2026-11-30, Mohsin) is the signed-in person's own: their Email, Calls, Meetings and
   Calendar connections, their Booking Link and their Notifications — always theirs (no
   permission; no company connections; My Settings is gone). */
const CRM_SETTINGS_NAV = [
  {id:'settings.tools', label:'Tools', group:true, items:[
    {id:'settings.email',    label:'Email',    icon:'envelope'},
    {id:'settings.calls',    label:'Calls',    icon:'call'},
    {id:'settings.meetings', label:'Meetings', icon:'videoCamera'},
    {id:'settings.calendar', label:'Calendar', icon:'calendar'},
    {id:'settings.booking',  label:'Booking Link',  icon:'externalLink'},   // booking.jsx BookingLinkSettings
    {id:'settings.notifications', label:'Notifications', icon:'notification'},   // notifications.jsx NotificationSettingsPage
  ]},
  {id:'settings.crm', label:'CRM Settings', group:true, items:[
    {id:'settings.defaults',      label:'General',       icon:'sliders'},   // General (2026-11-30; it was Defaults)
    {id:'settings.usersTeams',    label:'Users & Teams', icon:'usersThree'},
    {id:'settings.goals',         label:'Goals',         icon:'target'},
    {id:'settings.commission',    label:'Commission',    icon:'coins'},
    {id:'settings.ads',           label:'Ads',           icon:'ads'},   // lead ads: Meta accounts, pages and forms (ads.jsx, 2026-11-24)
    {id:'settings.layouts',       label:'Layout Settings', icon:'overview'},   // every shared layout and view, Navigation among them (2026-12-21 — layouts.jsx LayoutSettingsPage)
    {id:'settings.brand',         label:'Brand',         icon:'brand'},
    {id:'settings.sequenceEnrollments', label:'Sequence Control', icon:'forward'},
    {id:'settings.teammateControl', label:'Teammate Control', icon:'sparkle'},   // the Smart Teammates at work (aiTeammates.jsx, 2026-12-28)
    {id:'settings.history',       label:'Settings History', icon:'clock'},   // every Settings & Administration change (settingsHistory.jsx, 2026-11-26)
  ]},
  {id:'settings.data', label:'Data Management', group:true, items:[
    {id:'settings.objects',         label:'Records',          icon:'cube'},
    {id:'settings.properties',      label:'Properties',       icon:'listBullets'},
    {id:'settings.pipelines',       label:'Pipelines',        icon:'kanbanView'},
    {id:'settings.importExport',    label:'Import & Export',  icon:'arrowsDownUp'},
    {id:'settings.recentlyDeleted', label:'Recently Deleted', icon:'trash'},   // what was deleted in the last 90 days, and Restore (recentlyDeleted.jsx, 2026-12-23)
  ]},
  /* Templates (2026-12-10, Mohsin: "a separate thing like Data Management"): every kind of template,
     each its own page — Email Templates and Quote Templates were one Templates page with two tabs. */
  {id:'settings.templatesGroup', label:'Templates', group:true, items:[
    {id:'settings.emailTemplates',  label:'Email Templates',  icon:'envelope'},
    {id:'settings.quoteTemplates',  label:'Quote Templates',  icon:'quote'},
    {id:'settings.documentTemplates', label:'Document Templates', icon:'files'},
    {id:'settings.emailSequences',  label:'Email Sequences',  icon:'listBullets'},
    {id:'settings.playbooks',       label:'Playbooks',        icon:'playbook'},
    {id:'settings.customerProfile', label:'Customer Profile', icon:'profile'},
  ]},
];
/* Default pages — where a module or section opens, with no in-between "Select an item" screen:
   CRM opens on its Dashboard (or, if that's hidden in Customize, the first page shown); Settings
   opens on its first page, Email. */
const SETTINGS_DEFAULT_PAGE = 'settings.email';
/* Which Settings pages the person may open (Edit Permissions, 2026-11-26) — a page's View, or any
   of its ticks where it has no View. Tools' pages (one's own — 2026-11-30) aren't here: always open
   (Notifications read-only without Edit own notification settings). */
const anyTemplate = (kinds) => kinds.some(k => ['view', 'use'].some(a => templateCan(k, a)));
const SETTINGS_PAGE_CAN = {
  'settings.defaults':() => defaultsCan() || ratesCan(),
  'settings.usersTeams':() => usersTeamsTabsFor().length > 0,
  'settings.goals':() => goalsCan('view'), 'settings.commission':() => commissionCan('view'),
  'settings.ads':() => adsCan('view'), 'settings.layouts':() => layoutSettingsTabs().length > 0, 'settings.brand':() => brandCan('view') || brandCan('signature'),
  'settings.sequenceEnrollments':() => anyTemplate(['emailSequences']), 'settings.teammateControl':() => springCan('teammates'), 'settings.history':() => settingsHistoryCan(),
  'settings.objects':() => adminRecordsCan('view'),
  'settings.properties':() => ADMIN_RECORD_OBJECTS.some(o => adminPropertyCan(o, 'view')),
  'settings.pipelines':() => ADMIN_RECORD_OBJECTS.some(o => pipelineAdminCan(o, 'view')),
  'settings.customerProfile':() => profileFormCan('view'),   // Customer Profile templates' View (2026-12-01)
  'settings.emailTemplates':() => anyTemplate(['emailTemplates']), 'settings.quoteTemplates':() => anyTemplate(['quoteTemplates']), 'settings.documentTemplates':() => anyTemplate(['documentTemplates']),
  'settings.emailSequences':() => anyTemplate(['emailSequences']), 'settings.playbooks':() => anyTemplate(['playbooks']),
  'settings.importExport':() => typeof hubObjects !== 'function' || hubObjects().some(importExportCan) || importHistoryAllCan(),
  'settings.recentlyDeleted':() => recentlyDeletedCan(),
};
const settingsPageCan = (id) => { const f = SETTINGS_PAGE_CAN[id]; return !f || !!f(); };
const settingsPagesShown = () => CRM_SETTINGS_NAV.flatMap(g => g.items.map(x => x.id)).filter(settingsPageCan);
// Settings shows while any of its pages may be opened; it opens on the first.
const settingsAny = () => settingsPagesShown().length > 0;
const settingsFirstPage = () => settingsPagesShown()[0] || SETTINGS_DEFAULT_PAGE;
/* Who may see a navigation item (Edit Permissions, 2026-11-26): Dashboard and My Day — their own
   switches; Team Call Performance — Spring → Team Call Performance; Workflows — Workflows → View;
   Forms and Reports — any of theirs. */
const navCan = (id) => id === 'settings' ? settingsAny() : id === 'dashboard' ? dashNavCan() : id === 'myDay' ? myDayNavCan() : id === 'callPerformance' ? springCan('callPerformance')
  : id === 'workflows' ? workflowCan('view') : id === 'forms' ? formsAny() : id === 'reports' ? reportsAny()
  // A record type's page: the type on and its View (2026-12-01); a Tools page: that tool's View on some record type.
  : ['contacts', 'deals', 'customers'].includes(id) ? recordTypeCan(id) : TOOL_PAGE_TOOL[id] || id === 'emails' ? toolPageCan(id) : true;
// The first page shown that the person may see — the Dashboard, else My Day (an employee), else the next.
const crmDefaultPage = (nav) => {
  const shown = (list) => (list || []).filter(x => !x.hidden).flatMap(x => x.group ? shown(x.items) : [x.id]);
  const ids = shown(nav).filter(id => id !== 'settings' && navCan(id));
  // …except whoever has My Cases (a case manager, myCases.jsx): their to-dos first.
  if(ACCESS_ON() && ids.includes('myDay') && myDayWidgetCan('myCases')) return 'myDay';
  return ids.includes('dashboard') ? 'dashboard' : ids[0] || settingsFirstPage();
};
const isSettingsPage = (id) => id === 'settings' || (typeof id === 'string' && id.startsWith('settings.'));

/* Objects (Settings → Objects) appear in the navigation group they're assigned to: an Object's
   entry moves into its group (keeping its icon and visibility), takes the Object's name, and a
   new Object is added at the end of its group. Everything else in the nav is unchanged. */
const NAV_GROUP_IDS = {'Marketing':'marketing', 'Pre-Sales':'preSales', 'Sales':'sales', 'Tools':'tools', 'Administrative':'automation', 'Automation':'automation'};
// Forms is a Marketing page (forms.jsx), not a record type, so it isn't listed here.
const OBJECT_NAV_ICONS = {contacts:'contacts', deals:'deals', customers:'customers', service:'services'};
/* Items of record types that no longer exist (deleted, or removed defaults such as Services)
   leave the navigation; the other items are untouched. */
const isObjectNavItem = (id) => !!OBJECT_NAV_ICONS[id] || String(id).startsWith('obj-');
// Entries removed from the product (saved navigation may still list them): Lead Scoring.
const REMOVED_NAV_IDS = ['leadScoring', 'services', 'brand'];   // Services: removed (2026-12-29); Brand: now Settings → Brand
// Entries added to the product since a navigation was saved join their group, after `after` (no group: the top level).
const ADDED_NAV_ITEMS = [{after:'dashboard', item:{id:'myDay', label:'My Day', icon:'home', hidden:false}},
  {group:'automation', after:'reports', item:{id:'callPerformance', label:'Team Call Performance', icon:'gauge', hidden:false}},
  {group:'marketing', after:'ads', item:{id:'forms', label:'Forms', icon:'forms', hidden:false}},
  {group:'tools', after:'emails', item:{id:'whatsapp', label:'WhatsApp', icon:'whatsapp', hidden:false}},   // whatsapp.jsx (2026-12-31)
  {group:'tools', after:'quotes', item:{id:'documents', label:'Documents', icon:'files', hidden:false}},
  {group:'tools', after:'quotes', item:{id:'invoices', label:'Invoices', icon:'invoice', hidden:false}}];
// Groups renamed since a navigation was saved: the Automation group (once Workflows) is Administrative.
const RENAMED_NAV_GROUPS = {automation:'Administrative'};
function navWithObjects(nav, objects){
  const ids = new Set((objects || []).map(o => o.id));
  const next = nav.map(e => e.group ? {...e, label:RENAMED_NAV_GROUPS[e.id] || e.label, items:e.items.filter(x => !REMOVED_NAV_IDS.includes(x.id) && (!isObjectNavItem(x.id) || ids.has(x.id))).map(x => x.id === 'invoices' ? {...x, icon:'invoice'} : x)} : e)
    .filter(e => e.group || !isObjectNavItem(e.id) || ids.has(e.id));
  /* Settings is in the Administrative group (a navigation saved before had it on its own, last)
     and is always shown, as is that group. */
  const admin = next.find(e => e.group && e.id === 'automation'), top = next.findIndex(e => !e.group && e.id === 'settings');
  if(admin){
    if(top >= 0) next.splice(top, 1);
    admin.hidden = false;
    admin.items = admin.items.some(x => x.id === 'settings') ? admin.items.map(x => x.id === 'settings' ? {...x, hidden:false} : x)
      : [...admin.items, {id:'settings', label:'Settings', icon:'settingsGear', hidden:false}];
  } else if(top >= 0) next[top] = {...next[top], hidden:false};
  ADDED_NAV_ITEMS.forEach(({group, after, item}) => {
    if(!group){ if(next.some(e => e.id === item.id)) return; const i = next.findIndex(e => e.id === after); next.splice(i >= 0 ? i + 1 : 0, 0, {...item}); return; }
    const g = next.find(e => e.id === group);
    if(!g || next.some(e => e.group && e.items.some(x => x.id === item.id))) return;
    const i = g.items.findIndex(x => x.id === after);
    g.items = i >= 0 ? [...g.items.slice(0, i + 1), {...item}, ...g.items.slice(i + 1)] : [...g.items, {...item}];
  });
  (objects || []).forEach(o => {
    const group = next.find(e => e.id === NAV_GROUP_IDS[o.group]);
    if(!group) return;
    let item = null;
    next.forEach(e => { if(!e.group) return; const i = e.items.findIndex(x => x.id === o.id); if(i >= 0){ item = e.items[i]; if(e !== group) e.items.splice(i, 1); } });
    if(item && group.items.some(x => x.id === o.id)){ group.items = group.items.map(x => x.id === o.id ? {...x, label:o.name} : x); return; }
    group.items.push({icon:OBJECT_NAV_ICONS[o.id] || 'cube', hidden:false, ...(item || {}), id:o.id, label:o.name});
  });
  return next;
}

/* Page titles for the canvas, from the default structure. */
const CRM_NAV_LABELS = (() => {
  const m = {editNav:'Customize'};
  [...CRM_NAV_DEFAULT(), ...CRM_SETTINGS_NAV].forEach(e => { if(e.group) e.items.forEach(i => { m[i.id] = i.label; }); else m[e.id] = e.label; });
  return m;
})();

// `count`: a component drawing the item's number ({collapsed}) — WhatsApp's unread messages (whatsapp.jsx WaNavCount, 2026-12-31).
function CrmNavItem({icon, label, active, collapsed, onClick, count:Count}){
  const [hover, setHover] = React.useState(false);
  const state = active ? 'active' : hover ? 'hover' : 'default';
  const bg = state==='active' ? T.black : 'transparent';
  const color = state==='active' ? '#fff' : T.gray600;
  return (
    <div onClick={()=> onClick && onClick()} data-hof-nav="item" data-active={active ? 'true' : 'false'}
      onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
      title={collapsed ? label : undefined}
      style={{
        display:'flex', alignItems:'center', gap: collapsed ? 0 : 8,
        justifyContent: collapsed ? 'center' : 'flex-start',
        padding: collapsed ? '8px 0' : '7px 10px', borderRadius:6,
        background:bg, cursor:'pointer',
        fontSize:13, marginBottom:2, position:'relative',
      }}>
      <Icon name={icon} size={16} color={color}/>
      {!collapsed && <span className="hof-fade-in" style={{color, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{label}</span>}
      {Count && <Count collapsed={collapsed}/>}
    </div>
  );
}

/* A group: a small header that expands / collapses its items (always shown in the icon rail). */
function CrmNavGroup({group, active, collapsed, setActive, first}){
  const [open, setOpen] = React.useState(true);
  const items = group.items.filter(i => !i.hidden);
  if(!items.length) return null;
  return (
    <div style={{marginTop: first ? 0 : collapsed ? 10 : 18}}>
      {!collapsed && (
        <div onClick={()=>setOpen(o=>!o)} data-hof-nav="group" style={{display:'flex', alignItems:'center', gap:4, padding:'2px 2px 6px', color:T.gray400, fontSize:11.5, cursor:'pointer', userSelect:'none'}}>
          <Icon name="chevDown" size={T.chevronSize} color={T.gray400} style={{transform: open ? 'none' : 'rotate(-90deg)', transition:'transform var(--hof-base) var(--hof-inout)'}}/>
          <span>{group.label}</span>
        </div>
      )}
      <Collapse open={collapsed || open}>{items.map(n => (
        <CrmNavItem key={n.id} icon={n.icon} label={n.label} active={active===n.id} collapsed={collapsed} onClick={()=>setActive(n.id)} count={n.id === 'whatsapp' ? window.WaNavCount : undefined}/>
      ))}</Collapse>
    </div>
  );
}

/* A module sidebar's head: the back arrow to the ERP home, then — for someone with more than one
   branch of the module — the open branch and the module, a switcher ("Migration | CRM ▾",
   "Pakistan | People ▾"); with one branch only the module's name ("CRM", "People")
   (workspaces.jsx CrmSwitcher / PeopleSwitcher) — and the collapse control. */
function SidebarHead({onBack, collapsed, onCollapse, children}){
  return (
    <div style={{display:'flex', alignItems:'center', justifyContent: collapsed ? 'center' : 'space-between', gap:8, marginBottom:16, padding:'0 2px'}}>
      {!collapsed && (
        <div style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
          <div onClick={onBack} title="Back to main navigation" data-hof-nav="tool" style={{display:'flex', cursor:'pointer', flexShrink:0}}><Icon name="arrowLeft" size={14} color={T.gray600}/></div>
          {children}
        </div>
      )}
      {/* One supplied panel glyph serves both directions (as in Attio): it is asymmetric, so
          the previous 180° flip would put the rail on the right with its rows upside-down at
          the bottom. Direction is carried by the tooltip and by the sidebar itself. */}
      <div onClick={onCollapse} title={collapsed ? 'Expand' : 'Collapse'} data-hof-nav="tool" style={{cursor:'pointer', display:'flex', flexShrink:0}}>
        <Icon name="sidebarCollapse" size={18} color={T.gray600}/>
      </div>
    </div>
  );
}
const sidebarFrame = (collapsed) => ({width: collapsed ? 56 : 200, height:'100%', background:'#fff', borderRight:`1px solid ${T.border}`, display:'flex', flexDirection:'column', flexShrink:0,
  padding: collapsed ? '16px 8px' : '16px 12px', transition:'width 220ms var(--hof-inout), padding 220ms var(--hof-inout)'});   // the fold glides (220 ms, motion 2026-12-04)
const sidebarScroll = (collapsed) => ({flex:1, minHeight:0, overflowY:'auto', margin: collapsed ? '0 -8px' : '0 -12px', padding: collapsed ? '0 8px 8px' : '0 12px 8px'});

function CrmSidebar({active, setActive, onBack, nav, setNav}){
  const [collapsed, setCollapsed] = React.useState(false);
  /* While Spring is open full screen the navigation folds to its icons (2026-11-24 — spring.jsx
     sends 'hof-spring'); leaving Spring puts it back as it was. */
  const before = React.useRef(null);
  React.useEffect(() => {
    const on = (e) => { const open = !!(e.detail && e.detail.open);
      if(open){ setCollapsed(c => { if(before.current == null) before.current = c; return true; }); }
      else if(before.current != null){ const was = before.current; before.current = null; setCollapsed(was); } };
    window.addEventListener('hof-spring', on); return () => window.removeEventListener('hof-spring', on);
  }, []);
  const [managing, setManaging] = React.useState(null);   // draft while Navigation Management is open
  // Only the items the person may see (navCan, above).
  const entries = (nav || CRM_NAV_DEFAULT()).filter(e => !e.hidden && (e.group || navCan(e.id)))
    .map(e => e.group ? {...e, items:e.items.filter(x => navCan(x.id))} : e);

  return (
    <div data-hof-frame="rail" style={sidebarFrame(collapsed)}>
      <SidebarHead onBack={onBack} collapsed={collapsed} onCollapse={()=>setCollapsed(c=>!c)}><CrmSwitcher/></SidebarHead>

      {/* The entries scroll on their own when taller than the window; Customize stays in view.
          A standalone entry that follows a group gets the same space above it as a group does. */}
      <div style={sidebarScroll(collapsed)}>
      {entries.map((e, i) => e.group
        ? <CrmNavGroup key={e.id} group={e} active={active} collapsed={collapsed} setActive={setActive}/>
        : <div key={e.id} style={{marginTop: i > 0 && entries[i-1].group ? (collapsed ? 10 : 18) : 0}}>
            <CrmNavItem icon={e.icon} label={e.label} active={active===e.id} collapsed={collapsed} onClick={()=>setActive(e.id)}/>
          </div>)}
      </div>

      {/* Customize: one's own navigation — only with Manage Own Navigation (2026-11-26; "Edit Nav" until 2026-12-21). */}
      {setNav && <div data-hof-nav="sep" style={{height:1, background:T.border, margin:'0 0 8px', flexShrink:0}}/>}
      {setNav && <CrmNavItem icon="edit" label="Customize" active={false} collapsed={collapsed}
        onClick={()=>setManaging(JSON.parse(JSON.stringify(nav || CRM_NAV_DEFAULT())))}/>}

      {managing && (
        <NavManagementModal draft={managing} setDraft={setManaging}
          onClose={()=>setManaging(null)} onApply={()=>{ setNav && setNav(managing); setManaging(null); }}/>
      )}
    </div>
  );
}

/* ── People navigation ── the People module's sidebar (the pages aren't defined yet: every one
   shows the empty canvas). Static for now — five groups, no Customize. Its head is the CRM's:
   "← Pakistan | People", the People switcher (workspaces.jsx), or "← People" with one branch. */
const PEOPLE_NAV = [
  {id:'people.overview', label:'Overview', group:true, items:[
    {id:'people.dashboard',   label:'Dashboard',   icon:'dashboard'},
    {id:'people.orientation', label:'Orientation', icon:'overview'},
  ]},
  {id:'people.people', label:'People', group:true, items:[
    {id:'people.users',       label:'Users',       icon:'usersThree'},
    {id:'people.departments', label:'Departments', icon:'cube'},
    {id:'people.hrLetters',   label:'HR Letters',  icon:'files'},
  ]},
  {id:'people.operations', label:'Operations', group:true, items:[
    {id:'people.leaves',      label:'Leaves',         icon:'calendar'},
    {id:'people.foodCommute', label:'Food & Commute', icon:'orders'},
  ]},
  {id:'people.talent', label:'Talent', group:true, items:[
    {id:'people.goals',     label:'Goals',     icon:'target'},
    {id:'people.oneOnOnes', label:'1:1 Notes', icon:'notepad'},
  ]},
  {id:'people.engagement', label:'Engagement', group:true, items:[
    {id:'people.recognitions', label:'Recognitions', icon:'sparkle'},
    {id:'people.wallOfFame',   label:'Wall of Fame', icon:'flame'},
    {id:'people.surveys',      label:'Surveys',      icon:'listBullets'},
    {id:'people.yourVoice',    label:'Your Voice',   icon:'mic'},
    {id:'people.splitwise',    label:'Splitwise',    icon:'coins'},
  ]},
];
const PEOPLE_NAV_LABELS = Object.fromEntries(PEOPLE_NAV.flatMap(g => g.items.map(i => [i.id, i.label])));
const PEOPLE_DEFAULT_PAGE = 'people.dashboard';
function PeopleSidebar({active, setActive, onBack}){
  const [collapsed, setCollapsed] = React.useState(false);
  return (
    <div data-hof-frame="rail" style={sidebarFrame(collapsed)}>
      <SidebarHead onBack={onBack} collapsed={collapsed} onCollapse={()=>setCollapsed(c=>!c)}><PeopleSwitcher/></SidebarHead>
      <div style={sidebarScroll(collapsed)}>
        {PEOPLE_NAV.map((g, i) => <CrmNavGroup key={g.id} group={g} active={active} collapsed={collapsed} setActive={setActive} first={i === 0}/>)}
      </div>
    </div>
  );
}

/* Settings' secondary navigation: opens beside the main nav when Settings is selected. Top row:
   a back arrow and the title (as in the Figma Settings frame). The arrow collapses this menu —
   the page stays, and Settings stays selected in the main nav, which opens the menu again. */
/* ── Quick Search (the CRM Settings menu's first item) ── records, properties, pipelines and
   stages by name. Each result: its name and a short type ("Property · Deals", "Stage · US NIW" —
   the record type or pipeline it belongs to, so like-named ones are told apart). Picking one opens
   its page, and its panel there (a stage: its pipeline). While there's a query, the results take
   the menu's place; Esc or × clears it. */
const SETTINGS_SEARCH_KINDS = ['record', 'pipeline', 'property', 'stage'];
const settingsSearchIndex = (data) => [
  ...(data.objects || []).map(o => ({kind:'record', id:o.id, name:o.name, meta:'Record', icon:'cube', page:'settings.objects'})),
  ...(data.pipelines || []).map(p => ({kind:'pipeline', id:p.id, name:p.label, meta:`Pipeline · ${objectName(data, p.objectId)}`, icon:'kanbanView', page:'settings.pipelines'})),
  ...(data.properties || []).filter(p => propertyShown(data, p)).map(p => ({kind:'property', id:`${p.objectId}:${p.key}`, objectId:p.objectId, key:p.key, name:p.label, meta:`Property · ${objectName(data, p.objectId)}`, icon:'listBullets', page:'settings.properties'})),
  ...(data.pipelines || []).flatMap(p => (p.stages || []).map(s => ({kind:'stage', id:`${p.id}:${s.id}`, pipelineId:p.id, stageId:s.id, name:s.label, meta:`Stage · ${p.label}`, icon:'forward', page:'settings.pipelines'}))),
];
// Best first: the name exactly, then starting with the query, a word in it starting with it, containing it; then a match with its type ("deal stage").
function settingsSearch(data, query){
  const q = query.trim().toLowerCase();
  if(!q) return [];
  const words = q.split(/\s+/);
  // Only what the person may open (2026-11-26).
  const pipelineObject = (id) => ((data.pipelines || []).find(p => p.id === id) || {}).objectId;
  const itemCan = (it) => settingsPageCan(it.page) && (it.kind === 'property' ? adminPropertyCan(it.objectId, 'view')
    : it.kind === 'pipeline' || it.kind === 'stage' ? pipelineAdminCan(pipelineObject(it.pipelineId || it.id), 'view') : true);
  const scored = settingsSearchIndex(data).filter(itemCan).map(it => {
    const n = it.name.toLowerCase(), all = `${n} ${it.meta.toLowerCase()}`;
    const score = n === q ? 0 : n.startsWith(q) ? 1 : n.split(/[^a-z0-9]+/).some(w => w.startsWith(q)) ? 2 : n.includes(q) ? 3 : words.every(w => all.includes(w)) ? 4 : null;
    return score === null ? null : {...it, score};
  }).filter(Boolean);
  return scored.sort((a, b) => a.score - b.score || SETTINGS_SEARCH_KINDS.indexOf(a.kind) - SETTINGS_SEARCH_KINDS.indexOf(b.kind) || a.name.localeCompare(b.name)).slice(0, 40);
}
function SettingsQuickSearch({query, setQuery, onKey}){
  const [focus, setFocus] = React.useState(false);
  return (
    <div style={{display:'flex', alignItems:'center', gap:8, padding:'0 8px 0 10px', height:32, borderRadius:6, marginBottom:12,
      border:`1px solid ${focus ? T.attioBlue : T.borderStrong}`, background:'#fff'}}>
      <Icon name="search" size={14} color={T.gray600}/>
      <input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={onKey} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)}
        placeholder="Quick Search" aria-label="Quick Search settings"
        style={{flex:1, minWidth:0, border:'none', outline:'none', background:'transparent', fontSize:13, fontFamily:'inherit', color:T.attioText, padding:0}}/>
      {query && <button title="Clear" aria-label="Clear search" onClick={()=>setQuery('')} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:2}}>
        <Icon name="close" size={11} color={T.gray600}/></button>}
    </div>
  );
}
function SettingsSearchResults({results, cursor, setCursor, onOpen}){
  if(!results.length) return <div style={{fontSize:12.5, color:T.gray400, padding:'6px 10px'}}>No results</div>;
  return results.map((r, i) => (
    <div key={`${r.kind}:${r.id}`} role="option" data-hof-hover="" aria-selected={i === cursor} onMouseEnter={()=>setCursor(i)} onMouseDown={e=>e.preventDefault()} onClick={()=>onOpen(r)}
      style={{display:'flex', alignItems:'center', gap:8, padding:'6px 10px', borderRadius:6, cursor:'pointer', marginBottom:2, background: i === cursor ? HOVER_TINT.light : 'transparent'}}>
      <Icon name={r.icon} size={14} color={T.gray600} style={{flexShrink:0}}/>
      <div style={{minWidth:0, flex:1}}>
        <div style={{fontSize:13, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{r.name}</div>
        <div style={{fontSize:11.5, color:T.attioMuted, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{r.meta}</div>
      </div>
    </div>
  ));
}

function CrmSettingsNav({active, setActive, onClose, data, onOpenEntity}){
  const [query, setQuery] = React.useState('');
  const [cursor, setCursor] = React.useState(0);
  const results = React.useMemo(() => data ? settingsSearch(data, query) : [], [data, query]);
  React.useEffect(() => setCursor(0), [query]);
  const open = (r) => r && onOpenEntity && onOpenEntity(r);
  const onKey = (e) => {
    if(e.key === 'Escape'){ setQuery(''); return; }
    if(!results.length) return;
    if(e.key === 'ArrowDown'){ e.preventDefault(); setCursor(c => Math.min(c + 1, results.length - 1)); }
    if(e.key === 'ArrowUp'){ e.preventDefault(); setCursor(c => Math.max(c - 1, 0)); }
    if(e.key === 'Enter'){ e.preventDefault(); open(results[cursor]); }
  };
  return (
    <div data-hof-frame="subrail" style={{width:200, height:'100%', background:'#fff', borderRight:`1px solid ${T.border}`, display:'flex', flexDirection:'column', flexShrink:0, padding:'16px 12px'}}>
      <div onClick={onClose} title="Collapse Settings menu" style={{display:'flex', alignItems:'center', gap:8, marginBottom:16, padding:'0 2px', minHeight:18, cursor:'pointer', alignSelf:'flex-start'}}>
        <Icon name="arrowLeft" size={14} color={T.gray600}/>
        <span style={{fontSize:13, fontWeight:600, color:T.attioText}}>Settings</span>
      </div>
      {data && <SettingsQuickSearch query={query} setQuery={setQuery} onKey={onKey}/>}
      <div role={query.trim() ? 'listbox' : undefined} style={{flex:1, minHeight:0, overflowY:'auto', margin:'0 -12px', padding:'0 12px 8px'}}>
        {query.trim() ? <SettingsSearchResults results={results} cursor={cursor} setCursor={setCursor} onOpen={open}/>
          : CRM_SETTINGS_NAV.map(g => ({...g, items:g.items.filter(x => settingsPageCan(x.id))})).filter(g => g.items.length)
              .map((g, i) => <CrmNavGroup key={g.id} group={g} active={active} setActive={setActive} first={i === 0}/>)}
      </div>
    </div>
  );
}

/* ── Navigation Management ───────────────────────────────────────────────────────────────── */

/* One row: drag handle, icon, label, and the eye toggle (the same hide / unhide control the
   Layout Settings drawer uses). Hidden rows read muted. */
// `onToggle` null: the entry is always shown (Settings) — no eye.
function NavManageRow({label, icon, hidden, onToggle, drag, dragOver, group, indent}){
  return (
    <div {...drag} style={{display:'flex', alignItems:'center', gap:8, padding:'7px 8px', paddingLeft: indent ? 34 : 8, borderRadius:6, cursor:'grab',
                           background:'#fff', outline: dragOver ? `2px solid ${T.attioBlue}` : 'none', outlineOffset:-2}}>
      <Icon name="dragHandle" size={14} color={T.gray400}/>
      {icon && <Icon name={icon} size={14} color={hidden ? T.gray400 : T.gray600}/>}
      <span style={{flex:1, minWidth:0, fontSize: group ? 12.5 : 13, fontWeight: group ? 600 : 400, color: hidden ? T.gray400 : T.attioText,
                    textTransform: group ? 'uppercase' : 'none', letterSpacing: group ? .3 : 0}}>{label}</span>
      {onToggle ? <button title={hidden ? 'Show' : 'Hide'} onClick={onToggle}
        style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4, borderRadius:4}}>
        <Icon name={hidden ? 'eyeOff' : 'eye'} size={15} color={hidden ? T.gray400 : T.gray600}/>
      </button> : <span style={{width:23, flexShrink:0}}/>}
    </div>
  );
}

/* A group's items reorder among themselves only — they never leave their group. */
function NavGroupItems({group, onChange}){
  const drag = useDragReorder((from, to) => onChange({...group, items: moveItem(group.items, from, to)}));
  return group.items.map((it, i) => (
    <NavManageRow key={it.id} label={it.label} icon={it.icon} hidden={it.hidden || group.hidden} indent
      drag={{...drag.props(i), onDragStart:(e)=>{ e.stopPropagation(); drag.props(i).onDragStart(); }, onDrop:(e)=>{ e.stopPropagation(); drag.props(i).onDrop(); }}}
      dragOver={drag.over === i}
      onToggle={NAV_ALWAYS_SHOWN.includes(it.id) ? null : ()=>onChange({...group, items: group.items.map(x => x.id === it.id ? {...x, hidden:!x.hidden} : x)})}/>
  ));
}

/* The entries with their items: reorder, hide / show. Customize's modal and Settings → Layout Settings → Navigation. */
function NavManagementList({draft, setDraft}){
  const drag = useDragReorder((from, to) => setDraft(d => moveItem(d, from, to)));
  const setEntry = (id, next) => setDraft(d => d.map(e => e.id === id ? next : e));
  return draft.map((e, i) => (
    <div key={e.id} style={{marginBottom: e.group ? 6 : 2}}>
      <NavManageRow label={e.label} icon={e.group ? null : e.icon} group={e.group} hidden={e.hidden}
        drag={drag.props(i)} dragOver={drag.over === i}
        onToggle={NAV_ALWAYS_SHOWN.includes(e.id) ? null : ()=>setEntry(e.id, {...e, hidden:!e.hidden})}/>
      {e.group && <NavGroupItems group={e} onChange={(g)=>setEntry(e.id, g)}/>}
    </div>
  ));
}

/* Settings → Layout Settings → Layout Settings → Navigation (2026-12-21; it was the Settings page Navigation, with the
   same two: Company-wide Navigation — the branch's, where everyone's own starts, Edit Branch
   Navigation — and Personal Navigation — the person's own, the one Customize in the sidebar changes,
   Manage Own Navigation). Each is a card there: Preview (NavPreview) and Edit (NavEditModal). */
function NavPreview({nav}){
  const entries = (nav || CRM_NAV_DEFAULT()).filter(e => !e.hidden && (e.group || navCan(e.id)))
    .map(e => e.group ? {...e, items:e.items.filter(x => !x.hidden && navCan(x.id))} : e);
  return (
    <div style={{display:'flex', justifyContent:'center', padding:24}}>
      <div data-hof-frame="rail" style={{...sidebarFrame(false), height:'auto', borderRadius:12, border:`1px solid ${T.border}`}}>
        {entries.map((e, i) => e.group
          ? <CrmNavGroup key={e.id} group={e} active={null} collapsed={false} setActive={()=>{}}/>
          : <div key={e.id} style={{marginTop: i > 0 && entries[i-1].group ? 18 : 0}}>
              <CrmNavItem icon={e.icon} label={e.label} active={false} collapsed={false} onClick={()=>{}}/>
            </div>)}
      </div>
    </div>
  );
}
function NavEditModal({nav, title, onClose, onSave}){
  const [draft, setDraft] = React.useState(() => JSON.parse(JSON.stringify(nav || CRM_NAV_DEFAULT())));
  return <NavManagementModal title={title} draft={draft} setDraft={setDraft} onClose={onClose} onApply={()=>onSave(draft)}/>;
}

function NavManagementModal({draft, setDraft, onApply, onClose, title = 'Edit Navigation'}){
  useEscapeClose(onClose);
  return (
    <div data-hof-window="" style={{position:'fixed', inset:0, zIndex:120, display:'flex', alignItems:'center', justifyContent:'center'}}>
      <div onClick={onClose} style={{position:'absolute', inset:0, background:'rgba(16,24,40,.35)'}}/>
      <div style={{position:'relative', width:460, maxWidth:'94vw', maxHeight:'88vh', background:'#fff', borderRadius:12,
                   boxShadow:'0 16px 40px rgba(16,24,40,.24)', display:'flex', flexDirection:'column'}}>
        <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 20px', borderBottom:`1px solid ${T.border}`}}>
          <div style={{fontSize:15, fontWeight:600, color:T.attioText}}>{title}</div>
          <button onClick={onClose} title="Close" aria-label="Close" style={{border:'none', background:'transparent', cursor:'pointer', display:'flex'}}>
            <Icon name="close" size={16} color={T.gray600}/>
          </button>
        </div>
        <div style={{flex:1, minHeight:0, overflowY:'auto', padding:'10px 12px'}}>
          <NavManagementList draft={draft} setDraft={setDraft}/>
        </div>
        {/* As Settings → Layout Settings → Navigation: Cancel, then Save, on the right. */}
        <div style={{display:'flex', alignItems:'center', justifyContent:'flex-end', gap:8, padding:'14px 20px', borderTop:`1px solid ${T.border}`}}>
          <StSecondary label="Cancel" onClick={onClose}/>
          <StCta label="Save" onClick={onApply}/>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, {settingsPageCan, settingsAny, settingsFirstPage, navCan, SETTINGS_DEFAULT_PAGE, crmDefaultPage, NavPreview, NavEditModal, NavManagementModal, NavManagementList, navWithObjects, CrmSettingsNav, CRM_SETTINGS_NAV, isSettingsPage, CrmSidebar, CRM_NAV_LABELS, CRM_NAV_DEFAULT});
