/* HOF Pulse ERP — Spring Everywhere (2026-12-04, Mohsin).

   Spring on every CRM page, watching where the person goes, so a question about "these leads"
   needs no explaining. Each person's own: Spring full screen → Available Everywhere (a switch
   beside Exit Spring; off to start with; `personal[<user id>].springEverywhere`, settings.jsx).
   Edit Permissions → Spring → Spring Everywhere allows it — without it there's no switch and no field.
     · The floating field, at the bottom centre of every CRM page — over side panels too, under
       modals; not over Spring full screen: Spring's mark, "Ask Spring about <what's on screen>"
       (a list's view, a record's name, a page's name), Attach, Voice, Send, and a fold arrow —
       folded, a round Spring button at the same spot (per browser) until it's opened again.
     · An answer opens in a panel just above the field and the conversation goes on there; Open in
       Spring carries it to full screen, × closes it (Escape too). Each conversation is a Spring
       chat (`springChats`), keeping the screen it started on (`context`) — its follow-ups in full
       screen are answered from that screen.
     · What's on screen: the record open in the address (side panel or full page), else what the
       screen itself reports (useSpringScreen — a record list: its view, search, filters and the
       records it lists; a Tools page: its activities), else the page. Only what the person may see.
     · The trail: while the switch is on, each place the person goes — a page, a record, a list's
       view, a search, filters — is kept with them for 7 days (`hof-erp-spring-trail:<branch>:<user>`),
       and what they did is read from their own activity (calls, emails, notes, tasks, stage moves …).
       Clear Memory (beside the switch, asked first) forgets both up to now (`springForgetBefore`);
       chats stay.
   Spring is mocked: springScreenReply answers about the screen ("tell me about these leads") or the
   trail ("what did I do today?") in a few words and a CRM piece (SpringBlock), else springReply. */

const SPRING_TRAIL_DAYS = 7, SPRING_TRAIL_MAX = 400, SPRING_DAY_MS = 86400000;
const SPRING_RECORD_TYPES = ['contacts', 'deals', 'customers'];

// The person's switch, Clear Memory's moment, and whether they may have it.
const springEverywhereAllowed = () => springCan() && springCan('everywhere');
const springMySettings = (data) => personalSettingsOf(data, mySettingsId());
const springEverywhereOn = (data) => !!springMySettings(data).springEverywhere;
const springSetMine = (hub, patch) => { const uid = mySettingsId();
  hub.setData(d => ({...d, personal:{...(d.personal || {}), [uid]:{...((d.personal || {})[uid] || {}), ...patch}}})); };

/* The trail: places the person went, kept with them (DB, as the branch's data is) for 7 days. */
const springTrailKey = () => `hof-erp-spring-trail:${ACTIVE_CRM.id}:${mySettingsId()}`;
const springTrailRead = () => { try { const raw = DB.getItem(springTrailKey()), list = raw ? JSON.parse(raw) : [], since = Date.now() - SPRING_TRAIL_DAYS * SPRING_DAY_MS;
  return (Array.isArray(list) ? list : []).filter(s => s && s.at >= since); } catch(e){ return []; } };
const springTrailAdd = (step) => {
  const list = springTrailRead(), last = list[list.length - 1];
  if(last && last.key === step.key) return;   // still the same place
  try { DB.setItem(springTrailKey(), JSON.stringify([...list, {...step, at:Date.now()}].slice(-SPRING_TRAIL_MAX))); } catch(e){}
};
const springTrailClear = () => { try { DB.removeItem(springTrailKey()); } catch(e){} };

/* What's on screen: each list reports itself with its root element (useSpringScreen); the one on
   screen is the latest whose element is showing (kept-alive pages and hidden tabs aren't). */
