/* HOF Pulse ERP — Settings → Users & Teams, and the Edit Permissions drawer.

   Follows the established Figma reference (HOF CRM Redesign → Claude Feeder → Design):
     Users & Teams  — node 40:36842 (Save View open: 140:1977). Title + Add user; tabs Users /
                      Seats / Teams / Permission Presets (and Notification Presets, 2026-11-23); status pills that filter the table
                      (Active Users / Pending / Bounced Invites / Deactivated Users); All Views,
                      Save View, Export, table settings; search + Filters; the Users table
                      (User, Seat, Team, Permission Preset, Last Active, Created, Actions) and
                      pagination.
     Edit Permissions — node 64:4132, a drawer opened from a row: Select Seat, Choose how to
                      access (Manually assign permission / Make super Admin), Choose a Permission
                      Preset, and the two-pane permission editor (category list on the left
                      swaps the right-hand content — not a scroll anchor). Cancel / Save.

   The Users tab is built on the Contacts design system (UsersModule): the four statuses are
   default views in the Contacts view system, with its Layout Settings, Save View, Filters, Table
   Settings and grid. Edit Permissions (row ⋯) writes the seat, preset and permissions back to
   the user. Edit User (row ⋯) opens the Edit User panel, as Edit contact: the User Properties,
   saved with Save Changes, and Edit User in HRMS (placeholder until HRMS exists). A
   user's name opens their profile panel: the same properties, then their statistics. Not
   defined yet (placeholder): Export, and the Seats, Teams and Permission Presets tabs.
   Edit Permissions follows the seat model (SEAT_TYPES): seat first (with remaining seats), then
   the seat's access options, then — for manual access — the preset and the permission editor
   (PERMISSION_CATEGORIES).
   Seats (2026-11-26): ERP Admins (workspaces.jsx ERP_ADMIN — the vendor's admins, in no branch's
   Users and on no seat) control each branch's seats on the Seats tab: Change Seats (Full and View
   totals; View Seats are counted, no longer unlimited; below the seats in use, the users who lose
   theirs are ticked), Remove Seat (the row ⋯) and Bulk Actions → Remove Seats — a seat someone is
   on goes with the Deactivate User hand-over, or Remove Without Reassignment — and Seat History
   (`seatHistory`). The client's administrators keep Assign / Reassign and Contact Sales. Details
   at SeatsModule.
   Decided 2026-11-17: the Sales Professional preset sees every record and works their own (no
   Delete; Payment Plans and Invoices their own records' only); the Team Lead sees every record,
   works Their Team's and gives their team its permissions; Dashboard permissions (which KPIs and
   widgets, at the Personal / Team / Company level). No one edits their own permissions (a Super
   Admin may), and no one gives more than they hold (permissionsWithin) — the all-access option and
   presets beyond the giver's own are off, and Save while the matrix goes beyond.
   Decided 2026-11-23: a user hands over their work before they're deactivated. Deactivate User
   (the row's ⋯ and Bulk Actions) lists what they hold as counts — the Leads, Deals and Customers
   they own, their open tasks, upcoming meetings and scheduled emails — and asks for the one
   person who takes all of it (Hand Over To); nothing held: the plain confirmation. Delete User
   hands over the same, through the same function (handOverWork). Past activity keeps their
   name; Reactivate brings nothing back.
   Decided 2026-11-23 (later): the hand-over can go to one user, to a team's members in turn, or
   round-robin over the users picked (HandOverFields — the workflow's own assign methods); the
   leaver's open tasks, meetings and scheduled emails go with the record they're on.
   Decided 2026-11-23: Notification Presets (notifications.jsx) — a fifth tab here, a Notification
   Preset column and text action on the Users table (Notifications → Assign), and three permissions
   under Settings & Administration → Notifications. `accessAs` asks this file's checks for another
   user (who may see the record a notification is about).
   Assigning to people (AssignPeopleFields / AssignPeopleModal, at the end of the file): the one
   pattern for giving something to people — teams, whose members can be unticked, and single
   users. Email templates use it (templates.jsx). */

/* User status (a select property) and the default views built on it — the Contacts view
   system: each view is a saved filter on Status, managed like any Contacts view. */
/* Pending (2026-11-18): Add User sends the person an invite; they're Pending — the Pending Invites
   view, with Resend Invite and Cancel Invite — until they first sign in, which activates them
   (withSessionMember). */
const USER_STATUSES = ['Activated', 'Pending', 'Deactivated'];
const USER_DEFAULT_VIEWS = [
  {id:'uv-activated',   name:'Activated Users',   status:'Activated'},
  {id:'uv-pending',     name:'Pending Invites',   status:'Pending', addOnce:true},
  {id:'uv-deactivated', name:'Deactivated Users', status:'Deactivated'},
];
/* Seat types (product definition, for now): Full Seat and View Seat. The seat is the first
   choice when setting up a user's permissions and decides which permissions can be granted at
   all; within a seat, what the user can actually do comes from their Permission Preset (and any
   changes to its matrix). Availability is what's left — the total minus the seats held by
   activated users (deactivated users hold none). Full Seats are the former Core and Sales
   Professional seats (4 + 60). Since 2026-11-26 both types are counted: the ERP Admin
   (workspaces.jsx) sets each branch's totals (Seats → Change Seats); `total` is only how many a
   new branch starts with — View Seats none (the sample CRM: one per holder). */
const SUPER_ADMIN = 'Super Admin';
const SEAT_TYPES = [
  {key:'Full Seat', total:64, description:'Full access, shaped by the Permission Preset.',
   manualTitle:'Manually assign permission', manualDescription:'Customise access based on current permissions',
   allTitle:'Make super Admin', allDescription:'Super admin has all permissions', allPreset:SUPER_ADMIN,
   contactStandard:['create', 'view', 'edit', 'delete', 'merge'], contactAdmin:['assign', 'createAssociated'], extended:'all'},   // what the seat can grant, on every Object
  {key:'View Seat', total:null, description:'Restricted, view-only access.',
   manualTitle:'Manually assign view permissions', manualDescription:'Choose view access on records and tools below',
   allTitle:'Grant all view permissions', allDescription:'View access to every record and tool', allPreset:'Viewer',
   contactStandard:['view'], contactAdmin:[], extended:'view'},
];
const USER_SEATS = SEAT_TYPES.map(st => st.key);
const seatDef = (key) => SEAT_TYPES.find(st => st.key === key) || SEAT_TYPES[0];
const SEAT_HOLDING_STATUSES = ['Activated'];
const SEAT_PREFIX = {'Full Seat':'F', 'View Seat':'V'};

/* Seats are records (seat ID, type, assignee) — the one source of truth for who holds which
   seat; a user's seat type in Users is read from here. A type's total is its seat records — Full
   and View Seats alike (2026-11-26: View Seats are no longer unlimited); the ERP Admin adds and
   removes them (Seats → Change Seats, Remove Seats). Availability = unassigned seats of the type
   (plus the user's own, when asking for the user being edited). */
const seatOfUser = (seats, uid) => seats.find(st => st.assigneeId === uid) || null;
const seatsAvailable = (seats, type, exceptId) => seats.filter(st => st.type === type && (!st.assigneeId || st.assigneeId === exceptId)).length;
/* Put a user on a seat: a given seat, or the first free one of the type. Their previous seat
   becomes unassigned; the seat's previous holder is left without a seat. */
const assignSeat = (seats, uid, type, seatId) => {
  const next = seats.map(st => st.assigneeId === uid ? {...st, assigneeId:null} : st);
  const target = seatId ? next.find(st => st.id === seatId) : next.find(st => st.type === type && !st.assigneeId);
  if(!target) return seats;
  return next.map(st => st.id === target.id ? {...st, assigneeId:uid} : st);
};
const availableLabel = (n) => `${Math.max(0, n)} available`;
/* ── Seat control (2026-11-26, the ERP Admin's only) ── a branch's totals and the seats removed.
   A new seat's ID is one more than any of its type has had (`seatCounters`, by prefix): IDs only
   increase, so a removed seat's ID is never given again. Every change is kept in `seatHistory`. */
