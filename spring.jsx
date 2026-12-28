/* HOF Pulse ERP — Spring, full screen (2026-11-24).

   Spring is the AI assistant. Its prompt boxes (the dashboard's Ask Spring, Workflows' "Ask Spring
   to create a workflow" — dashboard.jsx SpringAsk) have three controls: Attach, Voice and Send
   (Auto and / were taken off everywhere, 2026-11-24). Sending opens Spring full screen in the CRM's
   content area — the CRM navigation stays — with:
     · on the left, New Chat — a text button with the collapse button beside it (no "Spring" title
       above it), a line under them — and the person's chats (2026-11-24, as
       a chat app's sidebar): their titles only, no times — Pinned on top, then the rest newest
       first, and Archived folded at the bottom; each has a ⋯ menu (on hover or while open): Pin /
       Unpin, Rename, Archive / Unarchive, Delete (asked first). A chat's title is its first
       message until renamed; a chat picked opens in the middle. The collapse button hides the
       list; an expand button then sits left of the chat's name in the conversation's header;
     · in the middle, the conversation: the person's messages on the right, Spring's on the left
       with its mark; a short "thinking" moment before each reply; at the bottom the same composer
       (Attach, Voice, Send — Enter sends, Shift+Enter breaks the line);
     · under New Chat (2026-12-28, as the live product): Search — the item becomes a field that filters
       the chats by title and by what was said in them —, then Smart Teammates (aiTeammates.jsx), a page
       in the conversation's place, with a navigation of its own beside this list (TeammatesNav): what teammates
       say stays with them, never among the chats. The words
       that make one work in a chat with Spring too (springTalk). The chats are Recents. Under the last
       answer: Copy, Good Answer, Poor Answer (kept on the message, `rate`);
     · at the top right, Exit Spring, back to the page it was opened from. Picking another page in
       the navigation leaves Spring too.
   Chats are kept per person in the CRM branch's settings data (`springChats`: {id, userId, title,
   pinned, archived, createdAt, updatedAt, messages:[{id, role 'user' | 'spring', text, files:[{name, size}], at}]}).
   The sample CRM gives each person seven sample chats once (withSampleSpringChats, `springSampled`).
   Attachments: their names and sizes travel with the message (the file itself isn't stored).
   Voice: the browser's speech recognition types what's said into the box (as dictation does —
   noteTools.jsx), until clicked again.
   Spring is mocked: springReply reads the request's words and answers in a few words and a CRM
   piece (SpringBlock) read live from the records — a stand-in for the model. A workflow block may
   carry `branches` (IF / ELSE IF, 2026-11-27), drawn side by side as the builder does.
   Compact and quiet, as Claude's own chat (2026-12-25, Mohsin: "compact cleanliness … more of like
   Claude interface"): one 720px column; the person's words in a soft bubble at the right, Spring's as
   plain text with no picture beside them — its mark sits under the last answer —; the box has Attach at
   its left, Voice and Send at its right, one line high until it's typed in; the head is the chat's name
   without a line, a ⋯ with Available Everywhere and Clear Memory, and × (Exit Spring); tables and
   figures in one light frame each. It covers an open record too; opening a record from it leaves it.
   Spring Everywhere (2026-12-04, springEverywhere.jsx): the header's Spring icon opens Spring full
   screen on a new chat; the full screen's ⋯ has Available Everywhere (the person's own switch)
   and Clear Memory; a chat begun from the floating field keeps the screen it
   started on (`context`, shown after its title), and its follow-ups here are answered from it. */

let SPRING_HOST = null;   // the mounted SpringHost's open(start, chatId)
let SPRING_OPEN_NOW = false;   // Spring full screen is open (SpringHost; the floating field hides meanwhile)
const openSpring = (text, files) => { if(SPRING_HOST) SPRING_HOST({text, files:files || []}); };
const openSpringChat = (id) => { if(SPRING_HOST) SPRING_HOST(null, id); };
const springNewId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const springChatsOf = (data, userId) => ((data && data.springChats) || []).filter(c => c.userId === userId).sort((a, b) => b.updatedAt - a.updatedAt);
const springTitle = (text) => { const t = String(text || '').replace(/\s+/g, ' ').trim(); return t.length > 48 ? `${t.slice(0, 46).trimEnd()}…` : t || 'New chat'; };
const springFileSize = (n) => n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
// A chat saved — `fn(chat | null)` → the chat (a new one goes first). Chats are the branch's settings data.
const springSaveChat = (hub, id, fn) => hub.setData(d => { const list = d.springChats || [];
  return {...d, springChats: list.some(c => c.id === id) ? list.map(c => c.id === id ? fn(c) : c) : [fn(null), ...list]}; });
/* A message sent in a chat (`chatId`, else a new chat titled by it, with `extra` on it — the screen
   it started on): saved, then, after a short thinking moment, Spring's reply (`reply(text)` →
   {text, block, patch — what the chat keeps}); `onDone(chatId)` once it's in. → the chat's id (null: nothing to send). */
const springSendIn = (hub, me, chatId, body, attached, {reply = springReply, extra = null, onDone} = {}) => {
  const t = String(body || '').trim(), files = attached || [];
  if(!t && !files.length) return null;
  const id = chatId || springNewId('sc'), now = Date.now();
  const msg = {id:springNewId('sm'), role:'user', text:t, files, at:now};
  springSaveChat(hub, id, (c) => c ? {...c, updatedAt:now, messages:[...c.messages, msg]}
    : {id, userId:me.id, title:springTitle(t || (files[0] || {}).name), createdAt:now, updatedAt:now, ...(extra || {}), messages:[msg]});
  setTimeout(() => { const r = reply(t) || {}, m = {id:springNewId('sm'), role:'spring', text:r.text || '', files:[], at:Date.now(), ...(r.block ? {block:r.block} : {})};
    springSaveChat(hub, id, (c) => ({...c, ...(r.patch || {}), updatedAt:m.at, messages:[...((c && c.messages) || []), m]})); if(onDone) onDone(id); }, 900);
  return id;
};

/* Voice: speech typed into a textarea while on (Web Speech API). → {on, toggle} */
function useSpringVoice(ref, onText){
  const hub = useRecordHub();
  const [on, setOn] = React.useState(false);
  const rec = React.useRef(null);
  React.useEffect(() => () => { try { rec.current && rec.current.stop(); } catch(e){} }, []);
  const toggle = () => {
    if(rec.current){ try { rec.current.stop(); } catch(e){} return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!SR) return hub && hub.toast("Voice isn't available in this browser");
    const r = new SR(); r.lang = navigator.language || 'en-US'; r.continuous = true; r.interimResults = false;
    r.onresult = (e) => { for(let i = e.resultIndex; i < e.results.length; i++) if(e.results[i].isFinal) onText(e.results[i][0].transcript); };
    r.onerror = (e) => { if(e.error === 'not-allowed' || e.error === 'service-not-allowed') hub && hub.toast('Microphone access is blocked'); };
    r.onend = () => { rec.current = null; setOn(false); };
    try { r.start(); rec.current = r; setOn(true); if(ref.current) ref.current.focus(); } catch(err){ hub && hub.toast("Voice couldn't start"); }
  };
  return {on, toggle};
}
const springAppend = (prev, said) => { const t = String(said || '').trim(); if(!t) return prev; return prev && !/\s$/.test(prev) ? `${prev} ${t}` : `${prev}${t}`; };

/* The composer's controls — Attach at the left, the chips of the files attached, Voice and Send at the right. Shared by
   SpringAsk (dashboard.jsx) and the full screen. `files` / `setFiles`: [{name, size}]. */
