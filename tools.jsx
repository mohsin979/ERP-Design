/* HOF Pulse ERP — Tools: Calls, Tasks, Emails, Meetings and Notes across the workspace.

   Each page lists every activity of its kind, whatever Contact, Deal or Customer it's on — the
   record views every CRM page has (views, search, Filters, Table Settings), with the record it
   belongs to (a link that opens it). Calls, Emails, Meetings and Notes use the page's whole width
   (2026-11-23, the stakeholder's layout): the record's time trail on the left, without row actions,
   and the picked activity's details on the right — the first one to start with (ListToolPage);
   Tasks open the same way, on a timeline (2026-12-31), with a table and a board after it, where a task opens in a side panel. The details are the usual ones
   (Edit, ⋯ Delete, comments, Reply …) — the same component the record's own tab uses, so a change
   here is the record's change, and the other way round (recordHub.jsx). New items are created
   against a record chosen first: Log Call or a live Call, Task, Schedule / Log Meeting, Note, Log
   Email (an email outside the CRM, entered by hand); New email opens the composer. Quotes have their own page (quotes.jsx). */

const dateKey = (d) => { if(!d) return ''; const z = zonedParts(d), p = (n) => String(n).padStart(2, '0'); return `${z.y}-${p(z.m + 1)}-${p(z.d)}T${p(z.h)}:${p(z.mi)}`; };
// Who did it: the person who added it (their stamped name), the client (named as the record's person), or the team member.
const byName = (a, record) => a.source === 'you' ? a.by || CURRENT_USER.name : a.source === 'client' ? (record && record.name) || 'Client' : a.by || '';
const viewFilter = (id, name, prop, value) => ({id, name, filters:{nodes:[{id:`f-${id}`, kind:'row', joinOp:'AND', prop, op:'is', value, value2:'', values:[]}]}, sort:{key:'date', dir:'desc'}});
const isUpcoming = (a) => (a.status === 'scheduled' || a.status === 'requested') && new Date(a.scheduledFor || a.at).getTime() > Date.now();   // an office meeting awaiting approval too

/* What each page lists: its activity type, columns (after the first, which opens the item, and
   Record / Record Type), filters, default views and what it creates. */
const TOOL_PAGES = {
  calls: {type:'call', noun:'call', label:'Call', first:{key:'subject', label:'Call', width:220},
    row:(a) => ({subject:`${a.logged ? 'Call log' : 'Call'} · ${a.outcome || 'No outcome'}`, callType:a.logged ? 'Call log' : 'Call', outcome:a.outcome || '',
      duration:a.durationMin ? `${a.durationMin} min` : '', direction:a.direction === 'inbound' ? 'Inbound' : 'Outbound'}),
    columns:[{key:'callType', label:'Call Type', width:120, filter:'select'}, {key:'outcome', label:'Outcome', width:150, filter:'select'},
      {key:'direction', label:'Direction', width:120, filter:'select'}, {key:'duration', label:'Duration', width:110}],
    views:[{id:'tcall-all', name:'All Calls', sort:{key:'date', dir:'desc'}}, viewFilter('tcall-logs', 'Call Logs', 'callType', 'Call log'), viewFilter('tcall-calls', 'Calls', 'callType', 'Call')],
    create:['Call', 'Log Call']},
  tasks: {type:'task', noun:'task', label:'Task', first:{key:'subject', label:'Task', width:240},
    row:(a) => ({subject:a.title || 'Task', status:taskStatusLabel(a.status) || '', open:isTaskOpen(a) ? 'Open' : 'Completed', overdue:isOverdue(a) ? 'Yes' : 'No',
      taskType:a.taskType || '', assignee:a.assignee || '', due:a.due ? dateKey(a.due) : ''}),
    columns:[{key:'status', label:'Status', width:130, filter:'select'}, {key:'due', label:'Due', width:150, filter:'date', date:'due'}, {key:'overdue', label:'Overdue', width:100, filter:'select'},
      {key:'taskType', label:'Task Type', width:120, filter:'select'}, {key:'assignee', label:'Assigned To', width:160, filter:'select'}],
    filterOnly:[{key:'open', label:'Task State', type:'select'}],
    views:[viewFilter('ttask-open', 'Open Tasks', 'open', 'Open'), viewFilter('ttask-overdue', 'Overdue', 'overdue', 'Yes'), viewFilter('ttask-done', 'Completed', 'open', 'Completed'),
      {id:'ttask-all', name:'All Tasks', sort:{key:'date', dir:'desc'}}],
    create:['Task']},
  emails: {type:'email', noun:'email', label:'Email', first:{key:'subject', label:'Subject', width:260},
    row:(a) => ({subject:a.title || '(No subject)', folder: a.status === 'scheduled' ? 'Scheduled' : a.direction === 'received' ? 'Inbox' : 'Sent',
      to:(a.to || []).join(', '), template:a.templateId ? 'Template' : '', emailType:a.logged ? 'Email log' : 'Email'}),
    columns:[{key:'folder', label:'Folder', width:110, filter:'select'}, {key:'emailType', label:'Email Type', width:120, filter:'select'}, {key:'to', label:'To', width:200}],
    views:[viewFilter('temail-inbox', 'Inbox', 'folder', 'Inbox'), viewFilter('temail-sent', 'Sent', 'folder', 'Sent'), viewFilter('temail-scheduled', 'Scheduled', 'folder', 'Scheduled')],
    create:['Email', 'Log Email']},
  meetings: {type:'meeting', noun:'meeting', label:'Meeting', first:{key:'subject', label:'Meeting', width:240},
    row:(a) => ({subject:a.title || 'Meeting', meetingType:a.logged ? 'Meeting log' : 'Meeting', platform:a.platform || '', when: isOngoing(a) ? 'Ongoing' : isUpcoming(a) ? 'Upcoming' : 'Past',
      organiser:a.organizer || a.by || ''}),
    columns:[{key:'when', label:'When', width:110, filter:'select'}, {key:'meetingType', label:'Meeting Type', width:140, filter:'select'},
      {key:'platform', label:'Where', width:130, filter:'select'}, {key:'organiser', label:'Organizer', width:160, filter:'select'}],
    views:[viewFilter('tmeet-up', 'Upcoming', 'when', 'Upcoming'), viewFilter('tmeet-past', 'Past', 'when', 'Past'), {id:'tmeet-all', name:'All Meetings', sort:{key:'date', dir:'desc'}}],
    create:['Schedule Meeting', 'Log Meeting']},
  notes: {type:'note', noun:'note', label:'Note', first:{key:'subject', label:'Note', width:320},
    row:(a) => ({subject:richTextPlain(a.body).slice(0, 90) || 'Note', linked:a.callId ? 'Call' : a.meetingId ? 'Meeting' : a.taskId ? 'Task' : ''}),
    columns:[{key:'linked', label:'Linked To', width:120, filter:'select'}],
    views:[{id:'tnote-all', name:'All Notes', sort:{key:'date', dir:'desc'}}],
    create:['Note']},
};

/* The side panel: an activity's detail on its own record (permissions, comments, delete), or a
   new item's form once its record is chosen. */
function ToolPanel({page, entry, creating, onClose, onCreated}){
  const hub = useRecordHub();
  const team = (hub.data.users || []).filter(u => u.status === 'Activated').map(u => u.name);
  const [target, setTarget] = React.useState({object:hubObjects()[0], id:null});
  const object = entry ? entry.object : target.object, recordId = entry ? entry.recordId : target.id;
  const record = recordId != null ? hubRecord(hub, object, recordId) : null;
  const view = record && {...record, owner:userLabel(record.owner) || record.owner};
  const acts = record ? ((hub.activities[object] || {})[recordId] || []) : [];
  const act = entry && acts.find(a => a.id === entry.act.id);
  const onAdd = (a) => hub.add(object, recordId, a);
  const onUpdate = (id, patch) => hub.update(object, recordId, id, patch);
  const title = entry ? page.label : creating;
  return (
    <PageSidePanel width={PANEL_DETAIL} title={title} onClose={onClose}
      menuItems={record ? [{label:`Open ${HUB_NOUN[object]}`, onClick:()=>hub.openRecord(object, recordId, 'panel')}] : undefined}>
      {!entry && (
        <div style={{padding:'4px 20px 16px', borderBottom:`1px solid ${T.border}`}}>
          <RecordPicker value={target} onChange={setTarget}/>
        </div>
      )}
      <div style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
        {record && <RecordAccessCtx.Provider value={{object, record}}>
          {entry ? (act ? <DetailFooterCtx.Provider value={true}><ActivityDetail key={act.id} a={act} contact={view} team={team} acts={acts} onUpdate={onUpdate} onAdd={onAdd} onStub={hub.toast} onReassign={()=>{}}/></DetailFooterCtx.Provider>
              : <div style={{padding:24, fontSize:13, color:T.attioMuted}}>This {page.noun} was deleted.</div>)
            : creating === 'Note' ? <NewNote onAdd={onAdd} onDone={(id)=>onCreated(id, object, recordId)}/>
            : creating === 'Log Call' ? <NewLogCall contact={view} team={team} onAdd={onAdd} onDone={(id)=>onCreated(id, object, recordId)}/>
            : creating === 'Task' ? <NewTask team={team} contact={view} onAdd={onAdd} onDone={(id)=>onCreated(id, object, recordId)}/>
            : creating === 'Log Meeting' ? <NewLogMeeting contact={view} team={team} onAdd={onAdd} onDone={(id)=>onCreated(id, object, recordId)}/>
            : creating === 'Log Email' ? <NewLogEmail contact={view} team={team} onAdd={onAdd} onDone={(id)=>onCreated(id, object, recordId)}/>
            : creating === 'Schedule Meeting' ? <NewScheduleMeeting contact={view} team={team} onAdd={onAdd} onDone={(id)=>onCreated(id, object, recordId)}/>
            : creating === 'Call' ? (
              <div style={{padding:20, display:'flex', flexDirection:'column', gap:12}}>
                <div style={{fontSize:13, color:T.attioText}}>{(hubRecordPerson(hub, object, recordId) || {}).phone || 'No phone number on this record'}</div>
                <div><StCta icon="call" label="Start Call" disabled={!(hubRecordPerson(hub, object, recordId) || {}).phone} onClick={()=>{ hub.startCall({object, id:recordId}); onClose(); }}/></div>
              </div>) : null}
        </RecordAccessCtx.Provider>}
      </div>
    </PageSidePanel>
  );
}