const seatNo = (id) => Number(String(id).replace(/^\D+/, '')) || 0;
const seatCount = (seats, type) => seats.filter(st => st.type === type).length;
const seatsInUse = (seats, type) => seats.filter(st => st.type === type && st.assigneeId).length;
const seatTotals = (seats) => Object.fromEntries(SEAT_TYPES.map(st => [st.key, seatCount(seats, st.key)]));
// `type`'s total to `total`: seats added, or unassigned ones removed (the highest IDs first) — never below the seats in use.
function withSeatTotal(d, type, total){
  const pre = SEAT_PREFIX[type], seats = d.seats || [], mine = seats.filter(st => st.type === type), n = mine.length;
  const target = Math.max(total, seatsInUse(seats, type));
  if(target > n){
    let c = Math.max(((d.seatCounters || {})[pre]) || 0, ...mine.map(st => seatNo(st.id)), 0);
    const added = Array.from({length:target - n}, () => ({id:`${pre}${++c}`, type, assigneeId:null}));
    return {...d, seats:[...seats, ...added], seatCounters:{...(d.seatCounters || {}), [pre]:c}};
  }
  const drop = new Set(mine.filter(st => !st.assigneeId).sort((a, b) => seatNo(b.id) - seatNo(a.id)).slice(0, n - target).map(st => st.id));
  return {...d, seats:seats.filter(st => !drop.has(st.id)), seatCounters:{...(d.seatCounters || {}), [pre]:Math.max(((d.seatCounters || {})[pre]) || 0, ...mine.map(st => seatNo(st.id)), 0)}};
}
const seatHistoryEntry = (action, before, after, extra = {}) => ({id:`sh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  at:new Date().toISOString(), by:CURRENT_USER.name, action, before, after, ...extra});
const PERMISSION_PRESETS = [SUPER_ADMIN, 'Admin', 'Team Lead', 'Sales Professional', 'Case Manager', 'Petition Writer', 'Compliance', 'Viewer'];

/* Permission categories (left list), each with its horizontal tabs:
     Records                     — Contacts / Deals / Customers: what's done on records (their
                                   tools — Calls, Call Logs, Meetings, Notes, Tasks, Files, Quotes, Invoices, Documents —
                                   and Accounting: Payment Plans, by the record's owner), and under
                                   Edit: moving between stages, which property values may be edited.
     Customer Profile Properties — which Customer Profile answers may be edited, on every record.
     Templates                   — Email Templates, Email Sequences, Quote Templates, Playbooks,
                                   Services, Customer Profile templates (by who created each).
     Workflows                   — View, Create, Edit, Delete, Revert — on / off, every workflow.
     Dashboard                   — Personal / Team / Company: the KPIs and widgets the person may
                                   have on their dashboard at each level (dashboard.jsx).
     Settings & Administration   — Settings → Records, Properties and Pipelines (by creator),
                                   Tools Settings, Company Defaults, Users & Teams and Permission
                                   Management (Their Team / All users). */
const PERMISSION_CATEGORIES = ['Spring', 'Records', 'Customer Profile Properties', 'Templates', 'Workflows', 'Forms', 'Reports', 'Dashboard', 'My Day', 'Layouts & Views', 'Settings & Administration'];   // Forms, Reports, Spring, My Day: 2026-11-26; Layouts & Views: 2026-12-08 (layouts.jsx)
/* Spring (2026-11-26, Mohsin): its own category, first, with Spring's logo — a master switch (off: no
   Spring anywhere for the person) and a toggle for each place Spring appears. */
const SPRING_PLACES = [{key:'dashboard', label:'Dashboard'}, {key:'teammates', label:'Smart Teammates'}, {key:'notes', label:'Notes'}, {key:'reports', label:'Reports'}, {key:'workflows', label:'Workflows'},
  {key:'myDay', label:'My Day Brief & Draft Email'}, {key:'smartSummary', label:'Smart Summary'}, {key:'callCopilot', label:'Call Copilot'}, {key:'callReviews', label:'Call Reviews', scoped:'Calls'}, {key:'callPerformance', label:'Team Call Performance'}, {key:'search', label:'Ask Spring in Searches'}, {key:'everywhere', label:'Spring Everywhere'}];   // Call Reviews, Team Call Performance (its nav item): 2026-11-26
/* ── Dashboard ── which KPIs and widgets a person may have on their dashboard, at each level
   (2026-11-17): Personal (the records they own), Team (their team's) and Company (every record).
   Per level {default, items:{<KPI or widget id>: on}} — an id not listed follows `default`, so a
   KPI or widget added to the catalogue later needs nothing saved. None saved yet: the levels
   their record View reaches — All: every level; Their Team: Team and Personal; else Personal. */
const DASHBOARD_LEVELS = [{key:'personal', tab:'Personal'}, {key:'team', tab:'Team'}, {key:'company', tab:'Company'}];
const dashboardLevels = (personal, team, company, items = {}) => Object.fromEntries(DASHBOARD_LEVELS.map(l =>
  [l.key, {default:!!({personal, team, company})[l.key], items:{...(items[l.key] || {})}}]));
function normalizeDashboardPermissions(d, records, level){
  const reach = level === 'all' ? 'all' : ADMIN_RECORD_OBJECTS.map(o => records[o] && records[o].enabled && records[o].view.on ? records[o].view.scope : null)
    .reduce((a, sc) => PERMISSION_SCOPES.indexOf(sc) > PERMISSION_SCOPES.indexOf(a) ? sc : a, 'own');
  const base = dashboardLevels(true, reach !== 'own', reach === 'all');
  return Object.fromEntries(DASHBOARD_LEVELS.map(l => { const cur = (d || {})[l.key];
    return [l.key, cur ? {default:!!cur.default, items:Object.fromEntries(Object.entries(cur.items || {}).map(([k, v]) => [k, !!v]))} : base[l.key]]; }));
}
const dashboardOn = (dash, level, id) => { const l = (dash || {})[level]; return !!l && (id in (l.items || {}) ? !!l.items[id] : !!l.default); };
/* Dashboard and My Day are two nav items (2026-11-26, Mohsin), each a permission: a master switch
   (`dashboardNav.on`, `myDay.on`) and, for My Day, what it may show — `kpis` (the Personal KPI cards,
   by slot) and `widgets` (Work Trail, My Day's own, the Personal dashboard widgets), each
   {default, items} as Reports'. None saved: a Personal-only dashboard (no Team or Company figure)
   has My Day and not the Dashboard — the employee —; anyone else the Dashboard and not My Day. */
const dashLevelAny = (dash, level) => { const l = (dash || {})[level]; return !!l && (!!l.default || Object.values(l.items || {}).some(Boolean)); };
const dashNavDefaults = (dash) => { const home = !dashLevelAny(dash, 'team') && !dashLevelAny(dash, 'company');
  return {dashboardNav:{on:!home}, myDay:{on:home, kpis:{default:true, items:{}}, widgets:{default:true, items:{}}}}; };
const withDashNav = (saved, dash) => { const base = dashNavDefaults(dash);
  // My Cases (myCases.jsx, 2026-12-23) is the case manager's: off wherever nothing was saved for it.
  const myDay = fillFrom(base.myDay, saved.myDay), w = myDay.widgets || {default:true, items:{}};
  return {dashboardNav:fillFrom(base.dashboardNav, saved.dashboardNav), myDay:{...myDay, widgets:{...w, items:{myCases:false, ...(w.items || {})}}}}; };
const PERMISSION_TEMPLATES = [
  {key:'emailTemplates', tab:'Email Templates', noun:'Email Template', plural:'Email Templates'},
  {key:'emailSequences', tab:'Email Sequences', noun:'Email Sequence', plural:'Email Sequences'},
  {key:'quoteTemplates', tab:'Quote Templates', noun:'Quote Template', plural:'Quote Templates'},
  {key:'documentTemplates', tab:'Document Templates', noun:'Document Template', plural:'Document Templates'},
  {key:'playbooks',      tab:'Playbooks',       noun:'Playbook',       plural:'Playbooks'},
  // Customer Profile templates (Settings → Customer Profile forms): Create, Edit form fields, Delete.
  {key:'profileForms',   tab:'Customer Profile', noun:'Customer Profile Template', plural:'Customer Profile Templates', rows:['create', 'edit', 'delete']},
];
// Document Templates (2026-12-23): permissions saved before them give the same as their Quote Templates'.
const savedTemplateOf = (templates, key) => (templates || {})[key] || (key === 'documentTemplates' ? (templates || {}).quoteTemplates : undefined);
// The grid of the first build (2026-11-26, replaced the same day by sections): kept only to read permissions saved with it, or before it.
const TEMPLATE_ROWS = [{key:'own', label:'Their Templates'}, {key:'team', label:'Their Team Templates'}, {key:'company', label:'Company-wide Templates'}, {key:'others', label:"Other Users' Templates"}];
const TEMPLATE_COLS = [{key:'create', label:'Create'}, {key:'view', label:'View'}, {key:'use', label:'Use'}, {key:'edit', label:'Edit'}, {key:'delete', label:'Delete'}];
const TEMPLATE_CASCADE = ['company', 'team', 'own'];   // the widest first
const templateGridRules = (g) => {
  const out = Object.fromEntries(TEMPLATE_ROWS.map(r => [r.key, {...Object.fromEntries(TEMPLATE_COLS.map(c => [c.key, false])), ...((g || {})[r.key] || {})}]));
  const fill = () => TEMPLATE_ROWS.forEach(r => { const x = out[r.key]; if(x.create) TEMPLATE_COLS.forEach(c => { x[c.key] = true; }); if(x.use || x.edit || x.delete) x.view = true; });
  fill();
  for(let i = 0; i < TEMPLATE_CASCADE.length - 1; i++){ const w = out[TEMPLATE_CASCADE[i]], n = out[TEMPLATE_CASCADE[i + 1]]; TEMPLATE_COLS.forEach(c => { if(w[c.key]) n[c.key] = true; }); }
  fill();
  return out;
};
function templateGridFrom(old, level, kind){
  if(old && old.levels) return templateGridRules(old.levels);
  if(!old){ const all = level === 'all', view = all || level === 'view';
    return templateGridRules({company:{create:all, view, use:view}, others: all ? {view:true, use:true, edit:true, delete:true, create:true} : {}}); }
  const on = (k) => !!(old[k] && old[k].on), sc = (k) => (old[k] || {}).scope;
  const viewOn = kind === 'profileForms' ? true : on('view');   // Customer Profile templates had no View: everyone saw them
  const wide = (k, to) => (k === 'view' ? viewOn : on(k)) && (to === 'team' ? ['team', 'all'].includes(sc(k)) || (k === 'view' && kind === 'profileForms') : sc(k) === 'all' || (k === 'view' && kind === 'profileForms'));
  return templateGridRules({
    own:{create:on('create'), view:viewOn, use:viewOn, edit:on('edit'), delete:on('delete')},
    team:{create:on('create') && wide('edit', 'team'), view:wide('view', 'team'), use:wide('view', 'team'), edit:wide('edit', 'team'), delete:wide('delete', 'team')},
    company:{create:on('create') && wide('edit', 'all'), view:viewOn, use:viewOn, edit:wide('edit', 'all'), delete:wide('delete', 'all')},
    others:{create:on('create') && wide('edit', 'all'), view:wide('view', 'all'), use:wide('view', 'all'), edit:wide('edit', 'all'), delete:wide('delete', 'all')}});
}
/* Template permissions (2026-11-26, Mohsin — his mock, after a grid and linked ticks the same day):
   per template type four sections, every tick its own permission (nothing ticks anything else):
     company — Company-wide Templates: Create · Edit · View · Delete (`manage`), Use & View (`use`);
     team    — Their Team Templates: the same two;
     own     — Personal Templates: Create · Edit · Delete · Use · View (`all`), one tick;
     others  — Someone's Personal Templates: Create · Edit · View · Delete and Use for the ones they
               created for someone else (`createdManage`, `createdUse` — creating one is publishing
               for another user), and Edit · View · Delete and Use for anyone's personal templates
               (`manage`, `use`; another team's team templates count here too).
   The editor draws the first three as a tree, the fourth apart. Saved before (the grid `levels`,
   the linked sections, or Create / View / Edit / Delete by creator) is read in once
   (templateSectionsClean). */
const TEMPLATE_SECTIONS = [
  {key:'company', label:'Company-wide Templates', ticks:[[{key:'manage', label:'Create · Edit · View · Delete'}, {key:'use', label:'Use & View'}]]},
  {key:'team',    label:'Their Team Templates',   ticks:[[{key:'manage', label:'Create · Edit · View · Delete'}, {key:'use', label:'Use & View'}]]},
  {key:'own',     label:'Personal Templates',     ticks:[[{key:'all', label:'Create · Edit · Delete · Use · View'}]]},
  {key:'others',  label:"Someone's Personal Templates", ticks:[
    [{key:'createdManage', label:'Create · Edit · View · Delete (Only Those They Created)'}, {key:'createdUse', label:'Use (Only Those They Created)'}],
    [{key:'manage', label:'Edit · View · Delete (Someone’s personal)'}, {key:'use', label:'Use (Someone’s personal)'}]]},
];
// The grid (or older) read into sections.
const templateSectionsFromGrid = (g) => ({
  company:{manage:g.company.create || g.company.edit || g.company.delete, use:g.company.use},
  team:{manage:g.team.create || g.team.edit || g.team.delete, use:g.team.use},
  own:{all:g.own.create},
  others:{createdManage:g.others.create, createdUse:false, manage:g.others.edit || g.others.delete, use:g.others.use}});
/* Sections in today's keys, from any of the day's layouts: View alone is gone (Use & View carries it);
   Create · Edit · Delete was `manage` already; Their Templates' toggle (`on`) or Create → `all`; Other
   Users' Create → Create · Edit · View · Delete (Only Those They Created). */
function templateSectionsClean(x){
  const r = x || {}, b = (sec, k) => !!((r[sec] || {})[k]), own = r.own || {};
  const two = (sec) => ({manage:b(sec, 'manage'), use:b(sec, 'use')});
  return {company:two('company'), team:two('team'), own:{all:!!(own.all || own.on || own.create)},
    others:{createdManage:b('others', 'createdManage') || b('others', 'create'), createdUse:b('others', 'createdUse'), manage:b('others', 'manage'), use:b('others', 'use')}};
}
function templateSectionsFrom(saved, level, kind){
  if(saved && saved.sections) return templateSectionsClean(saved.sections);
  return templateSectionsClean(templateSectionsFromGrid(templateGridFrom(saved, level, kind)));
}
/* Customer Profile templates (2026-12-01, Mohsin: "simple"): four ticks of their own — Create, Edit,
   View, Delete — no levels and no Use: every profile template is the company's, anyone may use one on
   a record (its answers follow Customer Profile Properties). Without View, Settings → Customer Profile
   doesn't show. Create, Edit or Delete ticks View; unticking View unticks them. Kept as
   `templates.profileForms.ticks`; sections saved before are read in once (any Create · Edit · View ·
   Delete → Create, Edit, Delete; that or any Use → View). */
const PROFILE_TEMPLATE_TICKS = [{key:'create', label:'Create'}, {key:'edit', label:'Edit'}, {key:'view', label:'View'}, {key:'delete', label:'Delete'}];
function profileTemplateTicksFrom(saved, level){
  if(saved && saved.ticks){ const t = saved.ticks; return {create:!!t.create, edit:!!t.edit, view:!!(t.view || t.create || t.edit || t.delete), delete:!!t.delete}; }
  const s = templateSectionsFrom(saved, level, 'profileForms');
  const manage = s.company.manage || s.team.manage || s.own.all || s.others.createdManage || s.others.manage;
  return {create:manage, edit:manage, view:manage || s.company.use || s.team.use || s.others.use || s.others.createdUse, delete:manage};
}
const profileTemplateTicksOf = (perms) => profileTemplateTicksFrom(((perms || {}).templates || {}).profileForms, 'view');
/* What an action needs, for a template in a section (`mine`: someone else's personal template that the
   person created for them). Create · Edit · View · Delete views too; Use & View uses and views. */
const templateSectionAllows = (sec, row, action, mine) => {
  if(row === 'own') return !!sec.all;
  const m = row === 'others' && mine ? 'createdManage' : 'manage', u = row === 'others' && mine ? 'createdUse' : 'use';
  if(row === 'others' && action === 'create') return !!sec.createdManage;   // publishing for someone else
  return action === 'use' ? !!sec[u] : action === 'view' ? !!(sec[m] || sec[u]) : !!sec[m];
};
/* Workflow permissions (2026-11-26, Mohsin — as templates', "Use" renamed Revert): four sections —
     company — Company-wide Workflows: Create · Edit · View · Delete · Revert (`manage`), Revert (`revert`);
     team    — Their Team Workflows: the same two;
     own     — Personal Workflows: Create · Edit · Delete · Revert · View (`all`);
     others  — Someone's Personal Workflows: the ones they made for someone else (`createdManage`,
               `createdRevert`) and anyone's (`manage`, `revert`).
   Every tick its own. A workflow's section comes from its Applies To (workflowRowFor) — everyone or
   several teams / people: Company-wide; one team: that team's; one person: theirs (Personal), or
   someone's personal. Revert: restoring an earlier version and undoing what the workflow did on a
   record; it also lets the person see the workflow. Turn On / Off goes with Create · Edit · View ·
   Delete · Revert. Saved before (View / Create / Edit / Delete / Revert on every workflow) is read in
   once: Create, Edit or Delete → the combined ticks everywhere; Revert → the Revert ticks. */
const WORKFLOW_SECTIONS = [
  {key:'company', label:'Company-wide Workflows', ticks:[[{key:'manage', label:'Create · Edit · View · Delete · Revert'}, {key:'revert', label:'Revert'}]]},
  {key:'team',    label:'Their Team Workflows',   ticks:[[{key:'manage', label:'Create · Edit · View · Delete · Revert'}, {key:'revert', label:'Revert'}]]},
  {key:'own',     label:'Personal Workflows',     ticks:[[{key:'all', label:'Create · Edit · Delete · Revert · View'}]]},
  {key:'others',  label:"Someone's Personal Workflows", ticks:[
    [{key:'createdManage', label:'Create · Edit · View · Delete · Revert (Only Those They Created)'}, {key:'createdRevert', label:'Revert (Only Those They Created)'}],
    [{key:'manage', label:'Edit · View · Delete · Revert (Someone’s personal)'}, {key:'revert', label:'Revert (Someone’s personal)'}]]},
];
function workflowSectionsClean(x){
  const r = x || {}, b = (sec, k) => !!((r[sec] || {})[k]);
  return {company:{manage:b('company', 'manage'), revert:b('company', 'revert')}, team:{manage:b('team', 'manage'), revert:b('team', 'revert')},
    own:{all:b('own', 'all')}, others:{createdManage:b('others', 'createdManage'), createdRevert:b('others', 'createdRevert'), manage:b('others', 'manage'), revert:b('others', 'revert')}};
}
function workflowSectionsFrom(saved, level){
  if(saved && saved.sections) return workflowSectionsClean(saved.sections);
  const on = (k) => saved ? !!(saved[k] && saved[k].on) : level === 'all';
  const m = on('create') || on('edit') || on('delete'), rv = on('revert');
  return {company:{manage:m, revert:rv}, team:{manage:m, revert:rv}, own:{all:m}, others:{createdManage:m, createdRevert:rv, manage:m, revert:rv}};
}
// What an action needs in a section (`mine`: someone else's personal workflow the person made for them).
const workflowSectionAllows = (sec, row, action, mine) => {
  if(row === 'own') return !!sec.all;
  const m = row === 'others' && mine ? 'createdManage' : 'manage', rv = row === 'others' && mine ? 'createdRevert' : 'revert';
  if(row === 'others' && action === 'create') return !!sec.createdManage;
  return action === 'revert' || action === 'view' ? !!(sec[m] || sec[rv]) : !!sec[m];
};
// Settings & Administration's tabs (2026-11-26), in the Settings menu's order.
// No Tools tab since 2026-11-30: Settings → Tools is everyone's own (no company connections).
const ADMIN_TABS = ['Records', 'Properties', 'Pipelines', 'Import & Export', 'Recently Deleted', 'General', 'Users', 'Seats', 'Teams', 'Permission Presets', 'Notifications', 'Goals', 'Commission', 'Ads', 'Navigation', 'Brand', 'Settings History'];
const PERMISSION_TABS = {
  // The workspace's record types, by their names (HOF Partners: Leads, Customers).
  get Records(){ return PERMISSION_OBJECTS.filter(o => workspaceHasType(o.key)).map(o => o.tab); },
  Templates: PERMISSION_TEMPLATES.map(t => t.tab),
  Dashboard: DASHBOARD_LEVELS.map(l => l.tab),
  'Settings & Administration': ADMIN_TABS,
};
const ADMIN_RECORD_OBJECTS = ['contacts', 'deals', 'customers'];
/* ── Object permissions ── per Object (Contacts, Deals; Customers later), one shape:
     {enabled, create:{on}, view|edit|delete|merge|assign|createAssociated:{on, scope, life}}
   Standard permissions: Create (on / off), then View, Delete and Merge (a merge case shows, and
   can be merged or kept separate, when it covers any one record in it — merge.jsx). Edit is a card of
   its own (2026-11-26): its Type and Permission Life, and once ticked which property values may be
   edited. Pipelines (2026-12-01) is the card after it: Move Between Pipelines, and Move Between
   Pipeline Stages — a row per pipeline (a property's pipeline, Type of Lead, too), each a scoped
   permission of its own (`movePipelines`, `moveStages[<pipeline id>]`). Administrative
   (Full Seats only): Assign <Object> Owner and Create Associated Object. A scoped permission has a
   Type — Their <records>, Their Team <records>, All <records> — and, for Their / Their Team, a
   Permission Life: until the record is reassigned (the permission goes with the owner), or until
   the record is removed (it stays after the record is reassigned to someone else). All <records>
   needs no Permission Life (`life` null). Beside Their / Their Team, "+ Unassigned <records>"
   (2026-11-26, `unassigned`) also covers records with no owner — on Records, Tools and Payment
   Plans, whose Create has a Type too (scopedCreate). Merge (2026-11-26): a merge case is
   theirs to act on when the permission covers any one of its records (merge.jsx mergeCasesFor). */
const permissionObject = (key, one, many) => ({key, get tab(){ return typePlural(key, many); }, get noun(){ return typeSingular(key, one); }, get plural(){ return typePlural(key, many); }});
const PERMISSION_OBJECTS = [permissionObject('contacts', 'Lead', 'Leads'), permissionObject('deals', 'Deal', 'Deals'), permissionObject('customers', 'Customer', 'Customers')];
/* Tools, per Object: the activity a record carries. Each its own table — Create, View, Edit,
   Delete (Calls: Create only — placing a call; the calls themselves are Call Logs). Type and
   Permission Life go by the record the activity is on (its owner). The Tools switch turns every
   tool off for the Object; the tools' own settings stay, and come back when it's on again. */
const PERMISSION_TOOLS = [
  {key:'calls',    label:'Calls', createOnly:true},
  {key:'callLogs', label:'Call Logs'},
  {key:'meetings', label:'Meetings'},
  {key:'emails',   label:'Emails'},   // 2026-12-01 (Mohsin): Create — send, bulk Email, Enroll in Email Sequence; Edit — a scheduled email or an email log; Delete
  {key:'whatsapp', label:'WhatsApp', viewCreate:true},   // 2026-12-31: Create — send; View. A message sent can't be edited or deleted. None saved: as their Emails
  {key:'notes',    label:'Notes'},
  {key:'tasks',    label:'Tasks'},
  {key:'files',    label:'Files'},
  {key:'quotes',   label:'Quotes'},
  {key:'invoices', label:'Invoices'},
  {key:'documents', label:'Documents'},
];
const TOOL_ACTIONS = [
  {key:'create', label:() => 'Create'},   // with a Type (2026-11-26 — scopedCreate)
  {key:'view',   label:() => 'View'},
  {key:'edit',   label:() => 'Edit'},
  {key:'delete', label:() => 'Delete'},
];
const toolActionsOf = (tool) => tool.createOnly ? TOOL_ACTIONS.filter(a => a.key === 'create') : tool.viewCreate ? TOOL_ACTIONS.filter(a => ['create', 'view'].includes(a.key)) : TOOL_ACTIONS;
const permissionObjectOf = (tab) => PERMISSION_OBJECTS.find(o => o.tab === tab) || null;
const PERMISSION_SCOPES = ['own', 'team', 'all'];
const scopeLabel = (obj, sc) => sc === 'own' ? `Their ${obj.plural}` : sc === 'team' ? `Their Team ${obj.plural}` : `All ${obj.plural}`;
const PERMISSION_LIVES = ['reassigned', 'removed'];
const lifeLabel = (obj, l) => l === 'reassigned' ? `Until the ${obj.noun} Is Reassigned` : `Until the ${obj.noun} Is Removed`;
const STANDARD_PERMISSIONS = [
  {key:'create', label:() => 'Create', unscoped:true},
  {key:'view',   label:() => 'View'},
  {key:'edit',   label:() => 'Edit'},
  {key:'delete', label:() => 'Delete'},
  {key:'merge',  label:() => 'Merge'},
];
const ADMIN_PERMISSIONS = [
  {key:'assign',           label:(obj) => `Assign ${obj.noun} Owner`},
  {key:'createAssociated', label:() => 'Create Associated Record'},
];
const SCOPED_PERMISSION_KEYS = [...STANDARD_PERMISSIONS.filter(a => !a.unscoped), ...ADMIN_PERMISSIONS].map(a => a.key);
// A scoped permission, always complete: on, a Type, and a Permission Life only where it applies.
/* `unassigned` (Records only, 2026-11-26): "+ Unassigned <records>" — the Type also covers records with
   no owner. All <records> covers them already, so it's kept only beside Their / Their Team. */
/* `extra` (2026-12-01): `associated` — View Associated Records, on a record type's View and (2026-12-10,
   Mohsin) on each tool's and Payment Plans' View: the Type also covers records associated with a record
   the person may view (associatedSeen). It doesn't matter with All. Saved before as Linked to their
   Customers (`linked`) or On a Deal with their Customers (`sameDeal`) — both read as it. */
const scopedPermission = (on, scope = 'own', life = 'reassigned', unassigned = false, extra = {}) => ({on:!!on, scope, life: scope === 'all' ? null : (life || 'reassigned'),
  ...(unassigned && scope !== 'all' ? {unassigned:true} : {}),
  ...(extra && extra.associated && scope !== 'all' ? {associated:true} : {})});
const keptExtra = (v) => ({associated:!!(v && (v.associated || v.linked || v.sameDeal))});
const objectPermissions = ({create = false, view = null, edit = null, del = null, merge = null, assign = null, createAssociated = null, life = 'reassigned'} = {}) => ({
  enabled:true, create:{on:!!create},
  view:scopedPermission(!!view, view || 'own', life), edit:scopedPermission(!!edit, edit || 'own', life),
  delete:scopedPermission(!!del, del || 'own', life), merge:scopedPermission(!!merge, merge || 'own', life),
  assign:scopedPermission(!!assign, assign || 'own', life), createAssociated:scopedPermission(!!createAssociated, createAssociated || 'own', life),
});
// The permissions for every defined Object; Deals start as a copy of Contacts (a decision: mirror).
// Records only — the rest is filled in by the holder's level when loaded (normalizePermissions).
const recordsOnly = (m) => ({contacts:m.contacts, deals:m.deals, customers:m.customers});
const permissionMatrix = (contacts, level = 'view') => normalizePermissions({contacts}, level);   // Deals and Customers mirror Contacts
const DEFAULT_CONTACT_PERMISSIONS = () => recordsOnly(permissionMatrix(objectPermissions({create:true, view:'own', edit:'own', del:'own', merge:'own', assign:'all', createAssociated:'all'})));
/* Permissions saved before (Contacts only, flat): scope names → Type, "also for contacts assigned
   to someone else in the future" → Until the <record> Is Removed, None → off; the on / off admin
   actions become All <records> (they had no scope). Deals mirror Contacts when missing. */
const OLD_SCOPES = {'Their Contacts':'own', "Their Team's Contacts":'team', 'All Contacts':'all'};
function normalizeObjectPermissions(o, superAdmin = false){
  if(!o) return null;
  const fromOld = (v) => typeof v === 'boolean' ? scopedPermission(v, 'all') : v && 'future' in v
    ? scopedPermission(OLD_SCOPES[v.scope] !== undefined, OLD_SCOPES[v.scope] || 'own', v.future ? 'removed' : 'reassigned')
    : v ? scopedPermission(v.on, v.scope || 'own', v.life, v.unassigned) : scopedPermission(false);
  const std = {enabled:o.enabled !== false, create:{on: typeof o.create === 'boolean' ? o.create : !!(o.create && o.create.on)},
    // Import & Export (2026-11-26): one toggle per record type — on to start with (what everyone could do before).
    importExport:{on: o.importExport ? !!o.importExport.on : true, import: !o.importExport || o.importExport.import !== false, export: !o.importExport || o.importExport.export !== false},
    ...Object.fromEntries(SCOPED_PERMISSION_KEYS.map(k => [k, k === 'view' && o[k] && typeof o[k] === 'object' && !('future' in o[k]) && keptExtra(o[k]).associated ? {...fromOld(o[k]), ...(o[k].scope === 'all' ? {} : {associated:true})} : fromOld(o[k])]))};
  /* Edit's options and Pipelines (2026-12-01): kept as saved (they were dropped here before, so a
     Specific properties list never survived a reload) — which property values may be edited, moving
     between pipelines and between each pipeline's stages (a scoped permission each; none saved
     follows Edit — moveFallback). */
  const kept = {};
  if(o.editStages === false) kept.editStages = false;
  if(Array.isArray(o.editProps)) kept.editProps = o.editProps;
  if(o.movePipelines) kept.movePipelines = fromOld(o.movePipelines);
  if(o.moveStages && typeof o.moveStages === 'object') kept.moveStages = Object.fromEntries(Object.entries(o.moveStages).map(([id, x]) => [id, fromOld(x)]));
  return {...std, ...kept, tools:normalizeToolPermissions(o.tools, std), accounting:normalizeAccountingPermissions(o.accounting, std, superAdmin)};
}
/* Payment Plans (the record's Accounting tab), per Object: Create, View, Edit, Delete — by the
   record's owner, as the Object's own. None saved yet → mirroring the Object's (as Payment Plans
   followed the record's Edit before). Without View the record's payment plans and every
   accounting figure from them (Accounting properties, cash KPIs and statistics) don't show. */
/* View Associated Records on View (2026-12-10): kept as saved; none saved — the record type's own, as it mirrors its View. */
const scopedMirror = (v, fallback, viewTick) => v ? scopedPermission(v.on, v.scope || 'own', v.life, v.unassigned, viewTick ? keptExtra(v) : {})
  : scopedPermission(fallback.on, fallback.scope, fallback.life, false, viewTick ? keptExtra(fallback) : {});
/* Refund Payments (2026-12-23, Mohsin: its own permission) — by the plan's record's owner, apart from
   Edit; none saved: a Super Admin's (All), nobody else's. */
function normalizeAccountingPermissions(a, std, superAdmin){
  const scoped = scopedMirror;
  const cur = a || {};
  return {create:scopedCreate(cur.create, std.edit.on), view:scoped(cur.view, std.view, true), edit:scoped(cur.edit, std.edit), delete:scoped(cur.delete, std.edit),
    refund:scoped(cur.refund, scopedPermission(!!superAdmin, superAdmin ? 'all' : 'own'))};
}
/* Create on Tools and Payment Plans has a Type too (2026-11-26): Their / Their Team / All records
   (+ Unassigned) and a Permission Life, by the record it's created on. One saved before as on / off
   is All records — as it worked. */
const scopedCreate = (v, fallbackOn) => v && v.scope ? scopedPermission(v.on, v.scope, v.life, v.unassigned) : scopedPermission(v ? !!v.on : !!fallbackOn, 'all');
/* An Object's Tools: saved ones as they are; none yet → mirroring the Object's own Create / View /
   Edit / Delete (Tools on). Calls: Create only. */
function normalizeToolPermissions(t, std){
  const scoped = scopedMirror;
  return {enabled: t ? t.enabled !== false : true,
    ...Object.fromEntries(PERMISSION_TOOLS.map(tool => {
      const cur = (t || {})[tool.key] || (tool.key === 'whatsapp' && (t || {}).emails) || {};
      /* Emails (a tool since 2026-12-01): none saved yet — sending follows the record's View, as anyone
         who saw a record could email it before; the rest mirror the record's own. */
      const create = ['emails', 'whatsapp'].includes(tool.key) && !cur.create ? scopedPermission(std.view.on, std.view.scope, std.view.life, std.view.unassigned) : scopedCreate(cur.create, std.create.on);
      return [tool.key, tool.createOnly ? {create} : tool.viewCreate ? {create, view:scoped(cur.view, std.view, true)} : {create, view:scoped(cur.view, std.view, true), edit:scoped(cur.edit, std.edit), delete:scoped(cur.delete, std.delete)}];
    }))};
}
/* ── Beyond Records ── one shape for everything with Create / View / Edit / Delete: Create on /
   off; the others with a Type (by owner — the record's for Customer Profile, the creator's for
   Templates, Workflows, Settings → Records, Properties and Pipelines (these two per record type)
   and Customer Profile forms). Tools Settings, Company Defaults and Goals (View / Edit) are on / off. Users & Teams and Permission
   Management go by the user's team: Their Team Users or All Users. `level`: what a matrix saved
   before these existed starts with — 'all' (Super Admin, Admin), else 'view' (View on Customer
   Profile, Templates and Workflows; nothing in Settings & Administration). */
const flag = (on) => ({on:!!on});
const crud = (on, viewOn = on) => ({create:flag(on), view:scopedPermission(viewOn, 'all'), edit:scopedPermission(on, 'all'), delete:scopedPermission(on, 'all')});
function extendedPermissions(level){
  const all = level === 'all', view = all || level === 'view';
  const perObject = (f) => Object.fromEntries(ADMIN_RECORD_OBJECTS.map(o => [o, f(o)]));
  return {
    // Customer Profile Properties: which answers may be edited, on every record — 'all' or ['<form>:<field>'].
    profileProps: 'all', profileView: 'all',
    templates: Object.fromEntries(PERMISSION_TEMPLATES.map(t => [t.key, {sections:templateSectionsFrom(null, level, t.key)}])),
    // Workflows: on / off for every workflow (not by who created it); Revert restores an earlier version.
    workflows: {sections:workflowSectionsFrom(null, level)},   // the four sections (2026-11-26)
    /* Forms (Marketing → Forms) and Reports (2026-11-26): every tick on to start with — what everyone
       could do before these existed. Reports: Spring Access, Download & Export, Send, Share, and a
       view toggle per report ({default, items} — a report added later follows `default`). */
    forms: {create:flag(true), view:flag(true), edit:flag(true), delete:flag(true)},
    // Reports: per report — View (`items`), Download & Export, Send, Share (`actions`), each {default, items}.
    reports: {items:{default:true, items:{}}, actions:{export:{default:true, items:{}}, send:{default:true, items:{}}, share:{default:true, items:{}}}},
    // Spring: the master switch (`access`) and each place — all on to start with.
    spring: {access:flag(true), ...Object.fromEntries(SPRING_PLACES.map(x => [x.key, x.scoped ? {on:true, scope:'all'} : flag(true)]))},   // Call Reviews: All Calls (2026-12-18)
    /* Layouts & Views (2026-12-08, layouts.jsx): per place Shared (`company`) and Personal (two since 2026-12-09) — both on
       to start with (what everyone could do before); a View Seat none (capBySeat). */
    layouts: layoutDefaults(true),
    /* Settings & Administration (2026-11-26, Mohsin) — every Settings page's own permissions. Records,
       Properties and Pipelines (these two per record type): a switch, then Create · View · Edit ·
       Delete (Edit or Delete ticks View). Users: Their Team Users / All Users. Goals: Their Team Goals
       / All Goals. Everything else on / off. `v` 2: this shape (migrateAdmin reads the earlier ones). */
    admin: adminDefaults(all),
  };
}
const ADMIN_CRUD = ['create', 'view', 'edit', 'delete'];
const flagsOf = (keys, on) => Object.fromEntries(keys.map(k => [k, flag(on)]));
const adminCrud = (on) => ({enabled:!!on, ...flagsOf(ADMIN_CRUD, on)});
function adminDefaults(all){
  const perObject = (f) => Object.fromEntries(ADMIN_RECORD_OBJECTS.map(o => [o, f(o)]));
  return {v:2,
    records: adminCrud(all),
    properties: perObject(() => adminCrud(all)),
    pipelines: perObject(() => adminCrud(all)),
    importExport: {history:flag(all)},                                     // View All History
    deleted: {restore:scopedPermission(all, 'all')},                       // Recently Deleted (2026-12-23): Restore Deleted Items — a Super Admin's to start with
    defaults: {edit:flag(all), rates:flag(all)},                           // Edit Defaults (with Tasks and Office Meetings), Edit Exchange Rates
    /* Edit User and Edit Own Profile (2026-12-10, Mohsin): each with its property values — All
       Properties, or the user properties ticked (`editProps`). One's own Full Name, Country and
       Language to start with; an administrator's every property. */
    users: {add:flag(all), edit:{...scopedPermission(all, 'all'), editProps:'all'}, editOwn:{on:true, editProps: all ? 'all' : ['name', 'country', 'language']},
      deactivate:scopedPermission(all, 'all'), reactivate:scopedPermission(all, 'all'), delete:scopedPermission(all, 'all'),   // Reactivate User: its own tick (2026-12-01, decision 19)
      actAs:flag(false)},   // Act As (2026-12-01): no one's to start with — the Compliance preset's (a Super Admin may give it)
    permissions: {edit:scopedPermission(all, 'all')},                      // Edit Permissions (applying a preset with it)
    seats: {view:flag(all), assign:scopedPermission(all, 'all')},
    teams: flagsOf(ADMIN_CRUD, all),
    presets: flagsOf(['create', 'edit', 'delete'], all),
    notifications: {create:flag(all), edit:flag(all), delete:flag(all), assign:scopedPermission(all, 'all'), own:flag(true)},
    goals: {view:flag(all), edit:scopedPermission(all, 'all')},
    commission: {view:flag(all), edit:flag(all)},
    ads: flagsOf(['add', 'view', 'edit', 'delete'], all),
    navigation: {own:flag(true), branch:flag(all)},                        // one's own navigation; the branch's
    // Brand per section (2026-11-27): one's own email signature is everyone's to start with.
    brand: {view:flag(all), logo:flag(all), signature:flag(true), letterhead:flag(all), bank:flag(all)},
    history: {view:flag(all)},                                             // Settings History
  };
}
const ADMIN_LEVEL_PRESETS = [SUPER_ADMIN, 'Admin'];
// 'admin': the Admin preset (branches that still have it) — as 'all', without what only a Super Admin starts with (Restore Deleted Items, Refund Payments).
const levelOfPreset = (name) => name === SUPER_ADMIN ? 'all' : ADMIN_LEVEL_PRESETS.includes(name) ? 'admin' : 'view';
// Saved sections kept as they are; a missing one (or part) from `base` — the level's defaults.
const fillFrom = (base, saved) => {
  if(saved == null) return base;
  if(Array.isArray(base) || typeof base !== 'object' || base === null || typeof saved !== 'object' || Array.isArray(saved)) return saved;
  return Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(saved)])].map(k => [k, fillFrom(base[k], saved[k])]));
};
/* Records → Edit: moving between pipeline stages (on unless switched off), and which property
   values may be edited — 'all' or a list of property keys. */
const withEditOptions = (o) => o && ({...o, editStages: o.editStages !== false, editProps: Array.isArray(o.editProps) ? o.editProps : 'all'});
/* Settings & Administration saved in the earlier shape — Records per record type, a property list,
   Pipelines on / off — take the Type shape: on wherever it was on anywhere, for All. */
const scopedFromOld = (v) => v && typeof v === 'object' && 'scope' in v ? v : scopedPermission(v === 'all' || (Array.isArray(v) && v.length > 0) || !!(v && v.on), 'all');
// Settings & Administration saved before 2026-11-26 (v 1) take the v 2 shape; what can't be read from it follows the level's defaults.
function migrateAdmin(a){
  // Brand saved as View / Edit Brand / Bank (2026-11-26) takes its sections (2026-11-27): Edit Brand → Logo and Digital Letterhead.
  if(a && a.v === 2 && a.brand && 'edit' in a.brand && !('logo' in a.brand)){ const {edit, ...b} = a.brand; return {...a, brand:{...b, logo:edit, letterhead:edit, signature:flag(true)}}; }
  if(!a || a.v === 2) return a;
  const v1 = migrateAdminV1(a), on = (x) => !!(x && x.on);
  const crudFrom = (src, createKey = 'create') => { const x = src || {}, any = ADMIN_CRUD.some(k => on(x[k === 'create' ? createKey : k]));
    return {enabled:any, create:flag(on(x[createKey])), view:flag(on(x.view) || any), edit:flag(on(x.edit)), delete:flag(on(x.delete))}; };
  const perObj = (m, createKey) => m ? Object.fromEntries(Object.entries(m).map(([o, v]) => [o, crudFrom(v, createKey)])) : undefined;
  const u = v1.users || {}, pm = v1.permissions || {}, n = v1.notifications || {}, g = v1.goals || {};
  const wider = (x, y) => !on(y) ? x : !on(x) ? y : (x.scope === 'all' ? x : y);
  const usersAll = on(u.edit) && u.edit.scope === 'all', permsAll = on(pm.edit) && pm.edit.scope === 'all';
  const out = {v:2,
    records: v1.records ? crudFrom(v1.records) : undefined,
    properties: perObj(v1.properties, 'add'), pipelines: perObj(v1.pipelines),
    defaults: v1.defaults ? {edit:flag(on(v1.defaults.edit)), rates:flag(on(v1.defaults.edit))} : undefined,
    users: v1.users ? {add:u.add, edit:u.edit, deactivate:u.deactivate, delete:u.delete} : undefined,
    permissions: v1.permissions ? {edit:wider(pm.edit, pm.assign) || scopedPermission(false)} : undefined,
    seats: v1.users ? {view:flag(on(u.add) || on(u.edit)), assign:on(u.edit) ? scopedPermission(true, u.edit.scope === 'all' ? 'all' : 'team') : scopedPermission(false)} : undefined,
    teams: v1.users ? flagsOf(ADMIN_CRUD, usersAll && on(u.add)) : undefined,
    presets: v1.permissions ? flagsOf(['create', 'edit', 'delete'], permsAll) : undefined,
    notifications: v1.notifications ? {create:flag(on(n.manage)), edit:flag(on(n.manage)), delete:flag(on(n.manage)), assign:n.assign, own:n.own} : undefined,
    goals: v1.goals ? {view:flag(on(g.view)), edit:scopedPermission(on(g.edit), 'all')} : undefined,
    commission: v1.goals ? {view:flag(on(g.view)), edit:flag(on(g.edit))} : undefined};
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}
function migrateAdminV1(a){
  const out = {...a};
  if(a.records && !a.records.view){
    const objs = ADMIN_RECORD_OBJECTS.map(o => a.records[o] || {});
    const any = (k) => objs.some(o => o[k] && o[k].on);
    out.records = {create:a.records.create || flag(false), view:scopedPermission(any('view'), 'all'), edit:scopedPermission(any('edit'), 'all'), delete:scopedPermission(any('delete'), 'all')};
  }
  if(a.properties) out.properties = Object.fromEntries(Object.entries(a.properties).map(([o, v]) => [o, {add:v.add || flag(false), edit:scopedFromOld(v.edit), delete:scopedFromOld(v.delete)}]));
  if(a.pipelines) out.pipelines = Object.fromEntries(Object.entries(a.pipelines).map(([o, v]) => [o, {create:v.create || flag(false), view:scopedFromOld(v.view), edit:scopedFromOld(v.edit), delete:scopedFromOld(v.delete)}]));
  return out;
}
function normalizePermissions(p, level = 'view'){
  const superAdmin = level === 'all'; if(level === 'admin') level = 'all';
  const base = extendedPermissions(level);
  if(!superAdmin) base.admin = {...base.admin, deleted:{restore:scopedPermission(false, 'own')}};
  if(!p){ const records = DEFAULT_CONTACT_PERMISSIONS(), dashboard = normalizeDashboardPermissions(null, records, level); return {...records, ...base, dashboard, ...withDashNav({}, dashboard)}; }
  const contacts = withEditOptions(normalizeObjectPermissions(p.contacts || p, superAdmin));
  // Deals and Customers mirror Contacts until they're set.
  const copy = () => JSON.parse(JSON.stringify(contacts));
  const deals = p.deals ? withEditOptions(normalizeObjectPermissions(p.deals, superAdmin)) : copy(), customers = p.customers ? withEditOptions(normalizeObjectPermissions(p.customers, superAdmin)) : copy();
  const dashboard = normalizeDashboardPermissions(p.dashboard, {contacts, deals, customers}, level);
  return {contacts, deals, customers, dashboard, ...withDashNav(p, dashboard),
    profileProps: Array.isArray(p.profileProps) ? p.profileProps : 'all',
    profileView: Array.isArray(p.profileView) ? p.profileView : 'all',   // View (2026-11-26); Edit implies it
    // Customer Profile forms moved from Settings & Administration to Templates.
    templates:(() => { const saved = {...(p.admin && p.admin.profileForms && !(p.templates || {}).profileForms ? {profileForms:p.admin.profileForms} : {}), ...(p.templates || {})};
      return Object.fromEntries(PERMISSION_TEMPLATES.map(t => [t.key, t.key === 'profileForms' ? {ticks:profileTemplateTicksFrom(saved[t.key], level)} : {sections:templateSectionsFrom(savedTemplateOf(saved, t.key), level, t.key)}])); })(),
    workflows:{sections:workflowSectionsFrom(p.workflows && !p.workflows.sections && !('revert' in p.workflows) ? {...p.workflows, revert:{on:!!(p.workflows.edit || {}).on}} : p.workflows, level)},
    forms:fillFrom(base.forms, p.forms),
    // Reports: the actions were one tick each for every report (the first build, the same day) — now per report, starting from it.
    reports:(() => { const r = p.reports || {}, old = (k) => r[k] && typeof r[k].on === 'boolean' ? {default:r[k].on, items:{}} : null;
      const actions = Object.fromEntries(['export', 'send', 'share'].map(k => [k, fillFrom(base.reports.actions[k], (r.actions || {})[k] || old(k))]));
      return {items:fillFrom(base.reports.items, r.items), actions}; })(),
    // Reports' Spring Access (the first build, the same day) became Spring → Reports.
    spring:fillFrom(base.spring, p.spring || (p.reports && p.reports.spring && !p.reports.spring.on ? {reports:{on:false}} : null)),
    layouts:layoutsFrom(p.layouts),   // Layouts & Views (2026-12-08): a place not saved has both ticks; Teams & People reads as Shared
    admin:(({profileForms, ...rest}) => rest)(fillFrom(base.admin, migrateAdmin(p.admin)))};
}

// The record a page is showing, for its permission checks: {object, record} (ContactDetail, DealDetail).
const RecordAccessCtx = React.createContext(null);
const useRecordAccess = () => React.useContext(RecordAccessCtx);

/* ── Access: what the acting user (the signed-in user) may do ──
   App registers the acting user, the users (for teams) and each record's owner history. A tool
   permission on a record: off when the Object or its Tools are off; Create needs only to be on;
   View / Edit / Delete by Type — All; Their (the record's owner is the user); Their Team (the
   owner is in the user's team) — and Permission Life: Until the <record> Is Reassigned counts
   the current owner only; Until the <record> Is Removed also counts its earlier owners. No acting
   user (nothing registered): everything is allowed. */
let ACCESS = {user:null, perms:null, users:[], history:() => []};
/* A seat bounds what a user can do (the seat comes first, SEAT_TYPES): a Full Seat — their
   permissions; a View Seat — view only, nothing in Settings & Administration; no seat, or a
   deactivated user — nothing. */
function capBySeat(perms, seat){
  if(seat === 'Full Seat') return perms;
  const cap = (v, path) => Array.isArray(v) || !v || typeof v !== 'object' ? v : Object.fromEntries(Object.entries(v).map(([k, x]) =>
    k === 'on' && typeof x === 'boolean' ? [k, x && seat === 'View Seat' && ((path[path.length - 1] === 'view' && path[0] !== 'admin') || ['admin.notifications.own', 'admin.navigation.own'].includes(path.join('.')))]   // one's own notification settings and navigation: a View Seat's too
    : k === 'enabled' && typeof x === 'boolean' ? [k, x && seat === 'View Seat']
    : [k, cap(x, [...path, k])]));
  // The dashboard is viewing: a View Seat keeps it; no seat — nothing.
  // Templates: a View Seat views and uses them; no seat — nothing.
  const templates = Object.fromEntries(Object.entries(perms.templates || {}).map(([k, t]) => { const v = seat === 'View Seat', sx = templateSectionsClean((t || {}).sections);
    // Customer Profile templates: a View Seat keeps View only; no seat — nothing.
    if(k === 'profileForms') return [k, {ticks:{create:false, edit:false, delete:false, view:v && profileTemplateTicksFrom(t, 'view').view}}];
    return [k, {sections:{company:{manage:false, use:v && sx.company.use}, team:{manage:false, use:v && sx.team.use}, own:{all:false},
      others:{createdManage:false, createdUse:v && sx.others.createdUse, manage:false, use:v && sx.others.use}}}]; }));
  // Reports: a View Seat keeps viewing them — not Download & Export, Send or Share; no seat — none.
  const none = () => ({default:false, items:{}}), rp = perms.reports || {};
  const reports = {items: seat === 'View Seat' ? rp.items : none(), actions:{export:none(), send:none(), share:none()}};
  // Workflows: a Full Seat's only.
  const workflows = {sections:workflowSectionsClean(null)};
  // Dashboard and My Day are viewing: a View Seat keeps them; no seat — neither.
  const views = seat === 'View Seat' ? {dashboardNav:perms.dashboardNav, myDay:perms.myDay}
    : {dashboard:dashboardLevels(false, false, false), dashboardNav:{on:false}, myDay:{...(perms.myDay || {}), on:false}};
  // Customer Profile answers: a View Seat views them (its ticks), never edits; no seat — neither (2026-12-01, decision 6).
  const profiles = {profileProps:[], profileView: seat === 'View Seat' ? perms.profileView : []};
  return {...cap(perms, []), templates, reports, workflows, ...views, ...profiles};
}
const seatTypeOf = (data, user) => !user || user.status === 'Deactivated' ? null : ((seatOfUser((data && data.seats) || [], user.id) || {}).type || null);
const setAccessContext = ({user, users, history, data}) => { ACCESS = {user, data, users:users || [], history:history || (() => []),
  perms:user ? capBySeat(normalizePermissions(user.permissions, levelOfPreset(user.preset)), seatTypeOf(data, user)) : null}; };
const accessUser = () => ACCESS.user;
/* The same checks, asked for another user (notifications.jsx: who may see the record a notification
   is about) — `fn` runs with `user` as the acting user, then the signed-in one is back. */
const permsOfUser = (data, user) => user ? capBySeat(normalizePermissions(user.permissions, levelOfPreset(user.preset)), seatTypeOf(data, user)) : null;
function accessAs(user, fn){
  const keep = ACCESS;
  try { ACCESS = {...keep, user, perms:permsOfUser(keep.data, user)}; return fn(); } finally { ACCESS = keep; }
}
function recordOwners(object, record, withHistory){
  const owner = userIdOf(record.ownerId || record.owner, ACCESS.users);
  if(!withHistory) return [owner].filter(Boolean);
  const past = (ACCESS.history(object, record.id) || []).filter(a => a.type === 'ownerChange').flatMap(a => [a.from, a.to]).map(v => userIdOf(v, ACCESS.users));
  return [...new Set([owner, ...past].filter(Boolean))];
}
/* `action`: a record's collaborators (an approved office meeting's colleague — activityCards.jsx)
   may view and edit it, and its tools, like its owner — not delete or reassign it (2026-11-18). */
/* ── View Associated Records (2026-12-01, Mohsin — it was Linked to their Customers / On a Deal with
   their Customers) ── a tick on Records → <type> → View: the Type also covers a record associated with
   a record the person may view — by that record type's own View Type, or one step further through an
   associated record of a type whose View has View Associated Records too (a customer's leads through
   its deals; a customer on the same deal as theirs). Associations: a deal's and a customer's leads, a
   customer's deals; from the engine's one list of every record, rebuilt when it changes. Each tool's
   and Payment Plans' View has the tick of its own (2026-12-10, Mohsin — toolCan, paymentTermsCan):
   ticked, it covers that tool's items on what's seen this way; it sits within the record type's
   (withViewFloor). */
let ASSOC_INDEX = {src:null, map:new Map()};
const assocKey = (object, id) => `${object}:${String(id)}`;
const assocIndex = () => {
  const src = (typeof WF_LIVE !== 'undefined' && WF_LIVE && WF_LIVE.records) || [];
  if(ASSOC_INDEX.src === src) return ASSOC_INDEX.map;
  const map = new Map(), byKey = new Map(src.map(r => [assocKey(recordObjectOf(r.id), r.id), r]));
  const push = (k, v) => { map.set(k, [...(map.get(k) || []), v]); };
  const link = (r, o, to, id) => { const t = byKey.get(assocKey(to, id)); if(!t) return;
    push(assocKey(o, r.id), {object:to, record:t}); push(assocKey(to, t.id), {object:o, record:r}); };
  src.forEach(r => { const o = recordObjectOf(r.id);
    if(o === 'deals' || o === 'customers') (typeof contactIdsOf === 'function' ? contactIdsOf(r) : r.contactIds || []).forEach(l => link(r, o, 'contacts', l));
    if(o === 'customers') (r.dealIds || []).forEach(d => link(r, o, 'deals', d)); });
  ASSOC_INDEX = {src, map};
  return map;
};
// May the person view this record by its type's View Type alone (no associations)?
const viewByType = (object, rec) => { const o = ACCESS.perms && ACCESS.perms[object];
  return !!(o && o.enabled && o.view && permissionCoversBase({...o.view, associated:false}, object, rec, 'view')); };
const viewAssociatedOn = (object) => { const o = ACCESS.perms && ACCESS.perms[object]; return !!(o && o.enabled && o.view && o.view.on && (o.view.scope === 'all' || o.view.associated)); };
function associatedSeen(object, rec){
  if(!rec) return false;
  const map = assocIndex(), me = assocKey(object, rec.id), near = map.get(me) || [];
  if(near.some(n => viewByType(n.object, n.record))) return true;
  return near.some(n => viewAssociatedOn(n.object) && (map.get(assocKey(n.object, n.record.id)) || []).some(x => assocKey(x.object, x.record.id) !== me && viewByType(x.object, x.record)));
}
function permissionCovers(p, object, record, action){
  if(permissionCoversBase(p, object, record, action)) return true;
  if(!p || !p.on || !record || !ACCESS.user) return false;
  // + View Associated Records (a record type's View).
  return !!p.associated && associatedSeen(object, record);
}
function permissionCoversBase(p, object, record, action){
  const u = ACCESS.user;
  if(!p || !p.on) return false;
  if(p.scope === 'all') return true;
  // + Unassigned: a record with no owner.
  if(p.unassigned && record && !userIdOf(record.ownerId || record.owner, ACCESS.users)) return true;
  // A collaborator views, edits and adds activity like the owner (2026-12-01, decision 11) — never deletes or reassigns.
  if((action === 'view' || action === 'edit' || action === 'create') && record && (record.collaborators || []).includes(u.id)) return true;
  const owners = recordOwners(object, record, p.life === 'removed');
  if(p.scope === 'own') return owners.includes(u.id);
  const team = (id) => (ACCESS.users.find(x => x.id === id) || {}).teamId;
  return !!u.teamId && owners.some(o => team(o) === u.teamId);
}
function toolCan(object, record, tool, action){
  if(!ACCESS.user || !record) return true;
  const o = ACCESS.perms && ACCESS.perms[object];
  if(!o || !o.enabled || !o.tools || !o.tools.enabled) return false;
  const p = (o.tools[tool] || {})[action];
  if(!p) return false;
  // Create: by the record it's created on, where it has a Type (one without — on / off).
  if(action === 'create' && !p.scope) return !!p.on;
  return permissionCovers(p, object, record, action) && toolAssociatedWithin(p, object, record);
}
/* A tool's or Payment Plans' View Associated Records (2026-12-10) reaches only as far as the record
   type's: a record seen through the tick needs the record type's View to have it too. */
const toolAssociatedWithin = (p, object, record) => !p.associated || permissionCoversBase(p, object, record, 'view') || viewAssociatedOn(object);
/* ── Access beyond tools ── each check: no acting user (nothing registered) → allowed. Create needs
   only to be on; a check without the item ("may they view any?") needs only the permission on;
   with the item, its Type is checked against its owner — the record's owner, or the item's
   creator (`createdBy`, a user's name or ID; "System" and nobody count as no one's, so only All
   covers them). Creator-owned items aren't reassigned, so their Permission Life doesn't apply. */
const ACCESS_ON = () => !!(ACCESS.user && ACCESS.perms);
/* Who created an item — a user's name. Items from before creators were recorded (and the shipped
   ones, "System") are the CRM instance's first Super Admin's. */
function workspaceCreatorName(){
  const users = ACCESS.users && ACCESS.users.length ? ACCESS.users : USER_DIRECTORY;
  return (users.find(u => u.preset === SUPER_ADMIN) || {}).name || '';
}
const creatorOf = (item) => item && item.createdBy && item.createdBy !== 'System' ? (userLabel(item.createdBy) || item.createdBy) : workspaceCreatorName();
const ownedCan = (p, object, owner, action, life) => {
  if(!p) return false;
  if(action === 'create' || owner === undefined) return !!p.on;
  return permissionCovers(life ? p : {...p, life:'reassigned'}, object, {owner:owner || ''});
};
/* Records → Pipelines (2026-12-01): `movePipelines` (Move Between Pipelines) and `moveStages`
   (Move Between Pipeline Stages, per pipeline id) are scoped permissions of their own — a Type, +
   Unassigned, a Permission Life — apart from Edit: someone may move a record they can't edit, and
   the other way round. One with nothing saved follows Edit, as moving did before the card existed
   (off where Edit's old "Move Between Pipeline Stages" tick was off) — so a pipeline added later
   needs nothing saved. */
const moveFallback = (o) => o.editStages === false ? scopedPermission(false) : (o.edit || scopedPermission(false));
const movePipelinesOf = (o) => (o && o.movePipelines) || moveFallback(o || {});
const moveStagesOf = (o, plId) => ((o && o.moveStages) || {})[plId] || moveFallback(o || {});
/* ── What a person may see (2026-12-01, the permissions audit) ── Records → View decides which
   records exist for someone: App filters the records once (app.jsx `visible`) and every screen that
   lists, counts, picks, names or opens records reads that set. A record type's pages show while the
   type is on and its View is; a Tools page while some record type gives that tool's View (Calls:
   Call Logs; Emails follow the record's own View). */
const recordTypeCan = (object) => { if(!ACCESS_ON()) return true; const p = ACCESS.perms[object]; return !!(p && p.enabled && p.view && p.view.on); };
const TOOL_PAGE_TOOL = {calls:'callLogs', tasks:'tasks', meetings:'meetings', notes:'notes', quotes:'quotes', invoices:'invoices', documents:'documents', emails:'emails', whatsapp:'whatsapp'};
const toolPageCan = (page) => { if(!ACCESS_ON()) return true; const t = TOOL_PAGE_TOOL[page];
  return PERMISSION_OBJECTS.some(({key}) => { if(typeof workspaceHasType === 'function' && !workspaceHasType(key)) return false; if(!recordTypeCan(key)) return false;
    const tools = ACCESS.perms[key].tools; return !!(tools && tools.enabled && tools[t] && tools[t].view && tools[t].view.on); }); };
/* The record type every Tools page opens on (2026-12-23, Mohsin: "which record you have most access"):
   the one where the person may do the most with the records themselves — View, Create, Edit and
   Delete, each wider the more records it covers — a case manager's Customers; the same on every page,
   whatever a single tool's own ticks say. Two or more alike (a sales professional's leads and deals): All.
   All too where that tool isn't theirs to view on it. */
const mainRecordType = (page) => { if(!ACCESS_ON()) return 'all';
  const width = (p) => p && p.on ? 1 + (SCOPE_RANK[p.scope] ?? 0) : 0;
  const access = PERMISSION_OBJECTS.filter(({key}) => (typeof workspaceHasType !== 'function' || workspaceHasType(key)) && recordTypeCan(key))
    .map(({key}) => { const o = ACCESS.perms[key]; return {key, n:width(o.view) + (o.create && o.create.on ? 1 : 0) + width(o.edit) + width(o.delete)}; });
  const most = Math.max(0, ...access.map(a => a.n)), first = access.filter(a => a.n === most);
  if(!most || first.length > 1) return 'all';
  const tools = ACCESS.perms[first[0].key].tools, tool = tools && tools.enabled && tools[TOOL_PAGE_TOOL[page]];
  return tool && tool.view && tool.view.on ? first[0].key : 'all'; };
// Every record of the type is theirs to see (nothing to filter).
const recordViewAll = (object) => { if(!ACCESS_ON()) return true; const p = ACCESS.perms[object]; return !!(p && p.enabled && p.view && p.view.on && p.view.scope === 'all'); };
// Records → Pipelines: moving between a pipeline's stages (the record's own pipeline when none is named), and between pipelines.
const stageMoveCan = (object, record, pipelineId) => { if(!ACCESS_ON()) return true; const o = ACCESS.perms[object];
  return !!(o && o.enabled && permissionCovers(moveStagesOf(o, pipelineId || (record && record.pipeline)), object, record, 'edit')); };
const pipelineMoveCan = (object, record) => { if(!ACCESS_ON()) return true; const o = ACCESS.perms[object];
  return !!(o && o.enabled && permissionCovers(movePipelinesOf(o), object, record, 'edit')); };
/* Records → Administrative → Assign <Record> Owner: changing an existing record's owner. The one
   permission that does (2026-12-01, Mohsin — it was Edit, with the owner among Edit's properties):
   the owner row's edit icon, Edit <Record> Owner in the ⋯ menu and the quick action, the owner
   field on an Edit form, Bulk Actions → Edit Properties, an Owner changed activity's Reassign, a
   notification's Reassign and Undo. Apart from Edit — someone may reassign a record they can't
   edit. A collaborator doesn't reassign (no `action`, so permissionCovers leaves them out). */
const ownerChangeCan = (object, record) => { if(!ACCESS_ON()) return true; const o = ACCESS.perms[object];
  return !!(o && o.enabled && permissionCovers(o.assign, object, record)); };
// May they change any record's owner (Bulk Actions offers Owner)?
const ownerChangeAny = (object) => { if(!ACCESS_ON()) return true; const o = ACCESS.perms[object]; return !!(o && o.enabled && o.assign && o.assign.on); };
const propValueCan = (object, record, key) => {
  if(!ACCESS_ON()) return true;
  if(key === 'owner') return ownerChangeCan(object, record);
  if(!recordEditable(object, record)) return false;
  const list = (ACCESS.perms[object] || {}).editProps;
  return !Array.isArray(list) || list.includes(key);
};
// A property's value as a stage: a pipeline / stage property, or the property a pipeline follows (a contact's Types of Contact).
const isStageProperty = (object, p) => !!p && (['Pipeline', 'Pipeline stage'].includes(propertyTypeId(p.type))
  || objectPipelines((ACCESS.data || {}), object).some(pl => pl.source === 'property' && pl.propertyKey === p.key));
// The field may be edited on this record (its edit form, its side panel): its pipeline (Move Between Pipelines), a stage
// (Move Between Pipeline Stages — of the pipeline the property is, or follows), or a property's value.
const fieldEditCan = (object, record, p) => {
  if(!ACCESS_ON() || !record) return true;
  if(!isStageProperty(object, p)) return propValueCan(object, record, p.key);
  if(propertyTypeId(p.type) === 'Pipeline') return pipelineMoveCan(object, record);
  const followed = objectPipelines((ACCESS.data || {}), object).find(pl => pl.source === 'property' && pl.propertyKey === p.key);
  return stageMoveCan(object, record, followed ? followed.id : record.pipeline);
};
// The property is among those whose values may be edited (bulk edit: whatever the record).
const propKeyCan = (object, key) => { if(!ACCESS_ON()) return true; if(key === 'owner') return ownerChangeAny(object);
  const list = (ACCESS.perms[object] || {}).editProps; return !Array.isArray(list) || list.includes(key); };
// Payment Terms on a record (Records → <Object> → Payment Terms), by the record's owner.
const paymentTermsCan = (action, object, record) => {
  if(!ACCESS_ON()) return true;
  const o = ACCESS.perms[object];
  const p = o && o.enabled && o.accounting && o.accounting[action];
  if(!p) return false;
  if(!record || (action === 'create' && !p.scope)) return !!p.on;
  return permissionCovers(p, object, record, action) && toolAssociatedWithin(p, object, record);
};
// May see accounting figures at all (any record): cash KPIs and statistics show only then.
const accountingViewAny = () => !ACCESS_ON() || ADMIN_RECORD_OBJECTS.filter(workspaceHasType).some(o => paymentTermsCan('view', o));
/* Customer Profile Properties — universal, on every record: an answer may be edited (given,
   changed or cleared) when its property is allowed ('all', or '<form>:<field>' in the list). */
const profilePropCan = (formId, fieldId) => { if(!ACCESS_ON()) return true; const l = ACCESS.perms.profileProps; return !Array.isArray(l) || l.includes(`${formId}:${fieldId}`); };
const profilePropsAll = () => !ACCESS_ON() || !Array.isArray(ACCESS.perms.profileProps);
/* View (2026-11-26): an answer shows only where the property may be viewed — ticked under View, or
   under Edit (Edit implies View). Not viewable: left out of the Customer Profile tab, blank in
   Highlights and table columns. */
const profilePropViewCan = (formId, fieldId) => { if(!ACCESS_ON()) return true; const l = ACCESS.perms.profileView;
  return !Array.isArray(l) || l.includes(`${formId}:${fieldId}`) || profilePropCan(formId, fieldId); };
const profileEditAny = () => { if(!ACCESS_ON()) return true; const l = ACCESS.perms.profileProps; return !Array.isArray(l) || l.length > 0; };
// Templates (`kind`: emailTemplates, emailSequences, quoteTemplates, playbooks) and Workflows, by creator.
/* ── Template access (2026-11-26) ── a template keeps `level` ('personal' | 'team' | 'company'),
   `ownerId` and, for a team one, `teamId` (templates.jsx Publish For); to a person it's in one of the
   four sections (templateRowFor): their own, their team's, company-wide, or another user's (another
   team's team templates too). What they may do there: TEMPLATE_SECTIONS above. */
// A template's level, owner and team — one saved before levels is Everyone's (an email template assigned to exactly one team: that team's).
const templateLevelOf = (item) => {
  if(!item) return 'company';
  if(['personal', 'team', 'company'].includes(item.level)) return item.level;
  const a = item.assignedTo;
  return a && (a.teams || []).length === 1 && !(a.users || []).length ? 'team' : 'company';
};
const templateTeamOf = (item) => item && (item.teamId || (item.assignedTo && !item.level && (item.assignedTo.teams || []).length === 1 ? item.assignedTo.teams[0].id : null));
const templateOwnerOf = (item, users = ACCESS.users) => item ? (item.ownerId || userIdOf(creatorOf(item), users && users.length ? users : USER_DIRECTORY) || '') : '';
// Which row of the grid a template is to `user`.
function templateRowFor(item, user){
  const lv = templateLevelOf(item);
  if(lv === 'company') return 'company';
  if(lv === 'team') return user && user.teamId && templateTeamOf(item) === user.teamId ? 'team' : 'others';
  return user && templateOwnerOf(item) === user.id ? 'own' : 'others';
}
/* The Templates pages' tabs (2026-11-27, Mohsin): All, My (published for me), Team (for my team),
   Company-wide (for Everyone) — by Publish For (templateRowFor); a tab shows only while the
   person's permissions let them view or use that kind; others' personal templates only under All. */
const TEMPLATE_SCOPES = [{id:'all', label:'All'}, {id:'own', label:'My'}, {id:'team', label:'Team'}, {id:'company', label:'Company-wide'}];
const templateScopeTabs = (kind, noun) => TEMPLATE_SCOPES.filter(s => s.id === 'all' || templateCan(kind, 'view', null, s.id) || templateCan(kind, 'use', null, s.id))
  .map(s => ({id:s.id, name:`${s.label} ${noun}`}));
const inTemplateScope = (scope, item) => !scope || scope === 'all' || templateRowFor(item, ACCESS.user || null) === scope;
// What applies: the sections as ticked (every tick its own).
const templateSectionsOf = (perms, kind) => templateSectionsClean((savedTemplateOf((perms || {}).templates, kind) || {}).sections);
/* `action`: create, view, use, edit, delete. Without an item: may they on any template of the kind
   (a tab shows; New shows). Create with `row`: may they publish for that row. */
const templateCan = (kind, action, item, row) => {
  if(!ACCESS_ON()) return true;
  // Customer Profile templates: four plain ticks, no levels; anyone may use one (profileTemplateTicksFrom).
  if(kind === 'profileForms') return action === 'use' || !!profileTemplateTicksOf(ACCESS.perms)[action];
  const g = templateSectionsOf(ACCESS.perms, kind);
  if(row) return templateSectionAllows(g[row], row, action);
  if(!item) return TEMPLATE_SECTIONS.some(x => templateSectionAllows(g[x.key], x.key, action) || (x.key === 'others' && templateSectionAllows(g.others, 'others', action, true)));
  const at = templateRowFor(item, ACCESS.user);
  // Someone's personal template that this person made for them (Publish For → Another User).
  const mine = at === 'others' && templateLevelOf(item) === 'personal' && creatorOf(item) === ACCESS.user.name;
  return templateSectionAllows(g[at], at, action, mine);
};
// Everyone who may use it (activated users).
const templateUsersOf = (kind, item, data) => (data.users || []).filter(u => u.status === 'Activated').filter(u => accessAs(u, () => templateCan(kind, 'use', item)));
/* Which section a workflow is to `user`, by its Applies To. */
function workflowRowFor(w, user){
  const list = (w && w.appliesTo) || [];
  if(list.length !== 1) return 'company';
  const [kind, id] = list[0].split(':');
  if(kind === 'team') return user && user.teamId === id ? 'team' : 'others';
  /* Personal = applies to them AND they made it (2026-12-01, decision 12): one an admin aimed at them
     is that admin's "Someone's personal" — they can't switch it off with their own Personal tick. */
  return user && user.id === id && creatorOf(w) === user.name ? 'own' : 'others';
}
const workflowSectionsOf = (perms) => workflowSectionsClean(((perms || {}).workflows || {}).sections);
/* `action`: view, create, edit, delete, revert (`stop` — Turn On / Off — is edit). Without a workflow:
   may they in any section (the Workflows page shows; New shows). */
const workflowCan = (action, w) => {
  if(!ACCESS_ON()) return true;
  const a = action === 'stop' ? 'edit' : action, g = workflowSectionsOf(ACCESS.perms);
  if(!w) return WORKFLOW_SECTIONS.some(x => workflowSectionAllows(g[x.key], x.key, a) || (x.key === 'others' && workflowSectionAllows(g.others, 'others', a, true)));
  const at = workflowRowFor(w, ACCESS.user), mine = at === 'others' && creatorOf(w) === ACCESS.user.name;
  return workflowSectionAllows(g[at], at, a, mine);
};
const workflowById = (id) => (((ACCESS.data || {}).workflows) || []).find(w => w.id === id) || null;
/* Applies To, as the person's permissions allow (2026-11-26): everyone and any team or person with
   Company-wide; else one of — their team (Team), themselves (Personal), another person (Someone's,
   Only Those They Created). `all`: "All people and teams" (nobody chosen) allowed. */
function workflowAppliesOptions(data){
  const users = ((data || {}).users || []).filter(u => u.status === 'Activated'), teams = (data || {}).teams || [];
  if(!ACCESS_ON()) return {all:true, teams:teams.map(t => t.id), users:users.map(u => u.id), many:true};
  const g = workflowSectionsOf(ACCESS.perms), me = ACCESS.user;
  if(g.company.manage) return {all:true, teams:teams.map(t => t.id), users:users.map(u => u.id), many:true};
  return {all:false, many:false, teams: g.team.manage && me.teamId ? [me.teamId] : [],
    users:[...(g.own.all ? [me.id] : []), ...(g.others.createdManage ? users.filter(u => u.id !== me.id).map(u => u.id) : [])]};
}
/* `kept`: the Applies To the workflow already has — an edit that leaves it as it is keeps it, whoever
   it's for (2026-12-01, decision 14). */
const appliesToAllowed = (list, data, kept) => { const o = workflowAppliesOptions(data), l = list || [];
  if(kept && l.slice().sort().join('|') === (kept || []).slice().sort().join('|')) return true;
  if(!l.length) return o.all;
  if(l.length > 1 && !o.many) return false;
  return l.every(v => { const [k, id] = v.split(':'); return k === 'team' ? o.teams.includes(id) : o.users.includes(id); }); };
/* Forms (2026-11-26): Create, View, Edit, Delete — every form alike. Nothing ticked: no Forms page
   (nav.jsx). */
// Import & Export of a record type (its list's Export menu, Settings → Import & Export), 2026-11-26.
const importExportCan = (object) => importCan(object) || exportCan(object);
const formCan = (action) => !ACCESS_ON() || !!((ACCESS.perms.forms || {})[action] || {}).on;
const formsAny = () => ['create', 'view', 'edit', 'delete'].some(formCan);
/* Reports (2026-11-26): per report — View, Download & Export (`export`), Send, Share (Ask Spring for
   reports is Spring → Reports). A report shared with the person shows for them whatever its toggle
   (reports.jsx sharedWithMe). Nothing ticked and nothing shared: no Reports page (nav.jsx). */
// {default, items} → on for this report.
const reportOn = (it, id) => { const x = it || {default:true, items:{}}; return id in (x.items || {}) ? !!x.items[id] : !!x.default; };
const reportCan = (id) => !ACCESS_ON() || reportOn((ACCESS.perms.reports || {}).items, id);
// Download & Export, Send, Share — per report (2026-11-26).
const reportActionCan = (key, id) => !ACCESS_ON() || reportOn(((ACCESS.perms.reports || {}).actions || {})[key], id);
/* Spring: the master switch and the place (none: the master only). No acting user — allowed. */
const springCan = (place) => { if(!ACCESS_ON()) return true; const sp = ACCESS.perms.spring || {};
  return !!(sp.access || {}).on && (!place || !!(sp[place] || {}).on); };
/* Call Reviews (2026-12-18, Mohsin): Spring → Call Reviews has a Type — Their Calls, Their Team
   Calls, All Calls, each wider one holding the narrower — read by who made the call (his answer: a
   review is of the caller): the call's point of contact (an inbound call's too), else whoever logged
   it. `callReviewScope()`: 'own' | 'team' | 'all', null without the permission; `callReviewCan(call)`:
   may the signed-in person see that call's review. Saved permissions without a Type read as All Calls
   (what they could see before). */
const callReviewScope = () => !ACCESS_ON() ? 'all' : springCan('callReviews') ? (((ACCESS.perms.spring || {}).callReviews || {}).scope || 'all') : null;
const callCallerId = (a) => { const name = (a && (a.pointOfContact || (a.source !== 'client' ? (a.by || (a.source === 'you' ? CURRENT_USER.name : null)) : null))) || null;
  return name ? userIdOf(name, ACCESS.users) || null : null; };
function callReviewCan(a){
  const scope = callReviewScope(); if(!scope) return false; if(scope === 'all') return true;
  const me = ACCESS.user, caller = callCallerId(a); if(!me || !caller) return false;
  if(caller === me.id) return true;
  const team = (id) => (ACCESS.users.find(x => x.id === id) || {}).teamId;
  return scope === 'team' && !!me.teamId && team(caller) === me.teamId;
}
const reportsAny = () => !ACCESS_ON() || springCan('reports') || (typeof REPORTS !== 'undefined' && REPORTS.some(r => reportCan(r.id)))
  || (typeof sharedWithMe === 'function' && sharedWithMe(ACCESS.data || {}).length > 0);
// Settings & Administration.
const adminOf = () => ACCESS.perms.admin || {};
// Settings → Records (`obj`: a record type), Properties and Pipelines (per record type), by who created each item.
// Settings & Administration (2026-11-26): a page's switch and its ticks; Records, Properties and Pipelines (per record type) — no Type.
const adminFlag = (section, key) => !ACCESS_ON() || !!((adminOf()[section] || {})[key] || {}).on;
const adminCrudCan = (p, action) => !!p && !!p.enabled && !!(p[action === 'add' ? 'create' : action] || {}).on;
const adminRecordsCan = (action) => !ACCESS_ON() || adminCrudCan(adminOf().records, action);
const adminPropertyCan = (object, action) => !ACCESS_ON() || adminCrudCan((adminOf().properties || {})[object], action);
const pipelineAdminCan = (object, action) => !ACCESS_ON() || adminCrudCan((adminOf().pipelines || {})[object], action);
const profileFormCan = (action, form) => templateCan('profileForms', action, form);
const defaultsCan = () => adminFlag('defaults', 'edit');           // Defaults, task defaults, Office Meetings
const ratesCan = () => adminFlag('defaults', 'rates');             // Exchange Rates
const commissionCan = (action) => adminFlag('commission', action);
const adsCan = (action) => adminFlag('ads', action);
const navOwnCan = () => adminFlag('navigation', 'own');
const navBranchCan = () => adminFlag('navigation', 'branch');
const brandCan = (action) => adminFlag('brand', action);
const settingsHistoryCan = () => adminFlag('history', 'view');
const importHistoryAllCan = () => adminFlag('importExport', 'history');
/* Recently Deleted (2026-12-23, recentlyDeleted.jsx): Restore Deleted Items — Their: items they own
   (a record's owner, or the owner of the record a quote, document or invoice is on; a template's
   owner; else whoever made it) or deleted; Their Team: their team's; All. Of a record type the person
   has. Without `e`: whether the page shows. */
function recentlyDeletedCan(e){
  if(!ACCESS_ON()) return true;
  const p = (adminOf().deleted || {}).restore; if(!p || !p.on) return false;
  if(!e) return true;
  const type = PERMISSION_OBJECTS.some(o => o.key === e.kind) ? e.kind : e.object; if(type && !recordTypeCan(type)) return false;
  if(p.scope === 'all') return true;
  const me = ACCESS.user, whose = [e.ownerId, e.byId].filter(Boolean); if(whose.includes(me.id)) return true;
  return p.scope === 'team' && !!me.teamId && whose.some(id => (ACCESS.users.find(u => u.id === id) || {}).teamId === me.teamId);
}
const teamsCan = (action) => adminFlag('teams', action);
const presetsCan = (action) => adminFlag('presets', action);
const notifPresetCan = (action) => adminFlag('notifications', action);   // create, edit, delete
// Dashboard: a KPI or widget at a level — 'personal', 'team', 'company' (dashboard.jsx).
const dashboardCan = (level, id) => !ACCESS_ON() || dashboardOn(ACCESS.perms.dashboard, level, id);
// The Dashboard and My Day nav items, and what My Day may show (a KPI slot "personal/<id>", a widget id) — 2026-11-26.
const dashNavCan = () => !ACCESS_ON() || !!(ACCESS.perms.dashboardNav || {}).on;
const myDayNavCan = () => !ACCESS_ON() || !!(ACCESS.perms.myDay || {}).on;
const myDayKpiCan = (id) => !ACCESS_ON() || (myDayNavCan() && reportOn(ACCESS.perms.myDay.kpis, id));
const myDayWidgetCan = (id) => !ACCESS_ON() || (myDayNavCan() && reportOn(ACCESS.perms.myDay.widgets, id));
/* Giving permissions (2026-11-17): no one edits their own (a Super Admin may — they hold
   everything already), and no one gives more than they hold: every permission on in `target` is
   on for the giver (`own`), with a Type no wider than theirs. */
const permissionsEditableBy = (target) => !ACCESS_ON() || ACCESS.user.preset === SUPER_ADMIN || !target || target.id !== ACCESS.user.id;
function permissionsWithin(t, own){
  if(t == null || typeof t !== 'object') return true;
  if(Array.isArray(t)) return Array.isArray(own) ? t.every(x => own.includes(x)) : own === 'all';
  if(typeof t.on === 'boolean'){
    if(!t.on) return true;
    if(!own || !own.on) return false;
    if(t.scope && own.scope && PERMISSION_SCOPES.indexOf(t.scope) > PERMISSION_SCOPES.indexOf(own.scope)) return false;
    /* No wider by its Permission Life or + Unassigned either (2026-12-01, the audit): Until Removed
       reaches records they once had; + Unassigned, records with no owner — All covers both. */
    if(own.scope !== 'all' && t.scope !== 'all'){
      if(t.life === 'removed' && own.life !== 'removed') return false;
      if(t.unassigned && !own.unassigned) return false;
      if(t.associated && !own.associated) return false;
    }
    // …and the ticks inside it (a record type's Import & Export, My Day's KPIs and widgets).
    return Object.entries(t).filter(([k]) => !['on', 'scope', 'life', 'unassigned', 'associated', 'linked', 'sameDeal'].includes(k))
      .every(([k, v]) => v === 'all' ? own[k] === 'all' : typeof v === 'boolean' ? !v || own[k] !== false : permissionsWithin(v, own[k]));
  }
  if('default' in t && 'items' in t){
    const ids = [...new Set([...Object.keys(t.items || {}), ...Object.keys((own && own.items) || {})])], on = (n, id) => !!n && (id in (n.items || {}) ? !!n.items[id] : !!n.default);
    return (!t.default || !!(own && own.default)) && ids.every(id => !on(t, id) || on(own, id));
  }
  if(t.enabled === false) return true;   // switched off: it gives nothing
  return Object.entries(t).every(([k, v]) => v === 'all' ? (own || {})[k] === 'all' : typeof v === 'boolean' ? !v || (own || {})[k] !== false : permissionsWithin(v, (own || {})[k]));
}
/* Someone is a Super Admin when they're on that preset AND hold what it holds (2026-12-01, the audit:
   a user left on "Super Admin" with narrower permissions saved is capped like anyone). */
const superAdminHolds = () => { if(!ACCESS_ON() || ACCESS.user.preset !== SUPER_ADMIN) return false;
  const p = ((ACCESS.data && ACCESS.data.presets) || []).find(x => x.name === SUPER_ADMIN);
  return !p || permissionsWithin(normalizePermissions(p.permissions, 'all'), ACCESS.perms); };
const grantCapped = () => ACCESS_ON() && !superAdminHolds();
/* My Day shows Personal figures only, so someone with the Dashboard at the Personal level holds what
   My Day can show and may give it (a Team Lead to their team — 2026-11-26). */
const grantBasis = (own) => (own.myDay || {}).on || !(own.dashboardNav || {}).on || !dashLevelAny(own.dashboard, 'personal') ? own
  : {...own, myDay:{on:true, kpis:{default:true, items:{}}, widgets:{default:true, items:{}}}};
/* Pipelines (2026-12-01): a pipeline permission with nothing saved follows Edit, so giving compares
   what applies — both sides get Move Between Pipelines and every pipeline either has saved filled in. */
const withMovesFilled = (perms, other) => { if(!perms) return perms; const out = {...perms};
  PERMISSION_OBJECTS.forEach(({key}) => { const o = perms[key]; if(!o) return;
    const ids = [...new Set([...Object.keys(o.moveStages || {}), ...Object.keys(((other || {})[key] || {}).moveStages || {})])];
    out[key] = {...o, movePipelines:movePipelinesOf(o), moveStages:Object.fromEntries(ids.map(id => [id, moveStagesOf(o, id)]))}; });
  return out; };
const givenWithin = (perms) => { const own = grantBasis(ACCESS.perms); return permissionsWithin(withMovesFilled(perms, own), withMovesFilled(own, perms)); };
const canGrant = (perms) => !grantCapped() || givenWithin(perms);
// Settings → Goals (goals.jsx): View (the page shows) and Edit (targets can be set).
const goalsCan = (action) => !ACCESS_ON() || !!((adminOf().goals || {})[action] || {}).on;
/* A goal row (2026-11-26): Their Team Goals — their team's target and its members'; All Goals — every
   target, the Company's only with All. */
const goalEditCan = (level, teamId) => { if(!ACCESS_ON()) return true; const p = (adminOf().goals || {}).edit;
  if(!p || !p.on) return false; if(p.scope === 'all') return true;
  return level !== 'company' && !!ACCESS.user.teamId && teamId === ACCESS.user.teamId; };
/* No one edits, deactivates or deletes a user — or changes their permissions or seat — who holds
   more than they do (2026-11-26; as giving permissions — permissionsWithin). Themselves aside. */
const actsOnUser = (u) => !grantCapped() || !u || u.id === ACCESS.user.id || givenWithin(permsOfUser(ACCESS.data, u));
const USER_TARGET_SECTIONS = ['users', 'permissions', 'seats'];
/* Users & Teams: Their Team Users (the user is in the actor's team — a user in no team is reached
   with All Users only) or All Users. */
const userAdminCan = (section, action, target) => {
  if(!ACCESS_ON()) return true;
  const p = ((adminOf()[section] || {})[action]);
  if(!p || !p.on) return false;
  if(target && USER_TARGET_SECTIONS.includes(section) && action !== 'add' && !actsOnUser(target)) return false;
  if(!target || action === 'add' || p.scope === 'all' || !('scope' in p)) return true;
  return !!ACCESS.user.teamId && target.teamId === ACCESS.user.teamId;
};
/* The user profile (2026-12-10, Mohsin): which of a user's properties (Full Name, Country, Language,
   Designation and any added) this person may edit. Someone else's: Edit User (Their Team Users / All
   Users) and its property values; their own: Edit Own Profile and its property values — All
   Properties, or the ones ticked. */
const editPropsCover = (p, key) => !!p && !!p.on && (!Array.isArray(p.editProps) || p.editProps.includes(key));
const userPropEditCan = (target, key) => {
  if(!ACCESS_ON()) return true;
  const u = adminOf().users || {};
  if(target && ACCESS.user && target.id === ACCESS.user.id) return editPropsCover(u.editOwn, key);
  return userAdminCan('users', 'edit', target) && editPropsCover(u.edit, key);
};
/* The Migration presets' profile ticks (2026-12-10, Mohsin: "a sales professional and case manager would
   only be able to edit their country and language, and they won't be able to even edit their full name"):
   Edit Own Profile — Sales Professional and Case Manager their Country and Language; Team Lead SP, Head
   SP, Head CM and Compliance their Full Name, Country and Language; Super Admin every property; Visitor
   none. Edit User keeps its tick, with All Properties. Once (app.jsx `profileTicks`), the presets and
   everyone on them; migrationPresets.js carries them. */
const PROFILE_PRESET_TICKS = {'pp-super-admin':'all', 'pp-sales-pro':['country', 'language'], 'pp-case-manager':['country', 'language'],
  'pp-team-lead':['name', 'country', 'language'], 'pp-head-sp':['name', 'country', 'language'], 'pp-head-cm':['name', 'country', 'language'],
  'pp-compliance':['name', 'country', 'language'], 'pp-viewer':null};
const withProfileTicks = (perms, ticks) => { const a = (perms && perms.admin) || {}, u = a.users || {};
  return {...perms, admin:{...a, users:{...u, edit:{...(u.edit || {}), editProps:(u.edit || {}).editProps || 'all'},
    editOwn: ticks == null ? {on:false, editProps:'all'} : {on:true, editProps:ticks === 'all' ? 'all' : [...ticks]}}}}; };
/* Call Reviews' Type by role (2026-12-18; my reading of the presets' own reach, not confirmed):
   Sales Professional and Case Manager their own calls, Team Lead SP their team's, the heads,
   Compliance and Super Admin every call; Visitor has no Spring. Once (app.jsx `callReviewScopes`),
   the presets and everyone on them, in the sample CRM. */
const CALL_REVIEW_PRESET_SCOPES = {'pp-sales-pro':'own', 'pp-case-manager':'own', 'pp-team-lead':'team', 'pp-head-sp':'all', 'pp-head-cm':'all', 'pp-compliance':'all', 'pp-super-admin':'all'};
const withCallReviewScope = (perms, scope) => { const sp = (perms && perms.spring) || {};
  return sp.callReviews && sp.callReviews.on === false ? perms : {...perms, spring:{...sp, callReviews:{...(sp.callReviews || {}), on:true, scope}}}; };
function withCallReviewPresetScopes(people){
  const byName = {};
  const presets = (people.presets || []).map(p => { if(!(p.id in CALL_REVIEW_PRESET_SCOPES)) return p; byName[p.name] = CALL_REVIEW_PRESET_SCOPES[p.id]; return {...p, permissions:withCallReviewScope(p.permissions, byName[p.name])}; });
  return {...people, presets, users:(people.users || []).map(u => u.preset in byName ? {...u, permissions:withCallReviewScope(u.permissions, byName[u.preset])} : u)};
}
/* The Team Lead SP holds what its Sales Professionals hold (2026-12-25): their Teams and Brand ticks
   weren't the lead's, so Edit Permissions — Their Team Users — reached no one (`actsOnUser`).
   Once (app.jsx `leadHoldsTeam`), the preset and everyone on it; migrationPresets.js carries them. */
function withLeadHoldsTeam(people){
  const lead = (people.presets || []).find(p => p.id === 'pp-team-lead'); if(!lead) return people;
  const sales = (((people.presets || []).find(p => p.id === 'pp-sales-pro') || {}).permissions || {}).admin || {};
  const plus = (mine, theirs) => ({...(mine || {}), ...Object.fromEntries(Object.entries(theirs || {}).filter(([, t]) => t && t.on))});
  const add = (perms) => { const a = (perms || {}).admin || {}; return {...perms, admin:{...a, teams:plus(a.teams, sales.teams), brand:plus(a.brand, sales.brand)}}; };
  return {...people, presets:people.presets.map(p => p === lead ? {...p, permissions:add(p.permissions)} : p),
    users:(people.users || []).map(u => u.preset === lead.name ? {...u, permissions:add(u.permissions)} : u)};
}
/* Salespeople and their Team Lead don't edit the company logo or letterhead (Mohsin, 2026-12-25): once
   (app.jsx `salesBrandOff`), both presets and everyone on them; migrationPresets.js has them off. */
function withSalesBrandOff(people){
  const on = (people.presets || []).filter(p => ['pp-sales-pro', 'pp-team-lead'].includes(p.id)), names = on.map(p => p.name);
  const off = (perms) => { const a = (perms || {}).admin; return a && a.brand ? {...perms, admin:{...a, brand:{...a.brand, logo:{on:false}, letterhead:{on:false}}}} : perms; };
  return {...people, presets:(people.presets || []).map(p => on.includes(p) ? {...p, permissions:off(p.permissions)} : p),
    users:(people.users || []).map(u => names.includes(u.preset) ? {...u, permissions:off(u.permissions)} : u)};
}
/* Quotes are made on Deals (Mohsin, 2026-12-29): Tools → Quotes → Create off for Leads and Customers, once
   (app.jsx `quotesOnDeals`), on every preset and user of the sample CRM; migrationPresets.js has it off. It
   stays a permission: ticked again for a record type, quotes can be made there. */
function withQuotesOnDeals(people){
  const off = (perms) => perms && ['contacts', 'customers'].reduce((p, o) => { const r = p[o], q = r && r.tools && r.tools.quotes; return q ? {...p, [o]:{...r, tools:{...r.tools, quotes:{...q, create:{...(q.create || {}), on:false}}}}} : p; }, perms);
  return {...people, presets:(people.presets || []).map(p => ({...p, permissions:off(p.permissions)})), users:(people.users || []).map(u => ({...u, permissions:off(u.permissions)}))};
}
/* WhatsApp by role (Mohsin, 2026-12-31): sales see what was written while the client was a lead or a deal,
   case managers what was written since they're a customer — neither the other's, on their own clients too.
   Tools → WhatsApp off for Customers on the Sales Professional preset, for Leads and Deals on the Case
   Manager's, with everyone on them: once (app.jsx `whatsappSides`); migrationPresets.js carries it. */
const WHATSAPP_OFF = {'pp-sales-pro':['customers'], 'pp-case-manager':['contacts', 'deals']};
function withWhatsAppSides(people){
  const byName = Object.fromEntries((people.presets || []).filter(p => WHATSAPP_OFF[p.id]).map(p => [p.name, WHATSAPP_OFF[p.id]]));
  const off = (perms, types) => perms && types.reduce((p, o) => { const r = p[o], t = r && r.tools; if(!t) return p; const cur = t.whatsapp || t.emails || {};
    return {...p, [o]:{...r, tools:{...t, whatsapp:{create:{...(cur.create || {}), on:false}, view:{...(cur.view || {}), on:false}}}}}; }, perms);
  return {...people, presets:(people.presets || []).map(p => WHATSAPP_OFF[p.id] ? {...p, permissions:off(p.permissions, WHATSAPP_OFF[p.id])} : p),
    users:(people.users || []).map(u => byName[u.preset] ? {...u, permissions:off(u.permissions, byName[u.preset])} : u)};
}
/* A record type whose WhatsApp messages the person may see at all, and whether that reaches past their own records. */
const whatsAppView = (object) => { const o = ACCESS.perms && ACCESS.perms[object], t = o && o.enabled && o.tools; return t && t.enabled !== false && t.whatsapp && t.whatsapp.view && t.whatsapp.view.on ? t.whatsapp.view : null; };
const whatsAppTypeCan = (object) => !ACCESS_ON() || (recordTypeCan(object) && !!whatsAppView(object));
const whatsAppWide = (object) => !ACCESS_ON() || (whatsAppView(object) || {scope:'own'}).scope !== 'own';
function withProfilePresetTicks(people){
  const byName = {};
  const presets = (people.presets || []).map(p => { if(!(p.id in PROFILE_PRESET_TICKS)) return p; byName[p.name] = PROFILE_PRESET_TICKS[p.id]; return {...p, permissions:withProfileTicks(p.permissions, byName[p.name])}; });
  return {...people, presets, users:(people.users || []).map(u => u.preset in byName ? {...u, permissions:withProfileTicks(u.permissions, byName[u.preset])} : u)};
}
const userPropKeys = (data) => ((data && data.properties) || []).filter(p => p.objectId === 'users' && !p.archived).map(p => p.key);
const userPropEditAny = (data, target) => userPropKeys(data).some(k => userPropEditCan(target, k));
// Changing a user's team: Edit User with All Users (2026-11-26).
const userTeamChangeCan = (u) => userAdminCan('users', 'edit', u) && (!ACCESS_ON() || (((adminOf().users || {}).edit) || {}).scope === 'all');
/* What a user would hold with a seat, their saved permissions uncapped (2026-12-01, the audit): a
   deactivated or seatless user holds nothing now, but reactivating them or giving them a seat brings
   it all back — so that is what's compared. */
const actsOnUserSaved = (u) => !grantCapped() || !u || u.id === ACCESS.user.id || givenWithin(normalizePermissions(u.permissions, levelOfPreset(u.preset)));
// A user's seat (given, changed, taken): Assign Seats and Edit Permissions, both for that user — and they may give what the user would then hold.
const seatChangeCan = (u) => userAdminCan('seats', 'assign', u) && userAdminCan('permissions', 'edit', u) && actsOnUserSaved(u);
// Reactivate User: its own tick (Their Team / All Users), and only someone who could give what the user holds (2026-12-01, decision 19).
const reactivateCan = (u) => userAdminCan('users', 'reactivate', u) && actsOnUserSaved(u);
/* Who may be picked as a record's owner, an Office Host, a task's assignee or a hand-over target: an
   activated user who holds a seat (2026-12-01, decision 20); someone without one keeps what they own. */
const assignableUsers = (users, data) => { const seats = ((data || ACCESS.data || {}).seats) || [];
  return (users || []).filter(u => u.status === 'Activated' && (!seats.length || !!seatOfUser(seats, u.id))); };
/* The Users tab lists everyone only for someone with All Users on one of its ticks; with Their Team
   Users on all of them, their team and themselves (2026-12-01, decision 18). */
const usersListAll = () => { if(!ACCESS_ON()) return true; const a = adminOf();
  return [['users', 'edit'], ['users', 'deactivate'], ['users', 'reactivate'], ['users', 'delete'], ['permissions', 'edit'], ['seats', 'assign'], ['notifications', 'assign']]
    .some(([s, k]) => { const p = (a[s] || {})[k]; return p && p.on && (p.scope === 'all' || !('scope' in p)); }) || !!(((a.users || {}).add || {}).on && !ACCESS.user.teamId)
    || !!((a.users || {}).actAs || {}).on; };   // Act As: anyone they may act as (2026-12-01)
/* Handing over a leaver's work (Deactivate / Delete User) moves their records' owners: Assign Owner on
   every record type, without an acceptance (2026-12-01, decision 17). */
const handOverCan = () => !ACCESS_ON() || PERMISSION_OBJECTS.every(({key}) => ownerChangeAny(key));
// A pending invite: resent or cancelled by whoever sent it, or with Delete User for All Users.
const inviteCan = (u) => !ACCESS_ON() || (userAdminCan('users', 'add') && !!u && u.invitedBy === ACCESS.user.id)
  || (userAdminCan('users', 'delete', u) && (((adminOf().users || {}).delete) || {}).scope === 'all');
// Import & Export of a record type: Import and Export, each its own tick under the switch.
// Import creates records: its own tick AND Records → Create on that type (2026-12-01, decision 22).
const importCan = (object) => { if(!ACCESS_ON()) return true; const o = ACCESS.perms[object]; return !!(o && o.enabled && o.create && o.create.on && o.importExport && o.importExport.on && o.importExport.import !== false); };
const exportCan = (object) => { if(!ACCESS_ON()) return true; const o = ACCESS.perms[object]; return !!(o && o.enabled && o.importExport && o.importExport.on && o.importExport.export !== false); };

// Which tool an activity belongs to (owner changes and workflow entries aren't tools; emails are, since 2026-12-01).
const ACTIVITY_TOOL = {call:'callLogs', callChange:'callLogs', meeting:'meetings', note:'notes', task:'tasks', file:'files', fileChange:'files', quote:'quotes', document:'documents', email:'emails', invoice:'invoices', whatsapp:'whatsapp'};
/* A payment's row ("Payment received · AED 4,500") is money: it shows with Accounting → View Payment
   Plans on the record (2026-12-01, the audit); an invoice's, with Tools → Invoices → View. */
const activityVisible = (object, record, a) => { if(a.type === 'payment') return paymentTermsCan('view', object, record);
  const t = ACTIVITY_TOOL[a.type]; return !t || toolCan(object, record, t, 'view'); };
const visibleActivities = (object, record, acts) => ACCESS.user ? (acts || []).filter(a => activityVisible(object, record, a)) : (acts || []);
const activityCan = (object, record, a, action) => { const t = ACTIVITY_TOOL[a.type]; return !t || toolCan(object, record, t, action); };
// Adding from an activity tab / quick action: the tool each creates.
const ADD_TOOL = {'Note':'notes', 'Call':'calls', 'Log Call':'callLogs', 'Schedule Meeting':'meetings', 'Log Meeting':'meetings', 'Request Office Meeting':'meetings', 'Support Note':'notes', 'Task':'tasks',
  call:'calls', task:'tasks', note:'notes', meeting:'meetings', 'Meeting':'meetings', 'Create task':'tasks', 'Add note':'notes', file:'files', quote:'quotes', document:'documents',
  // Emails (2026-12-01, decision 3): sending, logging and bulk Email / Enroll in Email Sequence.
  email:'emails', 'Email':'emails', 'Log Email':'emails', 'Send Email':'emails', 'Enroll':'emails', 'WhatsApp':'whatsapp'};
/* A task's assignee works their own task — Start, Put on Hold, Resume, Complete, drag on the board —
   whatever Tasks → Edit says (2026-12-01, decision 9). Editing its details still follows Tasks → Edit. */
const taskAssignedToMe = (a) => !!a && a.type === 'task' && !!ACCESS.user && [ACCESS.user.name, ACCESS.user.id].includes(a.assignee);
const taskStatusCan = (object, record, a) => taskAssignedToMe(a) || activityCan(object, record, a, 'edit');
/* Records → Administrative → Create Associated Record (2026-12-01, decision 1 — Mohsin: "the ability to
   create a deal from a lead, by their one-to-many relation"): creating an associated record FROM a
   record — Create Deal on a lead, Create Customer on a deal … — within the association's limits. That
   tick covering the record is enough; the new record type's own Create governs "+ New" only. */
const associatedCreateCan = (object, record) => { if(!ACCESS_ON()) return true; const o = ACCESS.perms[object];
  return !!(o && o.enabled && o.createAssociated && (record ? permissionCovers(o.createAssociated, object, record) : o.createAssociated.on)); };
const canAdd = (object, record, what) => { const t = ADD_TOOL[what]; return !t || toolCan(object, record, t, 'create'); };
// …on some record type at all (a Tools page's "+ New …", before a record is picked — 2026-12-01).
const canAddAny = (what) => !ACCESS_ON() || PERMISSION_OBJECTS.some(({key}) => canAddType(key, what));
// …on one record type at all.
const canAddType = (object, what) => { const t = ADD_TOOL[what]; if(!t || !ACCESS_ON()) return true; const p = ACCESS.perms[object];
  return !!(p && p.enabled && p.tools && p.tools.enabled && p.tools[t] && p.tools[t].create && p.tools[t].create.on); };

/* Sample users — the CRM's team (the contact owners) from the Figma rows, the signed-in user,
   and a few more. The former Core and Sales Professional holders are all on Full Seats now;
   what each can do comes from their preset. */
const SAMPLE_USERS = () => {
  const u = (name, seat, team, preset, status, lastActive, created) => ({
    id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name,
    email: `${name.toLowerCase().replace(/ bin /, '.bin').replace(/\s+/g, '.')}@hof-global.com`,
    seat, team, preset, access: preset === SUPER_ADMIN ? 'all' : 'manual',
    status, lastActive, created, permissions: DEFAULT_CONTACT_PERMISSIONS(),
  });
  return [
    u('Waleed bin Zaman', 'Full Seat', 'Sales Team Global - Waleed',    SUPER_ADMIN,          'Activated',   'Oct 2, 2026, 9:05 AM',  'Aug 1, 2026'),
    u('Abdullah Saith',   'Full Seat', 'Case Manager',                  SUPER_ADMIN,          'Activated',   'Sep 7, 2026, 4:40 PM',  'Sep 7, 2026'),
    u('Hamza Siddiqui',   'Full Seat', 'Sales Team Global - Hamza',     'Admin',              'Activated',   'Oct 1, 2026, 6:10 PM',  'Aug 3, 2026'),
    u('Abeera Rahim',     'Full Seat', 'Compliance Team',               'Compliance',         'Activated',   'Sep 5, 2026, 1:40 PM',  'Sep 5, 2026'),
    u('Aaliyah Khan',     'View Seat', "Khurram's Team",                'Viewer',             'Activated',   'Sep 8, 2026, 10:30 AM', 'Sep 6, 2026'),
    u('Ali Noor',         'Full Seat', 'Lady Warriors - Jully',         'Team Lead',          'Activated',   'Sep 9, 2026, 2:15 PM',  'Sep 8, 2026'),
    u('Anaya Malik',      'Full Seat', "Mingle Masters - Wahab's Team", 'Sales Professional', 'Activated',   'Sep 10, 2026, 8:45 AM', 'Sep 9, 2026'),
    u('Aamir Shah',       'View Seat', 'Paterica Team',                 'Viewer',             'Activated',   'Sep 11, 2026, 4:00 PM', 'Sep 10, 2026'),
    u('Arwa Zafar',       'Full Seat', 'Sales Team Global - Hamza',     'Sales Professional', 'Activated',   'Sep 12, 2026, 11:20 AM','Sep 11, 2026'),
    u('Asim Ali',         'Full Seat', 'Sales Team Global - Waleed',    'Sales Professional', 'Activated',   'Sep 13, 2026, 3:50 PM', 'Sep 12, 2026'),
    u('Ayesha Bhat',      'Full Seat', "Spartans - Rahul's",            'Petition Writer',    'Activated',   'Sep 14, 2026, 9:00 AM', 'Sep 13, 2026'),
    u('Ahsan Iqbal',      'Full Seat', "Spartans - Rahul's",            'Case Manager',       'Activated',   null, 'Sep 28, 2026'),
    u('Hira Javed',       'Full Seat', 'Compliance Team',               'Compliance',         'Activated',   null, 'Sep 30, 2026'),
    u('Usman Tariq',      'View Seat', 'Paterica Team',                 'Viewer',             'Deactivated', null, 'Sep 25, 2026'),
    u('Sana Mirza',       'Full Seat', 'Case Manager',                  'Case Manager',       'Deactivated', 'Aug 20, 2026, 5:30 PM', 'Jun 3, 2026'),
    u('Bilal Ahmed',      'Full Seat', 'Sales Team Global - Hamza',     'Sales Professional', 'Deactivated', 'Jul 14, 2026, 12:10 PM', 'May 12, 2026'),
  ];
};

/* Sample teams — one per team lead; members spread across them. */
const SAMPLE_TEAMS = [
  {id:'team-waleed',   name:"Waleed's Team",   leadId:'waleed-bin-zaman', members:['asim-ali', 'abeera-rahim', 'ahsan-iqbal']},
  {id:'team-abdullah', name:"Abdullah's Team", leadId:'abdullah-saith',   members:['aaliyah-khan', 'hira-javed', 'sana-mirza']},
  {id:'team-ali',      name:"Ali's Team",      leadId:'ali-noor',         members:['anaya-malik', 'aamir-shah', 'usman-tariq']},
  {id:'team-hamza',    name:"Hamza's Team",    leadId:'hamza-siddiqui',   members:['arwa-zafar', 'ayesha-bhat', 'bilal-ahmed']},
];

/* Permission presets — a named, saved permission matrix for one seat type. The predefined
   presets below are starting points; their matrices can be edited (Permission Presets → Edit
   preset). Only the Contacts matrix is defined, so that's all a preset holds for now; Case and
   Petition permissions (Case Manager, Petition Writer, Compliance) are not defined yet. */
const ALL_CONTACTS = 'all', TEAM_CONTACTS = 'team';
// A preset's matrix: Contacts as given; Deals mirror them. `future` → Until the <record> Is Removed.
const presetMatrix = ({create, view, edit = null, del = null, merge = null, future = false, assign = false, createAssociated = false, level = 'view'}) =>
  permissionMatrix(objectPermissions({create, view, edit, del, merge, assign: assign ? 'all' : null, createAssociated: createAssociated ? 'all' : null, life: future ? 'removed' : 'reassigned'}), level);
/* The Sales Professional (2026-11-17): sees every record, works their own — Edit, Merge and Create
   Associated Record on Their records; no Delete, no Assign Owner. A record's tools follow (what's
   on their own records can be deleted), and its money — Payment Plans and Invoices — is their own
   records' only. Dashboard: the Personal level.
   Since 2026-11-23 (Mohsin: "I cannot see all calls as an employee") its activity tools — Call
   Logs, Meetings, Notes, Tasks — are viewed on Their Team's records only: the Tools pages' switch
   offers My and My Team, and another team's record shows them none of these. */
const ownScope = () => scopedPermission(true, 'own'), teamScope = () => scopedPermission(true, 'team');
const TEAM_VIEW_TOOLS = ['callLogs', 'meetings', 'notes', 'tasks'];
const salesProfessionalMatrix = () => normalizePermissions({
  contacts:{...objectPermissions({create:true, view:'all', edit:'own', merge:'own', createAssociated:'own'}),
    tools:{...Object.fromEntries(PERMISSION_TOOLS.filter(t => !t.createOnly && !t.viewCreate).map(t => [t.key, {...(TEAM_VIEW_TOOLS.includes(t.key) ? {view:teamScope()} : {}), delete:ownScope()}])), invoices:{view:ownScope(), edit:ownScope(), delete:ownScope()}},
    accounting:{create:{on:true}, view:ownScope(), edit:ownScope(), delete:ownScope()}},
  dashboard:dashboardLevels(true, false, false)});
/* The Team Lead (2026-11-17): sees every record (never less than their team does), works Their
   Team's — Edit, Delete, Merge, Assign Owner, Create Associated Record; Payment Plans and Invoices
   are Their Team's; gives their team its permissions (Permission Management → Their Team Users).
   Dashboard: Personal and Team, and the Company Target. */
const teamLeadMatrix = () => normalizePermissions({
  contacts:{...objectPermissions({create:true, view:'all', edit:'team', del:'team', merge:'team', assign:'team', createAssociated:'team'}),
    tools:{invoices:{view:teamScope(), edit:teamScope(), delete:teamScope()}},
    accounting:{create:{on:true}, view:teamScope(), edit:teamScope(), delete:teamScope()}},
  admin:{permissions:{edit:teamScope(), assign:teamScope()}, notifications:{assign:teamScope()}},
  dashboard:dashboardLevels(true, true, false, {company:{goalCompany:true}})});
const DEFAULT_PRESETS = () => [
  {id:'pp-super-admin',  name:SUPER_ADMIN,          seat:'Full Seat', permissions:presetMatrix({create:true, view:ALL_CONTACTS, edit:ALL_CONTACTS, del:ALL_CONTACTS, merge:ALL_CONTACTS, future:true, assign:true, createAssociated:true, level:'all'})},
  {id:'pp-admin',        name:'Admin',              seat:'Full Seat', permissions:presetMatrix({create:true, view:ALL_CONTACTS, edit:ALL_CONTACTS, del:ALL_CONTACTS, merge:ALL_CONTACTS, future:true, createAssociated:true, level:'admin'})},
  {id:'pp-team-lead',    name:'Team Lead',          seat:'Full Seat', permissions:teamLeadMatrix()},
  {id:'pp-sales-pro',    name:'Sales Professional', seat:'Full Seat', permissions:salesProfessionalMatrix()},
  {id:'pp-case-manager', name:'Case Manager',       seat:'Full Seat', permissions:presetMatrix({create:true, view:TEAM_CONTACTS, edit:TEAM_CONTACTS, del:TEAM_CONTACTS})},
  {id:'pp-petition',     name:'Petition Writer',    seat:'Full Seat', permissions:presetMatrix({create:false, view:TEAM_CONTACTS})},
  {id:'pp-compliance',   name:'Compliance',         seat:'Full Seat', permissions:presetMatrix({create:false, view:ALL_CONTACTS})},
  {id:'pp-viewer',       name:'Viewer',             seat:'View Seat', permissions:presetMatrix({create:false, view:ALL_CONTACTS})},
];

/* A CRM saved before 2026-11-23: the Sales Professional preset, and everyone on it, views the
   activity tools on Their Team's records (once — `salesProTools`, app.jsx). Only those cells
   change; whatever else was set on the preset or the person stays. */
const withTeamViewTools = (permissions) => { if(!permissions) return permissions;
  const next = {...permissions};
  ['contacts', 'deals', 'customers'].forEach(o => { const p = next[o]; if(!p || !p.tools) return;
    next[o] = {...p, tools:{...p.tools, ...Object.fromEntries(TEAM_VIEW_TOOLS.filter(k => p.tools[k]).map(k => [k, {...p.tools[k], view:teamScope()}]))}}; });
  return next; };
/* Each tool's and Payment Plans' View has its own View Associated Records (2026-12-10, Mohsin); before,
   they followed the record type's. A CRM saved before takes it once (`toolAssociated`, app.jsx) where
   they followed it — the record type's View with View Associated Records, or All — so no one sees
   less; it can then be unticked tool by tool. */
const withToolAssociated = (permissions) => { if(!permissions) return permissions;
  const next = {...permissions}, tick = (p) => p && p.on && p.scope !== 'all' ? {...p, associated:true} : p;
  ADMIN_RECORD_OBJECTS.forEach(o => { const p = next[o]; if(!p || !p.view || !p.view.on || !(p.view.scope === 'all' || p.view.associated)) return;
    next[o] = {...p,
      ...(p.tools ? {tools:Object.fromEntries(Object.entries(p.tools).map(([k, g]) => [k, g && typeof g === 'object' && g.view ? {...g, view:tick(g.view)} : g]))} : {}),
      ...(p.accounting && p.accounting.view ? {accounting:{...p.accounting, view:tick(p.accounting.view)}} : {})}; });
  return next; };
/* The Team Lead and Sales Professional presets as defined on 2026-11-17, in a CRM saved before
   (once — `presetDefaults`, app.jsx): the preset's own matrix; its users keep theirs. */
const PRESET_DEFAULTS_VERSION = 1;
const withPresetDefaults = (presets) => { const now = DEFAULT_PRESETS();
  return (presets || []).map(p => ['pp-team-lead', 'pp-sales-pro'].includes(p.id) ? {...p, permissions:(now.find(x => x.id === p.id) || p).permissions} : p); };

/* Employees — stand-in for HRMS (the prototype has no HRMS module yet): everyone already a user,
   plus employees who aren't users yet. Users are added only from here (Add User). */
const PEOPLE_NOT_USERS = [
  ['Zara Hussain', 'Operations'], ['Omar Farooq', 'Finance'], ['Nadia Karim', 'Case Management'],
  ['Faisal Mehmood', 'Marketing'], ['Mehreen Ali', 'Sales'], ['Kamran Akhtar', 'Case Management'],
];
const personEmail = (name) => `${name.toLowerCase().replace(/ bin /, '.bin').replace(/\s+/g, '.')}@hof-global.com`;

/* People data for Settings: users (team by id), teams, seats (built from who holds what) and
   presets. Deactivated users hold no seat. */
const SAMPLE_PEOPLE_DATA = () => {
  const raw = SAMPLE_USERS();
  const teamOf = (uid) => (SAMPLE_TEAMS.find(t => t.leadId === uid || t.members.includes(uid)) || {}).id || null;
  const presets = DEFAULT_PRESETS();
  // Each user starts on their preset's permission matrix (a copy of it).
  const matrixOf = (name) => { const p = presets.find(x => x.name === name); return p ? JSON.parse(JSON.stringify(p.permissions)) : DEFAULT_CONTACT_PERMISSIONS(); };   // {contacts, deals}
  const users = raw.map(({seat, team, ...u}) => ({...u, teamId:teamOf(u.id), permissions:matrixOf(u.preset)}));
  const seats = [];
  SEAT_TYPES.forEach(st => {
    const holders = raw.filter(u => u.seat === st.key && SEAT_HOLDING_STATUSES.includes(u.status));
    const count = st.total == null ? holders.length : st.total;
    for(let i = 0; i < count; i++) seats.push({id:`${SEAT_PREFIX[st.key]}${i + 1}`, type:st.key, assigneeId: holders[i] ? holders[i].id : null});
  });
  const people = [
    ...users.map(u => ({id:`p-${u.id}`, name:u.name, email:u.email})),
    ...PEOPLE_NOT_USERS.map(([name, department]) => ({id:`p-${name.toLowerCase().replace(/\s+/g, '-')}`, name, email:personEmail(name), department})),
  ];
  return {users, seats, teams:SAMPLE_TEAMS.map(({members, ...t}) => t), presets, people};
};

/* ── Workspace members (mocked email sign-in, workspaces.jsx) ── the person signed in, as a user
   of the open workspace. Someone not yet in its Users joins as an activated user on a Full Seat;
   `preset` is their Permission Preset (Super Admin for whoever starts a workspace). */
const nameFromEmail = (email) => String(email || '').split('@')[0].split(/[._-]+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
function memberFromSession(session, presets, preset = SUPER_ADMIN){
  const name = session.name || nameFromEmail(session.email);
  const p = (presets || []).find(x => x.name === preset);
  return {id: name.toLowerCase().replace(/[^a-z]+/g, '-') || 'user', name, email:session.email, preset, access: preset === SUPER_ADMIN ? 'all' : 'manual',
    status:'Activated', lastActive:null, created:new Date().toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'}), teamId:null,
    permissions: p ? JSON.parse(JSON.stringify(p.permissions)) : DEFAULT_CONTACT_PERMISSIONS()};
}
/* The signed-in person is in `people`'s Users; added when they aren't — and among the employees,
   unless already one (in their own People instance). Their ID is their Organization ID.
   For now (EVERYONE_SUPER_ADMIN, workspaces.jsx — decided 2026-11-16) whoever signs in joins as a
   Super Admin on a Full Seat: a free one, else one more than the count. Someone who joined before
   that and was never set up (no seat, no preset) gets the same the next time they open it; a
   user an administrator has set up keeps their seat and preset.
   Without it: whoever starts an empty CRM instance is its Super Admin on a Full Seat; anyone else
   opening it joins as a member with no preset and no seat (so no access) until an administrator
   sets them up. */
function withSessionMember(people, session, preset = SUPER_ADMIN){
  if(!session || !session.email) return people;
  // An ERP Admin is never one of a branch's Users (workspaces.jsx ERP_ADMIN).
  if(typeof isErpAdminEmail === 'function' && isErpAdminEmail(session.email)) return people;
  const email = session.email.toLowerCase();
  const everyone = typeof EVERYONE_SUPER_ADMIN !== 'undefined' && EVERYONE_SUPER_ADMIN;
  // A Full Seat for `uid`: a free one, else (`extra`) one more than the count.
  const fullSeat = (seats, uid, extra) => { const free = seats.findIndex(st => st.type === 'Full Seat' && !st.assigneeId);
    return free >= 0 ? seats.map((st, i) => i === free ? {...st, assigneeId:uid} : st)
      : extra ? [...seats, {id:`${SEAT_PREFIX['Full Seat']}${Math.max(0, ...seats.filter(st => st.type === 'Full Seat').map(st => seatNo(st.id))) + 1}`, type:'Full Seat', assigneeId:uid}] : seats; };
  let me = people.users.find(u => String(u.email || '').toLowerCase() === email);
  // An invited user signing in for the first time accepts the invite: Activated.
  if(me && me.status === 'Pending'){ const joined = {...me, status:'Activated', acceptedAt:new Date().toISOString()};
    people = {...people, users:people.users.map(u => u === me ? joined : u)}; me = joined; }
  if(me){
    if(!everyone || me.preset || me.status === 'Deactivated' || seatOfUser(people.seats, me.id)) return people;
    const full = memberFromSession(session, people.presets, SUPER_ADMIN);
    return {...people, users:people.users.map(u => u === me ? {...u, preset:full.preset, access:full.access, permissions:full.permissions} : u), seats:fullSeat(people.seats, me.id, true)};
  }
  const starter = !people.users.length, org = typeof orgUserByEmail === 'function' ? orgUserByEmail(email) : null;
  let u = starter || everyone ? memberFromSession(session, people.presets, starter ? preset : SUPER_ADMIN)
    : {...memberFromSession(session, people.presets, ''), access:'manual', permissions:normalizePermissions(DEFAULT_CONTACT_PERMISSIONS(), levelOfPreset(''))};
  if(org && org.id) u = {...u, id:org.id};
  if(people.users.some(x => x.id === u.id)) u = {...u, id:`${u.id}-${Date.now().toString(36)}`};
  // The starter takes a free Full Seat (none is made beyond the seats there are).
  const seats = starter || everyone ? fullSeat(people.seats, u.id, everyone) : people.seats;
  const employees = people.people || [], employee = employees.some(p => String(p.email || '').toLowerCase() === email) ? employees
    : [...employees, {id:`p-${u.id}`, name:u.name, email:u.email, ...(org && org.peopleId ? {peopleId:org.peopleId} : {})}];
  return {...people, users:[...people.users, u], seats, people:employee};
}
/* ── Personas ── for testing only (2026-11-17): the header's Persona Switcher (app.jsx) signs in
   as one of three sample users, so a feature can be tried as each of them — Waleed, the Manager
   (Super Admin); Ali (Ali Noor), a Team Lead; Mustafa, an Employee (Sales Professional) on Ali's
   team. What each sees and may do is their own seat and Permission Preset. Mustafa is mocked
   into the sample CRM once (`mockPersonas`), with a Full Seat; Ali is given the Team Lead preset
   then, if he isn't on it. Version 2 (the two presets redefined, 2026-11-17): the sample users on
   the Team Lead or Sales Professional preset take its matrix as it is now. */
/* Two employees since 2026-12-23 (Mohsin): the Sales Professional (Mustafa) and the Case Manager (Ahsan
   Iqbal, with sample cases of their own — myCases.jsx myCasesSamples). `short`: on the header's button;
   `page`: where switching to them opens (else the page that was open). */
/* Every role since 2026-12-23 (Mohsin: "the same persona switchers … see the different personas"), each
   opening on its own dashboard: Omar and Nadia are sample users added for it (roleWidgets.jsx withRolePersonas). */
const PERSONAS = [{id:'waleed-bin-zaman', role:'Super Admin', name:'Waleed', page:'dashboard'}, {id:'omar-siddiq', role:'Head of Sales', name:'Omar', page:'dashboard'}, {id:'ali-noor', role:'Team Lead', name:'Ali', page:'dashboard'},
  {id:'mustafa', role:'Sales Professional', name:'Mustafa', page:'myDay'}, {id:'nadia-hussain', role:'Head of Cases', name:'Nadia', page:'dashboard'}, {id:'ahsan-iqbal', role:'Case Manager', name:'Ahsan', page:'myDay'}, {id:'abeera-rahim', role:'Compliance', name:'Abeera', page:'dashboard'}];
const MOCK_PERSONAS_VERSION = 2;
/* The Migration branch's eight presets (2026-12-01; migrationPresets.js — docs/permissions-prd.md):
   once, the sample CRM (Migration) takes them in place of the starting ones, and each user moves to
   the preset that replaces theirs — Admin → Super Admin, Team Lead → Team Lead SP, Petition Writer →
   Case Manager, Viewer → Visitor — with its matrix (app.jsx, flag `migrationPresets`). A CRM that has
   them already (Head SP among its presets) keeps everything as it is. */
const MIGRATION_PRESET_OF = {'Admin':'Super Admin', 'Team Lead':'Team Lead SP', 'Petition Writer':'Case Manager', 'Viewer':'Visitor'};
function withMigrationPresets(people){
  if(typeof MIGRATION_PRESETS === 'undefined' || (people.presets || []).some(p => p.id === 'pp-head-sp')) return people;
  const presets = JSON.parse(JSON.stringify(MIGRATION_PRESETS)), byName = Object.fromEntries(presets.map(p => [p.name, p]));
  return {...people, presets, users:(people.users || []).map(u => { const name = MIGRATION_PRESET_OF[u.preset] || u.preset, p = byName[name];
    return p ? {...u, preset:name, access:'manual', permissions:JSON.parse(JSON.stringify(p.permissions))} : u; })};
}
function withMockPersonas(people){
  const matrixOf = (name) => { const p = (people.presets || []).find(x => x.name === name); return p ? JSON.parse(JSON.stringify(p.permissions)) : DEFAULT_CONTACT_PERMISSIONS(); };
  const lead = people.users.find(u => u.id === 'ali-noor'), team = (people.teams || []).find(t => t.leadId === 'ali-noor');
  // The Team Lead preset by its id — Migration calls it Team Lead SP (2026-12-01).
  const leadPreset = ((people.presets || []).find(x => x.id === 'pp-team-lead') || {}).name || 'Team Lead';
  let users = people.users.map(u => { const preset = u === lead ? leadPreset : u.preset;
    return [leadPreset, 'Sales Professional'].includes(preset) ? {...u, preset, access:'manual', permissions:matrixOf(preset)} : u; }), seats = people.seats || [], employees = people.people || [];
  if(!users.some(u => u.id === 'mustafa')){
    users = [...users, {id:'mustafa', name:'Mustafa', email:'mustafa@hof-global.com', preset:'Sales Professional', access:'manual', status:'Activated', lastActive:null, created:'Nov 17, 2026',
      teamId:(team && team.id) || (lead && lead.teamId) || null, permissions:matrixOf('Sales Professional')}];
    const free = seats.findIndex(st => st.type === 'Full Seat' && !st.assigneeId);
    seats = free >= 0 ? seats.map((st, i) => i === free ? {...st, assigneeId:'mustafa'} : st)
      : [...seats, {id:`${SEAT_PREFIX['Full Seat']}${Math.max(0, ...seats.filter(st => st.type === 'Full Seat').map(st => seatNo(st.id))) + 1}`, type:'Full Seat', assigneeId:'mustafa'}];
    if(!employees.some(p => p.id === 'p-mustafa')) employees = [...employees, {id:'p-mustafa', name:'Mustafa', email:'mustafa@hof-global.com'}];
  }
  return {...people, users, seats, people:employees};
}
/* Mustafa's own records in the sample CRM (app.jsx, once — `mockPersonaRecords`): every fourth
   contact of Ali Noor's and of Anaya Malik's — his team — with its deals and customers; the tasks
   on them that were theirs become his. Sets of record IDs (as strings). */
function personaRecords({contacts, deals, customers}){
  const from = ['ali-noor', 'anaya-malik'], seen = {};
  const mine = new Set(contacts.filter(c => from.includes(c.owner) && (seen[c.owner] = (seen[c.owner] || 0) + 1) % 4 === 0).map(c => String(c.id)));
  const linked = (r) => (r.contactIds || []).some(id => mine.has(String(id)));
  return {from, to:'mustafa', contacts:mine, deals:new Set(deals.filter(linked).map(d => String(d.id))), customers:new Set(customers.filter(linked).map(c => String(c.id)))};
}
/* An empty workspace's people: no users, teams or employees yet — only its seats and the
   predefined presets (the signed-in person joins through withSessionMember). */
const EMPTY_PEOPLE_DATA = () => {
  const seats = [];
  SEAT_TYPES.forEach(st => { const count = st.total || 0; for(let i = 0; i < count; i++) seats.push({id:`${SEAT_PREFIX[st.key]}${i + 1}`, type:st.key, assigneeId:null}); });
  return {users:[], seats, teams:[], presets:DEFAULT_PRESETS(), people:[]};
};

const utInitials = (name) => name.split(' ').filter(w => w && w[0] === w[0].toUpperCase()).slice(0, 2).map(w => w[0]).join('');

/* ── Small pieces ─────────────────────────────────────────────────────────────────────── */

function UtTab({icon, label, active, onClick}){
  const line = React.useRef(null);
  useTabLine(line, active);   // the underline glides to the tab opened (motion.jsx)
  return (
    <div onClick={onClick} data-tab-on={active ? '1' : undefined} style={{display:'flex', flexDirection:'column', gap:8, cursor:'pointer'}}>
      <div className="hof-tab" style={{display:'flex', alignItems:'center', gap:8, height:30, padding:'4px 12px', borderRadius:8, background: active ? T.headerBg : 'transparent'}}>
        {icon && <Icon name={icon} size={14} color={active ? T.black : T.gray600}/>}
        <span style={{fontSize:13, color: active ? T.black : T.gray600, whiteSpace:'nowrap'}}>{label}</span>
      </div>
      <div ref={line} style={{height:1, background: active ? T.black : 'transparent'}}/>
    </div>
  );
}

// `disabled` (2026-11-19, the quote's Show bank details with none saved): greyed, not switchable.
function UtToggle({on, onChange, disabled}){
  return (
    <span role="switch" aria-checked={on} aria-disabled={disabled || undefined} onClick={disabled ? undefined : ()=>onChange(!on)} style={{width:24, height:14, borderRadius:14, padding:1.75, boxSizing:'border-box', flexShrink:0,
      background: on ? '#0A77FF' : T.borderStrong, display:'flex', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? .5 : 1, transition:'background-color 160ms var(--hof-out)'}}>
      {/* The knob glides (160 ms, 2026-12-04 motion). */}
      <span style={{width:10.5, height:10.5, borderRadius:112, background:'#fff', boxShadow:'0 0.7px 2.1px rgba(16,24,40,.1)', transform: on ? 'translateX(10px)' : 'none', transition:'transform 160ms var(--hof-out)'}}/>
    </span>
  );
}

/* ── Users & Teams page ───────────────────────────────────────────────────────────────── */

const USER_PROPERTIES = [
  {key:'name',       label:'Name',              width:220},
  {key:'email',      label:'Email',             width:260},
  {key:'status',     label:'Status',            width:140},
  {key:'seat',       label:'Seat',              width:140},
  {key:'team',       label:'Team',              width:230},
  {key:'preset',     label:'Permission Preset', width:170},
  {key:'notifPreset', label:'Notification Preset', width:180},   // the preset's name (notifications.jsx); the user keeps its id
  {key:'lastActive', label:'Last Active',       width:190},
  {key:'created',    label:'Created',           width:150},
];
const USER_FILTER_PROPS = [
  {key:'name',       label:'Name',              type:'text'},
  {key:'email',      label:'Email',             type:'text'},
  {key:'status',     label:'Status',            type:'select'},
  {key:'seat',       label:'Seat',              type:'select'},
  {key:'team',       label:'Team',              type:'select'},   // the teams' names (a team's user count filters on it)
  {key:'preset',     label:'Permission Preset', type:'select'},
  {key:'notifPreset', label:'Notification Preset', type:'select'},
  {key:'lastActive', label:'Last Active',       type:'date'},
  {key:'created',    label:'Created',           type:'date'},
];
const USER_SELECT_VALUES = {status:USER_STATUSES, seat:USER_SEATS, preset:PERMISSION_PRESETS};
const USER_COLUMNS = ['name', 'email', 'seat', 'team', 'preset', 'notifPreset', 'lastActive', 'created'];

const isFilter = (prop, value) => ({nodes:[{id:`f-${prop}-${value}`, kind:'row', joinOp:'AND', prop, op:'is', value, value2:'', values:[]}]});
// `columnWidths`: columns dragged to a width (2026-11-17), kept with the view. `mergedColumns`: the
// view's merged columns (2026-11-18, Table Settings → Merge Columns; contacts.jsx), unset while it has none.
const VIEW_STATE = ['columnOrder', 'sort', 'search', 'filters', 'frozenLeft', 'frozenRight', 'actionsFrozen', 'rowsPerPage', 'viewMode', 'pipelineId', 'cardSettings', 'columnWidths', 'mergedColumns'];
const makeRecordView = (id, name, columns, opts = {}) => ({
  id, name, hidden:false, columnOrder:columns, frozenLeft:1, frozenRight:0, actionsFrozen:true, rowsPerPage:25,
  sort:null, viewMode:'table', search:'', filters:{nodes:[]}, ...opts,
});
const iconBtn = {width:32, height:32, display:'flex', alignItems:'center', justifyContent:'center',
  border:`1px solid ${T.borderStrong}`, background:'#fff', borderRadius:8, cursor:'pointer', flexShrink:0};

/* The tabs the person may open (Edit Permissions → Settings & Administration, 2026-11-26): Users with any
   user or permission tick; Seats with View Seats; Teams with View Teams; Permission Presets with any
   preset tick or Edit Permissions (presets are applied there); Notification Presets with any of theirs. */
const USERS_TEAMS_TABS = [
  {id:'users', label:'Users', icon:'user', can:() => ['add', 'edit', 'deactivate', 'delete'].some(a => userAdminCan('users', a)) || userAdminCan('permissions', 'edit') || userAdminCan('notifications', 'assign') || actAsCan()},
  {id:'seats', label:'Seats', icon:'seat', can:() => adminFlag('seats', 'view')},
  {id:'teams', label:'Teams', icon:'usersThree', can:() => teamsCan('view')},
  {id:'presets', label:'Permission Presets', icon:'lock', can:() => ['create', 'edit', 'delete'].some(presetsCan) || userAdminCan('permissions', 'edit')},
  {id:'notifPresets', label:'Notification Presets', icon:'notification', can:() => ['create', 'edit', 'delete'].some(notifPresetCan) || userAdminCan('notifications', 'assign')},
];
const usersTeamsTabsFor = () => USERS_TEAMS_TABS.filter(t => t.can());
/* Act As (2026-12-01, Mohsin): Users & Teams → a user → Act As opens the CRM as them (store.jsx
   startActingAs) — Settings & Administration → Users → Act As, the Compliance preset's. Not oneself,
   not while already acting as someone, only an activated user, never a Super Admin (whose stand-in
   would hold everything). Without a user: may they act as anyone (the Users tab shows). */
const actAsCan = (u) => { if(!ACCESS_ON() || ACTING_AS || !((adminOf().users || {}).actAs || {}).on) return false;
  return !u || (u.status === 'Activated' && u.id !== ACCESS.user.id && u.preset !== SUPER_ADMIN && !!u.email); };
const actAs = (u) => actAsCan(u) && startActingAs(u, ACCESS.user);
function UsersTeamsSettings({data, setData}){
  const TABS = usersTeamsTabsFor();
  // The open tab is in the address (router.jsx): ?tab=seats …
  const [tab, setTab] = useRoutedState('tab', (TABS[0] || {}).id, (id) => TABS.some(t => t.id === id));
  const [stub, setStub] = React.useState(null);
  /* All the tabs stay mounted (only the active one shows), so views made on a tab are still there
     when you come back. `usersFocus` opens Users filtered by a team's or a preset's user count. */
  const [usersFocus, setUsersFocus] = React.useState(null);
  const openUsers = (f) => { setUsersFocus({...f, nonce:Date.now()}); setTab('users'); };
  const MODULES = {users:UsersModule, seats:SeatsModule, teams:TeamsModule, presets:PresetsModule, notifPresets:NotificationPresetsModule};   // the last: notifications.jsx
  return (
    <SettingsPage fill>
      {/* No gap under the tabs: the view row's own padding sets the space, so the views sit as
          far below the tabs as above the row's bottom border. */}
      <div style={{display:'flex', flexDirection:'column', flex:1, minHeight:0}}>
        <div style={{display:'flex', gap:8, borderBottom:`1px solid ${T.borderStrong}`}}>
          {TABS.map(t => <UtTab key={t.id} icon={t.icon} label={t.label} active={tab === t.id} onClick={()=>setTab(t.id)}/>)}
        </div>
        {TABS.map(t => {
          const Module = MODULES[t.id];
          return (
            <div key={t.id} style={{display: tab === t.id ? 'flex' : 'none', flexDirection:'column', flex:1, minHeight:0}}>
              <Module data={data} setData={setData} onStub={setStub} openUsers={openUsers} focus={t.id === 'users' ? usersFocus : null}/>
            </div>
          );
        })}
      </div>
      {stub && <StubPanel title={stub} onClose={()=>setStub(null)} zIndex={110}/>}
    </SettingsPage>
  );
}

/* One record list for every Users & Teams tab — the Contacts module's view system, table,
   filters and column patterns: view pills; (savedViews) Layout Settings — reorder / rename /
   clone / hide / delete, rows per page, Table settings — and Save View (copy / existing);
   search, Filters, and the grid with column menus, drag-reorder, freezing, selection and
   pagination. `actions` sits at the far right of the view row (Export, the icon-only +). */
/* `board` {pipelines, defaultPipelineId, render(rows, {search, pipelineId, cardSettings}),
   cardSettings?: {defaults(), renderModal({draft, setDraft, onApply, onClose})}} adds the Contacts
   Table / Board switcher and pipeline button (board.jsx useListPipeline): each view remembers its mode, pipeline and — as
   in Contacts — its Card settings (Layout Settings → Card settings, kept with Save View). */
/* `filterControls` and `overlay` may be functions of what's in view ({mode, pipelineId, rows}). */
/* `inset` — 'settings' (default): a table inside a Settings page, cancelling the page's padding;
   'page': a CRM page (Deals), laid out exactly like Contacts. */
/* Saved views (and their card settings) are saved with everything else (store.jsx), one list per
   table — `storeKey`, by default the table's first default view. */
/* `saveView:false` leaves out Save View (Layout Settings stays) — e.g. Settings → Pipelines. */
/* `flushTop`: the page's top padding is cancelled too (a table that opens the page, with nothing
   above it), so the views row has the same space above and below. */
// `searchOnly`: one toolbar row, search and Filters — no view pills (Settings → Ads, 2026-11-24).
/* `scopeTabs` ({items:[{id, name}], active, onSelect}, 2026-11-27 — the Templates pages' All / My /
   Team / Company-wide): pills in the view pills' place, choosing which rows the page lists; the view
   itself stays the page's (its columns, filters, sort, Layout Settings and Save View). */
/* `loneTab` (2026-12-28, Mohsin: no single tab): while the list has one view its toolbar is one row — search, Filters,
   then Layout Settings, Save View and its buttons; the tabs come with a second view (Teammate Control). */
/* `subTabs` (2026-12-10): a row of filled tabs under the first row — Email Templates' folders (contacts.jsx SubTabsRow). */
const NO_PIPELINES = [];
function RecordViewsModule({schema, rows, defaultViews, columns, savedViews = true, saveView = true, viewCounts, actions, filterControls, overlay, initialFilters, initialViewId, focus, board, inset = 'settings', storeKey, flushTop, adaptSaved, searchOnly:searchAlways, loneTab, scopeTabs, subTabs, place, children}){
  const makeDefault = (v, i) => makeRecordView(v.id, v.name, columns, {filters:v.filters || {nodes:[]}, sort:v.sort || null, isDefault:i === 0,
    ...(board ? {pipelineId:v.pipelineId || board.defaultPipelineId, ...(board.cardSettings ? {cardSettings:board.cardSettings.defaults()} : {})} : {})});
  /* A default view added later (`addOnce`, e.g. Quotes → Signed): views saved before it get it once
     — noted on the first view (`addedViews`), so one deleted afterwards doesn't come back. */
  const addLaterViews = (list) => {
    const once = defaultViews.filter(v => v.addOnce);
    if(!once.length || !Array.isArray(list) || !list.length) return list;
    const seen = new Set([...list.map(v => v.id), ...((list[0] || {}).addedViews || [])]), add = once.filter(v => !seen.has(v.id));
    return add.length ? [...list.map((x, i) => i === 0 ? {...x, addedViews:[...(x.addedViews || []), ...add.map(v => v.id)]} : x), ...add.map(v => makeDefault(v, 1))] : list;
  };
  // `adaptSaved(list)`: the table's own one-time change to views saved before (Settings → Properties: Lead Properties).
  const viewsKey = storeKey || `views:${defaultViews[0].id}`;
  const [views, setViews] = usePersistedState(viewsKey, ()=>defaultViews.map(makeDefault), (list) => adaptSaved ? adaptSaved(addLaterViews(list)) : addLaterViews(list));
  /* Who each view is published for, and each person's own bar and default (layouts.jsx): `place`
     names the Layouts & Views row — every Settings table is Settings Views; a list without one
     (outside the CRM's places) has no permission on its views, only the person's own bar. */
  const viewAccess = useViewAccess({place:place !== undefined ? place : inset === 'settings' ? 'settingsViews' : null, storeKey:viewsKey, views, setViews});
  /* Settings → Layout Settings' Preview of one of these views (2026-12-21 — layouts.jsx): its table —
     columns, widths — or its board and cards (`mode`), over every row: no filters, search or sort
     (Mohsin: not part of these views), drawn into the window. */
  const asked = useLayoutAsk(x => (x.kind === 'view' || x.kind === 'viewEdit') && !!place && x.place === place);
  /* … and its Edit (2026-12-21): the view's Table Settings or its board's Card Settings (`section`),
     saved straight into it — only a view the person may change; over Settings, since this list
     isn't on screen then. */
  const [settingsEdit, setSettingsEdit] = React.useState(null);   // {id, section:'table' | 'cards', draft}
  React.useEffect(() => { if(!asked || asked.kind !== 'viewEdit') return;
    const v = views.find(x => x.id === asked.viewId);
    if(v && viewAccess.canEdit(v)) setSettingsEdit((asked.section ? asked.section === 'cards' : v.viewMode === 'board') && board && board.cardSettings
      ? {id:v.id, section:'cards', draft:JSON.parse(JSON.stringify(v.cardSettings || board.cardSettings.defaults()))}
      : {id:v.id, section:'table', draft:{columnOrder:v.columnOrder || columns, frozenLeft:v.frozenLeft ?? 1, frozenRight:v.frozenRight ?? 0, actionsFrozen:v.actionsFrozen ?? true, mergedColumns:v.mergedColumns || []}});
    endLayoutAsk(asked.id); }, [asked && asked.id]);
  const settingsDraft = (d) => setSettingsEdit(x => x && {...x, draft:typeof d === 'function' ? d(x.draft) : d});
  const [activeViewId, setActiveViewId] = React.useState(() => initialViewId || viewAccess.defaultId || defaultViews[0].id);
  const [deletingView, setDeletingView] = React.useState(null);   // a saved view asked to be deleted
  const [publishingView, setPublishingView] = React.useState(null);   // a view whose Publish For is open
  const activeView = views.find(v => v.id === activeViewId) || views.find(v => v.id === viewAccess.defaultId) || views[0];
  // `initialFilters` opens the first view already filtered (an unsaved change, as in Contacts).
  const [st, setSt] = React.useState(()=>({...Object.fromEntries(VIEW_STATE.map(k => [k, activeView[k]])), ...(initialFilters ? {filters:initialFilters} : {})}));
  const firstRun = React.useRef(true);
  const pendingFilters = React.useRef(null);   // a count's filter waiting for the default view to open
  /* A count's filter row (Team is …) is ANDed with the view's own filters, and goes along to
     another view picked while it's still applied (2026-12-21, Mohsin: Activated Users shows the
     team's activated users, Deactivated Users its deactivated ones). */
  const focusRow = React.useRef(null);
  const withRow = (filters, row) => { const nodes = ((filters && filters.nodes) || []);
    return {...(filters || {}), nodes: nodes.some(n => n.prop === row.prop && n.value === row.value) ? nodes : [...nodes, row]}; };
  React.useEffect(()=>{
    if(firstRun.current){ firstRun.current = false; return; }
    const f = pendingFilters.current; pendingFilters.current = null;
    const row = focusRow.current, kept = !!row && ((st.filters && st.filters.nodes) || []).some(n => n.id === row.id);
    if(!f && !kept) focusRow.current = null;
    const filters = f || (kept ? withRow(activeView.filters, row) : null);
    setSt({...Object.fromEntries(VIEW_STATE.map(k => [k, activeView[k]])), ...(filters ? {filters} : {})});
  }, [activeViewId]);
  /* `focus` {prop, op, value, nonce} — a linked count was clicked: if a view already holds exactly
     that filter, open it; otherwise apply the filter to the default view as an unsaved change.
     No view is created. */
  React.useEffect(()=>{
    if(!focus) return;
    focusRow.current = null;
    const match = views.find(v => { const n = (v.filters && v.filters.nodes) || []; return n.length === 1 && n[0].prop === focus.prop && n[0].value === focus.value; });
    if(match){ setActiveViewId(match.id); return; }
    const row = {id:`f-${focus.nonce}`, kind:'row', joinOp:'AND', prop:focus.prop, op:focus.op, value:focus.value, value2:'', values:[]};
    focusRow.current = row;
    const def = views.find(v => v.id === viewAccess.defaultId) || views[0];
    const filters = withRow(def.filters, row);
    if(activeViewId === def.id) setSt(x => ({...Object.fromEntries(VIEW_STATE.map(k => [k, def[k]])), ...x, filters}));
    else { pendingFilters.current = filters; setActiveViewId(def.id); }
  }, [focus && focus.nonce]);
  const set = (k) => (v) => setSt(x => ({...x, [k]: typeof v === 'function' ? v(x[k]) : v}));
  const dirty = VIEW_STATE.some(k => JSON.stringify(st[k]) !== JSON.stringify(activeView[k]));

  const [allViewsOpen, setAllViewsOpen] = React.useState(false);
  const [tableSettingsDraft, setTableSettingsDraft] = React.useState(null);
  const [confirmOverwrite, setConfirmOverwrite] = React.useState(false);
  const [showSaveAsCopy, setShowSaveAsCopy] = React.useState(false);
  const [cardDraft, setCardDraft] = React.useState(null);

  const persist = (id, patch) => setViews(vs => vs.map(v => v.id === id ? {...v, ...patch} : v));
  const matching = React.useMemo(()=>applyFilters(rows, st.filters, schema.filterProps), [rows, st.filters]);
  // The pipeline button (board.jsx useListPipeline, 2026-12-29): the table narrowed to one pipeline lists only its records.
  const listPipeline = useListPipeline({mode:st.viewMode === 'board' ? 'board' : 'table', setMode:set('viewMode'), pipelineId:st.pipelineId, setPipelineId:set('pipelineId'), pipelines:(board && board.pipelines) || NO_PIPELINES,
    rows:matching, search:st.search, searchKeys:resolveRecordSchema(schema).searchKeys, viewId:activeViewId, recordOf:(r) => board && board.recordOf ? board.recordOf(r.id) : r});
  const filtered = listPipeline.listed;
  const appliedFilterCount = countAppliedFilters(st.filters, schema.filterProps);
  // `viewCounts` (Deals, Customers — as Contacts): each view's name with how many records it lists (contacts.jsx viewRowCount).
  const visibleViews = React.useMemo(()=>viewAccess.bar.map(v => !viewCounts ? v : {...v, count:viewRowCount(rows, v.filters, v.search, schema)}),
    [views, viewAccess.bar.map(v => v.id).join(), viewCounts, rows, schema]);
  const searchOnly = searchAlways || (loneTab && visibleViews.length < 2);
  const btn = toolbarButton;
  /* What's in view, for `filterControls` / `overlay` given as functions: the Board's pipeline, or
     (Table) the listed rows. */
  const viewInfo = {mode: board && st.viewMode === 'board' ? 'board' : 'table', pipelineId: board ? st.pipelineId || board.defaultPipelineId : null, rows:filtered};
  const ownControls = typeof filterControls === 'function' ? filterControls(viewInfo) : filterControls;
  // Export (the second argument to `actions`): this view's rows and columns as CSV, named after the view.
  const exportOf = (columns) => ({schema, rows:filtered, columnOrder:columns || st.columnOrder, search:st.search, sort:st.sort, fileName:activeView.name, mergedColumns:st.mergedColumns});
  const exportCsv = (columns) => ({count:exportViewCsv(exportOf(columns)), name:activeView.name}), exportInfo = () => exportViewInfo(exportOf());
  // What's on screen, for Spring Everywhere (springEverywhere.jsx): this view (or the scope tab) and what it lists.
  const viewsHub = useRecordHub();
  const springRoot = React.useRef(null), springTab = scopeTabs && (scopeTabs.items || []).find(x => x.id === scopeTabs.active);
  // …and the order it lists them in, for a record's Previous / Next (contactDetail.jsx useListWalk): Deals and Customers.
  if(board && schema.recordObject) setListOrder(schema.recordObject, () => (st.viewMode === 'board' ? boardOrder(filtered, st.search, (board.pipelines || []).find(p => p.id === st.pipelineId) || (board.pipelines || [])[0], ((viewsHub && viewsHub.records) || {})[schema.recordObject] || [])
    : gridRowsOf(filtered, {columnOrder:st.columnOrder, search:st.search, sort:st.sort, searchKeys:resolveRecordSchema(schema).searchKeys, ordered:schema.ordered, mergedColumns:st.mergedColumns})).map(r => r.id));
  useSpringScreen(springRoot, {label:springTab ? springTab.name : activeView.name, noun:schema.noun, nounPlural:schema.nounPlural, object:schema.recordObject, search:st.search, filterCount:appliedFilterCount,
    rows:() => viewRowsOf(listPipeline.narrowedTo ? filtered : rows, st.filters, st.search, schema)});

  return (
    <RecordSchema.Provider value={{boards:!!board, selectable:true, ...schema}}>
      {/* Edge to edge like the Contacts table: no outer border, and the page's side / bottom
          padding is cancelled so the toolbar and grid run flush to the Settings navigation. */}
      <div ref={springRoot} style={{display:'flex', flexDirection:'column', position:'relative', flex:1, minHeight:0, ...(inset === 'settings' ? {margin:`${flushTop ? -12 : 0}px -16px -16px`} : {minWidth:0, overflow:'hidden'})}}>
        {/* The one record toolbar (contacts.jsx), as on Contacts. */}
        <RecordToolbar inset={inset} primaryViews={inset === 'settings' && !!flushTop && !searchOnly} views={searchOnly ? [] : scopeTabs ? scopeTabs.items : visibleViews} oneRow={!!searchOnly} searchInRow={!!searchOnly} activeViewId={scopeTabs ? scopeTabs.active : activeViewId} onSelectView={scopeTabs ? scopeTabs.onSelect : setActiveViewId} searchPlaceholder={recordSearchLabel(schema)} subTabs={searchOnly ? null : subTabs} moreNoun={scopeTabs ? 'Tabs' : 'Views'}
          viewControls={savedViews && <>
            <ViewSettingsButton iconOnly onClick={()=>setAllViewsOpen(true)}/>
            {saveView && <SaveViewMenu dirty={dirty} onSaveCopy={()=>setShowSaveAsCopy(true)} onSaveExisting={()=>setConfirmOverwrite(true)}
              canCopy={viewAccess.levels.length > 0} canExisting={viewAccess.canEdit(activeView)}/>}
          </>}
          controls={(actions || board) && <>
            {board && <TableBoardSwitch mode={st.viewMode} onChange={listPipeline.setMode}/>}
            {/* Merge Cases and Workflow Violations beside it; the pipeline button is the second row's (2026-12-29). */}
            {board && ownControls}
            {actions && actions(btn, {exportCsv, exportInfo})}
          </>}
          search={st.search} onSearch={set('search')} filters={st.filters} setFilters={set('filters')} appliedFilterCount={appliedFilterCount}
          filterControls={board ? listPipeline.button : ownControls}/>

        {/* `overlay`: floats over the records, under the toolbar (e.g. Deals → Violations). */}
        <div style={{overflow:'hidden', flex:1, minHeight:0, display:'flex', flexDirection:'column', position:'relative'}}>
          {typeof overlay === 'function' ? overlay(viewInfo) : overlay}
          {board && st.viewMode === 'board' ? board.render(filtered, {search:st.search, pipelineId:st.pipelineId, cardSettings:st.cardSettings}) : <ContactsDataGrid rows={filtered} resetKey={`${activeViewId}:${listPipeline.narrowedTo || ''}:${JSON.stringify(st.filters)}`} columnOrder={st.columnOrder} setColumnOrder={set('columnOrder')} mergedColumns={st.mergedColumns} onRenameMerged={(id, name)=>set('mergedColumns')(ms => (ms || []).map(m => m.id === id ? {...m, name} : m))} columnWidths={st.columnWidths} setColumnWidths={set('columnWidths')} sort={st.sort} setSort={set('sort')} search={st.search}
            frozenLeft={st.frozenLeft} frozenRight={st.frozenRight} actionsFrozen={st.actionsFrozen} rowsPerPage={st.rowsPerPage} onOpenContact={()=>{}}/>}
        </div>
      </div>

      {allViewsOpen && (
        <ViewSettingsDrawer views={viewAccess.shown} activeViewId={activeView.id} setActiveViewId={setActiveViewId} access={viewAccess}
          onClose={()=>setAllViewsOpen(false)}
          onReorder={viewAccess.reorder} onToggleHide={viewAccess.toggleHide}
          onClone={(id)=>setShowSaveAsCopy({cloneOf:id})}
          onPublishFor={(id)=>setPublishingView(id)}
          onDelete={(id)=>setDeletingView(id)}
          onRename={(id, name)=>persist(id, {name})}
          onPatchView={(id, patch)=>{ if(viewAccess.canEdit(views.find(v => v.id === id))) persist(id, patch); if(id === activeViewId){
            if(patch.rowsPerPage !== undefined) set('rowsPerPage')(patch.rowsPerPage);
            if(patch.viewMode !== undefined) set('viewMode')(patch.viewMode);
          }}}
          // The chosen view's own table settings (the open view's as they stand).
          onOpenTableSettings={(id)=>{ const v = id === activeViewId ? st : (views.find(x => x.id === id) || st);
            setTableSettingsDraft({columnOrder:v.columnOrder || st.columnOrder, frozenLeft:v.frozenLeft ?? 0, frozenRight:v.frozenRight ?? 0, actionsFrozen:v.actionsFrozen ?? true, mergedColumns:v.mergedColumns || []}); setActiveViewId(id); }}
          onOpenCardSettings={(id)=>{
            if(!board || !board.cardSettings) return;
            const v = views.find(x => x.id === id);
            setActiveViewId(id);
            setCardDraft(JSON.parse(JSON.stringify((id === activeViewId ? st.cardSettings : v && v.cardSettings) || board.cardSettings.defaults())));
          }} liveViewMode={st.viewMode || 'table'} livePipelineId={st.pipelineId}/>
      )}
      {/* Deleting a saved view: asked first. With none left, the default view comes back. */}
      {deletingView && (() => { const v = views.find(x => x.id === deletingView);
        return v ? <StModal title="Delete View" primary="Delete View" danger onCancel={()=>setDeletingView(null)}
          onSubmit={()=>{ const next = views.filter(x => x.id !== v.id), d0 = defaultViews[0];
            const finalViews = next.length ? next : [makeRecordView(d0.id, d0.name, columns, {...d0, isDefault:true})];
            setViews(finalViews); if(activeViewId === v.id) setActiveViewId((finalViews.find(x => viewAccess.seenIds.has(x.id) && x.id === viewAccess.defaultId) || finalViews.find(x => viewAccess.seenIds.has(x.id)) || finalViews[0]).id); setDeletingView(null); }}>
          <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>"{v.name}" will be deleted. This can't be undone.</div>
        </StModal> : null; })()}
      {publishingView && (() => { const v = views.find(x => x.id === publishingView);
        return v ? <PublishForModal title="Publish For" primary="Publish" levels={viewAccess.levels} audience={audienceOf(v)}
          onCancel={()=>setPublishingView(null)} onSave={(_, audience)=>{ viewAccess.republish(v.id, audience); setPublishingView(null); }}/> : null; })()}
      {tableSettingsDraft && (
        <TableSettingsModal draft={tableSettingsDraft} setDraft={setTableSettingsDraft} onClose={()=>setTableSettingsDraft(null)}
          onApply={()=>{ const {mergedColumns:mc, ...rest} = tableSettingsDraft; setSt(x => ({...x, ...rest, mergedColumns: mc && mc.length ? mc : undefined})); setTableSettingsDraft(null); }}/>
      )}
      {cardDraft && board && board.cardSettings && board.cardSettings.renderModal({draft:cardDraft, setDraft:setCardDraft,
        onClose:()=>setCardDraft(null), onApply:()=>{ set('cardSettings')(cardDraft); setCardDraft(null); }})}
      {confirmOverwrite && <ConfirmOverwriteModal viewName={activeView.name} view={activeView} onCancel={()=>setConfirmOverwrite(false)}
        onConfirm={()=>{ persist(activeView.id, {...st}); setConfirmOverwrite(false); }}/>}
      {/* Save as Copy (the open view as it stands) or a view's Clone — published where Publish For says. */}
      {showSaveAsCopy && (() => { const src = (showSaveAsCopy.cloneOf && views.find(x => x.id === showSaveAsCopy.cloneOf)) || null;
        return <PublishForModal title={src ? 'Clone View' : 'Save as Copy'} primary={src ? 'Clone View' : 'Save as Copy'} levels={viewAccess.levels}
          withName="View Name" name={`${(src || activeView).name} copy`} onCancel={()=>setShowSaveAsCopy(false)}
          onSave={(name, audience)=>{ const id = 'rv' + Date.now(), settings = src ? JSON.parse(JSON.stringify(Object.fromEntries(VIEW_STATE.map(k => [k, src[k]])))) : {...st};
            setViews(vs => [...vs, makeRecordView(id, name, columns, {...settings, ...viewAccess.published(audience)})]); if(!src) setActiveViewId(id); setShowSaveAsCopy(false); }}/>; })()}
      {children}
      {settingsEdit && ReactDOM.createPortal(<PageVisibleCtx.Provider value={true}>{settingsEdit.section === 'cards'
        ? board.cardSettings.renderModal({draft:settingsEdit.draft, setDraft:settingsDraft, onClose:()=>setSettingsEdit(null),
            onApply:()=>{ const {id, draft} = settingsEdit; persist(id, {cardSettings:draft}); if(id === activeViewId) set('cardSettings')(draft); setSettingsEdit(null); }})
        : <TableSettingsModal draft={settingsEdit.draft} setDraft={settingsDraft} onClose={()=>setSettingsEdit(null)}
            onApply={()=>{ const {id, draft} = settingsEdit, {mergedColumns:mc, ...rest} = draft, patch = {...rest, mergedColumns:mc && mc.length ? mc : undefined};
              persist(id, patch); if(id === activeViewId) setSt(x => ({...x, ...patch})); setSettingsEdit(null); }}/>}</PageVisibleCtx.Provider>, document.body)}
      {asked && asked.kind === 'view' && askedViewPortal(asked, (() => { const v = views.find(x => x.id === asked.viewId) || views[0], noop = () => {};
        if(!v) return null;
        const list = rows;
        return board && (asked.mode || v.viewMode) === 'board' ? board.render(list, {search:'', pipelineId:v.pipelineId || board.defaultPipelineId, cardSettings:v.cardSettings})
          : <ContactsDataGrid rows={list} resetKey={`preview:${v.id}`} columnOrder={v.columnOrder || []} setColumnOrder={noop} mergedColumns={v.mergedColumns} columnWidths={v.columnWidths || {}} setColumnWidths={noop}
              sort={null} setSort={noop} search="" frozenLeft={v.frozenLeft} frozenRight={v.frozenRight} actionsFrozen={v.actionsFrozen} rowsPerPage={v.rowsPerPage} onOpenContact={noop}/>; })())}
    </RecordSchema.Provider>
  );
}

const personName = (users, uid) => (users.find(u => u.id === uid) || {}).name || '';
const teamName = (teams, tid) => (teams.find(t => t.id === tid) || {}).name || '';

/* ── Users ── the four status views; seat type and team are read from the seat and team records. */
/* ── Edit User / Edit Profile ── Users & Teams → a user's ⋯ → Edit User, or the profile menu's ⋯ →
   Edit Profile (one's own, `self`): the Edit contact panel (CreatePanelFrame + RecordFields) with the
   User Properties — Full Name, Country, Language, Designation and any added (2026-12-10). The ones
   this person may edit (userPropEditCan) are fields; the rest show their value, greyed. Footer:
   Cancel, Edit User in HRMS (placeholder until HRMS exists; not on Edit Profile), Save Changes. */
const saveUserProfileIn = (setData, id, patch) => setData(d => ({...d, users:d.users.map(u => u.id === id ? {...u, profile:{...(u.profile || {}), ...patch}} : u)}));
/* Renaming a person (2026-12-10, Mohsin: "everywhere, past too"): one name across the Organization —
   the Organization's user and their employee in every People branch take it, then the page starts
   over; each CRM branch, as it opens, renames them in its Users and wherever their name was written
   as a person (store.jsx RENAMED_AT_LOAD). A name another user of this branch has isn't allowed: a
   person's name is how their activity names them. */
function renameUser(user, name){
  const mail = String(user.email || '').toLowerCase(), same = (x) => !!x && (x.id === user.id || (!!mail && String(x.email || '').toLowerCase() === mail));
  ORG_REGISTRY.people.forEach(pi => { const list = readStore(peopleStoreKey(pi.id));
    if(Array.isArray(list) && list.some(same)) writeStore(peopleStoreKey(pi.id), list.map(e => same(e) ? {...e, name} : e)); });
  reloadInto({users:orgUsers().map(u => same(u) ? {...u, name} : u)});
}
const userNameTaken = (data, user, name) => (data.users || []).some(u => u.id !== user.id && String(u.name || '').trim().toLowerCase() === name.trim().toLowerCase());
function UserEditPanel({data, setData, user, onClose, onStub, self}){
  const hub = useRecordHub();
  const fields = (data.properties || []).filter(p => p.objectId === 'users' && !p.archived)
    .map(p => { const may = userPropEditCan(user, p.key); return {...p, required:may && !!p.mandatory, ...(may ? {} : {fixed:true})}; });
  const current = ownerProfileMock(user.name, user).raw;
  const initial = Object.fromEntries(fields.map(p => [p.key, p.key in current ? current[p.key] : (user.profile || {})[p.key]]));
  const [v, setV] = React.useState(() => emptyValues(fields, initial));
  const [tried, setTried] = React.useState(false);
  const set = (patch) => setV(x => ({...x, ...patch}));
  const name = String(v.name || '').trim(), renamed = fields.some(p => p.key === 'name' && !p.fixed) && name && name !== user.name;
  const taken = renamed && userNameTaken(data, user, name);
  const submit = () => {
    setTried(true);
    if(taken || Object.keys(formErrors(fields, v)).length) return;
    // Only what was changed is written (a value shown but never set stays unset).
    const start = storedValues(fields, emptyValues(fields, initial)), now = storedValues(fields.filter(p => !p.fixed), v);
    const patch = Object.fromEntries(Object.entries(now).filter(([k, x]) => k !== 'name' && JSON.stringify(x) !== JSON.stringify(start[k])));
    if(Object.keys(patch).length) saveUserProfileIn(setData, user.id, patch);
    if(renamed){
      // Kept in Settings History (Users) before the page starts over: the rename is made as each branch loads, where no one watches.
      if(typeof SH_APPEND === 'function' && typeof shEntry === 'function') SH_APPEND([shEntry('Users', [{what:`${user.name} · Full Name`, before:user.name, after:name}])]);
      setTimeout(() => renameUser(user, name), 200); return;   // the rest is saved first; the page starts over in the new name
    }
    hub && hub.toast(self ? 'Profile saved' : 'User saved');
    onClose();
  };
  return (
    <CreatePanelFrame title={self ? 'Edit Profile' : 'Edit User'} onClose={onClose} zIndex={130} actions={<>
      <StSecondary label="Cancel" onClick={onClose}/>
      {!self && <StSecondary label={<span style={{display:'inline-flex', alignItems:'center', gap:6}}>Edit User in HRMS <Icon name="externalLink" size={13} color={T.gray600}/></span>}
        onClick={()=>onStub('Edit User in HRMS')}/>}
      <StCta label="Save Changes" onClick={submit}/>
    </>}>
      <div style={{display:'grid', gridTemplateColumns:'minmax(0, 1fr)', gap:16}}>
        <RecordFields fields={fields} values={v} set={set} optionsFor={(p)=>p.options || []} tried={tried}/>
        {taken && tried && <div style={{fontSize:12, color:T.red}}>Another user already has this name.</div>}
      </div>
    </CreatePanelFrame>
  );
}

/* A user's work (2026-11-23): what they hold, handed over before they're deactivated or deleted.
   Records keep their owner as a user ID; an activity names its person (as Tools reads whose it
   is — tools.jsx activityPerson). Held by a user:
     the Leads, Deals and Customers they own (`owner` = their ID);
     their open tasks — a task not completed (isTaskOpen) whose `assignee` is their name;
     their upcoming meetings — scheduled, or an office meeting still awaiting approval, with its
       time still to come (as Tools' Upcoming), whose `organizer` — else `by` — is their name;
     their scheduled emails — `status` scheduled, not a received one, whose `by` is their name
       (a sequence's and a workflow's too).
   `users`: one or several, counted together. → {records:[{object, id}], tasks, meetings, emails:
   [{object, recordId, act}]}. */
const HELD_RECORD_TYPES = ['contacts', 'deals', 'customers'];
const heldTask = (a, names) => a.type === 'task' && isTaskOpen(a) && names.has(a.assignee);
const heldMeeting = (a, names, now) => a.type === 'meeting' && (a.status === 'scheduled' || a.status === 'requested')
  && new Date(a.scheduledFor || a.at).getTime() > now && names.has(a.organizer || a.by);
const heldEmail = (a, names) => a.type === 'email' && a.status === 'scheduled' && a.direction !== 'received' && names.has(a.by);
function userHoldings(hub, users, now = Date.now()){
  const ids = new Set(users.map(u => u.id)), names = new Set(users.map(u => u.name).filter(Boolean));
  const held = {records:[], tasks:[], meetings:[], emails:[]};
  HELD_RECORD_TYPES.forEach(object => {
    const records = ((hub && hub.records) || {})[object] || [], idOf = new Map(records.map(r => [String(r.id), r.id]));
    records.forEach(r => { if(ids.has(r.owner)) held.records.push({object, id:r.id}); });
    Object.entries(((hub && hub.activities) || {})[object] || {}).forEach(([rid, list]) => {
      if(!idOf.has(String(rid))) return;   // activity of a record that's gone
      (list || []).forEach(act => { const kind = heldTask(act, names) ? 'tasks' : heldMeeting(act, names, now) ? 'meetings' : heldEmail(act, names) ? 'emails' : null;
        if(kind) held[kind].push({object, recordId:idOf.get(String(rid)), act}); });
    });
  });
  return held;
}
const heldCount = (held) => held.records.length + held.tasks.length + held.meetings.length + held.emails.length;
// As counts, only the kinds there are: "42 Leads", "6 Open Tasks", "1 Upcoming Meeting" …
const heldCounts = (held) => [
  ...HELD_RECORD_TYPES.map(o => { const one = {contacts:'Lead', deals:'Deal', customers:'Customer'}[o];
    return [held.records.filter(r => r.object === o).length, typeSingular(o, one), typePlural(o, `${one}s`)]; }),
  [held.tasks.length, 'Open Task'], [held.meetings.length, 'Upcoming Meeting'], [held.emails.length, 'Scheduled Email'],
].filter(([n]) => n > 0).map(([n, one, many]) => bulkPlural(n, one, many));
/* The hand-over — the one place it happens, for Deactivate and Delete: everything `users` hold goes
   to `to` (a user ID). Records: their owner (each a recorded owner change — the engine's own
   history). Tasks: the assignee, kept in the record's history as any new assignee is (Task
   reassigned). Meetings: the organiser, and who set it up where that's them (an office meeting
   still awaiting approval: its requester, who hears the answer). Scheduled emails: the sender,
   and with it the signature the email ends with. Nothing else of the activity changes. */
/* Who takes it over (2026-11-23) — `plan`: {method, user, team, users}, the ways the workflow's
   Assign Record Owner had then (its own list became three on 2026-12-21; the hand-over keeps
   these): Assign to a Person — one user takes
   everything; Within a Team — the team's activated members, in turn; Round-Robin — the users
   picked, in turn. The records are dealt out in turn; each open task, upcoming meeting and
   scheduled email goes with the record it's on — to whoever receives that record, or, on a record
   the leaver didn't own, to that record's owner. A user ID alone is one person, as before. */
const HAND_OVER_METHODS = [{key:'person', label:'Assign to a Person'}, {key:'team', label:'Within a Team'}, {key:'roundRobin', label:'Round-Robin'}];
const NEW_HAND_OVER = () => ({method:'person', user:'', team:'', users:[]});
function handOverPool(plan, data, leaving){
  const gone = new Set((leaving || []).map(u => u.id)), ok = (id) => (data.users || []).some(u => u.id === id && u.status === 'Activated' && !gone.has(u.id));
  if(typeof plan === 'string') return ok(plan) ? [plan] : [];
  if(!plan) return [];
  if(plan.method === 'team') return (data.users || []).filter(u => u.teamId === plan.team && ok(u.id)).map(u => u.id);
  return (plan.method === 'roundRobin' ? (plan.users || []) : [plan.user]).filter(ok);
}
function handOverWork(hub, users, plan){
  if(!hub) return null;
  const data = hub.data || {}, pool = handOverPool(plan, data, users);
  if(!pool.length) return null;
  const held = userHoldings(hub, users), names = new Set(users.map(u => u.name).filter(Boolean)), gone = new Set(users.map(u => u.id));
  // The records, in turn — straight to their new owner (a leaving owner can't wait for a handover to be accepted).
  const receiver = new Map(); let turn = 0;
  held.records.forEach(r => { const to = pool[turn++ % pool.length]; receiver.set(`${r.object}|${r.id}`, to); allowDirectOwner(String(r.id), to); hub.updateRecord(r.object, r.id, {owner:to}); });
  // The work goes with its record: to whoever receives it, else to the record's own owner (when they're staying), else the first of the pool.
  const takerOf = (object, recordId) => { const got = receiver.get(`${object}|${recordId}`); if(got) return got;
    const rec = ((hub.records || {})[object] || []).find(r => String(r.id) === String(recordId)), owner = rec ? userIdOf(rec.owner, data.users || []) : '';
    return owner && !gone.has(owner) && (data.users || []).some(u => u.id === owner && u.status === 'Activated') ? owner : pool[0]; };
  held.tasks.forEach(({object, recordId, act:a}) => { const from = a.assignee || null, toName = userLabel(takerOf(object, recordId));
    hub.update(object, recordId, a.id, {assignee:toName});
    hub.add(object, recordId, {type:'taskReassigned', taskId:a.id, taskTitle:a.title || '', from, to:toName, source:'you', by:CURRENT_USER.name});
  });
  held.meetings.forEach(({object, recordId, act:a}) => { const r = a.officeRequest, toName = userLabel(takerOf(object, recordId));
    hub.update(object, recordId, a.id, {...(names.has(a.organizer) ? {organizer:toName} : {}), ...(names.has(a.by) ? {by:toName} : {}),
      ...(r && r.status === 'pending' && names.has(r.requestedBy) ? {officeRequest:{...r, requestedBy:toName}} : {})}); });
  held.emails.forEach(({object, recordId, act:a}) => { const to = takerOf(object, recordId);
    hub.update(object, recordId, a.id, {by:userLabel(to), ...(/data-hof-signature/i.test(a.html || '') ? {html:withSenderSignature(a.html, to)} : {})}); });
  return held;
}
// What the users hold, for a dialog: counted once as it opens.
const useHoldings = (users) => { const hub = useRecordHub(); return React.useMemo(() => userHoldings(hub, users), [users.map(u => u.id).join('|')]); };
// Can the plan be carried out: someone to take it over (`people`: the users who may).
const handOverReady = (plan, data, people) => handOverPool(plan, {...data, users:people}, []).length > 0;
// The counts, then who takes it over: one user, a team's members in turn, or the users picked in turn.
function HandOverFields({held, people, plan, setPlan}){
  const hub = useRecordHub(), teams = ((hub && hub.data && hub.data.teams) || []).filter(t => people.some(u => u.teamId === t.id));
  const set = (patch) => setPlan({...plan, ...patch});
  return <>
    <div style={{fontSize:13, fontWeight:500, color:T.attioText, lineHeight:1.5}}>{heldCounts(held).join(' · ')}</div>
    <StField label="Hand Over" width="auto" required>
      <StSelect value={plan.method} onChange={(method)=>set({method})} options={HAND_OVER_METHODS.map(m => ({value:m.key, label:m.label}))}/>
    </StField>
    {plan.method === 'person' && <StField label="Hand Over To" width="auto" required><PersonSelect value={plan.user} people={people} labelOf={(u)=>u.name} onChange={(user)=>set({user})} placeholder="Select user"/></StField>}
    {plan.method === 'team' && <StField label="Team" width="auto" required><PersonSelect value={plan.team} people={teams} labelOf={(t)=>t.name} onChange={(team)=>set({team})} placeholder="Select team"/></StField>}
    {plan.method === 'roundRobin' && <StField label="Users" width="auto" required><MultiSelectMenu value={plan.users} options={people.map(u => ({value:u.id, label:u.name}))} placeholder="Select users" onChange={(v)=>set({users:v})}/></StField>}
  </>;
}

/* Deactivate user: they lose access and their seat is freed — once someone has taken over what they
   hold (Deactivate User stays off until then); holding nothing, the plain confirmation. */
function DeactivateUserModal({user, users, onCancel, onConfirm}){
  const [plan, setPlan] = React.useState(NEW_HAND_OVER);
  const hub = useRecordHub(), people = assignableUsers(users, hub && hub.data).filter(u => u.id !== user.id);
  const held = useHoldings([user]), needs = heldCount(held) > 0, mayHand = !needs || handOverCan();
  return (
    <StModal title="Deactivate User" primary="Deactivate User" danger canSubmit={mayHand && (!needs || handOverReady(plan, hub.data, people))} onCancel={onCancel} onSubmit={()=>mayHand && onConfirm(needs ? plan : null)}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{needs ? `Before ${user.name} is deactivated, someone takes over what they hold.` : `${user.name} will lose access to the CRM and their seat will be freed.`}</div>
      {needs && !mayHand && <div style={{fontSize:13, color:T.red}}>Handing over their records needs Assign Owner.</div>}
      {needs && mayHand && <HandOverFields held={held} people={people} plan={plan} setPlan={setPlan}/>}
    </StModal>
  );
}
/* Delete user: someone takes over what they hold first (handOverWork — the records each a recorded
   owner change); their past activity keeps their name. The user and their seat go. */
function DeleteUserModal({user, users, onCancel, onConfirm}){
  const [plan, setPlan] = React.useState(NEW_HAND_OVER);
  const hub = useRecordHub(), people = assignableUsers(users, hub && hub.data).filter(u => u.id !== user.id);
  const held = useHoldings([user]), needs = heldCount(held) > 0, mayHand = !needs || handOverCan();
  return (
    <StModal title="Delete User" primary="Delete User" danger canSubmit={mayHand && (!needs || handOverReady(plan, hub.data, people))} onCancel={onCancel} onSubmit={()=>mayHand && onConfirm(needs ? plan : null)}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>
        {needs ? `Before ${user.name} is deleted, someone takes over what they hold.` : `${user.name} will be deleted.`} Their past activity keeps their name. This can't be undone.
      </div>
      {needs && !mayHand && <div style={{fontSize:13, color:T.red}}>Handing over their records needs Assign Owner.</div>}
      {needs && mayHand && <HandOverFields held={held} people={people} plan={plan} setPlan={setPlan}/>}
    </StModal>
  );
}

/* Bulk Deactivate of the users ticked (those it applies to; `skipped`: the others): what
   they hold together, counted, and the one person — not one of them (`people`) — who takes it
   over. Delete: then Delete typed to confirm. */
function BulkUsersModal({kind, users, skipped, people, onCancel, onConfirm}){
  const [plan, setPlan] = React.useState(NEW_HAND_OVER);
  const [typed, setTyped] = React.useState('');
  const hub = useRecordHub();
  const held = useHoldings(users);
  const n = users.length, del = kind === 'delete', needs = heldCount(held) > 0, mayHand = !needs || handOverCan();
  const skip = skipped ? ` ${bulkPlural(skipped, 'user')} can't be ${del ? 'deleted' : 'deactivated'} and will be skipped.` : '';
  const before = `Before ${n === 1 ? `${users[0].name} is` : 'they are'} ${del ? 'deleted' : 'deactivated'}, someone takes over what they hold.`;
  return (
    <StModal title={`${del ? 'Delete' : 'Deactivate'} ${bulkPlural(n, 'User')}`} primary={del ? 'Delete' : 'Deactivate'} danger
      canSubmit={mayHand && (!needs || handOverReady(plan, hub.data, people)) && (!del || typed === 'Delete')} onCancel={onCancel} onSubmit={()=>mayHand && onConfirm(needs ? plan : null)}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>
        {del ? `${needs ? `${before} ` : ''}${n === 1 ? "Their past activity keeps their name. This can't be undone." : "Their past activity keeps their names. This can't be undone."}`
          : needs ? before
          : n === 1 ? `${users[0].name} will lose access to the CRM and their seat will be freed.`
          : 'They lose access to the CRM and their seats are freed.'}{skip}
      </div>
      {needs && !mayHand && <div style={{fontSize:13, color:T.red}}>Handing over their records needs Assign Owner.</div>}
      {needs && mayHand && <HandOverFields held={held} people={people} plan={plan} setPlan={setPlan}/>}
      {del && <input value={typed} onChange={e=>setTyped(e.target.value)} placeholder="Type Delete to confirm" aria-label="Type Delete to confirm" style={fieldInput}/>}
    </StModal>
  );
}

function UsersModule({data, setData, onStub, focus}){
  const hub = useRecordHub();
  const [editing, setEditing] = React.useState(null);
  const [deactivating, setDeactivating] = React.useState(null);
  const [cancelling, setCancelling] = React.useState(null);   // a pending invite being cancelled
  const [deleting, setDeleting] = React.useState(null);
  const [editingUser, setEditingUser] = React.useState(null);   // the user open in Edit User (id)
  const [addingUser, setAddingUser] = React.useState(false);
  const [changingSeat, setChangingSeat] = React.useState(null);
  const [changingTeam, setChangingTeam] = React.useState(null);
  const [notifUser, setNotifUser] = React.useState(null);   // the user whose notification preset is being chosen
  const [viewingId, setViewingId] = React.useState(null);   // an active user whose details are open
  const viewing = viewingId && data.users.find(u => u.id === viewingId);
  // A user's Country / Language / Designation — read wherever user properties are (owner panel, workflows).
  const saveProfile = (id, patch) => saveUserProfileIn(setData, id, patch);
  const me = accessUser(), listAll = usersListAll();
  const rows = React.useMemo(()=>data.users.filter(u => listAll || (me && (u.id === me.id || (me.teamId && u.teamId === me.teamId))))
    .map(u => ({...u, seat:(seatOfUser(data.seats, u.id) || {}).type || '', team:teamName(data.teams, u.teamId), notifPreset:(notifPresetOfUser(data, u) || {}).name || ''})),
    [data.users, data.seats, data.teams, data.notificationPresets, listAll, me && me.id]);
  /* Bulk Actions: Reactivate, Deactivate and Delete — the row ⋯'s, for each ticked user they apply
     to (with the permission; never yourself, and one Super Admin always stays active). */
  const [bulkUsers, setBulkUsers] = React.useState(null);   // {kind, users, skipped, clear}
  const pickUsers = (ids, ok) => { const all = ids.map(id => data.users.find(u => u.id === id)).filter(Boolean);
    let admins = data.users.filter(x => x.status === 'Activated' && x.preset === SUPER_ADMIN).length;
    const list = all.filter(ok).filter(u => sameEmail(u.email, CURRENT_USER.email) ? false
      : u.preset === SUPER_ADMIN && u.status === 'Activated' ? (admins > 1 ? (admins--, true) : false) : true);
    return {users:list, skipped:all.length - list.length}; };
  const bulkOpen = (kind, verb, ids, clear, ok) => { const picked = pickUsers(ids, ok);
    if(!picked.users.length) return hub && hub.toast(`None of these users can be ${verb}`);
    setBulkUsers({kind, ...picked, clear}); };
  const bulkActions = (ids, clear) => [
    {label:'Reactivate', onClick:()=>{ const {users, skipped} = pickUsers(ids, u => u.status === 'Deactivated' && reactivateCan(u));   // a pending invite isn't reactivated (it activates at first sign-in)
      if(users.length) setData(d => ({...d, users:d.users.map(u => users.some(x => x.id === u.id) ? {...u, status:'Activated'} : u)}));
      clear(); hub && hub.toast(`${bulkPlural(users.length, 'user')} reactivated${skipped ? ` · ${skipped} skipped` : ''}`); }},
    {label:'Deactivate', danger:true, onClick:()=>bulkOpen('deactivate', 'deactivated', ids, clear, u => u.status === 'Activated' && userAdminCan('users', 'deactivate', u))},
    {label:'Delete', danger:true, onClick:()=>bulkOpen('delete', 'deleted', ids, clear, u => userAdminCan('users', 'delete', u))},
  ];
  /* Deactivating users: what they hold goes to `to` first (handOverWork) — never while they still
     hold any. Then they lose access and their seats are freed. */
  const deactivateUsers = (list, to) => {
    if(to) handOverWork(hub, list, to);
    else if(heldCount(userHoldings(hub, list))) return;
    const ids = list.map(u => u.id);
    setData(d => ({...d, users:d.users.map(u => ids.includes(u.id) ? {...u, status:'Deactivated'} : u), seats:d.seats.map(st => ids.includes(st.assigneeId) ? {...st, assigneeId:null} : st)}));
  };
  // Deleting users: what they hold to `to` (handOverWork — the records each a recorded owner change); their names stay readable in history.
  const deleteUsers = (list, to) => {
    const ids = list.map(u => u.id);
    if(to) handOverWork(hub, list, to);
    /* Their name stays readable in history (deletedUsers — owner changes, notes); a team they led has no lead. */
    setData(d => ({...d, users:d.users.filter(u => !ids.includes(u.id)), seats:d.seats.map(st => ids.includes(st.assigneeId) ? {...st, assigneeId:null} : st),
      teams:(d.teams || []).map(t => ids.includes(t.leadId) ? {...t, leadId:null} : t),
      deletedUsers:[...(d.deletedUsers || []).filter(x => !ids.includes(x.id)), ...list.map(u => ({id:u.id, name:u.name, email:u.email}))]}));
    // Out of this CRM instance for the Organization too, so it doesn't add them back (workspaces.jsx).
    list.forEach(u => leaveCrm(u));
  };
  const schema = {
    bulkActions,
    properties:USER_PROPERTIES, filterProps:USER_FILTER_PROPS, selectValues:{...USER_SELECT_VALUES, team:(data.teams || []).map(t => t.name), preset:[...new Set(data.presets.map(p => p.name))], notifPreset:notificationPresetsOf(data).map(p => p.name)},
    noun:'user', searchKeys:['name', 'email'], canCreateProperty:false, actionsWidth:330,   // room for Edit Permissions and Notification Preset beside the ⋯ menu
    renderCell: (key, u) => key === 'name'
      // An active user opens their details (the Record Owner profile, editable here).
      ? <ContactName name={u.name} onOpen={()=>u.status === 'Activated' ? setViewingId(u.id) : onStub(u.name)} style={{fontSize:'inherit', fontWeight:500}}/>
      : key === 'status' && u.status ? <StatusPill status={u.status} map={STATUS_PILLS}/>
      : undefined,
    /* Settings & Administration: Edit Permissions with Permission Management (Assign or Edit) — never one's own, unless a Super Admin;
       Edit User, Change Seat and Change Team with Users & Teams → Edit; Deactivate and Delete with
       their own — each for Their Team users or All users. */
    renderActions: (u) => { const can = (action) => userAdminCan('users', action, u);
      const canPerms = u.status === 'Activated' && permissionsEditableBy(u) && userAdminCan('permissions', 'edit', u);
      /* Edit Permissions is also a text action of its own beside the menu (2026-11-17; the Actions column wider for it — `actionsWidth`), for whoever the menu offers it to. */
      // Notification Preset (2026-11-23): its own text action, for whoever may assign it to this user (Notifications → Assign).
      const canNotif = u.status !== 'Deactivated' && userAdminCan('notifications', 'assign', u);
      return <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:8}}>
        <span onMouseDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} style={{display:'flex', gap:14, whiteSpace:'nowrap'}}>{actAsCan(u) && <StTextAction label="Act As" onClick={()=>actAs(u)}/>}
          {canPerms && <StTextAction label="Edit Permissions" onClick={()=>setEditing(u)}/>}
          {canNotif && <StTextAction label="Notification Preset" onClick={()=>setNotifUser(u)}/>}</span>
        <RowActionsMenu title="User Actions" items={[
        ...(actAsCan(u) ? [{label:'Act As', onClick:()=>actAs(u)}] : []),
        // Seats and permissions are for activated users (a deactivated user holds none); Reactivate brings one back, with no seat until given one.
        ...(canPerms ? [{label:'Edit Permissions', onClick:()=>setEditing(u)}] : []),
        ...(canNotif ? [{label:'Change Notification Preset', onClick:()=>setNotifUser(u)}] : []),
        // Change Seat: Assign Seats and Edit Permissions; Change Team: Edit User with All Users (2026-11-26).
        // Edit User: any of their properties this person may edit — their own with Edit Own Profile (2026-12-10).
        ...(userPropEditAny(data, u) ? [{label:'Edit User', onClick:()=>setEditingUser(u.id)}] : []),
        ...(u.status === 'Activated' && seatChangeCan(u) ? [{label:'Change Seat', onClick:()=>setChangingSeat(u)}] : []),
        ...(userTeamChangeCan(u) ? [{label:'Change Team', onClick:()=>setChangingTeam(u)}] : []),
        // A pending invite: send it again, or take it back (the person is removed before ever joining).
        // Whoever sent the invite, or Delete User for All Users (2026-11-26).
        ...(u.status === 'Pending' && inviteCan(u) ? [{label:'Resend Invite', onClick:()=>{ setData(d => ({...d, users:d.users.map(x => x.id === u.id ? {...x, invitedAt:new Date().toISOString()} : x)})); hub && hub.toast(`Invite sent again to ${u.email}`); }},
          {label:'Cancel Invite', danger:true, onClick:()=>setCancelling(u)}] : []),
        ...(reactivateCan(u) && u.status === 'Deactivated' ? [{label:'Reactivate User', onClick:()=>setData(d => ({...d, users:d.users.map(x => x.id === u.id ? {...x, status:'Activated'} : x)}))}] : []),
        // Not yourself, and not the last Super Admin: someone must be able to run the CRM.
        ...(can('deactivate') && u.status === 'Activated' ? [{label:'Deactivate User', disabled:protectedUser(u), onClick:()=>!protectedUser(u) && setDeactivating(u)}] : []),
        ...(can('delete') ? [{label:'Delete User', danger:!protectedUser(u), disabled:protectedUser(u), onClick:()=>!protectedUser(u) && setDeleting(u)}] : []),
      ]}/></div>; },
  };
  const activeSuperAdmins = data.users.filter(x => x.status === 'Activated' && x.preset === SUPER_ADMIN);
  const protectedUser = (u) => sameEmail(u.email, CURRENT_USER.email) || (u.preset === SUPER_ADMIN && u.status === 'Activated' && activeSuperAdmins.length <= 1);
  return (
    <RecordViewsModule schema={schema} rows={rows} columns={USER_COLUMNS} focus={focus}
      defaultViews={USER_DEFAULT_VIEWS.map(v => ({id:v.id, name:v.name, filters:isFilter('status', v.status), sort:{key:'name', dir:'asc'}, ...(v.addOnce ? {addOnce:true} : {})}))}
      actions={(btn) => <>
        <button onClick={()=>onStub('Export')} style={btn}><Icon name="export" size={13} color={T.gray600}/> Export</button>
        {/* Add user — the Contacts toolbar's icon-only + after Export (Users & Teams → Add users). */}
        {userAdminCan('users', 'add') && <NewButton label="New User" onClick={()=>setAddingUser(true)}/>}
      </>}>
      {viewing && <OwnerProfilePanel key={viewing.id} name={viewing.id} user={viewing} editable={(key)=>userPropEditCan(viewing, key)} fixed properties={data.properties.filter(p => p.objectId === 'users' && !p.archived)} onClose={()=>setViewingId(null)} onSaveProfile={(patch)=>saveProfile(viewing.id, patch)}/>}
      {editingUser && data.users.some(u => u.id === editingUser) && <UserEditPanel data={data} setData={setData} user={data.users.find(u => u.id === editingUser)}
        onStub={onStub} onClose={()=>setEditingUser(null)}/>}
      {changingSeat && <ChangeSeatModal data={data} user={changingSeat} onClose={()=>setChangingSeat(null)}
        onSave={(type) => { setData(d => ({...d, seats:assignSeat(d.seats, changingSeat.id, type)})); setChangingSeat(null); }}/>}
      {changingTeam && <ChangeTeamModal data={data} user={changingTeam} onClose={()=>setChangingTeam(null)}
        onSave={(teamId) => { setData(d => ({...d, users:d.users.map(u => u.id === changingTeam.id ? {...u, teamId} : u),
          // Leading the team they leave: that team has no lead until one is chosen.
          teams:(d.teams || []).map(t => t.leadId === changingTeam.id && t.id !== teamId ? {...t, leadId:null} : t)})); setChangingTeam(null); }}/>}
      {notifUser && <AssignNotificationPresetModal data={data} user={notifUser} onClose={()=>setNotifUser(null)}
        onSave={(presetId) => { setData(d => withNotifPresetHistory(d, {...d, users:d.users.map(u => u.id === notifUser.id ? {...u, notifPresetId:presetId} : u)})); setNotifUser(null); }}/>}
      {addingUser && <AddUserModal data={data} onStub={onStub} onClose={()=>setAddingUser(false)}
        onAdd={(u0, setPermissions) => { const u = {...u0, invitedBy:(accessUser() || {}).id || null};
          setData(d => ({...d, users:[...d.users, u]}));
          // A CRM user is one of the Organization's users, with this CRM instance (workspaces.jsx).
          joinOrganization(u);
          setAddingUser(false);
          hub && hub.toast(`Invite sent to ${u.email}`);
          // Save and Set Permission: straight into Edit Permissions for the new user.
          if(setPermissions) setEditing({...u, seat:'', team:teamName(data.teams, u.teamId)});
        }}/>}
      {cancelling && <StModal title="Cancel Invite" primary="Cancel Invite" danger onCancel={()=>setCancelling(null)}
        onSubmit={()=>{ const id = cancelling.id; setData(d => ({...d, users:d.users.filter(u => u.id !== id), seats:d.seats.map(st => st.assigneeId === id ? {...st, assigneeId:null} : st)}));
          leaveCrm(cancelling); hub && hub.toast(`Invite to ${cancelling.email} cancelled`); setCancelling(null); }}>
        <div style={{fontSize:13, color:T.gray600}}>{cancelling.name} won't be able to join with this invite.</div>
      </StModal>}
      {deactivating && <DeactivateUserModal user={deactivating} users={data.users} onCancel={()=>setDeactivating(null)}
        onConfirm={(to) => { deactivateUsers([deactivating], to); setDeactivating(null); }}/>}
      {deleting && <DeleteUserModal user={deleting} users={data.users} onCancel={()=>setDeleting(null)}
        onConfirm={(to) => { deleteUsers([deleting], to); setDeleting(null); }}/>}
      {bulkUsers && <BulkUsersModal kind={bulkUsers.kind} users={bulkUsers.users} skipped={bulkUsers.skipped}
        people={assignableUsers(data.users, data).filter(u => !bulkUsers.users.some(x => x.id === u.id))} onCancel={()=>setBulkUsers(null)}
        onConfirm={(to) => { const {kind, users, clear} = bulkUsers;
          if(kind === 'delete') deleteUsers(users, to);
          else deactivateUsers(users, to);
          clear(); setBulkUsers(null); }}/>}
      {editing && <EditPermissionsDrawer user={editing} seats={data.seats} presets={data.presets} onStub={onStub} onClose={()=>setEditing(null)}
        onCreatePreset={(p) => setData(d => ({...d, presets:[...d.presets, p]}))}
        onSave={({seat, ...patch}) => {
          setData(d => ({...d,
            seats: seat && seat !== editing.seat && seatChangeCan(editing) ? assignSeat(d.seats, editing.id, seat) : d.seats,
            users: d.users.map(u => u.id === editing.id ? {...u, ...patch} : u)}));
          setEditing(null);
        }}/>}
    </RecordViewsModule>
  );
}