const springCtl = {width:32, height:32, borderRadius:9, border:'none', background:'transparent', display:'inline-flex', alignItems:'center', justifyContent:'center', cursor:'pointer', flexShrink:0, padding:0};
// `blue`: the send button in the dashboard's blue (SpringAsk), else black (the full screen).
function SpringControls({voice, files, setFiles, ready, onSend, blue}){
  const input = React.useRef(null);
  return (
    <div onClick={e=>e.stopPropagation()} style={{display:'flex', alignItems:'center', gap:4}}>
      <button type="button" className="hof-press" data-tip="Attach" aria-label="Attach" onClick={()=>input.current.click()} style={springCtl}><Icon name="paperclip" size={17} color={T.gray600}/></button>
      <div style={{flex:1, minWidth:0, display:'flex', flexWrap:'wrap', gap:6}}>
        {files.map((f, i) => (
          <span key={i} style={{display:'inline-flex', alignItems:'center', gap:6, height:26, padding:'0 6px 0 10px', borderRadius:8, background:T.headerBg, border:`1px solid ${T.attioLine}`, fontSize:12.5, color:T.attioText, maxWidth:220}}>
            <Icon name="paperclip" size={11} color={T.gray600}/>
            <span style={{overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{f.name}</span>
            <button type="button" title="Remove" aria-label={`Remove ${f.name}`} onClick={()=>setFiles(fs => fs.filter((_, k) => k !== i))}
              style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:2}}><Icon name="close" size={10} color={T.gray600}/></button>
          </span>
        ))}
      </div>
      <input ref={input} type="file" multiple style={{display:'none'}} onChange={e=>{ const picked = [...(e.target.files || [])].map(f => ({name:f.name, size:f.size})); e.target.value = ''; if(picked.length) setFiles(fs => [...fs, ...picked]); }}/>
      <button type="button" className="hof-press" data-tip={voice.on ? 'Stop Voice' : 'Voice'} aria-label={voice.on ? 'Stop voice' : 'Voice'} aria-pressed={voice.on} onMouseDown={e=>e.preventDefault()} onClick={voice.toggle}
        style={{...springCtl, background: voice.on ? T.red : 'transparent', boxShadow: voice.on ? `0 0 0 4px ${T.red}22` : 'none'}}><Icon name="mic" size={17} color={voice.on ? '#fff' : T.gray600}/></button>
      <button type="button" className="hof-press" data-tip="Send" aria-label="Send" onClick={onSend} disabled={!ready}
        style={{...springCtl, background: ready ? (blue ? DASH_BLUE : T.black) : '#EFF0F2', marginLeft:2, cursor: ready ? 'pointer' : 'default', transition:'background var(--hof-fast) var(--hof-out)'}}>
        <Icon name="arrowUp" size={16} color={ready ? '#fff' : T.gray400}/>
      </button>
    </div>
  );
}

SpringControls.hofKeepSize = true;   // the compact look (look.jsx) leaves Attach, Voice and Send their size
/* Spring's answer (a stand-in for the model): a few words and, where it fits, a CRM piece. → {text, block} */
function springReply(text){
  const q = String(text || '').toLowerCase();
  /* The Lost story (2026-11-24, the product video): why deals are lost — the lost deals and how
     hard they were tried; then a rule keeping deals out of Lost until they've really been tried. */
  if(/(don.?t|do not|stop|never)\b.*\blost\b|\bbefore\b.*\blost\b|\blost\b.*\b(rule|until)\b/.test(q)) return {text:"Here's the workflow. It's off until you turn it on.", block:{kind:'workflow', context:'Deals',
    triggers:[['call', 'Calls Not Answered', 'fewer than 3'], ['envelope', 'Emails Received', 'at least 1'], ['envelope', 'Email Sequence', 'still running']], triggerMode:'any',
    actions:[['lock', 'Block Stage Entry', 'Lost']]}};
  /* Duplicate leads (2026-11-27, the designer's use case): merge while the first owner is active,
     else round-robin — one workflow with an IF and an ELSE IF. */
  if(/\bduplicat/.test(q) && /workflow|merge|round.?robin|owner/.test(q)){
    const dup = ['merge', 'Record Is Duplicated', 'Merge Status is any of “Form Refill”, “Duplicate”'];
    return {text:"Here's the workflow. It's off until you turn it on.", block:{kind:'workflow', context:'Leads', branches:[
      {triggers:[dup, ['user', 'Owner Property', 'First Owner Status is “Activated”']], triggerMode:'all', actions:[['merge', 'Merge Record', 'Lead Owner = First']]},
      {triggers:[dup, ['user', 'Owner Property', 'First Owner Status is any of “Deactivated”, “Pending”']], triggerMode:'all', actions:[['userSwitch', 'Assign Record Owner', 'Within a Team']]}]}};   // Round-Robin is Within a Team since 2026-12-21
  }
  if(/^(please )?(turn|switch) it on\b|^enable it\b/.test(q.trim())) return {text:'Done. It’s on.'};
  if(/\b(why|reason)\b.*\blos(e|ing|t)\b|\blosing\b/.test(q)) return {text:'Most lost deals were dropped early:', block:{kind:'lostPattern'}};
  if(/workflow|automat|trigger/.test(q)) return {text:'I can draft that in the workflow builder. Which record and stage does it start from?'};
  if(/report|source/.test(q)) return {text:'Leads by Source', block:{kind:'leadsBySource'}};
  if(/win|lost|rate/.test(q)) return {text:'Across all deals:', block:{kind:'winLoss'}};
  if(/\blead/.test(q)) return {text:'Your leads not contacted yet:', block:{kind:'leadsToCall'}};
  if(/\bdeal|pipeline/.test(q)) return {text:'Your deals:', block:{kind:'myDeals'}};
  if(/\btask|todo|to-do|overdue/.test(q)) return {text:'Your open tasks:', block:{kind:'tasks', overdue:/overdue/.test(q), team:/team/.test(q)}};
  return {text:'I can build workflows, run reports, and find your leads, deals and tasks.'};
}
/* What Spring answers in a chat: words that ask for a teammate — or a chat already making one — go to
   aiTeammates.jsx; a chat begun from the floating field is answered from its screen; else springReply. */
const springTalk = (chat, files, hub, me) => (t) => springCan('teammates') && ((chat && chat.making) || ((!chat || !chat.context) && teammateWanted(t))) ? teammateMaking(chat && chat.making, t, files)
  : chat && chat.context ? springScreenReply(t, chat.context, hub, me) : springReply(t);
/* What Spring shows in a reply (2026-11-24, Mohsin: "pick the actual UI from the CRM … clean
   chat"): the CRM's own pieces, read live from the records — a workflow as the builder's cards,
   tables as the CRM's tables, KPI tiles as the dashboard's, a deal as its side panel's rows, an
   email draft that opens in the composer. A message's `block` names one: {kind, …}. */
