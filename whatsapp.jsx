/* HOF Pulse ERP — WhatsApp: Tools → WhatsApp and a record's WhatsApp tab (2026-12-31, Mohsin; loaded
   right after tools.jsx).

   The WhatsApp chats in one page: at the left every chat, at the right the one picked. A chat is one
   person — a lead with the deals and customers made from it (their first lead, dataModel.jsx
   personIdOf) — and shows the whole trail, whoever in the company wrote.
   Which record a message is on: the one the person had reached when it was sent or received — the lead
   until a deal is created, then the deal (the newest, when there are several), then the customer
   (`waCurrent`). It stays there: a message is never moved when the person goes on.
   The page's tabs are those levels (that evening, Mohsin: with tabs, no trail and no pills beside them): Lead,
   Deal and Customer Chats list what was written there — a client who became a deal has a lead chat and a deal
   chat (`waLevels`) —; All Chats lists them all, each with its pill. Search Chats looks at every level from any tab, and the
   tab follows the chat it opens. An earlier level's chat is read, not written in: "<name> is a deal now · Open Deal Chat".
   On a record, which has no such tabs, it's the journey Calls and Notes have (activityViews.jsx RecordJourney): the
   record's own step, and "Show Full Journey" for the others.
   Who sees which is a permission: Edit Permissions → Records → each record type → Tools → WhatsApp, View and
   Create. A step whose messages the person may not see isn't there, and with one step left there is no
   journey. Presets (usersTeams.jsx withWhatsAppSides): a Sales Professional none on Customers, a Case Manager none on
   Leads and Deals — on their own clients too.
   Three layers: the clients; whoever of the company talks to the one picked — the points of contact,
   down the side, each with their role in short (`waRole`: SP, CM, TL SP); the messages, in the order they
   were sent. Each colleague writes from their own number, so each has a thread of their own with the
   client (`poc` on a message: the user). They are never mixed into one trail (an Everyone on top was tried
   and dropped the same day). No groups for now (Mohsin, the same evening): a message saved in one isn't
   shown. The points of contact are the step's own; whoever may see more than their own
   records' chats can search them.
   The page has Filters (by date, for now) and whose chats
   (tools.jsx VisibilitySelector: My — the person's own thread, or their record).
   One writes only as oneself: in one's own thread.
   A record's WhatsApp tab is the same chat (`WaPane`) on the record's own step, with a search and Filters
   of its own, for the record types whose WhatsApp the person may see (overviewSettings.jsx recordWorkspaceTabs).
   Kept apart from the records' activity (the CRM slice `whatsapp`): {messages:[{id, object, recordId,
   direction in / out, poc, by, at, text, files}], read:{<user id>:{<chat>|<thread>: when}}}. A merge moves the messages with
   the record and a split brings them back (app.jsx); a deleted record's show again once it's restored.
   Nothing is really sent here. Not defined yet: WhatsApp's own templates and its 24-hour rule, and
   whether a message counts as Last Contacted. */

const WA_TYPES = ['contacts', 'deals', 'customers'];
const WA_ICON = {contacts:'contacts', deals:'deals', customers:'customers'};
const waTime = (v) => new Date(v).getTime() || 0;
const waCreated = (r) => (r && (Number(r.createdAt) || waTime(r.created))) || 0;
const waNewest = (list) => list.reduce((best, r) => !best || waCreated(r) >= waCreated(best) ? r : best, null);
/* The people behind the records: `keyOf(object, record)` — the chat a record is in — and `recordsOf(key)`. */
function waPeople(records){
  const by = (list) => new Map((list || []).map(r => [String(r.id), r]));
  const leads = by(records.contacts), deals = by(records.deals), groups = new Map();
  const keyOf = (object, r) => { if(!r) return null;
    if(object === 'contacts') return `contacts:${r.id}`;
    const lead = leads.get(String(personIdOf(r))); if(lead) return `contacts:${lead.id}`;
    const deal = object === 'customers' ? deals.get(String((r.dealIds || [])[0])) : null;
    return deal ? keyOf('deals', deal) : `${object}:${r.id}`; };
  WA_TYPES.forEach(o => (records[o] || []).forEach(r => { const k = keyOf(o, r); if(!groups.has(k)) groups.set(k, {contacts:[], deals:[], customers:[]}); groups.get(k)[o].push(r); }));
  return {keyOf, recordsOf:(key) => groups.get(key) || {contacts:[], deals:[], customers:[]}};
}
// The record new messages go on: the customer once there is one, else the deal, else the lead.
const waCurrent = (g) => { const object = ['customers', 'deals', 'contacts'].find(o => g[o].length); return object ? {object, record:waNewest(g[object])} : null; };
function waChats(records, messages, people){
  const by = {}; WA_TYPES.forEach(o => { by[o] = new Map((records[o] || []).map(r => [String(r.id), r])); });
  const chats = new Map();
  (messages || []).filter(m => !String(m.poc || '').startsWith('group:')).forEach(m => { const record = by[m.object] && by[m.object].get(String(m.recordId)); if(!record) return;   // its record is deleted
    const key = people.keyOf(m.object, record); if(!chats.has(key)) chats.set(key, []); chats.get(key).push({...m, record}); });
  return [...chats].map(([key, list]) => waChat(people, key, list)).filter(Boolean);
}
/* ── Threads ── one per point of contact. `waMe`: the signed-in user's own. */
const waMe = () => (typeof accessUser === 'function' && accessUser() || {}).id || (USER_DIRECTORY.find(u => u.name === CURRENT_USER.name) || {}).id || CURRENT_USER.name;
// A message written before threads: its writer's; one received, the thread before it.
function waWithPoc(list){ let last = null; return list.map(m => { const poc = m.poc || (m.direction === 'out' && (USER_DIRECTORY.find(u => u.name === m.by) || {}).id) || last || 'client'; last = poc; return m.poc ? m : {...m, poc}; }); }
function waThreads(chat){
  const by = new Map(); chat.messages.filter(m => m.seen).forEach(m => { if(!by.has(m.poc)) by.set(m.poc, []); by.get(m.poc).push(m); });
  return [...by].map(([id, messages]) => ({id, name:userLabel(id), messages, last:messages[messages.length - 1]})).sort((a, b) => waTime(b.last.at) - waTime(a.last.at));
}
function waChat(people, key, list = []){
  const g = people.recordsOf(key), current = waCurrent(g); if(!current) return null;
  const person = g.contacts[0] || current.record;
  return {key, name:person.name || current.record.name || '—', photo:person.photo, phone:person.phone || current.record.phone || '', current,
    messages:waWithPoc(list.slice().sort((a, b) => waTime(a.at) - waTime(b.at)))};
}
const waMay = (action, object, record) => recordSeen(object, record.id) && toolCan(object, record, 'whatsapp', action);
/* What the client wrote in a thread — at one level, when it's named — after the company's last message there, and
   after this person last opened it. */