const SPRING_SCREEN = (() => {
  const pieces = new Map(), subs = new Set(); let n = 0;
  return {
    put(id, piece){ const was = pieces.get(id); pieces.set(id, {...piece, n: was && was.sig === piece.sig ? was.n : ++n}); if(!was || was.sig !== piece.sig) subs.forEach(f => f()); },
    drop(id){ if(pieces.delete(id)) subs.forEach(f => f()); },
    now(){ let best = null; pieces.forEach(p => { const el = p.ref && p.ref.current; if(!el || !el.isConnected || !el.getClientRects().length) return; if(!best || p.n > best.n) best = p; }); return best; },
    listen(f){ subs.add(f); return () => subs.delete(f); },
  };
})();
/* A screen's report: `ref` its root element; `info` {label, noun, nounPlural?, object?, search,
   filterCount, rows:() => [...]} (a record list) or {…, activityType, items:() => [{act, object, recordId}]} (a Tools page). */
function useSpringScreen(ref, info){
  const id = React.useRef(null); if(!id.current) id.current = springNewId('scr');
  const live = React.useRef(info); live.current = info;
  const sig = `${info.label}|${String(info.search || '').trim()}|${info.filterCount || 0}`;
  React.useEffect(() => { SPRING_SCREEN.put(id.current, {ref, sig, get:() => live.current}); }, [sig]);
  React.useEffect(() => () => SPRING_SCREEN.drop(id.current), []);
}
const springPageLabel = (page) => !page ? 'this page' : SPRING_RECORD_TYPES.includes(page) ? typePlural(page, page) : CRM_NAV_LABELS[page] || (String(page).startsWith('settings') ? 'Settings' : page);
function springScreenNow(hub){
  const r = routeNow() || {};
  if(r.area === 'crm' && r.record && SPRING_RECORD_TYPES.includes(r.page)){
    const rec = (hubSeen(hub)[r.page] || []).find(x => String(x.id) === String(r.record.id));
    if(rec) return {kind:'record', object:r.page, id:rec.id, label:rec.name, noun:typeSingular(r.page, 'record').toLowerCase(), page:r.page};
  }
  const p = SPRING_SCREEN.now();
  if(p){ const i = p.get(); return {...i, kind: i.items ? 'activities' : 'list', page:r.page || null}; }
  return {kind:'page', label:springPageLabel(r.page), page:r.page || null};
}

/* A list in a few numbers → {text, groupLabel, nounPlural, groups:[[name, count]]}: how many, grouped
   by stage (leads: Type of Lead; other lists: their status; Tools pages: outcome, folder, when, type). */