const springMine = (me) => (r) => !!me && (r.owner === me.id || r.owner === me.name);
const springAllTasks = (hub) => Object.entries(hub.activities || {}).flatMap(([object, byRec]) => Object.entries(byRec || {}).flatMap(([id, list]) => (list || []).filter(a => a && a.type === 'task').map(a => ({a, object, id}))));
const springRecord = (hub, object, id) => (hubSeen(hub)[object] || []).find(r => String(r.id) === String(id)) || null;
function SpringTable({columns, rows, empty = 'Nothing here'}){
  const cell = {padding:'8px 14px', fontSize:13, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', borderTop:`1px solid ${T.border}`};
  return (
    <div style={{border:`1px solid ${T.border}`, borderRadius:12, background:'#fff', maxWidth:'100%', overflowX:'auto', overflowY:'hidden'}}>
      <table style={{borderCollapse:'collapse', width:'100%', minWidth:420}}>
        <thead><tr>{columns.map(c => <th key={c.key} style={{textAlign: c.num ? 'right' : 'left', padding:'9px 14px', fontSize:12, fontWeight:400, color:T.attioMuted, whiteSpace:'nowrap'}}>{c.label}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((r, i) => <tr key={i}>{columns.map(c => <td key={c.key} style={{...cell, textAlign: c.num ? 'right' : 'left', fontVariantNumeric: c.num ? 'tabular-nums' : undefined}}>{r[c.key] == null || r[c.key] === '' ? '—' : r[c.key]}</td>)}</tr>)
          : <tr><td colSpan={columns.length} style={{...cell, color:T.attioMuted}}>{empty}</td></tr>}</tbody>
      </table>
    </div>
  );
}
// A few figures, side by side in one frame: [[label, value]].
const SpringFigures = ({items}) => (
  <div style={{display:'flex', border:`1px solid ${T.border}`, borderRadius:12, background:'#fff'}}>
    {items.map(([label, value], i) => <div key={label} style={{flex:'1 1 0', minWidth:0, padding:'12px 14px', borderLeft: i ? `1px solid ${T.border}` : 'none'}}>
      <div style={{fontSize:12, color:T.attioMuted}}>{label}</div><div style={{fontSize:20, fontWeight:600, color:T.attioText, marginTop:4, fontVariantNumeric:'tabular-nums'}}>{value}</div></div>)}
  </div>
);
const springName = (object, r) => <span style={{display:'inline-flex', alignItems:'center', gap:8, minWidth:0}}><RecordAvatar name={r.name} photo={r.photo} size={22}/><HubRecordLink object={object} id={r.id} name={r.name}/></span>;
/* A workflow's IF and ELSE IFs as the builder lays them out (workflows.jsx): under CONTEXT a rail
   with a drop to each branch (landing beside each tab on its card's top edge), every card hugging
   its content, every tab on one top (an ELSE IF's "Checked when …" is its tab's tooltip), the n-th
   triggers of branches that both have one level (measured), Run when under the triggers, THEN ·
   ACTION starting level below the tallest trigger card, each connector filling its column's gap.
   Read-only. */
function SpringWorkflowBranches({branches}){
  const n = branches.length, W = WORKFLOW_CARD_W, G = WORKFLOW_BRANCH_GAP, spanW = n * W + (n - 1) * G, at = (x) => x + Math.round(W * .65);
  const ctxX = at((spanW - W) / 2), drops = branches.map((_, k) => at(k * (W + G))), railY = WORKFLOW_BRANCH_RAIL / 2;
  const line = {position:'absolute', background:T.borderStrong};
  const inner = React.useRef({}), [rowH, setRowH] = React.useState([]);
  React.useLayoutEffect(() => {
    const max = [];
    Object.entries(inner.current).forEach(([k, el]) => { if(!el || !el.isConnected) return; const i = Number(k.split(':')[1]); max[i] = Math.max(max[i] || 0, Math.ceil(el.getBoundingClientRect().height)); });
    const next = Array.from(max, x => x || 0);
    if(JSON.stringify(next) !== JSON.stringify(rowH)) setRowH(next);
  });
  return (
    <div style={{display:'grid', gridTemplateColumns:`repeat(${n}, ${W}px)`, columnGap:G}}>
      <div aria-hidden="true" style={{gridColumn:`1 / span ${n}`, gridRow:1, position:'relative', height:WORKFLOW_BRANCH_RAIL}}>
        <div style={{...line, left:ctxX, top:0, width:1.5, height:railY}}/>
        <div style={{...line, left:Math.min(ctxX, ...drops), top:railY, width:Math.max(ctxX, ...drops) - Math.min(ctxX, ...drops) + 1.5, height:1.5}}/>
        {drops.map((x, k) => <div key={k} style={{...line, left:x, top:railY, width:1.5, height:WORKFLOW_BRANCH_RAIL - railY + WORKFLOW_TAB_H}}/>)}
      </div>
      {branches.map((x, k) => {
        const trigs = x.triggers || [], match = x.triggerMode === 'any' ? 'any' : 'all';
        return (
          <React.Fragment key={k}>
            <div style={{gridColumn:k + 1, gridRow:2, display:'flex', flexDirection:'column'}}>
              <WorkflowCard tab={`${k ? 'ELSE IF' : 'IF'} · TRIGGER`} icon="workflows" accent
                tabTitle={k === 0 ? undefined : k === 1 ? 'Checked when the IF didn’t hold' : 'Checked when the ones before didn’t hold'}>
                {trigs.map((t, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <span style={{alignSelf:'center', fontSize:11, fontWeight:600, letterSpacing:.4, color:T.attioMuted}}>{match === 'any' ? 'OR' : 'AND'}</span>}
                    <div style={{border:`1.5px solid ${T.border}`, borderRadius:10, padding:'8px 10px', background:'#fff', ...(rowH[i] ? {minHeight:rowH[i] + WORKFLOW_ROW_PAD} : {})}}>
                      <div ref={el => { inner.current[`${k}:${i}`] = el; }}>{blockLine(t[0], t[1], t[2])}</div>
                    </div>
                  </React.Fragment>
                ))}
                {/* Run when, as the builder shows it read-only: under the triggers. */}
                {trigs.length > 1 && (
                  <div style={{display:'flex', alignItems:'center', gap:8}}>
                    <span style={{flex:1, fontSize:12.5, color:T.gray600}}>Run when</span>
                    <div style={{display:'inline-flex', border:`1px solid ${T.borderStrong}`, borderRadius:8, overflow:'hidden', background:'#fff'}} role="radiogroup" aria-label="Run when">
                      {[['all', 'All'], ['any', 'Any']].map(([m, l]) => (
                        <span key={m} role="radio" aria-checked={match === m} style={{padding:'4px 12px', fontSize:12, fontWeight:600,
                          background: match === m ? T.attioBlue : 'transparent', color: match === m ? '#fff' : T.gray600}}>{l}</span>
                      ))}
                    </div>
                  </div>
                )}
              </WorkflowCard>
              <div aria-hidden="true" style={{flex:1, minHeight:WORKFLOW_LINK_GAP, position:'relative'}}>
                <div style={{...line, left:Math.round(W * .65), top:0, bottom:-WORKFLOW_TAB_H, width:1.5}}/>
              </div>
            </div>
            <div style={{gridColumn:k + 1, gridRow:3, alignSelf:'start'}}>
              <WorkflowCard tab="THEN · ACTION" icon="listBullets">
                {(x.actions || []).map((a, i) => <div key={i} style={{border:`1.5px solid ${T.border}`, borderRadius:10, padding:'8px 10px', background:'#fff'}}>{blockLine(a[0], a[1], a[2])}</div>)}
              </WorkflowCard>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
function SpringBlock({b, hub, me, m}){
  if(!b) return null;
  if(/^teammate/.test(b.kind)) return <TeammateBlock b={b} hub={hub} me={me} m={m}/>;   // aiTeammates.jsx
  /* A workflow: CONTEXT, then TRIGGER and ACTION — or, with `branches` ([{triggers, triggerMode,
     actions}], 2026-11-27), the IF and its ELSE IFs side by side, as the builder shows them. */
  if(b.kind === 'workflow'){
    const trigCard = (x, tab) => <WorkflowCard tab={tab} icon="workflows" accent>{x.triggers
      ? <div style={{display:'flex', flexDirection:'column', gap:10}}>
          {x.triggers.map((t, i) => <React.Fragment key={i}>{i > 0 && <div style={{fontSize:11, fontWeight:600, color:T.attioMuted, letterSpacing:.4}}>{x.triggerMode === 'any' ? 'OR' : 'AND'}</div>}{blockLine(t[0], t[1], t[2])}</React.Fragment>)}
        </div>
      : blockLine(x.trigger[0], x.trigger[1], x.trigger[2])}</WorkflowCard>;
    const actCard = (x, tab) => <WorkflowCard tab={tab} icon="listBullets">{(x.actions || []).map((a, i) => <React.Fragment key={i}>{blockLine(a[0], a[1], a[2])}</React.Fragment>)}</WorkflowCard>;
    const many = Array.isArray(b.branches) && b.branches.length > 0;
    return (
      <div style={{...WORKFLOW_CANVAS, border:`1px solid ${T.border}`, borderRadius:12, padding:'20px 16px', display:'flex', flexDirection:'column', alignItems:'center', overflowX:'auto'}}>
        <WorkflowCard tab="CONTEXT" icon="cube"><span style={{fontSize:12.5, fontWeight:500, color:T.attioText}}><span style={{fontWeight:600}}>{branchLabel(ACTIVE_CRM.name, 'CRM')}</span> → {b.context}</span></WorkflowCard>
        {many ? <SpringWorkflowBranches branches={b.branches}/> : <><WorkflowConnector/>{trigCard(b, 'TRIGGER')}<WorkflowConnector/>{actCard(b, 'ACTION')}</>}
      </div>);
  }
  if(b.kind === 'winLoss'){ const pls = hub.data.pipelines || [];
    const typeOf = (d) => { const pl = pls.find(p => p.id === d.pipeline), st = pl && (pl.stages || []).find(x => x.id === d.stage); return stageTypeOf(st); };
    const deals = hubSeen(hub).deals || [], won = deals.filter(d => typeOf(d) === 'won').length, lost = deals.filter(d => typeOf(d) === 'lost').length;
    return <SpringFigures items={[['Deals Won', won], ['Deals Lost', lost], ['Win Rate', won + lost ? `${Math.round(won / (won + lost) * 100)}%` : '—']]}/>; }
  /* Lost deals and how hard each was tried (2026-11-24): tiles — Deals Lost, lost with fewer than 3
     unanswered calls, lost with no reply — then the latest lost deals with their unanswered calls, emails
     received and whether a sequence ran (the deal's own activity and its leads'). */
  if(b.kind === 'lostPattern'){ const pls = hub.data.pipelines || [];
    const lostOf = (d) => { const pl = pls.find(p => p.id === d.pipeline), st = pl && (pl.stages || []).find(x => x.id === d.stage); return stageTypeOf(st) === 'lost'; };
    const actsOf = (d) => [...((hub.activities.deals || {})[d.id] || []), ...contactIdsOf(d).flatMap(c => (hub.activities.contacts || {})[c] || [])];
    const lost = (hubSeen(hub).deals || []).filter(lostOf).map(d => { const acts = actsOf(d);
      return {d, calls:acts.filter(a => a.type === 'call' && !callReached(a)).length, received:acts.filter(a => a.type === 'email' && a.direction === 'received').length, seq:acts.some(a => a.sequenceId)}; });
    const early = lost.filter(x => x.calls < 3).length, noReply = lost.filter(x => !x.received).length;
    const pct = (n) => lost.length ? `${Math.round(n / lost.length * 100)}%` : '—';
    return <div style={{display:'flex', flexDirection:'column', gap:10}}>
      <SpringFigures items={[['Deals Lost', lost.length], ['Under 3 Unanswered Calls', pct(early)], ['No Reply Received', pct(noReply)]]}/>
      <SpringTable columns={[{key:'name', label:'Deal'}, {key:'calls', label:'Unanswered Calls', num:true}, {key:'received', label:'Emails Received', num:true}, {key:'seq', label:'Sequence'}]}
        rows={lost.sort((x, y) => x.calls - y.calls).slice(0, 5).map(x => ({name:springName('deals', x.d), calls:x.calls, received:x.received, seq:x.seq ? 'Yes' : 'No'}))}/>
    </div>; }
  if(b.kind === 'leadsBySource'){ const custs = hubSeen(hub).customers || [], leads = hubSeen(hub).contacts || [];
    const by = new Map(); leads.forEach(r => { const k = r.source || 'Unknown'; by.set(k, [...(by.get(k) || []), r]); });
    const rows = [...by].map(([src, list]) => { const won = list.filter(r => custs.some(c => contactIdsOf(c).some(id => String(id) === String(r.id)))).length;
      return {src, n:list.length, won, rate:`${list.length ? Math.round(won / list.length * 100) : 0}%`}; }).sort((x, y) => y.n - x.n);
    return <SpringTable columns={[{key:'src', label:'Lead Source'}, {key:'n', label:'Leads', num:true}, {key:'won', label:'Became Customers', num:true}, {key:'rate', label:'Conversion', num:true}]} rows={rows}/>; }
  if(b.kind === 'leadsToCall'){ const leads = (hubSeen(hub).contacts || []).filter(springMine(me)).filter(r => !r.lastContacted).slice(0, 5);
    return <SpringTable empty="Every lead has been contacted" columns={[{key:'name', label:'Lead'}, {key:'source', label:'Lead Source'}, {key:'country', label:'Country'}, {key:'type', label:'Type of Lead'}]}
      rows={leads.map(r => ({name:springName('contacts', r), source:r.source, country:r.country, type:r.contactType}))}/>; }
  if(b.kind === 'myDeals'){ const deals = (hubSeen(hub).deals || []).filter(springMine(me)).slice(0, 6);
    return <SpringTable empty="No deals" columns={[{key:'name', label:'Deal'}, {key:'stage', label:'Deal Stage'}, {key:'amount', label:'Amount', num:true}]}
      rows={deals.map(d => ({name:springName('deals', d), stage:stageLabelOf(hub.data, d.pipeline, d.stage), amount: d.amount ? moneyText(d.amount, d.currency) : ''}))}/>; }
  if(b.kind === 'tasks'){ const users = hub.data.users || [], meUser = users.find(u => u.id === (me && me.id)), team = meUser && meUser.teamId ? users.filter(u => u.teamId === meUser.teamId).map(u => u.name) : [me && me.name];
    const list = springAllTasks(hub).filter(e => isTaskOpen(e.a) && (b.team ? team.includes(e.a.assignee) : e.a.assignee === (me && me.name)) && (!b.overdue || isOverdue(e.a))).slice(0, 6);
    return <SpringTable empty="No tasks" columns={[{key:'task', label:'Task'}, {key:'rec', label:'Record'}, {key:'who', label:'Assigned To'}, {key:'due', label:'Due Date'}]}
      rows={list.map(e => { const r = springRecord(hub, e.object, e.id); return {task:e.a.title || 'Task', rec: r ? <HubRecordLink object={e.object} id={r.id} name={r.name}/> : '', who:e.a.assignee,
        due: e.a.due ? <span style={{color: isOverdue(e.a) ? T.red : T.attioText}}>{fmtTaskDue(e.a)}</span> : ''}; })}/>; }
  if(b.kind === 'deal'){ const d = springRecord(hub, 'deals', b.id); if(!d) return null;
    const row = (label, value) => <div style={{display:'flex', alignItems:'baseline', gap:12, padding:'7px 0', borderTop:`1px solid ${T.attioLine}`}}><span style={{width:130, flexShrink:0, fontSize:12.5, color:T.attioMuted}}>{label}</span><span style={{fontSize:13, color:T.attioText, minWidth:0}}>{value || '—'}</span></div>;
    return <div style={{border:`1px solid ${T.border}`, borderRadius:12, padding:'12px 14px 6px', background:'#fff', maxWidth:460}}>
      <div style={{paddingBottom:10}}>{springName('deals', d)}</div>
      {row('Deal Stage', stageLabelOf(hub.data, d.pipeline, d.stage))}{row('Deal Amount', d.amount ? moneyText(d.amount, d.currency) : '')}{row('Deal Owner', userLabel(d.owner))}{row('Expected Close Date', d.closeDate ? fmtActDate(new Date(d.closeDate)) : '')}
    </div>; }
  if(b.kind === 'email'){ const r = springRecord(hub, b.object, b.id); if(!r) return null; const first = String(r.name || '').split(' ')[0];
    const subject = 'Your quotation', body = `<p>Hi ${first},</p><p>Checking that the quotation reached you. Happy to walk you through it on a short call this week.</p>`;
    return <div style={{border:`1px solid ${T.border}`, borderRadius:12, background:'#fff', maxWidth:560, overflow:'hidden'}}>
      <div style={{padding:'10px 14px', borderBottom:`1px solid ${T.attioLine}`, fontSize:13, color:T.attioText, display:'flex', gap:8}}><span style={{color:T.attioMuted}}>To</span><HubRecordLink object={b.object} id={r.id} name={r.name}/></div>
      <div style={{padding:'10px 14px', borderBottom:`1px solid ${T.attioLine}`, fontSize:13, color:T.attioText, display:'flex', gap:8}}><span style={{color:T.attioMuted}}>Subject</span>{subject}</div>
      <div style={{padding:'12px 14px', fontSize:13.5, lineHeight:1.6, color:T.attioText}} dangerouslySetInnerHTML={{__html:body}}/>
      <div style={{padding:'10px 14px', borderTop:`1px solid ${T.attioLine}`, display:'flex', justifyContent:'flex-end'}}><StSecondary label="Open in Composer" onClick={()=>hub.composeEmail({object:b.object, id:r.id, draft:{subject, body}})}/></div>
    </div>; }
  /* Spring Everywhere (2026-12-04, springEverywhere.jsx). What a list on screen holds, grouped
     (kept as it was asked: {groupLabel, noun, groups:[[name, count]]}). */
  if(b.kind === 'screenList') return <SpringTable columns={[{key:'g', label:b.groupLabel || 'Group'}, {key:'n', label:b.noun || 'Records', num:true}]}
    rows={(b.groups || []).map(([g, n]) => ({g, n:Number(n).toLocaleString('en-US')}))}/>;
  // The record on screen, as its side panel's rows (read live).
  if(b.kind === 'screenRecord'){ const r = springRecord(hub, b.object, b.id); if(!r) return null;
    const row = (label, value) => <div style={{display:'flex', alignItems:'baseline', gap:12, padding:'7px 0', borderTop:`1px solid ${T.attioLine}`}}><span style={{width:130, flexShrink:0, fontSize:12.5, color:T.attioMuted}}>{label}</span><span style={{fontSize:13, color:T.attioText, minWidth:0, overflowWrap:'anywhere'}}>{value || '—'}</span></div>;
    const noun = typeSingular(b.object, 'Record'), stage = b.object === 'contacts' ? r.contactType : stageLabelOf(hub.data, r.pipeline, r.stage);
    return <div style={{border:`1px solid ${T.border}`, borderRadius:12, padding:'12px 14px 6px', background:'#fff', maxWidth:460}}>
      <div style={{paddingBottom:10}}>{springName(b.object, r)}</div>
      {row(b.object === 'contacts' ? 'Type of Lead' : `${noun} Stage`, stage)}{row(`${noun} Owner`, userLabel(r.owner))}{row('Email', r.email)}{row('Phone Number', r.phone)}
    </div>; }
  // What the person did: where they went and what they recorded, newest first ({rows:[{at, what}]}).
  if(b.kind === 'trail') return <SpringTable empty="Nothing yet" columns={[{key:'when', label:'When'}, {key:'what', label:'What'}]}
    rows={(b.rows || []).map(x => ({when:fmtActStamp(new Date(x.at)), what:x.what}))}/>;
  return null;
}
/* A Spring reply that has just arrived (motion, 2026-12-04): its words write themselves in — about
   30 ms a word, never more than 0.6 s in all — then its CRM piece rises in. One from before shows whole. */
function SpringReply({m, fresh, hub, me}){
  const tokens = React.useMemo(() => String(m.text || '').split(/(\s+)/), [m.text]);
  const total = tokens.filter(w => w.trim()).length, live = fresh && !reduceMotion();
  const [n, setN] = React.useState(live ? 0 : total), [blockIn, setBlockIn] = React.useState(!live);
  React.useEffect(() => {
    if(n >= total){ if(!blockIn){ const t = setTimeout(() => setBlockIn(true), 60); return () => clearTimeout(t); } return; }
    const t = setTimeout(() => setN(x => x + 1), Math.min(30, 600 / Math.max(1, total))); return () => clearTimeout(t);
  }, [n, total, blockIn]);
  let seen = 0; const text = n >= total ? m.text : tokens.filter(w => { if(!w.trim()) return seen < n; seen++; return seen <= n; }).join('');
  return <>
    {m.text && <div style={{fontSize:14, lineHeight:1.65, color:T.attioText, whiteSpace:'pre-wrap', overflowWrap:'anywhere'}}>{text}</div>}
    {m.block && blockIn && <div className={live ? 'hof-rise-in' : undefined}><SpringBlock b={m.block} hub={hub} me={me} m={m}/></div>}
  </>;
}
// What is being done, one line after the other, with the sheen over it.
function SpringSteps({steps}){
  const [i, setI] = React.useState(0);
  React.useEffect(() => { if(i >= steps.length - 1) return; const t = setTimeout(() => setI(x => x + 1), TEAMMATE_STEP_MS); return () => clearTimeout(t); }, [i, steps.length]);
  return <span key={i} className="hof-text-shimmer" style={{fontSize:14, lineHeight:1.65}}>{steps[i]}</span>;
}
/* Under the last answer: Copy, Good Answer, Poor Answer (a second click takes the thumb back). */
function SpringAnswerActions({m, hub, onRate}){
  const [copied, flash] = useBriefFlag();
  const rate = (v) => onRate(m.id, m.rate === v ? null : v);
  const copy = () => { const p = navigator.clipboard && navigator.clipboard.writeText(m.text); if(p) p.then(flash, () => hub.toast("Couldn't copy")); };
  const btn = (tip, icon, onClick, on) => <button type="button" className="hof-press" data-tip={tip} aria-label={tip} aria-pressed={on} onClick={onClick}
    style={{width:28, height:28, border:'none', borderRadius:8, background: on ? '#ECEDF0' : 'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0}}><Icon name={icon} size={16} color={on ? T.attioText : T.gray600}/></button>;
  return <div style={{display:'flex', gap:4, marginLeft:-6}}>{btn(copied ? 'Copied' : 'Copy', copied ? 'check' : 'copy', copy)}
    {onRate && <>{btn('Good Answer', 'thumbsUp', () => rate('up'), m.rate === 'up')}{btn('Poor Answer', 'thumbsDown', () => rate('down'), m.rate === 'down')}</>}</div>;
}
/* A conversation's messages — the person's in a soft bubble at the right, Spring's as plain text, its
   mark under the last one — and, while `thinking`, the mark beside "Reading…" with an orange sheen
   passing over it (2026-12-04; it was three bouncing dots). The full screen's and the floating field's panel. */
function SpringMessages({messages, thinking, hub, me, chatId, mate, busy, onRate}){
  const rate = onRate || (chatId ? (id, v) => springSaveChat(hub, chatId, c => ({...c, messages:c.messages.map(x => x.id === id ? {...x, rate:v} : x)})) : null);
  // The replies already there when the conversation opened show whole; the ones arriving write themselves in.
  const known = React.useRef(null);
  if(!known.current) known.current = new Set((messages || []).map(m => m.id));
  const last = (messages || [])[(messages || []).length - 1];
  const mark = mate ? <TeammateFace look={mate.look} size={28}/> : <SpringMark w={22}/>;
  return <>
    {(messages || []).map(m => m.role === 'user' ? (
      <div key={m.id} style={{alignSelf:'flex-end', maxWidth:'80%', display:'flex', flexDirection:'column', alignItems:'flex-end', gap:6}}>
        {m.text && <div style={{background:'#F3F4F6', borderRadius:16, padding:'8px 14px', fontSize:14, lineHeight:1.55, color:T.attioText, whiteSpace:'pre-wrap', overflowWrap:'anywhere'}}>{m.text}</div>}
        {(m.files || []).length > 0 && <div style={{display:'flex', flexWrap:'wrap', gap:6, justifyContent:'flex-end'}}>{m.files.map((f, i) => (
          <span key={i} style={{display:'inline-flex', alignItems:'center', gap:6, height:26, padding:'0 10px', borderRadius:8, background:'#fff', border:`1px solid ${T.attioLine}`, fontSize:12.5, color:T.attioText}}>
            <Icon name="paperclip" size={11} color={T.gray600}/>{f.name}<span style={{color:T.attioMuted}}>{springFileSize(f.size || 0)}</span></span>))}</div>}
      </div>
    ) : (
      <div key={m.id} style={{width:'100%', minWidth:0, display:'flex', flexDirection:'column', gap:12}}>
        <SpringReply m={m} fresh={!known.current.has(m.id)} hub={hub} me={me}/>
        {m === last && !thinking && <>{m.text && !/^teammate(Choices|New)$/.test((m.block || {}).kind || '') && <SpringAnswerActions m={m} hub={hub} onRate={rate}/>}{mark}</>}
      </div>
    ))}
    {thinking && (
      <div role="status" aria-label={mate ? `${mate.name} is working` : 'Spring is thinking'} style={{display:'flex', gap:10, alignItems:'center'}}>
        {mark}<SpringSteps key={busy ? busy.id : 's'} steps={busy ? busy.steps : ['Reading…']}/>
      </div>
    )}
  </>;
}
/* Sample chats (2026-11-24), once per person in the sample CRM — workflows, reports, leads, a
   deal, an email, tasks. Short words; the answer is the CRM piece (SpringBlock). */
const sampleSpringChats = (hub, me) => {
  const mine = springMine(me), deal = (hubSeen(hub).deals || []).find(mine) || (hubSeen(hub).deals || [])[0];
  const quoted = (hub.quotes || []).find(q => q.object === 'deals' && q.status === 'sent'), qDeal = quoted && springRecord(hub, 'deals', quoted.recordId) || deal;
  return [
    ['Auto-assign new Meta leads', 2, [['user', 'Create a workflow that gives new Meta leads to the sales team, round robin.'],
      ['spring', "Here's the workflow. It's off until you turn it on.", {kind:'workflow', context:'Leads', trigger:['forms', 'Form Submitted', 'Meta Lead Ad'],
        actions:[['userSwitch', 'Assign Record Owner', 'Within a Team · Sales Team'], ['tasks', 'Create Task', 'Call · due in 1 hour']]}],
      ['user', 'Turn it on.'], ['spring', 'Done.']]],
    ['Win rate', 5, [['user', "What's our deal win rate?"], ['spring', 'Across all deals:', {kind:'winLoss'}]]],
    ['Leads by source report', 26, [['user', 'Generate a report of leads by source.'], ['spring', 'Leads by Source', {kind:'leadsBySource'}]]],
    ["Leads I haven't called", 49, [['user', "Which of my leads haven't I called?"], ['spring', 'Your leads not contacted yet:', {kind:'leadsToCall'}]]],
    ...(deal ? [[`Where ${deal.name}'s deal stands`, 74, [['user', `Sum up ${deal.name}'s deal.`], ['spring', '', {kind:'deal', id:deal.id}]]]] : []),
    ...(qDeal ? [[`Follow-up email to ${qDeal.name}`, 120, [['user', `Draft a follow-up email to ${qDeal.name} about the quotation.`], ['spring', 'Draft:', {kind:'email', object:'deals', id:qDeal.id}]]]] : []),
    ['Overdue tasks on my team', 170, [['user', 'Show overdue tasks on my team.'], ['spring', '', {kind:'tasks', team:true, overdue:true}]]],
  ];
};
const withSampleSpringChats = (d, userId, list) => {
  const now = Date.now(), H = 3600000;
  const chats = list.map(([title, hoursAgo, msgs], i) => { const at = now - hoursAgo * H;
    return {id:`sc-sample-${userId}-${i + 1}`, userId, title, pinned:i === 0, createdAt:at, updatedAt:at + msgs.length * 60000,
      messages:msgs.map(([role, text, block], k) => ({id:`sm-sample-${i + 1}-${k + 1}`, role, text, files:[], at:at + k * 60000, ...(block ? {block} : {})}))}; });
  return {...d, springChats:[...(d.springChats || []), ...chats], springSampled:[...(d.springSampled || []), userId]};
};
const SpringListLabel = ({children}) => <div style={{padding:'14px 10px 4px', fontSize:12, color:T.attioMuted}}>{children}</div>;
/* A chat in the list: its title, and its ⋯ menu on hover or while it's open. */
function SpringChatRow({c, on, onOpen, onPin, onRename, onArchive, onDelete, archivedRow}){
  const [h, setH] = React.useState(false);
  const items = [...(archivedRow ? [] : [{label: c.pinned ? 'Unpin Chat' : 'Pin Chat', onClick:onPin}]), {label:'Rename Chat', onClick:onRename},
    {label: archivedRow ? 'Unarchive Chat' : 'Archive Chat', onClick:onArchive}, {label:'Delete Chat', danger:true, onClick:onDelete}];
  return (
    <div data-motion-id={c.id} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)} onClick={onOpen}
      style={{display:'flex', alignItems:'center', gap:6, minHeight:32, padding:'0 2px 0 10px', borderRadius:8, cursor:'pointer', background: on ? '#ECEDF0' : 'transparent'}}>
      <span style={{flex:1, minWidth:0, fontSize:13, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{c.title}</span>
      <span onClick={e=>e.stopPropagation()} style={{display:'flex', flexShrink:0, opacity: h ? 1 : 0, transition:'opacity var(--hof-fast) var(--hof-out)'}}><RowActionsMenu title="Chat Actions" width={170} items={items}/></span>
    </div>
  );
}
/* Search: the list's item, turned into a field; what's typed filters the chats. */
function SpringSearch({value, onChange, onClose}){
  return <div style={{display:'flex', alignItems:'center', gap:8, height:32, padding:'0 4px 0 9px', borderRadius:8, border:`1px solid ${T.borderStrong}`, background:'#fff', boxSizing:'border-box'}}>
    <Icon name="search" size={15} color={T.gray600}/>
    <input autoFocus value={value} onChange={e=>onChange(e.target.value)} onKeyDown={e=>{ if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); onClose(); } }} placeholder="Search Chats" aria-label="Search chats"
      style={{flex:1, minWidth:0, border:'none', outline:'none', background:'transparent', fontFamily:'inherit', fontSize:13, color:T.attioText, padding:0}}/>
    <button type="button" aria-label="Close search" onClick={onClose} style={{width:24, height:24, border:'none', borderRadius:6, background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0, flexShrink:0}}><Icon name="close" size={11} color={T.gray600}/></button>
  </div>;
}
const springFound = (c, q) => { const words = q.toLowerCase().split(/\s+/).filter(Boolean), text = [c.title, ...(c.messages || []).map(m => m.text || '')].join(' ').toLowerCase(); return words.every(w => text.includes(w)); };
function SpringRenameModal({title, onCancel, onSave}){
  const [v, setV] = React.useState(title || ''), ok = !!v.trim();
  return <StModal title="Rename Chat" primary="Save" canSubmit={ok} onCancel={onCancel} onSubmit={()=>ok && onSave(v.trim())}>
    <div><label style={fieldLabel}>Chat Name<Req/></label>
      <input autoFocus value={v} onChange={e=>setV(e.target.value)} onKeyDown={e=>{ if(e.key === 'Enter' && ok) onSave(v.trim()); }} style={fieldInput}/></div>
  </StModal>;
}
/* Spring full screen: chats on the left, the conversation in the middle, Exit Spring at the top right. */
function SpringScreen({start, onExit, chatAt, want, onChat}){
  const hub = useRecordHub();
  const me = (hub.data.users || []).find(u => u.name === CURRENT_USER.name) || {id:CURRENT_USER.name, name:CURRENT_USER.name};
  const chats = springChatsOf(hub.data, me.id);
  // The sample chats, once per person, in the sample CRM.
  React.useEffect(() => { if(ACTIVE_CRM.sample && !(hub.data.springSampled || []).includes(me.id)){ const list = sampleSpringChats(hub, me); hub.setData(d => (d.springSampled || []).includes(me.id) ? d : withSampleSpringChats(d, me.id, list)); } }, [me.id]);
  // Smart Teammates (2026-12-28, aiTeammates.jsx): their place while they're on screen in the conversation's place, else null.
  const mates = springCan('teammates');
  const [mateAt, setMateAt] = React.useState(mates && isTeammatePlace(chatAt) ? chatAt : null);
  const [chatId, setChatIdOnly] = React.useState(chatAt && chatAt !== 'new' && !isTeammatePlace(chatAt) ? chatAt : null);   // `chatAt`: the chat the address opens it on
  const setChatId = (id) => { setMateAt(null); setChatIdOnly(id); };
  const [thinking, setThinking] = React.useState(null);   // the chat Spring is answering
  const [text, setText] = React.useState(''), [files, setFiles] = React.useState([]);
  const box = React.useRef(null), scroller = React.useRef(null);
  const voice = useSpringVoice(box, (said) => setText(t => springAppend(t, said)));
  const chat = chats.find(c => c.id === chatId) || null;
  // The chat on screen goes into the address (SpringHost); Back / Forward to another chat (`want`) opens it.
  React.useEffect(() => { if(onChat) onChat(mateAt || (chat ? chat.id : null)); }, [chat && chat.id, mateAt]);
  React.useEffect(() => { if(!want) return; if(mates && isTeammatePlace(want.id)) setMateAt(want.id); else setChatId(want.id === 'new' || isTeammatePlace(want.id) ? null : want.id); }, [want && want.nonce]);
  const saveChat = (id, fn) => springSaveChat(hub, id, fn);
  // The chat menu's actions.
  const [renaming, setRenaming] = React.useState(null), [deleting, setDeleting] = React.useState(null), [showArchived, setShowArchived] = React.useState(false);
  const [listOpen, setListOpen] = React.useState(true);   // the chats list, collapsed with its button
  const headBtn = (title, icon, onClick, size = 17) => <button type="button" data-tip={title} aria-label={title} onClick={onClick}
    style={{width:32, height:32, flexShrink:0, border:'none', borderRadius:8, background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0}}><Icon name={icon} size={size} color={T.gray600}/></button>;
  const listItem = (icon, label, onClick, on) => <button type="button" aria-current={on ? 'page' : undefined} onClick={onClick}
    style={{width:'100%', height:32, display:'flex', alignItems:'center', gap:8, padding:'0 10px', border:'none', borderRadius:8, background: on ? '#ECEDF0' : 'transparent', cursor:'pointer',
      fontFamily:'inherit', fontSize:13, fontWeight:500, color:T.attioText}}><Icon name={icon} size={15} color={T.attioText}/>{label}</button>;
  const patchChat = (id, patch) => saveChat(id, (c) => ({...c, ...patch}));
  const removeChat = (id) => { hub.setData(d => ({...d, springChats:(d.springChats || []).filter(c => c.id !== id)})); if(chatId === id) setChatId(null); };
  const [query, setQuery] = React.useState(null), looking = !!(query && query.trim());   // Search: null while it isn't open
  const listed = chats.filter(c => !c.mateId && (!looking || springFound(c, query)));
  const pinned = listed.filter(c => c.pinned && !c.archived), recent = listed.filter(c => !c.pinned && !c.archived), archived = listed.filter(c => c.archived);
  const rowOf = (c, more) => <SpringChatRow key={c.id} c={c} on={!mateAt && c.id === chatId} onOpen={()=>setChatId(c.id)}
    onPin={()=>patchChat(c.id, {pinned:!c.pinned})} onRename={()=>setRenaming(c)} onArchive={()=>{ patchChat(c.id, {archived:!c.archived, pinned:false}); if(!c.archived && chatId === c.id) setChatId(null); }}
    onDelete={()=>setDeleting(c)} {...more}/>;
  // Motion (2026-12-04): a new chat fades in at the top, the others glide, a deleted one fades away (motion.jsx useListMotion).
  const chatList = React.useRef(null);
  useListMotion(chatList, [...pinned, ...recent, ...archived].map(c => c.id).join(','));
  const send = (body, attached) => {
    const id = springSendIn(hub, me, chatId, body, attached, {reply:springTalk(chat, attached || [], hub, me), onDone:(cid) => setThinking(x => x === cid ? null : x)});
    if(!id) return;
    setChatId(id); setText(''); setFiles([]); setThinking(id);
  };
  // Opened with a question from a Spring box: a new chat that starts with it.
  const started = React.useRef(false);
  React.useEffect(() => { if(start && !started.current){ started.current = true; send(start.text, start.files); } }, []);
  React.useEffect(() => { const el = scroller.current; if(el) el.scrollTop = el.scrollHeight; }, [chat && chat.id, chat && chat.messages.length, thinking]);
  // What a new message brings after its words (a card, a table) is followed down too, for a moment.
  const lines = React.useRef(null), cameAt = React.useRef(0);
  React.useEffect(() => { cameAt.current = Date.now(); }, [chat && chat.id, chat && chat.messages.length]);
  React.useEffect(() => { if(!lines.current || typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(() => { const el = scroller.current; if(el && Date.now() - cameAt.current < 7000) el.scrollTop = el.scrollHeight; }); o.observe(lines.current); return () => o.disconnect(); }, [chat && chat.id, mateAt]);
  // The box grows with what's typed, up to 180px, and shrinks back when it's sent (whichever composer shows).
  React.useEffect(() => { const el = box.current; if(el){ el.style.height = 'auto'; el.style.height = Math.min(180, el.scrollHeight) + 'px'; } }, [text, chatId, mateAt]);
  useEscapeClose(onExit);
  const ready = !!text.trim() || files.length > 0;
  const composer = (
    <div onClick={()=>box.current && box.current.focus()} data-no-dictation="1" className="hof-ask"
      style={{background:'#fff', borderRadius:20, border:`1px solid ${T.borderStrong}`, boxShadow:'0 4px 20px rgba(16,24,40,.05)', padding:'14px 10px 8px', cursor:'text', display:'flex', flexDirection:'column', gap:6}}>
      <textarea ref={box} rows={1} value={text} onChange={e=>setText(e.target.value)} placeholder="Ask Spring" aria-label="Ask Spring"
        onKeyDown={e=>{ if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); if(ready) send(text, files); } }}
        style={{border:'none', outline:'none', resize:'none', background:'transparent', fontFamily:'inherit', fontSize: LOOK_ON ? 16 : 15, lineHeight:1.5, color:T.attioText, padding:'0 8px', minHeight: chat ? 24 : 48, maxHeight:180, overflowY:'auto'}}/>
      <SpringControls voice={voice} files={files} setFiles={setFiles} ready={ready} onSend={()=>send(text, files)}/>
    </div>
  );
  return (
    <div style={{position:'absolute', left:0, right:0, bottom:0, top:APP_HEADER_H, zIndex:71, background:'#fff', display:'flex', borderTop:`1px solid ${T.border}`}}>
      {/* Chats */}
      {listOpen && <aside style={{width:240, flexShrink:0, borderRight:`1px solid ${T.border}`, background:T.pageBg, display:'flex', flexDirection:'column', minHeight:0}}>
        <div style={{padding:'8px 8px 4px', display:'flex', alignItems:'center', gap:4}}>
          <button type="button" onClick={()=>{ setChatId(null); setText(''); setFiles([]); setTimeout(() => box.current && box.current.focus(), 0); }}
            style={{flex:1, minWidth:0, height:32, display:'flex', alignItems:'center', gap:8, padding:'0 10px', border:'none', borderRadius:8, background:'transparent', cursor:'pointer',
              fontFamily:'inherit', fontSize:13, fontWeight:500, color:T.attioText}}><Icon name="plus" size={15} color={T.attioText}/>New Chat</button>
          {headBtn('Collapse Chats', 'sidebarCollapse', ()=>setListOpen(false))}
        </div>
        <div style={{padding:'0 8px', display:'flex', flexDirection:'column', gap:1}}>
          {query != null ? <SpringSearch value={query} onChange={setQuery} onClose={()=>setQuery(null)}/> : listItem('search', 'Search', ()=>setQuery(''))}
          {mates && listItem('sparkle', 'Smart Teammates', ()=>setMateAt('teammates'), !!mateAt)}
        </div>
        <div ref={chatList} style={{flex:1, minHeight:0, overflowY:'auto', padding:'0 8px 12px', display:'flex', flexDirection:'column', gap:1}}>
          {pinned.length > 0 && <><SpringListLabel>Pinned</SpringListLabel>{pinned.map(c => rowOf(c))}</>}
          {recent.length > 0 && <SpringListLabel>Recents</SpringListLabel>}
          {recent.map(c => rowOf(c))}
          {!pinned.length && !recent.length && !(looking && archived.length) && <div style={{fontSize:12.5, color:T.attioMuted, padding:'14px 10px'}}>{looking ? 'No chats match' : 'No chats yet'}</div>}
          {archived.length > 0 && <>
            <button type="button" onClick={()=>setShowArchived(o => !o)} aria-expanded={showArchived}
              style={{display:'flex', alignItems:'center', gap:6, border:'none', background:'transparent', cursor:'pointer', fontFamily:'inherit', padding:'14px 10px 6px', fontSize:12, color:T.attioMuted}}>
              Archived <Icon name="chevDown" size={T.chevronSize} color={T.attioMuted} style={{transform: showArchived ? 'none' : 'rotate(-90deg)', transition:'transform var(--hof-base) var(--hof-inout)'}}/></button>
            <Collapse open={showArchived || looking} style={{display:'flex', flexDirection:'column', gap:2}}>{archived.map(c => rowOf(c, {archivedRow:true}))}</Collapse>
          </>}
        </div>
      </aside>}
      {mateAt && <TeammatesNav at={mateAt} go={setMateAt}/>}
      {/* The conversation, or Smart Teammates */}
      <section style={{flex:1, minWidth:0, display:'flex', flexDirection:'column', minHeight:0}}>
        <div style={{display:'flex', alignItems:'center', gap:4, height:48, padding: listOpen ? '0 10px 0 20px' : '0 10px 0 8px', flexShrink:0}}>
          {!listOpen && headBtn('Expand Chats', 'sidebarCollapse', ()=>setListOpen(true))}
          {teammateMakingTitle(mateAt) && headBtn('Smart Teammates', 'arrowLeft', ()=>setMateAt('teammates'))}
          <span style={{flex:1, minWidth:0, fontSize:13, fontWeight:500, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{mateAt ? teammateMakingTitle(mateAt) || 'Smart Teammates' : chat ? chat.title : ''}
            {!mateAt && chat && chat.context && chat.context.label && <span style={{fontWeight:400, color:T.attioMuted}}> · {chat.context.label}</span>}</span>
          {!mateAt && springEverywhereAllowed() && <SpringEverywhereControls/>}
          {headBtn('Exit Spring', 'close', onExit, 14)}
        </div>
        {mateAt ? <TeammatesPage at={mateAt} go={setMateAt}/>
        : chat ? <>
          <div ref={scroller} style={{flex:1, minHeight:0, overflowY:'auto', padding:'0 24px'}}>
            <div ref={lines} style={{maxWidth:720, margin:'0 auto', padding:'16px 0 32px', display:'flex', flexDirection:'column', gap:24}}>
              <SpringTalkCtx.Provider value={{last:(chat.messages[chat.messages.length - 1] || {}).id, send:(t)=>send(t, []), making:chat.making, open:(id)=>setMateAt(`teammate.${id}`),
                made:(mid, id)=>{ saveChat(chat.id, c => ({...c, making:null, messages:c.messages.map(x => x.id === mid ? {...x, block:{...x.block, madeId:id}} : x)})); setMateAt(`teammate.${id}`); }}}>
                <SpringMessages key={chat.id} messages={chat.messages} thinking={thinking === chat.id} chatId={chat.id} hub={hub} me={me}/>
              </SpringTalkCtx.Provider>
            </div>
          </div>
          <div style={{flexShrink:0, padding:'0 24px 20px'}}><div style={{maxWidth:744, margin:'0 auto'}}>{composer}</div></div>
        </> : (
          <div style={{flex:1, minHeight:0, overflowY:'auto', display:'flex', alignItems:'center', justifyContent:'center', padding:'24px 24px 120px'}}>
            <div data-hof-askscope="" style={{width:'100%', maxWidth:680, display:'flex', flexDirection:'column', gap:24}}>
              <div style={{display:'flex', alignItems:'center', justifyContent:'center', gap:14}}>
                <SpringMark w={40}/>
                <span style={{fontSize:26, fontWeight:500, letterSpacing:-.4, color:T.attioText}}>{SPRING_HELLO}</span>
              </div>
              {composer}
            </div>
          </div>
        )}
      </section>
      {renaming && <SpringRenameModal title={renaming.title} onCancel={()=>setRenaming(null)} onSave={(title)=>{ patchChat(renaming.id, {title}); setRenaming(null); }}/>}
      {deleting && <StModal title="Delete Chat" primary="Delete Chat" danger onCancel={()=>setDeleting(null)} onSubmit={()=>{ removeChat(deleting.id); setDeleting(null); }}>
        <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{deleting.title} will be deleted. This can't be undone.</div>
      </StModal>}
    </div>
  );
}

/* Mounted once in the CRM's content area (app.jsx): opens Spring when a Spring box sends, closes it
   on Exit Spring or when another page is picked (`page` changes). */
/* In the address (router.jsx, 2026-11-30): ?spring=<chat id> — or "new" — over the page, so a
   reload or Back / Forward opens it again on that chat. */
const springRouteOf = (page) => { const r = routeNow(); return r && r.area === 'crm' && r.page === page && r.spring ? r.spring : null; };
function SpringHost({page}){
  const [open, setOpen] = React.useState(() => { const c = springRouteOf(page); return c ? {key:Date.now(), start:null, chat:c} : null; });   // {key, start, chat?, want?}
  const [chat, setChat] = React.useState(null);   // the chat on screen (SpringScreen)
  // Opened by a Spring box (`start`: its question), the header's Spring icon, or Open in Spring on the floating field (`chatId`).
  React.useEffect(() => { SPRING_HOST = (start, chatId) => setOpen(chatId ? {key:Date.now(), start:null, chat:chatId} : {key:Date.now(), start}); return () => { SPRING_HOST = null; }; }, []);
  const first = React.useRef(true);
  // Another page closes it — unless the address opened that page with Spring on it (Back / Forward).
  React.useEffect(() => { if(first.current){ first.current = false; return; } const c = springRouteOf(page); setOpen(c ? {key:Date.now(), start:null, chat:c} : null); }, [page]);
  // It covers the record it was opened over; another record opened meanwhile (a name in an answer) leaves it, as another page does.
  React.useEffect(() => { if(!open) return;
    const at = () => { const r = routeNow(); return r && r.record ? `${r.page}:${r.record.id}` : ''; }, was = at();
    return ROUTER.watch(() => { const now = at(); if(now && now !== was) setOpen(null); }); }, [!!open]);
  // The CRM navigation folds while Spring is open (nav.jsx CrmSidebar listens).
  React.useEffect(() => { SPRING_OPEN_NOW = !!open && springCan('dashboard'); window.dispatchEvent(new CustomEvent('hof-spring', {detail:{open:SPRING_OPEN_NOW}})); }, [!!open]);
  const value = open ? chat || 'new' : null, prev = React.useRef(undefined);
  React.useEffect(() => {
    // Opening, leaving and picking a chat are places; a new chat's first message isn't one.
    const push = prev.current !== undefined && prev.current !== value && !((prev.current === 'new' && value && !isTeammatePlace(value)) || (/^teammates\.new\./.test(prev.current || '') && /^teammate(s\.new)?\./.test(value || '')) || (/^teammates(\.pick\.|$)/.test(prev.current || '') && /^teammates(\.pick\.|$)/.test(value || '')));
    prev.current = value;
    routePart('spring', value ? {page, value} : null, {push});
  }, [value, page]);
  useRouteApply((r) => { if(r.area !== 'crm' || r.page !== page) return;
    setOpen(o => !r.spring ? null : o ? {...o, want:{id:r.spring, nonce:Date.now()}} : {key:Date.now(), start:null, chat:r.spring}); });
  // Spring full screen is Spring → Dashboard's (its box opens it): not from an address or a saved chat without it (2026-12-01, the audit).
  return open && springCan('dashboard') ? <SpringScreen key={open.key} start={open.start} chatAt={open.chat} want={open.want} onChat={setChat} onExit={()=>setOpen(null)}/> : null;
}

Object.assign(window, {openSpring, openSpringChat, SpringHost, SpringScreen, SpringControls, SpringBlock, SpringMessages, springSaveChat, springSendIn, useSpringVoice, springAppend, springReply, springChatsOf});
