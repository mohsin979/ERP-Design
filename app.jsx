/* HOF Pulse ERP — app shell only (Header + Main Screen). No module content yet —
   module requirements will be provided separately.
   The address (2026-11-30, router.jsx): the screen, the CRM branch and page and the People page
   come from the URL's "#/…" route as the app opens (with none, this browser's last one), are
   reported to it as they change, and are brought back by Back / Forward — another CRM branch
   reloads into it; an unknown page gives way to the default. */

/* The ERP's modules — the Organization's (workspaces.jsx). CRM and People have instances; CRM
   opens for anyone with a CRM instance, Setting (the ERP Settings) for the Organization's Super
   Admins (`assignable:false`); the rest aren't built yet. */
const MODULE_TILES = [
  {id:'crm', label:'CRM', icon:'crm', color:'#1869EC'},
  {id:'people', label:'People', icon:'people', color:'#7C3AED'},
  {id:'marketing', label:'Marketing', icon:'marketing', color:'#EC4899'},
  {id:'accounting', label:'Accounting', icon:'accounting', color:'#16A34A'},
  {id:'analytics', label:'Analytics', icon:'analytics', color:'#F59E0B'},
  {id:'academy', label:'Academy', icon:'academy', color:'#0D9488'},
  {id:'complience', label:'Complience', icon:'complience', color:'#DC2626'},
  {id:'setting', label:'Setting', icon:'setting', color:'#64748B', assignable:false},
];
Object.assign(window, {MODULE_TILES});   // ERP Settings → Branches lists the modules (workspaces.jsx)

/* ── Header (ERP and CRM) ─────────────────────────────────────────────────────────────────
   One header pattern in both contexts; only the relevant controls change:
     ERP — the workspace switcher (workspaces.jsx), Search, Time Clock, Notifications, Profile.
     CRM — Search or Ask, Spring (the AI assistant lives in CRM), Time Clock, Notifications, Profile.
   Compact, as Apple's bars are (2026-12-23, Mohsin): 45px with its bottom line, the search at the
   left, in line with the page under it (headerSearch.jsx; the middle was tried and dropped), then icons of one size without boxes (HEADER_ICON) — the Time Clock
   has a ground only while it means something (clocked in, on a break) — and the person's initials
   alone, their name in the menu.
   The profile and work-session state belong to the app, so both headers show the same. */

/* The signed-in person (mocked email sign-in, workspaces.jsx): the session's email; their name
   and role come from the open CRM instance's Users once it has loaded (App). */
const CURRENT_USER = {
  name:'Waleed bin Zaman', email:'waleed.binzaman@hof-global.com',
  orgRole:'CEO', role:'Super Admin', clockIn:'9:00 AM', shift:'9:00 AM–5:00 PM',
};
const SESSION = ORG_REGISTRY.session;
// An invited ERP Admin signing in for the first time accepts the invite (workspaces.jsx).
if(SESSION) acceptErpAdminInvite();
// Sample data only in the CRM instance that has it (Migration); every other instance starts empty.
const SEED = !!ACTIVE_CRM.sample;
const seedList = (f) => SEED ? f() : [];
/* Work session (Time Clock) — a chronological trail of events; the status and the worked time
   are derived from it, so new event kinds slot in without reshaping the widget.
     arrival   {expected:'HH:MM'}  "I'm on my way"
     clockIn / clockOut
     breakStart {kind:'paid'|'unpaid', minutes} / breakEnd
     note      {text}
   Default: not clocked in. Several breaks, notes at any point, and clocking in again after a
   clock-out are all allowed — the trail keeps everything.
   Breaks (2026-11-20) are Paid or Unpaid, each started with the length it's planned for
   (`minutes`); nothing ends by itself. Lunch Break (the paid one): 60 planned minutes a day — one hour or two
   half hours — and its time counts as worked, up to the planned length. Tea / Bio Break (the unpaid one): any
   number, 5 / 10 / 15 / 20 minutes each, an allowance of 20 minutes a day and never more than
   30 — only the lengths that still fit in the 30 are offered; its time isn't worked. The limits
   count the breaks started on the current calendar day (the browser's, as every "today"); the
   session lives in App's state only, so a reload starts an empty trail and a trail holds an
   earlier day only while the page stays open past midnight. A breakStart without a kind (from
   before) is a plain "Break": not worked, counted in neither limit. */
const NEW_WORK_SESSION = () => ({trail:[]});
const tcStatus = (trail) => {
  let st = 'notClockedIn';
  trail.forEach(e => {
    if(e.type === 'clockIn') st = 'clockedIn';
    else if(e.type === 'breakStart') st = 'onBreak';
    else if(e.type === 'breakEnd') st = 'clockedIn';
    else if(e.type === 'clockOut') st = 'clockedOut';
  });
  return st;
};
const TC_MIN = 60000;
const TC_PAID_BREAK_MIN = 60, TC_UNPAID_ALLOWANCE_MIN = 20, TC_UNPAID_CAP_MIN = 30;
const TC_PAID_LENGTHS = [30, 60], TC_UNPAID_LENGTHS = [5, 10, 15, 20];
// Named for what they are (2026-11-20, later): the paid break is the Lunch Break, the unpaid one the Tea / Bio Break — the kinds stay 'paid' and 'unpaid'.
const tcBreakLabel = (e) => e.kind === 'paid' ? 'Lunch Break' : e.kind === 'unpaid' ? 'Tea / Bio Break' : 'Break';
// A break's end: the next Finish Break or Clock Out after it (none while it's running).
const tcBreakEnd = (trail, i) => trail.slice(i + 1).find(x => x.type === 'breakEnd' || x.type === 'clockOut');
/* Worked time = every clocked-in interval, minus breaks — a paid break is worked, up to its
   planned minutes. */
function workedMs(trail, now){
  let total = 0, inAt = null, brk = null;
  const paid = (b, end) => b && b.kind === 'paid' ? Math.min(Math.max(0, end - b.at), (b.minutes || 0) * TC_MIN) : 0;
  trail.forEach(e => {
    if(e.type === 'clockIn'){ inAt = e.at; }
    else if(e.type === 'breakStart' && inAt){ total += e.at - inAt; inAt = null; brk = e; }
    else if(e.type === 'breakEnd'){ total += paid(brk, e.at); inAt = e.at; brk = null; }
    else if(e.type === 'clockOut'){ if(inAt) total += e.at - inAt; total += paid(brk, e.at); inAt = null; brk = null; }
  });
  if(inAt) total += now - inAt;
  else total += paid(brk, now);
  return Math.max(0, total);
}
/* Today's breaks — the ones started on `now`'s calendar day: the paid minutes planned, the
   unpaid minutes actually taken (whole minutes, a running break up to now), and the break
   running now, whenever it started. Other widgets may read it. */