const waUnread = (chat, tid, readOf, object) => { const list = chat.messages.filter(m => m.seen && m.poc === tid), out = list.reduce((x, m) => m.direction === 'out' ? Math.max(x, waTime(m.at)) : x, 0), from = Math.max(out, waTime(readOf[`${chat.key}|${tid}`] || 0));
  return list.filter(m => m.direction === 'in' && waTime(m.at) > from && (!object || m.object === object)).length; };
const waSteps = (people, chat) => (o) => people.recordsOf(chat.key)[o].filter(r => waMay('view', o, r));
/* The page's chats: one for each level a client has messages at that the person may see — their lead chat, their
   deal chat, their customer chat. `at`: the level, `record`: the record there, `threads`: that level's own. */
const waLevel = (people, chat, at) => ({...chat, id:`${chat.key}|${at}`, at, record:waNewest(waSteps(people, chat)(at)) || chat.current.record, threads:waThreads({messages:chat.messages.filter(m => m.object === at)})});
const waLevels = (people, chat) => WA_TYPES.filter(o => chat.messages.some(m => m.seen && m.object === o)).map(o => waLevel(people, chat, o));
// A role in short, after a name: (SP), (CM), (TL SP); any other designation as it is.
const waRole = (id) => userDesignation(USER_DIRECTORY.find(u => u.id === id)).replace(/Sales Professional/i, 'SP').replace(/Case Manager/i, 'CM').replace(/Team Lead/i, 'TL');
// The one filter for now: by date.
const WA_SCHEMA = {properties:[], noun:'message', searchKeys:['text'], boards:false, selectable:false, cardSettings:false, associated:false, selectValues:{},
  filterProps:[{key:'date', label:'Message Date', type:'date', ops:ACTIVITY_DATE_OPS}]};
const waFiltered = (messages, filters) => countAppliedFilters(filters, WA_SCHEMA.filterProps) ? applyFilters(messages.map(m => ({id:m.id, _m:m, date:activityDateValue(m.at)})), filters, WA_SCHEMA.filterProps).map(r => r._m) : messages;
const waStamp = (d) => { const days = Math.round((startOfToday().getTime() - new Date(d).setHours(0,0,0,0)) / 86400000); return days <= 0 ? fmtActTime(new Date(d)) : days === 1 ? 'Yesterday' : fmtActDate(new Date(d)); };
const waDay = (d) => { const s = waStamp(d); return /:/.test(s) ? 'Today' : s; };
const waPreview = (m) => m.text || (m.files || []).map(f => f.name).join(', ');