const springGroups = (list, keyOf) => { const m = new Map(); list.forEach(x => { const k = keyOf(x) || '—'; m.set(k, (m.get(k) || 0) + 1); });
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8); };
const springCount = (n, one, many) => `${Number(n).toLocaleString('en-US')} ${n === 1 ? one : many}`;
function springListSummary(hub, ctx){
  if(ctx.items){
    const items = ctx.items(), noun = ctx.noun || 'activity', today = new Date().toDateString();
    const onToday = items.filter(e => new Date(e.act.at).toDateString() === today).length;
    const t = ctx.activityType;
    const groupLabel = {call:'Call Outcome', email:'Folder', meeting:'When', note:'Note Type'}[t] || 'Type';
    const keyOf = (e) => { const a = e.act;
      if(t === 'call') return a.outcome || 'No outcome';
      if(t === 'email') return a.status === 'scheduled' ? 'Scheduled' : a.direction === 'received' ? 'Received' : 'Sent';
      if(t === 'meeting'){ const w = meetingWhen(a); return w.charAt(0).toUpperCase() + w.slice(1); }
      if(t === 'note') return (NOTE_TYPES.find(x => x.id === noteTypeOf(a)) || {}).label || 'General';
      return (ACTIVITY_TYPES[a.type] || {}).label || a.type; };
    return {text:`${springCount(items.length, noun, `${noun}s`)} here${onToday ? `, ${onToday.toLocaleString('en-US')} today` : ''}.`, groupLabel, nounPlural:`${noun.charAt(0).toUpperCase()}${noun.slice(1)}s`, groups:springGroups(items, keyOf)};
  }
  const rows = ctx.rows ? ctx.rows() : [], object = SPRING_RECORD_TYPES.includes(ctx.object) ? ctx.object : null;
  const one = object ? typeSingular(object, 'record').toLowerCase() : ctx.noun || 'record', many = object ? typePlural(object, 'records').toLowerCase() : ctx.nounPlural || `${one}s`;
  const head = `${springCount(rows.length, one, many)} in ${ctx.label}.`;
  const Many = many.charAt(0).toUpperCase() + many.slice(1);
  if(object){
    const byId = new Map((hubSeen(hub)[object] || []).map(r => [String(r.id), r])), recs = rows.map(r => byId.get(String(r.id))).filter(Boolean);
    let extra = '';
    if(object === 'contacts'){ const fresh = recs.filter(r => !r.lastContacted).length; if(fresh) extra = ` ${fresh.toLocaleString('en-US')} ${fresh === 1 ? 'isn’t' : 'aren’t'} contacted yet.`; }
    if(object === 'deals'){ const total = recs.reduce((s, d) => s + toDefaultCurrency(d.amount, d.currency || defaultCurrency()), 0); if(total) extra = ` Worth ${moneyText(total, defaultCurrency())}.`; }
    return {text:head + extra, groupLabel: object === 'contacts' ? 'Type of Lead' : `${typeSingular(object, 'Record')} Stage`, nounPlural:Many,
      groups:springGroups(recs, object === 'contacts' ? (r) => r.contactType : (r) => stageLabelOf(hub.data, r.pipeline, r.stage))};
  }
  const withStatus = rows.some(r => r && r.status);
  return {text:head, groupLabel:'Status', nounPlural:Many, groups: withStatus ? springGroups(rows, (r) => typeof r.status === 'string' ? r.status : '') : []};
}
// The screen as kept on a chat — and as Spring reads it for one question (the list's numbers worked out once).
const springContextOf = (hub, screen) => ({kind:screen.kind, label:screen.label || '', page:screen.page || null, noun:screen.noun || null, object:screen.object || null, id: screen.id != null ? screen.id : null,
  ...(screen.kind === 'list' || screen.kind === 'activities' ? {summary:springListSummary(hub, screen)} : {})});

/* What the person did: the places on their trail and their own activity, since the start of today
   (or the last 7 days), never before Clear Memory. → {text, block} */
const SPRING_TRAIL_ASK = /\b(what (did|have|was) i|where (was|have|did) i|i (did|was doing|looked)|my (day|history|activity|trail)|been (doing|working)|(today|yesterday|this week|recently|earlier|so far)\b.*\b(i|my)\b|history)\b/;
function springTrailReply(q, hub, me){
  const week = /\b(week|days|yesterday|recent)/.test(q), start = new Date(); start.setHours(0, 0, 0, 0);
  const since = Math.max(week ? Date.now() - SPRING_TRAIL_DAYS * SPRING_DAY_MS : start.getTime(), Number(springMySettings(hub.data).springForgetBefore) || 0);
  const seen = hubSeen(hub), names = {};
  SPRING_RECORD_TYPES.forEach(o => (seen[o] || []).forEach(r => { names[`${o}:${r.id}`] = r.name; }));
  const steps = springTrailRead().filter(s => s.at >= since).map(s => ({at:s.at, what:s.label}));
  const mine = SPRING_RECORD_TYPES.flatMap(o => Object.entries((hub.activities || {})[o] || {}).flatMap(([id, list]) => !names[`${o}:${id}`] ? []
    : (list || []).filter(a => a && (a.by === me.name || a.author === me.name) && new Date(a.at).getTime() >= since)
      .map(a => ({at:new Date(a.at).getTime(), what:`${(ACTIVITY_TYPES[a.type] || {}).label || 'Activity'} · ${names[`${o}:${id}`]}`}))));
  const rows = [...steps, ...mine].sort((a, b) => b.at - a.at).slice(0, 12);
  return {text: rows.length ? (week ? 'Your last 7 days:' : 'Your day so far:') : (week ? 'Nothing from the last 7 days yet.' : 'Nothing yet today.'), ...(rows.length ? {block:{kind:'trail', rows}} : {})};
}
// The record on screen: its Smart Summary's sentence and its side panel's rows.
function springRecordReply(hub, ctx){
  const rec = springRecord(hub, ctx.object, ctx.id);
  if(!rec) return {text:'I can’t see that record.'};
  const s = smartSummaryOf(hub, ctx.object, rec, null, (((hub.activities || {})[ctx.object] || {})[rec.id]) || []);
  return {text:(s && s.sentence) || rec.name, block:{kind:'screenRecord', object:ctx.object, id:rec.id}};
}
const SPRING_SCREEN_ASK = /\b(these|this|here|screen|page|them|listed|shown|summari[sz]e|overview|tell me about|how many)\b/;
// Spring's answer, knowing the screen (`ctx`, springContextOf) and the trail.
function springScreenReply(text, ctx, hub, me){
  const q = String(text || '').toLowerCase();
  if(SPRING_TRAIL_ASK.test(q)) return springTrailReply(q, hub, me);
  const c = ctx || {}, noun = String(c.noun || '').toLowerCase();
  const about = SPRING_SCREEN_ASK.test(q) || (noun && q.includes(noun)) || (c.kind === 'record' && c.label && q.includes(String(c.label).toLowerCase().split(' ')[0]));
  if(about && c.kind === 'record') return springRecordReply(hub, c);
  if(about && c.summary) return {text:c.summary.text, ...((c.summary.groups || []).length ? {block:{kind:'screenList', groupLabel:c.summary.groupLabel, noun:c.summary.nounPlural, groups:c.summary.groups}} : {})};
  return springReply(text);
}