function tcBreakUsage(trail, now){
  const day = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };
  const today = day(now);
  let paidPlannedMin = 0, unpaidMs = 0, onBreak = null;
  trail.forEach((e, i) => {
    if(e.type !== 'breakStart') return;
    const end = tcBreakEnd(trail, i);
    if(day(e.at) === today){
      if(e.kind === 'paid') paidPlannedMin += e.minutes || 0;
      else if(e.kind === 'unpaid') unpaidMs += Math.max(0, (end ? end.at : now) - e.at);
    }
    if(!end) onBreak = {kind:e.kind || null, startedAt:e.at, plannedMin:e.kind ? e.minutes || 0 : null};
  });
  return {paidPlannedMin, unpaidUsedMin:Math.floor(unpaidMs / TC_MIN), onBreak: tcStatus(trail) === 'onBreak' ? onBreak : null};
}
// The lengths a new break may have: Paid — 1 Hour only while none is used, 30 Minutes while 30 are left; Unpaid — what fits before the cap.
const tcBreakOffers = (usage) => ({
  paid:TC_PAID_LENGTHS.filter(m => m === TC_PAID_BREAK_MIN ? usage.paidPlannedMin === 0 : m <= TC_PAID_BREAK_MIN - usage.paidPlannedMin),
  unpaid:TC_UNPAID_LENGTHS.filter(m => m <= TC_UNPAID_CAP_MIN - usage.unpaidUsedMin),
});
Object.assign(window, {tcBreakUsage});
const tcClock = (d) => d.toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit'});
const fmtHour = (d) => zonedParts(d).mi ? tcClock(d) : d.toLocaleTimeString('en-US', {hour:'numeric'});   // "2 PM", "3:14 PM"
const fmtHMS = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m ${s % 60}s`; };
const fmtMS = (ms) => { const s = Math.max(0, Math.floor(ms / 1000));   // never negative (a break can start a moment after the last tick)
  const h = Math.floor(s / 3600); return h ? `${h}h ${Math.floor(s % 3600 / 60)}m ${s % 60}s` : `${Math.floor(s / 60)}m ${s % 60}s`; };
// A break's countdown and overrun: "12m 05s", and whole minutes for a finished one: "4m".
const fmtCount = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), sec = String(s % 60).padStart(2, '0');
  return h ? `${h}h ${Math.floor(s % 3600 / 60)}m ${sec}s` : `${Math.floor(s / 60)}m ${sec}s`; };
const fmtMin = (ms) => { const m = Math.max(0, Math.floor(ms / TC_MIN)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
const arrivalLabel = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return tcClock(d); };

/* Time Clock — a header control (Figma, HOF CRM Redesign 6377:7657) that opens the Time Clock
   panel (flow 6370:7343, card 6372:7369). The control and the panel's time area take the colour
   of the current state: white when not clocked in / clocked out, light green when clocked in,
   light orange on a break. The worked time is set in Fira Sans Extra Condensed; the trail is a
   light timeline (markers on one rail); action buttons keep their own colours in every state.
   Inputs and the note interaction keep the design-system styling. */
const TC = {
  bg:'#fff', border:'#E4E4E4', line:'#E4E4E4', rail:'#D7D6DA', text:'#000', sub:'#5B5B5B',
  green:'#0ACC8B', red:'#E5484D', orange:'#FF6600', blue:T.attioBlue,
  greyBg:'#FAFAFA',
};
const TC_STATE_BG = {notClockedIn:'#fff', clockedOut:'#fff', clockedIn:'#E4FFC5', onBreak:'#FFE8D4'};
const tcBtn = {height:28, borderRadius:6, fontSize:12, fontWeight:500, fontFamily:'inherit', cursor:'pointer',
               display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'0 14px', boxSizing:'border-box'};

/* Every trail row shares one marker column, so the rail runs through each marker's centre the
   same way — dots and the note icon alike. Markers sit on top of the rail. */
const TC_MARK_Y = 20;   // marker centre: 12px row padding + half a 16px line
function TcRail({up, down}){
  return (<>
    {up && <span style={{position:'absolute', left:15, top:0, height:TC_MARK_Y, width:1, background:TC.rail}}/>}
    {down && <span style={{position:'absolute', left:15, top:TC_MARK_Y, bottom:0, width:1, background:TC.rail}}/>}
  </>);
}
const tcMarkCol = (children) => (
  <span style={{width:19, height:16, flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', position:'relative', zIndex:1}}>{children}</span>
);
const tcDot = (c) => tcMarkCol(<span style={{width:7, height:7, borderRadius:12, background:c, boxShadow:`0 0 0 3px ${TC.bg}`}}/>);

// `subRed`: the line under the time in red — a break past its planned minutes.
function TcRow({color, label, right, sub, subRed, railUp, railDown}){
  return (
    <div style={{position:'relative', display:'flex', alignItems:'flex-start', gap:6, padding:'12px 12px 12px 6px'}}>
      <TcRail up={railUp} down={railDown}/>
      {tcDot(color)}
      <span style={{flex:1, minWidth:0, fontSize:12.5, lineHeight:'16px', color:TC.text, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{label}</span>
      <div style={{flexShrink:0}}>
        <div style={{fontSize:12.5, lineHeight:'16px', color:TC.sub, whiteSpace:'nowrap'}}>{right}</div>
        {sub && <div style={{fontSize:12, fontWeight:600, color: subRed ? TC.red : TC.text, letterSpacing:-.3, whiteSpace:'nowrap'}}>{sub}</div>}
      </div>
    </div>
  );
}

/* A note on the trail: the note icon in a small container on the rail, the text on the left
   and its time on the right. The expand control appears only when the text doesn't fit on one
   line; expanding shows the rest. */
function TcNoteRow({e, railUp, railDown}){
  const [open, setOpen] = React.useState(false);
  const [overflows, setOverflows] = React.useState(false);
  const textRef = React.useRef(null);
  React.useLayoutEffect(()=>{
    const el = textRef.current;
    if(!el || open) return;
    const check = () => setOverflows(el.scrollWidth > el.clientWidth + 1);
    check();
    const ro = window.ResizeObserver ? new ResizeObserver(check) : null;
    ro && ro.observe(el);
    return () => ro && ro.disconnect();
  }, [e.text, open]);
  return (
    <div style={{position:'relative', padding:'12px 12px 12px 6px'}}>
      <TcRail up={railUp} down={railDown}/>
      <div onClick={overflows ? ()=>setOpen(o=>!o) : undefined} style={{display:'flex', alignItems:'flex-start', gap:6, cursor: overflows ? 'pointer' : 'default'}}>
        {tcMarkCol(
          <span style={{width:18, height:18, borderRadius:5, background:'#fff', border:`1px solid ${TC.border}`, boxSizing:'border-box',
                        display:'flex', alignItems:'center', justifyContent:'center'}}>
            <Icon name="notepad" size={11} color={TC.sub}/>
          </span>
        )}
        <span ref={textRef} style={{flex:1, minWidth:0, fontSize:12.5, lineHeight:'16px', color:TC.text, whiteSpace: open ? 'normal' : 'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{e.text}</span>
        <span style={{flexShrink:0, fontSize:12.5, lineHeight:'16px', color:TC.sub, whiteSpace:'nowrap'}}>{tcClock(e.at)}</span>
        {overflows && <Icon name="chevDown" size={T.chevronSize} color={TC.sub} style={{flexShrink:0, marginTop:1, transform: open ? 'rotate(180deg)' : 'none'}}/>}
      </div>
    </div>
  );
}

/* The trail, in time order: arrival, clock-in/out, breaks (start…finish as one row once
   finished), notes. A Lunch or Tea / Bio Break counts down its planned minutes while it runs and,
   past them, reads "Over by …" in red — also once finished, by whole minutes. */
function tcRows(trail, now){
  const rows = [];
  trail.forEach((e, i) => {
    if(e.type === 'arrival') rows.push({key:i, kind:'dot', color:TC.blue, label:'Expected Arrival', right:arrivalLabel(e.expected)});
    else if(e.type === 'clockIn') rows.push({key:i, kind:'dot', color:TC.green, label:'Clocked In', right:tcClock(e.at)});
    else if(e.type === 'clockOut') rows.push({key:i, kind:'dot', color:TC.red, label:'Clocked Out', right:fmtHour(e.at)});
    else if(e.type === 'breakStart'){
      const end = tcBreakEnd(trail, i);
      const row = {key:i, kind:'dot', color:TC.orange, label:tcBreakLabel(e)};
      // Past the planned minutes by this much (negative: time left); a break without a kind has no plan.
      const over = e.kind ? Math.max(0, (end ? end.at : now) - e.at) - (e.minutes || 0) * TC_MIN : null;
      // "3:24 – 3:54 PM": the half of the day once when both ends share it, so the label keeps its room in the narrow popover.
      const half = (d) => (fmtHour(d).match(/ (AM|PM)$/) || [])[1], range = end && half(e.at) === half(end.at) ? `${fmtHour(e.at).replace(/ (AM|PM)$/, '')} – ${fmtHour(end.at)}` : end ? `${fmtHour(e.at)} – ${fmtHour(end.at)}` : '';
      if(end) rows.push({...row, right:range, ...(over >= TC_MIN ? {sub:`Over by ${fmtMin(over)}`, subRed:true} : {})});
      else if(over == null) rows.push({...row, label:'Break Started', right:fmtHour(e.at), sub:fmtMS(now - e.at)});
      else rows.push({...row, right:fmtHour(e.at), sub: over > 0 ? `Over by ${fmtCount(over)}` : `${fmtCount(-over)} left`, subRed:over > 0});
    }
    else if(e.type === 'note') rows.push({key:i, kind:'note', e});
  });
  return rows;
}

// `bare`: without its own border and corners — inside a dashboard widget card (dashboard.jsx DashTimeClock).
function TimeClockWidget({session, setSession, bare}){
  const [now, setNow] = React.useState(()=>new Date());
  React.useEffect(()=>{ const t = setInterval(()=>setNow(new Date()), 1000); return ()=>clearInterval(t); }, []);
  const [mode, setMode] = React.useState(null);        // null | 'arrival' | 'note' | 'break' (Paid or Unpaid) | 'paid' | 'unpaid' (its length)
  const [arrival, setArrival] = React.useState('10:00');
  const [note, setNote] = React.useState('');
  const trail = session.trail;
  const status = tcStatus(trail);
  const add = (e) => setSession(s => ({...s, trail:[...s.trail, {at:new Date(), ...e}]}));
  const worked = workedMs(trail, now);
  const rows = tcRows(trail, now);
  const hasArrival = trail.some(e => e.type === 'arrival');
  // Add Break: what's used of today's breaks and the lengths still on offer. A break is chosen only while clocked in.
  const usage = tcBreakUsage(trail, now);
  const offers = tcBreakOffers(usage);
  const breakMode = status === 'clockedIn' && (mode === 'break' || mode === 'paid' || mode === 'unpaid') ? mode : null;
  const startBreak = (kind, minutes) => { add({type:'breakStart', kind, minutes}); setMode(null); };
  // The session is shared (header and dashboard): a choice left open here closes once the state moves on elsewhere.
  React.useEffect(()=>{ if(status !== 'clockedIn') setMode(m => m === 'break' || m === 'paid' || m === 'unpaid' ? null : m); }, [status]);

  const ghost = (label, icon, onClick) => (
    <button onClick={onClick} style={{...tcBtn, width:'100%', background:TC.greyBg, border:`1px solid ${TC.border}`, color:TC.sub}}>
      {icon && <Icon name={icon} size={13} color={TC.sub}/>}{label}
    </button>
  );
  const primary = (label, icon, onClick, kind) => (
    <button onClick={onClick} style={{...tcBtn, flex:1, minWidth:0, border:'none', background: kind === 'out' ? TC.red : TC.green, color:'#fff'}}>
      <Icon name={icon} size={13} color="#fff"/>{label}
    </button>
  );
  // A break choice — a kind or a length: the ghost button on one line; `hint` after the label in the muted colour.
  const choice = (label, onClick, disabled, hint) => (
    <button key={label} onClick={onClick} disabled={disabled}
      style={{...tcBtn, flex:1, minWidth:0, padding:'0 6px', gap:4, whiteSpace:'nowrap', background:TC.greyBg, border:`1px solid ${TC.border}`, color:TC.sub,
              opacity: disabled ? .45 : 1, cursor: disabled ? 'default' : 'pointer'}}>
      <span style={{flexShrink:0}}>{label}</span>
      {hint && <span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', fontSize:11.5, fontWeight:400, color:T.gray400}}>{hint}</span>}
    </button>
  );
  const usedLine = (used, of) => <div style={{fontSize:11.5, color: used > of ? TC.red : TC.sub}}>{used} of {of} min used</div>;
  const cancel = <button onClick={()=>setMode(null)} style={{...tcBtn, height:22, background:'transparent', border:'none', color:TC.sub, alignSelf:'center'}}>Cancel</button>;
  /* Note — opens the note input, available in every state. (A ⋯ menu can return once there are
     more Time Clock actions.) */
  const more = (
    <button title="Add note" onClick={()=>{ setNote(''); setMode('note'); }}
      style={{...tcBtn, width:28, padding:0, borderRadius:8, border:`1px solid ${TC.border}`, background:TC.greyBg, flexShrink:0}}>
      <Icon name="notepad" size={14} color={TC.sub}/>
    </button>
  );
  const inputStyle = {flex:1, minWidth:0, height:28, borderRadius:6, border:`1px solid ${T.borderStrong}`, background:'#fff', color:TC.text,
                      padding:'0 8px', fontSize:12, fontFamily:'inherit', boxSizing:'border-box'};
  const tick = (onClick, disabled) => (
    <button title="Save" onClick={onClick} disabled={disabled} style={{...tcBtn, width:28, padding:0, border:'none', background: disabled ? T.gray400 : T.black, cursor: disabled ? 'default' : 'pointer'}}>
      <Icon name="check" size={13} color="#fff"/>
    </button>
  );

  let actions;
  if(mode === 'arrival'){
    // "I'm on my way" becomes an inline input in the same place.
    actions = (<>
      <div style={{fontSize:11.5, color:TC.sub}}>Expected arrival</div>
      <div style={{display:'flex', gap:6}}>
        <TimeField required autoFocus value={arrival} onChange={setArrival} ariaLabel="Expected arrival" inputStyle={{...inputStyle, padding:'0 8px'}}/>
        {tick(()=>{ add({type:'arrival', expected:arrival}); setMode(null); }, !arrival)}
      </div>
      <button onClick={()=>setMode(null)} style={{...tcBtn, height:22, background:'transparent', border:'none', color:TC.sub, alignSelf:'center'}}>Cancel</button>
    </>);
  } else if(mode === 'note'){
    actions = (<>
      <textarea autoFocus value={note} onChange={e=>setNote(e.target.value)} rows={3} placeholder="Add a note"
        style={{...inputStyle, height:'auto', padding:'6px 8px', resize:'none', lineHeight:1.45}}/>
      <div style={{display:'flex', gap:6}}>
        <button onClick={()=>setMode(null)} style={{...tcBtn, flex:1, background:'#fff', border:`1px solid ${T.borderStrong}`, color:TC.text}}>Cancel</button>
        <button onClick={()=>{ add({type:'note', text:note.trim()}); setMode(null); }} disabled={!note.trim()}
          style={{...tcBtn, flex:1, border:'none', background: note.trim() ? T.black : T.gray400, color:'#fff'}}>Save</button>
      </div>
    </>);
  } else if(breakMode === 'break'){
    // Add Break becomes the choice of its kind in the same place; a kind with nothing left today is disabled.
    actions = (<>
      <div style={{display:'flex'}}>{choice('Lunch Break', ()=>setMode('paid'), !offers.paid.length)}</div>
      <div style={{display:'flex'}}>{choice('Tea / Bio Break', ()=>setMode('unpaid'), !offers.unpaid.length)}</div>
      {cancel}
    </>);
  } else if(breakMode === 'paid'){
    actions = (<>
      {usedLine(usage.paidPlannedMin, TC_PAID_BREAK_MIN)}
      <div style={{display:'flex', gap:6}}>{offers.paid.map(m => choice(m === 60 ? '1 Hour' : `${m} Minutes`, ()=>startBreak('paid', m)))}</div>
      {cancel}
    </>);
  } else if(breakMode === 'unpaid'){
    actions = (<>
      {usedLine(usage.unpaidUsedMin, TC_UNPAID_ALLOWANCE_MIN)}
      <div style={{display:'flex', gap:6}}>{offers.unpaid.map(m => choice(`${m} min`, ()=>startBreak('unpaid', m)))}</div>
      {cancel}
    </>);
  } else if(status === 'notClockedIn'){
    actions = (<>
      {!hasArrival && ghost('I’m on my way', null, ()=>setMode('arrival'))}
      <div style={{display:'flex', gap:6}}>{primary('Clock In', 'clockIn', ()=>add({type:'clockIn'}))}{more}</div>
    </>);
  } else if(status === 'clockedIn'){
    actions = (<>
      {ghost('Add Break', 'breakStart', ()=>setMode('break'))}
      <div style={{display:'flex', gap:6}}>{primary('Clock Out', 'clockOut', ()=>add({type:'clockOut'}), 'out')}{more}</div>
    </>);
  } else if(status === 'onBreak'){
    actions = (<>
      {ghost('Finish Break', 'breakEnd', ()=>add({type:'breakEnd'}))}
      <div style={{display:'flex', gap:6}}>{primary('Clock Out', 'clockOut', ()=>add({type:'clockOut'}), 'out')}{more}</div>
    </>);
  } else {   // clocked out — a new shift can start
    actions = <div style={{display:'flex', gap:6}}>{primary('Clock In', 'clockIn', ()=>add({type:'clockIn'}))}{more}</div>;
  }

  return (
    <div style={{background:TC.bg, border: bare ? 'none' : `1px solid ${TC.border}`, borderRadius: bare ? 0 : 10, color:TC.text, overflow:'hidden'}}>
      <div style={{height:181, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:8,
                   background:TC_STATE_BG[status], color:TC.text, transition:'background var(--hof-base) var(--hof-out)',
                   borderBottom: TC_STATE_BG[status] === '#fff' ? `1px solid ${TC.line}` : 'none'}}>
        <span style={{fontSize:13}}>Time Clock</span>
        <span style={{fontFamily:"'Fira Sans Extra Condensed', 'DM Sans', sans-serif", fontWeight:700, fontSize:48, lineHeight:1,
                      letterSpacing:-.9, fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'}}>{trail.some(e => e.type === 'clockIn') ? fmtHMS(worked) : '00:00'}</span>
      </div>
      {rows.length > 0 && (
        <div style={{padding:'0 16px'}}>
          {/* Long days scroll inside the card rather than stretching the menu. */}
          <div style={{maxHeight:240, overflowY:'auto'}}>
            {rows.map((r, i) => {
              const railUp = i > 0, railDown = i < rows.length - 1;
              return r.kind === 'note'
                ? <TcNoteRow key={r.key} e={r.e} railUp={railUp} railDown={railDown}/>
                : <TcRow key={r.key} color={r.color} label={r.label} right={r.right} sub={r.sub} subRed={r.subRed} railUp={railUp} railDown={railDown}/>;
            })}
          </div>
          <div style={{height:1, background:TC.line}}/>
        </div>
      )}
      <div style={{padding:16, display:'flex', flexDirection:'column', gap:6}}>{actions}</div>
    </div>
  );
}

/* Header control: the clock in the state colour; opens the Time Clock panel beneath it. */
function TimeClockControl({session, setSession}){
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef(null);
  React.useEffect(()=>{
    if(!open) return;
    // The time picker's panel floats outside the popover (data-hof-floating) — clicks there stay inside.
    const h = (e) => { if(ref.current && !ref.current.contains(e.target) && !(e.target.closest && e.target.closest('[data-hof-floating]'))) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const status = tcStatus(session.trail);
  const bg = TC_STATE_BG[status];
  const label = {notClockedIn:'Not clocked in', clockedIn:'Clocked in', onBreak:'On break', clockedOut:'Clocked out'}[status];
  return (
    <div ref={ref} style={{position:'relative', display:'flex'}}>
      <button data-tip={`Time Clock · ${label}`} aria-label={`Time Clock — ${label}`} onClick={()=>setOpen(o=>!o)}
        style={{...HEADER_ICON, background: bg === '#fff' ? 'transparent' : bg, transition:'background var(--hof-base) var(--hof-out)'}}>
        <Icon name="clock" size={17} color={T.attioText}/>
      </button>
      {open && (
        <div style={{position:'absolute', top:'calc(100% + 8px)', right:-8, width:258, zIndex:60,
                     boxShadow:'0 8px 24px rgba(16,24,40,.14)', borderRadius:10}}>
          <TimeClockWidget session={session} setSession={setSession}/>
        </div>
      )}
    </div>
  );
}

/* Profile — the person's initials in the header, full details inside. Three clear sections: the
   profile (name, email, Organization, Designation, the Time Zone the CRM shows times in), then the
   menu: Training (not defined yet — the standard placeholder), Settings, Sign Out. The ⋯ (2026-12-10,
   Mohsin): Edit Profile — the person's own user properties, each as Edit Own Profile allows
   (usersTeams.jsx UserEditPanel `self`; not there without it) — then Go to Profile (HRMS), the
   person's HRMS profile (not defined yet). Designation was Role (their Permission Preset); Privacy
   Policy is gone. (The Time Clock lives in the header.) */
// `inCrm`: opened from the CRM's header — a time zone change reloads back into the CRM.
function ProfileMenu({onStub, inCrm}){
  const [open, setOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const u = CURRENT_USER;
  // The person's own user in the open CRM branch (whoever is acted as, while acting): their Designation, and Edit Profile.
  const hub = useRecordHub(), me = hub && hub.data && typeof accessUser === 'function' ? accessUser() : null;
  const mine = me && (hub.data.users || []).find(x => x.id === me.id);
  const designation = mine ? ownerProfileMock(mine.name, mine).designation : '';
  const mayEdit = !!mine && userPropEditAny(hub.data, mine);
  // The header shows their initials; the menu their name in full.
  const initials = u.name.split(/\s+/).filter(Boolean).map(w => w[0]).filter((c, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
  const go = (label) => { setOpen(false); setMoreOpen(false); onStub(label); };
  const prop = (label, value, last) => (
    <div style={{display:'flex', alignItems:'baseline', gap:12, padding:'8px 0', borderBottom: last ? 'none' : `1px solid ${T.attioLine}`}}>
      <span style={{width:96, flexShrink:0, fontSize:12.5, color:T.attioMuted}}>{label}</span>
      <span style={{fontSize:13, color:T.attioText}}>{value}</span>
    </div>
  );
  const section = {padding:'4px 8px 12px'};
  return (
    <div style={{position:'relative'}}>
      <button type="button" onClick={()=>setOpen(o=>!o)} data-tip={u.name} aria-label={`Profile: ${u.name}`} aria-expanded={open} style={{...HEADER_ICON, borderRadius:9999, width:28}}>
        <span style={{width:26, height:26, borderRadius:9999, background:T.attioText, color:'#fff', fontSize:10, fontWeight:600,
                      display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0}}>{initials}</span>
      </button>
      <MenuShell open={open} onClose={()=>{ setOpen(false); setMoreOpen(false); }} anchorRight width={310}>
        {/* Profile — name and email styled like the Contact side panel. */}
        <div style={{...section, paddingTop:8}}>
          <div style={{display:'flex', alignItems:'flex-start', gap:8}}>
            <div style={{flex:1, minWidth:0}}>
              <div style={{fontSize:17, fontWeight:600, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{u.name}</div>
              <div style={{display:'flex', alignItems:'center', gap:8, marginTop:6, minWidth:0}}>
                <Icon name="envelope" size={14} color={T.attioMuted}/>
                <span style={{fontSize:13, color:T.attioBlue, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{u.email}</span>
              </div>
            </div>
            <div style={{position:'relative', flexShrink:0}}>
              <button title="Profile actions" onClick={()=>setMoreOpen(o=>!o)}
                style={{width:28, height:28, borderRadius:8, border:'none', background: moreOpen ? T.headerBg : 'transparent', cursor:'pointer',
                        display:'flex', alignItems:'center', justifyContent:'center'}}>
                <Icon name="moreDots" size={15} color={T.attioMuted}/>
              </button>
              <MenuShell open={moreOpen} onClose={()=>setMoreOpen(false)} anchorRight width={200}>
                {mayEdit && <MenuItem label="Edit Profile" onClick={()=>{ setOpen(false); setMoreOpen(false); setEditing(true); }}/>}
                <MenuItem label="Go to Profile (HRMS)" onClick={()=>go('Go to Profile (HRMS)')}/>
              </MenuShell>
            </div>
          </div>
          <div style={{marginTop:10}}>
            {prop('Organization', u.orgRole)}
            {prop('Designation', designation || u.role)}
            {/* The time zone the CRM shows times in for this person (Settings → Defaults' until changed). */}
            <div style={{display:'flex', alignItems:'center', gap:12, padding:'8px 0 0'}}>
              <span style={{width:96, flexShrink:0, fontSize:12.5, color:T.attioMuted}}>Time Zone</span>
              <div style={{flex:1, minWidth:0}}><FormSelect value={myTimeZone()} options={timeZoneOptions()} onChange={(z)=>z && chooseTimeZone(z, inCrm)}/></div>
            </div>
          </div>
        </div>
        <div style={{height:1, background:T.border, margin:'0 2px 4px'}}/>
        <MenuItem label="Training" onClick={()=>go('Training')}/>
        {/* Settings (2026-11-30; it was My Settings): in the CRM, its Settings — on Tools → Email, else the first page the person may open (settings.jsx openSettingsPage). */}
        {inCrm ? <MenuItem label="Settings" onClick={()=>{ setOpen(false); setMoreOpen(false); openSettingsPage(); }}/> : <MenuItem label="Settings" onClick={()=>go('Settings')}/>}
        <div style={{height:1, background:T.border, margin:'4px 2px'}}/>
        <MenuItem label="Sign Out" onClick={()=>{ setOpen(false); signOut(); }}/>
      </MenuShell>
      {editing && mine && <UserEditPanel self data={hub.data} setData={hub.setData} user={mine} onClose={()=>setEditing(false)} onStub={onStub}/>}
    </div>
  );
}

/* Persona Switcher — for testing only (2026-11-17): signs in as one of the sample CRM's personas
   (usersTeams.jsx PERSONAS — Manager, Team Lead, and the two employees: Sales Professional, Case Manager), so the CRM reads as that person does:
   their records, their seat and Permission Preset. A chip beside Spring, the same height; the
   switch reloads into the CRM, as a sign-in does. Last, the ERP Admin (2026-11-26, workspaces.jsx
   ERP_ADMIN), who sees it in every branch to switch back. */
function PersonaSwitcher(){
  const [open, setOpen] = React.useState(false);
  const users = USER_DIRECTORY.filter(u => !u.deleted);
  // The ERP Admin (workspaces.jsx) last: no user of the branch, everything allowed.
  const options = [...PERSONAS.map(p => ({...p, user:users.find(u => u.id === p.id)})).filter(p => p.user),
    {id:ERP_ADMIN.id, role:'ERP Admin', name:'', user:ERP_ADMIN}];
  const mine = options.find(p => sameEmail(p.user.email, CURRENT_USER.email));
  if(!options.length) return null;
  return (
    <div style={{position:'relative'}}>
      <button type="button" title="Persona Switcher" aria-label="Persona Switcher" aria-expanded={open} onClick={()=>setOpen(v => !v)}
        style={{display:'flex', alignItems:'center', gap:6, height:28, padding:'0 8px', boxSizing:'border-box', border:'none', borderRadius:8, background:'transparent', cursor:'pointer', fontFamily:'inherit'}}>
        <Icon name="userSwitch" size={13} color={T.gray600}/>
        <span style={{fontSize:12, color:T.gray600, whiteSpace:'nowrap'}}>{mine ? mine.short || mine.role : 'Persona'}</span>
        <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{transform: open ? 'rotate(180deg)' : 'none'}}/>
      </button>
      <MenuShell open={open} onClose={()=>setOpen(false)} anchorRight width={280}>
        {options.map(p => { const on = mine && mine.id === p.id; return (
          <div key={p.id} onClick={()=>{ setOpen(false); if(on) return; if(p.page) routeToPage(p.page); reloadInto({session:{email:p.user.email, signedInAt:Date.now()}, openCrm:true}); }}
            style={{display:'flex', alignItems:'center', gap:10, padding:'7px 10px', borderRadius:6, cursor:'pointer', background: on ? T.headerBg : 'transparent'}}>
            <span style={{flex:1, minWidth:0, fontSize:13, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{p.role}</span>
            {p.name && <span style={{fontSize:12.5, color:T.attioMuted, whiteSpace:'nowrap'}}>{p.name}</span>}
            {on && <Icon name="check" size={12} color={T.blue}/>}
          </div>); })}
      </MenuShell>
    </div>
  );
}

/* Act As (2026-12-01; store.jsx ACTING_AS): while someone acts as this user, a chip in the header
   says whose CRM this is, and Exit signs the actor back in (on Users & Teams). */
function ActingAsChip(){
  if(!ACTING_AS) return null;
  return (
    <div title={`${ACTING_AS.name} is acting as ${CURRENT_USER.name}`} style={{display:'flex', alignItems:'center', gap:8, height:24, padding:'0 4px 0 8px', boxSizing:'border-box',
                 border:`1px solid ${T.orange || '#EA580C'}`, borderRadius:8, background:'#fff', whiteSpace:'nowrap'}}>
      <Icon name="userSwitch" size={13} color={T.orange || '#EA580C'}/>
      <span style={{fontSize:12, color:T.attioText}}>Acting as {CURRENT_USER.name}</span>
      <button type="button" onClick={stopActingAs} style={{height:18, padding:'0 8px', border:'none', borderRadius:5, background:T.black, color:'#fff', fontSize:11.5, fontWeight:500, cursor:'pointer', fontFamily:'inherit'}}>Exit</button>
    </div>
  );
}

// A header icon's button: one size, no box.
const HEADER_ICON = {width:30, height:28, padding:0, boxSizing:'border-box', border:'none', borderRadius:8, background:'transparent', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer'};
// The header's row: the search at the left (it narrows first), the icons at the right.
const HEADER_ROW = {display:'flex', alignItems:'center', gap:24};
/* Right-hand cluster, shared by both headers. Spring shows only in CRM. */
function HeaderRightIcons({context, session, setSession}){
  const [stub, setStub] = React.useState(null);
  return (
    <>
      <div style={{display:'flex', alignItems:'center', justifyContent:'flex-end', gap:6, marginLeft:'auto', flexShrink:0}}>
        <ActingAsChip/>
        {context === 'crm' && springCan() && (
          /* Spring, the AI assistant: its logo (designer-supplied, assets/brand/spring-logo.svg) on an
             icon button (2026-12-04: an icon, no name).
             It opens Spring full screen on a new chat (Spring → Dashboard's, as the full screen is). */
          <button type="button" data-tip="Spring" aria-label="Spring" onClick={springCan('dashboard') ? ()=>openSpring('') : undefined}
            style={{...HEADER_ICON, cursor: springCan('dashboard') ? 'pointer' : 'default'}}>
            <img src="assets/brand/spring-logo.svg" alt="" width={22} height={11} style={{display:'block'}}/>
          </button>
        )}
        {/* For testing: the app as the Manager, a Team Lead or an Employee (the sample CRM's personas). */}
        {context === 'crm' && (ACTIVE_CRM.sample || isErpAdmin()) && <PersonaSwitcher/>}
        <TimeClockControl session={session} setSession={setSession}/>
        {/* The signed-in user's workflow violations and notifications (workflowEngine.jsx). */}
        <WorkflowBell/>
        <ProfileMenu onStub={setStub} inCrm={context === 'crm'}/>
      </div>
      {stub && <StubPanel title={stub} zIndex={130} onClose={()=>setStub(null)}/>}
    </>
  );
}

/* ERP header — the Organization's lockup (workspaces.jsx), then the global search (headerSearch.jsx). */
/* `console`: an ERP Admin's companies (erpAdmin.jsx) — the hof/one logo in the company's place, no
   search. `onCompanies`: an ERP Admin inside a company's ERP — a back arrow to their companies. */
function Header({session, setSession, console:isConsole, onCompanies}){
  return (
    <div data-hof-frame="header" data-hof-topbar="" style={{
      // Its own stacking layer above the page (the contact side panel is z70) and below modals (z90+),
      // so the Profile and Time Clock dropdowns open on top of the interface. While a window is open it
      // steps under it (motion.jsx, `data-hof-window`): one opened inside a record covers the header too.
      position:'relative', zIndex:85,
      height:45, background:T.surface, borderBottom:`1px solid ${T.border}`, ...HEADER_ROW,
      padding:'0 16px', flexShrink:0,
    }}>
      <div style={{display:'flex', alignItems:'center', gap:24, flexShrink:0}}>
      {onCompanies && <button onClick={onCompanies} title="Companies" aria-label="Companies" style={{display:'flex', alignItems:'center', border:'none', background:'transparent', padding:0, cursor:'pointer', marginRight:-12}}>
        <Icon name="arrowLeft" size={16} color={T.gray600}/></button>}
      {isConsole ? <img src="assets/brand/hof-one-logo.png" alt="hof/one ERP" height={18} style={{display:'block', height:18}}/> : <OrgLockup/>}
      </div>
      {!isConsole && <HeaderSearch context="erp"/>}
      <HeaderRightIcons context="erp" session={session} setSession={setSession}/>
    </div>
  );
}

/* Module header (CRM, People) — scoped to the right-hand content pane only (the module's sidebar on
   the left names the open branch and module, so this header carries no logo or title). */
function CrmHeader({session, setSession, context = 'crm'}){
  return (
    <div data-hof-frame="header" data-hof-topbar="" style={{
      // Its own stacking layer above the page (the contact side panel is z70) and below modals (z90+),
      // so the Profile and Time Clock dropdowns open on top of the interface. While a window is open it
      // steps under it (motion.jsx, `data-hof-window`): one opened inside a record covers the header too.
      position:'relative', zIndex:85,
      height:45, background:T.surface, borderBottom:`1px solid ${T.border}`, ...HEADER_ROW,
      padding:'0 20px', flexShrink:0,
    }}>
      <HeaderSearch context={context}/>
      <HeaderRightIcons context={context} session={session} setSession={setSession}/>
    </div>
  );
}

const iconBtnStyle = {width:32, height:32, borderRadius:8, border:'none', background:T.pageBg, display:'inline-flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:T.gray600};

/* App-icon style: a neutral square holds just the icon (kept in its original blue + black
   artwork colors); the module name sits as separate text below/outside the square, not
   inside it. Hover adds a blue stroke plus a soft shadow lift, so it still reads clearly as
   interactive/openable. */
function ModuleTile({tile, onClick}){
  const [hover, setHover] = React.useState(false);
  return (
    <div data-hof-hover="" onClick={()=>onClick(tile)}
      onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
      style={{
        display:'flex', flexDirection:'column', alignItems:'center', gap:8,
        cursor:'pointer', width:76,
      }}>
      <div style={{
        width:56, height:56, borderRadius:14, background:T.pageBg,
        border: hover ? `1.5px solid ${T.blue}` : `1.5px solid ${T.border}`,
        display:'flex', alignItems:'center', justifyContent:'center',
        boxShadow: hover ? '0 8px 16px rgba(24,105,236,.18)' : '0 1px 2px rgba(16,24,40,.08)',
        transform: hover ? 'translateY(-2px) scale(1.05)' : 'none',
        transition:'all var(--hof-fast) var(--hof-out)',
      }}>
        <ModuleIcon id={tile.icon} size={26}/>
      </div>
      <span style={{fontSize:13, color:T.gray600, textAlign:'center'}}>{tile.label}</span>
    </div>
  );
}

/* Main Screen — greeting, module tiles, AI command bar. The tiles are the Organization's modules:
   CRM for anyone with a CRM branch, Setting for its Super Admins (workspaces.jsx). CRM opens the
   CRM (the open branch), People the People module (its navigation; pages not defined yet), Setting
   the ERP Settings; every other tile just surfaces a lightweight "not built yet" note instead of
   navigating anywhere or inventing module behavior. */
function MainScreen({onOpenCrm, onOpenPeople, onOpenSettings}){
  const [notice, setNotice] = React.useState(null);
  useOrg();   // follows access changes
  const tiles = MODULE_TILES.filter(t => t.assignable === false ? isOrgAdmin() : t.id !== 'crm' || myCrmInstances().length > 0);

  return (
    <div style={{flex:1, overflow:'auto', background:T.pageBg, display:'flex', alignItems:'center', justifyContent:'center'}}>
      <div style={{maxWidth:968, width:'100%', margin:'0 auto', padding:'0 24px'}}>
        <div style={{fontSize:14, fontWeight:500, color:T.black, marginBottom:20}}>Good Morning {CURRENT_USER.name.split(' ')[0]},</div>

        {/* All 8 module tiles fit on one row at this width (8*100 + 7*16 gaps = 912, plus
            the 48px of horizontal padding above = 960 minimum); nowrap keeps them from
            ever wrapping to a second row at this container width. */}
        <div style={{display:'flex', gap:16, flexWrap:'nowrap', marginBottom:12}}>
          {tiles.map(t => (
            <ModuleTile key={t.id} tile={t} onClick={(tile)=> tile.id==='crm' ? onOpenCrm() : tile.id === 'people' ? onOpenPeople() : tile.id === 'setting' ? onOpenSettings()
              : setNotice(`${tile.label} hasn't been built yet — module requirements haven't been provided.`)}/>
          ))}
        </div>
        {notice && (
          <div style={{fontSize:12.5, color:T.gray600, marginBottom:16}}>{notice}</div>
        )}

        <div style={{
          border:`1px solid ${T.borderStrong}`, borderRadius:12, background:'#fff',
          padding:'18px 20px 12px', marginTop: notice ? 0 : 16,
        }}>
          <div style={{fontSize:14, color:'#9A9A9A', minHeight:80}}>What do you want to find or do?</div>
          <div style={{display:'flex', alignItems:'center', justifyContent:'flex-end', gap:8, paddingTop:12, borderTop:`1px solid ${T.border}`}}>
            <button style={iconBtnStyle}><Icon name="paperclip" size={16} color={T.gray600}/></button>
            <button style={iconBtnStyle}><Icon name="mic" size={15} color={T.gray600}/></button>
            <button style={{...iconBtnStyle, background:T.blueLight}}><Icon name="arrowUp" size={14} color={T.blue} strokeWidth={2.2}/></button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* CRM canvas for anything other than Contacts. Nothing selected shows the blank state (the
   Figma CRM nav concept likewise starts with nothing selected); a selected item shows its own
   page, which just states that the module hasn't been specified yet. No behaviour is implied
   beyond that — these pages are placeholders until their requirements arrive. */
function EmptyCrmCanvas({activeId, label:objectLabel}){
  // Settings itself is a section, not a page: like the CRM root, it asks for a selection.
  const label = activeId && activeId !== 'settings' ? (objectLabel || CRM_NAV_LABELS[activeId] || activeId) : null;
  // A page that isn't defined yet (Reports, Notifications, Import & Export): the illustrated empty state.
  return (
    <div style={{flex:1, display:'flex', alignItems:'center', justifyContent:'center'}}>
      <EmptyState title={label ? `${label} isn't defined yet` : activeId === 'settings' ? 'Select an item from Settings' : 'Select an item from the CRM navigation'}/>
    </div>
  );
}

