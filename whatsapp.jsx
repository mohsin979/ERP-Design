/* HOF Pulse ERP — WhatsApp: Tools → WhatsApp and a record's WhatsApp tab (2026-12-31, Mohsin; loaded
   right after tools.jsx).

   The WhatsApp chats in one page: at the left every chat, at the right the one picked. A chat is one
   person — a lead with the deals and customers made from it (their first lead, dataModel.jsx
   personIdOf) — and shows the whole trail, whoever in the company wrote.
   Which record a message is on: the one the person had reached when it was sent or received — the lead
   until a deal is created, then the deal (the newest, when there are several), then the customer
   (`waCurrent`). It stays there: a message is never moved when the person goes on.
   That is shown in the trail, not by a filter: a line where the Lead part, the Deal part and the
   Customer part begin, each naming its record (a link), and the same steps in the chat's head, which
   scroll to their part. Each run of the company's messages carries who wrote it.
   Three layers (later the same day, Mohsin): the clients; whoever of the company talks to the one
   picked — the points of contact; the messages. Each colleague writes from their own number, so each
   has a thread of their own with the client (`poc` on a message: the user, or `group:<id>` — a group the
   client is in, `groups` {id, name, members}). They are never mixed into one trail (an Everyone on top was
   tried and dropped the same day: it read as a group). A part the thread picked has nothing of is still
   in the head's steps: it opens the latest thread that has it, there.
   The page's tabs are the record types, as every Tools page's, by where the client is now. Whose chats
   (tools.jsx VisibilitySelector): My — the person's own thread, a group of theirs, or their record —
   opens on their thread; My Team, Specific User, All — anyone's of those — on the latest of theirs.
   One writes only as oneself: in one's own thread or a group one is in.
   Permissions: Tools → WhatsApp (usersTeams.jsx PERMISSION_TOOLS), Create — send — and View, by the
   record each message is on; nothing saved for it: as their Emails. A part the person may not view
   says how many messages it has, nothing more.
   A record's WhatsApp tab (RecordWhatsAppTab; Leads, Deals and Customers, after Emails): the same chat —
   its person's, every part of it — without the head's name and number, which the record's own card has;
   it opens at the end of that record's part. What's written there goes where it would from Tools.
   Kept apart from the records' activity (the CRM slice `whatsapp`): {messages:[{id, object, recordId,
   direction in / out, poc, by, at, text, files}], groups, read:{<user id>:{<chat>|<thread>: when}}}. A merge moves the messages with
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
  (messages || []).forEach(m => { const record = by[m.object] && by[m.object].get(String(m.recordId)); if(!record) return;   // its record is deleted
    const key = people.keyOf(m.object, record); if(!chats.has(key)) chats.set(key, []); chats.get(key).push({...m, record}); });
  return [...chats].map(([key, list]) => waChat(people, key, list)).filter(Boolean);
}
/* ── Threads ── one per point of contact, and one per group. `waMe`: the signed-in user's own. */
const waMe = () => (typeof accessUser === 'function' && accessUser() || {}).id || (USER_DIRECTORY.find(u => u.name === CURRENT_USER.name) || {}).id || CURRENT_USER.name;
const waIsGroup = (tid) => String(tid).startsWith('group:');
// A message written before threads: its writer's; one received, the thread before it.
function waWithPoc(list){ let last = null; return list.map(m => { const poc = m.poc || (m.direction === 'out' && (USER_DIRECTORY.find(u => u.name === m.by) || {}).id) || last || 'client'; last = poc; return m.poc ? m : {...m, poc}; }); }
function waThreads(chat, groups){
  const by = new Map(); chat.messages.filter(m => m.seen).forEach(m => { if(!by.has(m.poc)) by.set(m.poc, []); by.get(m.poc).push(m); });
  return [...by].map(([id, messages]) => { const g = waIsGroup(id) ? (groups || []).find(x => `group:${x.id}` === id) : null, members = g ? g.members : [id];
    return {id, group:waIsGroup(id), name: g ? g.name : waIsGroup(id) ? 'Group' : userLabel(id), members, messages, last:messages[messages.length - 1]}; })
    .sort((a, b) => waTime(b.last.at) - waTime(a.last.at));
}
function waChat(people, key, list = []){
  const g = people.recordsOf(key), current = waCurrent(g); if(!current) return null;
  const person = g.contacts[0] || current.record;
  return {key, name:person.name || current.record.name || '—', photo:person.photo, phone:person.phone || current.record.phone || '', current,
    messages:waWithPoc(list.slice().sort((a, b) => waTime(a.at) - waTime(b.at)))};
}
const waMay = (action, object, record) => recordSeen(object, record.id) && toolCan(object, record, 'whatsapp', action);
// What the client wrote in a thread after the company's last message there, and after this person last opened it.
const waUnread = (chat, t, readOf) => { const out = t.messages.reduce((x, m) => m.direction === 'out' ? Math.max(x, waTime(m.at)) : x, 0), from = Math.max(out, waTime(readOf[`${chat.key}|${t.id}`] || 0));
  return t.messages.filter(m => m.direction === 'in' && waTime(m.at) > from).length; };