/* One Tools page (`pageId`: calls, tasks, emails, meetings, notes). */
function ToolActivityPage({pageId}){
  const hub = useRecordHub();
  const page = TOOL_PAGES[pageId];
  const [panel, setPanel] = React.useState(null);   // {ref:{object, recordId, actId}} | {creating}
  const [menu, setMenu] = React.useState(false);
  const entries = hubActivities(hub, page.type);
  const refOf = (e) => ({object:e.object, recordId:e.recordId, actId:e.act.id});
  // The open item, read fresh from its record each time (so edits and new items show at once).
  const openEntry = panel && panel.ref ? {object:panel.ref.object, recordId:panel.ref.recordId, act:{id:panel.ref.actId}} : null;
  const rows = entries.map(e => ({id:e.act.id, ...page.row(e.act), _e:e, record:e.record.name, object:HUB_NOUN[e.object], by:byName(e.act, e.record), date:dateKey(e.act.at)}));
  const columns = [page.first, {key:'record', label:'Record', width:200}, {key:'object', label:'Record Type', width:130}, ...page.columns,
    {key:'by', label:'By', width:160}, {key:'date', label:'Date', width:160}];
  const uniq = (k) => [...new Set(rows.map(r => r[k]).filter(Boolean))].sort();
  const schema = {
    properties:columns.map(c => ({key:c.key, label:c.label, width:c.width})), noun:page.noun, searchKeys:['subject', 'record', 'by'], canCreateProperty:false,
    filterProps:[{key:'object', label:'Record Type', type:'select'}, ...page.columns.filter(c => c.filter).map(c => ({key:c.key, label:c.label, type:c.filter})), ...(page.filterOnly || []),
      {key:'by', label:'By', type:'select'}, {key:'date', label:'Date', type:'date'}],
    selectValues:{object:['Lead', 'Deal', 'Customer'], by:uniq('by'), ...Object.fromEntries([...page.columns, ...(page.filterOnly || [])].filter(c => (c.filter || c.type) === 'select').map(c => [c.key, uniq(c.key)]))},
    renderCell:(key, r) => key === page.first.key ? <ContactName name={r[key]} onOpen={()=>setPanel({ref:refOf(r._e)})} style={{fontSize:'inherit', fontWeight:500}}/>
      : key === 'record' ? <HubRecordLink object={r._e.object} id={r._e.recordId} name={r.record}/>
      : (key === 'date' || (key === 'due' && r.due)) && r[key] ? <span>{key === 'due' ? fmtTaskDue(r._e.act) : fmtActStamp(new Date(r._e.act.at))}</span>
      : undefined,
    renderActions:(r) => <RowActionsMenu title={`${page.label} Actions`} width={MENU_W} items={[
      {label:`View ${titleWord(page.noun)}`, onClick:()=>setPanel({ref:refOf(r._e)})},
      {label:`Open ${r.object}`, onClick:()=>hub.openRecord(r._e.object, r._e.recordId, 'panel')}]}/>,
  };
  const create = (what) => { setMenu(false); if(what === 'Email') return hub.composeEmail({}); setPanel({creating:what}); };
  const addLabel = {Call:'Call', 'Log Call':'Log Call', Task:'Add Task', 'Schedule Meeting':'Schedule Meeting', 'Log Meeting':'Log Meeting', Note:'Add Note', Email:'Add Email', 'Log Email':'Log Email'};
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', position:'relative', overflow:'hidden'}}>
      <RecordViewsModule inset="page" schema={schema} rows={rows} columns={columns.map(c => c.key)} defaultViews={page.views} storeKey={`views:tools-${pageId}`}
        actions={() => page.create.length === 1
          ? <NewButton label={`New ${page.label}`} title={addLabel[page.create[0]]} onClick={()=>create(page.create[0])}/>
          : <div style={{position:'relative'}}>
              <NewButton label={`New ${page.label}`} onClick={()=>setMenu(m => !m)}/>
              <MenuShell open={menu} onClose={()=>setMenu(false)} anchorRight width={190}>
                {page.create.map(o => <MenuItem key={o} label={addLabel[o]} onClick={()=>create(o)}/>)}
              </MenuShell>
            </div>}
        overlay={panel && <ToolPanel key={panel.ref ? panel.ref.actId : panel.creating} page={page} entry={openEntry} creating={panel.creating}
          onClose={()=>setPanel(null)}
          onCreated={(id, object, recordId)=>{
            if(!id) return setPanel(null);
            setPanel({ref:{object, recordId, actId:id}});
            hub.toast(`${page.label} added`);
          }}/>}/>
    </div>
  );
}

/* ── List-and-detail pages (Calls, Emails, Meetings, Notes) ── the record Calls tab's layout across
   every record: pills over the list with the page's add button on the right, then search and
   Filters; the items on the left, each identified by its Contact, Deal or Customer; the selected
   item on the right in its usual detail (Edit, comments, Reply, ⋯ Delete). Adding asks for the
   record first, then opens the item's usual form (Email: the composer). */
// The workspace's record types only, by their names (HOF Partners: Lead calls, Customer calls).
// Title Case: "All Calls", "Contact Calls".
const titleWord = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const RECORD_FEEDS = (noun) => [{id:'all', name:`All ${titleWord(noun)}s`}, ...hubObjects().filter(recordTypeCan).map(o => ({id:o, name:`${HUB_NOUN[o]} ${titleWord(noun)}s`}))];   // only the record types they may see
const byRecordFeed = (e, feed) => feed === 'all' || e.object === feed;
// Emails' and Meetings' second level: by the record each is on.
const SECOND_LEVEL = (plural) => [{id:'all', name:`All ${plural}`}, ...hubObjects().filter(recordTypeCan).map(o => ({id:o, name:`${HUB_NOUN[o]} ${plural}`}))];
// Bounced (2026-12-08): an email that never reached the person (activities.jsx emailFailed) — out of Sent; Threads still lists it.
const emailFolder = (a) => a.status === 'scheduled' ? 'scheduled' : a.direction === 'received' ? 'inbox' : emailFailed(a) ? 'failed' : 'sent';
// Which emails a folder tab lists: Threads every sent and received email (not one still scheduled); the others their own.
const emailInFolder = (a, folder) => folder === 'threads' ? emailFolder(a) !== 'scheduled' : emailFolder(a) === folder;
/* A meeting is Upcoming before it starts, Ongoing from its start to its end (its duration, 30
   minutes when it has none — 2026-11-18), then Past. A logged meeting is always Past. */
const isOngoing = (a) => { if(a.logged || a.status === 'cancelled' || a.status === 'requested') return false; const t = new Date(a.scheduledFor || a.at).getTime(), now = Date.now();
  return t <= now && now < t + (Number(a.durationMin) || 30) * 60000; };