/* The trail, recorded while the switch is on: every place the address takes in the CRM (a page, a
   record), and — a moment after it settles — the list on screen's view, search or filters. */
function useSpringTrail(on, hub){
  const live = React.useRef(hub); live.current = hub;
  React.useEffect(() => {
    if(!on) return;
    const place = (r) => {
      if(!r || r.area !== 'crm' || !r.page || r.spring) return;
      if(r.record && SPRING_RECORD_TYPES.includes(r.page)){
        const rec = (hubSeen(live.current)[r.page] || []).find(x => String(x.id) === String(r.record.id));
        if(rec) springTrailAdd({key:`rec:${r.page}:${rec.id}`, kind:'record', label:`Opened ${typeSingular(r.page, 'Record')} · ${rec.name}`});
        return;
      }
      springTrailAdd({key:`page:${r.page}`, kind:'page', label:`Went to ${springPageLabel(r.page)}`});
    };
    place(routeNow());
    const stopRoute = ROUTER.watch(place);
    const settled = () => {
      const p = SPRING_SCREEN.now(); if(!p) return;
      const i = p.get(), q = String(i.search || '').trim(), f = i.filterCount || 0;
      if(q) springTrailAdd({key:`search:${i.label}:${q}`, kind:'search', label:`Searched ${i.label} for “${q}”`});
      else if(f) springTrailAdd({key:`filter:${i.label}:${f}`, kind:'filter', label:`Filtered ${i.label} · ${f} ${f === 1 ? 'filter' : 'filters'}`});
      else springTrailAdd({key:`view:${i.label}`, kind:'view', label:`Looked at ${i.label}`});
    };
    let timer = setTimeout(settled, 1500);   // the list already on screen when the switch goes on
    const stopScreen = SPRING_SCREEN.listen(() => { clearTimeout(timer); timer = setTimeout(settled, 1500); });
    return () => { stopRoute(); stopScreen(); clearTimeout(timer); };
  }, [on]);
}

/* Spring full screen's ⋯, before × (2026-12-25; a switch and a button in its head before): Available
   Everywhere and Clear Memory (asked first). */
