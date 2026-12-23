/* HOF Pulse ERP — My Cases (defined 2026-12-23, Mohsin): the case manager's widget on My Day
   (myDay.jsx), 2 columns wide beside the Time Clock — "a clear-cut info about to-dos", then the cases
   that need them. A case is a customer they own whose stage is still open. Two tabs, each with its count:

     To-Dos          — every open task assigned to them, in groups:
                         Overdue      red: the time or the day has passed; how late; the longest first;
                         Due Today    amber: everything due today, started or not — the ones with a time
                                      first, counting down ("In 40 min"), then the others ("Today");
                         In Progress  started (or on hold) and due later — only while there is one, so a
                                      task started early doesn't leave the list;
                         Not Started  due tomorrow or later (or with no due date), not begun.
                       A tick completes a task: it stays, struck through, for three seconds — ticked again
                       in that time, it's as it was. The task's name opens it, the client's name the
                       record. One button, by Task Type: Call, Send Email, else Start (while not started).
                       It keeps time by itself (every half minute): a time that passes turns red.
     Needs Attention — one row a case, its most pressing reason (MY_CASES_REASONS, in that order), its
                       stage with how far along the pipeline it is, and the one thing to do:
                         reply     the client's last email has had no answer since            → Reply
                         contact   nobody has been in touch since the case opened             → Call
                         sign      a document sent 3 days ago or more, still not signed       → Send Reminder
                         stuck     longer in its stage than other cases usually are           → Open Case
                         quiet     no call, email or meeting with the client for 14 days      → Draft Update (Spring)
                         answers   answers missing in their Customer Profile                  → Ask Client
   Stuck is measured against the same stage of the same pipeline: the middle of how long the other cases
   have been (or were) in it, at least three of them; stuck is a quarter longer than that and two weeks
   or more. Not here, because nothing in the CRM holds them: a document checklist, legal deadlines.

   Who has it: Edit Permissions → My Day → Widgets → My Cases — off unless ticked (usersTeams.jsx
   withDashNav); the Case Manager preset has it, with My Day on and the sales widgets off (Work Trail,
   My Day, Commission, No Response, My Deal Won / Lost — `withCaseManagerMyDay`). Whoever has it opens
   the CRM on My Day (nav.jsx crmDefaultPage). The drafts are Spring's, mocked from the record's values. */

const MY_CASES_SIGN_DAYS = 3, MY_CASES_QUIET_DAYS = 14, MY_CASES_STUCK_DAYS = 14, MY_CASES_STUCK_OVER = 1.25, MY_CASES_UNDO_MS = 3000;
const MY_CASES_GROUPS = [{id:'overdue', label:'Overdue', dot:'#D92D20', tone:'#D92D20'}, {id:'today', label:'Due Today', dot:'#F79009', tone:'#B54708'},
  {id:'going', label:'In Progress', dot:'#2B6DF1'}, {id:'later', label:'Not Started', dot:'#A4A4A9'}];