const meetingWhen = (a) => isOngoing(a) ? 'ongoing' : isUpcoming(a) ? 'upcoming' : 'past';
const LIST_PAGES = {
  calls: {type:'call', noun:'call', addTab:'calls', get feeds(){ return RECORD_FEEDS('call'); }, inFeed:byRecordFeed, showDirection:true,
    line:(a) => callResult(a), added:'Call logged', search:(a) => [a.outcome, byName(a), a.body],
        fields:(a) => ({callType:isInboundCall(a) ? 'Inbound' : 'Outbound', logged:a.logged ? 'Call log' : 'Call', outcome:a.outcome || ''}),
    filters:[{key:'callType', label:'Call Type', type:'select', ops:['is', 'isNot'], values:['Inbound', 'Outbound']},
      {key:'logged', label:'Call or Call Log', type:'select', ops:['is', 'isNot'], values:['Call', 'Call log']},
      {key:'outcome', label:'Call Outcome', type:'select', ops:['is', 'isNot', 'isAnyOf']}],
    byLabel:'Call By', dateLabel:'Call Date'},
  // `tabs`: Threads / Sent / Received / Scheduled / Bounced as the tab strip, the record types as the pills (as Meetings).
  emails: {type:'email', noun:'email', addTab:'email', feeds:EMAIL_FOLDER_TABS, get secondary(){ return SECOND_LEVEL('Emails'); }, tabs:true,
    inFeed:(e, feed) => emailInFolder(e.act, feed), line:(a) => a.title || '(No subject)',
    when:(a) => a.status === 'scheduled' ? new Date(a.scheduledFor || a.at) : new Date(a.at),
    added:'Email logged', fields:(a) => ({logged:a.logged ? 'Email log' : 'Email'}),
    filters:[{key:'logged', label:'Email or Email Log', type:'select', ops:['is', 'isNot'], values:['Email', 'Email log']}],
    byRecordType:true, search:(a) => [a.title, byName(a), a.body, ...(a.to || [])], byLabel:'From / By', dateLabel:'Email Date'},
  // `tabs`: Upcoming / Past as the tab strip (Settings → Templates'), the record types as the pills.
  meetings: {type:'meeting', noun:'meeting', addTab:'meetings', feeds:MEETING_TIME_TABS, get secondary(){ return SECOND_LEVEL('Meetings'); }, tabs:true,
    inFeed:(e, feed) => meetingWhen(e.act) === feed, line:(a) => a.title || 'Meeting',
    when:(a) => new Date(a.scheduledFor || a.at), added:'Meeting added', byRecordType:true, search:(a) => [a.title, byName(a), a.body, a.platform],
    fields:(a) => ({meetingType:a.logged ? 'Meeting log' : 'Meeting', platform:a.platform || ''}),
    filters:[{key:'meetingType', label:'Meeting Type', type:'select', ops:['is', 'isNot'], values:['Meeting', 'Meeting log']}, {key:'platform', label:'Where', type:'select', ops:['is', 'isNot', 'isAnyOf']}],
    byLabel:'Organizer', dateLabel:'Meeting Date'},
  // `tabs`: the record types as the tab strip, the note types — All, Client Request, Support, General — as the pills (2026-11-23).
  notes: {type:'note', noun:'note', addTab:'notes', feeds:NOTE_TYPE_TABS, get secondary(){ return SECOND_LEVEL('Notes'); }, tabs:true, inFeed:(e, feed) => noteInTab(e.act, feed), line:(a) => richTextPlain(a.body) || 'Note',
    added:'Note added', search:(a) => [byName(a), richTextPlain(a.body)], fields:(a) => ({linked:a.callId ? 'Call' : a.meetingId ? 'Meeting' : a.taskId ? 'Task' : 'None'}),
    filters:[{key:'linked', label:'Linked To', type:'select', ops:['is', 'isNot'], values:['Call', 'Meeting', 'Task', 'None']}], byLabel:'Note By', dateLabel:'Note Date'},
};
function listFilterSchema(page, rows){
  const uniq = (k) => [...new Set(rows.map(r => r[k]).filter(Boolean))].sort();
  return {
    properties:[], noun:page.noun, searchKeys:['text'], boards:false, selectable:false, cardSettings:false, associated:false,
    filterProps:[...page.filters.map(({values, ...f}) => f),
      ...(page.byRecordType ? [{key:'recordType', label:'Record Type', type:'select', ops:['is', 'isNot', 'isAnyOf']}] : []),
      {key:'by', label:page.byLabel, type:'select', ops:['is', 'isNot', 'isAnyOf']},
      {key:'date', label:page.dateLabel, type:'date', ops:['is', 'isNot', 'isBefore', 'isAfter', 'isBetween']}],
    selectValues:{...Object.fromEntries(page.filters.map(f => [f.key, f.values || uniq(f.key)])), recordType:['Lead', 'Deal', 'Customer'], by:uniq('by')},
  };
}
/* ── Whose activities (Calls, Tasks, Emails, Meetings, Notes) ── a compact selector beside the Add
   button: My [Activities] · My Team · Specific User · All, offered by the module's View permission
   (the broadest the user has across Contacts, Deals and Customers): their own only → no selector;
   their team → My, My Team, Specific User (team members); all → every option, Specific User
   from the whole workspace. An activity is someone's by the person on it: a call's point of
   contact, a task's assignee, an email's sender (a received one: its record's owner), a meeting's
   organiser, a note's author. "My" keeps the current user's view; the others lead with the
   person, as on record pages, with the record beside it. */
const VISIBILITY_TOOL = {call:'callLogs', task:'tasks', meeting:'meetings', note:'notes', email:'emails', whatsapp:'whatsapp'};   // emails: their own tool since 2026-12-01
const SCOPE_RANK = {own:0, team:1, all:2};
function visibilityScope(type){
  if(!ACCESS.user || !ACCESS.perms) return 'all';
  const tool = VISIBILITY_TOOL[type];
  let best = -1;
  hubObjects().forEach(o => {
    const p = ACCESS.perms[o];
    if(!p || !p.enabled) return;
    const v = tool ? (p.tools && p.tools.enabled && p.tools[tool] && p.tools[tool].view) : p.view;
    if(!v || !v.on) return;
    // No wider than the record's own View (2026-12-01): a tool can't reach records the person can't see.
    let rank = Math.min(SCOPE_RANK[v.scope] ?? 0, p.view && p.view.on ? SCOPE_RANK[p.view.scope] ?? 0 : 0);
    best = Math.max(best, rank);
  });
  // Nothing they may view: just their own (the list is filtered by record and tool View anyway — useVisibility keep).
  return ['own', 'team', 'all'][Math.max(best, 0)];
}
// The person an activity belongs to (a user's name).
function activityPerson(e){
  const a = e.act, view = {...e.record, owner:userLabel(e.record.owner) || e.record.owner};
  if(a.type === 'call'){ const p = callPointOfContact(a, view); return !p ? '' : p.kind === 'you' ? CURRENT_USER.name : p.name; }
  if(a.type === 'task') return a.assignee || '';
  if(a.type === 'email') return a.direction === 'received' ? view.owner || '' : byName(a);
  if(a.type === 'meeting') return a.organizer || byName(a);
  return byName(a);
}
// What the selector offers and filters by. `value`: {mode:'my'|'team'|'specific'|'all', people:[names]}.
function useVisibility(hub, type){
  const scope = visibilityScope(type);
  const users = (hub.data.users || []).filter(u => u.status === 'Activated');
  const me = users.find(u => u.name === CURRENT_USER.name) || null;
  const team = me && me.teamId ? users.filter(u => u.teamId === me.teamId).map(u => u.name) : [CURRENT_USER.name];
  const people = scope === 'all' ? users.map(u => u.name) : team;
  const [value, setValue] = React.useState({mode:'my', people:[]});
  const v = scope === 'own' ? {mode:'my', people:[]} : value;
  const keep = (e) => {
    // First what the record's own tab would show (2026-12-01): a record they may see, and this tool's View on it.
    if(e.record && (!recordSeen(e.object, e.record.id) || !activityVisible(e.object, e.record, e.act))) return false;
    const who = activityPerson(e);
    return v.mode === 'my' ? who === CURRENT_USER.name : v.mode === 'team' ? team.includes(who)
      : v.mode === 'specific' ? v.people.includes(who) : true;
  };
  return {scope, value:v, setValue, people, keep, personLed:v.mode !== 'my'};
}
function VisibilityOption({icon, label, active, onClick}){
  const [h, setH] = React.useState(false);
  return (
    <div onClick={onClick} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      style={{display:'flex', alignItems:'center', gap:10, padding:'8px 12px', cursor:'pointer', fontSize:13, color:T.attioText, background:'transparent'}}>
      <Icon name={icon} size={14} color={T.gray600}/>
      <span style={{flex:1, minWidth:0, fontWeight: active ? 600 : 400}}>{label}</span>
      {active && <Icon name="check" size={13} color={T.attioText}/>}
    </div>
  );
}
/* Specific User: its own dropdown, beside the selector on its left — search the people the
   permission covers and pick one or more. The button shows who's picked. */
function PeoplePicker({vis, open, setOpen}){
  const [q, setQ] = React.useState('');
  const picked = vis.value.people;
  const togglePerson = (n) => vis.setValue(x => ({mode:'specific', people: x.people.includes(n) ? x.people.filter(p => p !== n) : [...x.people, n]}));
  const shown = vis.people.filter(n => n.toLowerCase().includes(q.trim().toLowerCase()));
  const label = picked.length === 1 ? picked[0] : picked.length ? `${picked.length} users` : 'Select people';
  return (
    <div style={{position:'relative'}}>
      <button onClick={()=>setOpen(o => !o)} title="People" style={toolbarDropdownBtn(open)}>
        {picked.length === 1 ? <PersonAvatar kind="team" name={picked[0]}/> : <Icon name="usersThree" size={13} color={T.gray600}/>}
        <span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', color: picked.length ? T.attioText : T.attioMuted}}>{label}</span>
        <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{transform: open ? 'rotate(180deg)' : 'none'}}/>
      </button>
      <MenuShell open={open} onClose={()=>setOpen(false)} anchorRight width={260}>
        <div style={{padding:'8px 10px', display:'flex', flexDirection:'column', gap:4}}>
          <input autoFocus value={q} onChange={e=>setQ(e.target.value)} placeholder="Search users" aria-label="Search users" style={{...fieldText, padding:'6px 8px'}}/>
          <div style={{maxHeight:260, overflowY:'auto', display:'flex', flexDirection:'column'}}>
            {shown.map(n => (
              <label key={n} onClick={()=>togglePerson(n)} style={{display:'flex', alignItems:'center', gap:8, padding:'5px 2px', fontSize:13, color:T.attioText, cursor:'pointer'}}>
                <RowCheckbox checked={picked.includes(n)} onChange={()=>togglePerson(n)}/>
                <PersonAvatar kind="team" name={n}/>
                <PersonNameLines name={n}/>
              </label>
            ))}
            {!shown.length && <div style={{fontSize:12.5, color:T.attioMuted, padding:'6px 2px'}}>No users match</div>}
          </div>
        </div>
      </MenuShell>
    </div>
  );
}
/* Whose activities the page lists — a switch (2026-11-23; it was a dropdown): My Calls, My Team,
   Specific User, All Calls. Specific User adds its own dropdown beside it (PeoplePicker). What the
   person's permissions cover decides the options: every record's — all four; their team's — My
   Calls and My Team; their own only — no switch. */