/* Add User — users come only from HRMS: search an employee and pick them (their name and email
   carry over); Send Invite emails them an invite and they're Pending until they sign in. An employee who isn't in HRMS yet has to be added there
   first ("Add employee first" — not defined yet). The new user starts with no seat, team or
   preset. The Employee ↔ User relationship beyond this is not defined yet. */
function AddUserModal({data, onClose, onAdd, onStub}){
  const [query, setQuery] = React.useState('');
  const [picked, setPicked] = React.useState(null);
  const status = 'Pending';   // invited: Pending until they sign in
  const [teamId, setTeamId] = React.useState('');
  const isUser = (em) => data.users.some(u => u.email.toLowerCase() === em.trim().toLowerCase());
  const q = query.trim().toLowerCase();
  const results = q ? data.people.filter(p => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)).slice(0, 6) : [];
  const ok = !!status && !!picked && !isUser(picked.email);
  const add = (setPermissions) => onAdd({
    id:`u-${Date.now()}`, name:picked.name, email:picked.email, personId:picked.id, peopleId:picked.peopleId,
    status, invitedAt:new Date().toISOString(), teamId:teamId || null, preset:'', access:'manual', lastActive:null, created:stToday(), permissions:DEFAULT_CONTACT_PERMISSIONS(),
  }, setPermissions);
  return (
    <StModal title="Add User" primary="Send Invite" canSubmit={ok} onCancel={onClose} onSubmit={()=>add(false)} width={820}
      textAction={{label:'Save and Set Permission', disabled:!ok, onClick:()=>add(true)}}>
      {/* The Add Property structure: two columns, one vertical separator, no boxes. */}
      <div style={{display:'grid', gridTemplateColumns:'minmax(0, 1fr) minmax(0, 1fr)', alignItems:'stretch'}}>
        <div style={{display:'flex', flexDirection:'column', gap:14, minWidth:0, paddingRight:24}}>
          <div>
            <label style={fieldLabel} htmlFor="add-user-search">Search Employees in HRMS<Req/></label>
            <div style={{position:'relative'}}>
              <div style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', display:'flex'}}><Icon name="search" size={13} color={T.gray400}/></div>
              <input id="add-user-search" autoFocus value={query} onChange={e=>{ setQuery(e.target.value); setPicked(null); }} placeholder="Name or email" style={{...fieldInput, paddingLeft:30}}/>
            </div>
            {q && (
              /* Results as plain rows with a single divider between them — no box. */
              <div style={{marginTop:8, maxHeight:280, overflowY:'auto'}}>
                {results.map((p, i) => {
                  const already = isUser(p.email), on = picked && picked.id === p.id;
                  return (
                    <div key={p.id} onClick={()=>!already && setPicked(p)} style={{display:'flex', alignItems:'center', gap:10, padding:'8px 6px', cursor: already ? 'default' : 'pointer',
                      background: on ? T.blueLight : 'transparent', borderRadius: on ? 6 : 0, borderTop: i ? `1px solid ${T.border}` : 'none', opacity: already ? .55 : 1}}>
                      <Avatar name={p.name} size={24}/>
                      <div style={{flex:1, minWidth:0}}>
                        <div style={{fontSize:13, fontWeight:500, color:T.attioText}}>{p.name}</div>
                        <div style={{fontSize:12, color:T.gray600, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{p.email}</div>
                      </div>
                      {already ? <span style={{fontSize:12, color:T.gray600}}>Already a user</span> : on && <Icon name="check" size={12} color={T.blue}/>}
                    </div>
                  );
                })}
                {!results.length && <div style={{padding:'10px 0', fontSize:12.5, color:T.gray400}}>No employee matches "{query.trim()}".</div>}
              </div>
            )}
          </div>
          {/* The login / create-account prompt pattern. */}
          <div style={{fontSize:13, color:T.gray600, paddingTop:2}}>
            Don't have an employee right now?{' '}
            <button onClick={()=>onStub('Add employee first')} className={LINK_CLASS} style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:13, fontWeight:500, color:T.attioText}}>Add employee first</button>
          </div>
        </div>

        {/* Right — Team: single-select, searchable (as Add Property → Object). */}
        <div style={{minWidth:0, paddingLeft:24, borderLeft:`1px solid ${T.border}`, display:'flex', flexDirection:'column', gap:14}}>
          <div>
            <label style={fieldLabel}>Team</label>
            <SearchableSelect value={teamId} options={data.teams.map(t => ({value:t.id, label:t.name}))} onChange={setTeamId}
              placeholder="Select team" searchPlaceholder="Search teams"/>
          </div>
        </div>
      </div>
    </StModal>
  );
}