// Australia and Canada were briefly two pipelines; saved ones become the one pipeline.
const SPLIT_AC_PIPELINES = ['australia', 'canada'];
/* Sample records saved before a property was defined get its mocked value — only where they have
   none. A deal's Actual Close Date only while it's still in the sample's stage. Only in the sample
   workspace (another's records share the sample's IDs, not its data). */
const withSampleValues = (list, samples, keys) => {
  if(!SEED) return list;
  const byId = new Map(samples.map(x => [x.id, x]));
  return list.map(r => {
    const x = byId.get(r.id);
    if(!x) return r;
    const add = Object.fromEntries(keys.filter(k => r[k] === undefined && x[k] !== undefined && (k !== 'actualCloseDate' || (r.stage === x.stage && r.pipeline === x.pipeline))).map(k => [k, x[k]]));
    return Object.keys(add).length ? {...r, ...add} : r;
  });
};

function App(){
  // Starts in the CRM after a switch of CRM instance from inside it (workspaces.jsx CrmSwitcher), else on the ERP home.
  // An ERP Admin starts on their companies (erpAdmin.jsx).
  /* The address (router.jsx, 2026-11-30) says where: the screen, the CRM page, the People page — a
     reload stays there. Without one, as before. */
  const route0 = React.useMemo(routeNow, []);
  const [screen, setScreen] = React.useState(() => {
    const opened = ORG_REGISTRY.openCrm;
    if(opened) saveOrgRegistry({openCrm:false});
    if(route0) return screenOfRoute(route0);
    if(!opened) return isErpAdmin() ? 'companies' : 'main';
    return 'crm'; }); // 'companies' | 'erpAdmins' | 'main' | 'crm' | 'people' | 'erpSettings'
  const [crmActive, setCrmActiveNow] = React.useState(() => route0 && route0.area === 'crm' && route0.page ? (route0.page === 'settings' ? settingsFirstPage() : route0.page) : null);
  /* Another page: asked first while the workflow builder holds changes not saved (router.jsx leaveAsk) —
     not on a record page, which stays as it is while you're elsewhere. */
  const setCrmActive = (next) => typeof next === 'function' || next === crmActive || ['contacts', 'deals', 'customers'].includes(crmActive) ? setCrmActiveNow(next) : leaveAsk(() => setCrmActiveNow(next));
  // The People module's open page (nav.jsx PEOPLE_NAV) — every page is the empty canvas for now.
  const [peopleActive, setPeopleActive] = React.useState(() => route0 && route0.area === 'people' && PEOPLE_NAV_LABELS[route0.page] ? route0.page : PEOPLE_DEFAULT_PAGE);
  // CRM navigation setup (Edit Nav) — kept here so it survives leaving and re-entering CRM, and saved.
  const [crmNav, setCrmNav] = usePersistedState('crmNav', CRM_NAV_DEFAULT);   // the branch's navigation (Settings → Navigation)
  /* Everyone's own navigation (2026-11-26): it starts from the branch's; Edit Nav changes only one's
     own (Manage Own Navigation). Kept by sign-in email. */
  const [userNavs, setUserNavs] = usePersistedState('userNavs', {});
  const navKey = String(CURRENT_USER.email || '').toLowerCase();
  const myNav = userNavs[navKey] || crmNav;
  const setMyNav = (nav) => setUserNavs(m => ({...(m || {}), [navKey]:typeof nav === 'function' ? nav(m[navKey] || crmNav) : nav}));
  // Settings History (settingsHistory.jsx): every Settings & Administration change.
  const [settingsHistory, setSettingsHistory] = usePersistedState('settingsHistory', []);
  /* Settings opens its menu beside the main nav. The menu's back arrow collapses it (Settings stays
     selected); Settings in the main nav opens it again. Opening a workflow collapses it, so the
     workflow has the full width, and closing the workflow brings it back. */
  const [settingsNavOpen, setSettingsNavOpen] = React.useState(true);
  // Quick Search: the entity to open on its Settings page (cleared once opened).
  const [settingsTarget, setSettingsTarget] = React.useState(null);
  const openSettingsEntity = (r) => leaveAsk(() => { setSettingsTarget({...r, nonce:Date.now()}); setCrmActiveNow(r.page); });
  const inSettings = isSettingsPage(crmActive);
  // Reports (reports.jsx): 'reports' is its landing page, 'reports.<id>' a report; Reports in the nav always opens the landing page.
  const inReports = isReportsPage(crmActive);
  const selectCrm = (id) => {
    // Settings opens straight on its first page (Email), not a "Select an item" screen.
    if(id === 'settings'){ setSettingsNavOpen(true); if(inSettings) return; setCrmActive(settingsFirstPage()); return; }
    setCrmActive(id);
  };
  /* Everything is saved together in this browser (store.jsx): Settings, records, their activity
     and profiles, navigation, views. A browser that saved only the workflow store before
     (hof-erp-workflow-engine-v1: workflows, pipelines, templates, deals) starts from that once. */
  const [settingsData, setSettingsData] = React.useState(() => {
    // A CRM instance made from a template (Partners) starts from its CRM setup (workspaces.jsx).
    const tpl = crmTemplate();
    const d = {...DEFAULT_SETTINGS_DATA(), ...(tpl ? tpl.settings() : {})}, v2 = savedSlice('settings');
    const saved = v2 || WF_SAVED || {};
    // Sample pipelines and deals are added once; deleted ones stay deleted.
    const associations = (v2 && v2.associations) || d.associations;
    // A new empty CRM instance: no users, workflows or email templates yet.
    const empty = !SEED && !v2 ? {...EMPTY_PEOPLE_DATA(), emailTemplates:[], emailSequences:[]} : {};
    const loaded = {...d, ...empty, ...(v2 || {})};
    /* Permissions saved in an earlier shape (Contacts only; Records only) are completed: per-Object
       permissions, then the other categories by the holder's preset (levelOfPreset). */
    // (A sample user with a sample email signature and none of their own gets it — workspaces.jsx SAMPLE_SIGNATURES.)
    // The Team Lead and Sales Professional presets as defined on 2026-11-17, once (usersTeams.jsx withPresetDefaults).
    const presets0 = loaded.presetDefaults === PRESET_DEFAULTS_VERSION ? loaded.presets : withPresetDefaults(loaded.presets);
    // A CRM with a sample signature of its own (workspaces.jsx CRM_SIGNATURES): signatures saved there before it are put aside, once.
    const crmSignature = !!CRM_SIGNATURES[ACTIVE_CRM.id], dropSignatures = crmSignature && loaded.mockSignature !== MOCK_SIGNATURE_VERSION;
    // The Sales Professional preset and its users view the activity tools on Their Team's records, once (usersTeams.jsx withTeamViewTools, 2026-11-23).
    // Each tool's and Payment Plans' View takes View Associated Records where it followed the record type's, once (usersTeams.jsx withToolAssociated, 2026-12-10).
    const teamTools0 = (name, perms) => loaded.salesProTools !== 1 && name === 'Sales Professional' ? withTeamViewTools(perms) : perms;
    const teamTools = (name, perms) => { const p = teamTools0(name, perms); return loaded.toolAssociated !== 1 ? withToolAssociated(p) : p; };
    const base = {...loaded, users:(loaded.users || []).map(u => ({...u, ...(SEED && !u.signature && SAMPLE_SIGNATURES[u.id] ? {signature:SAMPLE_SIGNATURES[u.id]} : {}), ...(dropSignatures ? {signature:null} : {}), permissions:teamTools(u.preset, normalizePermissions(u.permissions, levelOfPreset(u.preset)))})),
      presets:(presets0 || []).map(x => ({...x, permissions:teamTools(x.name, normalizePermissions(x.permissions, levelOfPreset(x.name)))})), presetDefaults:PRESET_DEFAULTS_VERSION, salesProTools:1, toolAssociated:1};
    // The signed-in person is one of this CRM's users (added when they aren't yet).
    // One identity per person across the Organization: the signed-in person joins under their shared name.
    const shared = signedInOrgUser();
    // The employees (People): every People instance's, each with its instance; none saved yet — this CRM's (the sample ones), into the first instance.
    const people = hasEmployeeStores() ? allEmployees() : base.people;
    // The sample CRM's test personas (usersTeams.jsx withMockPersonas), once.
    const staff0 = {users:base.users, seats:base.seats, presets:base.presets, people};
    // The Migration branch's eight presets (2026-12-01; usersTeams.jsx withMigrationPresets), once, in the sample CRM — before the personas take theirs.
    const staff1 = SEED && loaded.migrationPresets !== 1 ? withMigrationPresets(staff0) : staff0;
    // Layouts & Views by role (2026-12-08; layouts.jsx LAYOUT_PRESET_TICKS), once, in the sample CRM — the presets and everyone on them.
    const staff2 = SEED && loaded.layoutTicks !== 1 ? withLayoutPresetTicks(staff1) : staff1;
    // The user profile's ticks by role (2026-12-10; usersTeams.jsx PROFILE_PRESET_TICKS), once, in the sample CRM — the presets and everyone on them.
    const staff3 = SEED && loaded.profileTicks !== 1 ? withProfilePresetTicks(staff2) : staff2;
    // Call Reviews' Type by role (2026-12-18; usersTeams.jsx CALL_REVIEW_PRESET_SCOPES), once, in the sample CRM — the presets and everyone on them.
    const staff4 = SEED && loaded.callReviewScopes !== 1 ? withCallReviewPresetScopes(staff3) : staff3;
    // The Case Manager's My Day (2026-12-23; myCases.jsx), once, in the sample CRM — the preset and everyone on it.
    const staff5 = SEED && loaded.caseManagerMyDay !== 1 ? withCaseManagerMyDay(staff4) : staff4;
    // A Head of Sales and a Head of Cases for the Persona Switcher (2026-12-23; roleWidgets.jsx), once, in the sample CRM.
    const staff6 = SEED && loaded.rolePersonas !== 1 ? withRolePersonas(staff5) : staff5;
    // The Team Lead SP holds what its Sales Professionals do (2026-12-25; usersTeams.jsx), once, in the sample CRM.
    const staff7 = SEED && loaded.leadHoldsTeam !== 1 ? withLeadHoldsTeam(staff6) : staff6;
    const staff8 = SEED && loaded.salesBrandOff !== 1 ? withSalesBrandOff(staff7) : staff7;
    // Quotes are made on Deals only, once, in the sample CRM (2026-12-29; usersTeams.jsx withQuotesOnDeals) — a permission, changed in Edit Permissions.
    const staff9 = SEED && loaded.quotesOnDeals !== 1 ? withQuotesOnDeals(staff8) : staff8;
    // WhatsApp by role: sales on leads and deals, case managers on customers (2026-12-31; usersTeams.jsx withWhatsAppSides), once, in the sample CRM.
    const staff10 = SEED && loaded.whatsappSides !== 1 ? withWhatsAppSides(staff9) : staff9;
    // Case managers' and the Head CM's cards: cases only, no cash (2026-12-31; roleWidgets.jsx withCaseDashboards), once, in the sample CRM.
    const staff = SEED && loaded.caseDashboards !== 1 ? withCaseDashboards(staff10) : staff10;
    const withMember0 = withSessionMember(SEED && loaded.mockPersonas !== MOCK_PERSONAS_VERSION ? withMockPersonas({...staff, teams:base.teams}) : staff, SESSION && {...SESSION, ...(shared ? {name:shared.name} : {})});
    // The Organization's users given this CRM instance (ERP Settings → Users) who aren't in its Users yet join them; everyone keeps their shared name.
    const withMember = {...withMember0, users:[...withMember0.users, ...crmUsersToAdd(withMember0.users)].map(u => {
      const d = orgUserByEmail(u.email);
      return d && d.name !== u.name ? {...u, name:d.name} : u; })};
    return migrateDataModel({...base, ...withMember, associations,
      // Workflows were cleared once (WORKFLOWS_CLEARED): what's saved since is kept.
      workflows: saved.workflowsCleared === WORKFLOWS_CLEARED ? (saved.workflows || []) : [], workflowsCleared:WORKFLOWS_CLEARED,
      pipelines:withSeeded(saved.pipelines && saved.pipelines.filter(p => !SPLIT_AC_PIPELINES.includes(p.id)), d.pipelines, saved.seededPipelines), seededPipelines:d.pipelines.map(p => p.id),
      seededDeals:SAMPLE_DEALS().map(x => x.id), seededContacts:SAMPLE_CONTACTS.map(c => c.id), seededCustomers:SAMPLE_CUSTOMERS().map(c => c.id),
      ...(!v2 && saved.emailTemplates ? {emailTemplates:saved.emailTemplates} : {}),
      ...(SEED ? {mockPersonas:MOCK_PERSONAS_VERSION, migrationPresets:1, layoutTicks:1, profileTicks:1, callReviewScopes:1, caseManagerMyDay:1, rolePersonas:1, leadHoldsTeam:1, salesBrandOff:1, quotesOnDeals:1, whatsappSides:1, caseDashboards:1, countryTemplates:1, templatePlans:1, mockEnrollGroup:1, mockFailedEmails:1, mockPersonaRecords:1, mockMyDayLeads:1, mockMustafaBusy:1, mockActivityGoals:1, mockCommission:1, mockMyDaySignals:1, mockMyDayTrail:1} : {}),
      // The Australia and Canada quote templates (2026-12-29; quotes.jsx), once, in the sample CRM.
      ...(SEED && loaded.countryTemplates !== 1 && loaded.quoteTemplates ? {quoteTemplates:withCountryTemplates(loaded.quoteTemplates)} : {}),
      // The sample quote templates' payment plans, once (2026-12-29).
      ...(SEED && loaded.templatePlans !== 1 && loaded.quoteTemplates ? {quoteTemplates:withTemplatePlans(loaded.countryTemplates !== 1 ? withCountryTemplates(loaded.quoteTemplates) : loaded.quoteTemplates)} : {}),
      // HOF Partners' quote templates (2026-12-29; partnerQuotes.jsx), once, in a branch made from the accounting template.
      ...(CRM_TEMPLATE === 'accounting' && loaded.partnerTemplates !== 1 ? {partnerTemplates:1, quoteTemplates:withPartnerTemplates(loaded.quoteTemplates || [])} : {}),
      ...(crmSignature ? {mockSignature:MOCK_SIGNATURE_VERSION} : {}),
      // The sample email templates and sequences, once (workflows.jsx withMockEmails).
      ...(SEED && loaded.mockEmails !== MOCK_EMAILS_VERSION ? withMockEmails(loaded) : {})});
  });
  // Times show in the signed-in person's time zone (theirs, else Settings → Defaults') — before anything is formatted.
  applyTimeZone(settingsData.defaults);
  React.useEffect(() => { persistSlice('settings', settingsData); }, [settingsData]);
  // One identity per person: this CRM's Users among the Organization's users, each with this instance (workspaces.jsx).
  React.useEffect(() => { syncOrgUsers(settingsData.users); }, [settingsData.users]);
  // The employees go back to their People instances' stores (workspaces.jsx).
  useOrg();   // ERP Settings changes apply at once
  React.useEffect(() => { try { saveEmployees(settingsData.people || []); } catch(e){ console.warn('HOF ERP: could not save People', e); } }, [settingsData.people]);
  setTeamDirectory(settingsData.teams || []);
  setUserDirectory([...settingsData.users, ...(settingsData.deletedUsers || []).filter(x => !settingsData.users.some(u => u.id === x.id)).map(x => ({...x, deleted:true}))]);   // user IDs on records read as names — a deleted user's too, in their history
  // Who's signed in: the user with the session's email in this CRM instance.
  const sessionUser = SESSION && settingsData.users.find(u => String(u.email || '').toLowerCase() === String(SESSION.email).toLowerCase());
  // Their role is their Permission Preset here — none set is no role (not an administrator).
  if(sessionUser) Object.assign(CURRENT_USER, {name:sessionUser.name, email:sessionUser.email, role:sessionUser.preset || ''});
  // An ERP Admin (workspaces.jsx): no user here — every check allows them.
  else if(isErpAdmin()) Object.assign(CURRENT_USER, {name:erpAdminSelf().name, email:erpAdminSelf().email, role:'ERP Admin', orgRole:'ERP Admin'});
  const prevSettings = savedSlice('settings') || WF_SAVED || {};
  /* The business data (businessData.jsx, ≈1,000 contacts with their deals, customers, CCLs,
     payment terms and history) — added once to the sample workspace's records, by id: never over a
     record that exists, never twice (`seededBusiness`), so records deleted later stay deleted. */
  const [biz] = React.useState(() => SEED && prevSettings.seededBusiness !== BUSINESS_DATA_VERSION
    ? generateBusinessData({users:settingsData.users,
        takenNames:(savedSlice('contacts') || SAMPLE_CONTACTS).map(c => c.name)}) : null);
  /* The sample CRM's Daily Activity targets for Mustafa (goals.jsx) and its commission plan (commission.jsx), once each. */
  React.useEffect(() => {
    if(!SEED) return;
    if(prevSettings.mockActivityGoals !== 1 && (settingsData.users || []).some(u => u.id === 'mustafa')) setSettingsData(s => ({...withSampleActivityGoals(s), mockActivityGoals:1}));
    if(prevSettings.mockCommission !== 1) setSettingsData(s => ({...withSampleCommission(s), mockCommission:1}));
  }, []);
  /* The sample Employee's own business, once (`mockMustafaBusy`, 2026-11-20): Mustafa — the persona My Day
     and the Personal dashboard are reviewed as — gets leads, deals, customers, CCLs, payments and history
     of his own from the last months (generateBusinessData `only`), a Cash Received and a Deals Created
     goal for the month, and his dashboard laid out Time Clock first, My Day beside it — a busy dashboard. */
  const [bizMine] = React.useState(() => {
    if(!SEED || prevSettings.mockMustafaBusy === 1 || !(settingsData.users || []).some(u => u.id === 'mustafa')) return null;
    const leads = [...(savedSlice('contacts') || SAMPLE_CONTACTS), ...((biz && biz.contacts) || [])];
    return generateBusinessData({users:settingsData.users, takenNames:leads.map(c => c.name),
      only:{ownerId:'mustafa', count:110, maxAgeDays:200, seed:115, tag:'m', firstContactId:Math.max(5001, idFloorOf(leads)), dealBase:5000, custBase:5000, quoteNo:5000}});
  });
  const withBiz = (list, key) => [biz, bizMine].reduce((acc, b) => { if(!b || !b[key]) return acc; const have = new Set((acc || []).map(x => String(x.id))); return [...(acc || []), ...b[key].filter(x => !have.has(String(x.id)))]; }, list);
  const withBizMap = (map, key) => [biz, bizMine].reduce((acc, b) => !b || !b[key] ? acc : {...Object.fromEntries(Object.entries(b[key]).filter(([id]) => !(acc || {})[id])), ...(acc || {})}, map);
  React.useEffect(() => { if(biz) setSettingsData(s => ({...s, seededBusiness:biz.version})); }, []);
  React.useEffect(() => { if(bizMine) setSettingsData(s => { const g = s.goals || {}, mine = (o) => ({...(o || {}), mustafa:{monthly:null, ...((o || {}).mustafa || {})}});
    const users = mine(g.users), deals = mine((g.deals || {}).users);
    if(users.mustafa.monthly == null) users.mustafa.monthly = 120000;
    if(deals.mustafa.monthly == null) deals.mustafa.monthly = 12;
    return {...s, mockMustafaBusy:1, goals:{period:'monthly', ...g, users, deals:{...(g.deals || {}), users:deals}}}; }); }, []);
  // Deal records — kept here so they survive leaving the Deals page (they read users / pipelines from Settings).
  const [deals, setDealsRaw] = React.useState(() => {
    const v2 = savedSlice('deals'), DAY_TIME = /, \d{1,2}:\d{2}\s?[AP]M$/;
    const closeDay = (settingsData.properties || []).some(p => p.objectId === 'deals' && p.key === 'closeDate' && propertyTypeId(p.type) === 'Date');
    const legacy = !v2 && WF_SAVED && WF_SAVED.deals ? WF_SAVED.deals.map(d => linkSavedDeal(SPLIT_AC_PIPELINES.includes(d.pipeline) ? {...d, pipeline:'australia-canada'} : d)) : null;
    return withBiz(withSampleValues(withStageEntry(withSeeded(v2 || legacy, seedList(SAMPLE_DEALS), prevSettings.seededDeals)), SAMPLE_DEALS(), ['email', 'phone', 'dealType', 'source', 'actualCloseDate']), 'deals')
      // A deal's contacts (`contactIds`, none to start with); its owner is a user ID.
      .map(x => ({...withContactIds(x), owner:userIdOf(x.owner, settingsData.users)}))
      // Postponed became an open stage (2026-11-11): deals saved in it lose the Actual Close Date it gave them, once.
      .map(x => savedSlice('postponedOpen') || x.stage !== 'postponed' || !x.actualCloseDate ? x : {...x, actualCloseDate:''})
      // Expected Close Date is a date (2026-11-11): one saved with a time keeps only its day.
      .map(x => closeDay && DAY_TIME.test(x.closeDate || '') ? {...x, closeDate:x.closeDate.replace(DAY_TIME, '')} : x);
  });
  React.useEffect(() => { persistSlice('postponedOpen', true); }, []);
  // Each deal's activity history (keyed by deal id), as Contacts keep theirs; sample deals added since get theirs.
  const [dealActivities, setDealActivities] = React.useState(() => {
    // Sample activity comes with the documents clients emailed (files.jsx).
    const sample = SEED ? withUpcomingMeetings(withSampleAttachments(SAMPLE_DEAL_ACTIVITIES(SAMPLE_DEALS(), settingsData.users)), 6) : {};
    const v2 = savedSlice('dealActivities');
    const saved = v2 || (WF_SAVED && WF_SAVED.dealActivities ? reviveActivities(WF_SAVED.dealActivities) : null);
    const merged = saved ? {...Object.fromEntries(Object.entries(sample).filter(([id]) => !(id in saved) && !(prevSettings.seededDeals || []).includes(id))), ...saved} : sample;
    return withTaskStatuses(withBizMap(withWorkflowSampleCalls(merged, settingsData.users), 'dealActivities'), prevSettings.taskPipelines);
  });
  /* Contact records — here (not inside Contacts) so a workflow prompt can create a contact, and
     Deals can show a deal's contact. Their activity and Customer Profiles are here for the same
     reason. Saved; the owner is a user ID (the sample data names the owner). */
  const [contacts, setContacts] = usePersistedState('contacts', () =>
    seedList(() => SAMPLE_CONTACTS).map(c => ({...c, owner:userIdOf(c.owner, settingsData.users)})), (cs) => withBiz(cs, 'contacts'));
  /* The Type of Lead stages this branch has. The rules below are written for the standard stages
     (Not Assigned, Assigned, Contacted, Not Responded …): each applies only where its stage exists —
     a branch with stages of its own (2026-11-30) isn't
     pushed into stages it doesn't have; there a new lead starts in its first stage. */
  const leadStages = React.useMemo(() => ((objectPipelines(settingsData, 'contacts').find(p => p.id === 'typesOfContact') || {}).stages || []).map(st => st.value), [settingsData.pipelines]);
  const standardLeadStages = leadStages.includes('Not Assigned') && leadStages.includes('Assigned');
  // Leads saved in a Type of Lead stage that's gone, or out of step with their owner, take a current one (board.jsx withoutRemovedStage).
  React.useEffect(() => { if(standardLeadStages && contacts.some(c => withoutRemovedStage(c, leadStages) !== c)) setContacts(cs => cs.map(c => withoutRemovedStage(c, leadStages))); }, []);
  /* Type of Lead follows the owner (Mohsin, 2026-11-19): a Not Assigned lead given an owner moves to
     Assigned; a lead whose owner is removed moves back to Not Assigned; a new lead takes the stage
     its owner gives it when none was chosen. Whoever or whatever changed the owner (a person, a
     bulk action, a workflow, an import). */
  const leadOwnersSeen = React.useRef(null);
  React.useEffect(() => {
    const prev = leadOwnersSeen.current;
    leadOwnersSeen.current = new Map(contacts.map(c => [String(c.id), c.owner || '']));
    if(!prev) return;
    const next = (c) => { const was = prev.get(String(c.id)), now = c.owner || '';
      // Stages of its own: only a new lead with no stage yet is placed — in the first one.
      if(!standardLeadStages) return was === undefined && !c.contactType && leadStages.length ? leadStages[0] : null;
      if(was === undefined) return !now ? (c.contactType !== 'Not Assigned' ? 'Not Assigned' : null) : (!c.contactType || c.contactType === 'Not Assigned') ? 'Assigned' : null;
      if(was === now) return null;
      return !now ? (c.contactType !== 'Not Assigned' ? 'Not Assigned' : null) : (!was && (!c.contactType || c.contactType === 'Not Assigned')) ? 'Assigned' : null; };
    const moves = new Map(contacts.map(c => [String(c.id), next(c)]).filter(([, v]) => v));
    if(moves.size) setContacts(cs => cs.map(c => moves.has(String(c.id)) ? {...c, contactType:moves.get(String(c.id))} : c));
  }, [contacts]);
  /* Leads' manual pipelines (2026-11-27): once Leads have one, every lead not in one of them — saved
     before, or made where nothing placed it — is placed in the first one's first stage, written once
     (dataModel.jsx recordEntryStage). Type of Lead stays as it was, beside it. */
  React.useEffect(() => {
    const entry = recordEntryStage(settingsData, 'contacts');
    if(!entry.pipeline || !contacts.some(c => !inRecordPipeline(settingsData, 'contacts', c))) return;
    setContacts(cs => cs.map(c => inRecordPipeline(settingsData, 'contacts', c) ? c : {...c, ...entry}));
  }, [settingsData.pipelines, contacts]);
  // Sample contacts saved before Industry was defined get its mocked value.
  React.useEffect(() => { if(contacts.some(c => c.industry === undefined)) setContacts(cs => withSampleValues(cs, SAMPLE_CONTACTS, ['industry'])); }, []);
  const [contactActivities, setContactActivities] = usePersistedState('contactActivities', () => SEED ? withUpcomingMeetings(withSampleAttachments(generateActivities(SAMPLE_CONTACTS)), 9) : {},
    (m) => withTaskStatuses(withBizMap(m, 'contactActivities'), prevSettings.taskPipelines));
  /* Type of Lead also follows reach (2026-11-20, myDay.jsx leadStageByReach): a lead's first contact moves it from
     Assigned or Not Responded to Contacted; two unanswered calls with no contact yet move it from
     Assigned to Not Responded. Only for a lead whose activity has just changed — not for what was there. */
  const leadActsSeen = React.useRef(null);
  React.useEffect(() => {
    const prev = leadActsSeen.current;
    leadActsSeen.current = contactActivities;
    if(!prev || prev === contactActivities) return;
    const moves = new Map();
    contacts.forEach(c => { const acts = contactActivities[c.id]; if(!acts || acts === prev[c.id]) return;
      const to = leadStageByReach(c, acts); if(to && to !== c.contactType && leadStages.includes(to)) moves.set(String(c.id), to); });
    if(moves.size) setContacts(cs => cs.map(c => moves.has(String(c.id)) ? {...c, contactType:moves.get(String(c.id))} : c));
  }, [contactActivities]);
  // Sample calls, emails and notes for Run Customer Profile to read (a few sample contacts; added once).
  React.useEffect(() => { if(SEED) setContactActivities(m => withSampleProfileSources(m, contacts)); }, []);
  /* Customer records and their activity — here so contacts and deals can create customers and show
     theirs. A customer's contacts (`contactIds`) and deals (`dealIds`) are optional links. Sample
     customers are added once (deleted ones stay deleted); customers saved in the earlier shape are
     brought in line (migrateCustomer). */
  const [customers, setCustomersRaw] = React.useState(() => {
    const pipes = recordPipelines(settingsData, 'customers');
    return withBiz(withSampleValues(withStageEntry(withSeeded(savedSlice('customers'), seedList(SAMPLE_CUSTOMERS), prevSettings.seededCustomers)), SAMPLE_CUSTOMERS(), ['status', 'source', 'customerSince', 'company']), 'customers')
      .map(c => ({...migrateCustomer(c, pipes, deals), owner:userIdOf(c.owner, settingsData.users)}))
      // Customer Source "Contact" reads "Lead" (2026-11-19), once — with the settings' `leadNames` (dataModel.jsx withLeadNames).
      .map(c => !prevSettings.leadNames && c.source === 'Contact' ? {...c, source:'Lead'} : c);
  });
  const [customerActivities, setCustomerActivities] = React.useState(() => {
    const sample = SEED ? withUpcomingMeetings(withSampleAttachments(SAMPLE_CUSTOMER_ACTIVITIES(SAMPLE_CUSTOMERS(), settingsData.users)), 3) : {};
    const saved = savedSlice('customerActivities');
    return withTaskStatuses(withBizMap(saved ? {...Object.fromEntries(Object.entries(sample).filter(([id]) => !(id in saved) && !(prevSettings.seededCustomers || []).includes(id))), ...saved} : sample, 'customerActivities'), prevSettings.taskPipelines);
  });
  // Sample enrollments in the sample email sequences: added once, with the sequences (templates.jsx).
  React.useEffect(() => {
    if(!SEED || prevSettings.mockEmails === MOCK_EMAILS_VERSION) return;
    const add = sampleSequenceEnrollments({contacts, deals, customers}, settingsData);
    const into = (list) => (m) => Object.keys(list).length ? {...m, ...Object.fromEntries(Object.entries(list).map(([id, acts]) =>
      [id, [...acts.filter(a => !(m[id] || []).some(x => x.id === a.id)), ...(m[id] || [])].sort((a, b) => new Date(b.at) - new Date(a.at))]))} : m;
    setContactActivities(into(add.contacts)); setDealActivities(into(add.deals)); setCustomerActivities(into(add.customers));
  }, []);
  // A sample running instance for Settings → Sequence Control: twelve contacts enrolled together, once (templates.jsx).
  React.useEffect(() => {
    if(!SEED || prevSettings.mockEnrollGroup === 1) return;
    const add = sampleGroupEnrollment({contacts, deals, customers}, settingsData);
    setContactActivities(m => ({...m, ...Object.fromEntries(Object.entries(add).filter(([id]) => !(m[id] || []).some(a => a.type === 'email' && a.status === 'scheduled' && a.sequenceId === 'es-onboarding'))
      .map(([id, acts]) => [id, [...acts.filter(a => !(m[id] || []).some(x => x.id === a.id)), ...(m[id] || [])].sort((a, b) => new Date(b.at) - new Date(a.at))]))}));
  }, []);
  // Sample failed emails for Emails → Failed and Sequence Control's Failed (2026-12-08), once (templates.jsx sampleFailedEmails).
  React.useEffect(() => {
    if(!SEED || prevSettings.mockFailedEmails === 1) return;
    const add = sampleFailedEmails({contacts, deals, customers}, settingsData);
    const into = (list) => (m) => Object.keys(list).length ? {...m, ...Object.fromEntries(Object.entries(list).map(([id, acts]) =>
      [id, [...acts.filter(a => !(m[id] || []).some(x => x.id === a.id)), ...(m[id] || [])].sort((a, b) => new Date(b.at) - new Date(a.at))]))} : m;
    setContactActivities(into(add.contacts)); setDealActivities(into(add.deals));
  }, []);
  // Mustafa, the sample Employee, has records of his own, once (usersTeams.jsx personaRecords): theirs to start with — no owner change in their history.
  React.useEffect(() => {
    if(!SEED || prevSettings.mockPersonaRecords === 1) return;
    const give = personaRecords({contacts, deals, customers}), from = give.from.map(id => userLabel(id));
    const own = (ids) => (list) => list.map(r => ids.has(String(r.id)) ? {...r, owner:give.to} : r);
    const tasks = (ids) => (m) => Object.fromEntries(Object.entries(m).map(([id, acts]) => [id, ids.has(String(id)) ? acts.map(a => a.type === 'task' && from.includes(a.assignee) ? {...a, assignee:userLabel(give.to)} : a) : acts]));
    setContacts(own(give.contacts)); setDealsRaw(own(give.deals)); setCustomersRaw(own(give.customers));
    setContactActivities(tasks(give.contacts)); setDealActivities(tasks(give.deals)); setCustomerActivities(tasks(give.customers));
  }, []);
  /* My Day's sample leads, once (myDay.jsx myDaySampleLeads — `mockMyDayLeads`): new leads not contacted
     yet for the three test personas, a few already called with no answer. Added as they are — no workflow runs on them. */
  React.useEffect(() => {
    if(!SEED || prevSettings.mockMyDayLeads === 1) return;
    const day = 86400000, label = (t) => new Date(t).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'});
    const made = myDaySampleLeads().filter(x => !contacts.some(c => c.email === x.values.email)).map(x => { const id = newRecordId('contacts'), at = Date.now() - x.daysAgo * day - 3 * 3600000;
      const call = (n, outcome, when, mins) => ({id:`md-${id}-${n}`, contactId:id, type:'call', logged:true, outcome, durationMin:mins, body:'', direction:'outbound', source:'team', by:userLabel(x.owner), at:new Date(when)});
      return {record:{...newContactRecord(id, {...x.values, owner:x.owner, contactType: x.touchDaysAgo ? 'Contacted' : x.tries ? 'Not Responded' : 'Assigned'}), created:label(at)},
        acts:[...Array.from({length:x.tries}, (_, n) => call(n, 'No answer', at + (n + 1) * 5 * 3600000, 0)),
          ...(x.touchDaysAgo ? [call('t', 'Connected', Date.now() - x.touchDaysAgo * day - 2 * 3600000, 12)] : []),
          ...(x.task ? [{id:`md-${id}-k`, contactId:id, type:'task', source:'team', by:userLabel(x.owner), assignee:userLabel(x.owner), title:x.task, description:'', status:'notStarted', taskType:'To-do',
            at:new Date(Date.now() - x.touchDaysAgo * day), ...taskDueValue(ymdOf(new Date()), '')}] : [])].sort((p, q) => new Date(q.at) - new Date(p.at))}; });
    if(!made.length) return;
    setContacts(cs => [...cs, ...made.map(m => m.record)]);
    setContactActivities(m => ({...m, ...Object.fromEntries(made.map(x => [x.record.id, x.acts]))}));
  }, []);
  // Sample tasks saved before they had descriptions get theirs (activities.jsx).
  React.useEffect(() => { setContactActivities(withSampleTaskDescriptions); setDealActivities(withSampleTaskDescriptions); setCustomerActivities(withSampleTaskDescriptions); }, []);
  React.useEffect(() => { persistSlice('customers', customers); }, [customers]);
  React.useEffect(() => { persistSlice('customerActivities', customerActivities); }, [customerActivities]);
  /* Act As (2026-12-01; store.jsx ACTING_AS): an activity or a reply recorded while someone acts as
     this user shows as theirs with the actor's preset — "Ali Noor (Compliance)" —, `actedBy` keeping
     who did it and `actingAs` whose it is (a Gmail send goes from their mailbox — gmail.jsx). What was
     there when the session opened is left alone. */
  const actBase = React.useRef(null);
  React.useEffect(() => {
    if(!ACTING_AS) return;
    const maps = {contacts:contactActivities, deals:dealActivities, customers:customerActivities};
    const setters = {contacts:setContactActivities, deals:setDealActivities, customers:setCustomerActivities};
    const all = (f) => Object.values(maps).forEach(m => Object.values(m || {}).forEach(list => (list || []).forEach(f)));
    if(!actBase.current){ const base = new Set(); all(a => { base.add(a.id); (a.replies || []).forEach(r => base.add(r.id)); }); actBase.current = base; return; }
    const base = actBase.current, me = CURRENT_USER.name, uid = (accessUser() || {}).id || null;
    const stamp = (x) => ({...x, by:actorName(), actedBy:{id:ACTING_AS.id, name:ACTING_AS.name}, actingAs:uid});
    Object.keys(maps).forEach(o => { let changed = null;
      Object.entries(maps[o] || {}).forEach(([rid, list]) => { let touched = false;
        const next = (list || []).map(a => { let b = a;
          if(!base.has(a.id)){ base.add(a.id); if(!a.actedBy && (a.by === me || (a.source === 'you' && !a.by))){ b = stamp(a); touched = true; } }
          if(Array.isArray(a.replies) && a.replies.some(r => !base.has(r.id))){ let mine = false;
            const rs = a.replies.map(r => { if(base.has(r.id)) return r; base.add(r.id); if(!r.actedBy && r.by === me){ mine = true; return stamp(r); } return r; });
            if(mine){ b = {...b, replies:rs}; touched = true; } }
          return b; });
        if(touched) (changed = changed || {})[rid] = next; });
      if(changed) setters[o](m => ({...m, ...Object.fromEntries(Object.entries(changed).map(([rid, next]) => [rid, (m[rid] || []).map(a => next.find(x => x.id === a.id) || a)]))}));
    });
  }, [contactActivities, dealActivities, customerActivities]);
  const [profileFacts, setProfileFacts] = usePersistedState('profileFacts', {});   // {contactId: {fieldKey: fact}}
  const [profiles, setProfiles] = usePersistedState('profiles', {});               // {contactId: {templateId: profile}} — one per person, shown on their deals too
  /* IDs are never reused: the counters start past every ID already in use — records, and the
     contacts deals or profiles still point at. */
  ensureIdFloor('contacts', idFloorOf([...contacts, ...deals.flatMap(x => contactIdsOf(x).map(id => ({id}))), ...Object.keys(profiles).map(Number).map(id => ({id}))]));
  ensureIdFloor('deals', idFloorOf(deals));
  ensureIdFloor('customers', idFloorOf(customers));
  /* Customer Profile forms (Settings → Customer Profile) and what each person's say:
     {contactId: {formId: {values, meta:{fieldId:{source, at…}}, updatedAt}}} — one current set
     per form. */
  setProfileFormsLive(settingsData.profileForms);
  const [profileFormData, setProfileFormData] = usePersistedState('profileFormData', {});
  setProfileHolders(profileFormData);   // whose profile a record shows (board.jsx profileHolderId)
  setLinkAssociations(settingsData.associations);   // how many records each link allows (dataModel.jsx linkRule)
  /* Customer Profile is off for a person until templates are enabled for them (`_enabled`, in the
     order enabled — the first is what their profile shows to start with); `_type`: the one shown.
     Saved before this: the one chosen, then those with answers. Filling a template in enables it. */
  const formIds = (settingsData.profileForms || []).map(f => f.id);
  const enabledIn = (mine) => [...new Set(Array.isArray(mine._enabled) ? mine._enabled : [mine._type, ...formIds.filter(id => mine[id])].filter(Boolean))].filter(id => formIds.includes(id));
  const withEnabled = (mine, ids) => ({...mine, _enabled:[...new Set([...enabledIn(mine), ...ids])]});
  /* "Customer Profile created / updated" on the trail (2026-11-18, decided: on every
     linked record) — the person's contact and each of its deals and customers; a profile held by a
     deal or customer without a contact, on that record. */
  const logProfile = (holderId, formId, action, extra) => {
    const form = (settingsData.profileForms || []).find(f => f.id === formId) || {};
    const act = {type:'profile', action, formId, formName:form.name || 'Customer Profile', source:'you', by:CURRENT_USER.name, ...(extra || {})};
    const isContact = contacts.some(c => sameId(c.id, holderId));
    const targets = isContact ? [['contacts', contacts.find(c => sameId(c.id, holderId)).id],
        ...deals.filter(d => contactIdsOf(d).some(id => sameId(id, holderId))).map(d => ['deals', d.id]),
        ...customers.filter(c => contactIdsOf(c).some(id => sameId(id, holderId))).map(c => ['customers', c.id])]
      : [[recordObjectOf(holderId), holderId]];
    targets.forEach(([o, id]) => hubAdd(o, id, act));
  };
  const saveProfileForm = (contactId, formId, {values, meta}) => {
    logProfile(contactId, formId, ((profileFormData[contactId] || {})[formId]) ? 'updated' : 'created');
    setProfileFormData(m => ({...m, [contactId]:{...withEnabled(m[contactId] || {}, [formId]), [formId]:{values, meta, updatedAt:new Date().toISOString()}}}));
  };
  // One answer edited in place (its source: Manual).
  const saveProfileField = (contactId, formId, fieldId, value) => {
    const form = (settingsData.profileForms || []).find(f => f.id === formId) || {}, field = (form.fields || []).find(f => f.id === fieldId) || {};
    logProfile(contactId, formId, ((profileFormData[contactId] || {})[formId]) ? 'updated' : 'created', {field:field.label || 'Property', fieldId, value:value === '' || value == null ? '' : String(value)});
    saveProfileFieldRaw(contactId, formId, fieldId, value);
  };
  const saveProfileFieldRaw = (contactId, formId, fieldId, value) => setProfileFormData(m => {
    const mine = withEnabled(m[contactId] || {}, [formId]), cur = mine[formId] || {values:{}, meta:{}};
    const values = {...cur.values}, meta = {...(cur.meta || {})};
    if(value === '' || value == null){ delete values[fieldId]; delete meta[fieldId]; } else { values[fieldId] = value; meta[fieldId] = {source:'manual', at:new Date().toISOString()}; }
    return {...m, [contactId]:{...mine, [formId]:{values, meta, updatedAt:new Date().toISOString()}}};
  });
  // Customer Profile Type: the enabled template the person's profile shows (none while it's off).
  const profileEnabledOf = (cid) => enabledIn(profileFormData[cid] || {});
  const profileTypeOf = (cid) => { const on = profileEnabledOf(cid), own = (profileFormData[cid] || {})._type; return on.includes(own) ? own : on[0] || null; };
  // Showing a template enables it; enabling more shows the first of them when none was shown.
  const setProfileType = (cid, formId) => setProfileFormData(m => ({...m, [cid]:{...withEnabled(m[cid] || {}, [formId]), _type:formId}}));
  const enableProfiles = (cid, ids) => setProfileFormData(m => { const mine = m[cid] || {}, was = enabledIn(mine);
    return {...m, [cid]:{...withEnabled(mine, ids), _type: was.includes(mine._type) ? mine._type : was[0] || ids[0]}}; });
  /* The person's templates as ticked in Customer Profile settings: unticked ones are turned off
     (their answers are kept, back if ticked again), newly ticked ones added after the others. */
  const setEnabledProfiles = (cid, ids) => setProfileFormData(m => { const mine = m[cid] || {}, was = enabledIn(mine);
    const next = [...was.filter(id => ids.includes(id)), ...ids.filter(id => !was.includes(id))];
    return {...m, [cid]:{...mine, _enabled:next, _type: next.includes(mine._type) ? mine._type : next[0] || null}}; });
  // Sample profiles for a few sample people (added once).
  React.useEffect(() => { if(SEED) setProfileFormData(m => withSampleProfileData(m, contacts)); }, []);
  const profileFormsStore = {forms:settingsData.profileForms || [], data:profileFormData, save:saveProfileForm, saveField:saveProfileField, typeOf:profileTypeOf, setType:setProfileType, enabledOf:profileEnabledOf, enable:enableProfiles, setEnabled:setEnabledProfiles,
    // The profile holder's activity: a contact's — a lead's or customer's own where it holds the profile (HOF Partners).
    // What the person said anywhere: a contact's own activity and its deals' and customers' (a lead's or customer's own, without Contacts).
    activitiesOf:(cid) => contactActivities[cid] ? [...contactActivities[cid], ...deals.filter(d => contactIdsOf(d).some(id => sameId(id, cid))).flatMap(d => dealActivities[d.id] || []),
      ...customers.filter(x => contactIdsOf(x).some(id => sameId(id, cid))).flatMap(x => customerActivities[x.id] || [])] : dealActivities[cid] || customerActivities[cid] || []};
  // `profiles`: what each person has filled in (Create Deal offers a profile when there's none).
  const profileStore = {profiles:profileFormData, facts:profileFacts};
  /* Permissions apply to the signed-in user. Registered for every permission check (usersTeams.jsx)
     with the users (teams) and each record's owner history. */
  // Found by email (two people can share a name).
  const signedInUser = (sessionUser && settingsData.users.find(u => u.id === sessionUser.id)) || settingsData.users.find(u => sameEmail(u.email, CURRENT_USER.email)) || null;
  // Task pipelines (Settings → Tasks), for every task's stage (activities.jsx).
  setMoneyDefaults(settingsData.defaults);   // the default currency and exchange rates (Settings → Defaults)
  setTaskPipelines(taskPipelinesOf(settingsData));
  setContactPipelines(objectPipelines(settingsData, 'contacts'));
  /* The Type of Lead stages of 2026-11-19 (board.jsx CONTACT_TYPE_STAGES), once: the saved pipeline
     takes them (a stage kept by name keeps its settings) and the Type of Lead property its options. */
  React.useEffect(() => {
    if(settingsData.leadStagesV1) return;
    setSettingsData(d => ({...d, leadStagesV1:true,
      pipelines:(d.pipelines || []).map(p => p.id !== 'typesOfContact' ? p
        : {...p, stages:CONTACT_TYPE_STAGES.map(st => ({type:'open', ...((p.stages || []).find(x => x.value === st.value) || {}), id:st.id, label:st.label, value:st.value}))}),
      properties:(d.properties || []).map(p => p.objectId === 'contacts' && p.key === 'contactType' ? {...p, options:LEAD_STAGE_VALUES.slice()} : p)}));
  }, []);
  setStagePipelines(settingsData.pipelines);
  setObjectNames(settingsData.objects);
  setOwnerLabels(settingsData.properties);   // owners named by each record type's owner property (board.jsx)
  setAccessContext({user:signedInUser, users:settingsData.users, data:settingsData,
    history:(object, id) => object === 'contacts' ? contactActivities[id] : object === 'deals' ? dealActivities[id] : object === 'customers' ? customerActivities[id] : []});
  /* The workflow engine: every deal and customer change goes through engine.setDeals /
     engine.setCustomers, which record stage entry times and owner history and emit the events
     workflows run on. */
  // Quotes, forms and payment terms (declared before the engine, which reads quotes and payment terms).
  const [quotes, setQuotes] = usePersistedState('quotes', () => SEED ? SAMPLE_QUOTES() : [], (qs) => { const l = withBiz(qs, 'quotes'); return SEED ? l.map(q => isSampleQuote(q) ? quoteWithoutServices(q) : q) : l; });
  /* My Day's sample signals, once (`mockMyDaySignals`, 2026-11-20 — myDay.jsx): on Mustafa's own records,
     so the Follow-ups tab and Meetings Today can be reviewed — a quote its client opened two hours ago,
     a quote sent and left unanswered, a lead that replied after a silence, a deal passed to him by Ali,
     and a meeting today. Each only where one of his records fits. */
  const signalsMocked = React.useRef(false);
  React.useEffect(() => {
    // Once his sample business is there (it's added just after the first load).
    if(!SEED || signalsMocked.current || prevSettings.mockMyDaySignals === 1 || !deals.some(d => d.owner === 'mustafa')) return;
    signalsMocked.current = true;
    const now = Date.now(), day = 86400000, timeOf = (a) => new Date(a.at).getTime() || 0;
    const last = (acts) => Math.max(0, ...(acts || []).filter(a => ['call', 'email', 'meeting', 'task', 'note'].includes(a.type) && timeOf(a) <= now).map(timeOf));
    const open = deals.filter(d => d.owner === 'mustafa' && (recordStageType('deals', d) || 'open') === 'open'), used = new Set();
    const take = (list, ok) => { const r = list.find(x => !used.has(x.id) && ok(x)); if(r) used.add(r.id); return r || null; };
    const sent = quotes.filter(q => q.status === 'sent' && !q.viewedAt && q.object === 'deals' && open.some(d => d.id === q.recordId));
    const dealOf = (q) => open.find(d => d.id === q.recordId);
    const opened = sent.find(q => !used.has(q.recordId)); if(opened) used.add(opened.recordId);
    const quiet = sent.find(q => !used.has(q.recordId) && now - last(dealActivities[q.recordId]) >= 10 * day); if(quiet) used.add(quiet.recordId);
    const passed = take(open, d => now - last(dealActivities[d.id]) > 2 * day), met = take(open, () => true);
    const lead = contacts.find(c => c.owner === 'mustafa' && now - last(contactActivities[c.id]) >= 8 * day && (contactActivities[c.id] || []).some(a => isRealTouch(a)));
    const at4 = new Date(); at4.setHours(16, 0, 0, 0);
    if(opened || quiet) setQuotes(qs => qs.map(q => opened && q.id === opened.id ? {...q, viewedAt:new Date(now - 2 * 3600000)} : quiet && q.id === quiet.id ? {...q, sentAt:new Date(now - 9 * day)} : q));
    const add = {...(opened ? {[opened.recordId]:[{id:`mds-view-${opened.id}`, dealId:opened.recordId, type:'quote', status:'viewed', title:`${opened.number} · ${opened.title}`, quoteId:opened.id, source:'client', by:'', at:new Date(now - 2 * 3600000)}]} : {}),
      ...(passed ? {[passed.id]:[{id:`mds-pass-${passed.id}`, dealId:passed.id, type:'ownerChange', from:'ali-noor', to:'mustafa', source:'team', by:'Waleed bin Zaman', at:new Date(now - day)}]} : {}),
      ...(met ? {[met.id]:[{id:`mds-meet-${met.id}`, dealId:met.id, type:'meeting', logged:false, status:'scheduled', at:at4, scheduledFor:at4, durationMin:30, title:'Proposal review', platform:'Google Meet', source:'team', by:'Mustafa'},
        // …and two tasks at a time today, for the daily calendar: a call back, and one with a Time Allowed.
        {id:`mds-task1-${met.id}`, dealId:met.id, type:'task', source:'team', by:'Ali Noor', assignee:'Mustafa', title:'Call back about the documents', description:'', status:'notStarted', taskType:'Call',
          pipelineId:DEFAULT_TASK_PIPELINE_ID, at:new Date(now - day), ...taskDueValue(ymdOf(new Date()), '11:00')},
        {id:`mds-task2-${met.id}`, dealId:met.id, type:'task', source:'team', by:'Ali Noor', assignee:'Mustafa', title:'Send the fee breakdown', description:'', status:'notStarted', taskType:'To-do',
          pipelineId:DEFAULT_TASK_PIPELINE_ID, allowedMin:30, at:new Date(now - day), ...taskDueValue(ymdOf(new Date()), '14:30')}]} : {})};
    if(Object.keys(add).length) setDealActivities(m => ({...m, ...Object.fromEntries(Object.entries(add).map(([id, list]) => [id, [...list, ...(m[id] || [])]]))}));
    if(lead) setContactActivities(m => ({...m, [lead.id]:[{id:`mds-reply-${lead.id}`, contactId:lead.id, type:'email', direction:'received', status:'received', source:'client', by:null,
      title:'Re: Your eligibility assessment', body:'Thank you for the details. I have spoken with my family and we would like to go ahead. What is the next step?', at:new Date(now - 5 * 3600000)}, ...(m[lead.id] || [])]}));
  }, [deals.length]);
  /* My Day's sample day, once (`mockMyDayTrail`, 2026-11-20): so the day's numbers read as a trail and My
     Calendar has a day in it, Mustafa gets calls made today on his open deals — some not answered, most
     connected, three of those marked qualified — two of his draft quotes sent today, and his latest won
     deal closed today. */
  const trailMocked = React.useRef(false);
  React.useEffect(() => {
    if(!SEED || trailMocked.current || prevSettings.mockMyDayTrail === 1 || !deals.some(d => d.owner === 'mustafa')) return;
    // After the sample signals are in (the effect above), so these calls go on other deals and leave the signals standing.
    if(prevSettings.mockMyDaySignals !== 1 && !Object.values(dealActivities).some(l => (l || []).some(a => String(a.id).startsWith('mds-')))) return;
    trailMocked.current = true;
    const now = Date.now(), start = new Date(); start.setHours(9, 10, 0, 0);
    const from = Math.min(start.getTime(), now - 3 * 3600000), span = Math.max(600000, now - 300000 - from);
    const open = deals.filter(d => d.owner === 'mustafa' && (recordStageType('deals', d) || 'open') === 'open' && !(dealActivities[d.id] || []).some(a => String(a.id).startsWith('mds-'))
      && !quotes.some(q => q.object === 'deals' && q.recordId === d.id && q.status === 'sent'));   // not the deals the sample signals stand on
    const outcomes = ['Connected', 'No answer', 'Connected, qualified', 'Connected', 'No answer', 'Connected', 'Connected, qualified', 'Connected', 'No answer', 'Connected, qualified', 'Connected'];
    const calls = Object.fromEntries(open.slice(0, outcomes.length).map((d, i) => { const o = outcomes[i];
      return [d.id, {id:`mdt-call-${d.id}`, dealId:d.id, type:'call', logged:true, outcome:o, durationMin: o === 'No answer' ? 0 : 6 + (i * 5) % 14, body:'', direction:'outbound', source:'team', by:'Mustafa', pointOfContact:'Mustafa',
        at:new Date(from + Math.round(span * (i + .5) / outcomes.length))}]; }));
    const drafts = quotes.filter(q => q.status === 'draft' && q.object === 'deals' && deals.some(d => d.id === q.recordId && d.owner === 'mustafa')).slice(0, 2);
    const sentAt = (i) => new Date(from + Math.round(span * (i ? .82 : .46)));
    if(drafts.length) setQuotes(qs => qs.map(q => { const i = drafts.findIndex(x => x.id === q.id); return i < 0 ? q : {...q, status:'sent', sentAt:sentAt(i), createdBy:'Mustafa'}; }));
    const sent = Object.fromEntries(drafts.map((q, i) => [q.recordId, {id:`mdt-quote-${q.id}`, dealId:q.recordId, type:'quote', status:'sent', title:`${q.number} · ${q.title}`, quoteId:q.id, source:'team', by:'Mustafa', at:sentAt(i)}]));
    setDealActivities(m => { const next = {...m}; [calls, sent].forEach(set => Object.entries(set).forEach(([id, a]) => { next[id] = [a, ...(next[id] || [])]; })); return next; });
    const won = deals.filter(d => d.owner === 'mustafa' && recordStageType('deals', d) === 'won').sort((a, b) => (b.stageEnteredAt || 0) - (a.stageEnteredAt || 0))[0];
    if(won) setDealsRaw(ds => ds.map(d => d.id === won.id ? {...d, actualCloseDate:storePropertyValue('Date & time', new Date(now - 3600000)), stageEnteredAt:now - 3600000} : d));
  }, [deals.length, dealActivities]);
  ensureIdFloor('quotes', quoteSeqFloor(quotes));   // quote numbers never fall back below one used (quotes.jsx)
  // Documents (Tools → Documents, documents.jsx): their numbers likewise.
  const [documents, setDocuments] = usePersistedState('documents', [], (ds) => (ds || []).map(upgradeDocument));   // saved before: one body (upgradeDocument)
  ensureIdFloor('documents', quoteSeqFloor(documents));
  // WhatsApp messages (Tools → WhatsApp, whatsapp.jsx), each on its lead, deal or customer; the sample CRM's sample chats, once.
  const [whatsapp, setWhatsApp] = usePersistedState('whatsapp', {messages:[], read:{}}, (s) => ({messages:[], read:{}, ...(s || {})}));
  React.useEffect(() => {
    if(!SEED || settingsData.mockWhatsApp === 3 || !contacts.length) return;   // 3: with a thread for each point of contact, no groups; the samples before it are replaced, what was written stays
    const add = sampleWhatsApp({contacts, deals, customers});
    setWhatsApp(({groups, ...s}) => ({...s, messages:[...add.messages, ...s.messages.filter(m => !String(m.id).startsWith('was-'))]})); setSettingsData(d => ({...d, mockWhatsApp:3}));
  }, []);
  /* The Case Manager persona's sample cases, once (`mockCaseManager`, 2026-12-23 — myCases.jsx
     myCasesSamples): nine customers of Ahsan Iqbal's with their leads, tasks and history. Added as they
     are — no workflow runs on them. */
  React.useEffect(() => {
    if(!SEED || prevSettings.mockCaseManager === 1 || !(settingsData.users || []).some(u => u.id === 'ahsan-iqbal') || customers.some(c => c.owner === 'ahsan-iqbal')) return;
    const s = myCasesSamples({newId:newRecordId, docNumber:() => documentNumber(documents)});
    setContacts(cs => [...cs, ...s.leads]); setContactActivities(m => ({...m, ...s.leadActs}));
    setCustomersRaw(cs => [...cs, ...s.customers]); setCustomerActivities(m => ({...m, ...s.customerActs}));
    setProfileFormData(m => ({...m, ...s.profiles})); setDocuments(ds => [...ds, ...s.documents]);
    setSettingsData(d => ({...d, mockCaseManager:1}));   // with the records, so a page closed at once doesn't leave the mark without them
  }, []);
  // Time limits for the sample customers' stages and three expiration dates on them, once (`mockCaseLimits`, 2026-12-31 — roleWidgets.jsx) — after his cases, so they carry them too.
  React.useEffect(() => { if(!SEED || settingsData.mockCaseLimits === 1 || !customers.length) return; setCustomersRaw(withCaseSampleDates); setSettingsData(withCaseSampleSettings); }, []);
  const [forms, setForms] = usePersistedState('forms', () => SEED ? SAMPLE_FORMS() : []);
  /* Payment Plans and their payments (accounting.jsx) — saved before: the untouched starting terms
     dropped, the rest numbered (migratePlans); subscriptions until cancelled billed up to today and
     the next cycle. A record starts with no plan. */
  const [accounting, setAccounting] = usePersistedState('accounting', [], (list) => migratePlans(withBiz(unpackPaymentTerms(list), 'accounting')).map(rollSubscription));
  // Invoices: one per payment of a plan (invoices.jsx — made as a payment is confirmed); numbers never fall back below one used.
  const [invoices, setInvoices] = usePersistedState('invoices', [], (list) => !Array.isArray(list) || !list.some(v => v.issueDate && v.dueDate && v.dueDate < v.issueDate) ? list
    : list.map(v => v.issueDate && v.dueDate && v.dueDate < v.issueDate ? {...v, dueDate:v.issueDate} : v));   // issued before 2026-12-25 with a due date before it
  ensureIdFloor('invoices', quoteSeqFloor(invoices));
  /* Merge and Duplicate Detection (merge.jsx): each record type's merge cases and Merge Status —
     records of the same type sharing an email or phone; `mergeSeparate`, the cases closed with Keep
     Separate ({object, ids, at, by}). Form Name / Form Submission Date: the submission that created
     each record (forms.jsx), which also tells a Form Refill. */
  const [mergeSeparate, setMergeSeparate] = usePersistedState('mergeSeparate', []);
  /* Every merge, kept whole so it can be split (merge.jsx): {id, object, keptId, at, by, records —
     each merged record as it was, the kept one first —, values, ownLinks, held, activityIds, owned,
     profiles, logId, split?}. A record others were merged into reads Merged until it's split. */
  const [mergeHistory, setMergeHistory] = usePersistedState('mergeHistory', []);
  const formSubs = React.useMemo(() => formSubmissionIndex(forms), [forms]);
  // Only record types with Merge Reporting on (Settings → Records) are matched.
  const mergeIdx = React.useMemo(() => Object.fromEntries(Object.entries({contacts, deals, customers})
    .filter(([object]) => mergeReportingOn(settingsData, object))
    .map(([object, list]) => [object, mergeIndexOf(object, list, {separate:mergeSeparate, formIndex:formSubs,
      merged:new Set(mergeHistory.filter(h => !h.split && h.object === object).map(h => String(h.keptId)))})])),
  [contacts, deals, customers, mergeSeparate, mergeHistory, formSubs, settingsData.objects]);
  /* Last Contacted (a Contact's): its latest real touch — a connected call, a sent email or a held
     meeting, on the contact or on its deals and customers (activities.jsx isRealTouch) — kept in
     step with the activity. Written as a system value (no workflow event for each contact). */
  React.useEffect(() => {
    const now = Date.now(), latest = new Map();
    const note = (cid, acts) => { if(cid == null) return; const t = latestTouch(acts, now); if(t){ const ms = new Date(t.at).getTime(); if(ms > (latest.get(cid) || 0)) latest.set(cid, ms); } };
    contacts.forEach(c => note(c.id, contactActivities[c.id]));
    deals.forEach(d => contactIdsOf(d).forEach(cid => note(cid, dealActivities[d.id])));
    customers.forEach(x => contactIdsOf(x).forEach(cid => note(cid, customerActivities[x.id])));
    const day = (t) => new Date(t).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'});
    const label = (id) => latest.has(id) ? day(latest.get(id)) : '';
    // Last Activity Date is never before Last Contacted: the latest of its own activity and that touch.
    const lastAct = (c) => { const own = Math.max(0, ...(contactActivities[c.id] || []).map(a => new Date(a.at).getTime() || 0).filter(t => t <= now));
      const t = Math.max(own, latest.get(c.id) || 0), stored = Date.parse(c.lastActivity || '') || 0; return t > stored ? day(t) : c.lastActivity || ''; };
    const next = (c) => ({lastContacted:label(c.id), lastActivity:lastAct(c)});
    const differs = (c) => { const n = next(c); return (c.lastContacted || '') !== n.lastContacted || (c.lastActivity || '') !== n.lastActivity; };
    if(contacts.some(differs)) setContacts(cs => cs.map(c => differs(c) ? {...c, ...next(c)} : c));
  }, [contacts, deals, customers, contactActivities, dealActivities, customerActivities]);
  // Overview Layout Settings per record type — pinned Highlights and Snapshots (overviewSettings.jsx).
  const [overviewSettings, setOverviewSettings] = usePersistedState('overviewSettings', {}, (o) => SEED ? withRoleLayouts(withTabOrderV2(o)) : withTabOrderV2(o));
  // Layouts published for Teams & People, and each person's own record layout (layouts.jsx).
  const [layouts, setLayouts] = usePersistedState('layouts', {});
  // …and Mustafa's saved dashboard layout, once with it: the Time Clock first, My Day beside it.
  React.useEffect(() => { if(!bizMine) return;
    setOverviewSettings(o => { const mine = ((o || {}).userDashboards || {}).mustafa; if(!mine || !Array.isArray(mine.widgets)) return o;
      const first = ['personal/timeClock', 'personal/myDay'], at = (w) => { const i = first.indexOf(w.id); return i < 0 ? first.length : i; };
      return {...o, userDashboards:{...o.userDashboards, mustafa:{...mine, widgets:mine.widgets.map((w, i) => ({w, i})).sort((x, y) => at(x.w) - at(y.w) || x.i - y.i).map(x => first.includes(x.w.id) ? {...x.w, hidden:false} : x.w)}}}; });
  }, []);
  const mergeRecordsRef = React.useRef(null);   // the merge below, for the workflow action Merge Record
  const engine = useWorkflowEngine({data:settingsData, setData:setSettingsData, deals, setDealsRaw, dealActivities, setDealActivities, setContacts,
    customers, setCustomersRaw, customerActivities, setCustomerActivities, contacts, contactActivities, setContactActivities,
    profiles:profileFormData, profileFacts, accounting, invoices, quotes, forms, merge:mergeIdx, mergeRecordsRef});
  // Customers change through the engine too: owner history, stage entry and Customer workflows.
  const setDeals = engine.setDeals, setCustomers = engine.setCustomers;
  /* Contacts ⇄ Deals. A contact's Associated Deals count is the deals listing it (`contactIds`), so the two
     never disagree. Opening a record on the other page switches page and opens it there. */
  /* The system-generated Contact properties worked out here: Associated Deal / Customer (the
     linked records' names), Owner Assignment Date and Owner Assigned By (from the owner history). */
  // Form Name / Form Submission Date: from the form submission that created each record (forms.jsx); Merge Status (merge.jsx).
  // Referred By (2026-11-23): the name of the record a referral was created from (dataModel.jsx referrerOf) — a lead's: a lead or a customer; a deal's: a deal.
  const referrerName = (r, recs) => { const by = r.referredBy && referrerOf(recs, r); return by ? by.record.name || '' : ''; };
  const contactsWithDeals = React.useMemo(() => {
    // Each contact's deals and customers (the records listing it).
    const byContact = (list) => { const m = new Map(); list.forEach(r => contactIdsOf(r).forEach(id => m.set(String(id), [...(m.get(String(id)) || []), r]))); return m; };
    const dealsOf = byContact(deals), customersOf = byContact(customers);
    return contacts.map(c => {
    const ds = dealsOf.get(String(c.id)) || [], cs = customersOf.get(String(c.id)) || [];
    const od = ownerDates(c, contactActivities[c.id] || []);
    return {...c, dealCount:ds.length, customerCount:cs.length, deals:ds.map(d => d.name).join(', '), customers:cs.map(x => x.name).join(', '),
      nextActivity:nextActivityDate(contactActivities[c.id]), ownerAssigned:od.assigned, ownerAssignedBy:od.assignedBy, ...formRecordValues(formSubs, 'contacts', c.id), mergeStatus:mergeStatusIn(mergeIdx.contacts, c.id), referrer:referrerName(c, {contacts, customers})};
  }); }, [contacts, deals, customers, contactActivities, formSubs, mergeIdx]);
  /* Owner Assignment Date and Owner Assigned By, on Deals and Customers as on Contacts (from the owner
     history); Last Contacted (its latest real touch — activities.jsx latestTouch) and Next Activity
     Date from its own activity (2026-11-27 — the same general properties on every record type). */
  const generalValues = (r, acts) => { const od = ownerDates(r, acts || []), touch = latestTouch(acts);
    return {ownerAssigned:od.assigned, ownerAssignedBy:od.assignedBy, lastContacted:touch ? fmtInfoDate(new Date(touch.at)) : '', nextActivity:nextActivityDate(acts)}; };
  const dealsView = React.useMemo(() => deals.map(d => ({...d, ...generalValues(d, dealActivities[d.id]), ...(formSubs.size ? formRecordValues(formSubs, 'deals', d.id) : {}), mergeStatus:mergeStatusIn(mergeIdx.deals, d.id), referrer:referrerName(d, {deals})})), [deals, dealActivities, formSubs, mergeIdx]);
  const customersView = React.useMemo(() => customers.map(c => ({...c, ...generalValues(c, customerActivities[c.id]), ...(formSubs.size ? formRecordValues(formSubs, 'customers', c.id) : {}), mergeStatus:mergeStatusIn(mergeIdx.customers, c.id)})), [customers, customerActivities, formSubs, mergeIdx]);
  /* What the signed-in person may SEE (2026-12-01, the permissions audit — usersTeams.jsx
     recordTypeCan): Records → View (its Type, + Unassigned, Permission Life, collaborators) and the
     record type's switch, applied once, here. The three record pages get these lists — their tables,
     boards, counts, Export, the record an address opens, the associated records they show — and
     `hub.visible` gives them to whatever else lists, picks, names or opens records. `hub.records`
     stays every record: the rules (link limits, duplicates), the hosts that work for all users
     (notifications, invoices, Gmail, bookings) and the workflow engine read that. */
  const seenIds = (object, list) => recordViewAll(object) ? null : new Set(list.filter(r => recordCan(object, r, 'view')).map(r => String(r.id)));
  // A lead or deal can be seen through a customer it's linked to (+ Linked to their customers): the customers count too.
  const seenContactIds = React.useMemo(() => seenIds('contacts', contacts), [contacts, deals, customers, contactActivities, settingsData.users, settingsData.seats, signedInUser]);
  const seenDealIds = React.useMemo(() => seenIds('deals', deals), [deals, customers, dealActivities, settingsData.users, settingsData.seats, signedInUser]);
  const seenCustomerIds = React.useMemo(() => seenIds('customers', customers), [customers, customerActivities, settingsData.users, settingsData.seats, signedInUser]);
  const seenOnly = (ids, list) => ids ? list.filter(r => ids.has(String(r.id))) : list;
  const visContacts = React.useMemo(() => seenOnly(seenContactIds, contactsWithDeals), [seenContactIds, contactsWithDeals]);
  const visDeals = React.useMemo(() => seenOnly(seenDealIds, dealsView), [seenDealIds, dealsView]);
  const visCustomers = React.useMemo(() => seenOnly(seenCustomerIds, customersView), [seenCustomerIds, customersView]);
  const visDealsRaw = React.useMemo(() => seenOnly(seenDealIds, deals), [seenDealIds, deals]);
  const visCustomersRaw = React.useMemo(() => seenOnly(seenCustomerIds, customers), [seenCustomerIds, customers]);
  // May they see this record? (One just created isn't in the lists yet: yes.)
  const canSee = (object, id) => { const ids = object === 'contacts' ? seenContactIds : object === 'deals' ? seenDealIds : object === 'customers' ? seenCustomerIds : null;
    if(!ids || ids.has(String(id))) return true;
    return !(object === 'contacts' ? contacts : object === 'deals' ? deals : customers).some(r => String(r.id) === String(id)); };
  setHubCanSee(canSee);
  const [recordLink, setRecordLink] = React.useState(null);   // {object:'contacts'|'deals', id, mode, tab, nonce}
  // A record opens only for someone who may see it (a link, a notification, Go to — whatever asked).
  const openRecord = (object, id, mode, tab) => { if(!canSee(object, id)) return; leaveAsk(() => { setCrmActiveNow(object); setRecordLink({object, id, mode, tab, nonce:Date.now()}); }); };
  /* A deal opened from a workflow event (its card, or the Violations panel): its side panel — or,
     on a tab with a form open ({id, adding, prefill}), the full record. `keepEvent`: the event's modal waits —
     hidden, not closed — and comes back when the panel closes. A new event shows straight away. */
  const [eventAway, setEventAway] = React.useState(false);
  // `panel` (a Workflow Violation card's name): its side panel; else its full page, as every record opens.
  const openWorkflowRecord = (dealId, tab, keepEvent, panel) => {
    if(keepEvent) setEventAway(true);
    const object = recordObjectOf(dealId);   // a deal or a customer
    setCrmActive(object);
    // A tab with a form opens the full record (the side panel shows no tabs); the name alone, the side panel.
    setRecordLink({object, id:dealId, mode: tab ? 'full' : 'panel', panel: !tab && !!panel, tab, nonce:Date.now(), onReturn: keepEvent ? () => setEventAway(false) : null});
  };
  const dealsFor = (contactId) => visDealsRaw.filter(d => contactIdsOf(d).some(id => sameId(id, contactId))).map(d => dealListRow(settingsData, d));
  // Activity views: a contact's deals' activity, and edits to an activity made from the other record.
  const dealActivitiesFor = (contactId) => visDealsRaw.filter(d => contactIdsOf(d).some(id => sameId(id, contactId))).map(d => ({deal:d, acts:dealActivities[d.id] || []}));
  const patchActivityIn = (setter) => (id, patch) => setter(m => Object.fromEntries(Object.entries(m).map(([k, list]) => [k, (list || []).map(a => a.id === id ? {...a, ...patch} : a)])));
  // The records as they are now, for the links' limits (dataModel.jsx canLink).
  const linkRecords = () => ({contacts, deals, customers});
  /* Create Deal from a contact: the deal is linked to the contact (when the link allows another) and
     starts with no activity. `picked`: the contacts chosen on its form instead. */
  /* Created from a lead (`contact`), it takes the lead's email and phone where its own are empty
     (dataModel.jsx withReachFrom, 2026-11-27). */
  const createDeal = (contact, vals0, picked) => {
    const vals = contact && contact.id != null ? withCarried(settingsData, 'deals', withReachFrom(vals0, contact), [{object:'contacts', record:contacts.find(c => sameId(c.id, contact.id)) || contact}]) : vals0;
    const amount = vals.amount === '' || vals.amount == null ? '' : Number(vals.amount);
    const id = newRecordId('deals'), linked = contact.id != null && canLink(linkRecords(), 'contacts', contact, 'deals', {id, contactIds:[]});
    const deal = {id, contactIds: picked || (linked ? [contact.id] : []), ...vals, amount, currency:vals.currency || defaultCurrency(), created:dealStamp(new Date())};
    setDealActivities(m => ({...m, [deal.id]: []}));
    setDeals(ds => [...ds, deal]);
    return deal;
  };
  /* Create through associated object: a contact created with a new deal (the deal is linked to
     it), and an existing deal without a contact linked to a new contact. */
  const createContact = (values) => {
    const id = newRecordId('contacts');
    setContactActivities(m => ({...m, [id]:[]}));   // first: what a workflow logs as the contact is created (an owner assigned) is kept
    engine.setContacts(cs => [...cs, newContactRecord(id, values)]);   // through the engine: New Record Added
    return id;
  };
  /* Create Deal on a customer: the deal has the contacts chosen on its form (or none); `from`, the
     customer — its email and phone, else its person's (2026-11-27). */
  const createDealRecord = (vals, contactIds = [], from) => { const person = from && contacts.find(c => sameId(c.id, personIdOf(from)));
    return createDeal({id:null}, from ? withCarried(settingsData, 'deals', withReachFrom(vals, from, person), [{object:'customers', record:from}, {object:'contacts', record:person}]) : vals, contactIds); };
  /* Create Customer — on a contact (Contacts ↔ Customers), on a deal (Deals → Customers), or on
     the Customers page (no link). The form starts from the source record: its name, email and phone
     (a deal's, else its contact's) and the properties both keep (dataModel.jsx carriedValues) — all
     editable. Customer Owner starts empty (2026-12-23): the deal's owner sold it, the case is someone
     else's (without Assign Customer Owner whoever creates it is its owner, as before). */
  const [customerForm, setCustomerForm] = React.useState(null);   // {initial, links:{contactIds, dealIds}}
  const [appToast, setAppToast] = React.useState(null);
  const appToastTimer = React.useRef(null);
  const showAppToast = (message, action) => { setAppToast({message, action}); clearTimeout(appToastTimer.current); appToastTimer.current = setTimeout(()=>setAppToast(null), action ? TOAST_ACTION_MS : TOAST_MS); };
  /* Saving (store.jsx DB): data changed in another tab — this one stops saving and offers a reload;
     a failed save — said while it's tried again, then "Changes saved". Shown until resolved. */
  const [saveNotice, setSaveNotice] = React.useState(null);   // {kind:'stale'|'failed', message, action?}
  React.useEffect(() => {
    const stale = () => setSaveNotice({kind:'stale', message:'This CRM was changed in another tab', action:{label:'Reload', onClick:()=>window.location.reload()}});
    const failed = () => setSaveNotice(n => n && n.kind === 'stale' ? n : {kind:'failed', message:'Couldn’t save changes · Retrying'});
    const ok = () => { setSaveNotice(n => n && n.kind === 'failed' ? null : n); showAppToast('Changes saved'); };
    window.addEventListener('hof-erp-stale', stale); window.addEventListener('hof-erp-save-failed', failed); window.addEventListener('hof-erp-save-ok', ok);
    return () => { window.removeEventListener('hof-erp-stale', stale); window.removeEventListener('hof-erp-save-failed', failed); window.removeEventListener('hof-erp-save-ok', ok); };
  }, []);
  /* The links start from where it's created — on a deal: that deal, and the deal's contact; on a
     contact: that contact (each when its link allows another) — and can be changed in the form. */
  const startCustomer = ({contact, deal} = {}) => {
    const src = deal || contact, person = contact || null;
    /* From a deal it starts as the workflow's Create Customer does: in the service pipeline for the
       deal's pipeline (CUSTOMER_PIPELINE_FOR_DEAL, its first open stage), Customer Status Active. */
    const service = deal && recordPipelines(settingsData, 'customers').find(p => p.id === CUSTOMER_PIPELINE_FOR_DEAL[deal.pipeline]);
    const serviceStage = service && (service.stages.find(st => !isClosedStage(st)) || service.stages[0]);
    const fromDeal = deal ? {...(service ? {pipeline:service.id, stage:serviceStage ? serviceStage.id : ''} : {}), status:'Active'} : {};
    // Email and phone: the deal's own, else its contact's — editable in the form.
    setCustomerForm({initial: src ? {name:src.name || '', email:(deal && deal.email) || (person && person.email) || '', phone:(deal && deal.phone) || (person && person.phone) || '',
        ...carriedValues(settingsData, 'customers', [{object:'deals', record:deal}, {object:'contacts', record:person || (deal && contacts.find(c => sameId(c.id, personIdOf(deal))))}]), ...fromDeal} : null,
      links:{contactIds: contact && canLink(linkRecords(), 'contacts', contact, 'customers', NEW_RECORD) ? [contact.id] : [],
        dealIds: deal && canLink(linkRecords(), 'deals', deal, 'customers', NEW_RECORD) ? [deal.id] : []}});
  };
  /* A new customer, its links on it ({contactIds, dealIds}). From a deal: Status Active unless the form set
     one (as the workflow's Create Customer; any new customer since 2026-12-31: only an Active one counts as a case). → the customer. */
  const addCustomerRecord = (vals, links = {}) => {
    const id = newRecordId('customers');
    const c = {id, ...vals, status:vals.status || 'Active', contactIds:links.contactIds || [], dealIds:links.dealIds || [], created:dealStamp(new Date())};
    setCustomerActivities(m => ({...m, [id]:[]}));
    setCustomers(cs => [...cs, c]);
    return c;
  };
  // Create Customer (App's form — on a lead, a deal, or the Customers page): saved as every Add form is (saveFormRecord).
  const saveCustomer = (vals, assoc) => {
    const c = saveFormRecord('customers', vals, assoc);
    setCustomerForm(null);
    showAppToast(`Customer created · ${c.name}`, {label:'Open customer', onClick:()=>{ setAppToast(null); openRecord('customers', c.id, 'panel'); }});
  };
  /* A deleted record's associated records stay, unlinked: a contact's deals and customers drop it;
     a deal's customers drop the deal. */
  const unlinkDeleted = (object, id) => {
    keepDeleted(object, [id]);   // Recently Deleted: the record as it was, its activity and the links to it (recentlyDeleted.jsx)
    if(object === 'contacts'){
      const listed = (r) => contactIdsOf(r).some(x => sameId(x, id));
      if(deals.some(listed)) setDeals(ds => ds.map(d => listed(d) ? withoutLinkId(d, 'contactIds', id) : d));
      if(customers.some(listed)) setCustomers(cs => cs.map(c => listed(c) ? withoutLinkId(c, 'contactIds', id) : c));
    }
    if(object === 'deals' && customers.some(c => (c.dealIds || []).includes(id))) setCustomers(cs => cs.map(c => (c.dealIds || []).includes(id) ? {...c, dealIds:c.dealIds.filter(x => x !== id)} : c));
  };
  /* Merge (merge.jsx): `ids` oldest first — the first is kept and takes `values` (the chosen value of
     each property that differed); the others' activity, associations, quotes, documents, payment
     plans, invoices, Customer Profile answers and form submissions move to it, and they're deleted.
     `changes` ({label, from, to}) go in its "Records merged" activity. `by`: who merged (a workflow's
     Merge Record names itself). The merge is kept whole (`mergeHistory`) so it can be split. */
  const mergeActKey = (object) => object === 'contacts' ? 'contactId' : object === 'deals' ? 'dealId' : 'customerId';
  const mergeRecords = (object, ids, values, changes, links = {}, {by} = {}) => {
    const [keepId, ...goneIds] = ids, gone = new Set(goneIds.map(String));
    const isGone = (id) => id != null && gone.has(String(id));
    // The records and their activity as they are right now (a workflow may have just changed them).
    const live = engine.value.api.live(), raw = {contacts:live.contacts, deals:live.deals, customers:live.customers}, acts = live.activities;
    const before = ids.map(id => raw[object].find(r => sameId(r.id, id))).filter(Boolean);
    if(before.length !== ids.length) return;
    const names = goneIds.map(id => ({id, name:(before.find(r => sameId(r.id, id)) || {}).name || ''}));
    /* Links (dataModel.jsx linkRule), each kind as the kept record may have it: where it may have
       many, every merged record's; where only one, the one picked in the review (`links`: {type: id}),
       the others unlinked. */
    const isMerged = (id) => sameId(id, keepId) || isGone(id);
    const uniq = (list) => list.filter((id, i) => list.findIndex(x => sameId(x, id)) === i);
    const own = {}, held = [];   // the links the kept record holds; the other records holding links to the merged ones
    RECORD_OBJECTS.filter(o => o !== object && linkStoreOf(object, o) && linkRule(object, o)).forEach(o => {
      const st = linkStoreOf(object, o), many = linkRule(object, o).perX > 1, picked = o in links;
      if(st.holder === object){
        if(picked) own[st.field] = links[o] != null ? [links[o]] : [];
        else if(many) own[st.field] = uniq(before.flatMap(r => r[st.field] || []));
      } else held.push({o, field:st.field, keep:(r) => !picked || sameId(r.id, links[o])});
    });
    // What each merged record had, for a split: its activity, quotes, documents, plans, invoices and form submissions; the links others held to it.
    const on = (id) => (x) => x && x.object === object && sameId(x.recordId, id);
    const ownedBy = (list) => Object.fromEntries(ids.map(id => [id, (list || []).filter(on(id)).map(x => x.id)]));
    const logId = `merged-${keepId}-${Date.now()}`;
    const entry = {id:`mh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, object, keptId:keepId, at:new Date().toISOString(), by:by || CURRENT_USER.name,
      records:before, values, ownLinks:own, logId,
      held:held.flatMap(({o, field}) => raw[o].filter(r => (r[field] || []).some(isMerged)).map(r => ({object:o, id:r.id, field, ids:(r[field] || []).filter(isMerged)}))),
      activityIds:Object.fromEntries(ids.map(id => [id, (acts[id] || []).map(a => a.id)])),
      owned:{quotes:ownedBy(quotes), documents:ownedBy(documents), accounting:ownedBy(accounting), invoices:ownedBy(invoices), submissions:ownedBy(forms.flatMap(f => f.submissions || [])), whatsapp:ownedBy(whatsapp.messages)},
      profiles:{formData:Object.fromEntries(ids.filter(id => profileFormData[id] !== undefined).map(id => [id, profileFormData[id]])),
        facts:Object.fromEntries(ids.filter(id => profileFacts[id] !== undefined).map(id => [id, profileFacts[id]])),
        profiles:Object.fromEntries(ids.filter(id => profiles[id] !== undefined).map(id => [id, profiles[id]]))}};
    setMergeHistory(l => [...l, entry]);
    // The record: its chosen values and links; the others go.
    const setOf = {contacts:engine.setContacts, deals:setDeals, customers:setCustomers}[object];
    // (Its replaced values are kept by Records merged, below — not as Property changes too.)
    withoutPropertyHistory(() => {
    setOf(list => list.filter(r => !isGone(r.id)).map(r => String(r.id) === String(keepId) ? {...r, ...values, ...own} : r));
    // A chosen Actual Close Date stays (a stage picked with it would otherwise stamp today's).
    if('actualCloseDate' in values) setOf(list => list.map(r => String(r.id) === String(keepId) ? {...r, actualCloseDate:values.actualCloseDate} : r));
    });
    // Records linked to a merged one: linked to the kept one instead (in the same place), or — not picked — unlinked.
    held.forEach(({o, field, keep}) => {
      const touches = (r) => (r[field] || []).some(isMerged);
      if(!raw[o].some(touches)) return;
      ({deals:setDeals, customers:setCustomers})[o](list => list.map(r => !touches(r) ? r
        : {...r, [field]: keep(r) ? uniq(r[field].map(id => isMerged(id) ? keepId : id)) : r[field].filter(id => !isMerged(id))}));
    });
    // Activity (files and emails are activities) moves, newest first, with the merge recorded.
    const key = mergeActKey(object);
    const log = {id:logId, [key]:keepId, type:'recordsMerged', at:new Date(), source: by ? 'team' : 'you', by:by || CURRENT_USER.name, merged:names, changes};
    // (The kept record's own list as it is now: the change above may have logged an owner or stage change.)
    const moved = goneIds.flatMap(id => (acts[id] || []).map(a => ({...a, [key]:keepId})));
    engine.value.api.editActivities(m => { const n = {...m, [keepId]:[log, ...(m[keepId] || []), ...moved].sort((a, b) => new Date(b.at) - new Date(a.at))};
      goneIds.forEach(id => { delete n[id]; }); return n; });
    // Quotes, documents, payment plans, invoices and form submissions on a merged record.
    const repoint = (x) => x && x.object === object && isGone(x.recordId) ? {...x, recordId:keepId} : x;
    if(quotes.some(q => repoint(q) !== q)) setQuotes(qs => qs.map(repoint));
    if(documents.some(d => repoint(d) !== d)) setDocuments(ds => ds.map(repoint));
    if(whatsapp.messages.some(m => repoint(m) !== m)) setWhatsApp(s => ({...s, messages:s.messages.map(repoint)}));
    if(accounting.some(x => repoint(x) !== x)) setAccounting(list => list.map(repoint));
    if(invoices.some(x => repoint(x) !== x)) setInvoices(list => list.map(repoint));
    if(forms.some(f => (f.submissions || []).some(x => repoint(x) !== x))) setForms(fs => fs.map(f => (f.submissions || []).some(x => repoint(x) !== x) ? {...f, submissions:f.submissions.map(repoint)} : f));
    /* Customer Profile answers, kept by the person's record (board.jsx profileHolderId): a merged
       record's go to the kept one — where it has its own for the same template, its own stay. */
    const holders = (m) => goneIds.filter(id => m[id] !== undefined);
    const fold = (setter, m, combine) => { if(!holders(m).length) return;
      setter(cur => { const n = {...cur}; let mine = n[keepId];
        goneIds.forEach(id => { if(n[id] !== undefined){ mine = combine(n[id], mine || {}); delete n[id]; } });
        n[keepId] = mine; return n; }); };
    fold(setProfileFormData, profileFormData, (theirs, mine) => ({...theirs, ...mine, _enabled:[...new Set([...(mine._enabled || []), ...(theirs._enabled || [])])], _type:mine._type || theirs._type}));
    fold(setProfileFacts, profileFacts, (theirs, mine) => ({...theirs, ...mine}));
    fold(setProfiles, profiles, (theirs, mine) => ({...theirs, ...mine}));
    // A merged record that had been kept separate from another: now the kept record is.
    if(mergeSeparate.some(x => x.object === object && x.ids.some(isGone)))
      setMergeSeparate(l => l.map(x => x.object === object && x.ids.some(isGone) ? {...x, ids:[...new Set(x.ids.map(i => isGone(i) ? keepId : i))]} : x));
    return entry.id;   // a workflow's Merge Record keeps it: reverting the run splits this merge
  };
  mergeRecordsRef.current = mergeRecords;
  /* Split (merge.jsx): the records of a merge come back as they were, and what's new since goes
     where `assign` says ({item key: record id} — mergeSplitItems; the kept record unless set).
     Written straight to the stores: a split restores, so no workflow runs on it. */
  const splitRecords = (entryId, assign = {}) => {
    const entry = mergeHistory.find(h => h.id === entryId && !h.split);
    if(!entry) return;
    const {object, keptId} = entry, ids = entry.records.map(r => r.id), goneIds = ids.filter(id => !sameId(id, keptId));
    const live = engine.value.api.live(), cur = live[object].find(r => sameId(r.id, keptId));
    if(!cur) return;
    const items = mergeSplitItems({data:settingsData, records:{contacts:live.contacts, deals:live.deals, customers:live.customers}, activities:{[object]:live.activities},
      quotes, documents, accounting, forms}, entry) || [];
    const toOf = (k) => { const id = assign[k]; return ids.find(x => sameId(x, id)) ?? keptId; };
    const isMerged = (id) => ids.some(x => sameId(x, id));
    // Each record as it was, plus what's assigned to it: values changed since, records linked since.
    const restored = Object.fromEntries(entry.records.map(r => [String(r.id), {...r}]));
    items.filter(it => it.key.startsWith('prop:')).forEach(it => { const k = it.key.slice(5), r = restored[String(toOf(it.key))];
      r[k] = cur[k]; if(k === 'amount') r.currency = cur.currency; if(k === 'stage'){ r.pipeline = cur.pipeline; r.stageEnteredAt = cur.stageEnteredAt; } });
    const linkItems = items.filter(it => it.key.startsWith('link:')).map(it => { const [, o, ...rest] = it.key.split(':'); return {o, id:rest.join(':'), to:toOf(it.key)}; });
    linkItems.forEach(({o, id, to}) => { const st = linkStoreOf(object, o); if(st.holder !== object) return;
      const r = restored[String(to)], real = (cur[st.field] || []).find(x => sameId(x, id)); r[st.field] = [...(r[st.field] || []), real]; });
    const rawSet = {contacts:setContacts, deals:setDealsRaw, customers:setCustomersRaw};
    rawSet[object](list => list.flatMap(r => sameId(r.id, keptId) ? entry.records.map(x => restored[String(x.id)]) : isMerged(r.id) ? [] : [r]));
    // The links others hold: back to the record each was linked to; one linked since, to the record chosen.
    RECORD_OBJECTS.filter(o => o !== object && linkStoreOf(object, o) && linkStoreOf(object, o).holder === o).forEach(o => {
      const field = linkStoreOf(object, o).field, was = (entry.held || []).filter(h => h.object === o), since = linkItems.filter(x => x.o === o);
      rawSet[o](list => list.map(r => { const h = was.find(x => sameId(x.id, r.id)), n = since.find(x => sameId(x.id, r.id));
        if(!h && !n) return r;
        const rest = (r[field] || []).filter(id => !isMerged(id));
        return {...r, [field]: h ? [...h.ids, ...rest] : [n.to, ...rest]}; }));
    });
    // Activity: each record's own goes back to it; what was added since, where it's assigned; the rest (the record's history) stays on the first.
    const key = mergeActKey(object), all = live.activities[keptId] || [], at = new Date();
    const home = new Map(); Object.entries(entry.activityIds || {}).forEach(([id, list]) => list.forEach(a => home.set(String(a), id)));
    const ownerOf = (a) => home.has(String(a.id)) ? home.get(String(a.id)) : SPLIT_ACTIVITY_TYPES.includes(a.type) ? toOf(`activity:${a.id}`) : keptId;
    const namesOf = (id) => entry.records.filter(r => !sameId(r.id, id)).map(r => ({id:r.id, name:r.name || ''}));
    const lists = Object.fromEntries(ids.map(id => [id, [{id:`split-${id}-${at.getTime()}`, [key]:id, type:'recordsSplit', at, source:'you', by:CURRENT_USER.name, records:namesOf(id)},
      ...all.filter(a => sameId(ownerOf(a), id)).map(a => sameId(a[key], id) ? a : {...a, [key]:id})]]));
    engine.value.api.editActivities(m => ({...m, ...lists}));
    // Quotes, documents, payment plans and form submissions: back to their record, or where they're assigned; invoices follow their plan.
    const homeOf = (type, x) => { const lists = (entry.owned || {})[type] || {}, id = Object.keys(lists).find(k => lists[k].some(v => String(v) === String(x.id)));
      return id !== undefined ? ids.find(v => sameId(v, id)) : null; };
    const mine = (x) => x && x.object === object && sameId(x.recordId, keptId);
    const move = (type, itemKey) => (x) => { if(!mine(x)) return x; const to = homeOf(type, x) ?? toOf(`${itemKey}:${x.id}`); return sameId(to, keptId) ? x : {...x, recordId:to}; };
    const planTo = new Map(accounting.filter(mine).map(sc => [sc.id, move('accounting', 'plan')(sc).recordId]));
    setQuotes(qs => qs.map(move('quotes', 'quote')));
    setDocuments(ds => ds.map(move('documents', 'document')));
    setWhatsApp(s => ({...s, messages:s.messages.map(m => { const to = mine(m) ? homeOf('whatsapp', m) : null; return to == null || sameId(to, keptId) ? m : {...m, recordId:to}; })}));   // written since: stays with the first record
    setAccounting(list => list.map(move('accounting', 'plan')));
    setInvoices(list => list.map(v => mine(v) && planTo.has(v.planId) && !sameId(planTo.get(v.planId), keptId) ? {...v, recordId:planTo.get(v.planId)} : v));
    setForms(fs => fs.map(f => (f.submissions || []).some(mine) ? {...f, submissions:f.submissions.map(move('submissions', 'submission'))} : f));
    // Customer Profile answers: the others' come back as they were (the first record keeps what it has now).
    const back = (setter, saved) => { const mineIds = goneIds.filter(id => (saved || {})[id] !== undefined); if(mineIds.length) setter(cur => ({...cur, ...Object.fromEntries(mineIds.map(id => [id, saved[id]]))})); };
    back(setProfileFormData, (entry.profiles || {}).formData); back(setProfileFacts, (entry.profiles || {}).facts); back(setProfiles, (entry.profiles || {}).profiles);
    /* Split on purpose: the records aren't matched with each other again — and read Split (merge.jsx)
       until they're merged again or kept separate (`split`: the merge it undid, 2026-11-27). */
    setMergeSeparate(l => [...l, {object, ids, at:at.toISOString(), by:CURRENT_USER.name, split:entryId}]);
    setMergeHistory(l => l.map(h => h.id === entryId ? {...h, split:{at:at.toISOString(), by:CURRENT_USER.name}} : h));
  };
  mergeRecordsRef.split = splitRecords;   // for a reverted Merge Record
  // Keep Separate (merge.jsx): the case closes; its records aren't matched with each other again.
  // Split records kept separate (their Merge action's review, 2026-11-27): no longer Split.
  const keepSeparate = (object, ids) => setMergeSeparate(l => [...l.map(x => x.split && x.object === object && x.ids.every(i => ids.some(j => sameId(i, j))) ? (({split:_, ...rest}) => rest)(x) : x),
    {object, ids, at:new Date().toISOString(), by:CURRENT_USER.name}]);
  // Recently Deleted (recentlyDeleted.jsx, 2026-12-23): what was deleted in the last 90 days, and its Restore — written straight to the stores, as a split.
  const recentlyDeleted = useRecentlyDeleted({data:settingsData, setData:setSettingsData, records:{contacts, deals, customers}, setRecords:{contacts:setContacts, deals:setDealsRaw, customers:setCustomersRaw},
    activities:{contacts:contactActivities, deals:dealActivities, customers:customerActivities}, live:() => engine.value.api.live(), editActivities:(fn) => engine.value.api.editActivities(fn),
    quotes, setQuotes, documents, setDocuments, invoices, setInvoices, forms, setForms});
  /* The record hub (recordHub.jsx): every record's activity in one place, for the Tools pages,
     files, the email composer and quotes. Contacts' activity is kept here; deals' and customers'
     go through the workflow engine, as their pages' own changes do. */
  const hubAdd = (object, id, act) => {
    if(object !== 'contacts') return engine.value.api.addDealActivity(id, act);
    const a = {id:`${act.type}-${id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, contactId:id, at:new Date(), ...act, ...(act.source === 'you' && !act.by ? {by:CURRENT_USER.name} : {})};
    setContactActivities(m => ({...m, [id]:[a, ...(m[id] || [])]}));
    const today = todayLabel();
    setContacts(cs => cs.map(c => c.id === id ? {...c, lastActivity:today} : c));   // Last Contacted: kept in step with the activity (above)
    return a;
  };
  const hubUpdate = (object, id, actId, patch) => object !== 'contacts' ? engine.value.api.updateDealActivity(actId, patch)
    : setContactActivities(m => ({...m, [id]:(m[id] || []).map(a => a.id === actId ? {...a, ...patch} : a)}));
  const hubRemove = (object, id, actId) => object !== 'contacts' ? engine.value.api.deleteRecordActivity(actId)
    : setContactActivities(m => ({...m, [id]:(m[id] || []).filter(a => a.id !== actId)}));
  // Contacts' scheduled emails go out when their time comes (deals' and customers': the workflow engine) — not a held one (activities.jsx holdAfterFailure).
  React.useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      setContactActivities(m => {
        let changed = false;
        const next = Object.fromEntries(Object.entries(m).map(([k, list]) => [k, (list || []).map(a => {
          if(a.type === 'email' && a.status === 'scheduled' && !a.held && a.scheduledFor && new Date(a.scheduledFor).getTime() <= now){ changed = true; return {...a, status:'sent', at:new Date()}; }
          return a;
        })]));
        return changed ? next : m;
      });
    }, 15000);
    return () => clearInterval(t);
  }, []);
  const customersFor = (contactId) => visCustomersRaw.filter(c => contactIdsOf(c).some(id => sameId(id, contactId))).map(c => customerListRow(c, settingsData));
  /* An existing customer or deal linked to a new contact or deal ({contactId} | {dealId}) — when the
     link allows another (dataModel.jsx canLink). */
  const linkCustomer = (customerId, {contactId, dealId}) => setCustomers(cs => cs.map(c => {
    if(c.id !== customerId) return c;
    const recs = {contacts, deals, customers:cs};
    if(contactId != null) return canLink(recs, 'customers', c, 'contacts', {id:contactId}) ? withLinkId(c, 'contactIds', contactId) : c;
    return dealId != null && canLink(recs, 'customers', c, 'deals', {id:dealId}) ? withLinkId(c, 'dealIds', dealId) : c;
  }));
  const linkDeal = (dealId, contactId) => setDeals(ds => ds.map(d => d.id === dealId && canLink({contacts, deals:ds, customers}, 'deals', d, 'contacts', {id:contactId}) ? withLinkId(d, 'contactIds', contactId) : d));
  /* ── Add and Edit forms' links (2026-11-27 — Leads, Deals and Customers alike) ── Add: the record
     with its associated records (contactActions.jsx recordFormAssociation — each other record type,
     an existing record or a new one created with it); Edit: its links to the other two record types
     (recordLinkFields), written where each link is kept (dataModel.jsx LINK_STORE). */
  const holderSetter = (object) => object === 'deals' ? setDeals : object === 'customers' ? setCustomers : null;
  // Links an x record and a y record, on whichever of them keeps the link.
  const writeLink = (x, xId, y, yId) => { const st = linkStoreOf(x, y); if(!st || xId == null || yId == null) return;
    const [hid, oid] = st.holder === x ? [xId, yId] : [yId, xId], set = holderSetter(st.holder);
    if(set) set(rs => rs.map(r => sameId(r.id, hid) ? withLinkId(r, st.field, oid) : r)); };
  /* An Edit form's links: `idsByType` {[record type]: ids} — the record's links to each type given
     become exactly those (the first lead stays a record's person). */
  const setRecordLinks = (object, id, idsByType) => Object.entries(idsByType || {}).forEach(([o, ids]) => {
    const st = linkStoreOf(object, o); if(!st || !Array.isArray(ids)) return;
    /* Links to records the person may not view stay as they are (2026-12-25): the form can't show
       them, so it never takes them off — and where only one is allowed, that one stays. */
    const recs = {contacts, deals, customers}, self = (recs[object] || []).find(r => sameId(r.id, id));
    const unseen = self ? linkedOf(recs, object, self, o).filter(r => !canSee(o, r.id)).map(r => r.id) : [];
    if(unseen.length) ids = (linkRule(object, o) || {}).perX === 1 ? unseen : [...ids.filter(x => !unseen.some(y => sameId(x, y))), ...unseen];
    if(st.holder === object){ const set = holderSetter(object); if(set) set(rs => rs.map(r => sameId(r.id, id) ? {...r, [st.field]:ids} : r)); return; }
    const set = holderSetter(o); if(!set) return;
    set(rs => rs.map(r => { const want = ids.some(x => sameId(x, r.id)), has = (r[st.field] || []).some(x => sameId(x, id));
      return want && !has ? withLinkId(r, st.field, id) : !want && has ? withoutLinkId(r, st.field, id) : r; }));
  });
  // A new record of a type, with its own links on it (`own`: {contactIds, dealIds}) → {id, ...record}.
  const createBareRecord = (object, vals, own = {}) => {
    if(object === 'contacts'){ const id = createContact({...recordEntryStage(settingsData, 'contacts'), ...vals}); return {id, ...vals}; }
    if(object === 'deals') return createDeal({id:null}, vals, own.contactIds || []);
    return addCustomerRecord(vals, own);
  };
  /* An Add form saved: `assoc` [{object, existingId} | {object, values}] (contactActions.jsx
     associationResult); `extra`: kept on the record (a referral's `referredBy`). It takes the email and
     phone of the existing record it's linked to — the nearest in Lead → Deal → Customer (withReachFrom);
     a record linked to an existing deal or customer, with no lead of its own, gets that record's lead
     when the link allows (as Add Deal did). Each new associated record takes this one's email and phone.
     → the record. */
  const saveFormRecord = (object, vals0, assoc, extra) => {
    const live = engine.value.api.live(), recs = {contacts:live.contacts, deals:live.deals, customers:live.customers};
    const list = (assoc || []).filter(a => a && a.object !== object && linkStoreOf(object, a.object));
    const existingOf = (a) => a.existingId != null && a.existingId !== '' ? (recs[a.object] || []).find(r => sameId(r.id, a.existingId)) || null : null;
    const at = RECORD_OBJECTS.indexOf(object), near = [...list].filter(existingOf).sort((a, b) => Math.abs(RECORD_OBJECTS.indexOf(a.object) - at) - Math.abs(RECORD_OBJECTS.indexOf(b.object) - at)
      || RECORD_OBJECTS.indexOf(a.object) - RECORD_OBJECTS.indexOf(b.object))[0];
    const src = near ? existingOf(near) : null;
    const personOf = (r) => r ? recs.contacts.find(c => sameId(c.id, personIdOf(r))) || null : null;
    const srcPerson = near && near.object !== 'contacts' ? personOf(src) : null;
    const vals = {...withCarried(settingsData, object, withReachFrom(vals0, src, srcPerson), [{object:near && near.object, record:src}, {object:'contacts', record:srcPerson}]), ...(extra || {})};
    // Existing records whose link this record keeps go on it as it's created (its Source reads them — Deal / Lead).
    const own = {};
    list.forEach(a => { const st = linkStoreOf(object, a.object), ex = existingOf(a); if(ex && st.holder === object) own[st.field] = [...(own[st.field] || []), ex.id]; });
    if(object !== 'contacts' && linkStoreOf(object, 'contacts') && !list.some(a => a.object === 'contacts')){
      const via = list.map(existingOf).find(r => r && personIdOf(r) != null), lead = via && personOf(via);
      if(lead && canLink(recs, 'contacts', lead, object, NEW_RECORD)){ if(linkStoreOf(object, 'contacts').holder === object) own.contactIds = [lead.id]; else list.push({object:'contacts', existingId:lead.id}); }
    }
    const rec = createBareRecord(object, vals, own);
    list.forEach(a => {
      const st = linkStoreOf(object, a.object), ex = existingOf(a);
      if(ex){ if(st.holder !== object) writeLink(object, rec.id, a.object, ex.id); return; }
      if(!a.values) return;
      const v = withCarried(settingsData, a.object, withReachFrom(a.values, {...vals, id:rec.id}), [{object, record:vals}]);
      // A new associated record: created linked to this one where it keeps the link, else linked after.
      const made = createBareRecord(a.object, v, st.holder === a.object ? {[st.field]:[rec.id]} : {});
      if(st.holder === object) writeLink(object, rec.id, a.object, made.id);
    });
    return {...vals, ...rec};
  };
  // Objects sit in the navigation group they're assigned to (Settings → Objects).
  const crmNavWithObjects = React.useMemo(()=>navWithObjects(myNav, settingsData.objects), [myNav, settingsData.objects]);
  const branchNavWithObjects = React.useMemo(()=>navWithObjects(crmNav, settingsData.objects), [crmNav, settingsData.objects]);
  useSettingsHistoryWatch(settingsData, crmNav, setSettingsHistory);
  /* Act As: each session is kept in Settings History once, as the actor's — "Acted as <user>" (Users). */
  React.useEffect(() => {
    if(!ACTING_AS || ACTING_AS.logged || !SH_APPEND) return;
    SH_APPEND([{...shEntry('Users', [{what:'Acted as', before:'—', after:CURRENT_USER.name}]), by:ACTING_AS.name, byId:ACTING_AS.id}]);
    saveOrgRegistry({session:{...ORG_REGISTRY.session, actingAs:{...ACTING_AS, logged:true}}});
  }, []);
  // Entering CRM with nothing open goes straight to its default page (the Dashboard) — no "Select an item" screen.
  React.useEffect(() => { if(screen === 'crm' && !crmActive) setCrmActive(crmDefaultPage(crmNavWithObjects)); }, [screen, crmActive]);
  /* Pages the address may name (router.jsx): every navigation item (hidden ones too), every record
     type, Settings pages, reports, and the pages App shows below. Another gives way to the default. */
  const knownCrmPage = (id) => {
    if(!id) return false;
    if(isSettingsPage(id)) return !!SETTINGS_PAGES[id];
    if(isReportsPage(id)) return id === 'reports' || id.startsWith('reports.shared.') || REPORTS.some(x => x.id === id.slice('reports.'.length));
    const all = (list) => (list || []).flatMap(x => x.group ? all(x.items) : [x.id]);
    return KEEP_ALIVE.includes(id) || ['workflows', 'forms', 'calls', 'tasks', 'quotes', 'invoices', 'documents', 'whatsapp', 'dashboard', 'myDay', 'callPerformance'].includes(id)
      || !!LIST_PAGES[id] || !!TOOL_PAGES[id] || all(crmNavWithObjects).includes(id) || (settingsData.objects || []).some(o => o.id === id);
  };
  /* A page the person may no longer see (Dashboard, My Day, Team Call Performance — Edit Permissions;
     Analytics, gone since 2026-11-26) gives way to their default page. */
  React.useEffect(() => { if(screen === 'crm' && crmActive && (crmActive === 'analytics' || !knownCrmPage(crmActive) || (['dashboard', 'myDay', 'callPerformance', 'contacts', 'deals', 'customers', 'calls', 'tasks', 'emails', 'meetings', 'notes', 'quotes', 'invoices', 'documents', 'whatsapp'].includes(crmActive) && !navCan(crmActive) && crmDefaultPage(crmNavWithObjects) !== crmActive)))
    // (an unknown Settings page or report from the address: Settings' first page, the Reports landing page)
    setCrmActive(isSettingsPage(crmActive) && settingsAny() ? settingsFirstPage() : isReportsPage(crmActive) && navCan('reports') ? 'reports' : crmDefaultPage(crmNavWithObjects));
    // …as does a Settings page they may no longer open.
    else if(screen === 'crm' && isSettingsPage(crmActive) && crmActive !== 'settings' && !settingsPageCan(crmActive)) setCrmActive(settingsAny() ? settingsFirstPage() : crmDefaultPage(crmNavWithObjects)); });
  /* A Settings page opened from anywhere (settings.jsx openSettingsPage, 2026-11-30 — the profile
     menu's Settings, the bell's Notification Settings, back from Google's sign-in): the CRM on it. */
  React.useEffect(() => {
    const on = (e) => { const page = e.detail && e.detail.page;
      setScreen('crm'); setCrmActive(page && settingsPageCan(page) ? page : settingsFirstPage()); };
    window.addEventListener('hof-open-settings', on); return () => window.removeEventListener('hof-open-settings', on);
  }, []);
  // The signed-in person's work session (Break widget), shared by the ERP and CRM headers.
  const [session, setSession] = React.useState(NEW_WORK_SESSION);
  /* Record pages keep their state while you're elsewhere: once opened, Contacts and Deals stay
     mounted (hidden when not active), so coming back restores exactly where you left off — view,
     Table / Board, filters, search, sort, columns, page and scroll. Each page keeps its own state;
     nothing is shared between them. The CRM itself stays mounted while the ERP home is shown. */
  const KEEP_ALIVE = ['contacts', 'deals', 'customers'];
  const [visited, setVisited] = React.useState(() => new Set());
  const [crmOpened, setCrmOpened] = React.useState(screen === 'crm');
  React.useEffect(() => { if(KEEP_ALIVE.includes(crmActive) && !visited.has(crmActive)) setVisited(v => new Set(v).add(crmActive)); }, [crmActive]);
  // Settings → Layout Settings asks a record page for one of its views or its side panel (layouts.jsx askLayout): started, hidden, if it wasn't yet.
  React.useEffect(() => { const on = (e) => { const id = e.detail && e.detail.id; if(KEEP_ALIVE.includes(id)) setVisited(v => v.has(id) ? v : new Set(v).add(id)); };
    window.addEventListener('hof-mount-page', on); return () => window.removeEventListener('hof-mount-page', on); }, []);
  React.useEffect(() => { if(screen === 'crm') setCrmOpened(true); }, [screen]);
  const kept = KEEP_ALIVE.filter(id => visited.has(id) || id === crmActive);
  const keepAlivePane = (id, el) => kept.includes(id) && (
    <div key={id} className={crmActive === id ? 'hof-fade-in' : undefined} style={{display: crmActive === id ? 'flex' : 'none', flex:1, flexDirection:'column', minWidth:0, minHeight:0}}>
      <PageVisibleCtx.Provider value={screen === 'crm' && crmActive === id}>{el}</PageVisibleCtx.Provider></div>
  );

  /* The address (router.jsx): the screen, the branch and the page, reported as they change (the
     person's navigation adds a history entry; the first load and redirects replace it); Back /
     Forward bring them back — another CRM branch reloads into it. */
  React.useEffect(() => {
    if(screen === 'crm' && !crmActive) return;   // its default page comes first
    const area = screen === 'main' || (screen === 'erpSettings' && !isOrgAdmin()) ? 'home' : screen;
    routePart('app', {area, branch: area === 'crm' ? ACTIVE_CRM.id : area === 'people' ? activePeople().id : null,
      page: area === 'crm' ? crmActive : area === 'people' ? peopleActive : area === 'erpSettings' ? 'erpSettings' : null}, {push:true});
  }, [screen, crmActive, peopleActive]);
  useRouteApply((r) => {
    if(r.area === 'crm'){
      if(r.branch && r.branch !== ACTIVE_CRM.id && ORG_REGISTRY.crm.some(c => c.id === r.branch)) return reloadInto({crmId:r.branch});
      const page = !r.page ? crmDefaultPage(crmNavWithObjects) : r.page === 'settings' ? settingsFirstPage() : r.page;
      if(isSettingsPage(page)) setSettingsNavOpen(true);
      setCrmActive(page); setScreen('crm'); return;
    }
    if(r.area === 'people'){
      if(r.branch && r.branch !== activePeople().id && myPeopleInstances().some(p => p.id === r.branch)) setOrg({peopleId:r.branch});
      setPeopleActive(PEOPLE_NAV_LABELS[r.page] ? r.page : PEOPLE_DEFAULT_PAGE);
    }
    setScreen(screenOfRoute(r));
  });

  // The ERP home — or ERP Settings (its Setting tile), under the same header.
  const main = (screen === 'main' || screen === 'erpSettings') && (
    <div data-hof-frame="canvas-full" style={{display:'flex', flexDirection:'column', height:'100vh', width:'100vw', overflow:'hidden', background:T.pageBg}}>
      <Header session={session} setSession={setSession} onCompanies={isErpAdmin() ? ()=>setScreen('companies') : null}/>
      {screen === 'erpSettings' && isOrgAdmin()
        ? <RoutePageCtx.Provider value="erpSettings"><ErpSettingsScreen onBack={()=>setScreen('main')} data={settingsData} setData={setSettingsData}/></RoutePageCtx.Provider>
        : <MainScreen onOpenCrm={()=>{ setCrmActive(a => a || crmDefaultPage(crmNavWithObjects)); setScreen('crm'); }} onOpenPeople={()=>setScreen('people')} onOpenSettings={()=>setScreen('erpSettings')}/>}
    </div>
  );
  // An ERP Admin's companies, and a company's ERP Admins (erpAdmin.jsx), under the Pulse header.
  const adminConsole = (screen === 'companies' || screen === 'erpAdmins') && (
    <div data-hof-frame="canvas-full" style={{display:'flex', flexDirection:'column', height:'100vh', width:'100vw', overflow:'hidden', background:T.pageBg}}>
      <Header session={session} setSession={setSession} console/>
      {screen === 'companies' ? <ErpCompaniesPage onAccessErp={()=>setScreen('main')} onAccessAdmins={()=>setScreen('erpAdmins')}/>
        : <ErpAdminsPage onBack={()=>setScreen('companies')}/>}
    </div>
  );
  // The People module: its sidebar (the open People branch, the navigation) and header; every page is the empty canvas until it's defined.
  const people = screen === 'people' && (
    <div data-hof-frame="window" style={{display:'flex', height:'100vh', width:'100vw', overflow:'hidden', background:T.pageBg}}>
      <PeopleSidebar active={peopleActive} setActive={setPeopleActive} onBack={()=>setScreen('main')}/>
      <PeopleBranchRoute/>
      <div data-hof-frame="canvas" style={{flex:1, display:'flex', flexDirection:'column', minWidth:0, minHeight:0}}>
        <CrmHeader context="people" session={session} setSession={setSession}/>
        <EmptyCrmCanvas activeId={peopleActive} label={PEOPLE_NAV_LABELS[peopleActive]}/>
      </div>
    </div>
  );
  React.useEffect(() => { setEventAway(false); }, [engine.event, engine.openPromptId]);
  const engineValue = {...engine.value, openRecord:openWorkflowRecord};
  /* A record created from outside its own page (a form submission, forms.jsx): its values, starting
     in its type's first pipeline and stage where it has one. No owner — that's assigned in the CRM.
     `via` 'meta': the contact's Source is Meta Form. Returns the new record's ID.
     `owner`, `source` (2026-11-30, booking.jsx): a record made for someone who booked a meeting is
     its host's, with the source it names. */
  const createRecord = (object, vals, {via, owner = '', source} = {}) => {
    const firstStage = (obj) => { const pl = recordPipelines(settingsData, obj)[0]; return pl ? {pipeline:pl.id, stage:(pl.stages[0] || {}).id || ''} : {}; };
    // Its source: Meta Form; Website Form (Website RFQ or the form's public link); else as before.
    const formSource = source || (via === 'meta' ? 'Meta Form' : via === 'website' || via === 'link' ? 'Website Form' : null);
    // No owner from a form: it's assigned by hand or by an Assign Owner workflow.
    // Source: the form's, else Manual — Leads, Deals and Customers alike (2026-11-27).
    if(object === 'contacts') return createContact({...firstStage('contacts'), ...vals, owner, source: formSource || 'Manual'});
    if(object === 'deals') return createDeal({id:null}, {amount:'', ...firstStage('deals'), ...vals, owner, source: formSource || 'Manual'}).id;
    const id = newRecordId('customers');
    setCustomerActivities(m => ({...m, [id]:[]}));
    setCustomers(cs => [...cs, {id, ...firstStage('customers'), ...vals, owner, source: formSource || 'Manual', contactIds:[], dealIds:[], created:dealStamp(new Date())}]);
    return id;
  };
  // A record's property edited in place (record side panels).
  const updateRecord = (object, id, patch) => object === 'contacts' ? engine.setContacts(cs => cs.map(c => String(c.id) === String(id) ? {...c, ...patch} : c))
    : object === 'deals' ? setDeals(ds => ds.map(d => d.id === id ? {...d, ...patch} : d))
    : object === 'customers' ? setCustomers(cs => cs.map(c => c.id === id ? {...c, ...patch} : c)) : null;
  const hubValue = {settingsHistory, data:settingsData, records:{contacts:contactsWithDeals, deals:dealsView, customers:customersView}, updateRecord,
    // The records the signed-in person may see (Records → View) — what screens list, pick, name and open; `records` is every record (rules, hosts).
    visible:{contacts:visContacts, deals:visDeals, customers:visCustomers}, canSee,
    activities:{contacts:contactActivities, deals:dealActivities, customers:customerActivities},
    add:hubAdd, update:hubUpdate, remove:hubRemove, openRecord,
    // A record deleted from outside its page (a failed email's ⋯ — 2026-12-08): the workflow engine's Delete Record — its activity goes, its links are undone.
    deleteRecord:(object, id) => engine.value.api.deleteRecord(object === 'contacts' ? String(id) : id), workSession:{session, setSession}, quotes, setQuotes, documents, setDocuments, whatsapp, setWhatsApp, forms, setForms, createRecord, setData:setSettingsData, accounting, setAccounting, invoices, setInvoices, overviewSettings, setOverviewSettings, layouts, setLayouts,
    merge:{...mergeIdx, mergeRecords, keepSeparate, history:mergeHistory, splitRecords}, recentlyDeleted,
    // A new lead saved from a form outside the Leads page (Create Referral Lead — contacts.jsx saveNewLead): as the Leads page saves one, through the engine.
    leadCreation:{add:(record) => engine.setContacts(cs => [...cs, record]), createDeal, linkDeal, linkCustomer},
    // Add and Edit forms of Leads, Deals and Customers (2026-11-27): one way to save a new record with its associated records, and a record's links.
    recordForms:{saveNew:saveFormRecord, setLinks:setRecordLinks},
    // A CRM page opened from anywhere (the bell's Notification Settings).
    openPage:(pageId) => { setScreen('crm'); setCrmActive(pageId); },
    // A workflow violation's details: its Object's page with Workflow Violations open and it selected.
    openViolation:(object, id) => leaveAsk(() => { setCrmActiveNow(object); engine.value.openViolation(object, id); })};
  const withEngine = (el) => (
    <WorkflowEngineCtx.Provider value={engineValue}>
      {/* Customer Profile forms around the hub too: Run Customer Profile from its call window (recordHub.jsx). */}
      <ProfileFormsCtx.Provider value={profileFormsStore}><RecordHubProvider value={hubValue}>{el}<PublicFormInbox/><DocumentSignInbox/><QuoteViewInbox/><QuoteExpiryWatch/><InvoiceBackfill/><InvoiceIssuer/><DictationHost/><MentionsHost/><NotificationHost/><GmailHost/><BookingHost/></RecordHubProvider></ProfileFormsCtx.Provider>
      {engine.openPromptId && <WorkflowPromptModal key={engine.openPromptId} promptId={engine.openPromptId} direct={engine.promptDirect} onClose={engine.closePrompt} hidden={eventAway}/>}
      <WorkflowNotices notices={engine.notices} onDismiss={engine.dismissNotice} onView={engine.value.openEvent}/>
      {engine.event && <AutomaticActionModal key={engine.event.id} event={engine.event} onClose={engine.closeEvent} hidden={eventAway}/>}
    </WorkflowEngineCtx.Provider>
  );
  if(screen !== 'crm' && !crmOpened) return withEngine(<>{adminConsole}{main}{people}{saveNotice && <CopyToast message={saveNotice.message} action={saveNotice.action}/>}</>);

  // CRM screen: the nav spans the full viewport height on the left; the header belongs only
  // to the right-hand content pane (not the sidebar), so it never duplicates the sidebar's
  // own branch label. Hidden (still mounted) while the ERP home or People is shown.
  return withEngine(<>
    {adminConsole}
    {main}
    {people}
    <PageVisibleCtx.Provider value={screen === 'crm'}>
    <div data-hof-frame="window" style={{display: screen === 'crm' ? 'flex' : 'none', height:'100vh', width:'100vw', overflow:'hidden', background:T.pageBg}}>
      <CrmSidebar active={inSettings ? 'settings' : inReports ? 'reports' : crmActive} setActive={selectCrm} onBack={()=>setScreen('main')} nav={crmNavWithObjects} setNav={navOwnCan() ? setMyNav : null}/>
      {inSettings && settingsNavOpen && <CrmSettingsNav active={crmActive} setActive={setCrmActive} onClose={()=>setSettingsNavOpen(false)} data={settingsData} onOpenEntity={openSettingsEntity}/>}
      <RoutePageCtx.Provider value={crmActive}>
      <div data-hof-frame="canvas" style={{flex:1, display:'flex', flexDirection:'column', minWidth:0, minHeight:0, position:'relative'}}>
        <CrmHeader session={session} setSession={setSession}/>
        {/* Spring full screen over the content, under the header; leaves when another page is picked (spring.jsx). */}
        <SpringHost page={crmActive}/>
        <AiTeammatesHost/>{/* the person's Smart Teammates at work (aiTeammates.jsx) */}
        {/* Spring Everywhere: the floating field at the bottom of every CRM page, while the person's switch is on (springEverywhere.jsx). */}
        <SpringEverywhere/>
        {keepAlivePane('contacts', <ContactsModule contactProperties={objectFormProperties(settingsData, 'contacts')} contacts={visContacts} setContacts={engine.setContacts}
          activities={contactActivities} setActivities={setContactActivities} profileStore={profileStore}
          dealData={settingsData} deals={visDeals} dealsFor={dealsFor} onCreateDeal={createDeal} onLinkDeal={linkDeal} onOpenDeal={(id, mode)=>openRecord('deals', id, mode)}
          dealActivitiesFor={dealActivitiesFor} updateDealActivity={(id, patch) => engine.value.api.updateDealActivity(id, patch)}
          customers={visCustomersRaw} customersFor={customersFor} onCreateCustomer={startCustomer} onLinkCustomer={linkCustomer} onOpenCustomer={(id, mode)=>openRecord('customers', id, mode)} onRecordDeleted={unlinkDeleted}
          openRequest={recordLink && recordLink.object === 'contacts' ? recordLink : null}/>)}
        {keepAlivePane('deals', <DealsModule data={settingsData} deals={visDeals} setDeals={setDeals} activities={dealActivities} setActivities={setDealActivities}
          contacts={visContacts} contactActivities={contactActivities} profileStore={profileStore}
          openRequest={recordLink && recordLink.object === 'deals' ? recordLink : null}
          onOpenContact={(id, mode)=>openRecord('contacts', id, mode)} updateContactActivity={patchActivityIn(setContactActivities)} onCreateContact={createContact}
          customers={visCustomersRaw} onCreateCustomer={startCustomer} onLinkCustomer={linkCustomer} onOpenCustomer={(id, mode)=>openRecord('customers', id, mode)} onRecordDeleted={unlinkDeleted}/>)}
        {keepAlivePane('customers', <CustomersModule data={settingsData} customers={visCustomers} setCustomers={setCustomers} activities={customerActivities} setActivities={setCustomerActivities}
          deals={visDealsRaw} contacts={visContacts} contactActivities={contactActivities} profileStore={profileStore}
          openRequest={recordLink && recordLink.object === 'customers' ? recordLink : null}
          onOpenDeal={(id, mode)=>openRecord('deals', id, mode)} onOpenContact={(id, mode)=>openRecord('contacts', id, mode)}
          onAddCustomer={saveCustomer} onCreateDeal={createDealRecord} onRecordDeleted={unlinkDeleted}
          updateContactActivity={patchActivityIn(setContactActivities)}
          addActivity={(id, act) => engine.value.api.addDealActivity(id, act)} updateActivity={(actId, patch) => engine.value.api.updateDealActivity(actId, patch)}/>)}
        {KEEP_ALIVE.includes(crmActive) ? null : <PageFade page={crmActive}>{SETTINGS_PAGES[crmActive] ? <CrmSettingsPage pageId={crmActive} data={settingsData} setData={setSettingsData} navigate={setCrmActive} records={{contacts, deals, customers}} nav={crmNavWithObjects}
              updateRecords={(object, fn) => object === 'contacts' ? setContacts(fn) : object === 'deals' ? setDealsRaw(fn) : object === 'customers' ? setCustomersRaw(fn) : null} setNav={setMyNav}
              branchNav={branchNavWithObjects} setBranchNav={setCrmNav}
              onWorkflowOpen={(open)=>setSettingsNavOpen(!open)} target={settingsTarget} onTargetDone={()=>setSettingsTarget(null)}/>
          // Reports (reports.jsx): its landing page, or the report opened from it.
          : inReports ? (crmActive === 'reports' ? <ReportsHome navigate={setCrmActive}/> : <ReportPage key={crmActive} pageId={crmActive} navigate={setCrmActive}/>)
          // Automation → Workflows: every configured workflow (workflowsPage.jsx).
          : crmActive === 'workflows' ? (workflowCan('view') ? <WorkflowsPage data={settingsData} setData={setSettingsData}/>
            : <div style={{flex:1, display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, color:T.gray400}}>You don't have access to Workflows.</div>)
          // Marketing → Forms: lead forms, their builder and connections (forms.jsx).
          : crmActive === 'forms' ? <FormsPage/>
          // Tools: every call, task, email, meeting and note in the workspace (tools.jsx); quotes.
          // Calls: the record Calls tab's two-panel layout, across every record (tools.jsx).
          : crmActive === 'calls' ? <CallsToolPage/>
          // Emails, Meetings, Notes: the same list-and-detail layout as Calls; Tasks: a board by status (tools.jsx).
          : LIST_PAGES[crmActive] ? <ListToolPage key={crmActive} pageId={crmActive}/>
          : crmActive === 'tasks' ? <TasksBoardPage/>
          : TOOL_PAGES[crmActive] ? <ToolActivityPage key={crmActive} pageId={crmActive}/>
          : crmActive === 'quotes' ? <QuotesPage/>
          : crmActive === 'invoices' ? <InvoicesPage/>
          : crmActive === 'documents' ? <DocumentsPage/>
          : crmActive === 'whatsapp' ? <WhatsAppPage/>
          // Dashboard and My Day (dashboard.jsx, myDay.jsx) — two nav items since 2026-11-26.
          : crmActive === 'dashboard' && navCan('dashboard') ? <DashboardPage key="dashboard" part="full"/>
          : crmActive === 'myDay' && navCan('myDay') ? <DashboardPage key="myDay" part="day"/>
          // Team Call Performance: Spring AI's — the placeholder for the dev team (2026-11-26).
          : crmActive === 'callPerformance' && navCan('callPerformance') ? <SpringPlaceholder title="Team Call Performance"/>
          : <EmptyCrmCanvas activeId={crmActive} label={(settingsData.objects.find(o => o.id === crmActive) || {}).name}/>}</PageFade>}
      </div>
      </RoutePageCtx.Provider>
      {customerForm && <CustomerFormModal data={settingsData} initial={customerForm.initial} links={customerForm.links} contacts={contactsWithDeals} deals={deals} customers={customers}
        onCancel={()=>setCustomerForm(null)} onSave={saveCustomer}/>}
      {!saveNotice && <CopyToast message={appToast && appToast.message} action={appToast && appToast.action}/>}
    </div>
    </PageVisibleCtx.Provider>
    {/* Saving trouble, on every screen, until it's resolved. */}
    {saveNotice && <CopyToast message={saveNotice.message} action={saveNotice.action}/>}
  </>);
}

