/* HOF Pulse ERP — Contact Detail.

   One Contact record, two presentations of the same content:
     • Full screen — where a record opens (2026-11-17: straight here from any entry point — its
                     name in the Table, on a card, the card's open icon — not in the side panel
                     first). It fills the content area (CRM sidebar and header stay): the panel's
                     content in a left column, the workspace tabs on the right.
     • Side panel  — over the Table/Board: what the page collapses into (Back to side panel),
                     and expands from again (Open Full Screen). While it's open, another record
                     clicked in the list takes its place in the side panel.

   The full page's top bar holds Layout Settings (Highlight Settings, Tab Settings — the tabs' order
   and which show). The tab bar shows as many tabs as fit and puts the rest under "<n> More", a
   dropdown; the open tab always stays in the bar. The Referrals tab (2026-11-23, on a Lead, a Deal
   and a Customer — ReferralsTab) lists the records created from this one with Create Referral
   Lead / Deal; Lead Properties show Referred By, the record this lead was created from (a link).

   The open workspace tab is in the address on the full page (router.jsx useRouteRecordTab,
   2026-11-30: #/crm/<branch>/leads/<id>/full?tab=emails); the record lists keep the open record.

   The Overview is one page that scrolls (2026-12-18): Highlights and the Smart Summary scroll away
   with the activity, whose search row stays at the top; every other tab scrolls its own content.
   Floating tabs (2026-12-10): every tab but Overview can be pulled out of the row into a window
   above the page, with everything it opens inside it (FloatingTabWindow, WorkspaceTabPane).

   The body (header, quick actions, Summary/activity section, Contact Properties) is a single
   component rendered in both, so the two can't drift apart. Layout follows the Attio record
   page; styling is the product's own.
    A value is edited by clicking it (OwnerEditableValue) and the full page steps to the next record of
    the list it was opened from (useListWalk) — 2026-12-23. */

/* ── Header: name, email, phone, quick actions ──────────────────────────────────────────── */

const nameInitials = (name) => (name || '').split(/\s+/).slice(0,2).map(w => w[0] || '').join('').toUpperCase();