const waSeen = (c) => c && {...c, messages:c.messages.map(m => ({...m, seen:waMay('view', m.object, m.record)}))};
// Reading and writing a chat, the same on the page and on a record: {readOf, markRead, send, draftOf, setDraft}.
function useWaStore(hub){
  const [drafts, setDrafts] = React.useState({});
  const me = waMe();
  return {me, readOf:((hub.whatsapp || {}).read || {})[me] || {},
    markRead:(key, tid, upTo) => hub.setWhatsApp(s => ({...s, read:{...(s.read || {}), [me]:{...((s.read || {})[me] || {}), [`${key}|${tid}`]:upTo}}})),
    draftOf:(key) => drafts[key] || {text:'', files:[]}, setDraft:(key, d) => setDrafts(x => ({...x, [key]:d})),
    send:(chat, poc, text, files) => { const {object, record} = chat.current; if(!waMay('create', object, record)) return;
      hub.setWhatsApp(s => ({...s, messages:[...(s.messages || []), {id:`wa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, object, recordId:record.id, direction:'out', poc, by:actorName(), at:new Date().toISOString(), text, ...(files.length ? {files} : {})}]}));
      setDrafts(d => ({...d, [`${chat.key}|${poc}`]:undefined})); }};
}

// `last`: the latest message among the threads being looked at. `pill`: its level, where chats of several are listed (All Chats, a search).
function WaChatRow({chat, last, unread, on, onOpen, pill}){
  const who = last && last.direction === 'out' ? `${last.by === CURRENT_USER.name ? 'You' : String(last.by || '').split(' ')[0]}: ` : '';
  return (
    <div role="button" tabIndex={0} aria-current={on || undefined} data-wa-chat={chat.id} onClick={onOpen} onKeyDown={e=>{ if(e.key === 'Enter') onOpen(); }}
      style={{display:'flex', alignItems:'center', gap:12, padding:'10px 16px', cursor:'pointer', background: on ? T.headerBg : 'transparent', minWidth:0}}>
      <RecordAvatar name={chat.name} photo={chat.photo} size={34}/>
      <div style={{flex:1, minWidth:0}}>
        <div style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
          <span style={{fontSize:13, fontWeight:600, color:T.attioText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', minWidth:0}}>{chat.name}</span>
          {pill && <span style={taskTag()}>{HUB_NOUN[chat.at]}</span>}
          <span style={{flex:1}}/>
          {last && <span style={{fontSize:11.5, color:T.attioMuted, flexShrink:0}}>{waStamp(last.at)}</span>}
        </div>
        <div style={{display:'flex', alignItems:'center', gap:8, marginTop:3, minWidth:0}}>
          <span style={{flex:1, minWidth:0, fontSize:12.5, color: unread ? T.attioText : T.attioMuted, fontWeight: unread ? 500 : 400, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{last ? who + waPreview(last) : ''}</span>
          <WaCount n={unread}/>
        </div>
      </div>
    </div>
  );
}

const WaCount = ({n}) => n > 0 ? <span aria-label={`${n} unread`} style={{minWidth:18, height:18, padding:'0 5px', borderRadius:9, background:T.attioBlue, color:'#fff', fontSize:11, fontWeight:600, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, boxSizing:'border-box'}}>{n > 99 ? '99+' : n}</span> : null;
/* The second layer, down the side: each point of contact with messages at the step
   shown, with their role in short. `search`: for whoever may see more than their own records' chats. */
function WaPeople({threads, tid, unreadOf, onPick, search}){
  const [q, setQ] = React.useState(''), words = search ? q.trim().toLowerCase() : '';
  const shown = threads.filter(t => !words || `${t.name} ${waRole(t.id)} ${userDesignation(USER_DIRECTORY.find(u => u.id === t.id))}`.toLowerCase().includes(words));
  return (
    <div role="tablist" aria-label="Points of contact" style={{width:'34%', minWidth:140, maxWidth:216, flexShrink:0, overflowY:'auto', borderRight:`1px solid ${T.border}`, padding:'14px 8px', boxSizing:'border-box'}}>
      <div style={{fontSize:12, color:T.attioMuted, padding:'0 8px 8px'}}>Points of Contact</div>
      {search && <div style={{position:'relative', margin:'0 4px 8px'}}>
        <span style={{position:'absolute', left:9, top:0, bottom:0, display:'flex', alignItems:'center', pointerEvents:'none'}}><Icon name="search" size={13} color={T.gray600}/></span>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search" aria-label="Search points of contact" style={{width:'100%', boxSizing:'border-box', height:30, border:`1px solid ${T.borderStrong}`, borderRadius:8, padding:'0 8px 0 28px', fontFamily:'inherit', fontSize:12.5, color:T.attioText, outline:'none', background:'#fff'}}/>
      </div>}
      {shown.map(t => { const on = t.id === tid, role = waRole(t.id);
        return <div key={t.id} role="tab" tabIndex={0} aria-selected={on} data-wa-poc={t.id} onClick={()=>onPick(t.id)} onKeyDown={e=>{ if(e.key === 'Enter') onPick(t.id); }}
          style={{display:'flex', alignItems:'center', gap:8, minHeight:36, padding:'0 8px', borderRadius:8, cursor:'pointer', background: on ? T.headerBg : 'transparent'}}>
          <PersonAvatar kind="team" name={t.name}/>
          <span title={role ? `${t.name} (${role})` : t.name} style={{flex:1, minWidth:0, display:'flex', gap:4, fontSize:13, fontWeight: on ? 600 : 500, color:T.attioText}}>
            <span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{t.name}</span>{role && <span style={{flexShrink:0, maxWidth:'60%', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>({role})</span>}</span>
          <WaCount n={unreadOf(t)}/>
        </div>; })}
      {!shown.length && <div style={{fontSize:12.5, color:T.attioMuted, padding:'6px 8px'}}>No one matches</div>}
    </div>
  );
}

// Where a record's messages begin, at a step with several records (two deals): the record type, and the record.
function WaPart({part}){
  const line = <span style={{flex:1, height:1, background:T.attioLine}}/>;
  return (
    <div data-wa-part={part.object} style={{display:'flex', alignItems:'center', gap:12, padding:'20px 0 8px'}}>
      {line}
      <span style={{display:'inline-flex', alignItems:'center', gap:6, fontSize:12.5, color:T.attioMuted, minWidth:0}}>
        <Icon name={WA_ICON[part.object]} size={13} color={T.attioText}/>
        <b style={{fontWeight:600, color:T.attioText}}>{HUB_NOUN[part.object]}</b>
        <span>·</span>
        <HubRecordLink object={part.object} id={part.record.id} name={part.record.name}/>
      </span>
      {line}
    </div>
  );
}
// `lead`: the first of a run.
function WaBubble({m, lead}){
  const out = m.direction === 'out';
  return (
    <div style={{display:'flex', flexDirection:'column', alignItems: out ? 'flex-end' : 'flex-start', marginTop: lead ? 12 : 3}}>
      <div style={{maxWidth:'min(560px, 76%)', boxSizing:'border-box', padding:'8px 12px', borderRadius:12, background: out ? T.blueLight : T.headerBg, color:T.attioText, fontSize:13, lineHeight:1.5}}>
        {(m.files || []).map((f, i) => <div key={i} style={{display:'flex', alignItems:'center', gap:6, fontWeight:500, marginBottom: m.text ? 4 : 0}}><Icon name="paperclip" size={13} color={T.gray600}/><span style={{overflowWrap:'anywhere'}}>{f.name}</span></div>)}
        <span style={{whiteSpace:'pre-wrap', overflowWrap:'anywhere'}}>{m.text}</span>
        <span style={{float:'right', fontSize:11, color:T.gray600, margin:'4px 0 0 12px', whiteSpace:'nowrap'}}>{fmtActTime(new Date(m.at))}</span>
      </div>
    </div>
  );
}

function WaComposer({chat, draft, onDraft, onSend}){
  const box = React.useRef(null), pick = React.useRef(null);
  const {text, files} = draft, ready = !!text.trim() || files.length > 0;
  React.useEffect(() => { const el = box.current; if(el){ el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 140)}px`; } }, [text, chat.key]);
  const send = () => { if(ready) onSend(text.trim(), files); };
  const noun = HUB_NOUN[chat.current.object];
  return (
    <div style={{padding:'12px 24px 16px', borderTop:`1px solid ${T.border}`}}>
      <div style={{border:`1px solid ${T.borderStrong}`, borderRadius:12, padding:8, background:'#fff'}}>
        <textarea ref={box} value={text} rows={1} placeholder={`Message ${String(chat.name).split(' ')[0]}`} aria-label="Message" onChange={e=>onDraft({text:e.target.value, files})}
          onKeyDown={e=>{ if(e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing){ e.preventDefault(); send(); } }}
          style={{width:'100%', boxSizing:'border-box', border:'none', outline:'none', resize:'none', background:'transparent', fontFamily:'inherit', fontSize:13, lineHeight:1.5, color:T.attioText, padding:'4px 6px'}}/>
        <div style={{display:'flex', alignItems:'center', gap:8, marginTop:4}}>
          <button type="button" data-tip="Attach" aria-label="Attach" onClick={()=>pick.current.click()} style={{...TOOL_ICON_BUTTON, border:'none'}}><Icon name="paperclip" size={16} color={T.gray600}/></button>
          <input ref={pick} type="file" multiple style={{display:'none'}} onChange={e=>{ const more = [...(e.target.files || [])].map(f => ({name:f.name, size:f.size})); e.target.value = ''; if(more.length) onDraft({text, files:[...files, ...more]}); }}/>
          <div style={{flex:1, minWidth:0, display:'flex', flexWrap:'wrap', gap:6}}>
            {files.map((f, i) => <span key={i} style={{...taskTag(), gap:4, height:22}}>{f.name}<button type="button" aria-label={`Remove ${f.name}`} onClick={()=>onDraft({text, files:files.filter((_, k) => k !== i)})}
              style={{border:'none', background:'transparent', padding:2, display:'flex', cursor:'pointer'}}><Icon name="close" size={9} color={T.gray600}/></button></span>)}
          </div>
          <span data-tip={`Goes on the ${noun.toLowerCase()}`} style={{fontSize:12, color:T.attioMuted, flexShrink:0}}>{noun}</span>
          <button type="button" className="hof-press" data-tip="Send" aria-label="Send" disabled={!ready} onClick={send}
            style={{...TOOL_ICON_BUTTON, border:'none', borderRadius:8, background: ready ? T.black : T.headerBg, cursor: ready ? 'pointer' : 'default'}}><Icon name="arrowUp" size={16} color={ready ? '#fff' : T.gray400}/></button>
        </div>
      </div>
    </div>
  );
}

/* A chat, the same on the page and on a record. On a record: its journey first (activityViews.jsx RecordJourney, as on Calls and
   Notes — one step to start with, Show Full Journey for the others the person may see); on the page its tabs say the level. Then the points of
   contact beside the messages of the one picked, in the order they were sent. `at` {object, record}: the step it opens on.
   `recordsAt(o)`: the records at a step whose messages they may see. `record`: a record's own tab — it has a search and Filters of its own and
   names no record; the page gives `filters` and `head`. `start` / `onPoc`: the point of contact it opens on, and the one picked.
   `reading`: what's shown counts as read. `onNow` (the page): opens the chat at the level the client is at now, where one writes. */
function WaPane({chat, wa, at, recordsAt, record, filters:given, head, start, onPoc, reading, onNow}){
  const [step, setStep] = React.useState(at.object), [tid, setTid] = React.useState(start || null);
  const [q, setQ] = React.useState(''), [own, setOwn] = React.useState(EMPTY_FILTERS), filters = given || own;
  const hub = useRecordHub(), scroller = React.useRef(null), words = q.trim().toLowerCase();
  const hasIt = (o, r) => recordsAt(o).some(x => sameId(x.id, r.id));
  const here = chat.messages.filter(m => m.seen && m.object === step && hasIt(step, m.record));
  const found = waFiltered(here, filters).filter(m => !words || [waPreview(m), ...(m.files || []).map(f => f.name)].join(' ').toLowerCase().includes(words)), narrowed = found.length < here.length;
  // The points of contact at this step, the latest first; one's own, still empty, while it's the one picked.
  const real = waThreads({messages:found}), mine = {id:wa.me, name:userLabel(wa.me), messages:[]};
  const threads = tid === wa.me && !narrowed && !real.some(t => t.id === wa.me) ? [mine, ...real] : real;
  const thread = threads.find(t => t.id === tid) || threads.find(t => t.id === start) || (record && threads.find(t => t.id === wa.me)) || threads[0] || null, id = thread ? thread.id : wa.me;
  const messages = thread ? thread.messages : [], last = messages[messages.length - 1];
  const unreadOf = (t) => waUnread(chat, t.id, wa.readOf, step);
  React.useEffect(() => { if(reading && last && !narrowed && unreadOf(thread)) wa.markRead(chat.key, id, last.at); }, [reading, step, id, last && last.id]);
  React.useLayoutEffect(() => { const el = scroller.current; if(el) el.scrollTop = el.scrollHeight; }, [step, id, messages.length]);
  const pick = (t) => { setTid(t); onPoc && onPoc(t); };
  // Written where the client is now: that step then shows it.
  const now = chat.current, showsNow = hasIt(now.object, now.record), may = !!chat.phone && waMay('create', now.object, now.record);
  const toNow = (t) => { setQ(''); setOwn(EMPTY_FILTERS()); setStep(now.object); pick(t); };
  const draftKey = `${chat.key}|${wa.me}`;
  const steps = WA_TYPES.filter(workspaceHasType).filter(o => recordsAt(o).length), first = String(chat.name).split(' ')[0];
  // A new part wherever the record changes: named only at a step with several.
  const several = recordsAt(step).length > 1;
  const row = (children) => <div style={{display:'flex', alignItems:'center', justifyContent:'center', flexWrap:'wrap', gap:8, padding:'16px 24px', borderTop:`1px solid ${T.border}`, fontSize:13, color:T.attioMuted}}>{children}</div>;
  const textBtn = {border:'none', background:'transparent', padding:0, fontFamily:'inherit', fontSize:13, cursor:'pointer'};
  const later = now.object !== step, nowNoun = HUB_NOUN[now.object];
  const foot = onNow && later && may && waMay('view', now.object, now.record) ? row(<>{`${first} is a ${nowNoun.toLowerCase()} now`}<button type="button" className={LINK_CLASS} onClick={onNow} style={textBtn}>Open {nowNoun} Chat</button></>)
    : !may ? (now.object !== step && !showsNow && recordSeen(now.object, now.record.id) ? row(`${first} is a ${HUB_NOUN[now.object].toLowerCase()} now`) : null)
    : !showsNow ? row(<>New messages go on another {HUB_NOUN[now.object].toLowerCase()}<JourneyGoTo hub={hub} object={now.object} records={[now.record]}/></>)
    : id === wa.me ? <WaComposer chat={chat} draft={wa.draftOf(draftKey)} onDraft={(d)=>wa.setDraft(draftKey, d)} onSend={(text, files)=>{ wa.send(chat, wa.me, text, files); toNow(wa.me); }}/>
    // Someone else's thread is theirs to write in: the way to one's own.
    : thread && row(<>{`This is ${thread.name}’s chat`}
        <button type="button" className={LINK_CLASS} onClick={()=>toNow(wa.me)} style={textBtn}>{chat.messages.some(m => m.seen && m.poc === wa.me && m.object === now.object) ? 'Open Yours' : 'Start Yours'}</button></>);
  const body = (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column'}}>
      {head}
      {steps.length > 1 && <div style={record ? undefined : {paddingBottom:12, borderBottom:`1px solid ${T.border}`}}><RecordJourney hub={hub} object={at.object} record={at.record} active={step} onSelect={setStep} recordsAt={recordsAt}/></div>}
      {record && <RecordToolbar inset="settings" views={[]} oneRow searchInRow searchPlaceholder="Search WhatsApp" search={q} onSearch={setQ} filters={own} setFilters={setOwn}
        appliedFilterCount={countAppliedFilters(own, WA_SCHEMA.filterProps)} controls={step !== at.object && <JourneyGoTo hub={hub} object={step} records={recordsAt(step)}/>}/>}
      <div style={{flex:1, minHeight:0, display:'flex'}}>
        {threads.length > 0 && <WaPeople key={step} threads={threads} tid={id} unreadOf={unreadOf} onPick={pick} search={whatsAppWide(step) && threads.length > 1}/>}
        <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column'}}>
          <div ref={scroller} style={{flex:1, minHeight:0, overflowY:'auto', padding:'0 24px 20px'}}>
            {!messages.length && <EmptyState title={narrowed ? 'No messages match' : 'No messages yet'} description={chat.phone ? undefined : 'No phone number'}/>}
            {messages.map((m, i) => { const prev = messages[i - 1], part = several && (!prev || !sameId(prev.record.id, m.record.id)), newDay = part || !prev || waDay(prev.at) !== waDay(m.at);
              return <React.Fragment key={m.id}>
                {part && <WaPart part={{object:step, record:m.record}}/>}
                {newDay && <div style={{textAlign:'center', fontSize:11.5, color:T.attioMuted, padding:'12px 0 0'}}>{waDay(m.at)}</div>}
                <WaBubble m={m} lead={newDay || prev.direction !== m.direction || prev.by !== m.by}/>
              </React.Fragment>; })}
          </div>
          {foot}
        </div>
      </div>
    </div>
  );
  return <RecordSchema.Provider value={WA_SCHEMA}>{record ? <OpenRecordCtx.Provider value={{all:true}}>{body}</OpenRecordCtx.Provider> : body}</RecordSchema.Provider>;
}

// A record's WhatsApp tab: its person's chat, on the record's own step (contactDetail.jsx WorkspaceTabPane).
function RecordWhatsAppTab({object, record}){
  const hub = useRecordHub(), wa = useWaStore(hub), store = hub.whatsapp || {messages:[]};
  const people = React.useMemo(() => waPeople(hub.records), [hub.records.contacts, hub.records.deals, hub.records.customers]);
  const real = hubRecord(hub, object, record.id), key = real && people.keyOf(object, real);
  const chat = key && waSeen(waChats(hub.records, store.messages, people).find(c => c.key === key) || waChat(people, key));
  if(!chat) return null;
  const assoc = associatedRecords(hub, object, real), recordsAt = (o) => (o === object ? [real] : assoc[o] || []).filter(r => waMay('view', o, r));
  return <WaPane key={`${object}:${real.id}`} chat={chat} wa={wa} at={{object, record:real}} recordsAt={recordsAt} record reading/>;
}

function WhatsAppPage(){
  const hub = useRecordHub(), store = hub.whatsapp || {messages:[]};
  const vis = useVisibility(hub, 'whatsapp'), mode = vis.value.mode;
  const [feed, setFeed] = React.useState(() => mainRecordType('whatsapp'));   // the level its chats are of, or All
  const [search, setSearch] = React.useState(''), [filters, setFilters] = React.useState(EMPTY_FILTERS), [open, setOpen] = React.useState(null);
  const [picks, setPicks] = React.useState({}), [begun0, setBegun] = React.useState(0);   // {<chat>|<switch>: the point of contact picked}
  const pickKey = (key) => [key, mode, vis.value.people.join()].join('|');
  const [adding, setAdding] = React.useState(false), [target, setTarget] = React.useState({object:hubObjects()[0], id:null});
  const wa = useWaStore(hub);
  const people = React.useMemo(() => waPeople(hub.records), [hub.records.contacts, hub.records.deals, hub.records.customers]);
  const all = waChats(hub.records, store.messages, people).map(waSeen).flatMap(c => waLevels(people, c)).map(c => {
    // The threads being looked at: whose the switch says. `hits`: with a date filter, those with a message then.
    const threads = c.threads, m = c.messages.find(x => x.seen && x.object === c.at), isTheirs = (name) => !!name && vis.keep({object:m.object, record:m.record, act:{type:'whatsapp', source:'team', by:name}});
    const theirs = threads.filter(t => isTheirs(t.name)), look = theirs.length ? theirs : threads, within = waFiltered(c.messages.filter(x => x.seen && x.object === c.at), filters);
    const hits = look.map(t => ({...t, last:within.filter(x => x.poc === t.id).pop()})).filter(t => t.last);
    return {...c, listed:theirs.length > 0 || isTheirs(userLabel(c.record.owner)), look, hits, theirs, last:hits.reduce((l, t) => !l || waTime(t.last.at) > waTime(l.at) ? t.last : l, null)}; })
    .sort((a, b) => waTime((b.last || {}).at) - waTime((a.last || {}).at));
  const mine = all.filter(c => c.listed), q = search.trim().toLowerCase();
  // A search looks at every level, from any tab; the tab then follows the chat it opens.
  const shown = mine.filter(c => c.last && (q ? [c.name, c.phone, ...c.messages.filter(m => m.seen && m.object === c.at).map(waPreview)].join(' ').toLowerCase().includes(q) : feed === 'all' || c.at === feed));
  // Nobody writes to them and they may view more than their own: it opens on the widest they have, once the chats are there.
  const settled = React.useRef(false);
  React.useEffect(() => { if(settled.current || !all.length) return; settled.current = true; if(!mine.length && vis.scope !== 'own') vis.setValue({mode:vis.scope, people:[]}); }, [all.length]);
  const begun = open && !all.some(c => c.id === open) ? waSeen(waChat(people, open.slice(0, open.lastIndexOf('|')))) : null, fresh = begun && waLevel(people, begun, open.slice(open.lastIndexOf('|') + 1));   // started here, nothing written yet
  const chat = (open && (all.find(c => c.id === open) || fresh)) || (!open && (shown.find(c => feed === 'all' || c.at === feed) || shown[0])) || null, at = chat && chat.at;
  React.useEffect(() => { if(at && feed !== 'all' && at !== feed) setFeed(at); }, [at, feed]);
  // My Chats and one Specific User open on that person's own thread, the others on the latest of those looked at.
  const startOf = (c) => { const list = (c.hits || []).filter(t => (c.theirs || []).some(x => x.id === t.id)); return picks[pickKey(c.id)] || ((mode === 'my' || (mode === 'specific' && vis.value.people.length === 1)) && list[0] || list.slice().sort((a, b) => waTime(b.last.at) - waTime(a.last.at))[0] || {}).id; };
  const stepsOf = chat && ((o) => o === at ? waSteps(people, chat)(o) : []), paneKey = chat && [pickKey(chat.id), JSON.stringify(filters), begun0].join('|');
  const opening = React.useRef({}); if(chat && opening.current.key !== paneKey) opening.current = {key:paneKey, start:startOf(chat)};
  // Typing shows the first chat found (this tab's, else another's); cleared, the chat found stays open.
  const find = (v) => { setSearch(v); setOpen(v.trim() ? null : chat ? chat.id : null); };
  const canStart = (object, r) => { const c = r && waChat(people, people.keyOf(object, r)); return !!(c && c.phone && waMay('create', c.current.object, c.current.record)); };
  const start = () => { const r = hubRecord(hub, target.object, target.id); if(!r) return; const key = `${people.keyOf(target.object, r)}|${waChat(people, people.keyOf(target.object, r)).current.object}`; setAdding(false); setSearch(''); setPicks(p => ({...p, [pickKey(key)]:wa.me})); setBegun(n => n + 1); setOpen(key); };
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden', background:'#fff'}}>
      <PrimaryTabs items={RECORD_FEEDS('chat').filter(f => f.id === 'all' || whatsAppTypeCan(f.id))} active={feed} onSelect={(id)=>{ setFeed(id); setOpen(null); setSearch(''); }}
        right={hubObjects().some(o => canAddType(o, 'WhatsApp')) && <NewButton label="New Chat" onClick={()=>{ setTarget({object:hubObjects().filter(whatsAppTypeCan)[0], id:null}); setAdding(true); }}/>}/>
      <RecordSchema.Provider value={WA_SCHEMA}>
        <RecordToolbar views={[]} oneRow searchInRow searchPlaceholder="Search Chats" search={search} onSearch={find} filters={filters} setFilters={setFilters}
          appliedFilterCount={countAppliedFilters(filters, WA_SCHEMA.filterProps)} filterControls={<VisibilitySelector vis={vis} noun="Chat"/>}/>
      </RecordSchema.Provider>
      <div style={{flex:1, minHeight:0, display:'flex'}}>
        <div style={{width:'28%', minWidth:260, maxWidth:360, flexShrink:0, overflowY:'auto', borderRight:`1px solid ${T.border}`, padding:'8px 0'}}>
          {shown.map(c => <WaChatRow key={c.id} chat={c} last={c.last} pill={feed === 'all' || !!q} on={!!chat && chat.id === c.id} unread={c.look.reduce((n, t) => n + waUnread(c, t.id, wa.readOf, c.at), 0)} onOpen={()=>setOpen(c.id)}/>)}
          {!shown.length && <div style={{padding:'24px 16px', fontSize:13, color:T.attioMuted, textAlign:'center'}}>{q || countAppliedFilters(filters, WA_SCHEMA.filterProps) ? 'No chats match' : 'No chats yet'}</div>}
        </div>
        {chat ? <>
          <WaPane key={paneKey} chat={chat} wa={wa} at={{object:at, record:chat.record}} start={opening.current.start} recordsAt={stepsOf} filters={filters} reading={open === chat.id}
            onNow={()=>{ setSearch(''); setOpen(`${chat.key}|${chat.current.object}`); }}
            onPoc={(t)=>{ setOpen(chat.id); setPicks(p => ({...p, [pickKey(chat.id)]:t})); }}
            head={<div style={{display:'flex', alignItems:'center', gap:12, padding:'12px 16px', borderBottom:`1px solid ${T.border}`}}>
              <RecordAvatar name={chat.name} photo={chat.photo} size={34}/>
              <div style={{minWidth:0, flex:1}}>
                <div style={{fontSize:14, fontWeight:600}}>{recordSeen(at, chat.record.id) ? <HubRecordLink object={at} id={chat.record.id} name={chat.name}/> : chat.name}</div>
                <div style={{fontSize:12.5, color:T.attioMuted, marginTop:2}}>{chat.phone || 'No phone number'}</div>
              </div>
            </div>}/>
        </> : <div style={{flex:1, display:'flex', alignItems:'center', justifyContent:'center'}}>{!all.length && <EmptyState title="No WhatsApp chats yet"/>}</div>}
      </div>
      {adding && <StModal title="New Chat" primary="Open Chat" canSubmit={target.id != null} onSubmit={start} onCancel={()=>setAdding(false)}>
        <RecordPicker value={target} onChange={setTarget} can={canStart}/>
      </StModal>}
    </div>
  );
}

/* The navigation's number: the unread messages in the chats the page opens on — the person's own (their
   threads, their records), or, with none, every chat they may view. A dot on the folded rail. */
function WaNavCount({collapsed}){
  const hub = useRecordHub(), store = (hub && hub.whatsapp) || {}, records = (hub && hub.records) || {}, me = waMe();
  const people = React.useMemo(() => waPeople(records), [records.contacts, records.deals, records.customers]);
  const n = React.useMemo(() => { if(!(store.messages || []).length) return 0;
    const chats = waChats(records, store.messages, people).map(waSeen).flatMap(c => waLevels(people, c)).map(c => { const threads = c.threads, own = threads.filter(t => t.id === me);
      return {c, look: own.length ? own : threads, mine: threads.length > 0 && (own.length > 0 || c.record.owner === me)}; });
    const mine = chats.filter(x => x.mine), readOf = (store.read || {})[me] || {};
    return (mine.length ? mine : chats).reduce((sum, x) => sum + x.look.reduce((k, t) => k + waUnread(x.c, t.id, readOf, x.c.at), 0), 0); }, [store, people, me]);
  if(!n) return null;
  return collapsed ? <span aria-label={`${n} unread`} style={{position:'absolute', top:6, right:8, width:7, height:7, borderRadius:7, background:T.attioBlue}}/>
    : <span style={{marginLeft:'auto', display:'flex'}}><WaCount n={n}/></span>;
}

/* ── Sample chats ── added once to the sample CRM (app.jsx, `mockWhatsApp`): people the personas work
   with, some still leads, some with a deal, some customers. Every message is invented. A stage is a list of
   days, each in one thread — 'o' the record's owner's, 's' a second colleague's —
   then its lines [who, text, file]: 'c' the client, 'o' the owner, 's' the colleague. Each stage's days
   fall between its record's creation and the next one's. */
const WA_SAMPLE = {
  lead:[
    [['o', ['c', 'Hi, I saw your page about skilled migration. Can I ask about my case here?'], ['o', 'Hello, of course. Which country are you looking at?'], ['c', 'Canada first. Australia if Canada takes too long.'], ['o', 'Good. What do you do, and for how many years?'], ['c', 'Civil engineer, 8 years. Married, one son.']],
     ['o', ['o', 'I checked with your answers. You look like a fit for Express Entry. Do you have an IELTS result?'], ['c', 'Yes, from last year', 'IELTS result.pdf'], ['o', 'Thank you. This is good enough to start.']]],
    [['o', ['c', 'Salam, is it possible to include my parents in the application?'], ['o', 'Wa alaikum salam. Not in the first application. They can be sponsored later, once you are settled.'], ['c', 'Ok understood. And my wife?'], ['o', 'Yes, your wife and children are included.']],
     ['o', ['c', 'Can someone call me tomorrow after 5?'], ['o', 'Sure, I will call you at 5:30.']]],
    [['o', ['o', 'Hello, thank you for filling in our form. Is this a good number to reach you?'], ['c', 'Yes, WhatsApp is best for me']],
     ['o', ['c', 'How long does the whole process take?']]],
  ],
  deal:[
    [['o', ['o', 'I have prepared everything we discussed. The quote is in your email now.'], ['c', 'Got it. The first payment looks high, can it be split?'], ['o', 'Let me ask my team lead. They will write to you.']],
     ['s', ['s', 'Hello, I lead the team here. We can split the first payment in two, the total stays the same.'], ['c', 'That works for me, thank you'], ['s', 'Good. The updated quote comes to you today.']],
     ['o', ['c', 'Signed it just now'], ['o', 'I can see it. Welcome on board!']]],
    [['o', ['c', 'My brother also wants to apply. Can we do both together?'], ['o', 'We can, each of you needs a file of your own. I will send you both quotes.']],
     ['s', ['s', 'Hello, I am helping with your brother’s file. Can you share his number?'], ['c', 'I will ask him and send it here']],
     ['o', ['o', 'Did you get a chance to look at the quote?'], ['c', 'Reading it with my wife tonight. One question: are the government fees included?']]],
  ],
  customer:[
    [['o', ['o', 'Hello, I will look after your case from here. First I need your passport and your degree.'], ['c', 'Here is the passport', 'Passport.pdf'], ['c', 'Degree is with my old university, I will have it next week'], ['o', 'No problem, we start with the passport.']],
     ['s', ['c', 'Degree attached', 'Degree and transcript.pdf'], ['s', 'Received, thank you. Please also send the reference letter from your employer.'], ['c', 'Which format should it be?'], ['s', 'On company letterhead, with your job title, dates and duties. I will send you a sample.']],
     ['o', ['o', 'Your skills assessment is submitted. It usually takes 8 to 10 weeks.'], ['c', 'Great news! Do I need to do anything until then?']]],
    [['o', ['o', 'Your file is open. You will hear from me here at every step.'], ['c', 'Thank you. Good to have one place for everything.']],
     ['s', ['c', 'The medical is booked for Monday'], ['s', 'Perfect. Take your passport and two photos with you, and send us the receipt after it.']],
     ['s', ['c', 'Medical done today', 'Medical receipt.jpg'], ['s', 'Thank you, I have added it to your file.']]],
  ],
};
function sampleWhatsApp(records){
  const people = waPeople(records), out = [], used = new Set(), now = Date.now(), DAY = 86400000;
  const chain = (g) => { const lead = g.contacts[0], deal = waNewest(g.deals), customer = waNewest(g.customers); return {lead, deal, customer}; };
  const all = [...new Set((records.contacts || []).filter(c => c.phone && !USER_DIRECTORY.some(u => u.name === c.name)).map(c => people.keyOf('contacts', c)))].map(k => ({key:k, ...chain(people.recordsOf(k))}));
  const gap = (a, b) => waCreated(b) - waCreated(a) > 3 * DAY;
  const kinds = {
    customer:(x) => x.customer && x.deal && gap(x.lead, x.deal) && gap(x.deal, x.customer),
    leadCustomer:(x) => x.customer && !x.deal && gap(x.lead, x.customer),
    deal:(x) => x.deal && !x.customer && gap(x.lead, x.deal), lead:(x) => !x.deal && !x.customer && now - waCreated(x.lead) > 3 * DAY};
  const ownerOf = (x) => (x.customer || x.deal || x.lead).owner;
  // [who has it, how far the person has come, how many days ago the last day was, its lead / deal / customer lines]
  const plan = [['mustafa', 'deal', .1, 0, 1], ['mustafa', 'deal', 2, 1, 0], ['mustafa', 'lead', .2, 2], ['mustafa', 'lead', 1, 1], ['mustafa', 'customer', 3, 0, 0, 1],
    ['ahsan-iqbal', 'customer', .15, 0, 0, 0], ['ahsan-iqbal', 'leadCustomer', .12, 1, 0, 0], ['ahsan-iqbal', 'leadCustomer', 1, 0, 0, 1],
    ['ali-noor', 'deal', .08, 1, 1], ['ali-noor', 'lead', 2, 0], ['', 'customer', 1, 1, 1, 0], ['', 'lead', 3, 2]];
  plan.forEach(([owner, kind, ago, l, d, c], n) => {
    const fits = all.filter(y => !used.has(y.key) && kinds[kind](y)), x = fits.find(y => !owner || ownerOf(y) === owner) || (owner ? null : fits[0]); if(!x) return; used.add(x.key); let prev = 0;
    const stages = [['contacts', x.lead, WA_SAMPLE.lead[l]], x.deal && ['deals', x.deal, WA_SAMPLE.deal[d]], x.customer && ['customers', x.customer, WA_SAMPLE.customer[c]]].filter(Boolean);
    stages.forEach(([object, record, days], i) => {
      const last = i === stages.length - 1, from = waCreated(record), to = last ? now - ago * DAY : waCreated(stages[i + 1][1]);
      const name = userLabel(record.owner) || 'Ali Noor', second = object === 'customers' ? (name === 'Sana Mirza' ? 'Ahsan Iqbal' : 'Sana Mirza') : (name === 'Ali Noor' ? 'Waleed bin Zaman' : 'Ali Noor');
      const ownerId = USER_DIRECTORY.some(u => u.id === record.owner) ? record.owner : 'ali-noor', secondId = (USER_DIRECTORY.find(u => u.name === second) || {}).id || ownerId;
      days.forEach(([t, ...lines], k) => {
        const start = last && k === days.length - 1 ? Math.max(from, to - lines.length * 4 * 60000) : from + (to - from) * (k + .4) / (days.length + (last ? 0 : .4));
        // In office hours, wherever that stays within the stage.
        const day = new Date(start).setHours(10 + (n + k * 3) % 7, 12 + n * 3, 0, 0), first = Math.max(day > from && day + lines.length * 4 * 60000 < to ? day : start, prev + 1800000);
        prev = first + lines.length * 4 * 60000;
        lines.forEach(([who, text, file], j) => out.push({id:`was-${n}-${i}-${k}-${j}`, object, recordId:record.id, direction: who === 'c' ? 'in' : 'out', poc: t === 's' ? secondId : ownerId, by: who === 'c' ? '' : who === 's' ? second : name,
          at:new Date(first + j * 4 * 60000).toISOString(), text, ...(file ? {files:[{name:file}]} : {})}));
      });
    });
  });
  return {messages:out};
}

Object.assign(window, {WhatsAppPage, WaNavCount, RecordWhatsAppTab, sampleWhatsApp, waPeople, waChats});