function SpringEverywhereControls(){
  const hub = useRecordHub();
  const on = springEverywhereOn(hub.data);
  const [asking, setAsking] = React.useState(false);
  const flip = () => springSetMine(hub, {springEverywhere:!on});
  return <>
    <ActionsMenu title="Spring Settings" width={220} height={88}>
      {(close) => <>
        <div onClick={flip} style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:12, padding:'7px 10px', borderRadius:6, fontSize:13, color:T.attioText, cursor:'pointer', userSelect:'none'}}>
          Available Everywhere<span onClick={e=>e.stopPropagation()} style={{display:'flex'}}><UtToggle on={on} onChange={flip}/></span></div>
        <MenuItem label="Clear Memory" onClick={()=>{ close(); setAsking(true); }}/>
      </>}
    </ActionsMenu>
    {asking && <StModal title="Clear Memory" primary="Clear Memory" danger onCancel={()=>setAsking(false)}
      onSubmit={()=>{ springTrailClear(); springSetMine(hub, {springForgetBefore:Date.now()}); setAsking(false); hub.toast('Spring’s memory is cleared'); }}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>Spring forgets where you’ve been and what you’ve done until now. Your chats stay.</div>
    </StModal>}
  </>;
}

const SPRING_FOLD_KEY = 'hof-erp-spring-folded';
const springFoldedRead = () => { try { return window.localStorage.getItem(SPRING_FOLD_KEY) === '1'; } catch(e){ return false; } };
const springFoldedWrite = (v) => { try { window.localStorage.setItem(SPRING_FOLD_KEY, v ? '1' : '0'); } catch(e){} };

/* The answer panel above the field (motion, 2026-12-04): it grows upward as it opens (240 ms) and
   fades away as it closes. */