/* Change Seat: pick a seat type (with what's left); the user moves to a free seat of it. */
function ChangeSeatModal({data, user, onClose, onSave}){
  const current = (seatOfUser(data.seats, user.id) || {}).type || '';
  const [type, setType] = React.useState(current || SEAT_TYPES[0].key);
  const n = seatsAvailable(data.seats, type, user.id);
  return (
    <StModal title="Change Seat" primary="Change Seat" canSubmit={type !== current && n > 0} onCancel={onClose} onSubmit={()=>onSave(type)}>
      <div style={stTextB}>{user.name} · {current ? `Currently ${current}` : 'No seat'}</div>
      <div>
        <label style={fieldLabel}>Seat Type<Req/></label>
        <StSelect value={type} onChange={setType} options={SEAT_TYPES.map(st => {
          const left = seatsAvailable(data.seats, st.key, user.id);
          return {value:st.key, label:`${st.key}: ${availableLabel(left)}`, disabled: left <= 0 && st.key !== current};
        })}/>
      </div>
    </StModal>
  );
}

/* Change Team: pick the team the user belongs to. */
function ChangeTeamModal({data, user, onClose, onSave}){
  const [teamId, setTeamId] = React.useState(user.teamId || '');
  return (
    <StModal title="Change Team" primary="Change Team" canSubmit={!!teamId && teamId !== user.teamId} onCancel={onClose} onSubmit={()=>onSave(teamId)}>
      <div style={stTextB}>{user.name} · {user.teamId ? `Currently ${teamName(data.teams, user.teamId)}` : 'No team'}</div>
      <div>
        <label style={fieldLabel}>Team<Req/></label>
        <PersonSelect value={teamId} people={data.teams} labelOf={t => t.name} onChange={setTeamId} placeholder="Select team"/>
      </div>
    </StModal>
  );
}