// The screen an address opens (router.jsx): ERP Settings for the Organization's Super Admins, the companies for ERP Admins, else the ERP home.
const screenOfRoute = (r) => r.area === 'crm' ? 'crm' : r.area === 'people' ? 'people' : r.area === 'erpSettings' ? (isOrgAdmin() ? 'erpSettings' : 'main')
  : r.area === 'companies' || r.area === 'erpAdmins' ? (isErpAdmin() ? r.area : 'main') : 'main';
// The open People branch in the address (the People switcher changes it without a reload — workspaces.jsx).
function PeopleBranchRoute(){
  useOrg();
  const id = activePeople().id, first = React.useRef(true);
  React.useEffect(() => { routePart('peopleBranch', id, {push:!first.current}); first.current = false; }, [id]);
  React.useEffect(() => () => ROUTER.drop('peopleBranch'), []);
  return null;
}

/* A form's public link (#f~<CRM instance>~<form>, forms.jsx) opens the form alone, signed in or not;
   a document's signing link (#s~<CRM instance>~<document>~<signature>, documents.jsx) the document
   for its signer. Otherwise — signed out: the sign-in screen first (workspaces.jsx); signed in: the
   ERP home, with the open CRM instance. Moving onto, off or between these links starts the page over. */
const PUBLIC_FORM_ROUTE = formPublicRoute(window.location.hash);
const PUBLIC_SIGN_ROUTE = documentSignRoute(window.location.hash);
const PUBLIC_QUOTE_ROUTE = quoteViewRoute(window.location.hash);   // the client's view of a quote (quotes.jsx)
window.addEventListener('hashchange', () => { if(JSON.stringify(formPublicRoute(window.location.hash)) !== JSON.stringify(PUBLIC_FORM_ROUTE)
  || JSON.stringify(documentSignRoute(window.location.hash)) !== JSON.stringify(PUBLIC_SIGN_ROUTE)
  || JSON.stringify(quoteViewRoute(window.location.hash)) !== JSON.stringify(PUBLIC_QUOTE_ROUTE)) window.location.reload(); });
/* Signed in with a CRM instance open that isn't theirs (the last one opened in this browser): the
   first instance they have opens instead (workspaces.jsx). */
function CrmGate(){
  const to = React.useMemo(crmRedirect, []);
  const none = React.useMemo(crmNoAccess, []);
  React.useEffect(() => { if(to) reloadInto({crmId:to}); }, []);
  if(none) return <div style={{height:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:T.pageBg}}><EmptyState title="You don't have access to a CRM"/></div>;
  return to ? null : <App/>;
}
ReactDOM.createRoot(document.getElementById('root')).render(PUBLIC_FORM_ROUTE ? <PublicFormPage route={PUBLIC_FORM_ROUTE}/> : PUBLIC_SIGN_ROUTE ? <PublicSignPage route={PUBLIC_SIGN_ROUTE}/> : PUBLIC_QUOTE_ROUTE ? <PublicQuotePage route={PUBLIC_QUOTE_ROUTE}/> : SESSION ? <CrmGate/> : <LoginScreen/>);