function VisibilitySelector({vis, noun}){
  const [peopleOpen, setPeopleOpen] = React.useState(false);
  if(vis.scope === 'own') return null;
  const plural = `${noun}s`;
  const opts = [{mode:'my', label:`My ${plural}`}, {mode:'team', label:'My Team'},
    ...(vis.scope === 'all' ? [{mode:'specific', label:'Specific User'}, {mode:'all', label:`All ${plural}`}] : [])];
  const cur = opts.find(o => o.mode === vis.value.mode) || opts[0];
  const pick = (o) => { if(o.mode === cur.mode) return;
    if(o.mode === 'specific'){ vis.setValue({mode:'specific', people:[]}); return setPeopleOpen(true); }
    vis.setValue({mode:o.mode, people:[]}); setPeopleOpen(false); };
  return (
    <div style={{display:'flex', alignItems:'center', gap:8}}>
      {cur.mode === 'specific' && <PeoplePicker vis={vis} open={peopleOpen} setOpen={setPeopleOpen}/>}
      <div role="radiogroup" aria-label="Whose activities" style={{display:'flex', alignItems:'center', gap:2, border:`1px solid ${T.borderStrong}`, borderRadius:8, padding:2, background:'#fff'}}>
        {opts.map(o => { const on = o.mode === cur.mode;
          return <button key={o.mode} type="button" role="radio" aria-checked={on} onClick={()=>pick(o)}
            style={{border:'none', borderRadius:6, height:28, padding:'0 10px', cursor:'pointer', fontFamily:'inherit', fontSize:13, whiteSpace:'nowrap',
              fontWeight: on ? 600 : 500, background: on ? T.headerBg : 'transparent', color: on ? T.attioText : T.gray600}}>{o.label}</button>; })}
      </div>
    </div>
  );
}

/* A new activity from a Tools page: the creation side panel with the record first (Record Type,
   then the record), then the activity's form. `what`: 'Call' (start a call), 'Log Call', 'Note',
   'Task', 'Schedule Meeting', 'Log Meeting', 'Log Email'. `onDone(id, target, added)`. */