/* ── Seats ── every seat, assigned or not. Views: one per seat type, then Empty (unassigned). */
const SEAT_PROPERTIES = [
  {key:'id', label:'Seat ID', width:140}, {key:'type', label:'Seat Type', width:200},
  {key:'person', label:'Assigned User', width:240}, {key:'status', label:'Status', width:160},
];
const SEAT_FILTER_PROPS = [
  {key:'id', label:'Seat ID', type:'text'}, {key:'type', label:'Seat Type', type:'select'},
  {key:'person', label:'Assigned User', type:'text'}, {key:'status', label:'Status', type:'select'},
];
const SEAT_VIEWS = [
  ...SEAT_TYPES.map(st => ({id:`sv-${SEAT_PREFIX[st.key]}`, name:st.key, filters:isFilter('type', st.key)})),
  {id:'sv-empty', name:'Empty', filters:isFilter('status', 'Unassigned')},
];
// People who can be given a seat: any activated user (assigning moves them).
const assignablePeople = (data) => data.users.filter(u => SEAT_HOLDING_STATUSES.includes(u.status));
const personOptionLabel = (data, u) => { const s = seatOfUser(data.seats, u.id); return s ? `${u.name} · ${s.type} (${s.id})` : `${u.name} · No seat`; };

/* Seats: every seat, its holder and status. The client's administrators assign and reassign them
   (the row ⋯) and ask Sales for more (Contact Sales — not defined yet).
   The ERP Admin (2026-11-26, workspaces.jsx ERP_ADMIN) controls the seats instead:
     Change Seats — each type's total. Raising adds seats; lowering removes unassigned seats first,
       and below the seats in use the ERP Admin ticks which users lose theirs (exactly as many as
       must go) — then the hand-over below.
     Remove Seat — the row ⋯ (beside Assign / Reassign Seat); Bulk Actions → Remove Seats, the
       ticked ones.
     A seat someone is on goes as Deactivate User does: what they hold is handed over
       (HandOverFields: a person, a team in turn or Round-Robin), then they're deactivated. Or —
       the modal's text action, Remove Without Reassignment, confirmed in a second modal — they're
       deactivated still holding it (it stays theirs until someone reassigns it).
     Seat History — every change: when, what, Full and View totals before → after, who it
       deactivated (and whether without reassignment). */