// Copied, the icon turns into a check for 1.2 s (motion, 2026-12-04); the toast stays.
function CopyButton({text, label, onCopied}){
  const [h, setH] = React.useState(false);
  const dark = React.useContext(PanelHeroCtx);
  const [done, flagDone] = useBriefFlag();
  return (
    <button className="hof-press" title={`Copy ${label}`} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      onClick={e=>{ e.stopPropagation(); copyText(text).then(ok => { if(ok) flagDone(); onCopied(ok ? `${label[0].toUpperCase()+label.slice(1)} copied` : 'Copy failed'); }); }}
      style={{border:'none', background: h && dark ? dark.fillHover : 'transparent', borderRadius:6, width:24, height:24,
              display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', flexShrink:0}}>
      {done ? <span key="done" className="hof-card-in" style={{display:'flex'}}><Icon name="check" size={13} color={dark ? dark.text : T.attioText}/></span>
        : <span key="copy" className="hof-fade-in" style={{display:'flex'}}><Icon name="copy" size={13} color={dark ? dark.muted : T.attioMuted}/></span>}
    </button>
  );
}

/* Email and phone are link-style: clicking opens the product's own Email / Call action (not a
   mailto:/tel: link), so the touchpoint stays inside the CRM. Copy is a separate icon. */
/* The side panel's header card (2026-11-18): name, email and phone, the quick actions
   and the Primary one, as a small dark-mode card — a deep blue-black ground with a faint blue glow
   and a fine dot grid, everything on it white (the Primary a white button). It stays at the top of
   the panel while the properties scroll under it. PanelHeroCtx: inside it, so its rows draw white
   on dark. PanelNameCtx: the name row the record shell hands its body, with the panel's Close /
   Expand / ⋯. */
const PanelHeroCtx = React.createContext(false);
const PanelNameCtx = React.createContext(null);
const HERO = {bg:'#0B0D12', text:'#FFFFFF', muted:'#FFFFFF', link:'#FFFFFF', line:'rgba(255,255,255,0.18)', fill:'rgba(255,255,255,0.06)', fillHover:'rgba(255,255,255,0.14)', icon:'#FFFFFF', button:'#FFFFFF', buttonText:'#0B0D12', actions:{filter:'brightness(0) invert(1)'}};
// The record's card (2026-12-25): soft blurred colour with a fine film grain — recordCards.jsx.
const HERO_BG = [
  'radial-gradient(110% 85% at 100% 0%, rgba(64,110,255,0.30) 0%, rgba(64,110,255,0) 58%)',
  'radial-gradient(90% 70% at 0% 100%, rgba(90,130,255,0.14) 0%, rgba(90,130,255,0) 62%)',
  'radial-gradient(circle, rgba(255,255,255,0.05) 0.8px, transparent 1.1px)',
].join(', ');
// The light version (Side Panel Settings → Card Style → Light): a pale blue-white ground, the same glow and dots in soft grey.
const HERO_LIGHT_BG = [
  'radial-gradient(110% 85% at 100% 0%, rgba(64,110,255,0.14) 0%, rgba(64,110,255,0) 58%)',
  'radial-gradient(90% 70% at 0% 100%, rgba(90,130,255,0.08) 0%, rgba(90,130,255,0) 62%)',
  'radial-gradient(circle, rgba(15,23,42,0.07) 0.8px, transparent 1.1px)',
].join(', ');
const HERO_DOTS = '10px 10px';
// Links on the card stay white on hover (the app's blue hover is for light backgrounds).
if(typeof document !== 'undefined' && !document.getElementById('hof-hero-style')){
  const st = document.createElement('style'); st.id = 'hof-hero-style';
  st.textContent = '.hof-hero .hof-link{text-decoration-color:rgba(255,255,255,.55)}.hof-hero .hof-link:hover,.hof-hero button:hover>.hof-link{color:#fff!important;text-decoration-color:#fff!important}'
    + '.hof-hero-ink .hof-link{text-decoration-color:rgba(20,21,26,.45)}.hof-hero-ink .hof-link:hover,.hof-hero-ink button:hover>.hof-link{color:#14151A!important;text-decoration-color:#14151A!important}';
  document.head.appendChild(st);
}
/* `variant`: Side Panel Settings → Card Style — 'dark' (to start with) or 'light' (its rows as
   anywhere else: dark text, the black Primary). */
// Light only for now (2026-11-18): the dark card and the Card Style choice are kept for later.
const HERO_LIGHT_ONLY = true;
function PanelHeroCard({children, variant}){
  const open = React.useContext(RecordAccessCtx), name = open && open.record ? open.record.name : '';
  if(LOOK_ON){
    const card = recordCardOf(name);
    return (
      <div className={card.dark ? 'hof-hero' : 'hof-hero-ink'} style={{position:'sticky', top:0, zIndex:3, isolation:'isolate', borderRadius:16, boxShadow:'0 -16px 0 #fff'}}>
        <div style={{padding:16, display:'flex', flexDirection:'column', gap:14}}>
          <PanelHeroCtx.Provider value={recordCardTone(card)}>{children}</PanelHeroCtx.Provider></div>
        <RecordCardArt card={card}/>
      </div>
    );
  }
  const light = HERO_LIGHT_ONLY || variant === 'light';
  return (
    <div className={light ? undefined : 'hof-hero'} style={{position:'sticky', top:0, zIndex:3, borderRadius:16, padding:'18px 18px 20px', display:'flex', flexDirection:'column', gap:14,
      background: light ? '#F6F8FE' : HERO.bg, backgroundImage: light ? HERO_LIGHT_BG : HERO_BG, backgroundSize:`auto, auto, ${HERO_DOTS}`,
      border:`1px solid ${light ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.06)'}`,
      boxShadow: `0 -16px 0 #fff, 0 8px 24px ${light ? 'rgba(15,23,42,.06)' : 'rgba(11,13,18,.18)'}`}}>
      <PanelHeroCtx.Provider value={light ? false : HERO}>{children}</PanelHeroCtx.Provider>
    </div>
  );
}
// A name row's colours on the card (`on`: PanelHeroCtx), and its avatar's; a long name takes a second line there, and a long email, so they stay off the card's colour.
const heroName = (on) => ({name: on ? on.text : T.attioText, sub: on ? on.muted : T.attioMuted, avatar: on ? '#FFFFFF' : T.attioText, mark: on ? '#0B0D12' : '#fff', tint: on ? on.tint : undefined,
  lines: on && on.tint ? {whiteSpace:'normal', display:'-webkit-box', WebkitBoxOrient:'vertical', WebkitLineClamp:2, lineHeight:1.2, maxWidth:200, overflowWrap:'anywhere'} : {},
  subLines: on && on.tint ? {maxWidth:200} : {},
  // The panel's ⋯ / Expand / Close icons are drawn for white backgrounds: shown in the card's text colour here.
  actions: on ? on.actions : {}});

function ContactLine({icon, value, label, onOpen, onCopied}){
  const dark = React.useContext(PanelHeroCtx);
  if(!value) return (
    <div style={{display:'flex', alignItems:'center', gap:8, height:26}}>
      <Icon name={icon} size={14} color={dark ? dark.muted : T.attioFaint}/>
      <span style={{fontSize:13, color: dark ? dark.muted : T.attioFaint}}>No {label}</span>
    </div>
  );
  return (
    <div style={{display:'flex', alignItems:'center', gap: dark ? 6 : 8, minHeight:26, minWidth:0, maxWidth: dark && dark.tint ? 252 : undefined}}>
      <Icon name={icon} size={14} color={dark ? dark.muted : T.attioMuted}/>
      <button onClick={onOpen} title={`${label === 'email' ? 'Email' : 'Call'} ${value}`} className={LINK_CLASS}
        style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontSize:13,
                color: dark ? dark.link : T.attioText, minWidth:0, ...(dark ? {textAlign:'left', lineHeight:1.35, overflowWrap:'anywhere'} : {whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'})}}>
        {value}
      </button>
      <CopyButton text={value} label={label} onCopied={onCopied}/>
    </div>
  );
}

/* Icon-only quick action; the label lives in the tooltip and accessible name. */
/* `caption`: the action's short name beneath the icon (the side panel's quick actions). */
function QuickAction({icon, label, onClick, caption}){
  const [h, setH] = React.useState(false);
  const dark = React.useContext(PanelHeroCtx);
  const btn = (
    <button className="hof-press" onClick={onClick} title={label} aria-label={label}
      onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      style={{width:34, height:32, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0,
              border:`1px solid ${dark ? dark.line : T.borderStrong}`, background: dark ? (h ? dark.fillHover : dark.fill) : '#fff', borderRadius:8, cursor:'pointer'}}>
      <Icon name={icon} size={15} color={dark ? dark.icon : T.gray600}/>
    </button>
  );
  if(!caption) return btn;
  return (
    <div style={{display:'flex', flexDirection:'column', alignItems:'center', gap:5, minWidth:34}}>
      {btn}<span onClick={onClick} data-hof-hover-to="prev" style={{fontSize:11.5, color: dark ? dark.muted : T.attioMuted, whiteSpace:'nowrap', cursor:'pointer', lineHeight:1.2}}>{caption}</span>
    </div>
  );
}

/* Name row. In the side panel it also carries Close / Expand / menu (`headerActions`) and is
   rendered outside the scrolling body, so those controls never scroll away — the panel has no
   separate top bar. The full-screen view uses it without actions, inside its own column. */
/* `subtitle`: what Layout Settings puts under the name (Avatar subtitle) — Job Title by default. */
const contactSubtitle = (contact, settings) => { const k = (settings || DEFAULT_PANEL_SETTINGS()).subtitle; return k ? (contact[k] == null ? '' : String(formatValue(contact[k]))) : ''; };
// `user`: a person's profile (not a record) keeps its initials.
function NameRow({contact, subtitle, headerActions, user}){
  const c = heroName(React.useContext(PanelHeroCtx));
  return (
    <div style={{display:'flex', alignItems:'center', gap:10, minWidth:0}}>
      {/* The record's avatar (its Avatar property, 2026-11-19): its photo, else its first letter. */}
      {user ? <span style={{
        width:36, height:36, borderRadius:9999, background:c.avatar, color:c.mark, flexShrink:0,
        fontSize:13, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center',
      }}>{nameInitials(contact.name)}</span> : <RecordAvatar name={contact.name} photo={contact.photo} size={36} tint={c.tint}/>}
      <div style={{minWidth:0, flex:1}}>
        <div style={{fontSize:17, fontWeight:600, color:c.name, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', ...c.lines}}>{contact.name}</div>
        {subtitle && <div style={{fontSize:12.5, color:c.sub, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', ...c.subLines}}>{subtitle}</div>}
      </div>
      {headerActions && <div style={{display:'flex', alignItems:'center', gap:2, flexShrink:0, ...c.actions}}>{headerActions}</div>}
    </div>
  );
}

/* The email opens a new email to the record in the composer (body or a template), as the Email
   quick action does; the phone starts a call. */
function DetailHeader({contact, onStub, onCopied, onCall, withName=true, subtitle}){
  const hub = useRecordHub();
  const compose = () => hub && contact.id != null ? hub.composeEmail({object:'contacts', id:contact.id}) : onStub('Email');
  return (
    <div style={{display:'flex', flexDirection:'column', gap:12}}>
      {withName && <NameRow contact={contact} subtitle={subtitle}/>}
      <div>
        <ContactLine icon="envelope" label="email" value={contact.email} onOpen={compose} onCopied={onCopied}/>
        <ContactLine icon="call" label="phone number" value={contact.phone} onOpen={()=>onCall ? onCall(contact) : onStub('Call')} onCopied={onCopied}/>
      </div>
    </div>
  );
}

/* Quick actions, in the order and selection set in Layout Settings — the shared set (contactActions.jsx),
   each running what its ⋯ menu item runs. */
const contactQuickHandlers = (contact, actions, onStub, onCall) => ({onStub, goTo:(t) => goToLinked('contacts', contact, t),
  onTool: actions && actions.onTool ? (k) => actions.onTool(k, contact) : (k) => k === 'call' && onCall ? onCall(contact) : onStub(quickActionLabel('contacts', k)),
  onOwner: actions && actions.onOwner && (() => actions.onOwner(contact)),
  onCreateDeal: actions && actions.onCreateRecord && (() => actions.onCreateRecord('Create Deal', contact)),
  onCreateCustomer: actions && actions.onCreateRecord && (() => actions.onCreateRecord('Create Customer', contact))});
/* A record's quick actions in its side panel (Contacts, Deals and Customers alike): the icons,
   then — where Layout Settings names one Primary — that action beneath them as a filled button with
   its icon and name (contactActions.jsx splitQuickActions). `onRun(action)`. */
function QuickActionsBlock({items, primaryKey, object, record, onRun}){
  const {primary, icons} = splitQuickActions(items, primaryKey, object, record);
  const dark = React.useContext(PanelHeroCtx);
  if(!primary && !icons.length) return null;
  // On the card: one row while the names fit (a few stand close together), else two even ones.
  const need = icons.reduce((w, q) => w + Math.max(34, String(q.short || '').length * 6.2) + 4, 0), perRow = need <= 312 ? icons.length : Math.ceil(icons.length / 2);
  return (
    <div style={{display:'flex', flexDirection:'column', gap:10}}>
      {icons.length > 0 && <div style={ dark && icons.length > 3 ? {display:'grid', gridTemplateColumns:`repeat(${perRow}, auto)`, justifyContent:'space-between', width: need <= 226 ? 'calc(100% - 128px)' : '100%', minWidth:210, gap:'10px 4px', alignItems:'start'} : {display:'flex', gap:16, flexWrap:'wrap', alignItems:'flex-start'}}>
        {icons.map(q => <QuickAction key={q.key} icon={q.icon} label={q.label} caption={q.short} onClick={()=>onRun(q)}/>)}
      </div>}
      {primary && <button className="hof-press" onClick={()=>onRun(primary)}
        style={{display:'flex', alignItems:'center', justifyContent:'center', gap:8, width:'100%', height:34, border:'none', borderRadius:8, background: dark ? dark.button : T.black, color: dark ? dark.buttonText : '#fff',
                fontSize:13, fontWeight:500, fontFamily:'inherit', cursor:'pointer'}}>
        <Icon name={primary.icon} size={14} color={dark ? dark.buttonText : '#fff'}/>{primary.short || primary.label}
      </button>}
    </div>
  );
}
function PanelQuickActions({contact, items, primaryKey, actions, onStub, onCall}){
  const h = contactQuickHandlers(contact, actions, onStub, onCall);
  return <QuickActionsBlock items={items} primaryKey={primaryKey} object="contacts" record={contact} onRun={(q)=>runQuickAction(q.key, h, q.label)}/>;
}

/* ── Contact Properties ────────────────────────────────────────────────────────────────── */

/* Field order is fixed by the product spec. Name, email and phone are in the header; Primary
   Company appears under the name; Lifecycle Stage and Lead Status are deliberately not shown. */
// The full date ("Nov 10, 2026"): lists sort and filter by it; panels show it through dateShown.
const fmtInfoDate = (d) => d ? d.toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'}) : '';

/* Owner dates come from the contact's own history, not stored fields:
     Owner Change Date     — the most recent Owner change activity; blank if the owner never changed.
     Owner Assignment Date — when the current owner got the contact: the latest change *to* them,
                             or the Create Date if they have owned it since it was created.
     Owner Assigned By     — who made that assignment (2026-11-16): the person, or the workflow by
                             name, as the Owner change reads; for an owner the record was created
                             with, whoever created it (`ownerSetBy`, stamped since — blank before). */
function ownerDates(contact, acts){
  const changes = acts.filter(a => a.type === 'ownerChange');   // acts are newest first
  const lastChange = changes[0];
  // History holds user IDs (older entries: names); `contact.owner` is the name shown.
  const toCurrent = changes.find(a => userLabel(a.to) === userLabel(contact.owner));
  return {
    // The Create Date as a day (a lead's is a date and time since 2026-11-27, as a deal's).
    assigned: !contact.owner ? '' : toCurrent ? fmtInfoDate(toCurrent.at) : String(contact.created || '').split(', ').slice(0, 2).join(', '),
    assignedBy: !contact.owner ? '' : toCurrent ? (toCurrent.by || '') : (contact.ownerSetBy || ''),
    changed:  lastChange ? fmtInfoDate(lastChange.at) : '',
  };
}

/* Record Owner in a record's side panel: the owner's name opens their profile (OwnerLink); the
   edit icon — the one other properties have — reassigns it in the Edit Owner window (the searchable
   user list). The change goes through the record's own update (hub.updateRecord), so it's kept in
   the owner history. Shown to people who may assign the record's owner (Records → Administrative →
   Assign <Record> Owner — ownerChangeCan; it was Edit until 2026-12-01). */
function OwnerValue({object, record, name}){
  const hub = useRecordHub();
  const [editing, setEditing] = React.useState(false);
  const raw = hub && ((hub.records || {})[object] || []).find(r => String(r.id) === String(record.id));
  const can = !!raw && ownerChangeCan(object, raw);
  const noun = HUB_NOUN[object] || 'Record';
  const engineCtx = useWorkflowEngineCtx(), handover = raw && engineCtx ? pendingHandover(engineCtx, object, raw.id) : null;
  return (
    <span style={{flex:1, minWidth:0, display:'flex', alignItems:'baseline', flexWrap:'wrap', columnGap:6, rowGap:2}}>
      {name ? <OwnerLink name={name}/> : <span style={{fontSize:13, color:T.attioFaint}}>—</span>}
      {/* A handover still to be accepted (2026-11-23): the record stays with its owner meanwhile. */}
      {handover && <span style={{fontSize:12.5, color:T.attioMuted, width:'100%', order:9}}>Handover to {userLabel(handover.to)} pending</span>}
      {can && <button onClick={()=>setEditing(true)} title={`Edit ${noun} Owner`} aria-label={`Edit ${noun} Owner`}
        style={{border:'none', background:'transparent', padding:2, cursor:'pointer', display:'flex', alignSelf:'center', flexShrink:0}}>
        <Icon name="edit" size={12} color={T.gray600}/>
      </button>}
      {editing && <ChangeOwnerModal record={raw} noun={noun} users={assignableUsers((hub.data || {}).users, hub.data)} ownerName={userLabel}
        onClose={()=>setEditing(false)} onSave={(owner)=>{ withUndo(hub, () => hub.updateRecord(object, raw.id, {owner})); setEditing(false); }}/>}
    </span>
  );
}
/* Record Owner value: blue link text that underlines on hover, so it reads as clickable. Inside
   a record detail (Contact, Deal, Customer) it opens the owner's profile panel over the record. */
const OwnerProfileCtx = React.createContext(null);
function OwnerLink({name, onOpen}){
  const profile = React.useContext(OwnerProfileCtx);
  const open = profile ? () => profile.open(name) : onOpen;
  if(!open) return <span style={{fontSize:13, color:T.attioText}}>{name}</span>;
  return (
    // The one click-action look (shared.jsx LINK_CLASS): dark, underlined, all blue on hover.
    <button onClick={open} className={LINK_CLASS}
      style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontSize:13, color:T.attioText, textAlign:'left', fontFamily:'inherit'}}>
      {name}
    </button>
  );
}

/* A colleague's name on a card (2026-12-25, Mohsin: "Name of the person should be clickable on
   cards"): their profile, the user side panel, as OwnerLink opens it — it brings its own panel, so it
   works on a board. A name that is no user of this CRM (a workflow, someone gone) is plain text. */
function PersonLink({name, style}){
  const hub = useRecordHub(), profile = React.useContext(OwnerProfileCtx);
  const [open, setOpen] = React.useState(false);
  const users = ((hub && hub.data) || {}).users || [], u = users.find(x => x.name === name && !x.deleted);
  const text = {minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', ...(style || {})}, stop = (e) => e.stopPropagation();
  if(!u) return <span style={text}>{name}</span>;
  return (<>
    <button type="button" className={LINK_CLASS} onMouseDown={stop} onClick={(e)=>{ e.stopPropagation(); profile ? profile.open(name) : setOpen(true); }}
      style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontSize:12.5, color:T.attioText, textAlign:'left', fontFamily:'inherit', ...text}}>{name}</button>
    {/* Over the page: nothing done in it reaches the card, which opens and drags. */}
    {open && ReactDOM.createPortal(<div onClick={stop} onMouseDown={stop}><OwnerProfilePanel key={u.id} name={u.id} fixed onClose={()=>setOpen(false)}/></div>, document.body)}
  </>);
}

/* A property's label in a record's properties list (one line, the full label on hover), with the
   red mark when an open workflow violation asks for it. */
function PropertyRowLabel({k, label}){
  return (
    <span title={label} style={{width:158, flexShrink:0, display:'inline-flex', alignItems:'center', gap:6, minWidth:0}}>
      <span style={{fontSize:12.5, color:T.attioMuted, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', minWidth:0}}>{label}</span>
      <ViolationMark prop={k}/>
    </span>
  );
}
function ContactInfo({contact, acts, onStub, keys, onOpenDeals, onOpenCustomers, panelProperties}){
  const owner = ownerDates(contact, acts);
  const hub = useRecordHub();
  const listsMe = (r) => contactIdsOf(r).some(id => sameId(id, contact.id));
  const contactDeals = (hubSeen(hub).deals || []).filter(listsMe);   // those they may see (Records → View)
  const openDeal = (d) => onOpenDeals ? onOpenDeals(contact, d.id) : onStub(`Deal · ${d.name}`);
  const contactCustomers = (hubSeen(hub).customers || []).filter(listsMe);
  const openCustomer = (c) => onOpenCustomers ? onOpenCustomers(contact, c.id) : onStub(`Customer · ${c.name}`);
  // Referred By: the record this lead was created from (Create Referral Lead) — its name opens it.
  const referrer = hub ? referrerOf(hubSeen(hub), contact) : null;

  /* Values that point at another record open it. Neither a user profile nor Deal records are
     defined yet, so they open the standard placeholder named after the record. An editable
     property is also edited in place (hover → edit icon); the full form stays in the three-dot
     menu (Edit contact). Rows are the Contact properties from Settings (contactPanelProperties):
     the worked-out ones, then each property's stored value. */
  const special = {
    owner:         {value:contact.owner, open:(v)=>onStub(`Lead Owner · ${v}`), ownerLink:true},
    ownerAssigned: {value:owner.assigned},
    ownerAssignedBy: {value:owner.assignedBy},
    ownerChanged:  {value:owner.changed},
    deals:         {value: contactDeals.length ? String(contactDeals.length) : '', deals:contactDeals},
    customers:     {value: contactCustomers.length ? String(contactCustomers.length) : '', customers:contactCustomers},
    referrer:      {value: referrer ? referrer.record.name || '' : '', open:() => hub.openRecord(referrer.object, referrer.record.id, 'full')},
    // Lead Pipeline / Lead Stage by name (the lead keeps ids); Next Activity Date from its activity (2026-11-27).
    pipeline:      {value: pipelineValueText('contacts', 'pipeline', contact) || ''},
    stage:         {value: pipelineValueText('contacts', 'stage', contact) || ''},
    nextActivity:  {value: nextActivityDate(acts)},
  };
  const rows = (panelProperties || contactPanelProperties()).map(p => ({key:p.key, label:p.label,
    ...(special[p.key] || {value: contact[p.key] == null ? '' : String(formatValue(contact[p.key]))})}));
  // Which properties show, and in what order, is set in Layout Settings.
  const shown = keys ? keys.map(k => rows.find(r => r.key === k)).filter(Boolean) : rows;
  if(!shown.length) return null;

  return (
    <div>
      <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6}}>
        <span style={{fontSize:11, fontWeight:600, color:T.attioFaint, textTransform:'uppercase', letterSpacing:.4}}>Lead Properties</span>
      </div>
      {shown.map(r => (
        <div key={r.key} style={{display:'flex', alignItems:'baseline', gap:12, padding:'7px 0', borderBottom:`1px solid ${T.attioLine}`, minHeight:32}}>
          {/* A label longer than the column truncates (full label on hover). */}
          <PropertyRowLabel k={r.key} label={r.label}/>
          {r.key === 'profileType' ? <ProfileTypeValue contactId={contact.id}/>
          : r.key === 'mergeStatus' && r.value ? <span style={{fontSize:13, color:T.attioText, minWidth:0}}><MergeStatusValue object="contacts" id={contact.id} value={r.value}/></span>
          : panelEditSpec(hub, 'contacts', contact, r.key) ? <PanelEditableValue spec={panelEditSpec(hub, 'contacts', contact, r.key)} display={r.value}/>
          : r.ownerLink ? <OwnerValue object="contacts" record={contact} name={r.value}/>
          : !r.value ? (
            <span style={{fontSize:13, color:T.attioFaint}}>—</span>
          ) : r.deals ? (
            <AssociatedRecordsValue records={r.deals} noun="deal" onOpen={openDeal}/>
          ) : r.customers ? (
            <AssociatedRecordsValue records={r.customers} noun="customer" onOpen={openCustomer}/>
          ) : r.ownerLink ? (
            <OwnerLink name={r.value} onOpen={()=>r.open(r.value)}/>
          ) : r.open ? (
            <button onClick={()=>r.open(r.value)} className={LINK_CLASS} style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontSize:13, color:T.attioText, textAlign:'left', fontFamily:'inherit'}}>{r.value}</button>
          ) : (
            <PanelPlainValue object="contacts" k={r.key} value={r.value}/>
          )}
        </div>
      ))}
    </div>
  );
}

/* An association in a record's side panel (Associated Deals / Customers): one record shows its
   name (opens it); several show "N deals" / "N customers" with a dropdown of their names —
   picking one opens that record. `noun`: 'deal' or 'customer'. */
/* `inTable`: inside a table cell (which clips), the list opens as a fixed layer over the page —
   the row ⋯ menu's way (ActionsMenu) — with the same look. `count`: shown in place of the name /
   "N records" (a form's submissions: the number only). `truncate`: one line, cut with an ellipsis
   (the full text on hover). */
function AssociatedRecordsValue({records, noun, onOpen, width=220, inTable=false, count, truncate=false}){
  const [open, setOpen] = React.useState(false);
  const [up, setUp] = React.useState(false);
  const [pos, setPos] = React.useState(null);
  const btnRef = React.useRef(null), menuRef = React.useRef(null);
  const z = useFloatZ(inTable && !!pos);
  // Opens above the trigger when there isn't room below (rows near the panel's bottom).
  const toggle = (e) => { const r = e.currentTarget.getBoundingClientRect(), h = records.length * 34 + 14;
    if(inTable){ setPos(pos ? null : {top: window.innerHeight - r.bottom < h + 8 ? Math.max(8, r.top - h - 4) : r.bottom + 4, left:Math.max(8, Math.min(r.left, window.innerWidth - width - 8))}); return; }
    setUp(r.bottom + 12 + records.length * 34 > window.innerHeight); setOpen(o => !o); };
  React.useEffect(() => {
    if(!pos) return;
    const close = () => setPos(null);
    const onDown = (e) => { if(menuRef.current && !menuRef.current.contains(e.target) && !btnRef.current.contains(e.target)) close(); };
    const onKey = (e) => { if(e.key === 'Escape') close(); };
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey);
                   window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [pos]);
  const link = {border:'none', background:'transparent', padding:0, cursor:'pointer', fontSize:13, color:T.attioText, textAlign:'left', fontFamily:'inherit'};   // with LINK_CLASS
  if(records.length === 1) return <button onClick={()=>onOpen(records[0])} className={LINK_CLASS} title={truncate ? records[0].name : undefined}
    style={{...link, minWidth:0, ...(count != null ? {fontVariantNumeric:'tabular-nums'} : truncate ? {maxWidth:'100%', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'} : {overflowWrap:'anywhere'})}}>{count != null ? count : records[0].name}</button>;
  const items = (close) => records.map(x => <MenuItem key={x.id} label={x.name} onClick={()=>{ close(); onOpen(x); }}/>);
  return (
    <span style={{position:'relative', minWidth:0}}>
      <button ref={btnRef} onClick={toggle} aria-expanded={inTable ? !!pos : open} style={{...link, display:'inline-flex', alignItems:'center', gap:4}}>
        {count != null ? <span style={{fontVariantNumeric:'tabular-nums'}}>{count}</span> : `${records.length} ${noun}s`}<Icon name="chevDown" size={T.chevronSize} color={T.attioBlue}/>
      </button>
      {inTable ? pos && ReactDOM.createPortal(
        <div ref={menuRef} style={{position:'fixed', top:pos.top, left:pos.left, width, zIndex:z, background:'#fff', border:`1px solid ${T.border}`, borderRadius:10, padding:6,
          boxShadow:'0 4px 16px rgba(16,24,40,.12)', fontWeight:400, textAlign:'left'}}>{items(() => setPos(null))}</div>, document.body)
      : <MenuShell open={open} onClose={()=>setOpen(false)} up={up} width={width}>{items(() => setOpen(false))}</MenuShell>}
    </span>
  );
}

/* The shared body: the profile (name, email, phone) always first, then the four sections in the
   order and form set in Layout Settings (panelSettings.jsx). Summary and activity dropdowns use
   the same treatment as the Board card. */
function ContactDetailBody({contact, acts, onStub, onCopied, onCall, withName=true, settings, actions, panelProperties}){
  const ps = settings || DEFAULT_PANEL_SETTINGS();
  const sections = {
    quickActions: () => <PanelQuickActions contact={contact} items={ps.quickActions} primaryKey={ps.primaryAction} actions={actions} onStub={onStub} onCall={onCall}/>,
    smartSummary: () => true ? null : (   // gone from the side panel (2026-11-23): Smart Summary is on the Overview
      <div style={activityBox}><SummaryBlock contact={contact} acts={acts} source="From activity"/></div>
    ),
    dropdowns: () => {
      const on = ps.dropdowns.filter(d => d.enabled && CARD_DROPDOWNS.some(x => x.key === d.type));
      if(!on.length) return null;
      return (
        <div style={activityBox}>
          {on.map((d, i) => {
            const dd = CARD_DROPDOWNS.find(x => x.key === d.type);
            return <ActivityDropdown key={d.id} first={i === 0} icon={dd.icon} label={dd.label} contact={contact}
              context={dd.type ? 'type' : 'all'} items={dd.type ? acts.filter(a => a.type === dd.type) : listedActivities(acts)}
              count={d.count} emptyText={dd.empty} linkLabel={dd.link} onLink={()=>onStub(dd.link)}/>;
          })}
        </div>
      );
    },
    contactProperties: () => <ContactInfo contact={contact} acts={acts} onStub={onStub} onOpenDeals={actions && actions.onOpenDeals} onOpenCustomers={actions && actions.onOpenCustomers} panelProperties={panelProperties}
      keys={ps.contactProperties.filter(p => p.enabled).map(p => p.key)}/>,
  };
  const nameRow = React.useContext(PanelNameCtx);
  return (
    <div style={{display:'flex', flexDirection:'column', gap:18}}>
      <PanelHeroCard variant={ps.cardStyle}>
        {nameRow}
        <DetailHeader contact={contact} onStub={onStub} onCopied={onCopied} onCall={onCall} withName={withName && !nameRow} subtitle={contactSubtitle(contact, ps)}/>
        {sections.quickActions()}
      </PanelHeroCard>
      {nameRow && <ViolationNotice/>}
      <ClientTimeStrip/>
      {nameRow && <AutomationNotice/>}
      {ps.order.filter(id => id !== 'quickActions').map(id => { const el = sections[id] && sections[id](); return el ? <React.Fragment key={id}>{el}</React.Fragment> : null; })}
    </div>
  );
}

const barIconBtn = {
  width:30, height:30, borderRadius:8, border:'none', background:'transparent', cursor:'pointer',
  display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0,
};

/* ── Full screen ────────────────────────────────────────────────────────────────────────── */

/* Workspace tabs, in the default order (each record type's Layout Settings → Tab Settings may
   reorder and hide them; Overview stays first). `list` marks tabs that hold lists of records;
   only those get Search and Filter. */
const CONTACT_TABS = [
  {id:'overview', label:'Overview',         icon:'overview', list:false},
  {id:'calls',    label:'Calls',            icon:'call',     list:true},
  {id:'notes',    label:'Notes',            icon:'notepad',  list:true},
  {id:'email',    label:'Emails',            icon:'envelope', list:true},
  {id:'whatsapp', label:'WhatsApp',         icon:'whatsapp', list:false},   // whatsapp.jsx RecordWhatsAppTab (2026-12-31)
  {id:'tasks',    label:'Tasks',            icon:'tasks',    list:true},
  {id:'meetings', label:'Meetings',         icon:'videoCamera', list:true},
  {id:'profile',  label:'Customer Profile', icon:'profile',  list:false},
  {id:'accounting', label:'Accounting',     icon:'coins',    list:false},
  {id:'quotes',   label:'Quotes',           icon:'quote',    list:true},
  {id:'files',    label:'Files',            icon:'folder',   list:true},
  {id:'documents', label:'Documents',       icon:'files',    list:true},
  {id:'deals',    label:'Deals',            icon:'deals',    list:true},
  {id:'customers', label:'Customers',       icon:'customers', list:true},
  {id:'referrals', label:'Referrals',       icon:'usersThree', list:true},   // the leads created from this one (2026-11-23 — ReferralsTab)
];
/* The Referrals tab (2026-11-23) of a Lead, a Deal and a Customer: the records created from this
   one with Create Referral Lead / Deal — those whose `referredBy` points at it (dataModel.jsx
   referralsOf) — as the other associated-record lists (dealDetail.jsx AssociatedRecords): the name
   opens the record; its type, owner, stage and created date beside it. It joins the tabs after the
   associated records' and takes part in Tab Settings like any tab (saved Tab Settings that don't
   name it yet keep it after the tabs they name — overviewSettings.jsx arrangeRecordTabs). */
const REFERRAL_COLUMNS = [{key:'name', label:'Name', width:'1.4fr'}, {key:'type', label:'Type'}, {key:'owner', label:'Owner'}, {key:'stage', label:'Stage'}, {key:'created', label:'Created Date'}];
function ReferralsTab({object, record, q}){
  const hub = useRecordHub();
  const data = (hub && hub.data) || {};
  const rows = referralsOf(hubSeen(hub), object, record && record.id).map(({object:o, record:r}) => ({id:`${o}:${r.id}`, object:o, recordId:r.id, name:r.name, type:HUB_NOUN[o],
    owner:userLabel(r.owner), stage: o === 'contacts' ? r.contactType || '' : stageLabelIn(data, r.pipeline, r.stage) || '', created:dateOnly(r.created)}));
  if(!rows.length) return <EmptyState compact title="No referrals yet"/>;
  return <AssociatedRecords columns={REFERRAL_COLUMNS} rows={rows} q={q} empty="No referrals yet" onOpen={(r)=>hub.openRecord(r.object, r.recordId, 'full')}/>;
}

/* Pulling a tab out of the row (2026-12-10, Mohsin — floating tabs): press a tab and drag it; past
   a few pixels a lifted copy follows the pointer (as the board's card) and the tab dims in the row;
   let go outside the row and `onDragOut(id, point)` floats it there; let go inside, or Escape, and
   nothing happens. A plain click still opens the tab. */
function useTabPullOut(tab, onDragOut, barRef){
  const [drag, setDrag] = React.useState(null);   // {x, y, dx, dy, out} while pulling
  const moved = React.useRef(false);
  const onPointerDown = (e) => {
    if(!onDragOut || e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
    moved.current = false;
    const outside = (x, y) => { const b = barRef && barRef.current ? barRef.current.getBoundingClientRect() : r;
      return y > b.bottom + 10 || y < b.top - 10 || x < b.left - 10 || x > b.right + 10; };
    const entry = {close:() => stop()};   // Escape while pulling: put it back
    const move = (ev) => {
      if(!moved.current){ if(Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        moved.current = true; document.body.style.userSelect = 'none'; ESCAPE_STACK.push(entry); }
      setDrag({x:ev.clientX, y:ev.clientY, dx:sx - r.left, dy:sy - r.top, out:outside(ev.clientX, ev.clientY)});
    };
    const stop = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', stop);
      const i = ESCAPE_STACK.indexOf(entry); if(i >= 0) ESCAPE_STACK.splice(i, 1);
      document.body.style.userSelect = ''; setDrag(null);
      setTimeout(() => { moved.current = false; }, 0);   // after the click this pointer-up may cause
    };
    const up = (ev) => { const pulled = moved.current && outside(ev.clientX, ev.clientY); stop(); if(pulled) onDragOut(tab.id, {x:ev.clientX, y:ev.clientY}); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', stop);
  };
  const ghost = drag && ReactDOM.createPortal(
    <div aria-hidden="true" style={{position:'fixed', left:drag.x - drag.dx, top:drag.y - drag.dy, zIndex:200, pointerEvents:'none', display:'flex', alignItems:'center', gap:6,
      padding:'8px 12px', background:'#fff', border:`1px solid ${T.border}`, borderRadius:8, transform:'scale(1.02)', fontSize:13, fontWeight:600, color:T.attioText, whiteSpace:'nowrap',
      boxShadow: drag.out ? '0 14px 32px rgba(16,24,40,.18)' : '0 4px 12px rgba(16,24,40,.12)', transition:`box-shadow var(--hof-fast) var(--hof-out)`}}>
      <Icon name={tab.icon} size={14} color={T.attioText}/>{tab.label}
    </div>, document.body);
  return {onPointerDown, pulled:() => moved.current, dragging:!!drag, ghost};
}

/* `more`: the bar's "<n> More" — semibold, no icon, a chevron, and no underline (it isn't a tab).
   `onDragOut`: the tab can be pulled out of the row into a floating window (useTabPullOut). */
function WorkspaceTab({tab, active, onClick, more, open, onDragOut, barRef}){
  const [h, setH] = React.useState(false);
  const line = React.useRef(null);
  useTabLine(line, active && !more);   // the underline glides to the tab opened (motion.jsx)
  const pull = useTabPullOut(tab, onDragOut, barRef);
  return (<>
    <button onClick={(e)=>{ if(!pull.pulled()) onClick(e); }} onPointerDown={pull.onPointerDown} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      style={{
        display:'flex', alignItems:'center', gap:6, padding:'12px 10px', border:'none', background:'transparent',
        cursor:'pointer', whiteSpace:'nowrap', fontSize:13, flexShrink:0, marginBottom:-1, position:'relative',
        color: active || open || more ? T.attioText : h ? T.gray800 : T.attioMuted, fontWeight: active || more ? 600 : 400,
        borderBottom:'2px solid transparent', opacity: pull.dragging ? .35 : 1,
      }}>
      <span ref={line} aria-hidden="true" style={{position:'absolute', left:0, right:0, bottom:-2, height:2, background: active && !more ? T.attioText : 'transparent', pointerEvents:'none'}}/>
      {more ? <>{tab.label}<Icon name="chevDown" size={T.chevronSize} color={T.attioMuted} style={{transform: open ? 'rotate(180deg)' : 'none', transition:'transform var(--hof-base) var(--hof-inout)'}}/></>
        : <><Icon name={tab.icon} size={14} color={active ? T.attioText : T.attioMuted}/><span className="hof-stable" data-label={tab.label}>{tab.label}</span>
          {/* An open workflow violation resolved in this tab (workflowEngine.jsx). */}
          <ViolationMark tab={tab.id}/></>}
    </button>
    {pull.ghost}
  </>);
}

/* The workspace's tab bar: as many tabs as fit, in order, and the rest under "<n> More" — a
   dropdown that opens the one picked. The open tab always stays in the bar. */
const WORKSPACE_TAB_GAP = 2, WORKSPACE_MORE_W = 96;
function WorkspaceTabBar({tabs, activeId, onPick, onDragOut}){
  const barRef = React.useRef(null), measureRef = React.useRef(null);
  const [width, setWidth] = React.useState(0);
  const [widths, setWidths] = React.useState({});
  const [open, setOpen] = React.useState(false);
  React.useLayoutEffect(()=>{
    const el = barRef.current; if(!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el); setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  // Each tab's width, measured off-screen at its widest (as the open tab).
  const key = tabs.map(t => `${t.id}:${t.label}`).join('|');
  React.useLayoutEffect(()=>{
    const m = measureRef.current; if(!m) return;
    const next = {}; [...m.children].forEach(c => { next[c.dataset.id] = c.offsetWidth; });
    setWidths(next);
  }, [key]);
  const w = (t) => (widths[t.id] || 0) + WORKSPACE_TAB_GAP;
  const avail = width - 24;
  let visible = tabs;
  if(width && Object.keys(widths).length && tabs.reduce((s, t) => s + w(t), 0) > avail){
    const room = avail - WORKSPACE_MORE_W, active = tabs.find(t => t.id === activeId);
    const keep = new Set(active ? [active.id] : []);
    let used = active ? w(active) : 0;
    for(const t of tabs){ if(keep.has(t.id)) continue; if(used + w(t) > room) break; used += w(t); keep.add(t.id); }
    visible = tabs.filter(t => keep.has(t.id));
  }
  const more = tabs.filter(t => !visible.includes(t));
  React.useEffect(()=>{ if(!more.length) setOpen(false); }, [more.length]);
  return (
    <div ref={barRef} style={{position:'relative', display:'flex', gap:WORKSPACE_TAB_GAP, padding:'0 12px', borderBottom:`1px solid ${T.border}`, flexShrink:0, minWidth:0}}>
      {/* Every tab but Overview can be pulled out into a floating window (2026-12-10). */}
      {visible.map(t => <WorkspaceTab key={t.id} tab={t} active={t.id === activeId} onClick={()=>onPick(t.id)} onDragOut={t.id === 'overview' ? undefined : onDragOut} barRef={barRef}/>)}
      {more.length > 0 && (
        <div onMouseDown={e=>e.stopPropagation()} style={{position:'relative', flexShrink:0, display:'flex'}}>
          <WorkspaceTab tab={{id:'more', label:`${more.length} More`}} more open={open} onClick={()=>setOpen(o => !o)}/>
          <MenuShell open={open} onClose={()=>setOpen(false)} anchorRight width={220}>
            {more.map(t => <MenuItem key={t.id} icon={<Icon name={t.icon} size={14} color={T.attioMuted}/>} label={t.label} onClick={()=>{ onPick(t.id); setOpen(false); }}/>)}
          </MenuShell>
        </div>
      )}
      <div ref={measureRef} aria-hidden="true" style={{position:'absolute', top:0, left:0, height:0, width:'max-content', overflow:'hidden', visibility:'hidden', pointerEvents:'none', display:'flex'}}>
        {tabs.map(t => <div key={t.id} data-id={t.id} style={{flexShrink:0, display:'flex'}}><WorkspaceTab tab={t} active onClick={()=>{}}/></div>)}
      </div>
    </div>
  );
}

/* One tab's content — the Overview's Highlights, the toolbar (search, Filters, Add) and what the tab
   holds — with its own search, the form being added and the Tasks board / table. The workspace shows
   the open tab with it, and each floating window its own tab (2026-12-10). `openTab(id)`: another tab
   asked for from inside (a renderTab's link). `request`: a form to open as it shows ({adding, prefill,
   nonce} — a workflow event's "Create Call task"); `onRequestDone` once opened. */
const TASK_VIEWS = [['timeline', 'listBullets', 'Timeline'], ['board', 'kanbanView', 'Board']];
function WorkspaceTabPane({tab, contact, acts, onStub, onCall, onCreateProfile, profiles, team, onUpdateActivity, onAddActivity, onReassignOwner, renderTab, activityViews, openTab,
                           request, onRequestDone, taskView:taskViewIn, setTaskView:setTaskViewIn}){
  const hub = useRecordHub(), ra = useRecordAccess();
  const [q, setQ] = React.useState('');
  // Activity tabs: the item being added (Note, Log Call, Task), if any, and what its form starts with.
  const [adding, setAdding] = React.useState(null);
  const [prefill, setPrefill] = React.useState(null);
  // Tasks tab: the timeline (to start with, 2026-12-31) or the board — the workspace keeps the open tab's.
  const [ownTaskView, setOwnTaskView] = React.useState('timeline');
  const taskView = taskViewIn || ownTaskView, setTaskView = setTaskViewIn || setOwnTaskView;
  /* Overview: the record's Highlights, then its activity (what the Activity tab held — the full
     history, search, filters, views, Add). A request for the old Activity tab opens Overview. */
  const overview = tab.id === 'overview';
  const actTabId = overview ? 'activity' : tab.id;
  const isActivityTab = actTabId in ACTIVITY_TAB_TYPES;
  const actLabel = overview ? 'Activity' : tab.label;
  const pickAdd = (o, start) => {
    if(o === 'Call') return onCall ? onCall(contact) : hub && ra && hub.startCall({object:ra.object, id:ra.record.id});   // the call window
    // Email: the composer as this tab's creation panel (emails.jsx); elsewhere at the CRM's right edge.
    if(o === 'Email' && !isActivityTab) return hub && ra ? hub.composeEmail({object:ra.object, id:ra.record.id}) : onStub('Email');
    setAdding(o); setPrefill(start || null);
  };
  React.useEffect(()=>{ setQ(''); setAdding(null); setPrefill(null); }, [tab.id]);
  // Opening straight to a form (after the reset above when the tab changed with it).
  React.useEffect(()=>{ if(!request) return; pickAdd(request.adding, request.prefill); onRequestDone && onRequestDone(); }, [request && request.nonce]);
  const top = overview && (
        <div style={{padding:'20px 24px 16px', flexShrink:0, borderBottom:`1px solid ${T.border}`}}>
          <RecordHighlights object={ra ? ra.object : 'contacts'} record={ra ? ra.record : contact} view={contact} acts={acts}
            contact={ra && ra.object !== 'contacts' ? (hubSeen(hub).contacts || []).find(c => sameId(c.id, personIdOf(ra.record))) || null : contact}/>
          {/* Smart Summary (2026-11-23): on the Overview, under Highlights — off in Layout Settings. */}
          <RecordSmartSummary object={ra ? ra.object : 'contacts'} record={ra ? ra.record : contact} view={contact} acts={acts}/>
        </div>
      );
  const body = (<>
      {/* Files, Quotes and Documents bring their own toolbars (files.jsx, quotes.jsx, documents.jsx). */}
      {(tab.list || overview) && !(isActivityTab && activityViews) && !['files', 'quotes', 'documents'].includes(tab.id) && (
        <div style={{display:'flex', alignItems:'center', gap:10, padding:'12px 20px', borderBottom:`1px solid ${T.border}`, flexShrink:0, ...(overview ? {position:'sticky', top:0, zIndex:4, background:'#fff'} : null)}}>
          <ToolbarSearch search={q} onSearch={setQ} width={220} placeholder={`Search ${actLabel}`}/>
          <button onClick={()=>onStub(`Filter ${actLabel}`)} style={{display:'flex', alignItems:'center', gap:6, border:`1px solid ${T.borderStrong}`, background:'#fff', borderRadius:8, padding:'7px 12px', fontSize:13, color:T.gray800, cursor:'pointer'}}>
            <Icon name="filter" size={13} color={T.gray600}/> Filters
          </button>
          {isActivityTab && <><div style={{flex:1}}/><ActivityAddButton tabId={actTabId} onPick={pickAdd}/></>}
        </div>
      )}
      {renderTab && renderTab(tab, openTab, q) !== undefined ? (
        <div style={{flex:1, minHeight:0, overflowY:'auto'}}>{renderTab(tab, openTab, q)}</div>
      ) : tab.id === 'profile' ? (
        <div style={{flex:1, minHeight:0, overflowY:'auto'}}>
          <CustomerProfileTab contact={contact} profiles={profiles} onCall={()=>onCall && onCall(contact)}
            onCreate={(templateId)=>onCreateProfile && onCreateProfile(contact, templateId)} onStub={onStub}/>
        </div>
      ) : isActivityTab && activityViews ? (
        <ActivityViewsArea tabId={actTabId} store={activityViews.store} sources={activityViews.sources} heading={overview ? 'Activity' : null} stickyHead={overview}
          schema={activityViews.schemaFor(actTabId)} viewSwitch={actTabId === 'tasks' && <TableBoardSwitch mode={taskView} onChange={setTaskView} options={TASK_VIEWS}/>}
          controls={<ActivityAddButton tabId={actTabId} onPick={pickAdd}/>}
          render={(shown, emptyText, recordOf) => (
            <div style={{flex:1, minHeight:0, display:'flex', overflow:'hidden'}}>
              <ActivityTab tabId={actTabId} taskView={taskView} contact={contact} acts={shown} allActs={acts} emptyText={emptyText} recordOf={recordOf} team={team || []} adding={adding} setAdding={setAdding} prefill={prefill}
                onUpdate={(id, patch)=>onUpdateActivity && onUpdateActivity(contact.id, id, patch)}
                onAdd={(act)=>onAddActivity && onAddActivity(contact.id, act)} onStub={onStub}
                onReassign={(owner)=>onReassignOwner && onReassignOwner(contact.id, owner)}/>
            </div>
          )}/>
      ) : isActivityTab ? (
        /* The activity tab scrolls its two columns itself, so both run to the bottom. */
        <div style={{flex:1, minHeight:0, display:'flex', overflow:'hidden'}}>
          <ActivityTab tabId={actTabId} taskView={taskView} contact={contact} acts={acts} team={team || []} adding={adding} setAdding={setAdding} prefill={prefill}
            onUpdate={(id, patch)=>onUpdateActivity && onUpdateActivity(contact.id, id, patch)}
            onAdd={(act)=>onAddActivity && onAddActivity(contact.id, act)} onStub={onStub}
            onReassign={(owner)=>onReassignOwner && onReassignOwner(contact.id, owner)}/>
        </div>
      ) : tab.id === 'files' ? (
        <div style={{flex:1, minHeight:0, display:'flex', overflow:'hidden'}}><FilesTab acts={acts} contact={contact} team={team || []} onStub={onStub}/></div>
      ) : tab.id === 'whatsapp' ? (
        <div style={{flex:1, minHeight:0, display:'flex', overflow:'hidden'}}><RecordWhatsAppTab object={ra ? ra.object : 'contacts'} record={ra ? ra.record : contact}/></div>
      ) : tab.id === 'quotes' ? (
        <div style={{flex:1, minHeight:0, display:'flex', overflow:'hidden'}}><RecordQuotesTab contact={contact} onStub={onStub}/></div>
      ) : tab.id === 'documents' ? (
        <div style={{flex:1, minHeight:0, display:'flex', overflow:'hidden'}}><RecordDocumentsTab contact={contact}/></div>
      ) : tab.id === 'accounting' ? (
        /* Accounting: the record's payment structures (accounting.jsx). */
        <div style={{flex:1, minHeight:0, display:'flex', overflow:'hidden'}}><AccountingTab object={ra ? ra.object : 'contacts'} record={ra ? ra.record : contact}/></div>
      ) : tab.id === 'referrals' ? (
        /* Referrals: the records created from this one (ReferralsTab, above). */
        <div style={{flex:1, minHeight:0, overflowY:'auto'}}><ReferralsTab object={ra ? ra.object : 'contacts'} record={ra ? ra.record : contact} q={q}/></div>
      ) : (
        <div style={{flex:1, minHeight:0, overflowY:'auto', display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:6, padding:24}}>
          <div style={{fontSize:15, fontWeight:600, color:T.gray800}}>{tab.label}</div>
          <div style={{fontSize:13, color:T.gray400}}>Content for this tab hasn't been defined yet.</div>
        </div>
      )}
  </>);
  /* Overview is one page that scrolls (2026-12-18, Mohsin: "I can't scroll to the bottom" — Highlights and the
     Smart Summary stayed put, the activity got the small window left under them, and on a short screen
     none): Highlights and the Smart Summary scroll away with the activity, whose search row stays at the
     top (ActivityViewsArea `stickyHead`). Every other tab fills the pane and scrolls its own content, as
     before. The two wrappers are always there, so changing tab keeps the tab area's own state. */
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', overflowY:overview ? 'auto' : undefined}}>
      {top}
      <div style={{flex:overview ? '1 0 auto' : 1, minWidth:0, minHeight:overview ? undefined : 0, display:'flex', flexDirection:'column'}}>{body}</div>
    </div>
  );
}

/* Floating tabs (2026-12-10, Mohsin): on a record's full page every tab but Overview can be pulled
   out of the row (useTabPullOut) into a window above the page — the page behind stays usable. Several
   at once, each its own tab's content (WorkspaceTabPane), and what the tab opens — an email or note
   clicked, Add Note, Reply — opens inside it (activityCards.jsx PanelHostCtx), so one window can be
   read while another is written in. The window: the tab's name in its header (dragged to move it)
   and × (closes it — the tab goes back to its place in the row, not opened); resized from its edges
   and corners, 360 × 280 at least, at most the screen under the app header, always on screen. The
   windows and the side panels at the screen's edge take turns in front — the one clicked last
   (activityCards.jsx useFrontOrder); Escape closes the one in front. It opens where the tab is let go, at
   that tab's last size (each person's, in this browser — `hof-erp-tab-windows:<user>`). Leaving the
   record — closing it, collapsing it to the side panel, another record, another page — closes them. */
const TAB_WINDOW_MIN = {w:360, h:280}, TAB_WINDOW_DEFAULT = {w:640, h:520};
const tabWindowBounds = () => ({left:0, top:APP_HEADER_H, right:window.innerWidth, bottom:window.innerHeight});
const tabWindowClamp = (f) => { const B = tabWindowBounds();
  const w = Math.max(Math.min(f.w, B.right - B.left), Math.min(TAB_WINDOW_MIN.w, B.right - B.left)), h = Math.max(Math.min(f.h, B.bottom - B.top), Math.min(TAB_WINDOW_MIN.h, B.bottom - B.top));
  return {...f, w, h, x:Math.min(Math.max(f.x, B.left), B.right - w), y:Math.min(Math.max(f.y, B.top), B.bottom - h)}; };
// A move or a resize from an edge or corner (`mode`: 'move', or n / s / e / w and the corners), by (dx, dy) from where it started.
const tabWindowGesture = (f, mode, dx, dy) => { const B = tabWindowBounds(), cl = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  if(mode === 'move') return {...f, x:cl(f.x + dx, B.left, B.right - f.w), y:cl(f.y + dy, B.top, B.bottom - f.h)};
  let {x, y, w, h} = f; const right = f.x + f.w, bottom = f.y + f.h;
  if(mode.includes('e')) w = cl(f.w + dx, TAB_WINDOW_MIN.w, B.right - f.x);
  if(mode.includes('w')){ w = cl(f.w - dx, TAB_WINDOW_MIN.w, right - B.left); x = right - w; }
  if(mode.includes('s')) h = cl(f.h + dy, TAB_WINDOW_MIN.h, B.bottom - f.y);
  if(mode.includes('n')){ h = cl(f.h - dy, TAB_WINDOW_MIN.h, bottom - B.top); y = bottom - h; }
  return {...f, x, y, w, h}; };
const tabWindowSizesKey = () => { const me = typeof accessUser === 'function' ? accessUser() : null; return `hof-erp-tab-windows:${(me && me.id) || CURRENT_USER.email || 'me'}`; };
const tabWindowSize = (id) => { try { const v = JSON.parse(localStorage.getItem(tabWindowSizesKey()) || '{}')[id]; if(v && v.w > 0 && v.h > 0) return v; } catch(e){} return TAB_WINDOW_DEFAULT; };
const saveTabWindowSize = (id, w, h) => { try { const k = tabWindowSizesKey(), all = JSON.parse(localStorage.getItem(k) || '{}');
  all[id] = {w:Math.round(w), h:Math.round(h)}; localStorage.setItem(k, JSON.stringify(all)); } catch(e){} };
const TAB_WINDOW_CURSORS = {move:'grabbing', n:'ns-resize', s:'ns-resize', e:'ew-resize', w:'ew-resize', ne:'nesw-resize', sw:'nesw-resize', nw:'nwse-resize', se:'nwse-resize'};
// The resize handles reach 4px outside the window, so its rounded corners never clip them.
const TAB_WINDOW_OUT = -4, TAB_WINDOW_EDGE = 8, TAB_WINDOW_CORNER = 16;
const TAB_WINDOW_HANDLES = [
  ['n', {top:TAB_WINDOW_OUT, left:12, right:12, height:TAB_WINDOW_EDGE}], ['s', {bottom:TAB_WINDOW_OUT, left:12, right:12, height:TAB_WINDOW_EDGE}],
  ['e', {right:TAB_WINDOW_OUT, top:12, bottom:12, width:TAB_WINDOW_EDGE}], ['w', {left:TAB_WINDOW_OUT, top:12, bottom:12, width:TAB_WINDOW_EDGE}],
  ['nw', {top:TAB_WINDOW_OUT, left:TAB_WINDOW_OUT, width:TAB_WINDOW_CORNER, height:TAB_WINDOW_CORNER}], ['ne', {top:TAB_WINDOW_OUT, right:TAB_WINDOW_OUT, width:TAB_WINDOW_CORNER, height:TAB_WINDOW_CORNER}],
  ['sw', {bottom:TAB_WINDOW_OUT, left:TAB_WINDOW_OUT, width:TAB_WINDOW_CORNER, height:TAB_WINDOW_CORNER}], ['se', {bottom:TAB_WINDOW_OUT, right:TAB_WINDOW_OUT, width:TAB_WINDOW_CORNER, height:TAB_WINDOW_CORNER}]];
/* In front: the windows and the side panels at the screen's edge share one order, the one clicked last
   in front (activityCards.jsx useFrontOrder) — `win.at` changing (the tab asked for again) brings it there too. */
function FloatingTabWindow({win, tab, onClose, onChange, onResized, children}){
  const root = React.useRef(null);
  const [host, setHost] = React.useState(null);   // where its tab's side panels open (PanelHostCtx)
  const live = React.useRef(null); live.current = {win, onClose};
  const escape = React.useRef(null); if(!escape.current) escape.current = {close:() => live.current.onClose()};
  // It grows from where the tab was let go, and fades away on closing (motion.jsx).
  useExitGhost(root, [{opacity:1, transform:'scale(1)'}, {opacity:0, transform:'scale(.97)'}], 140);
  React.useLayoutEffect(() => { const el = root.current; if(!el) return;
    if(win.from) el.style.transformOrigin = `${Math.round(win.from.x - win.x)}px ${Math.round(Math.max(0, win.from.y - win.y))}px`;
    motionAnimate(el, [{opacity:0, transform:'scale(.92)'}, {opacity:1, transform:'scale(1)'}], {duration:200, easing:MOTION.out}); }, []);
  // Escape closes the one in front: its entry's place in the stack follows the order (useFrontOrder).
  React.useEffect(() => { const entry = escape.current; ESCAPE_STACK.push(entry);
    return () => { const i = ESCAPE_STACK.indexOf(entry); if(i >= 0) ESCAPE_STACK.splice(i, 1); }; }, []);
  const front = useFrontOrder(true, true, escape.current, root);
  React.useEffect(() => { front.raise(); }, [win.at]);
  const gesture = (e, mode) => {
    if(e.button !== 0) return; e.preventDefault(); e.stopPropagation(); front.raise();
    const sx = e.clientX, sy = e.clientY, start = live.current.win, cursor = document.body.style.cursor;
    document.body.style.userSelect = 'none'; document.body.style.cursor = TAB_WINDOW_CURSORS[mode];
    let last = null;
    const move = (ev) => { last = tabWindowGesture(start, mode, ev.clientX - sx, ev.clientY - sy); onChange(last); };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      document.body.style.userSelect = ''; document.body.style.cursor = cursor; if(last && mode !== 'move') onResized(last.w, last.h); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  return ReactDOM.createPortal(
    <div ref={root} data-hof-tab-window="" role="dialog" aria-label={tab.label} onPointerDownCapture={front.raise}
      style={{position:'fixed', left:win.x, top:win.y, width:win.w, height:win.h, zIndex:front.z || 72}}>
      <div style={{position:'absolute', inset:0, background:'#fff', border:`1px solid ${T.border}`, borderRadius:12,
        boxShadow:'0 18px 48px rgba(16,24,40,.18), 0 2px 8px rgba(16,24,40,.06)', display:'flex', flexDirection:'column', overflow:'hidden'}}>
      <div onPointerDown={(e)=>gesture(e, 'move')} style={{display:'flex', alignItems:'center', gap:8, height:44, padding:'0 8px 0 14px', borderBottom:`1px solid ${T.border}`, flexShrink:0, cursor:'grab', userSelect:'none'}}>
        <Icon name={tab.icon} size={14} color={T.attioText}/>
        <span style={{flex:1, minWidth:0, fontSize:13, fontWeight:600, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{tab.label}</span>
        <button type="button" data-tip="Close" aria-label="Close" onPointerDown={e=>e.stopPropagation()} onClick={onClose} style={barIconBtn}><Icon name="close" size={13} color={T.gray600}/></button>
      </div>
      <div style={{flex:1, minHeight:0, display:'flex', flexDirection:'column', position:'relative'}}>
        <PanelHostCtx.Provider value={host}>{children}</PanelHostCtx.Provider>
        <div ref={setHost} style={{position:'absolute', inset:0, pointerEvents:'none', zIndex:5}}/>
      </div>
      </div>
      {TAB_WINDOW_HANDLES.map(([mode, at]) => <div key={mode} aria-hidden="true" data-hof-nohover="" onPointerDown={(e)=>gesture(e, mode)} style={{position:'absolute', zIndex:10, cursor:TAB_WINDOW_CURSORS[mode], ...at}}/>)}
    </div>, document.body);
}
// Whether the record's workspace is showing — its full page (ContactDetail); collapsed to the side panel its floating tabs close.
const DetailFullCtx = React.createContext(true);

/* Right-hand workspace: tabs, Search/Filter under list-type tabs, placeholder content. Its tab
   state lives here, and the component stays mounted in both modes, so collapsing and
   re-expanding returns to the same tab. Another record (a Deal) passes its own `tabs` and
   `renderTab(tab, openTab, search)` for the tabs it fills itself (Overview, Customer Profile, Contacts);
   the activity tabs work the same for any record (`contact` is the record: id, name, owner). */
/* `activityViews` ({store, names, sources, schemaFor(tabId)}): the activity tabs get saved views,
   search and filters (ActivityViewsArea, activityViews.jsx) over the record's own and associated
   activity; without it they list the record's own activity, as before. Its tabs can float
   (FloatingTabWindow, above). */
function ContactWorkspace({contact, acts, onStub, onCall, onCreateProfile, profiles, requestedTab, team, onUpdateActivity, onAddActivity, onReassignOwner, tabs:allTabs = recordWorkspaceTabs('contacts'), renderTab, activityViews}){
  const hub = useRecordHub(), ra = useRecordAccess();
  const full = React.useContext(DetailFullCtx), pageVisible = React.useContext(PageVisibleCtx);
  // The tabs in the order Layout Settings → Tab Settings gives the record type, hidden ones left out.
  const tabObj = ra ? ra.object : 'contacts';
  const tabs = arrangeRecordTabs(allTabs, (layoutPart(hub, `${tabObj}Layout`, 'overview', {company:((hub && hub.overviewSettings) || {})[tabObj] || null}) || {}).tabs);   // the person's Record Layout (layouts.jsx)
  const [tabId, setTabId] = React.useState(requestedTab ? requestedTab.id : 'overview');
  // The floating tabs: {id, x, y, w, h, at — raised to the front when it changes, from — where it was let go}.
  const [floating, setFloating] = React.useState([]);
  const floatIds = floating.map(f => f.id);
  const seq = React.useRef(0);
  // A hidden tab opened from elsewhere (a violation, a saved Customer Profile) still opens, and shows in the bar while open.
  const tab = (!floatIds.includes(tabId) && allTabs.find(t => t.id === tabId)) || tabs[0];
  if(full && pageVisible) RECORD_TAB_NOW = tab.id;   // kept when stepping to the next record (useListWalk)
  // The open tab is in the address on the full page (router.jsx).
  useRouteRecordTab(ra && ra.record ? ra.object : null, ra && ra.record ? String(ra.record.id) : null, tab.id);
  const rowTabs = tabs.filter(t => !floatIds.includes(t.id));
  const barTabs = rowTabs.some(t => t.id === tab.id) ? rowTabs : [...rowTabs, tab];
  const [taskView, setTaskView] = React.useState('timeline');
  const [request, setRequest] = React.useState(null);   // a form to open as its tab shows (requestedTab.adding)
  const front = (id) => setFloating(fs => fs.map(f => f.id === id ? {...f, at:++seq.current} : f));
  const openTab = (id) => floatIds.includes(id) ? front(id) : setTabId(id);
  // Pulled out of the row: a window where it was let go, at that tab's last size; the open tab gives way to the one before it.
  const dragOut = (id, pt) => {
    if(id === 'overview' || floatIds.includes(id) || !allTabs.some(t => t.id === id)) return;
    const size = tabWindowSize(id);
    setFloating(fs => [...fs, tabWindowClamp({id, w:size.w, h:size.h, x:pt.x - size.w / 2, y:pt.y - 20, at:++seq.current, from:pt})]);
    if(id === tab.id){ const i = barTabs.findIndex(t => t.id === id), prev = barTabs[i - 1] || barTabs.find(t => t.id !== id); setTabId(prev ? prev.id : 'overview'); }
  };
  // Leaving the record closes them: collapsed to the side panel, another page, another record.
  React.useEffect(()=>{ if(!full || !pageVisible) setFloating(fs => fs.length ? [] : fs); }, [full, pageVisible]);
  React.useEffect(()=>{ setFloating(fs => fs.length ? [] : fs); }, [contact && contact.id]);
  // Kept on screen when the browser window changes size.
  React.useEffect(()=>{ if(!floating.length) return;
    const on = () => setFloating(fs => fs.map(tabWindowClamp)); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, [floating.length > 0]);
  /* Opening straight to a tab (e.g. Customer Profile right after saving one) — with a form open
     when asked (`adding`, `prefill`: e.g. a workflow event's "Create Call task"). A floating tab
     comes to the front with it. */
  React.useEffect(()=>{
    if(!requestedTab) return;
    setRequest(requestedTab.adding ? requestedTab : null);
    if(floatIds.includes(requestedTab.id)) front(requestedTab.id);
    else if(requestedTab.id !== tabId) setTabId(requestedTab.id);
  }, [requestedTab && requestedTab.nonce]);
  const paneProps = {contact, acts, onStub, onCall, onCreateProfile, profiles, team, onUpdateActivity, onAddActivity, onReassignOwner, renderTab, activityViews, openTab, onRequestDone:()=>setRequest(null)};
  return (
    <div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column'}}>
      <WorkspaceTabBar tabs={barTabs} activeId={tab.id} onPick={setTabId} onDragOut={full ? dragOut : undefined}/>
      <WorkspaceTabPane tab={tab} {...paneProps} taskView={taskView} setTaskView={setTaskView} request={request && request.id === tab.id ? request : null}/>
      {floating.map(f => { const t = allTabs.find(x => x.id === f.id); if(!t) return null;
        return <FloatingTabWindow key={f.id} win={f} tab={t}
          onClose={()=>setFloating(fs => fs.filter(x => x.id !== f.id))} onChange={(next)=>setFloating(fs => fs.map(x => x.id === f.id ? {...x, x:next.x, y:next.y, w:next.w, h:next.h} : x))}
          onResized={(w, h)=>saveTabWindowSize(f.id, w, h)}>
          <WorkspaceTabPane tab={t} {...paneProps} request={request && request.id === t.id ? request : null}/>
        </FloatingTabWindow>; })}
    </div>
  );
}

/* ── Contact Detail: side panel ⇄ full screen ───────────────────────────────────────────────

   ONE element in both modes, so expanding reads as the same panel growing into the workspace
   rather than a page change. It is anchored to the right edge; only its width changes (460px ⇄
   the whole Contacts area), so it grows toward the left. Inside, the contact section is the
   same DOM node throughout — it only narrows from panel width to its 400px column — and the
   workspace is always mounted to its right, clipped to nothing in panel mode and revealed as
   the panel widens. The full-screen top bar opens/closes with the same timing.

   Opening slides the panel in from the right (240 ms); closing slides it away (180 ms); another
   record taking its place crossfades with it (120 ms); expanding and collapsing take 280 ms
   (2026-12-04, motion.jsx). */
const DETAIL_PANEL_W = 420;
const DETAIL_COLUMN_W = 400;
const DETAIL_EASE = 'cubic-bezier(.2,.8,.2,1)';
const DETAIL_MS = 280;
let DETAIL_GHOST = null;   // the still copy of a record shell closing in this very commit (another record may be taking its place)

/* ── Record Owner profile ── opened from the Record Owner on a Contact, Deal or Customer; it
   slides in over the record (the record stays open behind it). Country, Language and Designation
   are the user's own (Settings → Users & Teams); a user who hasn't set Country or Language shows a
   value fixed per user (seeded from their name) until HRMS provides it. Designation is their own
   from the start — their Permission Preset's name when they joined (2026-12-10; dataModel.jsx
   migrateDataModel). The statistics are calculated from the CRM's records (USER_STATS, dashboard.jsx). */
// A language each to start with (a Language property holds one or more), in the same five places so the draws don't move.
const OWNER_LANGUAGES = ['Urdu', 'Arabic', 'Punjabi', 'Hindi', 'English'];
const OWNER_COUNTRIES = ['Pakistan', 'United Arab Emirates', 'Pakistan', 'Canada', 'United Kingdom'];
function ownerProfileMock(name, user){
  let seed = 0; for(const ch of String(name)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = (min, max) => { seed = (seed * 1103515245 + 12345) >>> 0; return min + (seed % (max - min + 1)); };
  // Five draws come before the language, so each user keeps the values they always had.
  for(let i = 0; i < 5; i++) rnd(0, 1);
  /* Country, Language and Designation are the user's (Settings → Users & Teams → a user):
     what they set replaces the generated value — the draws still happen, in the same order. */
  const own = (user && user.profile) || {}, mine = (k, v) => own[k] != null ? own[k] : v;
  const language = mine('language', OWNER_LANGUAGES[rnd(0, OWNER_LANGUAGES.length - 1)]);
  const designation = mine('designation', (user && user.preset) || '');
  const country = mine('country', OWNER_COUNTRIES[rnd(0, OWNER_COUNTRIES.length - 1)]);
  // Full Name (2026-12-10) is a user property too: the user's own name.
  return {language, designation, country, raw:{name:user ? user.name : name, language, designation, country}};
}
// The user-managed properties (editable in Settings → Users); the rest are system-generated, read-only.
// The user-managed properties when none are passed (Settings → Properties → Users has them).
const OWNER_EDITABLE_PROPERTIES = [{key:'country', label:'Country', type:'Country'}, {key:'language', label:'Language', type:'Language'}, {key:'designation', label:'Designation', type:'Single Selection', options:[]}];
/* An editable value in the panel's row, by its property's type (one click — 2026-12-23, Mohsin; it
   was a pencil, the field, then a checkmark): the value itself is the button. A click opens the
   type's own control straight away — a list or a calendar already open, the cursor in a text field.
   A pick (a selection, a country, a date, True / False) saves at once; what's typed, and a value of
   several parts, saves on Enter or on leaving the field; Escape leaves it as it was. An invalid value
   isn't saved: its error shows and the field stays. */
const SAVES_ON_PICK = ['Country', 'Single Selection', 'User', 'Boolean', 'Date'];
/* `options`: labelled choices for the input ({value, label}; the property's `options` hold the
   values). `display`: the value as shown. A URL that is a web address shows as the "Click here to
   access" button (propertyTypes.jsx UrlButton, 2026-11-30), edited from the pencil beside it. */
/* A record's value where it isn't plain text (2026-12-23): its Status as the tag the tables show, a
   stage after its dot (board.jsx); anything else as it is. `object`: the record type (none: not a record's). */
function recordValueLook(object, key, shown, pipeline){
  if(!shown || !['contacts', 'deals', 'customers'].includes(object)) return shown;
  if(key === 'status' || key === 'leadStatus') return <StatusPill status={shown} map={STATUS_PILLS}/>;
  const stage = stageTypeNamed(object, key, shown, pipeline);
  return stage ? <StageName type={stage}>{shown}</StageName> : shown;
}
function OwnerEditableValue({prop, value, onSave, options, display, align, valueStyle}){
  const href = urlProp(prop) ? urlHref(value) : null, onPick = SAVES_ON_PICK.includes(propertyTypeId(prop.type));
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraftState] = React.useState('');
  const [error, setError] = React.useState(null);
  const label = prop.label, shown = dateShown(display !== undefined ? display : formatPropertyValueOf(prop, value));
  // A value that changed — here, from Bulk Actions or a workflow — flashes light blue (motion.jsx, 600 ms).
  const flashRef = React.useRef(null), flashOf = useRecordAccess();
  useFlashOnChange(flashRef, typeof shown === 'string' || typeof shown === 'number' ? shown : JSON.stringify(value ?? null), `${flashOf ? flashOf.object : ''}:${flashOf && flashOf.record ? flashOf.record.id : ''}:${prop.key}`);
  // The value being typed, read as it is now (a field gives its last value as it's left).
  const typed = React.useRef(''), start = React.useRef(''), box = React.useRef(null), live = React.useRef(false);
  const setDraft = (v) => { typed.current = v; setDraftState(v); setError(null); };
  const close = () => { live.current = false; setEditing(false); setError(null); };
  const commit = (v) => {
    if(!live.current) return;
    if(sameJson(v, start.current)) return close();   // nothing changed
    const err = propertyValueError(prop, v, !!prop.mandatory);   // Mandatory holds here as in the Edit form
    if(err){ setError(err); return; }
    close();
    const stored = storePropertyValue(prop, v);
    if(!samePropertyValue(stored, value)) onSave(stored);
  };
  const last = React.useRef(null); last.current = () => { const a = document.activeElement; if(box.current && box.current.contains(a)) a.blur(); commit(typed.current); };
  // Leaving the field — a click elsewhere (once that click is done), Tab — saves it. A list or calendar it opened is part of it.
  const inside = (el) => !!el && ((box.current && box.current.contains(el)) || !!(el.closest && el.closest('[data-hof-floating]')));
  React.useEffect(() => {
    if(!editing) return;
    let away = false;
    const down = (e) => { away = !inside(e.target); }, up = () => { if(away){ away = false; const leave = last.current; setTimeout(() => leave()); } };
    document.addEventListener('pointerdown', down, true); document.addEventListener('pointerup', up, true);
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('pointerup', up, true); };
  }, [editing]);
  // Opens ready to use: the cursor in its field; a list, already open.
  React.useLayoutEffect(() => {
    if(!editing || !box.current || box.current.contains(document.activeElement)) return;
    const el = box.current.querySelector('input:not([type=radio]):not([type=file]):not([type=checkbox]), textarea'), list = !el && box.current.querySelector('button');
    if(el){ el.focus(); if(el.select && /^(text|url|email|number)$/.test(el.type) && propertyTypeId(prop.type) !== 'Date') el.select(); }
    else if(list && propertyTypeId(prop.type) !== 'Boolean'){ list.focus(); list.click(); }
  }, [editing]);
  const open = () => { live.current = true; typed.current = start.current = inputPropertyValue(prop, value); setDraftState(typed.current); setEditing(true); };
  // Picking what's already chosen changes nothing: it closes.
  const settle = () => { if(onPick) setTimeout(() => { if(live.current && box.current && !box.current.querySelector('[aria-expanded="true"]')) commit(typed.current); }); };
  if(editing) return (
    <div ref={box} style={{flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:6, textAlign:'left'}}
      onKeyDownCapture={e=>{ if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); close(); } }}
      onKeyDown={e=>{ if(e.key !== 'Enter') return; if(onPick && propertyTypeId(prop.type) !== 'Date') settle(); else if(e.target.tagName === 'INPUT'){ e.preventDefault(); commit(typed.current); } }}
      onClick={e=>{ if(e.target.closest && e.target.closest('[role="option"], label')) settle(); }}
      onBlur={e=>{ if(e.relatedTarget && !inside(e.relatedTarget)){ const leave = last.current; setTimeout(() => leave()); } }}>
      {/* A field of two parts (currency and amount, date and time …) one part per row, radio options one per row. */}
      <TypedPropertyInput prop={prop} value={draft} invalid={!!error} autoFocus options={options} stacked onChange={(v)=>{ setDraft(v); if(onPick) commit(v); }}/>
      {error && <div style={{fontSize:12, color:T.red}}>{error}</div>}
    </div>
  );
  if(href) return (
    <span style={{flex:1, minWidth:0, display:'flex', alignItems:'center', gap:6, justifyContent: align === 'right' ? 'flex-end' : 'flex-start'}}>
      <span style={{minWidth:0}}><UrlButton href={href} small/></span>
      <button type="button" onClick={open} data-tip={`Edit ${label}`} aria-label={`Edit ${label}`} style={{border:'none', background:'transparent', padding:2, cursor:'pointer', display:'flex', flexShrink:0}}>
        <Icon name="edit" size={12} color={T.gray600}/>
      </button>
    </span>
  );
  return (
    <span style={{flex:1, minWidth:0, display:'flex', justifyContent: align === 'right' ? 'flex-end' : 'flex-start'}}>
      <button type="button" ref={flashRef} onClick={open} aria-label={`${label}: ${shown || 'empty'}. Edit`}
        style={{minWidth:0, maxWidth:'calc(100% + 12px)', textAlign: align === 'right' ? 'right' : 'left', border:'none', background:'transparent', borderRadius:6, padding:'2px 6px', margin:'-2px -6px',
          cursor:'pointer', fontFamily:'inherit', fontSize:13, lineHeight:'inherit', color: shown ? T.attioText : T.attioFaint, overflowWrap:'anywhere', ...(valueStyle || {})}}>{recordValueLook(prop.objectId, prop.key, shown, flashOf && flashOf.record && flashOf.record.pipeline) || '—'}</button>
    </span>
  );
}
/* A record's property in its side panel: editable in place (a click on it) when it's an
   editable property of the record type — not the name and owner (they have their own flows), not
   one the system sets, and only where the signed-in user may edit it (Records → Edit, its stage
   moves and property values). Pipeline and Stage pick from the record's pipelines and that pipeline's
   stages (a new pipeline starts at its first stage). Saves through the record hub — a lead, deal or
   customer moved into a Lost stage (Type of Lead too) once its Lost Reason is chosen (board.jsx
   withLostReason). → {prop,
   options, value, save} or null. */
function panelEditSpec(hub, object, record, key){
  if(!hub || !hub.updateRecord || !record) return null;
  const prop = objectProperties(hub.data, object).find(p => p.key === key);
  if(!prop || prop.auto || prop.derived || ['name', 'owner'].includes(key)) return null;
  // The signed-in user's Records → Edit: the record, its stages, this property's value.
  if(!fieldEditCan(object, record, prop)) return null;
  const t = propertyTypeId(prop.type);
  // A record moved into a Lost stage here (its Stage, Pipeline or a property-based pipeline's value) asks for its Lost Reason first (board.jsx withLostReason).
  const save = (patch) => withLostReason(hub.data, record, patch, (extra) => withUndo(hub, () => hub.updateRecord(object, record.id, {...patch, ...extra})), undefined, object);
  if(t === 'Pipeline'){
    const pls = recordPipelines(hub.data, object);
    return {prop:{...prop, type:'Single Selection', options:pls.map(p => p.id)}, options:pls.map(p => ({value:p.id, label:p.label})), value:record.pipeline,
      save:(v) => { const pl = pls.find(p => p.id === v); save({pipeline:v, ...(pl && !pl.stages.some(st => st.id === record.stage) ? {stage:(pl.stages[0] || {}).id || ''} : {})}); }};
  }
  if(t === 'Pipeline stage'){
    const pl = recordPipelines(hub.data, object).find(p => p.id === record.pipeline), st = pl ? pl.stages : [];
    return {prop:{...prop, type:'Single Selection', options:st.map(x => x.id)}, options:st.map(x => ({value:x.id, label:x.label})), value:record.stage, save:(v) => save({stage:v})};
  }
  // An amount with its currency (Deal Amount): edited together, as the Currency input.
  const ck = amountCurrencyKey(prop);
  if(ck) return {prop:{...prop, type:'Currency'}, value:record[key] === '' || record[key] == null ? '' : {currency:record[ck] || LEGACY_CURRENCY, amount:record[key]},
    save:(v) => { const m = ptMoney(v); save({[key]:m.amount === '' ? '' : Number(m.amount), [ck]:m.currency || defaultCurrency()}); }};
  return {prop, value:record[key], save:(v) => save({[key]:v})};
}
/* A side panel row's value, read-only: as text — or, a URL property's web address, the "Click here
   to access" button (propertyTypes.jsx UrlButton, 2026-11-30). */
function PanelPlainValue({object, k, value}){
  const hub = useRecordHub();
  const prop = hub && (hub.data.properties || []).find(p => p.objectId === object && p.key === k && !p.archived);
  const href = urlProp(prop) ? urlHref(value) : null;
  return href ? <span style={{minWidth:0}}><UrlButton href={href} small/></span>
    : <span style={{fontSize:13, color:T.attioText, minWidth:0, overflowWrap:'anywhere'}}>{recordValueLook(object, k, dateShown(String(value)))}</span>;
}
// The row's value, editable in place when panelEditSpec allows it (`display`: as the panel shows it).
function PanelEditableValue({spec, display}){
  return <OwnerEditableValue prop={spec.prop} value={spec.value} options={spec.options} display={display} onSave={spec.save}/>;
}

/* A user's profile: over a record (its Record Owner), or — `editable`, Settings → Users — with the
   User Properties (Country, Language, Designation and any added) edited in place, one field at a
   time (`onSaveProfile(patch)`). `editable`: true, or `(key) => bool` — the properties this person
   may edit (2026-12-10, usersTeams.jsx userPropEditCan); the rest read-only. Full Name is the
   panel's title (edited in Edit User / Edit Profile), not a row. Under them, the user's statistics; a statistic's trend opens in
   the same panel. `user`: the user record (else looked up by `name`); `fixed`: over the page
   rather than a record. */
function OwnerProfilePanel({name, onClose, user: userProp, editable, onSaveProfile, fixed, properties}){
  const hub = useRecordHub();
  const [entered, setEntered] = React.useState(false);
  const [trend, setTrend] = React.useState(null);     // the statistic whose trend is open
  const today = new Date();
  const [filter, setFilter] = React.useState(() => ({id:'month', from:ymd(new Date(today.getFullYear(), today.getMonth(), 1)), to:ymd(today)}));
  React.useEffect(()=>{
    let r2; const r1 = requestAnimationFrame(()=>{ r2 = requestAnimationFrame(()=>setEntered(true)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, []);
  // Esc closes the trend first, then this panel (the record behind it stays open).
  React.useEffect(()=>{
    const onKey = (e) => { if(e.key === 'Escape' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)){ e.stopPropagation(); trend ? setTrend(null) : onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, trend]);
  const users = (hub && hub.data && hub.data.users) || USER_DIRECTORY;
  const user = userProp || users.find(u => u.name === name || u.id === name) || USER_DIRECTORY.find(u => u.name === name || u.id === name) || null;
  const values = React.useMemo(() => ownerProfileMock(user ? user.name : name, user), [name, user]);
  const props = (properties || (hub && hub.data ? (hub.data.properties || []).filter(p => p.objectId === 'users' && !p.archived) : null) || OWNER_EDITABLE_PROPERTIES).filter(p => p.key !== 'name');
  const canEdit = (key) => typeof editable === 'function' ? !!editable(key) : !!editable;
  const valueOf = (p) => p.key in values.raw ? values.raw[p.key] : ((user && user.profile) || {})[p.key];
  const shown = Object.fromEntries(props.map(p => [p.key, formatPropertyValueOf(p, valueOf(p)) || '']));
  const data = useDashBusinessData(hub);
  const person = userStatPerson(data, user ? user.id : name);
  return (
    <div role="dialog" aria-label={`${name} profile`} data-hof-panel={fixed ? 'side' : undefined} style={{
      // Opened on its own (`fixed`): the small side panel, under the app header (2026-11-27); over a record panel: that panel's width.
      position: fixed ? 'fixed' : 'absolute', top: fixed ? APP_HEADER_H : 0, right:0, bottom:0, zIndex: fixed ? 90 : 5, width: fixed ? PANEL_XS : DETAIL_PANEL_W, maxWidth:'100%',
      transform: entered ? 'none' : 'translateX(100%)', transition:`transform ${DETAIL_MS}ms ${DETAIL_EASE}`,
      background:'#fff', borderLeft:`1px solid ${T.border}`, boxShadow:'-12px 0 32px rgba(16,24,40,.10)', display:'flex', flexDirection:'column',
    }}>
      <div style={{padding:'16px 14px 12px 20px', flexShrink:0}}>
        <NameRow user contact={{name: user ? user.name : name}}
          headerActions={<button title="Close" onClick={onClose} style={barIconBtn}><Icon name="close" size={13} color={T.gray600}/></button>}/>
      </div>
      <div style={{flex:1, minHeight:0, overflowY:'auto', padding:'0 20px 24px'}}>
        {trend
          ? <UserStatTrend person={person} statKey={trend} filter={filter} setFilter={setFilter} onBack={()=>setTrend(null)}/>
          : <>
            {/* The User Properties — each edited on its own (edit icon), by its type; read-only over a record. */}
            {props.map(p => (
              <div key={p.key} style={{display:'flex', alignItems:'baseline', gap:12, padding:'7px 0', borderBottom:`1px solid ${T.attioLine}`, minHeight:32}}>
                <span style={{width:190, flexShrink:0, fontSize:12.5, color:T.attioMuted, whiteSpace:'nowrap'}}>{p.label}</span>
                {canEdit(p.key)
                  ? <OwnerEditableValue prop={p} value={valueOf(p)} onSave={(v)=>onSaveProfile && onSaveProfile({[p.key]:v})}/>
                  : <span style={{fontSize:13, color: shown[p.key] ? T.attioText : T.attioFaint, minWidth:0, overflowWrap:'anywhere'}}>{shown[p.key] || '—'}</span>}
              </div>
            ))}
            {/* A colleague's figures follow the Dashboard levels (2026-12-01, the audit): one's own always; a
                team-mate's with a Team level; anyone's with the Company level. */}
            {(() => { const me = accessUser(), d = ACCESS.perms && ACCESS.perms.dashboard;
              const mayStats = !me || !ACCESS.perms || (user && user.id === me.id) || (user && me.teamId && user.teamId === me.teamId && dashLevelAny(d, 'team')) || dashLevelAny(d, 'company');
              return mayStats && <UserStatistics person={person} userId={user ? user.id : name} filter={filter} setFilter={setFilter} properties={props} values={shown} onTrend={setTrend}/>; })()}
          </>}
      </div>
    </div>
  );
}

/* Next record (2026-12-23, Mohsin): a record opened from a list steps to the one before or after it in
   that list — as its open view shows it: filtered, searched and sorted (a Board: down each stage, left
   to right). The two list screens say what they show (`setListOrder`); the order is taken as the first
   record opens on its full page and stays while going through it, so one that leaves the view as it's
   changed doesn't lose the place; it's let go when the record closes. A record the list doesn't show
   can't be stepped from. By ↑ and ↓ only since 2026-12-25 — the bar has the quick search instead. */
const LIST_ORDER = {}, LIST_WALK = {}, LIST_WALKERS = {};
const setListOrder = (object, idsNow) => { if(object) LIST_ORDER[object] = idsNow; };
let LIST_STEP_AT = 0;   // stepping: the next record is there at once (a crossfade, no slide)
let RECORD_TAB_NOW = null;   // the workspace tab open on the record, kept from one to the next
function useListWalk(object, id, on, onStep){
  const hub = useRecordHub(), visible = React.useContext(PageVisibleCtx), can = on && !!onStep;
  React.useEffect(() => { if(!can) return; LIST_WALKERS[object] = (LIST_WALKERS[object] || 0) + 1;
    return () => { LIST_WALKERS[object]--; setTimeout(() => { if(!LIST_WALKERS[object]) delete LIST_WALK[object]; }); }; }, [can, object]);
  const seen = hub && hub.visible ? hub.visible[object] : null;
  const ids = React.useMemo(() => { if(!can || !seen) return [];
    const has = (list) => !!list && list.some(x => String(x) === String(id));
    if(!has(LIST_WALK[object])) LIST_WALK[object] = LIST_ORDER[object] ? LIST_ORDER[object]() : [];
    if(!has(LIST_WALK[object])) return [];
    const live = new Set(seen.map(r => String(r.id))); return LIST_WALK[object].filter(x => live.has(String(x))); }, [can, object, id, seen]);
  const at = ids.findIndex(x => String(x) === String(id));
  const step = (d) => { const next = at < 0 ? undefined : ids[at + d]; if(next === undefined) return; LIST_STEP_AT = Date.now(); onStep(next, {id:RECORD_TAB_NOW || 'overview', nonce:Date.now()}); };
  const go = React.useRef(step); go.current = step;
  const walking = at >= 0 && ids.length > 1;
  // ↑ and ↓ too — not while typing, in a list or menu, or with a panel or window open.
  React.useEffect(() => { if(!walking || !visible) return;
    const key = (e) => { if((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || ESCAPE_STACK.length) return;
      const t = e.target; if(t && t.closest && t.closest('input, textarea, select, [contenteditable="true"], [aria-haspopup], [role="listbox"], [role="menu"], [role="slider"]')) return;
      if(document.querySelector('[data-hof-floating], .hof-menu-in, .hof-menu-in-up, .hof-backdrop-in')) return;
      e.preventDefault(); go.current(e.key === 'ArrowDown' ? 1 : -1); };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [walking, visible]);
}

/* Quick search (2026-12-25, Mohsin: "instead of that … search … where we have the breadcrumb"; it took
   the place of "3 of 504" and its two arrows): the record's name in the breadcrumb is a field — a click
   writes in it, records of the same type listed under it by name, email or phone (headerSearch.jsx
   searchRecordScore), only those the person may see; nothing typed: the ones opened last. The one
   picked opens here, on the same tab. ↑ ↓ Enter Esc. */
function RecordQuickSearch({object, record, onPick}){
  const hub = useRecordHub(), item = (r) => ({id:r.id, name:r.name, photo:r.photo, sub:r.email || r.phone || ''});
  const find = (text) => { if(!hub) return {items:[]};
    const rows = (hubSeen(hub)[object] || []).filter(r => String(r.id) !== String(record.id)), q = searchFold(text);
    if(!q) return {title:'Recent', items:recentRecords().filter(x => x.object === object).map(x => rows.find(r => String(r.id) === String(x.id))).filter(Boolean).slice(0, 6).map(item)};
    return {items:rows.map(r => ({r, s:searchRecordScore(r, q)})).filter(x => x.s != null).sort((a, b) => a.s - b.s || String(a.r.name).localeCompare(String(b.r.name))).slice(0, 8).map(x => item(x.r))}; };
  return <QuickSwitch avatars current={record} label={typePlural(object, 'Records')} find={find} onPick={onPick}/>;
}

/* Another record (a Deal) uses the same shell, passing `backLabel`, `renderName(headerActions)`,
   `menu`, `body` and `workspace` in place of the contact's. */
function ContactDetail({mode, contact, acts, properties, panelProperties, onClose, onExpand, onCollapse, onStub, onCopied, actions, profiles, requestedTab, panelSettings, onOpenPanelSettings, team, onUpdateActivity, onAddActivity, onReassignOwner,
                        backLabel = 'Leads', renderName, menu, body, workspace, activityViews, onStep}){
  const full = mode === 'full';
  const ra = useRecordAccess();
  const openObject = ra ? ra.object : 'contacts', openId = ra && ra.record ? ra.record.id : contact && contact.id;
  const openRecord = React.useMemo(() => ({object:openObject, id:openId}), [openObject, openId]);
  const hub = useRecordHub();
  useListWalk(openObject, openId, full, onStep);   // ↑ ↓: the record before and after it in its list
  const [entered, setEntered] = React.useState(() => Date.now() - LIST_STEP_AT < 1000);
  React.useEffect(()=>{
    // Two frames so the off-screen start position is painted before the slide begins.
    let r2; const r1 = requestAnimationFrame(()=>{ r2 = requestAnimationFrame(()=>setEntered(true)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, []);
  /* Closing: a still copy slides away. Another record taking this one's place (the next record
     clicked in the list) doesn't slide in: the two crossfade. */
  const shell = React.useRef(null);
  React.useLayoutEffect(() => {
    if(DETAIL_GHOST && !DETAIL_GHOST.taken){ DETAIL_GHOST.taken = true; setEntered(true); motionAnimate(shell.current, [{opacity:0}, {opacity:1}], {duration:120, easing:MOTION.out}); }
    return () => {
      const el = shell.current; if(!el || !el.isConnected || reduceMotion()) return;
      const r = el.getBoundingClientRect(); if(!r.width || !r.height) return;
      const g = el.cloneNode(true); g.inert = true; g.setAttribute('aria-hidden', 'true');
      Object.assign(g.style, {position:'fixed', left:`${r.left}px`, top:`${r.top}px`, width:`${r.width}px`, height:`${r.height}px`, right:'auto', bottom:'auto', margin:'0', zIndex:'69', pointerEvents:'none', transition:'none', transform:'none'});
      document.body.appendChild(g);
      const ghost = {taken:false}; DETAIL_GHOST = ghost;
      Promise.resolve().then(() => { if(DETAIL_GHOST === ghost) DETAIL_GHOST = null;
        const a = g.animate(ghost.taken ? [{opacity:1}, {opacity:0}] : [{transform:'translateX(0)'}, {transform:'translateX(100%)'}], {duration: ghost.taken ? 120 : 180, easing:MOTION.out, fill:'forwards'});
        a.onfinish = a.oncancel = () => g.remove(); setTimeout(() => g.remove(), 600); });
    };
  }, []);

  React.useEffect(()=>{
    if(full) return;
    // Esc typed into a field (e.g. a column search) belongs to that field, not the panel.
    const onKey = (e) => { if(e.key === 'Escape' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, full]);

  const t = (prop) => `${prop} ${DETAIL_MS}ms ${DETAIL_EASE}`;
  // The Record Owner whose profile is open over this record.
  const [ownerOpen, setOwnerOpen] = React.useState(null);
  const ownerProfile = React.useMemo(() => ({open:setOwnerOpen}), []);
  React.useEffect(()=>{ setOwnerOpen(null); }, [contact && contact.id]);

  return (
    <OwnerProfileCtx.Provider value={ownerProfile}>
    {/* The record's open workflow violations: the notice, and the marks on its properties, tabs and installments. */}
    {/* This record's own name is never a link on its page (recordHub.jsx HubRecordLink). */}
    <OpenRecordCtx.Provider value={openRecord}>
    <RecordViolationsProvider record={contact}>
    <div ref={shell} style={{
      position:'absolute', top:0, right:0, bottom:0, zIndex:70, overflow:'hidden',
      width: full ? '100%' : DETAIL_PANEL_W, maxWidth:'100%',
      transform: entered ? 'none' : 'translateX(100%)',
      transition: `${t('width')}, transform 240ms ${DETAIL_EASE}, ${t('box-shadow')}`,
      background:'#fff', borderLeft:`1px solid ${T.border}`,
      boxShadow: full ? 'none' : '-12px 0 32px rgba(16,24,40,.10)',
      display:'flex', flexDirection:'column',
    }}>
      {/* Full-screen top bar: breadcrumb, then Layout Settings, Collapse and Close at the top right. Present in
          both modes, opening to its height as the panel expands. */}
      <div aria-hidden={!full} style={{
        height: full ? 49 : 0, opacity: full ? 1 : 0, overflow:'hidden', flexShrink:0,
        transition: `${t('height')}, ${t('opacity')}`, pointerEvents: full ? 'auto' : 'none',
        borderBottom:`1px solid ${full ? T.border : 'transparent'}`,
      }}>
        <div style={{display:'flex', alignItems:'center', gap:8, height:48, padding:'0 16px'}}>
          <button onClick={onClose} style={{display:'flex', alignItems:'center', gap:6, border:'none', background:'transparent', cursor:'pointer', fontSize:13, color:T.gray600, padding:'4px 6px', borderRadius:6}}>
            <Icon name="arrowLeft" size={14} color={T.gray600}/> {backLabel}
          </button>
          <span style={{fontSize:13, color:T.attioFaint}}>/</span>
          <RecordQuickSearch object={openObject} record={ra && ra.record || contact} onPick={(id) => { LIST_STEP_AT = Date.now(); const tab = {id:RECORD_TAB_NOW || 'overview', nonce:Date.now()};
            if(onStep) onStep(id, tab); else if(hub) hub.openRecord(openObject, id, 'full'); }}/>
          <span style={{flex:1}}/>
          {/* Layout Settings: the record type's Highlights and tabs (overviewSettings.jsx). */}
          <RecordViewSettings object={ra ? ra.object : 'contacts'}/>
          <button title="Back to side panel" onClick={onCollapse} style={barIconBtn}><Icon name="collapse" size={15} color={T.gray600}/></button>
          <button title="Close" onClick={onClose} style={barIconBtn}><Icon name="close" size={13} color={T.gray600}/></button>
        </div>
      </div>

      <div style={{flex:1, minHeight:0, display:'flex'}}>
        {/* Contact section — the same node in both modes. */}
        <div style={{
          width: full ? DETAIL_COLUMN_W : DETAIL_PANEL_W - 1, flexShrink:0, display:'flex', flexDirection:'column',
          borderRight:`1px solid ${full ? T.border : 'transparent'}`, transition: t('width'),
        }}>
          {/* The name row (Side panel: Close, Expand and the menu right of the name; full screen:
              only the menu — Close and Collapse live in the top bar) goes into the body's header
              card (PanelHeroCard), which stays at the top while the properties scroll. */}
          <div style={{flex:1, minHeight:0, overflowY:'auto', padding:'16px 20px 24px'}}>
            <PanelNameCtx.Provider value={(() => {
              // ⋯, then Open Full Screen, then × at the far right (as every panel).
              const headerActions = <>
                {menu || <ContactActionsMenu contact={contact} {...actions} onViewSettings={onOpenPanelSettings === null ? undefined : onOpenPanelSettings || (()=>onStub('Side Panel Settings'))}/>}
                {!full && <button title="Open Full Screen" onClick={onExpand} style={barIconBtn}><Icon name="expand" size={15} color={T.gray600}/></button>}
                {!full && <button title="Close" onClick={onClose} style={barIconBtn}><Icon name="close" size={13} color={T.gray600}/></button>}
              </>;
              return renderName ? renderName(headerActions) : <NameRow contact={contact} subtitle={contactSubtitle(contact, panelSettings)} headerActions={headerActions}/>;
            })()}>
            {/* Collaborators (an approved office meeting's colleague): who else works this record. */}
            {ra && ra.record && (ra.record.collaborators || []).length > 0 && (
              <div style={{display:'flex', alignItems:'baseline', gap:8, fontSize:12.5, color:T.attioMuted, padding:'2px 0 10px'}}>
                <span style={{flexShrink:0}}>Collaborators</span>
                <span style={{color:T.attioText}}>{ra.record.collaborators.map(id => userLabel(id)).filter(Boolean).join(', ')}</span>
              </div>)}
            {body || <ContactDetailBody contact={contact} acts={acts} onStub={onStub} onCopied={onCopied}
              onCall={actions && actions.onCall} withName={false} settings={panelSettings} actions={actions} panelProperties={panelProperties}/>}
            </PanelNameCtx.Provider>
          </div>
        </div>

        {/* Workspace — always mounted; clipped away in panel mode, revealed as the panel widens. */}
        <div aria-hidden={!full} style={{flex:1, minWidth:0, display:'flex', overflow:'hidden',
             opacity: full ? 1 : 0, transition: t('opacity'), pointerEvents: full ? 'auto' : 'none'}}>
          {/* The minimum width only matters while collapsing (keeps content from squashing as it
              is clipped away); in full mode the workspace takes whatever width is available. */}
          <div style={{flex:1, minWidth: full ? 0 : 560, display:'flex'}}>
            <DetailFullCtx.Provider value={full}>
            {workspace || <ContactWorkspace contact={contact} acts={acts} onStub={onStub} onCall={actions && actions.onCall}
              onCreateProfile={actions && actions.onCreateProfile}
              profiles={profiles} requestedTab={requestedTab}
              team={team} onUpdateActivity={onUpdateActivity} onAddActivity={onAddActivity} onReassignOwner={onReassignOwner}
              renderTab={actions && actions.renderTab} activityViews={activityViews}/>}
            </DetailFullCtx.Provider>
          </div>
        </div>
      </div>
      {ownerOpen && <OwnerProfilePanel key={ownerOpen} name={ownerOpen} onClose={()=>setOwnerOpen(null)}/>}
    </div>
    </RecordViolationsProvider>
    </OpenRecordCtx.Provider>
    </OwnerProfileCtx.Provider>
  );
}

Object.assign(window, {PersonLink, setListOrder, ReferralsTab, PanelHeroCtx, PanelNameCtx, PanelHeroCard, heroName, PropertyRowLabel, AssociatedRecordsValue, panelEditSpec, PanelEditableValue, ContactDetail, ContactDetailBody, ContactWorkspace, WorkspaceTabPane, FloatingTabWindow, DetailFullCtx, ownerDates, NameRow, ContactLine, QuickAction, OwnerLink, barIconBtn, CONTACT_TABS});