const waStamp = (d) => { const days = Math.round((startOfToday().getTime() - new Date(d).setHours(0,0,0,0)) / 86400000); return days <= 0 ? fmtActTime(new Date(d)) : days === 1 ? 'Yesterday' : fmtActDate(new Date(d)); };
const waDay = (d) => { const s = waStamp(d); return /:/.test(s) ? 'Today' : s; };
const waPreview = (m) => m.text || (m.files || []).map(f => f.name).join(', ');

const waSeen = (c) => c && {...c, messages:c.messages.map(m => ({...m, seen:waMay('view', m.object, m.record)}))};
// Reading and writing a chat, the same on the page and on a record: {readOf, markRead, send, draftOf, setDraft}.
function useWaStore(hub){
  const [drafts, setDrafts] = React.useState({});
  const me = waMe();
  return {me, groups:(hub.whatsapp || {}).groups || [], readOf:((hub.whatsapp || {}).read || {})[me] || {},
    markRead:(key, tid) => hub.setWhatsApp(s => ({...s, read:{...(s.read || {}), [me]:{...((s.read || {})[me] || {}), [`${key}|${tid}`]:new Date().toISOString()}}})),
    draftOf:(key) => drafts[key] || {text:'', files:[]}, setDraft:(key, d) => setDrafts(x => ({...x, [key]:d})),
    // `poc`: the thread it goes in — one's own, or a group.
    send:(chat, poc, text, files) => { const {object, record} = chat.current; if(!waMay('create', object, record)) return;
      hub.setWhatsApp(s => ({...s, messages:[...(s.messages || []), {id:`wa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, object, recordId:record.id, direction:'out', poc, by:actorName(), at:new Date().toISOString(), text, ...(files.length ? {files} : {})}]}));
      setDrafts(d => ({...d, [`${chat.key}|${poc}`]:undefined})); }};
}

// `last`: the latest message among the threads being looked at.
function WaChatRow({chat, last, unread, on, onOpen}){
  const who = last && last.direction === 'out' ? `${last.by === CURRENT_USER.name ? 'You' : String(last.by || '').split(' ')[0]}: ` : '';
  return (
    <div role="button" tabIndex={0} aria-current={on || undefined} data-wa-chat={chat.key} onClick={onOpen} onKeyDown={e=>{ if(e.key === 'Enter') onOpen(); }}
      style={{display:'flex', alignItems:'center', gap:12, padding:'10px 16px', cursor:'pointer', background: on ? T.headerBg : 'transparent', minWidth:0}}>
      <RecordAvatar name={chat.name} photo={chat.photo} size={34}/>
      <div style={{flex:1, minWidth:0}}>
        <div style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
          <span style={{fontSize:13, fontWeight:600, color:T.attioText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', minWidth:0}}>{chat.name}</span>
          <span style={taskTag()}>{HUB_NOUN[chat.current.object]}</span>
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
const WaMark = ({t, size = 22}) => t.group ? <span style={{width:size, height:size, borderRadius:size, background:T.headerBg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0}}><Icon name="usersThree" size={13} color={T.attioText}/></span> : <PersonAvatar kind="team" name={t.name}/>;
// The second layer: each point of contact and group with a thread in this chat.
function WaPeople({threads, tid, unreadOf, onPick}){
  return (
    <div role="tablist" aria-label="Points of contact" style={{width:196, flexShrink:0, overflowY:'auto', borderRight:`1px solid ${T.border}`, padding:'14px 8px', boxSizing:'border-box'}}>
      <div style={{fontSize:12, color:T.attioMuted, padding:'0 8px 8px'}}>Points of Contact</div>
      {threads.map(t => { const on = t.id === tid;
        return <div key={t.id} role="tab" tabIndex={0} aria-selected={on} data-wa-poc={t.id} onClick={()=>onPick(t.id)} onKeyDown={e=>{ if(e.key === 'Enter') onPick(t.id); }}
          style={{display:'flex', alignItems:'center', gap:8, minHeight:36, padding:'0 8px', borderRadius:8, cursor:'pointer', background: on ? T.headerBg : 'transparent'}}>
          <WaMark t={t}/>
          <span title={t.name} style={{flex:1, minWidth:0, fontSize:13, fontWeight: on ? 600 : 500, color:T.attioText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{t.name}</span>
          <WaCount n={unreadOf(t)}/>
        </div>; })}
    </div>
  );
}

// Where a part of the trail begins: the record type, and the record as a link.
function WaPart({part}){
  const line = <span style={{flex:1, height:1, background:T.attioLine}}/>;
  return (
    <div data-wa-part={part.object} style={{display:'flex', alignItems:'center', gap:12, padding:'20px 0 8px'}}>
      {line}
      <span style={{display:'inline-flex', alignItems:'center', gap:6, fontSize:12.5, color:T.attioMuted, minWidth:0}}>
        <Icon name={WA_ICON[part.object]} size={13} color={T.attioText}/>
        <b style={{fontWeight:600, color:T.attioText}}>{HUB_NOUN[part.object]}</b>
        <span>·</span>
        {part.seen ? <HubRecordLink object={part.object} id={part.record.id} name={part.record.name}/>
          : <span>{part.messages.length} {part.messages.length === 1 ? 'message' : 'messages'} you can’t view</span>}
      </span>
      {line}
    </div>
  );
}
// `label`: who wrote it, above the first of a run, in a group.
function WaBubble({m, lead, label}){
  const out = m.direction === 'out';
  return (
    <div style={{display:'flex', flexDirection:'column', alignItems: out ? 'flex-end' : 'flex-start', marginTop: lead ? 12 : 3}}>
      {lead && label && <div style={{display:'flex', alignItems:'center', gap:6, fontSize:12, color:T.attioMuted, marginBottom:4}}>{out && <PersonAvatar kind="team" name={m.by}/>}{label}</div>}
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

/* A chat's messages, in the thread picked (`tid`: a user or a group). `on` {object, id}:
   a record's own tab — no name in the head, the points of contact as filled pills there, and it opens at
   the end of that record's part. */
function WaThread({chat, threads, tid, onPick, unreadOf, wa, on}){
  const scroller = React.useRef(null), opened = React.useRef(false), jump = React.useRef(null);
  const thread = threads.find(t => t.id === tid);
  const messages = chat.messages.filter(m => m.poc === tid), count = messages.length;
  const partsHave = (o) => messages.some(m => m.object === o);
  // The trail in parts: a new one wherever the record changes.
  const parts = [];
  messages.forEach(m => { const p = parts[parts.length - 1];
    if(p && p.object === m.object && String(p.record.id) === String(m.record.id)) p.messages.push(m); else parts.push({object:m.object, record:m.record, seen:m.seen, messages:[m]}); });
  const topOf = (el) => el.getBoundingClientRect().top - scroller.current.getBoundingClientRect().top + scroller.current.scrollTop;
  const partAt = (o) => scroller.current && scroller.current.querySelector(`[data-wa-part="${o}"]`);
  // The latest message in sight; a step asked for, its part; a record's tab, first, the latest of its own part.
  React.useLayoutEffect(() => { const el = scroller.current; if(!el) return;
    const asked = jump.current && partAt(jump.current); jump.current = null;
    if(asked){ el.scrollTop = topOf(asked); return; }
    const at = on && !opened.current ? parts.map(p => p.object === on.object && String(p.record.id) === String(on.id)).lastIndexOf(true) : -1, next = at >= 0 && el.querySelectorAll('[data-wa-part]')[at + 1];
    opened.current = true;
    el.scrollTop = next ? Math.max(0, topOf(next) - el.clientHeight) : el.scrollHeight; }, [chat.key, tid, count]);
  // The steps are the whole chat's: one this thread has nothing of opens the latest thread that has it, there.
  const holder = (o) => threads.find(t => t.messages.some(m => m.object === o));
  const steps = WA_TYPES.filter(o => holder(o) || partsHave(o));
  const goTo = (o) => { const el = partAt(o);
    if(!el){ jump.current = o; return onPick(holder(o).id); }
    scroller.current.scrollTo({top:topOf(el), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); };
  const {object, record} = chat.current, may = !!chat.phone && waMay('create', object, record);
  // Whose thread is written in: one's own, or a group one is in.
  const writeIn = tid === wa.me ? wa.me : thread && thread.group && thread.members.includes(wa.me) ? tid : null, draftKey = `${chat.key}|${writeIn}`;
  const labelOf = (m) => thread && thread.group && m.direction === 'out' ? m.by : '';   // in a group, who wrote it
  const stepRow = steps.length > 1 && <div style={{display:'flex', alignItems:'center', gap:4, flexShrink:0}}>
    {steps.map((o, i) => <React.Fragment key={o}>
      {i > 0 && <Icon name="arrowRight" size={12} color={T.gray400}/>}
      <button type="button" onClick={()=>goTo(o)} aria-label={`Go to the ${HUB_NOUN[o]} messages`} style={{border:'none', background:'transparent', borderRadius:6, height:28, padding:'0 8px', cursor:'pointer', fontFamily:'inherit', fontSize:13, fontWeight:500, color:T.attioText}}>{HUB_NOUN[o]}</button>
    </React.Fragment>)}
  </div>;
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column'}}>
      {on ? (threads.length > 0 || stepRow) && <div style={{paddingBottom:12, borderBottom:`1px solid ${T.border}`}}>
          <SecondaryPills items={threads.map(t => ({id:t.id, name:t.name, count:unreadOf(t) || undefined}))} active={tid} onSelect={onPick} right={stepRow || <span/>}/>
        </div>
      : <div style={{display:'flex', alignItems:'center', gap:12, padding:'12px 24px', borderBottom:`1px solid ${T.border}`}}>
          <RecordAvatar name={chat.name} photo={chat.photo} size={34}/>
          <div style={{minWidth:0, flex:1}}>
            <div style={{fontSize:14, fontWeight:600}}>{recordSeen(object, record.id) ? <HubRecordLink object={object} id={record.id} name={chat.name}/> : chat.name}</div>
            <div style={{fontSize:12.5, color:T.attioMuted, marginTop:2}}>{chat.phone || 'No phone number'}</div>
          </div>
          {stepRow}
        </div>}
      <div ref={scroller} style={{flex:1, minHeight:0, overflowY:'auto', padding:'0 24px 20px'}}>
        {!count && <EmptyState title="No messages yet" description={chat.phone ? undefined : 'No phone number'}/>}
        {parts.map((p, i) => <React.Fragment key={i}>
          <WaPart part={p}/>
          {p.seen && p.messages.map((m, j) => { const prev = p.messages[j - 1], newDay = !prev || waDay(prev.at) !== waDay(m.at);
            return <React.Fragment key={m.id}>
              {newDay && <div style={{textAlign:'center', fontSize:11.5, color:T.attioMuted, padding:'12px 0 0'}}>{waDay(m.at)}</div>}
              <WaBubble m={m} label={labelOf(m)} lead={newDay || prev.direction !== m.direction || prev.by !== m.by || prev.poc !== m.poc}/>
            </React.Fragment>; })}
        </React.Fragment>)}
      </div>
      {may && (writeIn ? <WaComposer chat={chat} draft={wa.draftOf(draftKey)} onDraft={(d)=>wa.setDraft(draftKey, d)} onSend={(text, files)=>wa.send(chat, writeIn, text, files)}/>
        // Someone else's thread is theirs to write in: the way to one's own.
        : thread && <div style={{display:'flex', alignItems:'center', justifyContent:'center', gap:8, padding:'16px 24px', borderTop:`1px solid ${T.border}`, fontSize:13, color:T.attioMuted}}>
            {thread.group ? 'You aren’t in this group' : `This is ${thread.name}’s chat`}
            <button type="button" className={LINK_CLASS} onClick={()=>onPick(wa.me)} style={{border:'none', background:'transparent', padding:0, fontFamily:'inherit', fontSize:13, cursor:'pointer'}}>{threads.some(t => t.id === wa.me) ? 'Open Yours' : 'Start Yours'}</button>
          </div>)}
    </div>
  );
}
/* A chat's points of contact, as listed, the latest first; one's own, still empty, while it's the one
   picked. `tid`: the one picked, else `start`, else the first. */
function waLayer(chat, wa, picked, start){
  const real = waThreads(chat, wa.groups), threads = picked === wa.me && !real.some(t => t.id === wa.me) ? [{id:wa.me, name:userLabel(wa.me), members:[wa.me], messages:[]}, ...real] : real;
  const has = (id) => id && threads.some(t => t.id === id);
  return {threads, tid: has(picked) ? picked : has(start) ? start : threads.length ? threads[0].id : wa.me};
}
const waRead = (wa, chat, layer, tid) => { const t = layer.threads.find(x => x.id === tid); if(t && waUnread(chat, t, wa.readOf)) wa.markRead(chat.key, tid); };

// A record's WhatsApp tab: its person's chat (contactDetail.jsx WorkspaceTabPane).
function RecordWhatsAppTab({object, record}){
  const hub = useRecordHub(), wa = useWaStore(hub), store = hub.whatsapp || {messages:[]};
  const people = React.useMemo(() => waPeople(hub.records), [hub.records.contacts, hub.records.deals, hub.records.customers]);
  const real = hubRecord(hub, object, record.id), key = real && people.keyOf(object, real);
  const chat = key && waSeen(waChats(hub.records, store.messages, people).find(c => c.key === key) || waChat(people, key));
  const [picked, setPicked] = React.useState(null);
  // It opens on a thread that has this record's messages: one's own, else the latest; with none, one's own, else the latest.
  const threads = chat ? waThreads(chat, wa.groups) : [], here = threads.filter(t => t.messages.some(m => m.object === object && sameId(m.record.id, record.id))), among = here.length ? here : threads;
  const layer = chat && waLayer(chat, wa, picked, (among.find(t => t.id === wa.me) || among[0] || {}).id), unreadOf = (t) => waUnread(chat, t, wa.readOf);
  const latest = chat ? chat.messages.length : 0;
  React.useEffect(() => { if(chat) waRead(wa, chat, layer, layer.tid); }, [key, layer && layer.tid, latest]);
  return chat ? <WaThread key={key} chat={chat} threads={layer.threads} tid={layer.tid} onPick={setPicked} unreadOf={unreadOf} wa={wa} on={{object, id:record.id}}/> : null;
}

function WhatsAppPage(){
  const hub = useRecordHub(), store = hub.whatsapp || {messages:[]};
  const vis = useVisibility(hub, 'whatsapp'), mode = vis.value.mode;
  const [feed, setFeed] = React.useState(() => mainRecordType('whatsapp'));   // the record type, by where each client is now
  const [search, setSearch] = React.useState(''), [open, setOpen] = React.useState(null);
  const [picks, setPicks] = React.useState({});   // {<chat>: the point of contact picked}
  const [adding, setAdding] = React.useState(false), [target, setTarget] = React.useState({object:hubObjects()[0], id:null});
  const wa = useWaStore(hub);
  const people = React.useMemo(() => waPeople(hub.records), [hub.records.contacts, hub.records.deals, hub.records.customers]);
  const all = waChats(hub.records, store.messages, people).map(waSeen).filter(c => c.messages.some(m => m.seen)).map(c => {
    // The threads being looked at: whose the switch says — a colleague's own, or a group they're in.
    const threads = waThreads(c, wa.groups), m = c.messages.find(x => x.seen), isTheirs = (name) => !!name && vis.keep({object:m.object, record:m.record, act:{type:'whatsapp', source:'team', by:name}});
    const theirs = threads.filter(t => t.members.some(id => isTheirs(userLabel(id)))), look = theirs.length ? theirs : threads;
    return {...c, listed:theirs.length > 0 || isTheirs(userLabel(c.current.record.owner)), look, theirs, last:look.reduce((l, t) => !l || waTime(t.last.at) > waTime(l.at) ? t.last : l, null)}; })
    .sort((a, b) => waTime(b.last.at) - waTime(a.last.at));
  const mine = all.filter(c => c.listed), q = search.trim().toLowerCase();
  const shown = mine.filter(c => (feed === 'all' || c.current.object === feed) && (!q || [c.name, c.phone, ...c.messages.filter(m => m.seen).map(waPreview)].join(' ').toLowerCase().includes(q)));
  // Nobody writes to them and they may view more than their own: it opens on the widest they have, once the chats are there.
  const settled = React.useRef(false);
  React.useEffect(() => { if(settled.current || !all.length) return; settled.current = true; if(!mine.length && vis.scope !== 'own') vis.setValue({mode:vis.scope, people:[]}); }, [all.length]);
  React.useEffect(() => { setPicks({}); }, [mode, vis.value.people.join()]);   // another switch: each chat opens where that one starts
  const fresh = open && !all.some(c => c.key === open) ? waSeen(waChat(people, open)) : null;   // started here, nothing written yet
  const chat = (open && (all.find(c => c.key === open) || fresh)) || (!open && shown[0]) || null;
  // My Chats and one Specific User open on that person's own thread, the others on the latest of those looked at.
  const startOf = (c) => { const list = c.theirs || []; return ((mode === 'my' || (mode === 'specific' && vis.value.people.length === 1)) && list.find(t => !t.group) || list[0] || {}).id; };
  const layerOf = (c) => waLayer(c, wa, picks[c.key], startOf(c)), layer = chat && layerOf(chat);
  const unreadIn = (c) => (t) => waUnread(c, t, wa.readOf);
  const openChat = (c) => { setOpen(c.key); const l = layerOf(c); waRead(wa, c, l, l.tid); };
  const pickPoc = (tid) => { setOpen(chat.key); setPicks(p => ({...p, [chat.key]:tid})); waRead(wa, chat, layer, tid); };
  const canStart = (object, r) => { const c = r && waChat(people, people.keyOf(object, r)); return !!(c && c.phone && waMay('create', c.current.object, c.current.record)); };
  const start = () => { const r = hubRecord(hub, target.object, target.id); if(!r) return; const key = people.keyOf(target.object, r); setAdding(false); setPicks(p => ({...p, [key]:wa.me})); setOpen(key); };
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden', background:'#fff'}}>
      <PrimaryTabs items={RECORD_FEEDS('chat')} active={feed} onSelect={(id)=>{ setFeed(id); setOpen(null); }}
        right={hubObjects().some(o => canAddType(o, 'WhatsApp')) && <NewButton label="New Chat" onClick={()=>{ setTarget({object:hubObjects().filter(recordTypeCan)[0], id:null}); setAdding(true); }}/>}/>
      <div style={{display:'flex', alignItems:'center', gap:8, padding:'12px 16px', borderBottom:`1px solid ${T.border}`}}>
        <ToolbarSearch search={search} onSearch={setSearch} placeholder="Search Chats" width={240}/>
        <span style={{flex:1}}/>
        <VisibilitySelector vis={vis} noun="Chat"/>
      </div>
      <div style={{flex:1, minHeight:0, display:'flex'}}>
        <div style={{width:'28%', minWidth:260, maxWidth:360, flexShrink:0, overflowY:'auto', borderRight:`1px solid ${T.border}`, padding:'8px 0'}}>
          {shown.map(c => <WaChatRow key={c.key} chat={c} last={c.last} on={!!chat && chat.key === c.key} unread={c.look.reduce((n, t) => n + waUnread(c, t, wa.readOf), 0)} onOpen={()=>openChat(c)}/>)}
          {!shown.length && <div style={{padding:'24px 16px', fontSize:13, color:T.attioMuted, textAlign:'center'}}>{q ? 'No chats match' : 'No chats yet'}</div>}
        </div>
        {chat ? <>
          {layer.threads.length > 0 && <WaPeople threads={layer.threads} tid={layer.tid} unreadOf={unreadIn(chat)} onPick={pickPoc}/>}
          <WaThread key={chat.key} chat={chat} threads={layer.threads} tid={layer.tid} onPick={pickPoc} unreadOf={unreadIn(chat)} wa={wa}/>
        </> : <div style={{flex:1, display:'flex', alignItems:'center', justifyContent:'center'}}>{!all.length && <EmptyState title="No WhatsApp chats yet"/>}</div>}
      </div>
      {adding && <StModal title="New Chat" primary="Open Chat" canSubmit={target.id != null} onSubmit={start} onCancel={()=>setAdding(false)}>
        <RecordPicker value={target} onChange={setTarget} can={canStart}/>
      </StModal>}
    </div>
  );
}

/* The navigation's number: the unread messages in the chats the page opens on — the person's own (their
   threads, their groups, their records), or, with none, every chat they may view. A dot on the folded rail. */
function WaNavCount({collapsed}){
  const hub = useRecordHub(), store = (hub && hub.whatsapp) || {}, records = (hub && hub.records) || {}, me = waMe();
  const people = React.useMemo(() => waPeople(records), [records.contacts, records.deals, records.customers]);
  const n = React.useMemo(() => { if(!(store.messages || []).length) return 0;
    const chats = waChats(records, store.messages, people).map(waSeen).map(c => { const threads = waThreads(c, store.groups), own = threads.filter(t => t.members.includes(me));
      return {c, look: own.length ? own : threads, mine: threads.length > 0 && (own.length > 0 || c.current.record.owner === me)}; });
    const mine = chats.filter(x => x.mine), readOf = (store.read || {})[me] || {};
    return (mine.length ? mine : chats).reduce((sum, x) => sum + x.look.reduce((k, t) => k + waUnread(x.c, t, readOf), 0), 0); }, [store, people, me]);
  if(!n) return null;
  return collapsed ? <span aria-label={`${n} unread`} style={{position:'absolute', top:6, right:8, width:7, height:7, borderRadius:7, background:T.attioBlue}}/>
    : <span style={{marginLeft:'auto', display:'flex'}}><WaCount n={n}/></span>;
}

/* ── Sample chats ── added once to the sample CRM (app.jsx, `mockWhatsApp`): people the personas work
   with, some still leads, some with a deal, some customers. Every message is invented. A stage is a list of
   days, each in one thread — 'o' the record's owner's, 's' a second colleague's, 'g' the client's group —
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
     ['g', ['o', 'I made this group so all of us working on your case are in one place.'], ['s', 'Hello! I prepare the documents.'], ['c', 'Great, nice to meet you both']],
     ['s', ['c', 'Degree attached', 'Degree and transcript.pdf'], ['s', 'Received, thank you. Please also send the reference letter from your employer.'], ['c', 'Which format should it be?'], ['s', 'On company letterhead, with your job title, dates and duties. I will send you a sample.']],
     ['o', ['o', 'Your skills assessment is submitted. It usually takes 8 to 10 weeks.'], ['c', 'Great news! Do I need to do anything until then?']]],
    [['o', ['o', 'Your file is open. You will hear from me here at every step.'], ['c', 'Thank you. Good to have one place for everything.']],
     ['g', ['c', 'The medical is booked for Monday'], ['o', 'Perfect. Take your passport and two photos with you.'], ['s', 'And please send us the receipt after it.']],
     ['s', ['c', 'Medical done today', 'Medical receipt.jpg'], ['s', 'Thank you, I have added it to your file.']]],
  ],
};
function sampleWhatsApp(records){
  const people = waPeople(records), out = [], groups = [], used = new Set(), now = Date.now(), DAY = 86400000;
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
      const ownerId = USER_DIRECTORY.some(u => u.id === record.owner) ? record.owner : 'ali-noor', secondId = (USER_DIRECTORY.find(u => u.name === second) || {}).id || ownerId, gid = `case-${n}`;
      days.forEach(([t, ...lines], k) => {
        if(t === 'g' && !groups.some(g => g.id === gid)) groups.push({id:gid, name:`${String(x.lead.name).split(' ')[0]}’s Case`, members:[ownerId, secondId]});
        const start = last && k === days.length - 1 ? Math.max(from, to - lines.length * 4 * 60000) : from + (to - from) * (k + .4) / (days.length + (last ? 0 : .4));
        // In office hours, wherever that stays within the stage.
        const day = new Date(start).setHours(10 + (n + k * 3) % 7, 12 + n * 3, 0, 0), first = Math.max(day > from && day + lines.length * 4 * 60000 < to ? day : start, prev + 1800000);
        prev = first + lines.length * 4 * 60000;
        lines.forEach(([who, text, file], j) => out.push({id:`was-${n}-${i}-${k}-${j}`, object, recordId:record.id, direction: who === 'c' ? 'in' : 'out', poc: t === 'g' ? `group:${gid}` : t === 's' ? secondId : ownerId, by: who === 'c' ? '' : who === 's' ? second : name,
          at:new Date(first + j * 4 * 60000).toISOString(), text, ...(file ? {files:[{name:file}]} : {})}));
      });
    });
  });
  return {messages:out, groups};
}

Object.assign(window, {WhatsAppPage, WaNavCount, RecordWhatsAppTab, sampleWhatsApp, waPeople, waChats});