// The highest ID number each type has had, so a removed seat's ID is never given again.
const seatCountersOf = (d) => Object.fromEntries(SEAT_TYPES.map(st => { const pre = SEAT_PREFIX[st.key];
  return [pre, Math.max(((d.seatCounters || {})[pre]) || 0, 0, ...(d.seats || []).filter(x => x.type === st.key).map(x => seatNo(x.id)))]; }));
// "12 Full Seats and 3 View Seats"
const seatsPhrase = (seats) => SEAT_TYPES.map(st => [seatCount(seats, st.key), st.key]).filter(([n]) => n).map(([n, k]) => bulkPlural(n, k)).join(' and ');
const seatUsers = (data, seats) => seats.map(st => st.assigneeId && data.users.find(u => u.id === st.assigneeId)).filter(Boolean);
// "Aaliyah Khan and Aamir Shah", "A, B and 3 more"
const namesPhrase = (users) => { const names = users.length <= 3 ? users.map(u => u.name) : [...users.slice(0, 2).map(u => u.name), `${users.length - 2} more`];
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] || ''; };
const filledBtn = {display:'inline-flex', alignItems:'center', gap:6, height:32, padding:'0 12px', border:'none', borderRadius:8, background:T.black, color:'#fff',
  fontSize:13, fontWeight:500, fontFamily:'inherit', cursor:'pointer', flexShrink:0, whiteSpace:'nowrap'};
function SeatsModule({data, setData, onStub}){
  const hub = useRecordHub(), erpAdmin = typeof isErpAdmin === 'function' && isErpAdmin();
  const [reassigning, setReassigning] = React.useState(null);
  const [changing, setChanging] = React.useState(false);
  const [removing, setRemoving] = React.useState(null);   // {seats, title, primary, totals?, clear?}
  const [history, setHistory] = React.useState(false);
  const rows = React.useMemo(()=>data.seats.map(st => ({...st, person:personName(data.users, st.assigneeId), status: st.assigneeId ? 'Assigned' : 'Unassigned'})),
    [data.seats, data.users]);
  /* The seats go (then, for Change Seats, the totals are set); the people on them hand over what
     they hold (`plan`) — or, `keep`, are deactivated still holding it — and are deactivated. */
  const apply = (seats, plan, keep, totals) => {
    const ids = new Set(seats.map(st => st.id)), users = seatUsers(data, seats);
    if(users.length && plan) handOverWork(hub, users, plan);
    else if(users.length && !keep && heldCount(userHoldings(hub, users))) return;
    const uids = users.map(u => u.id);
    setData(d => { let x = {...d, seatCounters:seatCountersOf(d), seats:d.seats.filter(st => !ids.has(st.id)), users:d.users.map(u => uids.includes(u.id) ? {...u, status:'Deactivated'} : u)};
      if(totals) SEAT_TYPES.forEach(st => { x = withSeatTotal(x, st.key, totals[st.key]); });
      return {...x, seatHistory:[...(d.seatHistory || []), seatHistoryEntry(totals ? 'Seats changed' : 'Seats removed', seatTotals(d.seats), seatTotals(x.seats),
        {deactivated:users.map(u => u.name), ...(users.length && keep ? {withoutReassignment:true} : {})})]}; });
    removing && removing.clear && removing.clear();
    setRemoving(null); setChanging(false);
    hub && hub.toast(`${totals ? 'Seats changed' : `${seatsPhrase(seats)} removed`}${users.length ? ` · ${bulkPlural(users.length, 'user')} deactivated` : ''}`);
  };
  // Change Seats: straight through when no one loses a seat; else the hand-over first.
  const changeSeats = (totals, picked) => picked.length
    ? setRemoving({seats:picked, title:'Change Seats', primary:'Save Changes', totals})
    : apply([], null, false, totals);
  const schema = {
    properties:SEAT_PROPERTIES, filterProps:SEAT_FILTER_PROPS, selectValues:{type:USER_SEATS, status:['Assigned', 'Unassigned']},
    noun:'seat', searchKeys:['id', 'person'], fillWidth:true, canCreateProperty:false,
    // The ERP Admin's Bulk Actions: Remove Seats — the ticked ones.
    ...(erpAdmin ? {bulkActions:(ids, clear) => [{label:'Remove Seats', danger:true,
      onClick:()=>{ const seats = ids.map(id => data.seats.find(st => st.id === id)).filter(Boolean); if(seats.length) setRemoving({seats, title:`Remove ${bulkPlural(seats.length, 'Seat')}`, primary:'Remove Seats', clear}); }}]} : {}),
    renderCell: (key, r) => key === 'person' && r.person
      ? <ContactName name={r.person} onOpen={()=>onStub(r.person)} style={{fontSize:'inherit', fontWeight:500}}/>
      : key === 'status' && r.status ? <StatusPill status={r.status} map={STATUS_PILLS}/> : undefined,
    // The ⋯ menu: Assign seat when it's empty, Reassign seat when it's held — and, for the ERP Admin, Remove Seat.
    // Assign / Reassign: Assign Seats and Edit Permissions for whoever holds it (2026-11-26).
    renderActions: (r) => <RowActionsMenu title="Seat Actions" items={[...(!r.assigneeId || seatChangeCan(data.users.find(u => u.id === r.assigneeId)) ? [{label: r.assigneeId ? 'Reassign Seat' : 'Assign Seat', onClick:()=>setReassigning(r)}] : []),
      ...(erpAdmin ? [{label:'Remove Seat', danger:true, onClick:()=>setRemoving({seats:[r], title:'Remove Seat', primary:'Remove Seat'})}] : [])]}/>,
  };
  return (
    <RecordViewsModule schema={schema} rows={rows} columns={SEAT_PROPERTIES.map(p => p.key)} defaultViews={SEAT_VIEWS}
      actions={(btn) => !erpAdmin
        /* Seat counts are set by the ERP Admin, so the client asks through Contact Sales (not defined yet). */
        ? <button onClick={()=>onStub('Contact Sales')} style={btn}>Contact Sales</button>
        : <>
          <button onClick={()=>setHistory(true)} style={btn}>Seat History</button>
          <button onClick={()=>setChanging(true)} style={filledBtn}>Change Seats</button>
        </>}>
      {reassigning && <ReassignSeatModal data={data} seat={reassigning} onClose={()=>setReassigning(null)}
        onAssign={(uid) => { setData(d => ({...d, seats:assignSeat(d.seats, uid, reassigning.type, reassigning.id)})); setReassigning(null); }}/>}
      {changing && <ChangeSeatsModal data={data} onClose={()=>setChanging(false)} onSave={changeSeats}/>}
      {removing && <RemoveSeatsModal data={data} seats={removing.seats} title={removing.title} primary={removing.primary} totals={removing.totals}
        onCancel={()=>setRemoving(null)} onConfirm={(plan, keep)=>apply(removing.seats, plan, keep, removing.totals)}/>}
      {history && <SeatHistoryModal entries={data.seatHistory || []} onClose={()=>setHistory(false)}/>}
    </RecordViewsModule>
  );
}

/* Change Seats: each type's total. Below the seats in use, the users who lose theirs are ticked —
   exactly as many as must go (unassigned seats go first). */
function ChangeSeatsModal({data, onClose, onSave}){
  const [totals, setTotals] = React.useState(() => seatTotals(data.seats));
  const [picked, setPicked] = React.useState(() => new Set());   // seat IDs whose users lose them
  const now = seatTotals(data.seats);
  const need = (k) => String(totals[k]) === '' ? 0 : Math.max(0, seatsInUse(data.seats, k) - Number(totals[k]));
  const pickedOf = (k) => data.seats.filter(st => st.type === k && st.assigneeId && picked.has(st.id));
  const valid = SEAT_TYPES.every(st => String(totals[st.key]) !== '' && pickedOf(st.key).length === need(st.key));
  const changed = SEAT_TYPES.some(st => Number(totals[st.key]) !== now[st.key]);
  const toggle = (id) => setPicked(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const setTotal = (k, v) => { setTotals(t => ({...t, [k]:v}));
    // Fewer to remove now: the ticks beyond it go, the last ticked first.
    const left = v === '' ? 0 : Math.max(0, seatsInUse(data.seats, k) - Number(v));
    setPicked(p => { const mine = [...p].filter(id => (data.seats.find(st => st.id === id) || {}).type === k);
      if(mine.length <= left) return p; const n = new Set(p); mine.slice(left).forEach(id => n.delete(id)); return n; }); };
  return (
    <StModal title="Change Seats" primary="Save Changes" width={480} canSubmit={valid && changed} onCancel={onClose}
      onSubmit={()=>onSave(Object.fromEntries(SEAT_TYPES.map(st => [st.key, Number(totals[st.key])])), data.seats.filter(st => picked.has(st.id)))}>
      {SEAT_TYPES.map(st => { const used = seatsInUse(data.seats, st.key), n = need(st.key), mine = pickedOf(st.key).length;
        const holders = data.seats.filter(x => x.type === st.key && x.assigneeId).map(x => ({seat:x, user:data.users.find(u => u.id === x.assigneeId)})).filter(h => h.user)
          .sort((a, b) => a.user.name.localeCompare(b.user.name));
        return <div key={st.key}>
          <label style={{...fieldLabel, display:'flex', justifyContent:'space-between'}}><span>{st.key}s<Req/></span><span style={{color:T.attioMuted}}>{used} in use</span></label>
          <input type="number" min={0} step={1} value={totals[st.key]} aria-label={`${st.key}s`}
            onChange={e=>setTotal(st.key, e.target.value === '' ? '' : Math.max(0, Math.floor(Number(e.target.value))))} style={fieldInput}/>
          {n > 0 && <div style={{marginTop:10}}>
            <div style={{display:'flex', justifyContent:'space-between', fontSize:12.5, color:T.gray600, marginBottom:6}}>
              <span>Pick {bulkPlural(n, 'user')} to remove</span><span style={{color: mine === n ? T.attioMuted : T.red}}>{mine} of {n}</span></div>
            <div style={{maxHeight:200, overflow:'auto', border:`1px solid ${T.border}`, borderRadius:8, padding:4}}>
              {holders.map(({seat, user}) => { const on = picked.has(seat.id), full = !on && mine >= n;
                return <label key={seat.id} style={{display:'flex', alignItems:'center', gap:10, padding:'6px 8px', borderRadius:6, fontSize:13, color: full ? T.gray400 : T.attioText, cursor: full ? 'default' : 'pointer'}}>
                  <input type="checkbox" checked={on} disabled={full} onChange={()=>toggle(seat.id)}/>
                  <PersonNameLines user={user}/>
                  <span style={{color:T.attioMuted, fontSize:12}}>{seat.id}</span>
                </label>; })}
            </div>
          </div>}
        </div>; })}
    </StModal>
  );
}

/* Removing seats people are on: who takes over what they hold before they're deactivated (as
   Deactivate User). Remove Without Reassignment (the text action, bottom left) asks again, then
   they're deactivated still holding it. `totals`: Change Seats' — the totals said too. */
function RemoveSeatsModal({data, seats, title, primary = 'Remove Seats', totals, onCancel, onConfirm}){
  const [plan, setPlan] = React.useState(NEW_HAND_OVER);
  const [bare, setBare] = React.useState(false);   // the second modal: Remove Without Reassignment
  const hub = useRecordHub();
  const users = React.useMemo(() => seatUsers(data, seats), [seats]);
  const leaving = new Set(users.map(u => u.id)), people = data.users.filter(u => u.status === 'Activated' && !leaving.has(u.id));
  const held = useHoldings(users), needs = heldCount(held) > 0, named = namesPhrase(users);
  const what = totals ? `${SEAT_TYPES.filter(st => seatCount(data.seats, st.key) !== totals[st.key]).map(st => `${st.key}s: ${seatCount(data.seats, st.key)} → ${totals[st.key]}`).join(' · ')}.` : `${seatsPhrase(seats)} will be removed.`;
  return <>
    <StModal title={title} primary={primary} danger canSubmit={!needs || handOverReady(plan, hub.data, people)} onCancel={onCancel} onSubmit={()=>onConfirm(needs ? plan : null, false)}
      textAction={needs ? {label:'Remove Without Reassignment', onClick:()=>setBare(true)} : undefined}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>
        {what}{users.length ? ` ${named} will be deactivated.` : ''}{needs ? (people.length ? ' Before that, someone takes over what they hold.' : ' No one is left to take over what they hold.') : ''}
      </div>
      {needs && people.length > 0 && <HandOverFields held={held} people={people} plan={plan} setPlan={setPlan}/>}
    </StModal>
    {bare && <StModal title="Remove Without Reassignment" primary="Remove Without Reassignment" danger zIndex={110} onCancel={()=>setBare(false)} onSubmit={()=>onConfirm(null, true)}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>
        {named} will be deactivated still holding {heldCounts(held).join(' · ')}. It stays theirs until someone reassigns it.
      </div>
    </StModal>}
  </>;
}

/* Seat History: every change, newest first — Full and View totals before → after. */
function SeatHistoryModal({entries, onClose}){
  const list = [...entries].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const when = (iso) => new Date(iso).toLocaleString('en-US', {month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'});
  const delta = (e, k) => { const a = (e.before || {})[k], b = (e.after || {})[k]; return a === b ? String(b) : `${a} → ${b}`; };
  const th = {textAlign:'left', fontSize:12, fontWeight:500, color:T.attioMuted, padding:'8px 10px', borderBottom:`1px solid ${T.border}`, whiteSpace:'nowrap'};
  const td = {fontSize:13, color:T.attioText, padding:'10px', borderBottom:`1px solid ${T.attioLine}`, verticalAlign:'top'};
  return (
    <StModal title="Seat History" width={760} onCancel={onClose}>
      {!list.length ? <EmptyState compact title="No seat changes yet"/> :
        <div style={{maxHeight:'60vh', overflow:'auto', margin:'-4px -6px'}}>
          <table style={{width:'100%', borderCollapse:'collapse'}}>
            <thead><tr><th style={th}>Date</th><th style={th}>Change</th>{SEAT_TYPES.map(st => <th key={st.key} style={th}>{st.key}s</th>)}<th style={th}>By</th></tr></thead>
            <tbody>{list.map(e => <tr key={e.id}>
              <td style={{...td, whiteSpace:'nowrap'}}>{when(e.at)}</td>
              <td style={td}>{e.action}{(e.deactivated || []).length > 0 && <div style={{fontSize:12, color:T.attioMuted, marginTop:2}}>Deactivated{e.withoutReassignment ? ' without reassignment' : ''}: {e.deactivated.join(', ')}</div>}</td>
              {SEAT_TYPES.map(st => <td key={st.key} style={{...td, whiteSpace:'nowrap'}}>{delta(e, st.key)}</td>)}
              <td style={{...td, whiteSpace:'nowrap'}}>{e.by}</td>
            </tr>)}</tbody>
          </table>
        </div>}
    </StModal>
  );
}

/* The contact form's select, for people (value = user id). */
function PersonSelect({value, people, labelOf, onChange, placeholder = 'Select person'}){
  return <Dropdown value={value} onChange={onChange} placeholder={placeholder} controlStyle={fieldInput} options={people.map(u => ({value:u.id, label:labelOf(u)}))}/>;
}

/* Assign / Reassign a seat: pick the person; assigning moves them off their current seat. */
function ReassignSeatModal({data, seat, onClose, onAssign}){
  const [person, setPerson] = React.useState('');
  const people = assignablePeople(data).filter(u => u.id !== seat.assigneeId && seatChangeCan(u));
  return (
    <StModal title={seat.assigneeId ? 'Reassign Seat' : 'Assign Seat'} primary={seat.assigneeId ? 'Reassign Seat' : 'Assign Seat'} canSubmit={!!person} onCancel={onClose} onSubmit={()=>onAssign(person)}>
      <div style={stTextB}>{seat.type} · {seat.assigneeId ? `Currently ${personName(data.users, seat.assigneeId)}` : 'Unassigned'}</div>
      <div>
        <label style={fieldLabel}>Assign to<Req/></label>
        <PersonSelect value={person} people={people} labelOf={u => personOptionLabel(data, u)} onChange={setPerson}/>
      </div>
    </StModal>
  );
}

/* ── Teams ── starts with one All Teams view; Layout Settings and Save View as on Users. Team management is not defined yet. */
const TEAM_PROPERTIES = [
  {key:'name', label:'Team Name', width:240}, {key:'lead', label:'Team Lead', width:220}, {key:'users', label:'Users', width:160},
];
const TEAM_FILTER_PROPS = [
  {key:'name', label:'Team Name', type:'text'}, {key:'lead', label:'Team Lead', type:'text'},
];
/* A clickable count: just the number, underlined (the column header names what it counts). */
const countLink = (n, onClick) => (
  <button onClick={onClick} className={LINK_CLASS} style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:'inherit', color:T.attioText}}>{n}</button>
);
function TeamsModule({data, setData, onStub, openUsers}){
  const [adding, setAdding] = React.useState(false);
  const rows = React.useMemo(()=>data.teams.map(t => {
    const count = data.users.filter(u => u.teamId === t.id).length;
    return {...t, lead:personName(data.users, t.leadId), users:`${count} user${count === 1 ? '' : 's'}`, count};
  }), [data.teams, data.users]);
  const schema = {
    properties:TEAM_PROPERTIES, filterProps:TEAM_FILTER_PROPS, selectValues:{}, noun:'team', searchKeys:['name', 'lead'], fillWidth:true, canCreateProperty:false,
    // The user count opens Users filtered to this team.
    renderCell: (key, r) => key === 'users' ? countLink(r.count, ()=>openUsers({prop:'team', op:'is', value:r.name})) : undefined,
    // Create, Edit, Delete Teams (2026-11-26). Deleting a team leaves its members with no team.
    renderActions: (r) => <RowActionsMenu title="Team Actions" items={[...(teamsCan('edit') ? [{label:'Edit Team', onClick:()=>onStub(`Edit ${r.name}`)}] : []),
      ...(teamsCan('delete') ? [{label:'Delete Team', danger:true, onClick:()=>setDeleting(r)}] : [])]}/>,
  };
  const [deleting, setDeleting] = React.useState(null);
  return (
    <RecordViewsModule schema={schema} rows={rows} columns={TEAM_PROPERTIES.map(p => p.key)}
      defaultViews={[{id:'tv-all', name:'All Teams', sort:{key:'name', dir:'asc'}}]}
      actions={() => teamsCan('create') && <NewButton label="New Team" onClick={()=>setAdding(true)}/>}>
      {deleting && <StModal title="Delete Team" primary="Delete Team" danger onCancel={()=>setDeleting(null)}
        onSubmit={()=>{ const id = deleting.id; setData(d => ({...d, teams:d.teams.filter(t => t.id !== id), users:d.users.map(u => u.teamId === id ? {...u, teamId:null} : u)})); setDeleting(null); }}>
        <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{deleting.name} will be deleted{deleting.count ? `; its ${bulkPlural(deleting.count, 'user')} will have no team` : ''}. This can't be undone.</div>
      </StModal>}
      {adding && <AddTeamModal data={data} onClose={()=>setAdding(false)}
        onAdd={(team, memberIds) => {
          setData(d => ({...d, teams:[...d.teams, team], users:d.users.map(u => memberIds.includes(u.id) ? {...u, teamId:team.id} : u)}));
          setAdding(false);
        }}/>}
    </RecordViewsModule>
  );
}

/* Add Team: 1 Team Name → 2 Team Lead (any activated user) → 3 Add User. The lead joins the team
   too; members move from their current team. Detailed team management is not defined yet. */
function AddTeamModal({data, onClose, onAdd}){
  const [name, setName] = React.useState('');
  const [leadId, setLeadId] = React.useState('');
  const [members, setMembers] = React.useState([]);
  const n = name.trim();
  const taken = data.teams.some(t => t.name.toLowerCase() === n.toLowerCase());
  /* Putting someone in a new team changes their team: only those whose team the person may change
     (Edit User for All Users — userTeamChangeCan; 2026-12-01, the audit: anyone could be pulled in). */
  const activated = data.users.filter(u => u.status === 'Activated' && userTeamChangeCan(u));
  const [find, setFind] = React.useState('');
  const f = find.trim().toLowerCase();
  const listed = activated.filter(u => u.id !== leadId && (!f || u.name.toLowerCase().includes(f) || u.email.toLowerCase().includes(f)));
  const toggle = (id) => setMembers(m => m.includes(id) ? m.filter(x => x !== id) : [...m, id]);
  return (
    <StModal title="Add Team" primary="Add Team" canSubmit={!!n && !taken && !!leadId} onCancel={onClose} width={820}
      onSubmit={()=>{ const id = `team-${Date.now()}`; onAdd({id, name:n, leadId}, [...new Set([leadId, ...members])]); }}>
      {/* The Properties configuration pattern: two columns, one vertical separator, no boxes. */}
      <div style={{display:'grid', gridTemplateColumns:'minmax(0, 1fr) minmax(0, 1fr)', alignItems:'stretch'}}>
        <div style={{display:'flex', flexDirection:'column', gap:14, minWidth:0, paddingRight:24}}>
          <div>
            <label style={fieldLabel} htmlFor="team-name">Team Name<Req/></label>
            <input id="team-name" autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Canada Desk" style={fieldInput}/>
            {taken && <div style={{fontSize:12, color:T.red, marginTop:4}}>A team with this name already exists.</div>}
          </div>
          <div>
            <label style={fieldLabel}>Team Lead<Req/></label>
            <PersonSelect value={leadId} people={activated} labelOf={u => u.name} onChange={id=>{ setLeadId(id); setMembers(m => m.filter(x => x !== id)); }} placeholder="Select team lead"/>
          </div>
        </div>

        {/* Right — Add User: search, then every user with a checkbox (several at once). Plain rows
            with a single divider between them, scrolling; no box. */}
        <div style={{minWidth:0, paddingLeft:24, borderLeft:`1px solid ${T.border}`, display:'flex', flexDirection:'column'}}>
          <label style={fieldLabel} htmlFor="team-user-search">Add User</label>
          <div style={{position:'relative'}}>
            <div style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', display:'flex'}}><Icon name="search" size={13} color={T.gray400}/></div>
            <input id="team-user-search" value={find} onChange={e=>setFind(e.target.value)} placeholder="Search users" style={{...fieldInput, paddingLeft:30}}/>
          </div>
          <div style={{marginTop:8, maxHeight:280, overflowY:'auto'}}>
            {listed.map((u, i) => (
              <label key={u.id} onClick={()=>toggle(u.id)} style={{display:'flex', alignItems:'center', gap:10, padding:'10px 0', borderTop: i ? `1px solid ${T.border}` : 'none', cursor:'pointer', fontSize:13, color:T.attioText}}>
                <RowCheckbox checked={members.includes(u.id)} onChange={()=>toggle(u.id)}/>
                <PersonNameLines user={u}/>
                <span style={{fontSize:12, color:T.gray400, whiteSpace:'nowrap'}}>{teamName(data.teams, u.teamId) || 'No team'}</span>
              </label>
            ))}
            {!listed.length && <div style={{fontSize:12.5, color:T.gray400, padding:'10px 0'}}>No users match "{find.trim()}".</div>}
          </div>
          {members.length > 0 && <div style={{fontSize:12, color:T.gray600, marginTop:6}}>{members.length} selected</div>}
        </div>
      </div>
    </StModal>
  );
}

/* ── Permission Presets ── each a named, saved permission matrix for one seat type, to be applied
   to users later. Preset management is not defined yet. */
const PRESET_PROPERTIES = [
  {key:'name', label:'Preset Name', width:220}, {key:'seat', label:'Seat Type', width:220}, {key:'assigned', label:'Assigned Users', width:180},
];
const PRESET_FILTER_PROPS = [
  {key:'name', label:'Preset Name', type:'text'}, {key:'seat', label:'Seat Type', type:'select'},
];
function PresetsModule({data, setData, onStub, openUsers}){
  const [editingPreset, setEditingPreset] = React.useState(null);
  // Assigned users: users on this preset (manual access) holding a seat of the preset's type.
  const rows = React.useMemo(()=>data.presets.map(p => {
    // Every user on the preset — the same people its link lists.
    const count = data.users.filter(u => u.preset === p.name).length;
    return {...p, count, assigned:`${count} user${count === 1 ? '' : 's'}`};
  }), [data.presets, data.users, data.seats]);
  const schema = {
    properties:PRESET_PROPERTIES, filterProps:PRESET_FILTER_PROPS, selectValues:{seat:USER_SEATS}, noun:'preset', searchKeys:['name', 'seat'], fillWidth:true,
    // The assigned-user count opens Users filtered to this preset.
    renderCell: (key, r) => key === 'assigned' ? countLink(r.count, ()=>openUsers({prop:'preset', op:'is', value:r.name})) : undefined,
    // Create, Edit and Delete Presets (2026-11-26).
    renderActions: (r) => <RowActionsMenu title="Preset Actions" items={[...(presetsCan('edit') ? [{label:'Edit Preset', onClick:()=>setEditingPreset(data.presets.find(p => p.id === r.id))}] : []),
      // The Super Admin preset is never deleted (2026-12-01, the audit).
      ...(presetsCan('delete') && r.name !== SUPER_ADMIN ? [{label:'Delete Preset', danger:true, onClick:()=>setDeletingPreset(data.presets.find(p => p.id === r.id))}] : [])]}/>,
  };
  const [deletingPreset, setDeletingPreset] = React.useState(null);
  const [applying, setApplying] = React.useState(null);   // {preset, permissions}: saved, asking about its users
  const usersOn = (p) => data.users.filter(u => u.preset === p.name);
  const savePreset = (preset, permissions, toUsers) => setData(d => ({...d, presets:d.presets.map(p => p.id === preset.id ? {...p, permissions} : p),
    users: toUsers ? d.users.map(u => u.preset === preset.name ? {...u, permissions:copyMatrix(permissions)} : u) : d.users}));
  return <RecordViewsModule schema={schema} rows={rows} columns={PRESET_PROPERTIES.map(p => p.key)}
    defaultViews={[{id:'pv-all', name:'All Presets'}]}
    actions={() => presetsCan('create') && <NewButton label="New Permission Preset" onClick={()=>onStub('Add Permission Preset')}/>}>
    {editingPreset && <EditPresetDrawer preset={editingPreset} onClose={()=>setEditingPreset(null)}
      onSave={(permissions) => { const p = editingPreset; setEditingPreset(null);
        // Users on it: Apply to All, or Only New Users (2026-11-26).
        if(usersOn(p).length) setApplying({preset:p, permissions}); else savePreset(p, permissions, false); }}/>}
    {/* Apply to All changes everyone on the preset: only someone who may change each of their permissions (2026-12-01, the audit). */}
    {applying && (() => { const mayAll = usersOn(applying.preset).every(u => userAdminCan('permissions', 'edit', u) && actsOnUserSaved(u));
      return <StModal title="Apply to Users" primary="Apply to All" canSubmit={mayAll} onCancel={()=>setApplying(null)}
      secondary={{label:'Only New Users', onClick:()=>{ savePreset(applying.preset, applying.permissions, false); setApplying(null); }}}
      onSubmit={()=>{ if(!mayAll) return; savePreset(applying.preset, applying.permissions, true); setApplying(null); }}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>Apply to the {bulkPlural(usersOn(applying.preset).length, 'user')} on {applying.preset.name}?{mayAll ? '' : " Some of them aren't yours to change, so it can apply to new users only."}</div>
    </StModal>; })()}
    {deletingPreset && <DeletePermissionPresetModal data={data} preset={deletingPreset} onCancel={()=>setDeletingPreset(null)}
      onConfirm={(toId) => { const gone = deletingPreset, to = data.presets.find(p => p.id === toId);
        setData(d => ({...d, presets:d.presets.filter(p => p.id !== gone.id),
          users:d.users.map(u => u.preset === gone.name && to ? {...u, preset:to.name, permissions:copyMatrix(to.permissions)} : u)}));
        setDeletingPreset(null); }}/>}
  </RecordViewsModule>;
}

/* Delete Preset: its users move to another preset of the same seat type, taking its permissions (2026-11-26). */
function DeletePermissionPresetModal({data, preset, onCancel, onConfirm}){
  /* Its users move to a preset the person may give — never one holding more than they do (2026-12-01,
     the audit: Super Admin was offered, the person deleting included). */
  const others = data.presets.filter(p => p.id !== preset.id && p.seat === preset.seat && canGrant(normalizePermissions(p.permissions, levelOfPreset(p.name)))), n = data.users.filter(u => u.preset === preset.name).length;
  const [to, setTo] = React.useState((others[0] || {}).id || '');
  return (
    <StModal title="Delete Preset" primary="Delete Preset" danger canSubmit={!n || !!to} onCancel={onCancel} onSubmit={()=>onConfirm(to)}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{preset.name} will be deleted. This can't be undone.</div>
      {n > 0 && <div>
        <label style={fieldLabel}>Move {bulkPlural(n, 'user')} To<Req/></label>
        <PersonSelect value={to} people={others} labelOf={p => p.name} onChange={setTo} placeholder="Select preset"/>
      </div>}
    </StModal>
  );
}

/* ── Edit Permissions drawer (Figma 64:4132) ─────────────────────────────────────────── */

/* The drawer frame shared by Edit Permissions and Edit preset: header, scrolling body, Cancel / Save. */
/* The permission editors' frame: a side panel like every other (beneath the app header, the title
   at the left and × at the right, Cancel and Save at the bottom; Escape closes it) — the large
   side panel for the permission tables (Permission | Type | Permission Life): PANEL_PERMISSIONS, 85 %
   of the screen (2026-12-08), at most 1320 (2026-12-10). */
function PermissionsDrawerFrame({title, onClose, onSave, children, note, canSave = true}){
  useEscapeClose(onClose);
  return (
    <ContentSidePanel width={PANEL_PERMISSIONS} zIndex={100} style={{background:'#fff', borderLeft:`1px solid ${T.border}`, boxShadow:'-8px 0 24px rgba(16,24,40,.08)', display:'flex', flexDirection:'column'}}>
      <div style={{display:'flex', alignItems:'center', gap:10, padding:'16px 20px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
        <span style={{flex:1, minWidth:0, fontSize:15, fontWeight:600, color:T.attioText}}>{title}</span>
        <button onClick={onClose} title="Close" style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4}}>
          <Icon name="close" size={14} color={T.gray600}/>
        </button>
      </div>
      <div style={{flex:1, minHeight:0, overflowY:'auto', padding:16, display:'flex', flexDirection:'column', gap:24}}>{children}</div>
      <div style={{display:'flex', alignItems:'center', justifyContent:'flex-end', gap:8, padding:'12px 20px', borderTop:`1px solid ${T.border}`, flexShrink:0}}>
        {note && <span style={{...stTextB, flex:1, minWidth:0, color:T.red}}>{note}</span>}
        <StSecondary label="Cancel" onClick={onClose}/>
        <StCta label="Save" disabled={!canSave} onClick={()=>canSave && onSave()}/>
      </div>
    </ContentSidePanel>
  );
}

/* One record type's permissions (Records → Leads / Deals / Customers): its switch, then its tables
   — Permission | Type | Permission Life. Ticking a permission turns it on (Create needs nothing
   else); the others then take a Type — Their / Their Team / All <records>, a single choice, then a
   "+" row and the checkbox "Unassigned <records>" (added to Their / Their Team) — and, for Their /
   Their Team, a Permission Life. The cards: Standard permissions (Create, View, Delete, Merge); Edit permission (Edit, then
   which property values); Pipelines (2026-12-01: Move Between Pipelines, then Move Between Pipeline
   Stages — a row per pipeline, a property's pipeline such as Type of Lead too — each with its own
   Type and Permission Life); Administrative permissions; Import & Export; Tools; Accounting.
   (Four tabs — Their / Their Team / All / Unassigned — stood in the Type's place for a few hours on
   2026-12-01: with a wider tab covering the narrower they were this single choice, hidden behind
   clicks, so the radios came back the same day.) Options that don't apply are shown disabled; a
   permission the seat can't grant is disabled. Every change applies at once. */
/* ── The View floor (2026-12-01, Mohsin) ── in a record type's permissions nothing is wider than its
   View: no one acts on records they can't see. A click keeps it so, everywhere in Records:
     narrowing View (its Type, + Unassigned, Until the record is removed) narrows whatever was wider —
       Edit at Their Team becomes Their when View goes to Their; unticking View unticks them all
       (Create too);
     widening or ticking anything else widens View to match — Edit at Their Team ticks View at Their
       Team; Create ticks View (Their).
   One level down the same holds inside Tools and Payment Plans: each tool's Create, Edit and Delete
   within that tool's View, and the tool's View within the record type's View (Calls' Create within
   the record type's View). Pipelines' moves count as the record type's. View Associated Records widens
   View only; a tool's or Payment Plans' (2026-12-10) sits within the record type's — ticking it ticks
   the record type's, unticking the record type's unticks theirs. */
const FLOOR_RANK = {own:0, team:1, all:2};
const FLOOR_KEYS = ['edit', 'delete', 'merge', 'assign', 'createAssociated'];
// Does `a` cover everything `b` reaches?
const floorCovers = (a, b) => !b || !b.on || (!!a && !!a.on && (a.scope === 'all' || (b.scope !== 'all' && FLOOR_RANK[a.scope] >= FLOOR_RANK[b.scope]
  && (!b.unassigned || !!a.unassigned) && (!b.associated || !!a.associated) && (b.life !== 'removed' || a.life === 'removed'))));
// `b` within `a` (narrowed where it was wider; off when `a` is off).
const floorNarrow = (b, a) => { if(!b || !b.on || floorCovers(a, b)) return b; if(!a || !a.on) return {...b, on:false};
  const scope = a.scope === 'all' ? b.scope : b.scope === 'all' || FLOOR_RANK[b.scope] > FLOOR_RANK[a.scope] ? a.scope : b.scope;
  const life = b.life === 'removed' && (a.scope === 'all' || a.life === 'removed') ? 'removed' : 'reassigned';
  return scopedPermission(true, scope, life, !!b.unassigned && (a.scope === 'all' || !!a.unassigned), {associated:!!b.associated && (a.scope === 'all' || !!a.associated)}); };
// `a` widened to cover `b` (ticked, at `b`'s reach, when it was off).
const floorWiden = (a, b) => { if(!b || !b.on || floorCovers(a, b)) return a;
  const base = a && a.on ? a : {on:true, scope:b.scope === 'all' ? 'own' : b.scope, life:'reassigned'};
  const scope = b.scope === 'all' || FLOOR_RANK[b.scope] > FLOOR_RANK[base.scope] ? b.scope : base.scope;
  return scopedPermission(true, scope, base.life === 'removed' || b.life === 'removed' ? 'removed' : 'reassigned', !!base.unassigned || !!b.unassigned, {associated:!!(a && a.associated) || !!b.associated}); };
const floorScoped = (p) => p && (p.scope ? p : {...p, scope:'all'});   // a Create kept as on / off reaches every record
/* `what`: what was clicked — {key} for the record type's own (view, create, edit …, movePipelines,
   stage:<pipeline>), {tool, key}, {plans:true, key}. */
function withViewFloor(o, what){
  if(!o) return o;
  let view = o.view;
  const toolOf = (t) => (o.tools || {})[t] || {};
  // 1. What was widened or ticked lifts what it sits within.
  if(what.tool){ const t = toolOf(what.tool), item = floorScoped(t[what.key]);
    const tView = what.key === 'view' ? t.view : t.view ? floorWiden(t.view, item) : null;
    if(tView && tView !== t.view) o = {...o, tools:{...o.tools, [what.tool]:{...t, view:tView}}};
    view = floorWiden(view, tView || item); }
  else if(what.plans){ const a = o.accounting || {}, item = floorScoped(a[what.key]);
    const pView = what.key === 'view' ? a.view : floorWiden(a.view, item);
    if(pView !== a.view) o = {...o, accounting:{...a, view:pView}};
    view = floorWiden(view, pView); }
  else if(what.key === 'create'){ if(o.create && o.create.on && !(view && view.on)) view = scopedPermission(true, 'own'); }
  else if(what.key !== 'view'){ const item = what.key === 'movePipelines' ? o.movePipelines : what.key.startsWith('stage:') ? (o.moveStages || {})[what.key.slice(6)] : o[what.key];
    view = floorWiden(view, item); }
  // 2. Everything within View, top-down (a tool's actions within its View, now within View).
  const out = {...o, view};
  if(!(view && view.on) && out.create && out.create.on) out.create = {...out.create, on:false};
  FLOOR_KEYS.forEach(k => { if(out[k]) out[k] = floorNarrow(out[k], view); });
  if(out.movePipelines) out.movePipelines = floorNarrow(out.movePipelines, view);
  if(out.moveStages) out.moveStages = Object.fromEntries(Object.entries(out.moveStages).map(([id, x]) => [id, floorNarrow(x, view)]));
  const inner = (group) => { if(!group) return group; const gView = group.view ? floorNarrow(group.view, view) : null;
    return Object.fromEntries(Object.entries(group).map(([k, x]) => [k, k === 'view' ? gView : x && typeof x === 'object' && 'on' in x ? floorNarrow(floorScoped(x), gView || view) : x])); };
  if(out.tools) out.tools = Object.fromEntries(Object.entries(out.tools).map(([t, g]) => [t, g && typeof g === 'object' ? inner(g) : g]));
  if(out.accounting) out.accounting = inner(out.accounting);
  return out;
}
function ObjectPermissionsEditor({obj, seat, value, onChange: onChange0, properties = [], pipelines = []}){
  const v = withEditOptions(value || normalizeObjectPermissions({}));
  // Every change keeps the View floor (withViewFloor); `what` names what was clicked.
  const change = (what, fn) => onChange0(o => withViewFloor(fn(o), what));
  const onChange = onChange0;
  const set = (key, patch) => change({key}, o => ({...o, [key]:applyPermission(o[key], key, patch)}));
  const tools = v.tools || normalizeToolPermissions(null, v);
  const accounting = v.accounting || normalizeAccountingPermissions(null, v);
  const setTool = (tool, key, patch) => change({tool, key}, o => ({...o, tools:{...o.tools, [tool]:{...o.tools[tool], [key]:applyPermission(o.tools[tool][key], key, patch)}}}));
  // Edit is a card of its own (2026-11-26): its Type and Permission Life, then — once ticked — its options, in the one card.
  /* View's extra tick (2026-12-01, Mohsin): View Associated Records — on the record type's View, and
     (2026-12-10, Mohsin) on each tool's and Payment Plans' View, within the record type's. */
  const viewExtra = {key:'associated', label:'View Associated Records'};
  const withViewExtra = (a) => a.key === 'view' ? {...a, extraTick:viewExtra} : a;
  const standard = STANDARD_PERMISSIONS.filter(a => a.key !== 'edit').map(a => withViewExtra({...a, allowed:seat.contactStandard.includes(a.key)}));
  const editRow = STANDARD_PERMISSIONS.filter(a => a.key === 'edit').map(a => ({...a, allowed:seat.contactStandard.includes(a.key)}));
  const admin = ADMIN_PERMISSIONS.filter(a => seat.contactAdmin.includes(a.key)).map(a => ({...a, allowed:true}));
  /* Pipelines (2026-12-01): Move Between Pipelines, then a row per pipeline under Move Between
     Pipeline Stages. A row with nothing saved shows what it follows — Edit (moveFallback); changing
     it saves it on its own. A seat that can't edit can't move. */
  const mayMove = seat.contactStandard.includes('edit');
  const pipeRows = [{key:'movePipelines', label:() => 'Move Between Pipelines', allowed:mayMove},
    ...(pipelines.length ? [{heading:'Move Between Pipeline Stages'}] : []),
    ...pipelines.map(pl => ({key:`stage:${pl.id}`, label:() => pl.label, indent:true, allowed:mayMove}))];
  const pipeValue = {movePipelines:movePipelinesOf(v), ...Object.fromEntries(pipelines.map(pl => [`stage:${pl.id}`, moveStagesOf(v, pl.id)]))};
  const setPipe = (key, patch) => change({key}, o => key === 'movePipelines'
    ? {...o, movePipelines:applyPermission(movePipelinesOf(o), key, patch)}
    : {...o, moveStages:{...(o.moveStages || {}), [key.slice(6)]:applyPermission(moveStagesOf(o, key.slice(6)), key, patch)}});
  /* Edit → Specific properties offers only what Edit governs (2026-12-01, Mohsin): not the values
     the system sets or works out (`auto`, `derived` — Created Date, Last Activity Date, Lead Source,
     Merge Status, Associated Deal … no one edits those), not the owner (Administrative → Assign
     <Record> Owner), not a property a pipeline follows (Type of Lead) or the Pipeline / Stage
     properties (the Pipelines card). */
  const editable = properties.filter(p => !p.auto && !p.derived && p.key !== 'owner'
    && !['Pipeline', 'Pipeline stage'].includes(propertyTypeId(p.type)) && !pipelines.some(pl => pl.source === 'property' && pl.propertyKey === p.key));
  return (
    <div style={{display:'flex', flexDirection:'column', gap:16}}>
      {/* A big switch: a toggle (Mohsin, 2026-11-26 — checkboxes inside, toggles for a whole area). */}
      <div style={{display:'flex', gap:12, alignItems:'center'}}>
        <span style={{display:'flex'}}><Icon name="chevDown" size={T.chevronSize} color={T.gray800}/></span>
        <span style={{fontSize:14, fontWeight:500, color:T.black}}>{obj.plural}</span>
        <UtToggle on={v.enabled} onChange={on=>onChange(o => ({...o, enabled:on}))}/>
      </div>
      {v.enabled && (<>
        <PermissionTable title="Standard permissions" obj={obj} rows={standard} value={v} set={set} unassigned/>
        {/* Edit: its own card — the permission, then (ticked) which property values may be edited. */}
        <PermissionTable title="Edit permission" obj={obj} rows={editRow} value={v} set={set} unassigned>
          {v.edit.on && seat.contactStandard.includes('edit') && <EditOptions obj={obj} value={v} properties={editable} onChange={(patch)=>onChange(o => ({...o, ...patch}))}/>}
        </PermissionTable>
        <PermissionTable title="Pipelines" obj={obj} idKey={`${obj.key}-pipelines`} rows={pipeRows} value={pipeValue} set={setPipe} unassigned/>
        {/* Administrative permissions: Full Seats only. */}
        {admin.length > 0 && <PermissionTable title="Administrative permissions" obj={obj} rows={admin} value={v} set={set} unassigned/>}
        {/* Import & Export (2026-11-26): the list's Export menu — Export and Import — and Settings → Import & Export, for this record type. A toggle (his word). */}
        {/* …then Import and Export, each its own tick (2026-11-26). Export holds the records the person may view (2026-12-01). */}
        {(() => { const ie = v.importExport || {}, off = !ie.on || !seat.contactAdmin.length;
          const tick = (key, label) => <label onClick={()=>!off && onChange(o => ({...o, importExport:{...(o.importExport || {}), [key]:ie[key] === false}}))}
            style={{display:'flex', alignItems:'center', gap:10, fontSize:13.5, fontWeight:500, color:T.black, cursor: off ? 'default' : 'pointer', opacity: off ? .5 : 1}}>
            <RowCheckbox checked={!!ie.on && ie[key] !== false} onChange={()=>!off && onChange(o => ({...o, importExport:{...(o.importExport || {}), [key]:ie[key] === false}}))}/>{label}</label>;
          return <div style={{border:`1px solid ${T.attioLine}`, borderRadius:8, overflow:'hidden'}}>
            <div style={{display:'flex', gap:12, alignItems:'center', padding:'12px 14px'}}>
              <span style={{flex:1, fontSize:13.5, fontWeight:500, color:T.black}}>Import & Export</span>
              <UtToggle on={!!ie.on} disabled={!seat.contactAdmin.length} onChange={on=>onChange(o => ({...o, importExport:{...(o.importExport || {}), on}}))}/>
            </div>
            <div style={{display:'flex', gap:28, padding:'10px 14px', borderTop:`1px solid ${T.attioLine}`}}>{tick('import', 'Import')}{tick('export', 'Export')}</div>
          </div>; })()}
        {/* Tools: one switch for all of them; on, a table per tool (the seat's limits apply). */}
        <div style={{height:1, background:T.borderStrong}}/>
        <div style={{display:'flex', gap:12, alignItems:'center'}}>
          <span style={{fontSize:14, fontWeight:500, color:T.black}}>Tools</span>
          <UtToggle on={tools.enabled} onChange={on=>onChange(o => ({...o, tools:{...(o.tools || tools), enabled:on}}))}/>
        </div>
        {tools.enabled && PERMISSION_TOOLS.map(tool => (
          <PermissionTable key={tool.key} title={tool.label} obj={obj} idKey={`${obj.key}-${tool.key}`}
            rows={toolActionsOf(tool).map(a => withViewExtra({...a, allowed:seat.contactStandard.includes(a.key)}))}
            value={tools[tool.key]} set={(key, patch)=>setTool(tool.key, key, patch)} unassigned/>
        ))}
        {/* Accounting: the record's Payment Plans (its Accounting tab), by the record's owner. No Create (2026-12-29): a plan comes with its quote. */}
        <div style={{height:1, background:T.borderStrong}}/>
        <span style={{fontSize:14, fontWeight:500, color:T.black}}>Accounting</span>
        <PermissionTable title="Payment Plans" obj={obj} idKey={`${obj.key}-accounting`}
          rows={[{key:'view', label:() => 'View Payment Plans'},
            {key:'edit', label:() => 'Edit Payment Plans'}, {key:'delete', label:() => 'Delete Payment Plans'}, {key:'refund', label:() => 'Refund Payments', allowed:seat.contactStandard.includes('edit')}].map(a => withViewExtra({allowed:seat.contactStandard.includes(a.key), ...a}))}
          value={accounting} set={(key, patch)=>change({plans:true, key}, o => ({...o, accounting:{...(o.accounting || accounting), [key]:applyPermission((o.accounting || accounting)[key], key, patch)}}))} unassigned/>
        <div style={stTextB}>Without View Payment Plans, the record's payment plans and the accounting figures from them (Accounting properties, cash KPIs and statistics) don't show.</div>
      </>)}
    </div>
  );
}
/* Records → Edit's options, inside the Edit card once Edit is ticked: Edit property values — All
   properties, or Specific properties (the record type's properties, all ticked to start with and
   then unticked; the ticks start at the radios' left edge — 2026-12-01). Moving between
   stages and pipelines has its own card (Pipelines, 2026-12-01), so a pipeline's property (Type of
   Lead) and the Pipeline / Stage properties aren't offered here. */
function EditOptions({obj, value, properties, onChange}){
  const specific = Array.isArray(value.editProps);
  const list = specific ? value.editProps : [];
  const radio = (checked, label, onPick) => (
    <label style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText, cursor:'pointer', minHeight:22}}>
      <input type="radio" name={`${obj.key}-edit-props`} checked={checked} onChange={onPick} style={{margin:0, width:15, height:15, accentColor:T.black, cursor:'pointer'}}/>{label}
    </label>
  );
  return (
    <div style={{display:'flex', flexDirection:'column', gap:6}}>
      <span style={{fontSize:13.5, fontWeight:500, color:T.black}}>Edit property values</span>
      {radio(!specific, 'All properties', ()=>onChange({editProps:'all'}))}
      {/* Specific starts with every property ticked — then they're unticked (2026-12-01, Mohsin; as Customer Profile Properties'). */}
      {radio(specific, 'Specific properties', ()=>onChange({editProps:properties.map(p => p.key)}))}
      {specific && (
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(200px, 1fr))', gap:4}}>
          {properties.map(p => {
            const on = list.includes(p.key), toggle = () => onChange({editProps: on ? list.filter(k => k !== p.key) : [...list, p.key]});
            return <label key={p.key} onClick={toggle} style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText, cursor:'pointer', minHeight:24}}>
              <RowCheckbox checked={on} onChange={toggle}/>{p.label}</label>;
          })}
        </div>
      )}
    </div>
  );
}