const MY_CASES_REASONS = ['reply', 'contact', 'sign', 'stuck', 'quiet', 'answers'];
// Customer Profile fields we work out ourselves (the CRS score, CLB levels, Australian and FSW points): not answers to ask the client for.
const MY_CASES_CALCULATED = (f) => /-clb-/.test(f.id) || ['crs-score', 'au-points', 'fsw-points'].includes(f.id);
const myCasesTime = (a) => new Date(a.at).getTime() || 0;
const myCasesDays = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'day' : 'days'}`;

/* ── To-Dos ── [{key, entry, group, when, tone, sub}] in the groups' order. `held`: tasks just ticked
   ({<task id>: the status before}), kept where they were until their three seconds are over. */
function myCasesToDos(hub, me, now, held = {}){
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const end = start.getTime() + MYDAY_DAY - 1;
  const rows = hubActivities(hub, 'task').filter(e => e.act.assignee === me.name && (isTaskOpen(e.act) || held[e.act.id])).map(e => {
    const status = held[e.act.id] || e.act.status, a = {...e.act, status}, due = a.due ? new Date(a.due).getTime() : 0, timed = !!(due && a.dueTime);
    const late = isPastDue(a), group = late ? 'overdue' : due && due <= end ? 'today' : status === 'notStarted' || !status ? 'later' : 'going';
    const dueDay = new Date(due || now); dueDay.setHours(0, 0, 0, 0);
    const daysOff = Math.round((dueDay.getTime() - start.getTime()) / MYDAY_DAY), clock = timed ? fmtActTime(new Date(due)) : '';
    const when = !due ? 'No due date' : late ? (timed && now - due < MYDAY_DAY ? `${myDaySpan(Math.max(60000, now - due))} late` : `${myCasesDays(Math.max(1, timed ? Math.floor((now - due) / MYDAY_DAY) : -daysOff))} late`)
      : group === 'today' ? (timed ? (due - now < 60000 ? 'Now' : `In ${myDaySpan(due - now)}`) : 'Today')
      : daysOff === 1 ? 'Tomorrow' : new Date(due).toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric'});
    return {key:e.act.id, entry:e, group, due, timed, when, clock, status, done:!isTaskOpen(e.act)};
  });
  const at = (x) => MY_CASES_GROUPS.findIndex(g => g.id === x.group);
  return rows.sort((x, y) => at(x) - at(y) || (x.group === 'today' ? y.timed - x.timed : 0) || (x.due || Infinity) - (y.due || Infinity));
}

/* ── Needs Attention ── */
// How long the cases of a pipeline's stage have been in it, now or before (their stage changes): {"<pipeline>|<stage>": [{id, days}]}.
function myCasesStays(hub, now){
  const out = {}, add = (r, stage, ms) => { if(ms > 0) (out[`${r.pipeline}|${stage}`] = out[`${r.pipeline}|${stage}`] || []).push({id:r.id, days:ms / MYDAY_DAY}); };
  ((hub.records || {}).customers || []).forEach(r => {
    if(r.stageEnteredAt) add(r, r.stage, now - new Date(r.stageEnteredAt).getTime());
    const moves = (((hub.activities || {}).customers || {})[r.id] || []).filter(a => a.type === 'stageChange' && a.from && a.from.stage && a.to && a.to.stage).sort((a, b) => myCasesTime(a) - myCasesTime(b));
    moves.forEach((m, i) => { const before = moves[i - 1]; if(before && before.to.stage === m.from.stage && m.from.pipeline === r.pipeline) add(r, m.from.stage, myCasesTime(m) - myCasesTime(before)); });
  });
  return out;
}
function myCasesUsualStay(stays, r){
  const others = (stays[`${r.pipeline}|${r.stage}`] || []).filter(x => !sameId(x.id, r.id)).map(x => x.days).sort((a, b) => a - b);
  return others.length >= 3 ? others[Math.floor((others.length - 1) / 2)] : null;
}
// Where a case stands in its pipeline: {label, at, of} — of the stages still open, in order.
function myCasesStage(hub, r){
  const pl = (hub.data.pipelines || []).find(p => p.id === r.pipeline), open = pl ? orderedStages(pl).filter(s => !isClosedStage(s)) : [];
  const i = open.findIndex(s => s.id === r.stage);
  return i < 0 ? null : {label:open[i].label, at:i + 1, of:open.length};
}
// The questions of the person's Customer Profile (the template shown for them) still without an answer: [labels].
function myCasesMissing(hub, profiles, r){
  const holder = profiles && hubProfileHolder(hub, 'customers', r.id), formId = holder && profiles.typeOf(holder.id);
  const form = formId && (profiles.forms || []).find(f => f.id === formId); if(!form) return [];
  const values = (((profiles.data || {})[holder.id] || {})[formId] || {}).values || {};
  return pfVisibleFields(form, values).filter(f => { const v = values[f.id]; return !MY_CASES_CALCULATED(f) && profilePropViewCan(formId, f.id) && (v == null || v === '' || (Array.isArray(v) && !v.length)); }).map(f => f.label);
}
function myCasesAttention(hub, me, profiles, now){
  const stays = myCasesStays(hub, now), days = (t) => Math.floor((now - t) / MYDAY_DAY);
  const rows = ((hub.records || {}).customers || []).filter(r => r.owner === me.id && (recordStageType('customers', r) || 'open') === 'open').map(r => {
    const acts = (((hub.activities || {}).customers || {})[r.id] || []).filter(a => myCasesTime(a) && myCasesTime(a) <= now), touch = latestTouch(acts), touched = touch ? myCasesTime(touch) : 0;
    const row = (reason, x) => ({key:`${r.id}`, record:r, reason, stage:myCasesStage(hub, r), ...x});
    const mail = acts.filter(a => a.type === 'email' && a.direction === 'received').sort((a, b) => myCasesTime(b) - myCasesTime(a))[0];
    if(mail && myCasesTime(mail) > touched){ const ms = now - myCasesTime(mail);
      return row('reply', {lead:'Waiting for your reply', sub:ms < MYDAY_DAY ? myDaySpan(Math.max(60000, ms)) : myCasesDays(days(myCasesTime(mail))), weight:ms, email:mail}); }
    if(!touched){ const opened = new Date(r.createdAt || r.created || r.customerSince).getTime() || now, d = Math.max(0, days(opened));
      return row('contact', {lead:'Not contacted yet', sub:d ? `Opened ${myCasesDays(d)} ago` : 'Opened today', weight:now - opened}); }
    const doc = (hub.documents || []).filter(d => d.object === 'customers' && sameId(d.recordId, r.id) && d.status === 'sent' && d.sentAt && days(new Date(d.sentAt).getTime()) >= MY_CASES_SIGN_DAYS && documentSigners(d).some(s => !s.signedAt) && toolCan('customers', r, 'documents', 'view'))
      .sort((a, b) => new Date(a.sentAt) - new Date(b.sentAt))[0];
    if(doc) return row('sign', {lead:`${doc.title} not signed`, sub:`Sent ${myCasesDays(days(new Date(doc.sentAt).getTime()))} ago`, weight:now - new Date(doc.sentAt).getTime(), doc});
    const here = r.stageEnteredAt ? (now - new Date(r.stageEnteredAt).getTime()) / MYDAY_DAY : 0, usual = here >= MY_CASES_STUCK_DAYS ? myCasesUsualStay(stays, r) : null;
    if(usual && here > usual * MY_CASES_STUCK_OVER) return row('stuck', {lead:`${myCasesDays(Math.floor(here))} in this stage`, sub:`Usually ${myCasesDays(Math.max(1, Math.round(usual)))}`, weight:here - usual});
    if(days(touched) >= MY_CASES_QUIET_DAYS) return row('quiet', {lead:`No update for ${myCasesDays(days(touched))}`, sub:'', weight:now - touched});
    const missing = myCasesMissing(hub, profiles, r);
    return missing.length ? row('answers', {lead:`${missing.length} ${missing.length === 1 ? 'answer' : 'answers'} missing`, sub:'Customer Profile', weight:missing.length, missing}) : null;
  }).filter(Boolean);
  return rows.sort((a, b) => MY_CASES_REASONS.indexOf(a.reason) - MY_CASES_REASONS.indexOf(b.reason) || b.weight - a.weight);
}
// The email each reason starts (the composer's draft; the sender's signature follows it).
function myCasesDraft(x){
  const first = myDayFirst(x.record.name), stage = x.stage ? x.stage.label : '';
  const signer = x.doc ? documentSigners(x.doc).find(s => !s.signedAt && sameEmail(s.email, x.record.email)) || null : null;
  const d = x.reason === 'reply' ? {subject:'', lines:[`Hi ${first},`, `Thank you for your email.`]}
    : x.reason === 'sign' ? {subject:`Reminder: ${x.doc.title}`, lines:[`Hi ${first},`, `${x.doc.title} (${x.doc.number}) is still waiting for ${signer ? 'your signature' : 'a signature'}. We can move ahead with your case as soon as it is signed.`, ...(signer ? [`You can review and sign it here: ${signLink(x.doc, signer.id)}`] : [])]}
    : x.reason === 'answers' ? {subject:'A few details for your case', lines:[`Hi ${first},`, `To keep your case moving, I need a few details from you:`, ...x.missing.map(l => `• ${l}`), `You can simply reply to this email.`]}
    : {subject:'An update on your case', lines:[`Hi ${first},`, stage ? `A short update on your case: it is currently at the ${stage} stage.` : `A short update on your case.`, `I will write again as soon as there is news. If you have any question in the meantime, I am happy to call you.`]};
  return {subject:d.subject, body:myDayPara([...d.lines, 'Best regards,'])};
}

/* ── The widget ── */
// A row's one button, the same width down the list; `spring`: Spring writes it, so it carries its mark.
function MyCasesButton({label, spring, onClick, wide}){
  return <button type="button" className="hof-press" onClick={(e)=>{ e.stopPropagation(); onClick(); }}
    style={{width: wide ? 126 : 104, height:30, padding:0, borderRadius:9, border:`1px solid ${T.borderStrong}`, background:'#fff', color:T.gray800, fontSize:12.5, fontWeight:500, fontFamily:'inherit', cursor:'pointer',
      display:'inline-flex', alignItems:'center', justifyContent:'center', gap:6, whiteSpace:'nowrap', flexShrink:0}}>{spring && <SpringMark w={15}/>}{label}</button>;
}
function MyCasesWidget({hub, me}){
  const profiles = useProfileForms();
  const [tab, setTab] = React.useState('toDos');
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const [held, setHeld] = React.useState({});   // just ticked: {<task id>: the status before}
  const timers = React.useRef({});
  React.useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  const [task, setTask] = React.useState(null);
  const tabsRow = React.useRef(null), list = React.useRef(null);
  usePillSlide(tabsRow, tab);
  // `now` also moves with the data, so what was just done reads right at once.
  const toDos = React.useMemo(() => myCasesToDos(hub, me, Date.now(), held), [hub.activities, hub.records, me.id, held, now]);
  const cases = React.useMemo(() => myCasesAttention(hub, me, profiles, Date.now()), [hub.activities, hub.records, hub.documents, hub.data, profiles && profiles.data, me.id, now]);
  const counts = {toDos:toDos.filter(x => !x.done).length, attention:cases.length}, items = tab === 'toDos' ? toDos : cases;
  const page = useDashList(items, (x) => tab === 'toDos' ? `${x.entry.act.title || ''} ${x.entry.record.name || ''}` : `${x.record.name} ${x.lead} ${x.stage ? x.stage.label : ''}`, tab);
  // Rows glide as a task is done or started; changing tab (or searching, or turning a page) just shows the other rows.
  const shownAs = `${tab}|${page.q}|${page.rows.length ? items.indexOf(page.rows[0]) : 0}`, wasShownAs = React.useRef(shownAs), same = wasShownAs.current === shownAs;
  React.useEffect(() => { wasShownAs.current = shownAs; });
  useListMotion(list, `${tab}:${page.rows.map(x => x.key).join(',')}`, {enter:same, exit:same});

  const patch = (x, p) => hub.update(x.entry.object, x.entry.recordId, x.entry.act.id, withTaskStart(x.entry.act, p));
  const tick = (x) => { const id = x.key; clearTimeout(timers.current[id]);
    const release = () => setHeld(h => { const n = {...h}; delete n[id]; return n; });
    if(x.done){ patch(x, {status:x.status}); return release(); }
    setHeld(h => ({...h, [id]:x.entry.act.status || 'notStarted'}));
    patch(x, {status:'completed'});
    timers.current[id] = setTimeout(release, MY_CASES_UNDO_MS); };
  const taskButton = (x) => { const {object, record, recordId} = x.entry, type = taskTypeOf(x.entry.act); if(x.done) return null;
    if(type === 'Call' && canAdd(object, record, 'call')) return <MyCasesButton label="Call" onClick={()=>hub.startCall({object, id:recordId})}/>;
    if(type === 'Email' && canAdd(object, record, 'email')) return <MyCasesButton label="Send Email" onClick={()=>hub.composeEmail({object, id:recordId})}/>;
    return x.status === 'notStarted' ? <MyCasesButton label="Start" onClick={()=>patch(x, {status:'inProgress'})}/> : null; };
  const toDoRow = (x) => { const g = MY_CASES_GROUPS.find(y => y.id === x.group), a = x.entry.act;
    const state = x.status === 'inProgress' && x.group !== 'going' ? 'In Progress' : x.status === 'onHold' ? 'On Hold' : '';
    return (
      <div key={x.key} data-motion-id={x.key} style={{display:'flex', alignItems:'center', gap:14, minHeight:54, padding:'6px 12px', opacity:x.done ? .5 : 1, transition:'opacity var(--hof-base) var(--hof-out)'}}>
        <span role="checkbox" tabIndex={0} aria-checked={x.done} aria-label={`Complete ${a.title || 'Task'}`} style={{display:'inline-flex', flexShrink:0}}
          onKeyDown={(e)=>{ if(e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); tick(x); } }}><RowCheckbox checked={x.done} onChange={()=>tick(x)}/></span>
        {/* On a narrow card when it's due and the button take a line of their own: the task stays readable. */}
        <div style={{flex:1, minWidth:0, display:'flex', flexWrap:'wrap', alignItems:'center', gap:'6px 14px'}}>
        <div style={{flex:'1 1 160px', minWidth:0, display:'flex', flexDirection:'column', gap:3}}>
          <span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}><ContactName name={a.title || 'Task'} onOpen={()=>setTask(a.id)} style={{fontSize:13.5, fontWeight:600, ...(x.done ? {textDecorationLine:'line-through'} : {})}}/></span>
          <span style={{display:'flex', minWidth:0, fontSize:12, color:T.attioMuted, whiteSpace:'nowrap', overflow:'hidden'}}><HubRecordLink object={x.entry.object} id={x.entry.recordId} name={x.entry.record.name || ''}/>
            {[x.clock, state].filter(Boolean).map(t => <span key={t} style={{flexShrink:0}}>&nbsp;· {t}</span>)}</span>
        </div>
        <div style={{marginLeft:'auto', flexShrink:0, display:'flex', alignItems:'center', gap:14}}>
          {!x.done && <span style={{fontSize:12.5, fontWeight:500, color:g.tone || T.attioMuted, fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'}}>{x.when}</span>}
          <span style={{width:104, flexShrink:0, display:'flex', justifyContent:'flex-end'}}>{taskButton(x)}</span></div>
        </div>
      </div>); };
  const caseButton = (x) => { const r = x.record, open = <MyCasesButton wide label="Open Case" onClick={()=>hub.openRecord('customers', r.id)}/>;
    const email = !!String((hubRecordPerson(hub, 'customers', r.id) || {}).email || '').trim() && canAdd('customers', r, 'email');
    const write = (label, extra, spring) => email ? <MyCasesButton wide label={label} spring={spring} onClick={()=>hub.composeEmail({object:'customers', id:r.id, ...extra})}/> : open;
    if(x.reason === 'reply') return write('Reply', {replyTo:x.email});
    if(x.reason === 'contact') return canAdd('customers', r, 'call') ? <MyCasesButton wide label="Call" onClick={()=>hub.startCall({object:'customers', id:r.id})}/> : open;
    if(x.reason === 'sign') return write('Send Reminder', {draft:myCasesDraft(x)});
    if(x.reason === 'quiet') return springCan('myDay') ? write('Draft Update', {draft:myCasesDraft(x)}, true) : write('Send Email', {});
    if(x.reason === 'answers') return write('Ask Client', {draft:myCasesDraft(x)});
    return open; };
  // On a narrow card the stage gives way first, then the button takes a line of its own: the name and the reason stay readable.
  const caseRow = (x) => (
    <div key={x.key} data-motion-id={x.key} style={{display:'flex', alignItems:'center', gap:14, minHeight:58, padding:'8px 12px'}}>
      <RecordAvatar name={x.record.name} photo={x.record.photo} size={34}/>
      <div style={{flex:1, minWidth:0, display:'flex', flexWrap:'wrap', alignItems:'center', gap:'8px 14px'}}>
      <div style={{flex:'2 1 180px', minWidth:0, display:'flex', flexDirection:'column', gap:3}}>
        <span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}><ContactName name={x.record.name} onOpen={()=>hub.openRecord('customers', x.record.id)} style={{fontSize:13.5, fontWeight:600}}/></span>
        <span style={{fontSize:12, color:T.attioMuted, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}><span style={{color:T.attioText, fontWeight:500}}>{x.lead}</span>{x.sub ? ` · ${x.sub}` : ''}</span>
      </div>
      {x.stage && <div data-tip={`Stage ${x.stage.at} of ${x.stage.of}`} style={{flex:'1 1 110px', maxWidth:176, minWidth:0, display:'flex', flexDirection:'column', gap:7}}>
        <span style={{fontSize:12, color:T.attioMuted, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{x.stage.label}</span>
        <span role="progressbar" aria-valuemin={0} aria-valuemax={x.stage.of} aria-valuenow={x.stage.at} aria-label={`${x.stage.label}, stage ${x.stage.at} of ${x.stage.of}`} style={{height:4, borderRadius:9999, background:T.headerBg, overflow:'hidden'}}>
          <span className="hof-fill" style={{display:'block', height:'100%', width:`${Math.round(x.stage.at / x.stage.of * 100)}%`, background:T.black, borderRadius:9999}}/></span>
      </div>}
      <span style={{width:126, flexShrink:0, marginLeft:'auto', display:'flex', justifyContent:'flex-end'}}>{caseButton(x)}</span>
      </div>
    </div>);
  const heading = (x, i) => { const g = MY_CASES_GROUPS.find(y => y.id === x.group), n = toDos.filter(y => y.group === g.id && !y.done).length;
    return <div key={`h-${g.id}`} style={{display:'flex', alignItems:'center', gap:8, padding:`${i ? 16 : 4}px 12px 6px`, fontSize:12.5, fontWeight:600, color:g.tone || T.attioText}}>
      <span aria-hidden="true" style={{width:16, display:'inline-flex', justifyContent:'center', marginRight:6}}><span style={{width:7, height:7, borderRadius:9999, background:g.dot}}/></span>{g.label}
      <span style={{fontWeight:500, color:T.attioMuted, fontVariantNumeric:'tabular-nums'}}>{n.toLocaleString('en-US')}</span></div>; };
  return (
    <DashWidgetCard title="My Cases" icon={MYDAY_ICONS.myCases}>
      <div ref={tabsRow} role="radiogroup" aria-label="My Cases" style={{display:'flex', gap:2, padding:3, borderRadius:12, background:T.headerBg, alignSelf:'flex-start', maxWidth:'100%', overflowX:'auto'}}>
        {[{id:'toDos', label:'To-Dos'}, {id:'attention', label:'Needs Attention'}].map(t => { const on = t.id === tab;
          return <button key={t.id} type="button" role="radio" aria-checked={on} onClick={()=>setTab(t.id)}
            style={{height:30, padding:'0 12px', borderRadius:9, border:'none', background: on ? '#fff' : 'transparent', boxShadow: on ? '0 1px 2px rgba(16,24,40,.10)' : 'none', color: on ? T.attioText : T.gray600,
              fontSize:12.5, fontWeight:500, fontFamily:'inherit', cursor:'pointer', display:'inline-flex', alignItems:'center', gap:6, whiteSpace:'nowrap', transition:'background var(--hof-fast) var(--hof-out)'}}>
            {t.label}<span style={{fontVariantNumeric:'tabular-nums', fontWeight:500, color: on ? T.attioMuted : T.attioFaint}}>{counts[t.id].toLocaleString('en-US')}</span></button>; })}
      </div>
      {page.long && <DashSearch value={page.query} onChange={page.setQuery} placeholder="Search"/>}
      {items.length ? <div ref={list} style={{display:'flex', flexDirection:'column', margin:'0 -12px'}}>
          {page.rows.map((x, i) => tab === 'attention' ? caseRow(x) : [(!i || page.rows[i - 1].group !== x.group) && heading(x, i), toDoRow(x)])}</div>
        : <div style={{fontSize:13, color:T.attioMuted}}>{tab === 'toDos' ? 'No open tasks' : 'No cases need attention'}</div>}
      {page.q && !page.found.length && dashNoMatch(page.query)}
      {page.pager}
      {task && <DashTaskPanel hub={hub} actId={task} onClose={()=>setTask(null)}/>}
    </DashWidgetCard>
  );
}

/* ── The Case Manager's My Day ── the preset and everyone on it, once, in the sample CRM (app.jsx
   `caseManagerMyDay`; migrationPresets.js carries it): My Day on, with My Cases, without the sales widgets. */
const CASE_MANAGER_MY_DAY = () => ({on:true, kpis:{default:true, items:{}},
  widgets:{default:true, items:{myCases:true, workTrail:false, myDay:false, commission:false, noResponse:false, 'dash:dealWon':false, 'dash:dealLost':false}}});
function withCaseManagerMyDay(people){
  const preset = (people.presets || []).find(p => p.id === 'pp-case-manager'); if(!preset) return people;
  const give = (x) => ({...x, permissions:{...(x.permissions || {}), myDay:CASE_MANAGER_MY_DAY()}});
  return {...people, presets:people.presets.map(p => p === preset ? give(p) : p), users:(people.users || []).map(u => u.preset === preset.name ? give(u) : u)};
}

/* Sample cases, once, in the sample CRM (app.jsx `mockCaseManager`): nine customers of Ahsan Iqbal's —
   the Case Manager persona —, each with its lead; tasks in every group of To-Dos and a case for each
   reason of Needs Attention, three with none. Times are set from the moment they're added. New records
   only: nothing that was there changes hands. → {leads, customers, leadActs, customerActs, profiles, documents} */
function myCasesSamples({newId, now = Date.now(), docNumber}){
  const day = MYDAY_DAY, hour = 3600000, owner = 'ahsan-iqbal', name = 'Ahsan Iqbal', CA = 'canada-aus-service', US = 'usa-niw-service';
  const stamp = (t) => new Date(t).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'});
  const at = (ms) => { const d = new Date(Math.ceil((now + ms) / 300000) * 300000); return {due:d, dueTime:true}; };
  const on = (n) => taskDueValue(ymdOf(new Date(now + n * day)), '');
  // [name, country, city, phone, job, pipeline, stage, days in the stage, opened days ago, last in touch days ago (null: never), task, more]
  const cases = [
    ['Nadia Rahman', 'Pakistan', 'Lahore', '+92 300 5551201', 'Pharmacist', CA, 'express-entry-pnp', 20, 74, 3, {title:'Send the updated document list', taskType:'Email', ...at(-2.2 * hour)}, {reply:'I have the police certificate now. Should I send it to you by email, or upload it somewhere?'}],
    ['Samina Yousaf', 'Pakistan', 'Karachi', '+92 300 5551202', 'Teacher', CA, 'ielts', 96, 120, 5, {title:'Follow up on IELTS results', taskType:'Call', ...on(-3)}],
    ['Omar Haddad', 'Jordan', 'Amman', '+962 7 9555 1203', 'Civil Engineer', US, 'welcome-call', 2, 2, null, {title:'Welcome call', taskType:'Call', ...at(.7 * hour)}],
    ['Aisha Bello', 'Nigeria', 'Lagos', '+234 803 555 1204', 'Data Analyst', CA, 'noi-ita', 9, 88, 1, {title:'Check the ITA documents', taskType:'To-do', status:'inProgress', ...at(3.3 * hour)}, {meeting:'Document review'}],
    ['Bilal Hashmi', 'Pakistan', 'Islamabad', '+92 300 5551205', 'Mechanical Engineer', US, 'phase-1-document-collection', 25, 48, 23, {title:'Collect passport copies', taskType:'To-do', ...on(0)}],
    ['Daniel Okoro', 'Nigeria', 'Abuja', '+234 803 555 1206', 'Research Scientist', US, 'forms-filing', 14, 110, 2, {title:'Fill in Form I-140', taskType:'To-do', status:'inProgress', ...on(2)}],
    ['Leila Mansour', 'Egypt', 'Cairo', '+20 100 555 1207', 'Accountant', CA, 'eca', 12, 33, 2, {title:'Confirm the WES reference number', taskType:'To-do', ...on(1)}, {profile:true}],
    ['Rohan Mehta', 'India', 'Pune', '+91 98225 51208', 'Software Architect', US, 'petition-preparation', 18, 79, 1, {title:'Review the recommendation letters', taskType:'To-do', ...on(3)}, {doc:'Petition Agreement'}],
    ['Fatima Zaki', 'Oman', 'Muscat', '+968 9555 1209', 'Nurse', CA, 'waiting-for-nomination', 30, 140, 4, {title:'Ask for the nomination status', taskType:'Email', ...on(6)}],
  ];
  const out = {leads:[], customers:[], leadActs:{}, customerActs:{}, profiles:{}, documents:[]};
  cases.forEach(([who, country, city, phone, jobTitle, pipeline, stage, inStage, opened, touched, task, more = {}]) => {
    const email = `${who.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`, lead = newId('contacts'), id = newId('customers'), created = now - opened * day - 2 * hour;
    out.leads.push({...newContactRecord(lead, {name:who, email, phone, country, city, jobTitle, source:'Website Form', leadStatus:'Qualified', owner:'anaya-malik', contactType:'Opportunity'}), created:stamp(created - 40 * day)});
    out.leadActs[lead] = [];
    out.customers.push({id, name:who, email, phone, owner, pipeline, stage, status:'Active', source:'Lead', customerSince:stamp(created), contactIds:[lead], dealIds:[], created:stamp(created), stageEnteredAt:now - inStage * day});
    const act = (k, a) => ({id:`mcs-${id}-${k}`, customerId:id, source:'team', by:name, ...a}), acts = [];
    acts.push(act('task', {type:'task', assignee:name, description:'', status:'notStarted', pipelineId:DEFAULT_TASK_PIPELINE_ID, at:new Date(now - Math.min(opened, 5) * day), ...task}));
    if(touched != null) acts.push(act('call', {type:'call', logged:true, outcome:'Connected', direction:'outbound', durationMin:9, pointOfContact:name, body:'', at:new Date(now - touched * day - hour)}));
    if(more.reply) acts.push(act('mail', {type:'email', direction:'received', status:'received', source:'client', by:null, title:'Police certificate', body:more.reply, at:new Date(now - 5 * hour)}));
    if(more.meeting){ const t = at(2 * hour).due; acts.push(act('meet', {type:'meeting', logged:false, status:'scheduled', at:t, scheduledFor:t, durationMin:30, title:more.meeting, platform:'Google Meet', organizer:name})); }
    if(more.profile){ const values = {'crs-age':31, 'crs-marital':'Never married / single', 'crs-education':"Bachelor's degree or a program of three or more years", 'crs-first-lang':'English', 'crs-first-test':'IELTS General Training', 'crs-first-reading':7, 'crs-first-writing':6.5,
        'crs-first-listening':8, 'crs-first-speaking':7, 'crs-cwe':0, 'crs-fwe':5, 'crs-french':'No French test', 'crs-nomination':false};
      out.profiles[lead] = {_type:'pf-canada-crs', _enabled:['pf-canada-crs'], 'pf-canada-crs':{values, meta:Object.fromEntries(Object.keys(values).map(k => [k, {source:'manual', sourceLabel:'Manual', at:new Date(now - 9 * day).toISOString()}])), updatedAt:new Date(now - 9 * day).toISOString()}}; }
    if(more.doc){ const sg = `sg-${id}`, sentAt = new Date(now - 6 * day), doc = {id:`doc-mcs-${id}`, number:docNumber(), title:more.doc, object:'customers', recordId:id, status:'sent', createdAt:new Date(now - 7 * day), createdBy:name, sentAt, recipients:[],
        body:`<p>This agreement sets out how HOF Global prepares and files the petition for ${who}.</p><div data-embed="signature" data-id="${sg}"></div>`, embeds:{[sg]:{kind:'signature', name:who, email}}};
      out.documents.push(doc);
      acts.push(act('doc', {type:'document', status:'sent', title:`${doc.number} · ${doc.title}`, documentId:doc.id, at:sentAt})); }
    out.customerActs[id] = acts.sort((a, b) => new Date(b.at) - new Date(a.at));
  });
  return out;
}

Object.assign(window, {MyCasesWidget, myCasesToDos, myCasesAttention, myCasesDraft, myCasesSamples, withCaseManagerMyDay, CASE_MANAGER_MY_DAY});