// `initialTarget` {object, id}: the record it starts on (Schedule Meeting from a call's row).
function NewActivityPanel({what, initialObject, initialTarget, team, prefill, onDone}){
  const hub = useRecordHub();
  const [target, setTarget] = React.useState(initialTarget || {object:initialObject || hubObjects()[0], id:null});
  const record = target.id != null ? hubRecord(hub, target.object, target.id) : null;
  const view = record && {...record, owner:userLabel(record.owner) || record.owner};
  const added = React.useRef(null);
  // Only on a record whose Tools → Create covers it (2026-12-01 — the page's "+ New …" added to any record).
  const may = !record || canAdd(target.object, record, what);
  const onAdd = (a) => { if(!may){ hub.toast(`You can't add this to that ${(HUB_NOUN[target.object] || 'record').toLowerCase()}`); return null; } added.current = a; return record && hub.add(target.object, target.id, a); };
  const finish = (id) => onDone(id, target, added.current);
  const phone = record ? (hubRecordPerson(hub, target.object, target.id) || {}).phone : null;
  const recordField = <CreateRecordField value={target} onChange={setTarget}/>;
  const form = what === 'Call'
    ? <CreatePanelFrame title="Call" onClose={()=>finish(null)} top={recordField} actions={<>
        <StSecondary label="Cancel" onClick={()=>finish(null)}/>
        <StCta icon="call" label="Start Call" disabled={!phone} onClick={()=>{ hub.startCall({object:target.object, id:target.id}); finish(null); }}/>
      </>}>
        {stack(<Field label="Phone"><ReadValue>{record ? phone || 'No phone number on this record' : ''}</ReadValue></Field>)}
      </CreatePanelFrame>
    : what === 'Log Call' ? <NewLogCall contact={view} team={team} onAdd={onAdd} onDone={finish}/>
    : what === 'Note' ? <NewNote onAdd={onAdd} onDone={finish}/>
    : what === 'Task' ? <NewTask team={team} contact={view} initial={prefill} onAdd={onAdd} onDone={finish}/>
    : what === 'Schedule Meeting' ? <NewScheduleMeeting contact={view} team={team} onAdd={onAdd} onDone={finish}/>
    : what === 'Log Meeting' ? <NewLogMeeting contact={view} team={team} onAdd={onAdd} onDone={finish}/>
    : what === 'Log Email' ? <NewLogEmail contact={view} team={team} onAdd={onAdd} onDone={finish}/>
    : null;
  return (
    <CreatePanelCtx.Provider value={{record:recordField, ready:!!record}}>
      {record ? <RecordAccessCtx.Provider value={{object:target.object, record}}>{form}</RecordAccessCtx.Provider> : form}
    </CreatePanelCtx.Provider>
  );
}
function ListToolPage({pageId}){
  const hub = useRecordHub();
  const page = LIST_PAGES[pageId];
  const team = (hub.data.users || []).filter(u => u.status === 'Activated').map(u => u.name);
  // The record type it opens on: the one the person has the most access to, else All (usersTeams.jsx mainRecordType).
  const [feed, setFeed] = React.useState(() => page.tabs ? page.feeds[0].id : mainRecordType(pageId));
  const [scope, setScope] = React.useState(() => page.tabs ? mainRecordType(pageId) : 'all');   // the record type, where the page has its own tabs too (Emails, Meetings, Notes)
  const [search, setSearch] = React.useState('');
  const [filters, setFilters] = React.useState(EMPTY_FILTERS);
  const [selected, setSelected] = React.useState(null);   // {object, recordId, actId}
  const [adding, setAdding] = React.useState(null);       // what's being added ('Log Call', 'Note', …)
  const [compose, setCompose] = React.useState(null);     // the email composer's options (new, reply, forward)
  const [stub, setStub] = React.useState(null);
  const vis = useVisibility(hub, page.type);
  const entries = hubActivities(hub, page.type).filter(vis.keep);
  const rows = entries.map(e => ({id:e.act.id, _e:e, ...page.fields(e.act), recordType:HUB_NOUN[e.object], by:byName(e.act, e.record),
    date:activityDateValue(page.when ? page.when(e.act) : e.act.at), text:[e.record.name, ...page.search(e.act)].filter(Boolean).join(' ')}));
  const schema = listFilterSchema(page, rows);
  const q = search.trim().toLowerCase();
  const when = (e) => (page.when ? page.when(e.act) : new Date(e.act.at)).getTime();
  // Upcoming meetings soonest first; everything else newest first.
  let shown = applyFilters(rows.filter(r => page.inFeed(r._e, feed) && (!page.secondary || byRecordFeed(r._e, scope)) && (!q || r.text.toLowerCase().includes(q))), filters, schema.filterProps)
    .map(r => r._e).sort((a, b) => pageId === 'meetings' && feed === 'upcoming' ? when(a) - when(b) : when(b) - when(a));
  /* Emails: one row per thread — its latest email in this folder, with how many the thread has
     (emails.jsx), threads kept apart per record. */
  const threadRows = page.type === 'email' ? threadedEmailRows(shown, (e) => e.act, (e) => `${e.object}:${e.recordId}`, (e) => (hub.activities[e.object] || {})[e.recordId] || []) : null;
  // Bounced says how many there are, in red, while there are any (2026-12-23).
  const feedTabs = page.type === 'email' ? withBouncedCount(page.feeds, entries.filter(e => byRecordFeed(e, scope)), (e) => e.act, (e) => `${e.object}:${e.recordId}`, (e) => (hub.activities[e.object] || {})[e.recordId] || []) : page.feeds;
  if(threadRows) shown = threadRows.map(t => ({...t.item, threadCount:t.count}));
  /* The page's whole width (2026-11-23, the stakeholder's layout): the time trail on the left, the
     picked activity's details on the right — the first one to start with. The rows carry no action
     here: the details beside them have the room for it (the filled button, bottom right). */
  const sel = (selected && (shown.find(e => e.act.id === selected.actId) || entries.find(e => e.act.id === selected.actId))) || (!selected && shown[0]) || null;
  const [intent, setIntent] = React.useState(null);     // what the opened activity is for ('note', 'reply')
  const [meetingOn, setMeetingOn] = React.useState(null);   // Schedule Meeting from a call's row: its record
  const entryOf = (a) => shown.find(e => e.act.id === a.id) || entries.find(e => e.act.id === a.id) || null;
  const openAct = (a, why = null) => { const e = entryOf(a); if(e){ setSelected({object:e.object, recordId:e.recordId, actId:a.id}); setIntent(why); } };
  // The trail's actions, as on a record (activityCards.jsx trailAction) — on the record each activity is on.
  const canTrail = (a, what) => { const e = entryOf(a); return !!e && (what === 'edit' ? activityCan(e.object, e.record, a, 'edit') : canAdd(e.object, e.record, TRAIL_ACTION_TOOL[what])); };
  const runTrail = (a, what) => { const e = entryOf(a); if(!e) return;
    if(what === 'note' || what === 'replyNote') return openAct(a, what === 'note' ? 'note' : 'reply');
    if(what === 'reply' || what === 'followUp') return setCompose({object:e.object, id:e.recordId, replyTo:a, ...(what === 'followUp' ? {title:'Follow Up'} : {})});
    if(what === 'callAgain') return hub.startCall({object:e.object, id:e.recordId});
    if(what === 'edit') return setCompose({object:e.object, id:e.recordId, edit:a, title:'Edit Email'});
    if(what === 'resend') return setCompose({object:e.object, id:e.recordId, resend:a, title:'Resend Email'});
    if(what === 'meeting'){ setSelected(null); setCompose(null); setMeetingOn({object:e.object, id:e.recordId}); setAdding('Schedule Meeting'); } };
  // What the details' filled button reads (activityCards.jsx detailAction): the latest call and emails of the activity's record.
  const envOf = (a) => { const e = entryOf(a); return {me:CURRENT_USER.name, latest:trailLatest(e ? (hub.activities[e.object] || {})[e.recordId] || [] : [])}; };
  const primaryOf = (a) => { const what = a && detailAction(a, envOf(a));
    return what && canTrail(a, what) ? {what, el:<button key="primary" onClick={()=>runTrail(a, what)} style={btnPrimarySm()}>{TRAIL_ACTION_LABEL[what]}</button>} : null; };
  /* Notes (2026-11-23): tick notes — or Select All — and Ask Spring (noteTools.jsx); General and
     Client Request notes only. Spring's suggested actions open the usual forms on the note's record. */
  const noteMode = pageId === 'notes' && springCan('notes');   // the ticks and Ask Spring are Spring's (Edit Permissions → Spring → Notes)
  const [picked, setPicked] = React.useState(() => new Set());
  const [spring, setSpring] = React.useState(false), [springTask, setSpringTask] = React.useState(null);
  /* Emails → Bounced (2026-12-08, Mohsin): tick emails — or Select All — and Bulk Actions: Delete
     Emails, and Delete <Records> — the records they're on (a lead, deal or customer, each once):
     confirmed by typing Delete; what the person may not delete, and records with payments, skipped. */
  const bounceMode = pageId === 'emails' && feed === 'failed';
  const pickable = noteMode ? shown.filter(e => noteTypeOf(e.act) !== 'support') : bounceMode ? shown : [], pickedList = pickable.filter(e => picked.has(e.act.id));
  const [bulkDelete, setBulkDelete] = React.useState(null);   // 'emails' | 'records'
  const pickedRecords = bounceMode ? [...new Map(pickedList.map(e => [`${e.object}:${e.record.id}`, e])).values()] : [];
  const recordWords = (() => { const types = [...new Set(pickedRecords.map(e => e.object))];
    return types.length === 1 ? {one:typeSingular(types[0], HUB_NOUN[types[0]] || 'Record'), many:typePlural(types[0], `${HUB_NOUN[types[0]] || 'Record'}s`)} : {one:'Record', many:'Records'}; })();
  const bounceBulk = bounceMode && pickedList.length ? [
    {label:'Delete Emails', danger:true, onClick:()=>setBulkDelete('emails')},
    {label:`Delete ${recordWords.many}`, danger:true, onClick:()=>setBulkDelete('records')}] : [];
  const confirmBulkDelete = () => {
    if(bulkDelete === 'emails'){
      const ok = pickedList.filter(e => activityCan(e.object, e.record, e.act, 'delete'));
      ok.forEach(e => hub.remove(e.object, e.recordId, e.act.id));
      hub.toast(`${bulkPlural(ok.length, 'email')} deleted${pickedList.length > ok.length ? ` · ${pickedList.length - ok.length} skipped (no permission)` : ''}`);
    } else {
      // As the record lists' Bulk Actions → Delete (bulkActions.jsx): no permission → skipped; payments recorded → kept.
      const may = pickedRecords.filter(e => canDeleteRecord(e.record)), ok = may.filter(e => !recordHasPayments(e.object, e.record.id));
      ok.forEach(e => hub.deleteRecord(e.object, e.record.id));
      const noPerm = pickedRecords.length - may.length, paid = may.length - ok.length;
      hub.toast(`${bulkPlural(ok.length, recordWords.one.toLowerCase(), recordWords.many.toLowerCase())} deleted${noPerm ? ` · ${noPerm} skipped (no permission)` : ''}${paid ? ` · ${paid} kept (payments recorded)` : ''}`);
    }
    setBulkDelete(null); setPicked(new Set()); setSelected(null);
  };
  const runSpring = (action) => { const e = action.item, target = {object:e.object, id:e.recordId};
    setSpring(false);
    if(action.kind === 'call') return hub.startCall(target);
    if(action.kind === 'email'){ setAdding(null); return setCompose({...target, draft:{subject:action.subject, body:action.body}}); }
    // Spring's Schedule Meeting / Add Task: only where Tools → Create covers the record (2026-12-01).
    { const rec = (hub.records[e.object] || []).find(r => String(r.id) === String(e.recordId));
      if(rec && !canAdd(e.object, rec, action.kind === 'meeting' ? 'Schedule Meeting' : 'Task')) return hub.toast(`You can't add a ${action.kind === 'meeting' ? 'meeting' : 'task'} on this record`); }
    setCompose(null); setMeetingOn(target);
    if(action.kind === 'meeting') return setAdding('Schedule Meeting');
    setSpringTask({title:action.title, taskType:'To-do'}); setAdding('Task'); };
  const pick = (what) => {
    setCompose(null); setAdding(null); setMeetingOn(null); setSpringTask(null);
    if(what === 'Email') return setCompose({object: hubObjects().includes(scope) ? scope : hubObjects().includes(feed) ? feed : undefined});
    setAdding(what);
  };
  const view = (r) => r && {...r, owner:userLabel(r.owner) || r.owner};
  // An email log shows in its folder (Sent or Inbox), as a sent email does.
  const done = (id, target, act) => { setAdding(null); if(id){ setSelected({object:target.object, recordId:target.id, actId:id}); setFeed(page.feeds.find(f => f.id === 'all') ? 'all' : page.type === 'email' && act ? emailFolder(act) : feed); setScope('all'); hub.toast(page.added); } };
  // A sent or scheduled email: shown in the folder it's in.
  const emailDone = (result, id, target) => { setCompose(null); if(id){ setFeed(result === 'scheduled' ? 'scheduled' : 'sent'); setSelected({object:target.object, recordId:target.id, actId:id}); } };
  const empty = entries.length ? `No ${page.noun}s match these filters` : `No ${page.noun}s yet`;
  // What's on screen, for Spring Everywhere (springEverywhere.jsx): this page and the activities it lists.
  const springRoot = React.useRef(null);
  useSpringScreen(springRoot, {label:CRM_NAV_LABELS[pageId] || `${page.noun}s`, noun:page.noun, activityType:page.type, search, filterCount:countAppliedFilters(filters, schema.filterProps),
    items:() => shown.map(e => ({act:e.act, object:e.object, recordId:e.recordId}))});
  return (
    <RecordSchema.Provider value={schema}>
      <div ref={springRoot} style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden', background:'#fff'}}>
        {/* The page's head (2026-11-23): the record types as its main tabs with "+ New …" at their right.
            Calls: one row under them — search and Filters, and at the right the switch of whose calls.
            Emails, Meetings, Notes — three rows: the tabs; their filled pills (folders, times, note
            types) with the switch at the right; then search and Filters. */}
        <PrimaryTabs items={(page.tabs ? page.secondary : page.feeds).map(({icon, ...it}) => it)} active={page.tabs ? scope : feed} onSelect={(id)=>{ if(page.tabs) setScope(id); else setFeed(id); setSelected(null); }}
          right={<ActivityAddButton iconOnly tabId={page.addTab} onPick={pick}/>}/>
        <RecordToolbar inset="page" oneRow={!page.tabs} searchInRow={!page.tabs} views={page.tabs ? feedTabs : []} activeViewId={feed} onSelectView={(id)=>{ setFeed(id); setSelected(null); }}
          searchPlaceholder={`Search ${titleWord(page.noun)}s`} controls={<VisibilitySelector vis={vis} noun={sentenceCase(page.noun)}/>}
          search={search} onSearch={setSearch} filters={filters} setFilters={(f)=>setFilters(typeof f === 'function' ? f(filters) : f)}
          appliedFilterCount={countAppliedFilters(filters, schema.filterProps)}/>
        <ComposeHostCtx.Provider value={{compose:(o)=>{ setAdding(null); setCompose(o); }}}>
        <div style={{flex:1, minHeight:0, display:'flex', overflow:'hidden', borderTop: page.tabs ? `1px solid ${T.border}` : 'none', position:'relative'}}>
          <div style={{width:'42%', minWidth:340, maxWidth:560, flexShrink:0, overflowY:'auto', borderRight:`1px solid ${T.border}`, padding:'8px 0'}}>
            {(noteMode || bounceMode) && <NoteSelectBar total={pickable.length} count={pickedList.length} onAsk={noteMode ? ()=>setSpring(true) : undefined}
              right={bounceBulk.length ? <BulkActionsMenu items={bounceBulk} width={200} down/> : null}
              onToggleAll={()=>setPicked(pickedList.length === pickable.length ? new Set() : new Set(pickable.map(e => e.act.id)))}/>}
            <ActivityTrail pick={(noteMode || bounceMode) && pickable.length ? {can:(a) => !noteMode || noteTypeOf(a) !== 'support', has:(a) => picked.has(a.id),
                toggle:(a) => setPicked(s => { const n = new Set(s); n.has(a.id) ? n.delete(a.id) : n.add(a.id); return n; })} : undefined}
              list={shown.map(e => e.act)} contactOf={(a) => view((entryOf(a) || {}).record)} recordOf={(a) => { const e = entryOf(a); return e ? {object:e.object, record:e.record} : null; }}
              selectedId={sel && sel.act.id} empty={empty} context={pageId === 'calls' ? 'calls' : 'type'} actions={false}
              countOf={threadRows ? (a) => (shown.find(e => e.act.id === a.id) || {}).threadCount || 1 : undefined}
              onOpen={(a)=>openAct(a)} canDo={canTrail} onAction={runTrail}/>
          </div>
          <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column'}}>
            {sel && (
              <DetailFooterCtx.Provider value={true}><DetailIntentCtx.Provider value={intent}><DetailPrimaryCtx.Provider value={primaryOf(sel.act)}>
                <div key={`${sel.act.id}:${intent || ''}`} style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
                  <RecordAccessCtx.Provider value={{object:sel.object, record:sel.record}}>
                    <ActivityDetail key={sel.act.id} a={sel.act} contact={view(sel.record)} team={team}
                      acts={(hub.activities[sel.object] || {})[sel.recordId] || []}
                      onUpdate={(id, patch)=>hub.update(sel.object, sel.recordId, id, patch)} onAdd={(a)=>hub.add(sel.object, sel.recordId, a)}
                      onStub={hub.toast} onReassign={()=>{}} across={{object:sel.object, record:sel.record, perspective: vis.personLed ? 'person' : 'mine'}}/>
                  </RecordAccessCtx.Provider>
                </div>
              </DetailPrimaryCtx.Provider></DetailIntentCtx.Provider></DetailFooterCtx.Provider>
            )}
          </div>
          {/* New items: the creation side panel over this area (record first). */}
          {bulkDelete && (() => {
            // Emails: those the person may delete (Emails → Delete on the record). Records: Delete on the record, and none with payments.
            const emails = bulkDelete === 'emails', [noun, plural] = emails ? ['email', 'emails'] : [recordWords.one.toLowerCase(), recordWords.many.toLowerCase()];
            const may = emails ? pickedList.filter(e => activityCan(e.object, e.record, e.act, 'delete')) : pickedRecords.filter(e => canDeleteRecord(e.record));
            const ok = emails ? may : may.filter(e => !recordHasPayments(e.object, e.record.id)), paid = may.length - ok.length;
            return !ok.length ? <StModal title={`Can't Delete ${emails ? 'Emails' : recordWords.many}`} cancelLabel="Close" onCancel={()=>setBulkDelete(null)}>
                <div style={{fontSize:13, color:T.gray600, lineHeight:1.5}}>None of the selected {plural} can be deleted.</div>
              </StModal>
              : <BulkDeleteModal kept={!emails} plans={!emails && ok.every(e => e.object === ok[0].object) ? {object:ok[0].object, ids:ok.map(e => e.record.id)} : undefined} count={ok.length} noun={noun} plural={plural} skipped={(emails ? pickedList : pickedRecords).length - may.length}
                note={paid ? `${bulkPlural(paid, noun, plural)} with payments recorded will be kept.` : ''} onCancel={()=>setBulkDelete(null)} onConfirm={confirmBulkDelete}/>;
          })()}
          {spring && pickedList.length > 0 && <SpringNotesPanel items={pickedList} onClose={()=>setSpring(false)} onRun={runSpring} onSource={(act)=>openAct(act)}/>}
          {adding && <NewActivityPanel key={adding} what={adding} prefill={adding === 'Task' ? springTask : undefined} initialTarget={adding === 'Schedule Meeting' || (adding === 'Task' && springTask) ? meetingOn : null} initialObject={hubObjects().includes(scope) ? scope : hubObjects().includes(feed) ? feed : hubObjects()[0]} team={team}
            onDone={noteMode && adding !== 'Note' ? (id) => { const what = adding; setAdding(null); setSpringTask(null); setMeetingOn(null); if(id) hub.toast(what === 'Task' ? 'Task added' : 'Meeting scheduled'); } : done}/>}
          {compose && <EmailComposer key={compose.replyTo ? `re-${compose.replyTo.id}` : compose.forward ? `fw-${compose.forward.id}` : compose.edit ? `ed-${compose.edit.id}` : compose.resend ? `rs-${compose.resend.id}` : 'new'} {...compose} onClose={emailDone}/>}
        </div>
        </ComposeHostCtx.Provider>
      </div>
      {stub && <StubPanel title={stub} onClose={()=>setStub(null)} zIndex={110}/>}
    </RecordSchema.Provider>
  );
}
const CallsToolPage = () => <ListToolPage pageId="calls"/>;