/* Customer Profile Properties: All Properties (the default), or Specific Properties — every
   profile template's fields, one per row, ticked on the left. */
/* Customer Profile Properties (2026-11-26): All Properties, or Specific Properties — each profile
   template an accordion (the first open), each property with a View and an Edit tick. Edit ticks
   View; unticking View unticks Edit. View All / Edit All in the header tick every property; each
   profile's own header row ticks its properties. `edit` / `view`: 'all' or a list of
   '<form>:<field>'. `viewOnly` (a View Seat): View only, Edit greyed. */
function ProfilePropsEditor({edit, view, forms, disabled, viewOnly, onChange}){
  const specific = Array.isArray(edit) || Array.isArray(view);
  const allIds = forms.flatMap(f => (f.fields || []).map(fd => `${f.id}:${fd.id}`));
  const E = Array.isArray(edit) ? edit : allIds, V0 = Array.isArray(view) ? view : allIds;
  const V = [...new Set([...V0, ...E])];
  const [open, setOpen] = React.useState(() => new Set(forms.length ? [forms[0].id] : []));
  const put = (nextE, nextV) => onChange({profileProps:[...new Set(nextE)], profileView:[...new Set([...nextV, ...nextE])]});
  // Tick or untick ids in a column: Edit brings View with it; View taken away takes Edit.
  const setIds = (col, ids, on) => {
    if(disabled) return;
    if(col === 'edit') return put(on ? [...E, ...ids] : E.filter(x => !ids.includes(x)), on ? [...V, ...ids] : V);
    return put(on ? E : E.filter(x => !ids.includes(x)), on ? [...V, ...ids] : V.filter(x => !ids.includes(x)));
  };
  const state = (list, ids) => { const n = ids.filter(x => list.includes(x)).length; return {checked: !!ids.length && n === ids.length, indeterminate: n > 0 && n < ids.length}; };
  const editOff = disabled || viewOnly;
  const box = (col, ids, label) => { const st = state(col === 'edit' ? E : V, ids), off = col === 'edit' ? editOff : disabled;
    return <span onClick={e=>e.stopPropagation()} style={{display:'flex', alignItems:'center', gap:8, opacity: off ? .45 : 1, cursor: off ? 'default' : 'pointer'}}>
      <RowCheckbox checked={st.checked} indeterminate={st.indeterminate} onChange={()=>!off && setIds(col, ids, !st.checked)}/>{label}</span>; };
  const radio = (checked, label, onPick) => (
    <label style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText, cursor: disabled ? 'default' : 'pointer', minHeight:22}}>
      <input type="radio" name="profile-props" checked={checked} disabled={disabled} onChange={onPick} style={{margin:0, width:15, height:15, accentColor:T.black}}/>{label}
    </label>
  );
  const cols = 'minmax(0, 1fr) 140px 140px';
  const line = `1px solid ${T.attioLine}`;
  return (
    <div style={{display:'flex', flexDirection:'column', gap:10, opacity: disabled ? .5 : 1}}>
      <div style={{display:'flex', gap:20}}>
        {radio(!specific, 'All Properties', ()=>onChange({profileProps:'all', profileView:'all'}))}
        {/* Specific starts as All was: every property ticked under View and Edit (View only on a View Seat). */}
        {radio(specific, 'Specific Properties', ()=>onChange({profileProps: viewOnly ? [] : allIds, profileView:allIds}))}
      </div>
      {specific && (
        <div style={{border:line, borderRadius:8, overflow:'hidden'}}>
          <div style={{display:'grid', gridTemplateColumns:cols, alignItems:'center', padding:'8px 12px', background:T.headerBg, fontSize:12.5, fontWeight:500, color:T.gray600}}>
            <span>Property</span>{box('view', allIds, 'View All')}{box('edit', allIds, 'Edit All')}
          </div>
          {forms.map(f => { const ids = (f.fields || []).map(fd => `${f.id}:${fd.id}`), on = open.has(f.id);
            const flip = () => setOpen(o => { const n = new Set(o); n.has(f.id) ? n.delete(f.id) : n.add(f.id); return n; });
            return (
              <div key={f.id}>
                <div onClick={flip} style={{display:'grid', gridTemplateColumns:cols, alignItems:'center', padding:'9px 12px', borderTop:line, cursor:'pointer', fontSize:13, fontWeight:500, color:T.black}}>
                  <span style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
                    <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{transform: on ? 'none' : 'rotate(-90deg)', transition:'transform var(--hof-base) var(--hof-inout)'}}/>
                    <span style={{overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{f.name}</span>
                  </span>
                  {box('view', ids)}{box('edit', ids)}
                </div>
                <Collapse open={on}>{(f.fields || []).map(fd => { const id = `${f.id}:${fd.id}`;
                  return (
                    <div key={id} style={{display:'grid', gridTemplateColumns:cols, alignItems:'center', padding:'8px 12px 8px 34px', borderTop:line, fontSize:13, color:T.attioText}}>
                      <span style={{minWidth:0}}>{fd.label}</span>{box('view', [id])}{box('edit', [id])}
                    </div>
                  ); })}</Collapse>
              </div>
            ); })}
        </div>
      )}
    </div>
  );
}

const PERMISSION_TABLE_COLS = '200px 1fr 1fr';
// One permission changed: Create is on / off; the others stay complete (a Type, and a Permission Life for Their / Their Team).
const applyPermission = (cur, key, patch) => {
  // Create is on / off, except where it has a Type (Tools, Payment Plans — scopedCreate).
  if(key === 'create' && !(cur && cur.scope)) return {...cur, ...patch};
  const next = {...cur, ...patch};
  return scopedPermission(next.on, next.scope || 'own', next.scope === 'all' ? null : (next.life || 'reassigned'), next.unassigned, keptExtra(next));
};
/* `idKey`: keeps each table's radio groups apart (a tool's table repeats the same permissions).
   A row's `scopes` replaces the Types offered (Their Team / All users); `noLife`: no Permission Life
   (items never reassigned — a creator's). `flat`: on / off permissions only — no Type or Life columns. */
/* `children`: more of the same permission, inside the card under its rows (Records → Edit's options).
   `unassigned`: the Type column ends with a "+" on a row of its own, then the checkbox "Unassigned
   <records>" (Records' tables; one line, "+ Unassigned <records>", until 2026-12-01) — off while the
   permission is, and shown ticked but fixed with All <records>, which covers them.
   A row may be `{heading}` — a line naming the rows under it — and a row with `indent` sits under one
   (Records → Pipelines: Move Between Pipeline Stages, then each pipeline). */
/* `typeOnly` (2026-12-18, Spring — Call Reviews): Permission | Type, no Permission Life; a row's `typeObj` names its Type ("Their Calls"). */
function PermissionTable({title, obj, rows, value, set, idKey, flat, typeOnly, children, unassigned}){
  const cell = {padding:'10px 12px', minWidth:0};
  const header = {...cell, padding:'8px 12px', fontSize:12.5, fontWeight:500, color:T.gray600};
  const empty = <span style={{fontSize:13, color:T.gray400}}>—</span>;
  // A radio option: disabled shows greyed and can't be picked.
  const radio = (checked, disabled, label, onPick, name) => (
    <label key={label} style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color: disabled ? T.gray400 : T.attioText, cursor: disabled ? 'default' : 'pointer', minHeight:22}}>
      <input type="radio" name={name} checked={checked} disabled={disabled} onChange={onPick} style={{margin:0, width:15, height:15, accentColor:T.black, cursor: disabled ? 'default' : 'pointer'}}/>
      {label}
    </label>
  );
  const cols = flat ? '1fr' : typeOnly ? '240px 1fr' : PERMISSION_TABLE_COLS;
  return (
    <div style={{display:'flex', flexDirection:'column', gap:8}}>
      {title && <span style={{fontSize:13, fontWeight:500, color:T.gray600}}>{title}</span>}
      <div role="table" aria-label={`${obj.plural} ${title || ''}`} style={{border:`1px solid ${T.attioLine}`, borderRadius:8, overflow:'hidden'}}>
        <div role="row" style={{display:'grid', gridTemplateColumns:cols, background:T.headerBg, borderBottom:`1px solid ${T.attioLine}`}}>
          <div role="columnheader" style={header}>Permission</div>
          {!flat && <div role="columnheader" style={{...header, borderLeft:`1px solid ${T.attioLine}`}}>Type</div>}
          {!flat && !typeOnly && <div role="columnheader" style={{...header, borderLeft:`1px solid ${T.attioLine}`}}>Permission Life</div>}
        </div>
        {rows.map((a, i) => {
          if(a.heading) return <div key={`heading-${a.heading}`} role="row" style={{padding:'10px 12px', borderTop: i ? `1px solid ${T.attioLine}` : 'none', fontSize:13.5, fontWeight:500, color:T.black}}>{a.heading}</div>;
          const p = value[a.key] || {}, on = !!p.on, name = `${idKey || obj.key}-${a.key}`;
          const scoped = !a.unscoped, typeOff = !a.allowed || !on, lifeOff = typeOff || p.scope === 'all';
          const scopes = a.scopes || PERMISSION_SCOPES;
          return (
            <div key={a.key} role="row" style={{display:'grid', gridTemplateColumns:cols, borderTop: i ? `1px solid ${T.attioLine}` : 'none', opacity: a.allowed ? 1 : .5}}>
              <div role="cell" style={{...cell, display:'flex', alignItems:'flex-start', ...(a.indent ? {paddingLeft:34} : {})}}>
                <label onClick={()=>a.allowed && set(a.key, {on:!on})} style={{display:'flex', alignItems:'center', gap:10, fontSize:13.5, fontWeight: a.indent ? 400 : 500, color:T.black, cursor: a.allowed ? 'pointer' : 'default', minHeight:22}}>
                  <RowCheckbox checked={on} onChange={()=>a.allowed && set(a.key, {on:!on})}/>{a.label(obj)}
                </label>
              </div>
              {!flat && <div role="cell" style={{...cell, borderLeft:`1px solid ${T.attioLine}`, display:'flex', flexDirection:'column', gap:6}}>
                {scoped ? scopes.map(sc => radio(on && p.scope === sc, typeOff, scopeLabel(a.typeObj || obj, sc), ()=>set(a.key, {scope:sc}), `${name}-type`)) : empty}
                {/* The plus has a row of its own (2026-12-01, Mohsin — it was the checkbox's first character): the Type above, plus, then Unassigned <records>. */}
                {scoped && unassigned && (() => { const fixed = typeOff || p.scope === 'all', ticked = on && (p.scope === 'all' || !!p.unassigned), flip = () => !fixed && set(a.key, {unassigned:!p.unassigned});
                  return <>
                    <div aria-hidden="true" style={{display:'flex', alignItems:'center', height:18}}>
                      <span style={{width:15, display:'flex', justifyContent:'center'}}><Icon name="plus" size={14} color={fixed ? T.gray400 : T.attioText}/></span>
                    </div>
                    <label onClick={flip} style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color: fixed ? T.gray400 : T.attioText, cursor: fixed ? 'default' : 'pointer', minHeight:22}}>
                      <span style={{display:'flex', opacity: fixed ? .5 : 1}}><RowCheckbox checked={ticked} onChange={flip}/></span>Unassigned {obj.plural}</label>
                    {/* A row's `extraTick` (2026-12-01, the Case Manager): View Associated Records — a record type's View, a tool's, Payment Plans'. */}
                    {a.extraTick && (() => { const k = a.extraTick.key, on2 = on && (p.scope === 'all' || !!p[k]), flip2 = () => !fixed && set(a.key, {[k]:!p[k]});
                      return <label onClick={flip2} style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color: fixed ? T.gray400 : T.attioText, cursor: fixed ? 'default' : 'pointer', minHeight:22}}>
                        <span style={{display:'flex', opacity: fixed ? .5 : 1}}><RowCheckbox checked={on2} onChange={flip2}/></span>{a.extraTick.label}</label>; })()}
                  </>; })()}
              </div>}
              {!flat && !typeOnly && <div role="cell" style={{...cell, borderLeft:`1px solid ${T.attioLine}`, display:'flex', flexDirection:'column', gap:6}}>
                {/* All <records> needs no Permission Life: shown disabled, nothing picked. */}
                {scoped && !a.noLife ? PERMISSION_LIVES.map(l => radio(on && p.scope !== 'all' && p.life === l, lifeOff, lifeLabel(obj, l), ()=>set(a.key, {life:l}), `${name}-life`)) : empty}
              </div>}
            </div>
          );
        })}
        {children && <div style={{borderTop:`1px solid ${T.attioLine}`, padding:'12px'}}>{children}</div>}
      </div>
    </div>
  );
}

/* Templates → one template type's four sections (2026-11-26, his mock): Company-wide and Their Team
   (Create · Edit · View · Delete, Use & View), Personal (one tick), Someone's Personal (four ticks
   in two lines); the first three a tree, each under the one above. Every tick its own. A View
   Seat: the Use ticks only. */
// `sections` / `clean`: Workflows reuse it (WORKFLOW_SECTIONS); `useKeys`: what a View Seat may tick.
function TemplateSectionsEditor({kind, raw, viewOnly, onChange, sections = TEMPLATE_SECTIONS, clean = templateSectionsClean, useKeys = ['use', 'createdUse']}){
  const r = clean(raw);
  const set = (sec, key, on) => onChange({...r, [sec]:{...r[sec], [key]:on}});
  const allowed = (key) => !viewOnly || useKeys.includes(key);
  const line = `1px solid ${T.attioLine}`;
  return (
    <div style={{display:'flex', flexDirection:'column', gap:12}}>
      {sections.map(sec => { const depth = ['company', 'team', 'own'].indexOf(sec.key);
        return (
        <div key={sec.key} style={{position:'relative', marginLeft: depth > 0 ? depth * 28 : 0, marginTop: sec.key === 'others' ? 12 : 0}}>
          {/* The tree: an elbow from the section above (Company-wide → Their Team → Personal). */}
          {depth > 0 && <span aria-hidden="true" style={{position:'absolute', left:-16, top:-13, width:16, height:'calc(50% + 13px)', borderLeft:`1.5px solid ${T.borderStrong}`, borderBottom:`1.5px solid ${T.borderStrong}`, borderBottomLeftRadius:6}}/>}
          <div role="group" aria-label={`${kind.plural} · ${sec.label}`} style={{border:line, borderRadius:8, padding:'12px 14px', display:'flex', alignItems:'center', gap:24, background:'#fff'}}>
            <span style={{width:200 - (depth > 0 ? depth * 28 : 0), flexShrink:0, fontSize:13.5, fontWeight:500, color:T.black}}>{sec.label}</span>
            <div style={{display:'flex', flexDirection:'column', gap:12, minWidth:0}}>
              {sec.ticks.map((tline, i) => <div key={i} style={{display:'flex', alignItems:'center', gap:24, flexWrap:'wrap'}}>
                {tline.map(t => { const on = !!r[sec.key][t.key], off = !allowed(t.key);
                  return <label key={t.key} onClick={()=>!off && set(sec.key, t.key, !on)} style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color: off ? T.gray400 : T.attioText, cursor: off ? 'default' : 'pointer'}}>
                    <span style={{display:'flex', opacity: off ? .5 : 1}}><RowCheckbox checked={on} onChange={()=>!off && set(sec.key, t.key, !on)}/></span>{t.label}</label>; })}
              </div>)}
            </div>
          </div>
        </div>); })}
    </div>
  );
}

/* Customer Profile templates: Create, Edit, View, Delete in one row (profileTemplateTicksFrom). A View Seat: View only. */
function ProfileTemplateTicksEditor({raw, viewOnly, onChange}){
  const t = profileTemplateTicksFrom(raw, 'view');
  const set = (key, on) => { const next = {...t, [key]:on};
    if(on && key !== 'view') next.view = true;
    if(!on && key === 'view'){ next.create = false; next.edit = false; next.delete = false; }
    onChange({ticks:next}); };
  return (
    <div role="group" aria-label="Customer Profile Templates" style={{border:`1px solid ${T.attioLine}`, borderRadius:8, padding:'12px 14px', display:'flex', alignItems:'center', gap:24, flexWrap:'wrap', background:'#fff'}}>
      {PROFILE_TEMPLATE_TICKS.map(x => { const on = !!t[x.key], off = viewOnly && x.key !== 'view';
        return <label key={x.key} onClick={()=>!off && set(x.key, !on)} style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color: off ? T.gray400 : T.attioText, cursor: off ? 'default' : 'pointer'}}>
          <span style={{display:'flex', opacity: off ? .5 : 1}}><RowCheckbox checked={on} onChange={()=>!off && set(x.key, !on)}/></span>{x.label}</label>; })}
    </div>
  );
}

/* Reports → per report (2026-11-26): View, Download & Export, Send, Share — each its own tick. The
   reports by group (Leads, Deals, Customers, Accounting, Activities), each group an accordion (the first open) whose header
   ticks a whole column for the group. `value`: {items, actions:{export, send, share}}, each
   {default, items}. A View Seat: View only. */
const REPORT_PERMISSION_COLS = [{key:'view', label:'View'}, {key:'export', label:'Download & Export'}, {key:'send', label:'Send'}, {key:'share', label:'Share'}];
function ReportTogglesEditor({value, viewOnly, onChange}){
  const v = value || {};
  const listOf = (col) => col === 'view' ? v.items : (v.actions || {})[col];
  const on = (col, id) => reportOn(listOf(col), id);
  const set = (col, ids, to) => { const cur = listOf(col) || {default:true, items:{}};
    const next = {...cur, items:{...(cur.items || {}), ...Object.fromEntries(ids.map(id => [id, to]))}};
    onChange(col === 'view' ? {...v, items:next} : {...v, actions:{...(v.actions || {}), [col]:next}}); };
  const [open, setOpen] = React.useState(() => new Set([(REPORT_GROUPS[0] || {}).id]));
  const line = `1px solid ${T.attioLine}`, cols = `minmax(0, 1fr) repeat(${REPORT_PERMISSION_COLS.length}, 130px)`;
  const allowed = (col) => !viewOnly || col === 'view';
  const box = (col, ids, label) => { const n = ids.filter(id => on(col, id)).length, all = n === ids.length && n > 0, off = !allowed(col);
    return <span onClick={e=>e.stopPropagation()} style={{display:'flex', alignItems:'center', gap:6, opacity: off ? .45 : 1}}>
      <RowCheckbox checked={all} indeterminate={n > 0 && !all} onChange={()=>!off && set(col, ids, !all)}/>{label}</span>; };
  const groups = (typeof REPORT_GROUPS !== 'undefined' ? REPORT_GROUPS : []).map(g => ({...g, reports:REPORTS.filter(r => r.group === g.id)})).filter(g => g.reports.length);
  return (
    <div style={{border:line, borderRadius:8, overflow:'hidden'}}>
      <div style={{display:'grid', gridTemplateColumns:cols, alignItems:'center', padding:'8px 14px', background:T.headerBg, fontSize:12.5, fontWeight:500, color:T.gray600}}>
        <span>Report</span>{REPORT_PERMISSION_COLS.map(c => <span key={c.key}>{c.label}</span>)}
      </div>
      {groups.map(g => { const ids = g.reports.map(r => r.id), isOpen = open.has(g.id);
        const flip = () => setOpen(o => { const n = new Set(o); n.has(g.id) ? n.delete(g.id) : n.add(g.id); return n; });
        return (
          <div key={g.id} role="group" aria-label={`${g.label} reports`}>
            {/* The group: its accordion header, and a tick per column for the whole group. */}
            <div onClick={flip} style={{display:'grid', gridTemplateColumns:cols, alignItems:'center', padding:'10px 14px', borderTop:line, cursor:'pointer', fontSize:13, fontWeight:500, color:T.black}}>
              <span style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
                <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{transform: isOpen ? 'none' : 'rotate(-90deg)', transition:'transform var(--hof-base) var(--hof-inout)'}}/>{g.label}
                <span style={{fontWeight:400, color:T.attioMuted}}>{g.reports.length}</span></span>
              {REPORT_PERMISSION_COLS.map(c => <span key={c.key}>{box(c.key, ids)}</span>)}
            </div>
            <Collapse open={isOpen}>{g.reports.map(r => (
              <div key={r.id} style={{display:'grid', gridTemplateColumns:cols, alignItems:'center', padding:'8px 14px 8px 36px', borderTop:line, fontSize:13, color:T.attioText}}>
                <span style={{minWidth:0}}>{r.name}</span>
                {REPORT_PERMISSION_COLS.map(c => <span key={c.key}>{box(c.key, [r.id])}</span>)}
              </div>
            ))}</Collapse>
          </div>); })}
    </div>
  );
}

