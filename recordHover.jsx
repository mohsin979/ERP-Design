/* recordHover.jsx — the hover card (2026-12-25, Mohsin: "when you hover over … in the table on that
   person … show that color of the card … something from the smart summary on that card … all of the
   actions that we can take"). Resting on a name in the Leads, Deals and Customers tables
   (contacts.jsx ContactsDataGrid) shows the record at a glance, beside the name so the names above and
   under it stay free:
     · its own card (recordCards.jsx) with its avatar, name — a click opens it — and Job Title or Company;
     · the Smart Summary: its sentence and up to two insights — for someone with Spring → Smart Summary
       (Layout Settings' Show Smart Summary is the Overview's own: it doesn't switch this one off);
     · every quick action the person may take on it (contactActions.jsx), run as anywhere else: a list of
       icon and name, then at the bottom what it creates as buttons — the first filled, the second
       outlined (Mohsin; it was a grid of small icon buttons); and the row's own ⋯ menu at the card's top right.
   It waits a moment (400 ms; at once when another card was just open), stays while the pointer is on the
   name or the card, and goes on leaving, scrolling, Escape or a click elsewhere. Not while a panel or
   window is open. */
const HOVER_CARD_W = 356, HOVER_WAIT_MS = 400, HOVER_LEAVE_MS = 220;
let HOVER_CARD_CLOSED_AT = 0;
function RecordHoverName({object, row, onOpen, onQuick, menu, children}){
  const [pos, setPos] = React.useState(null);       // {left, top} once measured
  const [hidden, setHidden] = React.useState(false); // its ⋯ menu ran something: out of sight, kept for a panel the menu opened
  const name = React.useRef(null), card = React.useRef(null), timer = React.useRef(null), inside = React.useRef(false);
  const open = !!pos && !hidden;
  const stop = () => clearTimeout(timer.current);
  const shut = () => { stop(); HOVER_CARD_CLOSED_AT = Date.now(); setPos(null); setHidden(false); };
  const menuOpen = () => !!(card.current && card.current.querySelector('[aria-expanded="true"]'));
  const show = () => { if(!name.current || !name.current.matches(':hover') || ESCAPE_STACK.length || document.querySelector('.hof-backdrop-in, [data-hof-floating]')) return;
    const r = name.current.getBoundingClientRect(), right = r.right + 10;
    setHidden(false); setPos({left: right + HOVER_CARD_W + 8 <= window.innerWidth ? right : Math.max(8, r.left - HOVER_CARD_W - 10), top:r.top - 14, measure:true}); };
  const enter = (e) => { stop(); if(open || (e.buttons || 0)) return; timer.current = setTimeout(show, Date.now() - HOVER_CARD_CLOSED_AT < 300 ? 90 : HOVER_WAIT_MS); };
  const leave = () => { stop(); if(open) timer.current = setTimeout(() => menuOpen() || shut(), HOVER_LEAVE_MS); };
  React.useEffect(() => stop, []);
  // Whole on screen, measured before it's painted.
  React.useLayoutEffect(() => { if(!pos || !pos.measure || !card.current) return;
    setPos({left:pos.left, top:Math.max(8, Math.min(pos.top, window.innerHeight - card.current.offsetHeight - 8))}); }, [pos]);
  useCloseGhost(card, open);
  const z = useFloatZ(open);
  React.useEffect(() => { if(!open) return;
    const down = () => { const was = inside.current; inside.current = false; if(!was) shut(); };
    const key = (e) => { if(e.key === 'Escape' && !menuOpen()) shut(); };
    const scroll = (e) => { if(!(card.current && e.target instanceof Node && card.current.contains(e.target))) shut(); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key); window.addEventListener('scroll', scroll, true); window.addEventListener('resize', shut);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', shut); };
  }, [open]);
  /* The card and its menu are drawn elsewhere on the page but are this name's in React: their presses and
     clicks come through here and go no further (the row under them isn't clicked). */
  const mine = (e) => !!(card.current && card.current.contains(e.target)), elsewhere = (e) => !mine(e) && !(name.current && name.current.contains(e.target));
  return (
    <span ref={name} onMouseEnter={enter} onMouseLeave={leave}
      onMouseDownCapture={(e)=>{ if(mine(e) || elsewhere(e)) inside.current = true; }}
      onClickCapture={(e)=>{ if(name.current.contains(e.target)) shut(); else if(elsewhere(e)) setHidden(true); }}
      style={{display:'inline-flex', alignItems:'center', gap:8, minWidth:0, maxWidth:'100%', verticalAlign:'middle'}}>
      {children}
      {pos && ReactDOM.createPortal(
        <div ref={card} role="dialog" aria-label={row.name} className="hof-menu-in" onMouseDown={e=>e.stopPropagation()}
          onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}
          style={{position:'fixed', left:pos.left, top:pos.top, width:HOVER_CARD_W, zIndex:z, display: hidden ? 'none' : 'block', visibility: pos.measure ? 'hidden' : 'visible', transformOrigin:'left top', cursor:'default',
            background:'#fff', border:`1px solid ${T.border}`, borderRadius:16, boxShadow:'0 12px 32px rgba(16,24,40,.14)', padding:6, whiteSpace:'normal', textAlign:'left', fontWeight:400}}>
          <RecordHoverCard object={object} row={row} menu={menu} onOpen={()=>{ shut(); onOpen(row); }} onRun={(key)=>{ shut(); onQuick(key, row); }}/>
        </div>, document.body)}
    </span>
  );
}
function RecordHoverCard({object, row, menu, onOpen, onRun}){
  const hub = useRecordHub(), record = (hubSeen(hub)[object] || []).find(r => sameId(r.id, row.id)) || row;
  const card = recordCardOf(record.name), tone = recordCardTone(card);
  const summary = React.useMemo(() => { if(!springCan('smartSummary')) return null;
    return smartSummaryOf(hub, object, record, null, visibleActivities(object, record, ((hub.activities || {})[object] || {})[record.id] || [])); }, [object, record, hub.activities]);
  // The sentence already says what is overdue and what is next: the insights under it are what is known about the person.
  const insights = summary ? summary.rows.filter(r => r.type !== 'Last promise' && !/^Overdue: /.test(r.detail)).slice(0, 2) : [];
  const sub = [record.jobTitle, record.company].map(v => String(formatValue(v) || '').trim()).find(Boolean) || '';
  const actions = shownQuickActions(objectQuickActions(object).map(key => ({key, enabled:true})), object, record);
  // What it creates stands at the bottom: the first filled, the second outlined; with nothing to create, Call is the filled one. The rest is a list above.
  const makes = actions.filter(q => /^create/.test(q.key)), lead = makes.length ? makes : actions.filter(q => q.key === 'call'), list = actions.filter(q => !lead.includes(q));
  return <>
    <div className={card.dark ? 'hof-hero' : 'hof-hero-ink'} style={{position:'relative', isolation:'isolate', borderRadius:12, overflow:'hidden', display:'flex', alignItems:'center', gap:10, minHeight:72, padding:'12px 10px 12px 12px', boxSizing:'border-box'}}>
      {/* A strip across the record's card, at its own height: where its colours are. */}
      <div aria-hidden="true" style={{position:'absolute', left:0, right:0, top:-46, height:180, zIndex:-1}}><RecordCardArt card={card}/></div>
      <RecordAvatar name={record.name} photo={record.photo} size={36} tint={tone.tint}/>
      <div style={{minWidth:0, flex:1}}>
        <button type="button" className={LINK_CLASS} onClick={onOpen} style={{border:'none', background:'transparent', padding:0, font:'inherit', fontSize:15, fontWeight:600, lineHeight:1.25, color:tone.text, cursor:'pointer', textAlign:'left', maxWidth:170,
          display:'-webkit-box', WebkitBoxOrient:'vertical', WebkitLineClamp:2, overflow:'hidden', overflowWrap:'anywhere'}}>{record.name}</button>
        {sub && <div style={{fontSize:12.5, color:tone.muted, maxWidth:170, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', marginTop:2}}>{sub}</div>}
      </div>
      {menu && <div style={{alignSelf:'flex-start', flexShrink:0, ...tone.actions}}>{menu(row)}</div>}
    </div>
    {summary && <div style={{padding:'12px 8px 0'}}>
      <div style={{display:'flex', alignItems:'center', gap:6, fontSize:12, fontWeight:500, color:T.attioMuted, marginBottom:4}}><SpringMark w={14}/>Smart Summary</div>
      <div style={{fontSize:13, lineHeight:1.5, color:T.attioText}}>{summary.sentence}</div>
      {insights.length > 0 && <div style={{display:'grid', gridTemplateColumns:'auto minmax(0, 1fr)', columnGap:12, rowGap:4, marginTop:8, fontSize:12.5, lineHeight:1.45}}>
        {insights.map((r, i) => <React.Fragment key={i}><span style={{color:T.attioMuted, whiteSpace:'nowrap'}}>{r.type}</span>
          <span style={{color:T.attioText, display:'-webkit-box', WebkitBoxOrient:'vertical', WebkitLineClamp:2, overflow:'hidden', overflowWrap:'anywhere'}}>{r.detail}</span></React.Fragment>)}
      </div>}
    </div>}
    {actions.length > 0 && <div style={{marginTop: summary ? 12 : 0, borderTop: summary ? `1px solid ${T.border}` : 'none', padding:'8px 2px 6px', display:'flex', flexDirection:'column', gap:8}}>
      {list.length > 0 && <div style={{display:'grid', gridTemplateColumns:'repeat(2, minmax(0, 1fr))', columnGap:4}}>
        {list.map(q => <button key={q.key} type="button" onClick={()=>onRun(q.key)} style={{display:'flex', alignItems:'center', gap:10, height:32, padding:'0 10px', border:'none', borderRadius:8, background:'transparent',
          fontFamily:'inherit', fontSize:13, color:T.attioText, cursor:'pointer', textAlign:'left', whiteSpace:'nowrap', minWidth:0}}>
          <Icon name={q.icon} size={15} color={T.gray600} style={{flexShrink:0}}/><span style={{overflow:'hidden', textOverflow:'ellipsis'}}>{/^go/i.test(q.label) ? q.label : q.short}</span></button>)}</div>}
      {lead.length > 0 && <div style={{display:'flex', gap:8, padding:'0 6px'}}>
        {lead.map((q, i) => <button key={q.key} type="button" className="hof-press" onClick={()=>onRun(q.key)} style={{flex:'1 1 0', minWidth:0, display:'inline-flex', alignItems:'center', justifyContent:'center', gap:7, height:34, padding:'0 10px', borderRadius:8,
          border:`1px solid ${i ? T.borderStrong : T.black}`, background: i ? '#fff' : T.black, fontFamily:'inherit', fontSize:13, fontWeight:500, color: i ? T.attioText : '#fff', cursor:'pointer', whiteSpace:'nowrap'}}>
          <Icon name={q.icon} size={14} color={i ? T.gray600 : '#fff'}/>{q.label}</button>)}</div>}
    </div>}
  </>;
}
Object.assign(window, {RecordHoverName});