/* ── Tools → Tasks ── every task (Contacts, Deals, Customers) as a board by status — one fixed
   pipeline (2026-11-17): Not Started, In Progress, On Hold, Overdue, Completed — or as a table
   (the Table / Board switch, here and on a record's Tasks tab). A card shows the task's name, description (two lines), due date and who
   it's assigned to, and its record, record type, task type, who assigned it and when it was created under Details. Dragging a card to Completed
   completes it; to In Progress reopens it — asking for a new due date when it's past due; nothing
   is dragged into Overdue (it's worked out). Opening a card shows the task's usual detail (Edit,
   assignment, due date, ⋯ Delete) and its record; Add task asks for the record, then the form. */
const TASK_FEEDS = () => RECORD_FEEDS('task');
/* A task as a card (the boards, a record's Tasks tab, the dashboard's My Tasks): its name, its
   description (two lines, then cut off), its due date and who it's assigned to; the rest — record,
   record type, task type, who assigned it, created date — under Details, an accordion (closed to start).
   While it's In Progress with a Time Allowed (2026-11-20), a line under Due Date says how it stands:
   "25 min left", or in red "Over time · 10 min". */
function TaskCard({e, onOpen, onDragStart, dragging, showAssignee}){
  const a = e.act;
  const [open, setOpen] = React.useState(false);
  // In Progress with a Time Allowed: how it stands against it, refreshed each minute (activities.jsx taskTimeState).
  const time = taskTimeState(a);
  useMinuteTick(!!time);
  // The card's property rows: label on the left, value on the right.
  const row = (label, value, tone) => (
    <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:12}}>
      <span style={{fontSize:12.5, color:T.attioMuted, flexShrink:0}}>{label}</span>
      <span style={{fontSize:12.5, color: tone || T.attioText, minWidth:0, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', display:'flex'}}>{value || '—'}</span>
    </div>
  );
  return (
    <div draggable onDragStart={onDragStart} onClick={onOpen}
      style={{background:'#fff', border:`1px solid ${T.borderStrong}`, borderRadius:10, cursor:'pointer', opacity: dragging ? .5 : 1,
        boxShadow:'0 1px 2px rgba(16,24,40,.05)', minWidth:0, flexShrink:0}}>
      <div style={{padding:'14px 16px 10px', display:'flex', flexDirection:'column', gap:6}}>
        <div style={{fontSize:13.5, fontWeight:500, color:T.attioText, lineHeight:1.35, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{a.title || 'Task'}</div>
        {a.description && <div title={a.description} style={{fontSize:13, color:T.attioMuted, lineHeight:1.4, display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden', overflowWrap:'anywhere'}}>{a.description}</div>}
      </div>
      <div style={{padding:'10px 16px 12px', display:'flex', flexDirection:'column', gap:8, borderTop:`1px solid ${T.attioLine}`}}>
        {/* Its type first, as its tag; "Due date passed" under an overdue one's date (2026-11-23). */}
        {row('Task Type', <TaskTypeTag a={a}/>)}
        {row('Due Date', a.due ? fmtTaskDue(a) : '', isOverdue(a) ? T.red : null)}
        {isOverdue(a) && <div style={{fontSize:12, color:T.red, textAlign:'right', marginTop:-4}}>Due date passed</div>}
        {time && row('Time Allowed', time.label, time.over ? T.red : T.attioMuted)}
        {row('Assigned To', a.assignee && <PersonLink name={a.assignee}/>)}
      </div>
      <div style={{borderTop:`1px solid ${T.attioLine}`}}>
        <button type="button" aria-expanded={open} onClick={ev=>{ ev.stopPropagation(); setOpen(o => !o); }}
          style={{display:'flex', alignItems:'center', gap:8, width:'100%', border:'none', background:'transparent', cursor:'pointer', fontFamily:'inherit', textAlign:'left',
            padding:'9px 16px', fontSize:12.5, fontWeight:500, color:T.attioText}}>
          <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{transform: open ? 'none' : 'rotate(-90deg)', transition:'transform var(--hof-base) var(--hof-inout)', flexShrink:0}}/>Details
        </button>
        <Collapse open={open}><div style={{padding:'2px 16px 16px', display:'flex', flexDirection:'column', gap:10}}>
          {row('Record', <span onMouseDown={ev=>ev.stopPropagation()} style={{display:'flex', minWidth:0}}><HubRecordLink object={e.object} id={e.recordId ?? e.record.id} name={e.record.name}/></span>)}
          {row('Record Type', HUB_NOUN[e.object])}
          {row('Assigned By', byName(a) && <PersonLink name={byName(a)}/>)}
          {row('Created Date', fmtActDate(new Date(a.at)))}
        </div></Collapse>
      </div>
    </div>
  );
}
/* The board — Not Started, In Progress, On Hold, Overdue (automatic), Completed —  — the Tasks module's and a record's Tasks tab's. `entries`: tasks as
   {act, object, recordId, record}; `onUpdate(entry, patch)`; `onOpen(entry)`. */
function TaskStatusBoard({entries, onUpdate, onOpen, showAssignee}){
  const hub = useRecordHub(), ra = useRecordAccess();
  const [drag, setDrag] = React.useState(null);     // the dragged task's id
  const [over, setOver] = React.useState(null);     // the column it's over
  const [rescheduling, setRescheduling] = React.useState(null);   // {e, date, time, status}: an overdue task moved to an open column needs a new due date
  // Within a column: due soonest first, tasks without a due date after.
  const ordered = (list) => list.slice().sort((x, y) => (x.act.due ? new Date(x.act.due).getTime() : Infinity) - (y.act.due ? new Date(y.act.due).getTime() : Infinity));
  const drop = (state) => {
    const e = entries.find(x => x.act.id === drag);
    setDrag(null); setOver(null);
    if(!e || state === 'overdue' || taskState(e.act) === state) return;
    // Dragging changes the task: Tools → Tasks → Edit on its record, as its Start / Complete buttons (2026-12-01).
    { const o = e.object || (ra && ra.object), r = e.record || (ra && ra.record);
      if(o && r && !taskStatusCan(o, r, e.act)) return hub && hub.toast && hub.toast("You can't change this task"); }   // its assignee always may (decision 9)
    if(state === 'completed') return onUpdate(e, withTaskStart(e.act, {status:'completed'}));
    // Not Started, In Progress, On Hold: an overdue task needs a new due date first.
    if(isPastDue(e.act)) return setRescheduling({e, date:'', time:'', status:state});
    onUpdate(e, withTaskStart(e.act, {status:state}));   // into In Progress for the first time: started now
  };
  // Each status's own quiet ground and dot, as a pipeline's columns (board.jsx STATUS_TONES, 2026-12-25).
  const toneOf = (k) => LOOK_ON ? STATUS_TONES[{inProgress:'blue', onHold:'orange', overdue:'red', completed:'green'}[k] || 'grey'] : null;
  const rs = rescheduling, rsDue = rs && rs.date ? taskDueValue(rs.date, rs.time) : null, rsOk = !!rsDue && !isPastDue(rsDue);
  return (
    <div style={{flex:1, minWidth:0, overflowX:'auto', overflowY:'hidden', background: LOOK_ON ? '#fff' : T.headerBg, display:'flex', gap:12, padding:16}}>
      {TASK_STATES.map(st => {
        const col = ordered(entries.filter(e => taskState(e.act) === st.key)), canDrop = st.key !== 'overdue';
        return (
          <div key={st.key} onDragOver={ev=>{ if(!canDrop) return; ev.preventDefault(); if(over !== st.key) setOver(st.key); }} onDragLeave={()=>setOver(o => o === st.key ? null : o)} onDrop={()=>drop(st.key)}
            style={{flex:'1 0 260px', minWidth:0, display:'flex', flexDirection:'column', minHeight:0, borderRadius:12, background: over === st.key ? '#EEF2FB' : toneOf(st.key) ? toneOf(st.key).ground : '#F4F5F7',
              border:`1px solid ${over === st.key ? T.attioBlue : LOOK_ON ? 'transparent' : T.attioLine}`}}>
            <div style={{display:'flex', alignItems:'center', gap:8, padding:'12px 14px 8px'}}>
              {toneOf(st.key) && <span aria-hidden="true" style={{width:7, height:7, borderRadius:9999, background:toneOf(st.key).dot, flexShrink:0}}/>}
              <span style={{fontSize:13, fontWeight:600, color: st.key === 'overdue' ? T.red : T.attioText}}>{st.label}</span>
              <span style={{fontSize:12, color:T.attioMuted, fontVariantNumeric:'tabular-nums'}}>{col.length}</span>
            </div>
            <div style={{flex:1, minHeight:0, overflowY:'auto', padding:'0 10px 12px', display:'flex', flexDirection:'column', gap:8}}>
              {col.map(e => <TaskCard key={e.act.id} e={e} showAssignee={showAssignee} dragging={drag === e.act.id}
                onDragStart={()=>setDrag(e.act.id)} onOpen={()=>onOpen(e)}/>)}
              {!col.length && <div style={{fontSize:12.5, color:T.attioMuted, padding:'12px 4px', textAlign:'center'}}>No tasks yet</div>}
            </div>
          </div>
        );
      })}
      {rs && <StModal title="New due date" primary={`Move to ${(TASK_STATUSES.find(s => s.key === rs.status) || {}).label}`} canSubmit={rsOk} onCancel={()=>setRescheduling(null)}
        onSubmit={()=>{ if(!rsOk) return; onUpdate(rs.e, withTaskStart(rs.e.act, {status:rs.status, ...rsDue})); setRescheduling(null); }}>
        <div style={{display:'flex', gap:12}}>
          <div style={{flex:1}}><label style={fieldLabel}>Due Date<Req/></label><DateField required value={rs.date} onChange={v=>setRescheduling(x => ({...x, date:v}))} ariaLabel="Due date"/></div>
          <div style={{flex:1}}><label style={fieldLabel}>Due Time</label><TimeField value={rs.time} onChange={v=>setRescheduling(x => ({...x, time:v}))} ariaLabel="Due time"/><ClientTimeHint date={rs.date} time={rs.time} object={rs.e.object} record={rs.e.record}/></div>
        </div>
        {rs.date && !rsOk && <div style={{fontSize:12, color:T.red}}>Choose a date and time that haven't passed.</div>}
      </StModal>}
    </div>
  );
}
/* The tasks as a table — the board's other view (Tools → Tasks, a record's Tasks tab): the same
   tasks, one per row — Task (opens it), Record, Record Type, Status (Overdue in red), Due Date,
   Task Type, Assigned To, Assigned By, Created Date — in the shared grid (column resize, sort,
   pagination). */
const TASK_TABLE_COLUMNS = [{key:'title', label:'Task', width:240}, {key:'record', label:'Record', width:190}, {key:'object', label:'Record Type', width:130},
  {key:'status', label:'Status', width:130}, {key:'due', label:'Due Date', width:150}, {key:'taskType', label:'Task Type', width:120},
  {key:'assignee', label:'Assigned To', width:170}, {key:'by', label:'Assigned By', width:170}, {key:'created', label:'Created Date', width:150}];
function TaskTable({entries, onOpen, empty = 'No tasks yet', newestFirst = false}){
  const [columnOrder, setColumnOrder] = React.useState(() => TASK_TABLE_COLUMNS.map(c => c.key));
  const [columnWidths, setColumnWidths] = React.useState({});
  const [sort, setSort] = React.useState({key:'due', dir:'asc'});
  // Completed tasks: the latest first.
  React.useEffect(() => { setSort({key:'due', dir:newestFirst ? 'desc' : 'asc'}); }, [newestFirst]);
  // Soonest due first, by the time too: a date alone is due by the end of its day; no date, last.
  const dueAt = (a) => !a.due ? Number.MAX_SAFE_INTEGER : new Date(a.due).getTime() + (a.dueTime ? 0 : 86399999);
  const rows = entries.map(e => ({id:e.act.id, _e:e, title:e.act.title || 'Task', record:e.record.name, object:HUB_NOUN[e.object], status:taskStateLabel(e.act),
    due:dueAt(e.act), taskType:taskTypeOf(e.act), assignee:e.act.assignee || '', by:byName(e.act, e.record), created:dateKey(e.act.at)}));
  const schema = {properties:TASK_TABLE_COLUMNS, noun:'task', searchKeys:['title'], selectable:false, boards:false, canCreateProperty:false,
    renderCell:(key, r) => key === 'title' ? <ContactName name={r.title} onOpen={()=>onOpen(r._e)} style={{fontSize:'inherit', fontWeight:500}}/>
      : key === 'record' ? <HubRecordLink object={r._e.object} id={r._e.recordId} name={r.record}/>
      : key === 'status' ? <span style={{color: taskState(r._e.act) === 'overdue' ? T.red : T.attioText}}>{r.status}</span>
      : key === 'due' ? (r._e.act.due ? <span style={{color: isOverdue(r._e.act) ? T.red : T.attioText}}>{fmtTaskDue(r._e.act)}</span> : undefined)
      : key === 'taskType' ? <TaskTypeTag a={r._e.act}/>
      : key === 'created' ? <span>{fmtActDate(new Date(r._e.act.at))}</span>
      : undefined,
    renderActions:(r) => <RowActionsMenu title="Task Actions" width={MENU_W} items={[{label:'View Task', onClick:()=>onOpen(r._e)}]}/>};
  return (
    <RecordSchema.Provider value={schema}>
      <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column'}}>
        {rows.length ? <ContactsDataGrid rows={rows} columnOrder={columnOrder} setColumnOrder={setColumnOrder} columnWidths={columnWidths} setColumnWidths={setColumnWidths}
          sort={sort} setSort={setSort} search="" frozenLeft={1} frozenRight={0} actionsFrozen rowsPerPage={25} onOpenContact={()=>{}}/>
          : <EmptyState title={empty}/>}
      </div>
    </RecordSchema.Provider>
  );
}
/* The task table's status tabs (2026-12-23, Mohsin: "another layer of tabs … by default it would be on
   overdue"): filled pills in the order the work needs — Overdue first, then Not Started, In Progress,
   On Hold, Completed. The board has none: its columns are the statuses. */
const TASK_TAB_EMPTY = {overdue:'No overdue tasks', notStarted:'No tasks to start', inProgress:'No tasks in progress', onHold:'No tasks on hold', completed:'No completed tasks'};
const TASK_PAGE_VIEWS = [['timeline', 'listBullets', 'Timeline'], ['table', 'tableView', 'Table'], ['board', 'kanbanView', 'Board']];
const TASK_TABLE_TABS = () => ['overdue', 'notStarted', 'inProgress', 'onHold', 'completed'].map(k => TASK_STATES.find(s => s.key === k)).filter(Boolean);
function TasksBoardPage(){
  const hub = useRecordHub();
  const team = (hub.data.users || []).filter(u => u.status === 'Activated').map(u => u.name);
  const [feed, setFeed] = React.useState(() => mainRecordType('tasks'));   // the record type the person has the most access to, else All
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('overdue');   // the table's status tab
  const [filters, setFilters] = React.useState(EMPTY_FILTERS);
  const [panel, setPanel] = React.useState(null);   // {ref:{object, recordId, actId}}: the open task
  const [adding, setAdding] = React.useState(false); // the creation panel is open
  const vis = useVisibility(hub, 'task');
  // It opens on the timeline a record's Tasks tab has (2026-12-31, Mohsin); the table and the board after it.
  const [mode, setMode] = React.useState('timeline');
  const entries = hubActivities(hub, 'task').filter(vis.keep);
  const isTable = mode === 'table';
  const rows = entries.map(e => ({id:e.act.id, _e:e, taskType:taskTypeOf(e.act), assignee:e.act.assignee || '', by:byName(e.act, e.record),
    due:e.act.due ? activityDateValue(e.act.due) : '', date:activityDateValue(e.act.at), text:[e.act.title, e.act.description, e.record.name, e.act.assignee].filter(Boolean).join(' ')}));
  const uniq = (k) => [...new Set(rows.map(r => r[k]).filter(Boolean))].sort();
  const schema = {properties:[], noun:'task', searchKeys:['text'], boards:false, selectable:false, cardSettings:false, associated:false,
    filterProps:[{key:'taskType', label:'Task Type', type:'select', ops:['is', 'isNot', 'isAnyOf']}, {key:'assignee', label:'Assigned To', type:'select', ops:['is', 'isNot', 'isAnyOf']},
      {key:'by', label:'Assigned By', type:'select', ops:['is', 'isNot', 'isAnyOf']}, {key:'due', label:'Due Date', type:'date', ops:['is', 'isNot', 'isBefore', 'isAfter', 'isBetween']},
      {key:'date', label:'Created Date', type:'date', ops:['is', 'isNot', 'isBefore', 'isAfter', 'isBetween']}],
    selectValues:{taskType:TASK_TYPES, assignee:uniq('assignee'), by:uniq('by')}};
  const q = search.trim().toLowerCase();
  const shown = applyFilters(rows.filter(r => byRecordFeed(r._e, feed) && (!q || r.text.toLowerCase().includes(q))), filters, schema.filterProps).map(r => r._e);
  // The table's rows are the open status tab's; each tab says how many it has.
  const inStatus = (s) => shown.filter(e => taskState(e.act) === s), statusTabs = TASK_TABLE_TABS().map(s => ({id:s.key, name:s.label, count:inStatus(s.key).length, alert: s.key === 'overdue'}));
  // The open task is looked up among all tasks: reassigned, it's still there.
  const openEntry = panel && panel.ref ? hubActivities(hub, 'task').find(e => e.act.id === panel.ref.actId) || null : null;
  const view = (r) => r && {...r, owner:userLabel(r.owner) || r.owner};
  const byId = new Map(shown.map(e => [e.act.id, e])), entryOf = (a) => byId.get(a.id);
  const refOf = (e) => ({ref:{object:e.object, recordId:e.recordId, actId:e.act.id}});
  // The timeline (2026-12-31, Mohsin): the picked task's details beside it, as the other Tools pages — the first one to start with.
  const isTimeline = mode === 'timeline', sections = isTimeline ? taskSections(shown.map(e => e.act)) : [];
  const beside = isTimeline ? openEntry || (sections.length ? entryOf(sections[0].items[0]) : null) : null;
  // A task's details, its buttons at the bottom right, as on a record; Open <Record> in the one ⋯ menu (2026-12-29).
  // A task changed beside the timeline stays the one picked, wherever it moves to.
  const taskDetail = (e) => <DetailFooterCtx.Provider value={true}><DetailPanelMenuCtx.Provider value={e ? [{label:`Open ${HUB_NOUN[e.object]}`, glyph:'externalLink', onClick:()=>hub.openRecord(e.object, e.recordId, 'panel')}] : null}>
    <div style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
      {e ? <RecordAccessCtx.Provider value={{object:e.object, record:e.record}}>
        <ActivityDetail key={e.act.id} a={e.act} contact={view(e.record)} team={team}
          acts={(hub.activities[e.object] || {})[e.recordId] || []}
          onUpdate={(id, patch)=>{ if(isTimeline) setPanel(refOf(e)); hub.update(e.object, e.recordId, id, patch); }} onAdd={(a)=>hub.add(e.object, e.recordId, a)}
          onStub={hub.toast} onReassign={()=>{}} across={isTimeline ? {object:e.object, record:e.record, perspective: vis.personLed ? 'person' : 'mine'} : undefined}/>
      </RecordAccessCtx.Provider> : <div style={{padding:24, fontSize:13, color:T.attioMuted}}>This task was deleted.</div>}
    </div>
  </DetailPanelMenuCtx.Provider></DetailFooterCtx.Provider>;
  return (
    <RecordSchema.Provider value={schema}>
      <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden', background:'#fff', position:'relative'}}>
        {/* The same head as the other Tools pages (2026-11-23): record types as tabs with "+ New Task";
            search, Filters, then Timeline / Table / Board and the switch of whose tasks. The table has its status
            tabs in that row (search and Filters under them), so the views' switch stays where it was. */}
        <PrimaryTabs items={TASK_FEEDS()} active={feed} onSelect={(id)=>{ setPanel(null); setFeed(id); }} right={<ActivityAddButton iconOnly tabId="tasks" onPick={()=>{ setPanel(null); setAdding(true); }}/>}/>
        <RecordToolbar inset="page" oneRow={!isTable} searchInRow={!isTable} views={isTable ? statusTabs : []} activeViewId={status} onSelectView={setStatus} searchPlaceholder="Search Tasks"
          controls={<div style={{display:'flex', alignItems:'center', gap:8}}><TableBoardSwitch mode={mode} onChange={(m)=>{ setPanel(null); setMode(m); }} options={TASK_PAGE_VIEWS}/><VisibilitySelector vis={vis} noun="Task"/></div>}
          search={search} onSearch={setSearch} filters={filters} setFilters={(f)=>setFilters(typeof f === 'function' ? f(filters) : f)}
          appliedFilterCount={countAppliedFilters(filters, schema.filterProps)}/>
        <div style={{flex:1, minHeight:0, display:'flex', position:'relative'}}>
        {isTable ? <TaskTable entries={inStatus(status)} newestFirst={status === 'completed'} empty={TASK_TAB_EMPTY[status]} onOpen={(e)=>setPanel({ref:{object:e.object, recordId:e.recordId, actId:e.act.id}})}/>
          : isTimeline ? <>
              <div style={{width:'42%', minWidth:340, maxWidth:560, flexShrink:0, overflowY:'auto', borderRight:`1px solid ${T.border}`, padding:'8px 0'}}>
                <ActivityTrail list={shown.map(e => e.act)} sections={sections} contactOf={(a)=>view((entryOf(a) || {}).record)} recordOf={(a)=>entryOf(a) || null} context="type" actions={false} empty="No tasks yet"
                  selectedId={beside && beside.act.id} onOpen={(a)=>setPanel(refOf(entryOf(a)))}/>
              </div>
              <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column'}}>{beside && taskDetail(beside)}</div>
            </>
          : <TaskStatusBoard entries={shown} showAssignee={vis.personLed} onUpdate={(e, patch)=>hub.update(e.object, e.recordId, e.act.id, patch)}
          onOpen={(e)=>setPanel({ref:{object:e.object, recordId:e.recordId, actId:e.act.id}})}/>}
        {/* New task: the creation side panel over the board (record first). */}
        {adding && <NewActivityPanel what="Task" initialObject={hubObjects().includes(feed) ? feed : hubObjects()[0]} team={team}
          onDone={(id, target)=>{ setAdding(false); if(id){ setPanel({ref:{object:target.object, recordId:target.id, actId:id}}); hub.toast('Task added'); } }}/>}
        </div>
        {panel && !isTimeline && (
          <PageSidePanel width={PANEL_DETAIL} title={(openEntry && openEntry.act.title) || 'Task'}
            onClose={()=>setPanel(null)}>
            {taskDetail(openEntry)}
          </PageSidePanel>
        )}
      </div>
    </RecordSchema.Provider>
  );
}

const TOOL_PAGE_IDS = Object.keys(TOOL_PAGES);
Object.assign(window, {TaskStatusBoard, TaskTable, TaskCard, CallsToolPage, ListToolPage, LIST_PAGES, TasksBoardPage, TOOL_PAGES, TOOL_PAGE_IDS, ToolActivityPage});