/* The two-pane permission matrix for one seat type: categories on the left swap the right-hand
   content, each with its horizontal tabs. The search finds categories by their name or a tab's.
   A View Seat grants View only (the rest shown disabled), and nothing in Settings & Administration. */
const CRUD_ROWS = [
  {key:'create', label:() => 'Create', unscoped:true},
  {key:'view',   label:() => 'View'},
  {key:'edit',   label:() => 'Edit'},
  {key:'delete', label:() => 'Delete'},
];
const USERS_SCOPES = ['team', 'all'];
// `readOnly`: the categories can be browsed, nothing changes (Permission Management → Edit).
function PermissionMatrixEditor({seat, perms, setPerms, readOnly}){
  const hub = useRecordHub();
  const [category, setCategory] = React.useState('Records');   // Spring is listed first; Records still opens first
  const [tabs, setTabs] = React.useState({Records:PERMISSION_TABS.Records[0], Templates:PERMISSION_TEMPLATES[0].tab, Dashboard:DASHBOARD_LEVELS[0].tab, 'Settings & Administration':ADMIN_TABS[0]});
  const [find, setFind] = React.useState('');
  const def = seatDef(seat);
  const viewOnly = def.extended === 'view';
  const f = find.trim().toLowerCase();
  const categories = PERMISSION_CATEGORIES.filter(c => !f || c.toLowerCase().includes(f) || (PERMISSION_TABS[c] || []).some(t => t.toLowerCase().includes(f)));
  const tab = tabs[category];
  const objectProps = (o) => hub && hub.data ? objectProperties(hub.data, o) : [];
  const profileForms = (hub && hub.data && hub.data.profileForms) || [];
  const nounOf = (o) => (PERMISSION_OBJECTS.find(x => x.key === o) || {}).noun || o;
  // Writing one part of the matrix: `path` into perms, a permission's key, its patch.
  const setAt = (path, key, patch) => setPerms(p => {
    const next = copyMatrix(p); let at = next;
    path.forEach(k => { at[k] = at[k] || {}; at = at[k]; });
    at[key] = patch === null || typeof patch !== 'object' || Array.isArray(patch) ? patch : applyPermission(at[key] || {}, key, patch);
    return next;
  });
  const getAt = (path) => path.reduce((at, k) => (at || {})[k], perms) || {};
  const rowsFor = (rows, extra = {}) => rows.map(a => ({...a, ...extra, allowed: viewOnly ? a.key === 'view' && !extra.adminOnly : true}));
  const crudTable = (path, obj, extra) => (
    <PermissionTable key={path.join('-')} obj={obj} idKey={path.join('-')} rows={rowsFor(CRUD_ROWS, extra)} value={getAt(path)} set={(key, patch)=>setAt(path, key, patch)}/>
  );
  const flatTable = (path, obj, rows, title) => (
    <PermissionTable key={path.join('-')} flat title={title} obj={obj} idKey={path.join('-')} rows={rows.map(a => ({...a, unscoped:true, allowed:!viewOnly || !!a.viewRow}))}
      value={getAt(path)} set={(key, patch)=>setAt(path, key, patch)}/>
  );
  const section = (title, body) => <div key={title} style={{display:'flex', flexDirection:'column', gap:10}}><span style={{fontSize:14, fontWeight:500, color:T.black}}>{title}</span>{body}</div>;
  const row = (key, label) => ({key, label:() => label});
  // A category's master permission — a big switch, so a toggle (Spring, Dashboard, My Day).
  const masterCard = (label, on, onChange, mark) => (
    <div style={{display:'flex', alignItems:'center', gap:12, border:`1px solid ${T.attioLine}`, borderRadius:8, padding:'12px 14px', flexShrink:0}}>
      {mark}<span style={{flex:1, fontSize:14, fontWeight:500, color:T.black}}>{label}</span>
      <UtToggle on={on} onChange={onChange}/>
    </div>);
  const dashMaster = !!(perms.dashboardNav || {}).on;
  // My Day's ticks: {default, items} lists, as Reports'.
  const myDayList = (part, rows) => { const md = perms.myDay || {}, cur = md[part] || {default:true, items:{}};
    // By whose card it is: Sales, Case, General (roleWidgets.jsx rdBySide).
    return rdBySide(rows, part === 'kpis' ? 'KPIs' : 'Widgets', part === 'kpis').map(({title, rows}) => <PermissionTable key={`${part}-${title}`} flat title={title} obj={{key:`myDay-${part}`, plural:title}} idKey={`myDay-${part}-${title}`}
      rows={rows.map(r => ({key:r.id, label:() => r.label, unscoped:true, allowed:!!md.on}))}
      value={Object.fromEntries(rows.map(r => [r.id, {on:reportOn(cur, r.id)}]))}
      set={(id, patch)=>setPerms(p => { const m = p.myDay || {}, c = m[part] || {default:true, items:{}}; return {...p, myDay:{...m, [part]:{...c, items:{...(c.items || {}), [id]:!!patch.on}}}}; })}/>); };

  const body = () => {
    if(category === 'Records' && permissionObjectOf(tab)) return (
      <ObjectPermissionsEditor key={tab} obj={permissionObjectOf(tab)} seat={def} value={perms[permissionObjectOf(tab).key]} properties={objectProps(permissionObjectOf(tab).key)}
        pipelines={hub && hub.data ? objectPipelines(hub.data, permissionObjectOf(tab).key) : []}
        onChange={(fn)=>setPerms(p => { const k = permissionObjectOf(tab).key; return {...p, [k]:fn(p[k])}; })}/>
    );
    // Which Customer Profile answers may be edited — on every record.
    if(category === 'Customer Profile Properties') return section('Customer Profile properties',
      <ProfilePropsEditor edit={perms.profileProps} view={perms.profileView} forms={profileForms} viewOnly={viewOnly} onChange={(patch)=>setPerms(p => ({...p, ...patch}))}/>);
    if(category === 'Templates'){ const t = PERMISSION_TEMPLATES.find(x => x.tab === tab); if(!t) return null;
      // The four sections (2026-11-26): Company-wide, Their Team, Their Templates, Other Users'.
      if(t.key === 'profileForms') return section(t.plural, <ProfileTemplateTicksEditor raw={(perms.templates || {}).profileForms} viewOnly={viewOnly}
        onChange={(v)=>setPerms(p => ({...p, templates:{...(p.templates || {}), profileForms:v}}))}/>);
      return section(t.plural, <TemplateSectionsEditor kind={t} raw={((perms.templates || {})[t.key] || {}).sections} viewOnly={viewOnly}
        onChange={(sections)=>setPerms(p => ({...p, templates:{...(p.templates || {}), [t.key]:{sections}}}))}/>); }
    // Workflows: on / off for every workflow.
    // Workflows: the four sections, as Templates' (2026-11-26).
    if(category === 'Workflows') return section('Workflows', <TemplateSectionsEditor kind={{plural:'Workflows'}} sections={WORKFLOW_SECTIONS} clean={workflowSectionsClean} useKeys={[]}
      raw={(perms.workflows || {}).sections} viewOnly={viewOnly} onChange={(sections)=>setPerms(p => ({...p, workflows:{sections}}))}/>);
    // Spring: the master switch, then each place (off under the master — 2026-11-26).
    if(category === 'Spring'){ const sp = perms.spring || {}, master = !!(sp.access || {}).on;
      return <div style={{display:'flex', flexDirection:'column', gap:16}}>
        {/* The master permission — a big switch, so a toggle. */}
        <div style={{display:'flex', alignItems:'center', gap:12, border:`1px solid ${T.attioLine}`, borderRadius:8, padding:'12px 14px'}}>
          <SpringMark w={28}/><span style={{flex:1, fontSize:14, fontWeight:500, color:T.black}}>Spring</span>
          <UtToggle on={master} disabled={viewOnly} onChange={(on)=>setPerms(p => ({...p, spring:{...(p.spring || {}), access:{on}}}))}/>
        </div>
        {/* Call Reviews has a Type (2026-12-18): Their Calls, Their Team Calls, All Calls; the other places are on / off. */}
        <PermissionTable typeOnly obj={{key:'spring', plural:'Spring'}} idKey="spring" rows={SPRING_PLACES.map(x => ({key:x.key, label:() => x.label, allowed:master && !viewOnly,
          ...(x.scoped ? {typeObj:{plural:x.scoped}, noLife:true} : {unscoped:true})}))}
          value={sp} set={(key, patch)=>setAt(['spring'], key, patch)}/>
      </div>; }
    // Forms: Create, View, Edit, Delete — every form alike (2026-11-26).
    if(category === 'Forms') return flatTable(['forms'], {key:'forms', plural:'Forms'},
      [row('create', 'Create'), row('view', 'View'), row('edit', 'Edit'), row('delete', 'Delete')].map(r => ({...r, viewRow:r.key === 'view'})), 'Forms');
    // Reports: Spring Access and the actions, then a view toggle per report by group (2026-11-26).
    if(category === 'Reports') return section('Reports', <ReportTogglesEditor value={perms.reports || {}} viewOnly={viewOnly}
      onChange={(reports)=>setPerms(p => ({...p, reports}))}/>);
    // Layouts & Views (2026-12-08): per place, Shared · Personal (layouts.jsx).
    if(category === 'Layouts & Views') return section('Layouts & Views', <LayoutsViewsEditor value={perms.layouts} viewOnly={viewOnly}
      onChange={(layouts)=>setPerms(p => ({...p, layouts}))}/>);
    // Dashboard: the KPIs and widgets the person may have at this level (the catalogue: dashboard.jsx dashPermissionRows) — viewing, so a View Seat has them too.
    if(category === 'Dashboard'){ const level = DASHBOARD_LEVELS.find(l => l.tab === tab); if(!level) return null;
      const cur = (perms.dashboard || {})[level.key] || {default:false, items:{}};
      return dashPermissionRows(level.key).map(sec => (
        <PermissionTable key={`${level.key}-${sec.title}`} flat title={sec.title} obj={{key:`dashboard-${level.key}`, plural:sec.title}} idKey={`dashboard-${level.key}-${sec.title}`}
          rows={sec.rows.map(r => ({key:r.id, label:() => r.label, unscoped:true, allowed:dashMaster}))}
          value={Object.fromEntries(sec.rows.map(r => [r.id, {on:dashboardOn(perms.dashboard, level.key, r.id)}]))}
          set={(id, patch)=>setPerms(p => ({...p, dashboard:{...p.dashboard, [level.key]:{...cur, items:{...cur.items, [id]:!!patch.on}}}}))}/>));
    }
    // My Day (2026-11-26): the nav item's switch, then the KPI cards and widgets it may show — viewing, so a View Seat has them too.
    if(category === 'My Day') return <div style={{display:'flex', flexDirection:'column', gap:16}}>
      {masterCard('My Day', !!(perms.myDay || {}).on, (on)=>setPerms(p => ({...p, myDay:{...(p.myDay || {}), on}})))}
      {myDayList('kpis', typeof myDayKpiCatalog === 'function' ? myDayKpiCatalog() : [])}
      {myDayList('widgets', typeof myDayWidgetCatalog === 'function' ? myDayWidgetCatalog() : [])}
    </div>;
    if(category !== 'Settings & Administration') return null;
    /* Settings & Administration (2026-11-26): one tab per Settings page. A View Seat: only its own
       notification settings and navigation. */
    const A = (...path) => ['admin', ...path];
    // On / off ticks, kept as they are (no Type).
    const setFlat = (path, key, patch) => setPerms(p => { const next = copyMatrix(p); let at = next;
      path.forEach(k => { at[k] = at[k] || {}; at = at[k]; }); at[key] = {...(at[key] || {}), ...patch}; return next; });
    const ticks = (path, rows, title, objLabel) => (
      <PermissionTable key={path.join('-')} flat title={title} obj={{key:path.join('-'), plural:objLabel || title || ''}} idKey={path.join('-')}
        rows={rows.map(r => ({key:r[0], label:() => r[1], unscoped:true, allowed: r[2] != null ? r[2] : !viewOnly}))} value={getAt(path)} set={(key, patch)=>setFlat(path, key, patch)}/>);
    /* Records, Properties, Pipelines: a switch, then Create · View · Edit · Delete — ticking Edit or
       Delete ticks View; unticking View unticks them. */
    const crudCard = (path, label) => { const v = getAt(path), on = !!v.enabled;
      const set = (key, patch) => setPerms(p => { const next = copyMatrix(p); let at = next; path.forEach(k => { at[k] = at[k] || {}; at = at[k]; });
        at[key] = {on:!!patch.on};
        if(patch.on && (key === 'edit' || key === 'delete')) at.view = {on:true};
        if(!patch.on && key === 'view'){ at.edit = {on:false}; at.delete = {on:false}; }
        return next; });
      return <div key={path.join('-')} style={{display:'flex', flexDirection:'column', gap:10}}>
        {masterCard(label, on, (x)=>!viewOnly && setPerms(p => { const next = copyMatrix(p); let at = next; path.forEach(k => { at[k] = at[k] || {}; at = at[k]; }); at.enabled = x; return next; }))}
        <PermissionTable flat obj={{key:path.join('-'), plural:label}} idKey={path.join('-')} value={v} set={set}
          rows={ADMIN_CRUD.map(k => ({key:k, label:() => k.charAt(0).toUpperCase() + k.slice(1), unscoped:true, allowed:on && !viewOnly}))}/>
      </div>; };
    const scopedRows = (rows) => rows.map(([key, label, scoped]) => ({key, label:() => label, ...(scoped ? {scopes:USERS_SCOPES} : {unscoped:true}), noLife:true, allowed:!viewOnly}));
    const scopedTable = (path, title, plural, rows) => (
      <PermissionTable key={path.join('-')} title={title} obj={{key:path.join('-'), noun:plural, plural}} idKey={path.join('-')} value={getAt(path)}
        set={(key, patch)=>setAt(path, key, patch)} rows={scopedRows(rows)}/>);
    if(tab === 'Records') return crudCard(A('records'), 'Settings → Records');
    if(tab === 'Properties') return ADMIN_RECORD_OBJECTS.filter(workspaceHasType).map(o => crudCard(A('properties', o), `${nounOf(o)} Properties`));
    if(tab === 'Pipelines') return ADMIN_RECORD_OBJECTS.filter(workspaceHasType).map(o => crudCard(A('pipelines', o), `${nounOf(o)} Pipelines`));
    if(tab === 'Import & Export') return ticks(A('importExport'), [['history', 'View All History']], 'Settings → Import & Export');
    if(tab === 'Recently Deleted') return <PermissionTable title="Recently Deleted" typeOnly obj={{key:'deleted', noun:'Item', plural:'Items'}} idKey="admin-deleted" value={getAt(A('deleted'))}
      set={(key, patch)=>setAt(A('deleted'), key, patch)} rows={[{key:'restore', label:() => 'Restore Deleted Items', noLife:true, allowed:!viewOnly}]}/>;
    if(tab === 'General') return ticks(A('defaults'), [['edit', 'Edit General Settings'], ['rates', 'Edit Exchange Rates']], 'Settings → General');
    /* Users (2026-12-10, Mohsin: every user property with its own tick): Edit User is a card of its own —
       Their Team Users / All Users, then (ticked) its property values, as Records → Edit's — and so is
       Edit Own Profile, one's own properties. */
    if(tab === 'Users'){ const uu = getAt(A('users')), userProps = ((hub && hub.data && hub.data.properties) || []).filter(p => p.objectId === 'users' && !p.archived);
      const setUsers = (key, fn) => setPerms(p => { const next = copyMatrix(p); next.admin = next.admin || {}; next.admin.users = {...(next.admin.users || {})};
        next.admin.users[key] = fn(next.admin.users[key] || {}); return next; });
      const withProps = (cur, next) => cur.editProps !== undefined ? {...next, editProps:cur.editProps} : next;
      return <>
        {scopedTable(A('users'), 'Users', 'Users', [['add', 'Add User'], ['deactivate', 'Deactivate User', true], ['reactivate', 'Reactivate User', true], ['delete', 'Delete User', true]])}
        <PermissionTable title="Edit User" obj={{key:'admin-users-edit', noun:'Users', plural:'Users'}} idKey="admin-users-edit" value={uu} rows={scopedRows([['edit', 'Edit User', true]])}
          set={(key, patch)=>setUsers('edit', cur => withProps(cur, applyPermission(cur, key, patch)))}>
          {(uu.edit || {}).on && !viewOnly && <EditOptions obj={{key:'admin-users-edit'}} value={{editProps:(uu.edit || {}).editProps}} properties={userProps}
            onChange={(patch)=>setUsers('edit', cur => ({...cur, ...patch}))}/>}
        </PermissionTable>
        <PermissionTable flat title="Edit Own Profile" obj={{key:'admin-users-own', plural:'Edit Own Profile'}} idKey="admin-users-own" value={uu}
          rows={[{key:'editOwn', label:() => 'Edit Own Profile', unscoped:true, allowed:!viewOnly}]}
          set={(key, patch)=>setUsers('editOwn', cur => ({...cur, on:!!patch.on}))}>
          {(uu.editOwn || {}).on && !viewOnly && <EditOptions obj={{key:'admin-users-own'}} value={{editProps:(uu.editOwn || {}).editProps}} properties={userProps}
            onChange={(patch)=>setUsers('editOwn', cur => ({...cur, ...patch}))}/>}
        </PermissionTable>
        {scopedTable(A('permissions'), 'Permissions', 'Users', [['edit', 'Edit Permissions', true]])}
        <React.Fragment key="admin-users-act-as">{ticks(A('users'), [['actAs', 'Act As User']], 'Act As')}</React.Fragment>
      </>; }
    if(tab === 'Seats') return scopedTable(A('seats'), 'Seats', 'Users', [['view', 'View Seats'], ['assign', 'Assign Seats', true]]);
    if(tab === 'Teams') return ticks(A('teams'), ADMIN_CRUD.map(k => [k, `${k.charAt(0).toUpperCase() + k.slice(1)} Teams`]), 'Teams');
    if(tab === 'Permission Presets') return ticks(A('presets'), [['create', 'Create Presets'], ['edit', 'Edit Presets'], ['delete', 'Delete Presets']], 'Permission Presets');
    if(tab === 'Notifications') return <>
      {scopedTable(A('notifications'), 'Notification presets', 'Users', [['create', 'Create Presets'], ['edit', 'Edit Presets'], ['delete', 'Delete Presets'], ['assign', 'Assign Presets', true]])}
      {ticks(A('notifications'), [['own', 'Edit own notification settings', true]], 'Own settings', 'Notifications')}
    </>;
    if(tab === 'Goals') return <PermissionTable title="Goals" obj={{key:'goals', noun:'Goal', plural:'Goals'}} idKey="admin-goals" value={getAt(A('goals'))}
      set={(key, patch)=>key === 'view' ? setFlat(A('goals'), key, patch) : setAt(A('goals'), key, patch)}
      rows={[{key:'view', label:() => 'View Goals', unscoped:true}, {key:'edit', label:() => 'Edit Goals', scopes:['team', 'all']}].map(a => ({...a, noLife:true, allowed:!viewOnly}))}/>;
    if(tab === 'Commission') return ticks(A('commission'), [['view', 'View Commission'], ['edit', 'Edit Commission Slabs']], 'Settings → Commission');
    if(tab === 'Ads') return ticks(A('ads'), [['add', 'Add Account'], ['view', 'View Accounts'], ['edit', 'Edit Accounts'], ['delete', 'Delete / Disconnect Accounts']], 'Settings → Ads');
    if(tab === 'Navigation') return ticks(A('navigation'), [['own', 'Manage Own Navigation', true], ['branch', 'Edit Branch Navigation']], 'Navigation');
    if(tab === 'Brand') return ticks(A('brand'), [['view', 'View Brand'], ['logo', 'Edit Company Logo'], ['signature', 'Edit Own Email Signature'], ['letterhead', 'Edit Digital Letterhead'], ['bank', 'Edit Bank Details']], 'Settings → Brand');
    if(tab === 'Settings History') return ticks(A('history'), [['view', 'View Settings History']], 'Settings History');
    return null;
  };
  return (
    <div style={{display:'flex', borderTop:`1px solid ${T.borderStrong}`, minHeight:480}}>
      {/* Left — categories; selecting one swaps the right-hand content. */}
      <div style={{width:250, flexShrink:0, borderRight:'1px solid #EFEFEF', padding:12, display:'flex', flexDirection:'column', gap:14}}>
        <span style={{fontSize:14, fontWeight:500, color:T.black}}>Permissions</span>
        <ToolbarSearch search={find} onSearch={setFind} width="100%" placeholder="Search Permissions"
          inputStyle={{height:28, boxSizing:'border-box', padding:'0 10px 0 30px', border:'1px solid #EFEFEF', background:'#FDFDFD'}}/>
        <div style={{display:'flex', flexDirection:'column', gap:6}}>
          {categories.map(c => (
            <div key={c} onClick={()=>{ setCategory(c); const t = (PERMISSION_TABS[c] || []).find(x => f && x.toLowerCase().includes(f)); if(t) setTabs(x => ({...x, [c]:t})); }}
              style={{minHeight:29, display:'flex', alignItems:'center', padding:'4px 8px', borderRadius:6, cursor:'pointer',
              fontSize:13, color: category === c ? '#fff' : T.black, background: category === c ? T.black : 'transparent', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', gap:8}}>
              {c === 'Spring' && <img src="assets/brand/spring-logo.svg" alt="" width={20} height={10} style={{display:'block', flexShrink:0}}/>}{c}</div>
          ))}
        </div>
      </div>

      {/* Right — the selected category, with its horizontal tabs. */}
      <div style={{flex:1, minWidth:0, padding:12, display:'flex', flexDirection:'column', gap:16}}>
        {/* The Dashboard nav item's switch, above its levels (2026-11-26). */}
        {category === 'Dashboard' && (readOnly ? <div aria-disabled="true" style={{pointerEvents:'none'}}>{masterCard('Dashboard', dashMaster, ()=>{})}</div>
          : masterCard('Dashboard', dashMaster, (on)=>setPerms(p => ({...p, dashboardNav:{on}}))))}
        {PERMISSION_TABS[category] && (
          <div style={{display:'flex', gap:8, borderBottom:`1px solid ${T.borderStrong}`, overflowX:'auto', flexShrink:0}}>
            {PERMISSION_TABS[category].map(t => <UtTab key={t} label={t} active={tab === t} onClick={()=>setTabs(x => ({...x, [category]:t}))}/>)}
          </div>
        )}
        {viewOnly && category === 'Settings & Administration' && !['Notifications', 'Navigation'].includes(tab) && <div style={stTextB}>A View Seat can't be given Settings & Administration permissions.</div>}
        {readOnly && <div style={stTextB}>You can view these permissions but not change them.</div>}
        {readOnly ? <div aria-disabled="true" style={{pointerEvents:'none', display:'flex', flexDirection:'column', gap:16}}>{body()}</div> : body()}
      </div>
    </div>
  );
}

const copyMatrix = (m) => JSON.parse(JSON.stringify(m));

/* Edit Permissions for one user: Select Seat → Choose how to access → (manual) Permission
   Preset + matrix. The seat sets what can be granted; the preset sets what is granted. */
/* Permission Management: Assign — the seat, how access is given and the preset; Edit — the
   permission matrix (and saving it as a preset). What the signed-in user can't change shows locked. */
const Locked = ({on, note, children}) => on ? children : (
  <div style={{display:'flex', flexDirection:'column', gap:8}}>
    <div style={stTextB}>{note}</div>
    <div aria-disabled="true" style={{pointerEvents:'none', opacity:.6}}>{children}</div>
  </div>
);
function EditPermissionsDrawer({user, seats, presets, onClose, onSave, onStub, onCreatePreset}){
  // Applying a preset comes with Edit Permissions; the seat also needs Assign Seats (2026-11-26).
  const editOk = userAdminCan('permissions', 'edit', user), assignOk = editOk, seatOk = seatChangeCan(user);
  const startSeat = user.seat || 'View Seat';
  const [seat, setSeat] = React.useState(startSeat);
  const [access, setAccess] = React.useState(user.access || 'manual');
  // Presets belong to a seat type: only the selected seat's presets are offered.
  const presetsFor = (type) => presets.filter(p => p.seat === type).map(p => p.name);
  const [preset, setPreset] = React.useState(presetsFor(startSeat).includes(user.preset) ? user.preset : (presetsFor(startSeat)[0] || ''));
  const matrixOfPreset = (name, type) => { const p = presets.find(x => x.name === name && x.seat === type); return p ? normalizePermissions(copyMatrix(p.permissions)) : null; };
  // A user on a real preset keeps their own permissions; otherwise start from the selected preset.
  const [perms, setPerms] = React.useState(() => normalizePermissions((presetsFor(startSeat).includes(user.preset) && user.permissions)
    || matrixOfPreset(preset, startSeat)));
  // Changing the seat switches to that seat's first preset and applies it.
  React.useEffect(()=>{
    const names = presetsFor(seat);
    if(!names.includes(preset)){ setPreset(names[0] || ''); const m = matrixOfPreset(names[0], seat); if(m) setPerms(m); }
  }, [seat]);
  /* Choosing a preset applies its matrix. Save Permission Preset is enabled only once the
     permissions deviate from the selected preset, and saves them as a new preset. */
  const presetDef = presets.find(p => p.name === preset && p.seat === seat);
  const choosePreset = (name) => {
    setPreset(name);
    const m = matrixOfPreset(name, seat);
    if(m) setPerms(m);
  };
  const deviates = !presetDef || JSON.stringify(perms) !== JSON.stringify(normalizePermissions(presetDef.permissions));
  const [namingPreset, setNamingPreset] = React.useState(false);
  const def = seatDef(seat);
  // No one gives more than they hold (permissionsWithin): the all-access option and presets beyond the giver's own are off; so is Save while the matrix goes beyond.
  const capped = grantCapped(), over = access === 'all' ? capped : !canGrant(perms);

  /* "Make super Admin" (Full Seat) / "Grant all view permissions" (View Seat) applies that seat's
     all-access preset — Super Admin / Viewer — with its matrix. */
  const save = () => access === 'all'
    ? onSave({seat, access, preset:def.allPreset, permissions:matrixOfPreset(def.allPreset, seat) || perms})
    : onSave({seat, access, preset, permissions:perms});

  return (<>
    <PermissionsDrawerFrame title="Edit Permissions" onClose={onClose} onSave={save} canSave={!over} note={over ? "You can't give more than your own permissions." : null}>
      <Locked on={assignOk} note="You can't assign this user's seat, access or preset.">
      <div style={{display:'flex', flexDirection:'column', gap:24}}>
      {/* 1 — the seat type, with what's left of it; everything below follows from it. */}
      <div style={{display:'flex', flexDirection:'column', gap:12}}>
        <StField label="Select Seat" required>
          <StSelect value={seat} onChange={setSeat} disabled={!seatOk} options={SEAT_TYPES.map(st => {
            const n = seatsAvailable(seats, st.key, user.id);
            return {value:st.key, label:`${st.key}: ${availableLabel(n)}`, disabled: n <= 0 && st.key !== user.seat};
          })}/>
        </StField>
        <div style={stTextB}>
          <span style={{color:T.black, fontWeight:500}}>{availableLabel(seatsAvailable(seats, seat, user.id))}</span> · {def.description}
        </div>
      </div>

      {/* 2 — how access is given on this seat. */}
      <div style={{display:'flex', flexDirection:'column', gap:12}}>
        <span style={{fontSize:14, fontWeight:500, color:T.black}}>Choose how to access</span>
        <div style={{display:'flex', gap:12}}>
          <StRadioCard selected={access === 'manual'} title={def.manualTitle} description={def.manualDescription} onSelect={()=>setAccess('manual')}/>
          <div aria-disabled={capped} style={{flex:1, minWidth:0, display:'flex', ...(capped ? {opacity:.5, pointerEvents:'none'} : {})}}>
            <StRadioCard selected={access === 'all'} title={def.allTitle} description={def.allDescription} onSelect={()=>setAccess('all')}/>
          </div>
        </div>
      </div>
      </div>
      </Locked>

      {/* Granting everything on the seat leaves nothing to choose, so the preset and the
          editor apply only to manually assigned access. */}
      {access === 'manual' && (<>
        {/* The preset sits in its own bordered section, set apart from the permission matrix. */}
        <div style={{display:'flex', alignItems:'flex-end', gap:16, border:`1px solid ${T.borderStrong}`, borderRadius:12, padding:16}}>
          <div style={{display:'flex', flexDirection:'column', gap:8, minWidth:0}}>
            <StField label="Choose a Permission Preset"><Locked on={assignOk} note=""><StSelect value={preset} options={presetsFor(seat).map(name => ({value:name, label:name, disabled:capped && !canGrant(matrixOfPreset(name, seat))}))} onChange={choosePreset}/></Locked></StField>
            <div style={stTextB}>Apply a ready-made permission matrix to this user with a preset.</div>
          </div>
          <div style={{marginLeft:'auto', paddingBottom:24}}>
            <StSecondary label="Save Permission Preset" disabled={!deviates || !editOk || over || !presetsCan('create')} onClick={()=>setNamingPreset(true)}/>
          </div>
        </div>
        <PermissionMatrixEditor seat={seat} perms={perms} setPerms={setPerms} readOnly={!editOk}/>
      </>)}
    </PermissionsDrawerFrame>
    {namingPreset && <SavePresetModal seat={seat} presets={presets} onCancel={()=>setNamingPreset(false)}
      onSave={(name) => {
        onCreatePreset({id:`pp-${Date.now()}`, name, seat, permissions:copyMatrix(perms)});
        setPreset(name); setNamingPreset(false);
      }}/>}
  </>);
}

/* Edit preset (Permission Presets → row ⋯): the preset's own matrix, for its seat type. Saving
   updates the preset; users already on it keep the permissions they were saved with. */
function EditPresetDrawer({preset, onClose, onSave}){
  const [perms, setPerms] = React.useState(() => normalizePermissions(copyMatrix(preset.permissions)));
  // No one makes a preset hold more than they do (2026-12-01, the audit — a person on it could raise their own permissions).
  const over = !canGrant(perms);
  return (
    <PermissionsDrawerFrame title="Edit Permission Preset" onClose={onClose} onSave={()=>!over && onSave(perms)} canSave={!over} note={over ? "You can't give more than your own permissions." : null}>
      <PermissionMatrixEditor seat={preset.seat} perms={perms} setPerms={setPerms}/>
    </PermissionsDrawerFrame>
  );
}

/* Name the new preset: the current permissions are saved as a preset for this seat type. */
function SavePresetModal({seat, presets, onCancel, onSave}){
  const [name, setName] = React.useState('');
  const n = name.trim();
  const taken = presets.some(p => p.name.toLowerCase() === n.toLowerCase());
  return (
    <StModal title="Save Permission Preset" primary="Save Permission Preset" canSubmit={!!n && !taken} onCancel={onCancel} onSubmit={()=>onSave(n)}>
      <div>
        <label style={fieldLabel} htmlFor="preset-name">Preset Name<Req/></label>
        <input id="preset-name" autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Senior Consultant" style={fieldInput}
          onKeyDown={e=>{ if(e.key === 'Enter' && n && !taken) onSave(n); }}/>
        {taken && <div style={{fontSize:12, color:T.red, marginTop:4}}>A preset with this name already exists.</div>}
      </div>
    </StModal>
  );
}

/* ── Assigning to people ── one pattern wherever something is given to people (2026-11-16; an
   email template, templates.jsx): teams and single users. A team brings its members, all ticked —
   untick the ones it isn't for; a person joining the team later has it too. Users are added one
   by one. Kept as {teams:[{id, off:[user IDs unticked]}], users:[user IDs]}; no one chosen is no
   assignment. */
const assignmentEmpty = (a) => !a || (!(a.teams || []).length && !(a.users || []).length);
const teamMembersOf = (data, teamId) => (data.users || []).filter(u => u.teamId === teamId && u.status !== 'Deactivated');
// Everyone it's assigned to (user IDs).
const assignedUserIds = (a, data) => assignmentEmpty(a) ? [] : [...new Set([
  ...(a.teams || []).flatMap(t => teamMembersOf(data, t.id).filter(u => !(t.off || []).includes(u.id)).map(u => u.id)), ...(a.users || [])])];
// A team as chosen — {id, off} — by name, with how many of its members it's for once some are unticked: "Ali's Team (3 of 4)". A team that's gone: null.
const assignedTeamName = (t, data) => { const d = data || {}, team = (d.teams || []).find(x => x.id === t.id);
  if(!team) return null;
  const all = teamMembersOf(d, t.id), on = all.filter(u => !(t.off || []).includes(u.id)).length;
  return `${team.name}${on < all.length ? ` (${on} of ${all.length})` : ''}`; };
// On one line: "Ali's Team (3 of 4), Hira Javed" — "Everyone" while it's assigned to no one.
const assignmentLabel = (a, data) => assignmentEmpty(a) ? 'Everyone' : [
  ...(a.teams || []).map(t => assignedTeamName(t, data)),
  ...(a.users || []).map(id => userLabel(id))].filter(Boolean).join(', ');
function AssignPeopleFields({value, onChange, data}){
  const a = {teams:[], users:[], ...(value || {})};
  const set = (patch) => onChange({...a, ...patch});
  const teams = data.teams || [], people = (data.users || []).filter(u => u.status !== 'Deactivated');
  const setTeam = (id, patch) => set({teams:a.teams.map(t => t.id === id ? {...t, ...patch} : t)});
  const remove = (title, onClick) => <button type="button" title={title} aria-label={title} onClick={onClick} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4}}><Icon name="close" size={12} color={T.gray600}/></button>;
  const person = {display:'flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText, minWidth:0};
  return <>
    <div><label style={fieldLabel}>Teams</label>
      <div style={{display:'flex', flexDirection:'column', gap:8}}>
        {a.teams.map(t => { const team = teams.find(x => x.id === t.id), members = teamMembersOf(data, t.id), off = t.off || [];
          return team && (
            <div key={t.id} style={{border:`1px solid ${T.attioLine}`, borderRadius:8, padding:'8px 10px', display:'flex', flexDirection:'column', gap:6}}>
              <div style={{display:'flex', alignItems:'center', gap:8}}>
                <span style={{flex:1, minWidth:0, fontSize:13, fontWeight:600, color:T.attioText}}>{team.name}</span>
                {remove(`Remove ${team.name}`, ()=>set({teams:a.teams.filter(x => x.id !== t.id)}))}
              </div>
              <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'6px 12px'}}>
              {members.map(u => { const toggle = () => setTeam(t.id, {off: off.includes(u.id) ? off.filter(x => x !== u.id) : [...off, u.id]}); return (
                <label key={u.id} onClick={e=>{ e.preventDefault(); toggle(); }} style={{...person, cursor:'pointer'}}>
                  <RowCheckbox checked={!off.includes(u.id)} onChange={toggle}/><Avatar name={u.name} size={20}/><PersonNameLines user={u}/>
                </label>); })}
              </div>
            </div>); })}
        <FormSelect value="" placeholder="Add a team" options={teams.filter(t => !a.teams.some(x => x.id === t.id)).map(t => ({value:t.id, label:t.name}))}
          onChange={(id)=>id && set({teams:[...a.teams, {id, off:[]}]})} ariaLabel="Add a team"/>
      </div>
    </div>
    <div><label style={fieldLabel}>Users</label>
      <div style={{display:'flex', flexDirection:'column', gap:6}}>
        {a.users.map(id => (
          <div key={id} style={person}>
            <Avatar name={userLabel(id)} size={20}/><span style={{flex:1, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{userLabel(id)}</span>
            {remove(`Remove ${userLabel(id)}`, ()=>set({users:a.users.filter(x => x !== id)}))}
          </div>
        ))}
        <SearchableSelect value="" placeholder="Add a person" searchPlaceholder="Search users" options={people.filter(u => !a.users.includes(u.id)).map(u => ({value:u.id, label:u.name}))}
          onChange={(id)=>id && set({users:[...a.users, id]})}/>
      </div>
    </div>
  </>;
}
/* The window it's done in: `title` ("Assign Template"), the fields, Cancel / the title again. */
function AssignPeopleModal({title, value, data, onCancel, onSave}){
  const [a, setA] = React.useState(() => ({teams:[], users:[], ...(value || {})}));
  return (
    <StModal title={title} primary={title} width={480} onCancel={onCancel} onSubmit={()=>onSave(a)}>
      <AssignPeopleFields value={a} onChange={setA} data={data}/>
    </StModal>
  );
}

Object.assign(window, {withWhatsAppSides, whatsAppTypeCan, whatsAppWide, withLeadHoldsTeam, withSalesBrandOff, mainRecordType, assignedTeamName, callReviewScope, callReviewCan, CALL_REVIEW_PRESET_SCOPES, withCallReviewPresetScopes, TEMPLATE_SCOPES, templateScopeTabs, inTemplateScope, adminFlag, ratesCan, commissionCan, adsCan, navOwnCan, navBranchCan, brandCan, settingsHistoryCan, recentlyDeletedCan, importHistoryAllCan, teamsCan, presetsCan, notifPresetCan, goalEditCan, userTeamChangeCan, seatChangeCan, inviteCan, importCan, exportCan, actsOnUser, ADMIN_CRUD, dashNavCan, myDayNavCan, myDayKpiCan, myDayWidgetCan, WORKFLOW_SECTIONS, workflowRowFor, workflowById, workflowAppliesOptions, appliesToAllowed, importExportCan, reportOn, SPRING_PLACES, springCan, formCan, formsAny, reportActionCan, reportCan, reportsAny, withTeamViewTools, withToolAssociated, accessAs, permsOfUser, userAdminCan, userPropEditCan, userPropEditAny, userPropKeys, renameUser, PROFILE_PRESET_TICKS, withProfilePresetTicks, UtTab, PermissionsDrawerFrame, teamScope, PERSONAS, MOCK_PERSONAS_VERSION, withMockPersonas, personaRecords, DASHBOARD_LEVELS, dashboardOn, dashboardCan, PRESET_DEFAULTS_VERSION, withPresetDefaults, permissionsWithin, assignmentEmpty, assignedUserIds, assignmentLabel, AssignPeopleFields, AssignPeopleModal, countLink, iconBtn, UserEditPanel, saveUserProfileIn, nameFromEmail, memberFromSession, withSessionMember, EMPTY_PEOPLE_DATA, RecordAccessCtx, useRecordAccess, normalizePermissions, setAccessContext, accessUser, toolCan, visibleActivities, activityCan, canAdd, PERMISSION_TOOLS, EditPresetDrawer, PermissionMatrixEditor, UsersTeamsSettings, UsersModule, SeatsModule, TeamsModule, PresetsModule, RecordViewsModule, SAMPLE_USERS, SAMPLE_PEOPLE_DATA, EditPermissionsDrawer});