function SpringAnswerPanel({chat, thinking, hub, me, onClose, onOpen}){
  const ref = React.useRef(null), scroller = React.useRef(null);
  useExitGhost(ref, [{opacity:1, transform:'translateY(0)'}, {opacity:0, transform:'translateY(8px)'}], 160);
  React.useLayoutEffect(() => { const el = ref.current; if(el) motionAnimate(el, [{height:'0px', opacity:0}, {height:`${el.offsetHeight}px`, opacity:1}], {duration:240, easing:MOTION.out}); }, []);
  React.useEffect(() => { const el = scroller.current; if(el) el.scrollTop = el.scrollHeight; }, [chat.messages.length, thinking]);
  const iconBtn = {width:32, height:32, flexShrink:0, border:'none', borderRadius:8, background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0};
  return (
    <div ref={ref} role="dialog" aria-label="Spring" style={{width:'100%', background:'#fff', border:`1px solid ${T.borderStrong}`, borderRadius:16, boxShadow:'0 12px 40px rgba(16,24,40,.16)', display:'flex', flexDirection:'column', maxHeight:'min(56vh, 520px)', overflow:'hidden'}}>
      <div style={{display:'flex', alignItems:'center', gap:2, padding:'8px 8px 4px 18px', flexShrink:0}}>
        <span style={{flex:1, minWidth:0, fontSize:13, fontWeight:500, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{chat.title}</span>
        <button type="button" data-tip="Open in Spring" aria-label="Open in Spring" onClick={onOpen} style={iconBtn}><Icon name="expand" size={15} color={T.gray600}/></button>
        <button type="button" data-tip="Close" aria-label="Close" onClick={onClose} style={iconBtn}><Icon name="close" size={14} color={T.gray600}/></button>
      </div>
      <div ref={scroller} style={{flex:1, minHeight:0, overflowY:'auto'}}>
        <div style={{padding:'10px 18px 18px', display:'flex', flexDirection:'column', gap:18}}>
          <SpringMessages key={chat.id} messages={chat.messages} thinking={thinking === chat.id} hub={hub} me={me}/>
        </div>
      </div>
    </div>
  );
}
/* The floating field and its answer panel. Mounted once in the CRM's content area (app.jsx).
   Motion (2026-12-04): the field rises in (200 ms); folding shrinks it into the round button and
   unfolding grows it back (200–240 ms); the answer panel grows upward. */
function SpringEverywhere(){
  const hub = useRecordHub();
  const me = (hub.data.users || []).find(u => u.name === CURRENT_USER.name) || {id:CURRENT_USER.name, name:CURRENT_USER.name};
  const on = springEverywhereAllowed() && springEverywhereOn(hub.data);
  useSpringTrail(on, hub);
  const [springOpen, setSpringOpen] = React.useState(() => SPRING_OPEN_NOW);
  React.useEffect(() => { const f = (e) => setSpringOpen(!!(e.detail && e.detail.open)); window.addEventListener('hof-spring', f); return () => window.removeEventListener('hof-spring', f); }, []);
  // The placeholder follows the screen: a new place, or a list's view changing.
  const [, bump] = React.useReducer(x => x + 1, 0);
  React.useEffect(() => { const a = SPRING_SCREEN.listen(bump), b = ROUTER.watch(bump); return () => { a(); b(); }; }, []);
  const [folded, setFolded] = React.useState(springFoldedRead);
  const field = React.useRef(null), unfolding = React.useRef(false);
  const fold = (v) => {
    if(v && field.current && !reduceMotion()){
      const el = field.current; el.style.overflow = 'hidden';
      // Folded once the shrink ends — or a moment after, should the animation be held up (a tab in the background).
      let committed = false; const commit = () => { if(committed) return; committed = true; setFolded(true); springFoldedWrite(true); };
      el.animate([{width:`${el.offsetWidth}px`, borderRadius:'16px'}, {width:'44px', borderRadius:'22px'}], {duration:MOTION.base, easing:MOTION.inout, fill:'forwards'}).onfinish = commit;
      setTimeout(commit, MOTION.base + 160);
      return;
    }
    if(!v) unfolding.current = true;
    setFolded(v); springFoldedWrite(v);
  };
  const [chatId, setChatId] = React.useState(null), [thinking, setThinking] = React.useState(null);
  const [text, setText] = React.useState(''), [files, setFiles] = React.useState([]);
  const box = React.useRef(null);
  const voice = useSpringVoice(box, (said) => setText(t => springAppend(t, said)));
  const chat = chatId ? springChatsOf(hub.data, me.id).find(c => c.id === chatId) || null : null;
  const shown = on && !springOpen;
  useEscapeClose(() => setChatId(null), shown && !!chat);
  /* The box grows with what's typed (up to 120px). Measured at the field's full width only: while it
     unfolds from the round button it's 44px wide, and a measure then made the box tall (fixed
     2026-12-04 — it's measured again once the field is back to its width, and on a window resize). */
  const fit = React.useCallback(() => { const el = box.current; if(!el || unfolding.current || (field.current && field.current.getAnimations && field.current.getAnimations().length)) return;
    el.style.height = 'auto'; el.style.height = Math.min(120, el.scrollHeight) + 'px'; }, []);
  React.useEffect(fit, [text, folded, shown]);
  React.useEffect(() => { window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, [fit]);
  // Unfolding: the field grows back from the round button.
  React.useLayoutEffect(() => {
    if(folded || !unfolding.current || !field.current) return;
    unfolding.current = false;
    const el = field.current; el.style.overflow = 'hidden';
    const a = motionAnimate(el, [{width:'44px', borderRadius:'22px'}, {width:`${el.offsetWidth}px`, borderRadius:'16px'}], {duration:240, easing:MOTION.inout});
    // Back at its width (or a moment after, should the animation be held up): the box measured again.
    let finished = false;
    const done = () => { if(finished) return; finished = true; el.style.overflow = ''; if(a && a.playState === 'running') a.cancel(); fit(); };
    if(a){ a.onfinish = done; a.oncancel = done; setTimeout(done, 400); } else done();
  }, [folded]);
  if(!shown) return null;
  const screen = springScreenNow(hub);
  const ready = !!text.trim() || files.length > 0;
  const send = () => {
    const ctx = springContextOf(hub, springScreenNow(hub));
    const id = springSendIn(hub, me, chat ? chat.id : null, text, files, {reply:(t) => springScreenReply(t, ctx, hub, me), extra:{context:ctx}, onDone:(cid) => setThinking(x => x === cid ? null : x)});
    if(!id) return;
    setChatId(id); setThinking(id); setText(''); setFiles([]);
  };
  const dock = {position:'fixed', left:'50%', bottom:20, transform:'translateX(-50%)', zIndex:80};
  if(folded) return (
    <div data-hof-springdock="" style={dock}>
      <button type="button" className="hof-card-in" title="Ask Spring" aria-label="Ask Spring" onClick={()=>{ fold(false); setTimeout(() => box.current && box.current.focus(), 0); }}
        style={{width:44, height:44, borderRadius:22, padding:0, border:`1px solid ${T.borderStrong}`, background:'#fff', boxShadow:'0 6px 24px rgba(16,24,40,.12)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
        <SpringMark w={22}/>
      </button>
    </div>
  );
  const iconBtn = {width:32, height:32, flexShrink:0, border:'none', borderRadius:8, background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0};
  return (
    <div data-hof-springdock="" data-no-dictation="1" onKeyDown={e=>{ if(e.key === 'Escape' && chat){ e.preventDefault(); setChatId(null); } }}
      style={{...dock, width:'min(640px, calc(100vw - 32px))', display:'flex', flexDirection:'column', alignItems:'center', gap:8}}>
      {chat && <SpringAnswerPanel chat={chat} thinking={thinking} hub={hub} me={me} onClose={()=>setChatId(null)} onOpen={()=>{ const id = chat.id; setChatId(null); openSpringChat(id); }}/>}
      <div ref={field} className={unfolding.current ? 'hof-ask' : 'hof-ask hof-rise-in'} onClick={()=>box.current && box.current.focus()}
        style={{width:'100%', boxSizing:'border-box', background:'#fff', border:`1px solid ${T.borderStrong}`, borderRadius:16, boxShadow:'0 8px 30px rgba(16,24,40,.12)', padding:'8px 8px 8px 14px', display:'flex', flexDirection:'column', gap:6, cursor:'text'}}>
        {files.length > 0 && <div style={{display:'flex', flexWrap:'wrap', gap:6, paddingTop:2}}>{files.map((f, i) => (
          <span key={i} style={{display:'inline-flex', alignItems:'center', gap:6, height:26, padding:'0 6px 0 10px', borderRadius:8, background:T.headerBg, border:`1px solid ${T.attioLine}`, fontSize:12.5, color:T.attioText, maxWidth:220}}>
            <Icon name="paperclip" size={11} color={T.gray600}/><span style={{overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{f.name}</span>
            <button type="button" title="Remove" aria-label={`Remove ${f.name}`} onClick={e=>{ e.stopPropagation(); setFiles(fs => fs.filter((_, k) => k !== i)); }}
              style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:2}}><Icon name="close" size={10} color={T.gray600}/></button>
          </span>))}</div>}
        <div style={{display:'flex', alignItems:'center', gap:10}}>
          <span style={{display:'flex', flexShrink:0}}><SpringMark w={20}/></span>
          <textarea ref={box} rows={1} value={text} onChange={e=>setText(e.target.value)} placeholder={`Ask Spring about ${screen.label || 'this page'}`} aria-label="Ask Spring"
            onKeyDown={e=>{ if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); if(ready) send(); } }}
            style={{flex:1, minWidth:0, border:'none', outline:'none', resize:'none', background:'transparent', fontFamily:'inherit', fontSize:14, lineHeight:1.5, color:T.attioText, minHeight:21, maxHeight:120, overflowY:'auto', padding:'5px 0'}}/>
          <div style={{flexShrink:0}}><SpringControls voice={voice} files={[]} setFiles={setFiles} ready={ready} onSend={send}/></div>
          <button type="button" title="Fold" aria-label="Fold Spring" onClick={e=>{ e.stopPropagation(); fold(true); }} style={iconBtn}><Icon name="chevDown" size={T.chevronSize} color={T.gray600}/></button>
        </div>
      </div>
    </div>
  );
}

SpringEverywhere.hofKeepSize = true;   // the compact look (look.jsx) leaves the floating Spring field its size
Object.assign(window, {SpringEverywhere, SpringEverywhereControls, useSpringScreen, springScreenNow, springScreenReply, springContextOf, springEverywhereAllowed, springEverywhereOn, springTrailRead, springTrailClear});
