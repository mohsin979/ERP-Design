/* HOF Pulse ERP — CRM Settings pages.

   Every page follows one shape, taken from the Figma Settings → Users & Teams frame (Claude
   Feeder, node 40:36842): a 15px Medium title at the top-left of the canvas, a one-line
   description under it, the page's actions on the right, then the content. Fields use that
   frame's Dropdown (14px Medium label, 30px control, 310 wide). Every list is the Contacts grid
   (ContactsDataGrid through RecordSchema — RecordGrid here, the full Contacts view system on
   Users & Teams → Users).
   Email, Meetings and Calendar: one button per provider (logo + name) top-right, each opening
   that provider's connection flow. Calls: Connect Phone Number.
   Settings → Tools (2026-11-30): every page — Email, Calls, Meetings, Calendar, Booking Link,
   Notifications — is one frame, useToolsPage: primary tabs left, the open tab's buttons right on
   the same row, the tab in the address; Connections | History (Booking Link Settings | Booking Link
   History, Notification Preset (<preset>) | Notification History). Each History is the person's
   own changes, `personal[<user id>].history` (ToolHistoryTable — see "Settings → Tools: one frame").

   Ownership (product decision; 2026-11-26, Tools made personal 2026-11-30, Mohsin):
     Tools (Email, Calls, Meetings, Calendar, Booking Link) — the signed-in person's OWN accounts,
       numbers, calendar and booking link (`personal[<user id>]`), always theirs to connect: no
       permission, no company-wide connections any more (a `company` slice saved before 2026-11-30
       is kept but never shown or used). Notifications — the person's own grid (notifications.jsx;
       Edit own notification settings to change it) — sits under them. There is no My Settings:
       the profile menu's Settings opens these pages (`openSettingsPage`).
     General (it was Defaults; four tabs since 2026-11-30) — company-wide, with Edit General Settings: time zone, language, currency, Multi-currency
       (off: new quotes and plans take the default currency only), the task defaults (they prefill a
       new task's due date and time — Tasks left Tools) and Office Meetings; the Exchange Rates with
       Edit Exchange Rates.
   Connecting is simulated (no real Microsoft … sign-in in the prototype): pick the
   provider, enter the account, Connect. A connected item's only action is Disconnect (row ⋯,
   with a confirmation; several at once from Bulk Actions).
   Gmail can be real (2026-11-30, gmail.jsx) where a server connects real mailboxes (store.jsx
   `DB.connections`): Connect Email → Gmail goes to Google's sign-in; a really connected account has
   a Send Real Emails switch — off to start with, asked before it goes on — and its Disconnect
   revokes it at Google. Without such a server (the design copy) Gmail stays the mock. Forms save through Cancel / Save, Save disabled until something changes.
   Google Calendar + Google Meet can be real too (2026-11-30, booking.jsx) — ONE Google connection of
   the person's own for both (Settings → Tools → Calendar / Meetings): Google Calendar and Google
   Meet both go to the same Google sign-in, the
   connection shows as a row in both lists, Disconnect on either ends it (revoked at Google). A
   Google row from the old mock reads "Not linked to Google". Zoom, Teams, Outlook stay the mock.

   Not defined yet — placeholder pages: Objects, Properties,
   Pipelines, Customer Profile, Templates, Import & Export. */

/* ── Data ──────────────────────────────────────────────────────────────────────────────── */

/* Provider logos: assets/providers/*.svg (simplified brand marks — swap for the official
   artwork when the design system has it). */
const PROVIDER_LOGO = (name) => `assets/providers/${name}.svg`;
const EMAIL_PROVIDERS    = [
  {key:'gmail',   label:'Gmail',      logo:PROVIDER_LOGO('gmail')},
  {key:'outlook', label:'Outlook',    logo:PROVIDER_LOGO('outlook')},
  {key:'apple',   label:'Apple Mail', logo:PROVIDER_LOGO('apple-mail')},
];
const MEETING_PROVIDERS  = [
  {key:'meet',  label:'Google Meet',     logo:PROVIDER_LOGO('google-meet')},
  {key:'zoom',  label:'Zoom',            logo:PROVIDER_LOGO('zoom')},
  {key:'teams', label:'Microsoft Teams', logo:PROVIDER_LOGO('teams')},
];
const CALENDAR_PROVIDERS = [
  {key:'google',  label:'Google Calendar',  logo:PROVIDER_LOGO('google-calendar')},
  {key:'outlook', label:'Outlook Calendar', logo:PROVIDER_LOGO('outlook')},
];

const TASK_DUE_DATES = [
  {value:'none', label:'No due date'}, {value:'today', label:'Today'}, {value:'tomorrow', label:'Tomorrow'},
  {value:'2d', label:'In 2 days'}, {value:'3d', label:'In 3 days'}, {value:'1w', label:'In 1 week'}, {value:'2w', label:'In 2 weeks'},
];
const TASK_REMINDERS = [
  {value:'10m', label:'10 minutes before'}, {value:'30m', label:'30 minutes before'}, {value:'1h', label:'1 hour before'},
  {value:'3h', label:'3 hours before'}, {value:'1d', label:'1 day before'}, {value:'1w', label:'1 week before'},
  {value:'custom', label:'Custom'},
];
const REMINDER_UNITS = ['Minutes', 'Hours', 'Days', 'Weeks', 'Months'];

const TIME_ZONES = [
  '(GMT+05:00) Pakistan — Karachi', '(GMT+04:00) UAE — Dubai', '(GMT+03:00) Saudi Arabia — Riyadh',
  '(GMT+05:30) India — Kolkata', '(GMT+00:00) United Kingdom — London', '(GMT+01:00) Central Europe — Berlin',
  '(GMT−05:00) Canada — Toronto', '(GMT−08:00) Canada — Vancouver', '(GMT−05:00) US — New York',
  '(GMT−08:00) US — Los Angeles', '(GMT+10:00) Australia — Sydney', '(GMT+08:00) Australia — Perth',
];
// Each time zone's IANA name (what the browser formats times in).
const TIME_ZONE_IDS = {
  '(GMT+05:00) Pakistan — Karachi':'Asia/Karachi', '(GMT+04:00) UAE — Dubai':'Asia/Dubai', '(GMT+03:00) Saudi Arabia — Riyadh':'Asia/Riyadh',
  '(GMT+05:30) India — Kolkata':'Asia/Kolkata', '(GMT+00:00) United Kingdom — London':'Europe/London', '(GMT+01:00) Central Europe — Berlin':'Europe/Berlin',
  '(GMT−05:00) Canada — Toronto':'America/Toronto', '(GMT−08:00) Canada — Vancouver':'America/Vancouver', '(GMT−05:00) US — New York':'America/New_York',
  '(GMT−08:00) US — Los Angeles':'America/Los_Angeles', '(GMT+10:00) Australia — Sydney':'Australia/Sydney', '(GMT+08:00) Australia — Perth':'Australia/Perth',
};
/* The time zone a person works in (shared.jsx): their pick in the profile menu (kept in this
   browser, by email), else Settings → Defaults'. Picking the Settings one clears the pick, so it
   follows Settings again. */
let DEFAULT_TIME_ZONE = TIME_ZONES[0];
const myTimeZoneKey = () => String((ORG_REGISTRY.session && ORG_REGISTRY.session.email) || '').toLowerCase();
const myTimeZone = () => (ORG_REGISTRY.timeZones || {})[myTimeZoneKey()] || DEFAULT_TIME_ZONE;
function applyTimeZone(defaults){
  DEFAULT_TIME_ZONE = (defaults && TIME_ZONE_IDS[defaults.timeZone]) ? defaults.timeZone : TIME_ZONES[0];
  setAppTimeZone(TIME_ZONE_IDS[myTimeZone()]);
}
function chooseTimeZone(label, inCrm){
  if(label === myTimeZone()) return;
  const zones = {...(ORG_REGISTRY.timeZones || {})};
  if(label === DEFAULT_TIME_ZONE) delete zones[myTimeZoneKey()]; else zones[myTimeZoneKey()] = label;
  reloadInto({timeZones:zones, openCrm:!!inCrm});   // every time on the page is shown again in it (where the person was)
}
const LANGUAGES  = ['English'];

const DEFAULT_SETTINGS_DATA = () => ({
  defaults: {timeZone:TIME_ZONES[0], language:LANGUAGES[0], currency:'AED'},
  ...SAMPLE_PEOPLE_DATA(),   // users, seats, teams, presets (usersTeams.jsx)
  ...DEFAULT_DATA_MODEL(),   // objects, associations, properties (dataModel.jsx)
});

/* Tools settings are personal: each user's own accounts and numbers, kept under
   `personal[<user id>]`. Nothing saved yet: none connected. `history` (2026-11-30): the person's own
   changes on every Settings → Tools page, newest first (see "Settings → Tools: one frame" below). */
const PERSONAL_SETTING_KEYS = ['emails', 'phones', 'meetings', 'calendars', 'history', 'bookingLink', 'springEverywhere', 'springForgetBefore'];   // bookingLink: the design copy's (booking.jsx); spring…: Spring Everywhere's switch and Clear Memory (springEverywhere.jsx)
// (The company's connections, `company`, were dropped on 2026-11-30: kept as saved, never shown — gmail.jsx reads it once to move a mailbox's settings.)
// The company's task defaults (Settings → Defaults → Tasks): one's own, saved before, until the company sets them.
const companyTaskDefaults = (data) => ({...PERSONAL_DEFAULTS().tasks, ...((data && data.taskDefaults) || {})});
const PERSONAL_DEFAULTS = () => ({emails:[], phones:[], meetings:[], calendars:[], history:[],
  tasks:{dueDate:'tomorrow', dueTime:'09:00', reminder:'1h', customAmount:1, customUnit:'Hours'}});
const personalSettingsOf = (data, userId) => ({...PERSONAL_DEFAULTS(), ...(((data && data.personal) || {})[userId] || {})});
const mySettingsId = () => (accessUser() || {}).id || 'me';
/* A new task's due date and time from the signed-in user's Tasks defaults ('' when No due date). */
const TASK_DUE_DAYS = {today:0, tomorrow:1, '2d':2, '3d':3, '1w':7, '2w':14};
function taskDueDefaults(data){
  const t = companyTaskDefaults(data), days = TASK_DUE_DAYS[t.dueDate];
  if(days == null) return {dueDate:'', dueTimeOfDay:''};
  const d = new Date(); d.setDate(d.getDate() + days);
  return {dueDate:ymdOf(d), dueTimeOfDay:t.dueTime || ''};
}
/* A personal page (Settings → Tools) sees the signed-in user's own settings in place of the shared
   ones; what it saves to them goes back under their id, everything else to the CRM's. */
const personalPage = (Page) => function PersonalSettingsPage({data, setData, ...props}){
  const uid = mySettingsId();
  const mine = {...data, ...personalSettingsOf(data, uid)};
  const setMine = (f) => setData(d => {
    const next = typeof f === 'function' ? f({...d, ...personalSettingsOf(d, uid)}) : f;
    const out = {...next, personal:{...(d.personal || {}), [uid]:Object.fromEntries(PERSONAL_SETTING_KEYS.map(k => [k, next[k]]))}};
    PERSONAL_SETTING_KEYS.forEach(k => { if(k in d) out[k] = d[k]; else delete out[k]; });
    return out; });
  return <Page {...props} data={mine} setData={setMine}/>;
};
/* A Settings page opened from anywhere (2026-11-30: the profile menu's Settings, the bell's
   Notification Settings, Connect Calendar on the Booking Link, back from Google's sign-in): App
   opens the CRM on it — on the first Settings page the person may open when it's left out or not
   theirs to open. */
const openSettingsPage = (pageId) => window.dispatchEvent(new CustomEvent('hof-open-settings', {detail:{page:pageId || null}}));

const stToday = () => new Date().toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'});
const stId = (p) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const stValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/* ── Primitives (Figma Users & Teams frame) ────────────────────────────────────────────── */

const stTextB = {fontSize:13, color:T.gray600, lineHeight:1.4};

// Without a label: the icon-only filled button (Add on the Templates tabs), named by `title`.
// `busy` (2026-11-19): while its action works — the spinner before the label, and disabled.
/* A button that was busy shows a check for 0.8 s once the work is done (2026-12-04, motion: Save → spinner → check). */
function useDoneCheck(busy){
  const was = React.useRef(!!busy), [done, setDone] = React.useState(false);
  React.useEffect(() => { const before = was.current; was.current = !!busy; if(before && !busy){ setDone(true); const t = setTimeout(() => setDone(false), 800); return () => clearTimeout(t); } }, [busy]);
  return done;
}
const DoneMark = ({color}) => <span className="hof-card-in" style={{display:'inline-flex'}}><Icon name="check" size={14} color={color}/></span>;
function StCta({icon, label, title, onClick, disabled, busy}){
  const off = disabled || busy, done = useDoneCheck(busy);
  return (
    <button className="hof-press" onClick={onClick} disabled={off} aria-busy={busy || undefined} title={title} aria-label={title} style={{
      display:'inline-flex', alignItems:'center', justifyContent:'center', gap:6, height:29, padding: label ? '0 12px' : 0, width: label ? undefined : 29,
      borderRadius:8, border:'none', background: disabled && !busy ? T.gray400 : T.black, color:'#fff', opacity: busy ? .85 : 1,
      fontSize:14, fontWeight:500, fontFamily:'inherit', cursor: off ? 'default' : 'pointer', flexShrink:0,
    }}>
      {busy ? <Spinner size={13} color="#fff"/> : done ? <DoneMark color="#fff"/> : icon && <Icon name={icon} size={16} color="#fff"/>}{label}
    </button>
  );
}
// `done`: a check before the label (a copy button for 1.2 s — 2026-12-04 motion).
function StSecondary({label, onClick, disabled, busy, done:doneIn}){
  const off = disabled || busy, done = useDoneCheck(busy) || !!doneIn;
  return (
    <button className="hof-press" onClick={onClick} disabled={off} aria-busy={busy || undefined} style={{display:'inline-flex', alignItems:'center', gap:6, height:29, padding:'0 12px', borderRadius:8, border:`1px solid ${T.borderStrong}`,
      background:'#fff', color: off ? T.gray400 : T.gray800, fontSize:13, fontFamily:'inherit', cursor: off ? 'default' : 'pointer', flexShrink:0}}>{busy ? <Spinner size={13} color={T.gray600}/> : done && <DoneMark color={T.gray800}/>}{label}</button>
  );
}
/* Quiet text action, as the Figma table's "Edit". */
function StTextAction({label, onClick, danger}){
  const [h, setH] = React.useState(false);
  return (
    <button data-hof-hover="" onClick={onClick} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)} style={{
      border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:13,
      color: danger && h ? T.red : T.gray600, textDecoration: h ? 'underline' : 'none', textUnderlineOffset:2,
    }}>{label}</button>
  );
}

/* The page frame: title + description on the left, actions on the right, content below. */
/* The page frame: title (optional) + description on the left, actions on the right, content
   below. A page with none of these goes straight to its content. */
/* `fill` makes the content take the page's full height (the Users table: its rows scroll and its
   pagination stays at the bottom, as in Contacts). */
// No description under the page's header: a settings page shows only its controls.
/* A page's tabs and its buttons in ONE row (Mohsin 2026-11-30: never a Save on a row of its own
   above the tabs) — the tabs at the left on their line, the buttons at the right: Goals, General,
   Brand, Ads. `children`: the tabs (UtTab); `right`: the buttons. */
function SettingsTabsRow({children, right, style}){
  return (
    <div style={{display:'flex', alignItems:'flex-end', gap:8, borderBottom:`1px solid ${T.borderStrong}`, flexShrink:0, ...(style || {})}}>
      {children}
      <div style={{flex:1}}/>
      {right && <div style={{display:'flex', alignItems:'center', gap:8, paddingBottom:8}}>{right}</div>}
    </div>
  );
}
// `tabs`: the page's tabs (UtTab) — they and `actions` share the one row (SettingsTabsRow); `tabsStyle`: that row's own style.
function SettingsPage({title, actions, fill, tabs, tabsStyle, children}){
  const header = !tabs && (title || actions);
  return (
    <div style={{flex:1, minHeight:0, overflowY: fill ? 'hidden' : 'auto', background:'#fff', display: fill ? 'flex' : 'block', flexDirection:'column'}}>
      <div style={fill ? {padding:'12px 16px 16px', flex:1, minHeight:0, display:'flex', flexDirection:'column'} : {padding:'12px 16px 24px'}}>
        {tabs && <SettingsTabsRow right={actions} style={tabsStyle}>{tabs}</SettingsTabsRow>}
        {header && (
          <div style={{display:'flex', alignItems: title ? 'flex-start' : 'center', justifyContent:'space-between', gap:16, minHeight:29}}>
            <div style={{minWidth:0, paddingTop: title ? 4 : 0}}>
              {title && <div style={{fontSize:15, fontWeight:500, color:T.black, lineHeight:1.4}}>{title}</div>}
            </div>
            {actions && <div style={{display:'flex', alignItems:'center', gap:8, flexShrink:0}}>{actions}</div>}
          </div>
        )}
        <div style={{marginTop: header || tabs ? 20 : 0, ...(fill ? {flex:1, minHeight:0, display:'flex', flexDirection:'column'} : {})}}>{children}</div>
      </div>
    </div>
  );
}

/* Field: label above a 30px control (the Figma Dropdown). */
const stControl = {
  appearance:'none', WebkitAppearance:'none', width:'100%', height:30, boxSizing:'border-box',
  border:`1px solid ${T.borderStrong}`, borderRadius:6, padding:'0 36px 0 14px', background:'#fff',
  fontSize:13, fontFamily:'inherit', color:T.black, cursor:'pointer',
};
// `required`: the red asterisk after the label (shared.jsx Req).
function StField({label, width = 310, children, required}){
  return (
    <div style={{display:'flex', flexDirection:'column', gap:6, minWidth:0, ...(width === 'auto' ? {flex:1} : {width})}}>
      <span style={{fontSize:14, fontWeight:500, color:T.black, lineHeight:1.4}}>{label}{required && <Req/>}</span>
      {children}
    </div>
  );
}
// The Settings pages' dropdown (Dropdown, shared.jsx), in the Figma Dropdown's control style.
function StSelect({value, options, onChange, ariaLabel}){
  return <Dropdown value={value} options={options} onChange={onChange} ariaLabel={ariaLabel} required controlStyle={stControl}/>;
}
const stInput = {...stControl, padding:'0 14px', cursor:'text'};

/* Radio card ("Choose how to access"): blue border and title when selected. */
function StRadioCard({selected, title, description, icon, onSelect}){
  return (
    <div onClick={onSelect} role="radio" aria-checked={selected} style={{
      flex:1, minWidth:0, display:'flex', gap:10, alignItems:'flex-start', padding:'12px 16px', borderRadius:12, cursor:'pointer',
      border:`1px solid ${selected ? T.blue : T.borderStrong}`, background:'#fff',
    }}>
      {selected
        ? <span style={{width:16, height:16, borderRadius:99, background:T.blue, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, marginTop:2}}>
            <Icon name="check" size={10} color="#fff"/>
          </span>
        : <span style={{display:'flex', flexShrink:0, marginTop:2}}><Icon name="breakEnd" size={16} color={T.gray400}/></span>}
      <div style={{minWidth:0, display:'flex', flexDirection:'column', gap:2}}>
        <span style={{display:'flex', alignItems:'center', gap:6, fontSize:14, fontWeight:500, color: selected ? T.blue : T.black, lineHeight:1.4}}>
          {icon && <Icon name={icon} size={15} color={selected ? T.blue : T.gray800}/>}{title}
        </span>
        {description && <span style={stTextB}>{description}</span>}
      </div>
    </div>
  );
}

/* A provider's logo, at the size the Contacts toolbar uses for icons. */
const ProviderLogo = ({p, size = 16}) => <img src={p.logo} alt="" width={size} height={size} style={{display:'block', objectFit:'contain', flexShrink:0}}/>;

/* Connection button for the page's top-right: the provider's logo + name (or an icon), in the
   Contacts toolbar's bordered-button style. */
function ProviderButton({p, icon, label, onClick}){
  return (
    <button onClick={onClick} style={{display:'flex', alignItems:'center', gap:6, border:`1px solid ${T.borderStrong}`, background:'#fff', borderRadius:8,
      padding:'7px 12px', fontSize:13, color:T.gray800, cursor:'pointer', fontFamily:'inherit', flexShrink:0}}>
      {p ? <ProviderLogo p={p} size={15}/> : <Icon name={icon} size={14} color={T.gray600}/>}{label || p.label}
    </button>
  );
}

/* Connect Email: one CTA carrying the providers' logos; it opens a menu of the providers, each
   starting that provider's connection flow. */
function ConnectMenuButton({label, providers, onPick}){
  const [open, setOpen] = React.useState(false);
  return (
    <div style={{position:'relative', flexShrink:0}}>
      <button onClick={()=>setOpen(o=>!o)} style={{display:'flex', alignItems:'center', gap:8, border:`1px solid ${T.borderStrong}`,
        background: open ? T.headerBg : '#fff', borderRadius:8, padding:'7px 12px', fontSize:13, color:T.gray800, cursor:'pointer', fontFamily:'inherit'}}>
        <span style={{display:'flex', alignItems:'center', gap:3}}>{providers.map(p => <ProviderLogo key={p.key} p={p} size={14}/>)}</span>
        {label}
        <Icon name="chevDown" size={T.chevronSize} color={T.gray600}/>
      </button>
      <MenuShell open={open} onClose={()=>setOpen(false)} anchorRight width={200}>
        {providers.map(p => <MenuItem key={p.key} icon={<ProviderLogo p={p} size={15}/>} label={p.label} onClick={()=>{ setOpen(false); onPick(p); }}/>)}
      </MenuShell>
    </div>
  );
}

/* Row ⋯ menu — the Contacts row-action trigger and menu, for a list of items. */
/* Row actions from a list of items {label, onClick, danger, disabled, external} — the shared ⋯
   ActionsMenu (Settings tables keep their 180px panel; record pages pass the Contacts width). */
function RowActionsMenu({items, title = 'Row Actions', width = 180}){
  // Nothing the signed-in user may do here (permissions): the menu's space stays, so rows line up.
  if(!items.length) return <span aria-hidden="true" style={{width:28, height:28, flexShrink:0}}/>;
  return (
    <ActionsMenu title={title} width={width} height={items.length * 34 + 14}>
      {(close) => items.map(it => <MenuItem key={it.label} danger={it.danger} disabled={it.disabled} onClick={()=>{ close(); it.onClick(); }}
        /* `external`: the action leaves this module (e.g. to HRMS) — marked with the external-arrow icon. */
        label={it.external ? <span style={{display:'inline-flex', alignItems:'center', gap:6}}>{it.label}<Icon name="externalLink" size={13} color={T.gray600}/></span> : it.label}/>)}
    </ActionsMenu>
  );
}

/* A table in the Contacts grid (ContactsDataGrid via RecordSchema): same rows, hairlines,
   header, column ⋯ menus, drag-reorder, frozen first column and pinned Actions, pagination.
   Connected-account lists have nothing to bulk-select, so no selection gutter. */
function RecordGrid({schema, rows, defaultSort}){
  const [columnOrder, setColumnOrder] = React.useState(()=>schema.properties.map(p => p.key));
  const [sort, setSort] = React.useState(defaultSort || null);
  return (
    <RecordSchema.Provider value={{selectable:false, boards:false, ...schema}}>
      <div style={{border:`1px solid ${T.border}`, borderRadius:8, overflow:'hidden', display:'flex', flexDirection:'column'}}>
        <ContactsDataGrid rows={rows} columnOrder={columnOrder} setColumnOrder={setColumnOrder} sort={sort} setSort={setSort}
          search="" frozenLeft={1} frozenRight={0} actionsFrozen rowsPerPage={25} onOpenContact={()=>{}}/>
      </div>
    </RecordSchema.Provider>
  );
}
const providerCell = (list) => (key, r) => key === 'provider'
  ? <span style={{display:'inline-flex', alignItems:'center', gap:8}}><ProviderLogo p={providerOf(list, r.provider)} size={14}/>{providerOf(list, r.provider).label}</span>
  : key === 'status' && r.status ? <StatusPill status={r.status} map={STATUS_PILLS}/>   // a status pill, as Forms' Connected
  : undefined;
// A settings page's empty list: the illustrated EmptyState (no box around it, no helper line).
function StEmpty({title}){
  return <EmptyState title={title}/>;
}

/* Modal shell — the same box as Add / Edit contact. */
/* `width` for wider forms; `textAction` {label, onClick, disabled} adds a text-only CTA to the footer. */
/* `secondary` ({label, icon, onClick}): an outlined action before the primary one; `hideCancel`: no
   Cancel button (the × still closes). */
// `zIndex`: a modal opened over another modal (Table Settings → Merge Columns) sits above it.
function StModal({title, children, primary, canSubmit = true, onSubmit, onCancel, danger, width = 440, textAction, cancelLabel, secondary, hideCancel, zIndex = 100}){
  useEscapeClose(onCancel);
  // Motion (2026-12-04): the background fades in and the card scales up gently (180 ms); closing, it fades out (140 ms).
  const root = React.useRef(null);
  useExitGhost(root, [{opacity:1}, {opacity:0}], 140);
  return (
    <div ref={root} style={{position:'fixed', inset:0, zIndex, display:'flex', alignItems:'center', justifyContent:'center'}} onMouseDown={onCancel}>
      <div className="hof-backdrop-in" style={{position:'absolute', inset:0, background:'rgba(16,24,40,.35)'}}/>
      <div className="hof-card-in" onMouseDown={e=>e.stopPropagation()} style={{position:'relative', width, maxWidth:'calc(100vw - 32px)', background:'#fff',
                                                        borderRadius:12, boxShadow:'0 16px 40px rgba(16,24,40,.2)'}}>
        <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 20px', borderBottom:`1px solid ${T.border}`}}>
          <span style={{fontSize:15, fontWeight:600, color:T.attioText}}>{title}</span>
          <button onClick={onCancel} title="Close" style={{border:'none', background:'transparent', cursor:'pointer', display:'flex'}}>
            <Icon name="close" size={14} color={T.gray600}/>
          </button>
        </div>
        {/* A confirmation whose title says it all has no body. */}
        {React.Children.toArray(children).length > 0 && <div style={{padding:'18px 20px', display:'flex', flexDirection:'column', gap:14}}>{children}</div>}
        {/* The text-only CTA sits apart on the left; Cancel and the primary action stay together on the right.
            A modal with nothing to put there (no actions, Cancel hidden) has no footer. */}
        {(primary || secondary || textAction || !hideCancel) && <div style={{display:'flex', justifyContent:'flex-end', alignItems:'center', gap:8, padding:'14px 20px', borderTop:`1px solid ${T.border}`}}>
          {textAction && (
            <button onClick={textAction.onClick} disabled={textAction.disabled} style={{marginRight:'auto', border:'none', background:'transparent', padding:'8px 0', fontSize:13, fontWeight:500, fontFamily:'inherit',
              color: textAction.disabled ? T.gray400 : T.attioText, cursor: textAction.disabled ? 'default' : 'pointer'}}>{textAction.label}</button>
          )}
          {/* A read-only modal (no primary action) only closes. */}
          {!hideCancel && <button onClick={onCancel} style={{padding:'8px 14px', borderRadius:8, border:`1px solid ${T.borderStrong}`, background:'#fff', fontSize:13, cursor:'pointer', fontFamily:'inherit'}}>{cancelLabel || (primary ? 'Cancel' : 'Close')}</button>}
          {secondary && <button onClick={secondary.onClick} style={{display:'inline-flex', alignItems:'center', gap:8, padding:'8px 14px', borderRadius:8, border:`1px solid ${T.borderStrong}`, background:'#fff', fontSize:13, fontWeight:500, color:T.attioText, cursor:'pointer', fontFamily:'inherit'}}>
            {secondary.icon && <Icon name={secondary.icon} size={14} color={T.attioText}/>}{secondary.label}</button>}
          {primary && <button onClick={onSubmit} disabled={!canSubmit} style={{padding:'8px 14px', borderRadius:8, border:'none', fontSize:13, fontWeight:500, fontFamily:'inherit',
            background: !canSubmit ? T.gray400 : danger ? T.red : T.black, color:'#fff', cursor: canSubmit ? 'pointer' : 'default'}}>{primary}</button>}
        </div>}
      </div>
    </div>
  );
}

/* Searchable single-select: a field like FormSelect whose list always has the search box on top —
   since 2026-11-19 the one Dropdown (shared.jsx) with `searchable`. options: [{value, label}] — a
   record's also `sub` (its email and phone, under its name) and `search` (matched too, phone
   numbers by their digits: recordHub.jsx recordOption), so people with the same name are told
   apart; an option's `section` (e.g. Teams, Users) heads its run. */
function SearchableSelect({value, options, onChange, placeholder = 'Select', searchPlaceholder = 'Search', loading, disabled}){
  return <Dropdown value={value} options={options} onChange={onChange} placeholder={placeholder} required searchable searchPlaceholder={searchPlaceholder}
    loading={loading} disabled={disabled} controlStyle={fieldInput}/>;
}

/* Connect an account: choose the provider (when there's a choice), enter the account. */
/* The connection flow for one provider (opened from that provider's button): enter the
   account, Connect. Simulated — no real provider sign-in in the prototype. */
function ConnectAccountModal({provider, onCancel, onConnect}){
  const [email, setEmail] = React.useState('');
  const ok = stValidEmail(email);
  return (
    <StModal title={<span style={{display:'inline-flex', alignItems:'center', gap:8}}><ProviderLogo p={provider} size={18}/>Connect {provider.label}</span>}
      primary="Connect" canSubmit={ok} onCancel={onCancel} onSubmit={()=>onConnect({provider:provider.key, email:email.trim()})}>
      <div>
        <label style={fieldLabel}>Account Email<Req/></label>
        <input autoFocus type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@company.com" style={fieldInput}/>
      </div>
    </StModal>
  );
}

function DisconnectModal({what, onCancel, onConfirm}){
  return <StModal title={`Disconnect ${what}?`} primary="Disconnect" danger onCancel={onCancel} onSubmit={onConfirm}/>;
}

const providerOf = (list, key) => list.find(p => p.key === key) || list[0];

/* ── Settings → Tools: one frame, one history (2026-11-30, Mohsin: "consistent from the UI standpoint") ──
   Every Tools page — Email, Calls, Meetings, Calendar, Booking Link, Notifications — is a ToolsPage:
   its primary tabs at the left and the open tab's buttons (Connect …, Cancel, Save) at the right of
   the same row (SettingsPage `tabs`), the tab kept in the address (router.jsx useRoutedState —
   ?tab=history), then the tab. Email, Calls, Meetings, Calendar: Connections | History; Booking Link:
   Booking Link Settings | Booking Link History; Notifications: Notification Preset (<preset>) |
   Notification History. A History tab is ToolHistoryTable — the person's own changes on that page,
   newest first, in the plain history table (HistoryTable, Commission History's too), read-only but
   for the Notifications' Revert; empty: the illustrated "No changes yet".
   Kept with the person's own settings, `personal[<user id>].history` (newest first, at most
   TOOL_HISTORY_MAX), every page alike — an entry {id, at, page, change, account?, before?, after?,
   cells?, prev?, by, byId}: `page` the list it belongs to (emails, phones, meetings, calendars,
   booking, notifications); `by` whoever made it — the person (an administrator, for a preset
   assigned to them), or "System" where the server's sync added or removed a row. Written at the one
   place each change is made: ConnectedAccountsPage and CallsSettings (connect, disconnect, Send Real
   Emails on / off), gmail.jsx gmailSynced (rows the server added or removed — the person's own once
   back from Google's sign-in; a row swapped for another the same moment: Replaced), booking.jsx
   BookingLinkSettings (created, on / off, hours), notifications.jsx (Save, Revert, a preset assigned
   — usersTeams.jsx — or moved by Delete Preset). Settings History, the company's, logs none of it. */
const TOOL_HISTORY_MAX = 300;
const TOOL_PROVIDERS = {emails:EMAIL_PROVIDERS, meetings:MEETING_PROVIDERS, calendars:CALENDAR_PROVIDERS};
const toolProviderLabel = (list, key) => ((TOOL_PROVIDERS[list] || []).find(p => p.key === key) || {}).label || key;
// One entry; `system`: made by the server's sync, not by a person.
const toolEntry = (page, fields, system) => ({id:stId('th'), at:new Date().toISOString(), page,
  by: system ? 'System' : actorName(), byId: system ? null : mySettingsId(), ...fields});
const withToolHistory = (list, entries) => [...entries, ...(list || [])].slice(0, TOOL_HISTORY_MAX);
// …into a person's own settings, in the CRM's settings data.
const withPersonalHistory = (data, uid, entries) => { if(!entries || !entries.length || !uid) return data;
  const mine = ((data.personal || {})[uid]) || {};
  return {...data, personal:{...(data.personal || {}), [uid]:{...mine, history:withToolHistory(mine.history, entries)}}}; };
const historyWhen = (iso) => new Date(iso).toLocaleString('en-US', {month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'});

/* A history as a plain table (Settings → Tools' History tabs; Commission History). `columns`:
   [{key, label, nowrap}] — a cell given as a list shows a value a line; `action(row)`: a text action
   at the row's end (Revert). */
function HistoryTable({columns, rows, emptyTitle = 'No changes yet', compact, action}){
  const th = {textAlign:'left', fontSize:12, fontWeight:500, color:T.attioMuted, padding:'8px 10px', borderBottom:`1px solid ${T.border}`, whiteSpace:'nowrap'};
  const td = {fontSize:13, color:T.attioText, padding:'10px', borderBottom:`1px solid ${T.attioLine}`, verticalAlign:'top', lineHeight:1.5};
  if(!rows.length) return compact ? <EmptyState compact title={emptyTitle}/> : <StEmpty title={emptyTitle}/>;
  const show = (v) => Array.isArray(v) ? v.map((x, i) => <div key={i} style={{whiteSpace:'nowrap'}}>{x}</div>) : v == null || v === '' ? '—' : v;
  return (
    <table style={{width:'100%', borderCollapse:'collapse'}}>
      <thead><tr>{columns.map(c => <th key={c.key} style={th}>{c.label}</th>)}{action && <th style={th}/>}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}>
        {columns.map(c => <td key={c.key} style={c.nowrap ? {...td, whiteSpace:'nowrap'} : td}>{show(r[c.key])}</td>)}
        {action && <td style={{...td, textAlign:'right', whiteSpace:'nowrap'}}>{action(r)}</td>}
      </tr>)}</tbody>
    </table>
  );
}
const TOOL_HISTORY_COLUMNS = {
  account:[{key:'when', label:'When', nowrap:true}, {key:'change', label:'Change'}, {key:'account', label:'Account'}, {key:'by', label:'By', nowrap:true}],
  number: [{key:'when', label:'When', nowrap:true}, {key:'change', label:'Change'}, {key:'account', label:'Number'}, {key:'by', label:'By', nowrap:true}],
  values: [{key:'when', label:'When', nowrap:true}, {key:'change', label:'Change'}, {key:'before', label:'Before'}, {key:'after', label:'After'}, {key:'by', label:'By', nowrap:true}],
};
// The person's own history on one page. `rowOf(entry)`: more of a row than the entry has (Notifications' settings, a line each).
function ToolHistoryTable({data, page, columns = 'account', rowOf, action}){
  const rows = (personalSettingsOf(data, mySettingsId()).history || []).filter(e => e && e.page === page)
    .map(e => ({...e, when:historyWhen(e.at), ...(rowOf ? rowOf(e) : {})}));
  return <HistoryTable columns={TOOL_HISTORY_COLUMNS[columns] || columns} rows={rows} action={action}/>;
}
/* The frame. `tabs`: [{id, label}] — the first is where the page opens; the open one stays in the
   address. → [tab, frame(actions, children)] */
function useToolsPage(tabs){
  const [tab, setTab] = useRoutedState('tab', tabs[0].id, (id) => tabs.some(t => t.id === id));
  const frame = (actions, children) => (
    // The row as tall on every tab, with or without a Connect button (its 33px + the row's 8 below).
    <SettingsPage actions={actions || null} tabsStyle={{minHeight:42}} tabs={tabs.map(t => <UtTab key={t.id} label={t.label} active={tab === t.id} onClick={()=>setTab(t.id)}/>)}>{children}</SettingsPage>
  );
  return [tab, frame];
}
const TOOL_TABS = [{id:'connections', label:'Connections'}, {id:'history', label:'History'}];

/* ── Connected accounts (Email, Meetings, Calendar) ─────────────────────────────────────
   One page shape (a ToolsPage): Connections — Connect … at the right of the tab row, opening the
   provider's connection flow; the accounts in the Contacts grid; Disconnect from the row's ⋯ menu —
   and History. */

// The signed-in person's own connections (2026-11-30: no company-wide ones) — always theirs to connect.
function ConnectedAccountsPage({title, providers, connectLabel, listKey, noun, emptyTitle, emptyText, data, setData, after}){
  const can = true;
  const [connecting, setConnecting] = React.useState(null);
  const [removing, setRemoving] = React.useState(null);
  const [bulk, setBulk] = React.useState(null);   // Bulk Actions → Disconnect: {ids, clear}
  const rows = data[listKey];
  /* Gmail, for real (gmail.jsx — with a server that connects mailboxes): whose connection this is,
     the setup steps while the server has no OAuth client, and the account being switched to real sending. */
  const gmailLive = listKey === 'emails' && GMAIL.live, gmailOwner = mySettingsId();
  const [gmailSetup, setGmailSetup] = React.useState(false);
  const [goingReal, setGoingReal] = React.useState(null);
  /* Google Calendar + Meet, for real (booking.jsx): one connection, from the Calendar list (Google
     Calendar) or the Meetings list (Google Meet) — the person's own. */
  const googleLive = (listKey === 'calendars' || listKey === 'meetings') && BOOKING.live;
  const isGoogle = (key) => (listKey === 'calendars' && key === 'google') || (listKey === 'meetings' && key === 'meet');
  const pick = (p) => gmailLive && p.key === 'gmail'
      ? GMAIL.status().then(st => !st || st.available === false ? setConnecting(p) : st.configured ? GMAIL.startConnect(gmailOwner) : setGmailSetup(true))
    : googleLive && isGoogle(p.key)
      ? BOOKING.calendarStatus().then(st => !st || st.available === false ? setConnecting(p)
          : st.configured ? BOOKING.connectCalendar(gmailOwner, {list:listKey}) : setGmailSetup('calendar'))
    : setConnecting(p);
  // Each change kept in the person's own history (ToolHistoryTable) as it's made.
  const setRow = (id, patch, change) => setData(d => ({...d, [listKey]:d[listKey].map(x => x.id === id ? {...x, ...patch} : x),
    ...(change ? {history:withToolHistory(d.history, [toolEntry(listKey, {change, account:(d[listKey].find(x => x.id === id) || {}).email})])} : {})}));
  const [tab, frame] = useToolsPage(TOOL_TABS);
  // A real account's Disconnect also ends it on the server (its tokens deleted, revoked at Google).
  const dropReal = (list) => { const real = list.filter(r => r.real); if(!real.length) return;
    if(googleLive) BOOKING.disconnectCalendar(gmailOwner).then(calendarResync);
    else Promise.all(real.map(r => GMAIL.disconnect(r.email, gmailOwner))).then(gmailResync); };
  /* Disconnect: the rows go, each kept as Disconnected. The one Google connection's row in the other
     list (Calendar ⇄ Meetings) goes with it at once, kept there too — the server's sync would only
     confirm it. */
  const twinOf = googleLive ? {calendars:['meetings', 'meet'], meetings:['calendars', 'google']}[listKey] : null;
  const drop = (list) => { dropReal(list); const ids = list.map(r => r.id), mail = (e) => String(e || '').trim().toLowerCase();
    setData(d => { const [twinKey, twinProvider] = twinOf || [];
      const twins = twinOf ? (d[twinKey] || []).filter(x => x.real && x.provider === twinProvider && list.some(r => r.real && isGoogle(r.provider) && mail(r.email) === mail(x.email))) : [];
      const gone = (r, lk) => toolEntry(lk, {change:`Disconnected ${toolProviderLabel(lk, r.provider)}`, account:r.email});
      return {...d, [listKey]:d[listKey].filter(x => !ids.includes(x.id)), ...(twins.length ? {[twinKey]:d[twinKey].filter(x => !twins.includes(x))} : {}),
        history:withToolHistory(d.history, [...twins.map(r => gone(r, twinKey)), ...list.map(r => gone(r, listKey))])}; }); };
  const realRows = gmailLive && rows.some(r => r.real);
  const cell = providerCell(providers);
  const schema = {
    noun, searchKeys:['email'], selectable:can,
    bulkActions:(ids, clear) => [{label:'Disconnect', danger:true, onClick:()=>setBulk({ids, clear})}],
    properties: realRows ? [
      {key:'email', label:'Account', width:250}, {key:'provider', label:'Provider', width:140}, {key:'status', label:'Status', width:130},
      {key:'sendReal', label:'Send Real Emails', width:190}, {key:'connected', label:'Connected', width:150},
    ] : [
      {key:'email', label:'Account', width:280}, {key:'provider', label:'Provider', width:200},
      {key:'status', label:'Status', width:150}, {key:'connected', label:'Connected', width:170},
    ],
    // Send Real Emails: on only after its confirmation; off at once.
    // A Gmail row from the old stand-in window (a typed address, never signed in at Google) says so (2026-11-30).
    renderCell: (key, r) => key === 'status' && ((gmailLive && r.provider === 'gmail') || (googleLive && isGoogle(r.provider))) && !r.real ? <span style={{color:T.red}}>Not linked to Google</span>
      : key !== 'sendReal' ? cell(key, r) : !r.real ? <span style={{color:T.attioMuted}}>—</span>
      : <span onClick={e=>e.stopPropagation()} style={{display:'inline-flex'}}><UtToggle on={!!r.sendReal} disabled={!can} onChange={(on)=> on ? setGoingReal(r) : setRow(r.id, {sendReal:false, sendRealSince:null}, 'Switched off Send Real Emails')}/></span>,
    renderActions: (r) => <RowActionsMenu items={can ? [{label:'Disconnect', danger:true, onClick:()=>setRemoving(r)}] : []}/>,
  };
  // Two tabs (ToolsPage): Connections — Connect … at the right of the tab row — and History.
  return frame(tab === 'connections' && can && (connectLabel
      ? <ConnectMenuButton label={connectLabel} providers={providers} onPick={pick}/>
      : providers.map(p => <ProviderButton key={p.key} p={p} onClick={()=>pick(p)}/>)), <>
      {tab === 'history' ? <ToolHistoryTable data={data} page={listKey}/> : <>
        {rows.length ? <RecordGrid schema={schema} rows={rows}/> : <StEmpty title={emptyTitle} description={emptyText}/>}
        {after}
      </>}
      {connecting && <ConnectAccountModal provider={connecting} onCancel={()=>setConnecting(null)}
        onConnect={({provider, email}) => {
          setData(d => ({...d, [listKey]:[...d[listKey], {id:stId(listKey), provider, email, status:'Connected', connected:stToday()}],
            history:withToolHistory(d.history, [toolEntry(listKey, {change:`Connected ${toolProviderLabel(listKey, provider)}`, account:email})])}));
          setConnecting(null);
        }}/>}
      {removing && <DisconnectModal what={removing.email} onCancel={()=>setRemoving(null)}
        onConfirm={()=>{ drop([removing]); setRemoving(null); }}/>}
      {bulk && <DisconnectModal what={bulkPlural(bulk.ids.length, noun)} onCancel={()=>setBulk(null)}
        onConfirm={()=>{ drop(rows.filter(x => bulk.ids.includes(x.id))); bulk.clear(); setBulk(null); }}/>}
      {gmailSetup && (gmailSetup === 'calendar' ? <CalendarSetupModal onCancel={()=>setGmailSetup(false)}/> : <GmailSetupModal onCancel={()=>setGmailSetup(false)}/>)}
      {goingReal && <SendRealEmailsModal account={goingReal} onCancel={()=>setGoingReal(null)}
        onConfirm={()=>{ setRow(goingReal.id, {sendReal:true, sendRealSince:new Date().toISOString()}, 'Switched on Send Real Emails'); setGoingReal(null); }}/>}
    </>);
}

const EmailSettings = (props) => <ConnectedAccountsPage {...props}
  providers={EMAIL_PROVIDERS} connectLabel="Connect Email" listKey="emails" noun="email account" emptyTitle="No email connected" emptyText="Choose your email provider to connect it."/>;
const MeetingsSettings = (props) => <ConnectedAccountsPage {...props}
  providers={MEETING_PROVIDERS} connectLabel="Connect Meeting" listKey="meetings" noun="meeting account" emptyTitle="No meeting account connected" emptyText="Choose a meeting provider to connect it."/>;
/* Office Meetings (2026-11-18) — the company's, under the person's meeting accounts: the office's
   address (a request to meet a client there carries it, no online link) and who's emailed when a
   request is approved — users (Waleed to start with) and other addresses (e.g. reception). On
   Settings → Defaults since 2026-11-26, changed with Edit Defaults. */
const officeMeetingsOf = (data) => ({address:'', notifyUserIds:((data && data.users) || []).some(u => u.id === 'waleed-bin-zaman') ? ['waleed-bin-zaman'] : [], notifyEmails:'',
  ...((data && data.officeMeetings) || {})});
// `head(actions)`: the General page's tab row, with this tab's Cancel / Save at its right.
function OfficeMeetingSettings({data, setData, head}){
  const can = defaultsCan();
  const {draft:d, set, actions} = useSettingsForm(officeMeetingsOf(data), v => setData(x => ({...x, officeMeetings:v})), (v) => emailListValid(v.notifyEmails));
  const users = (data.users || []).filter(u => u.status === 'Activated');
  return (<>
    {head(can && actions)}
    <div style={{display:'flex', flexDirection:'column', gap:16}}>
      <ReadOnlySettings on={can}>
        {/* The fields at the Settings pages' own width (StField's 310 — Mohsin 2026-11-30), as Region's and Tasks'. */}
        <div style={{display:'flex', flexDirection:'column', gap:20}}>
          <StField label="Office Address"><textarea value={d.address} onChange={e=>set({address:e.target.value})} rows={3} placeholder="e.g. 1408, Opal Tower, Burj Khalifa Blvd, Business Bay, Dubai" style={{...stInput, height:'auto', padding:'8px 12px', resize:'vertical', lineHeight:1.5}}/></StField>
          <StField label="Notify on Approval"><MultiSelectMenu value={d.notifyUserIds} options={users.map(u => ({value:u.id, label:u.name}))} placeholder="Select users" onChange={(v)=>set({notifyUserIds:v})}/></StField>
          <StField label="Other Emails"><EmailListInput label="Other emails" value={d.notifyEmails} onChange={(v)=>set({notifyEmails:v})}/></StField>
        </div>
      </ReadOnlySettings>
    </div>
  </>);
}
const CalendarSettings = (props) => <ConnectedAccountsPage {...props}
  providers={CALENDAR_PROVIDERS} connectLabel="Connect Calendar" listKey="calendars" noun="calendar" emptyTitle="No calendar connected" emptyText="Choose your calendar provider to connect it."/>;

/* ── Tools → Calls ─────────────────────────────────────────────────────────────────────── */

function ConnectNumberModal({onCancel, onAdd}){
  const [number, setNumber] = React.useState('');
  const [label, setLabel] = React.useState('');
  const ok = number.replace(/\D/g, '').length >= 7 && number.trim().startsWith('+');
  return (
    <StModal title="Connect Phone Number" primary="Connect" canSubmit={ok} onCancel={onCancel} onSubmit={()=>onAdd({number:number.trim(), label:label.trim()})}>
      <div>
        <label style={fieldLabel}>Phone Number<Req/></label>
        <input autoFocus value={number} onChange={e=>setNumber(e.target.value)} placeholder="+92 300 0000000" style={fieldInput}/>
      </div>
      <div>
        <label style={fieldLabel}>Label</label>
        <input value={label} onChange={e=>setLabel(e.target.value)} placeholder="e.g. Sales line" style={fieldInput}/>
      </div>
    </StModal>
  );
}

function CallsSettings({data, setData}){
  const can = true;   // one's own numbers (2026-11-30)
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState(null);
  const [bulk, setBulk] = React.useState(null);   // Bulk Actions → Disconnect: {ids, clear}
  const rows = data.phones;
  const schema = {
    noun:'number', searchKeys:['number', 'label'], selectable:can,
    renderCell:(key, r) => key === 'status' && r.status ? <StatusPill status={r.status} map={STATUS_PILLS}/> : undefined,
    bulkActions:(ids, clear) => [{label:'Disconnect', danger:true, onClick:()=>setBulk({ids, clear})}],
    properties:[
      {key:'number', label:'Number', width:220}, {key:'label', label:'Label', width:200},
      {key:'status', label:'Status', width:150}, {key:'added', label:'Connected', width:170},
    ],
    renderActions: (r) => <RowActionsMenu items={can ? [{label:'Disconnect', danger:true, onClick:()=>setRemoving(r)}] : []}/>,
  };
  // As the other Tools pages (ToolsPage): Connections | History, each change kept as it's made.
  const [tab, frame] = useToolsPage(TOOL_TABS);
  const numberOf = (r) => [r.number, r.label].filter(Boolean).join(' · ');
  const drop = (ids) => setData(d => ({...d, phones:d.phones.filter(x => !ids.includes(x.id)),
    history:withToolHistory(d.history, d.phones.filter(x => ids.includes(x.id)).map(r => toolEntry('phones', {change:'Disconnected phone number', account:numberOf(r)})))}));
  return frame(tab === 'connections' && can && <ProviderButton icon="call" label="Connect Phone Number" onClick={()=>setAdding(true)}/>, <>
      {tab === 'history' ? <ToolHistoryTable data={data} page="phones" columns="number"/>
        : rows.length ? <RecordGrid schema={schema} rows={rows}/> : <StEmpty title="No phone number connected" description="Connect your number to make and log calls from the CRM."/>}
      {adding && <ConnectNumberModal onCancel={()=>setAdding(false)}
        onAdd={({number, label}) => { setData(d => ({...d, phones:[...d.phones, {id:stId('phone'), number, label, status:'Connected', added:stToday()}],
          history:withToolHistory(d.history, [toolEntry('phones', {change:'Connected phone number', account:numberOf({number, label})})])})); setAdding(false); }}/>}
      {removing && <DisconnectModal what={removing.number} onCancel={()=>setRemoving(null)}
        onConfirm={()=>{ drop([removing.id]); setRemoving(null); }}/>}
      {bulk && <DisconnectModal what={bulkPlural(bulk.ids.length, 'number')} onCancel={()=>setBulk(null)}
        onConfirm={()=>{ drop(bulk.ids); bulk.clear(); setBulk(null); }}/>}
    </>);
}

/* ── Forms (Tasks, Defaults): Cancel / Save in the page header ──────────────────────────── */

// `valid(draft)`: whether the draft can be saved (Save stays disabled while it can't).
function useSettingsForm(value, onSave, valid){
  const [draft, setDraft] = React.useState(value);
  const dirty = JSON.stringify(draft) !== JSON.stringify(value);
  const set = (p) => setDraft(d => ({...d, ...p}));
  const actions = <>
    {dirty && <StSecondary label="Cancel" onClick={()=>setDraft(value)}/>}
    <StCta label="Save" disabled={!dirty || (valid && !valid(draft))} onClick={()=>onSave(draft)}/>
  </>;
  return {draft, set, actions};
}

/* ── Task pipelines (Settings → Tasks) ── each pipeline's name; the default "General" one comes
   first. Every pipeline has the same statuses — In Progress, Completed, and Overdue (worked out:
   past its due date and not completed) — the Tasks board's and a record's Tasks tab's. A pipeline
   can be deleted once no task uses it (never the default). */
// Add / Edit a task pipeline: a side panel, as Add Pipeline (its label beside the field).
function TaskPipelineModal({initial, onCancel, onSave}){
  const [name, setName] = React.useState(initial ? initial.name : '');
  const ok = !!name.trim();
  const save = () => ok && onSave({name:name.trim(), stages:TASK_PIPELINE_STAGES()}, {});
  return (
    <CreatePanelFrame title={initial ? 'Edit Pipeline' : 'Add Pipeline'} onClose={onCancel} zIndex={110} actions={<>
      <StSecondary label="Cancel" onClick={onCancel}/>
      <StCta label={initial ? 'Save Changes' : 'Add Pipeline'} disabled={!ok} onClick={save}/>
    </>}>
      <div style={{display:'flex', flexDirection:'column', gap:16}}>
        <Field label="Pipeline Name" wide required><input autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Document collection" style={fieldInput}/></Field>
        <Field label="Statuses" wide><div style={{paddingTop:7}}><TaskStatesLine/></div></Field>
      </div>
    </CreatePanelFrame>
  );
}
// The statuses as the section shows them (Overdue automatic).
function TaskStatesLine(){
  return (
    <div style={{display:'flex', flexWrap:'wrap', alignItems:'center', gap:6}}>
      {TASK_STATES.map((st, i) => (
        <React.Fragment key={st.key}>
          {i > 0 && <Icon name="arrowLeft" size={11} color={T.gray400} style={{transform:'rotate(180deg)'}}/>}
          <span style={{fontSize:12.5, color: st.key === 'overdue' ? T.red : T.attioText, padding:'2px 8px', borderRadius:6, border:`1px solid ${T.attioLine}`}}>{st.label}{st.key === 'overdue' ? ' · automatic' : ''}</span>
        </React.Fragment>
      ))}
    </div>
  );
}
function TaskPipelinesSection({data, setData}){
  const hub = useRecordHub();
  const pipelines = taskPipelinesOf(data);
  const [form, setForm] = React.useState(null);       // {id?}
  const [deleting, setDeleting] = React.useState(null);
  const tasks = hub ? hubActivities(hub, 'task') : [];
  const total = (pid) => tasks.filter(e => taskPipelineIdOf(e.act) === pid).length;
  const setPipelines = (fn) => setData(d => ({...d, taskPipelines:fn(taskPipelinesOf(d))}));
  const save = (vals, removed) => {
    const id = form.id || `tp-${Date.now().toString(36)}`;
    setPipelines(ps => form.id ? ps.map(p => p.id === id ? {...p, ...vals} : p) : [...ps, {id, ...vals}]);
    // Tasks in removed stages move to the stage chosen for them.
    tasks.filter(e => taskPipelineIdOf(e.act) === id && removed[e.act.status]).forEach(e => hub.update(e.object, e.recordId, e.act.id, {status:removed[e.act.status], pipelineId:id}));
    setForm(null);
  };
  const editing = form && form.id ? pipelines.find(p => p.id === form.id) : null;
  return (
    <div style={{display:'flex', flexDirection:'column', gap:12, marginTop:32, paddingTop:24, borderTop:`1px solid ${T.border}`}}>
      <div style={{display:'flex', alignItems:'center', gap:12}}>
        <div style={{flex:1, fontSize:14, fontWeight:600, color:T.attioText}}>Task Pipelines</div>
        <StCta icon="plus" label="Add Pipeline" onClick={()=>setForm({})}/>
      </div>
      {pipelines.map(p => (
        <div key={p.id} style={{border:`1px solid ${T.attioLine}`, borderRadius:10, padding:'12px 14px', display:'flex', alignItems:'center', gap:12}}>
          <div style={{flex:1, minWidth:0}}>
            <div style={{display:'flex', alignItems:'center', gap:8}}>
              <span style={{fontSize:13.5, fontWeight:600, color:T.attioText}}>{p.name}</span>
              {p.isDefault && <span style={{fontSize:11.5, fontWeight:500, padding:'1px 8px', borderRadius:9999, background:T.headerBg, color:T.gray600}}>Default</span>}
              <span style={{fontSize:12, color:T.attioMuted}}>{plural(total(p.id), 'task')}</span>
            </div>
            <div style={{marginTop:6}}><TaskStatesLine/></div>
          </div>
          {/* Its actions in the row ⋯, as every Settings list (a pipeline with tasks can't be deleted). */}
          <RowActionsMenu title="Pipeline Actions" items={[{label:'Edit Pipeline', onClick:()=>setForm({id:p.id})},
            ...(p.isDefault ? [] : [{label:'Delete Pipeline', danger:!total(p.id), disabled:total(p.id) > 0, onClick:()=>!total(p.id) && setDeleting(p)}])]}/>
        </div>
      ))}
      {form && <TaskPipelineModal initial={editing} onCancel={()=>setForm(null)} onSave={save}/>}
      {deleting && <StModal title="Delete Pipeline" primary="Delete Pipeline" danger onCancel={()=>setDeleting(null)}
        onSubmit={()=>{ setPipelines(ps => ps.filter(p => p.id !== deleting.id)); setDeleting(null); }}>
        <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{deleting.name} will be deleted. This can't be undone.</div>
      </StModal>}
    </div>
  );
}

/* Without the page's permission (Tools Settings → Tasks; Company Defaults) the settings show but
   can't be changed: the fields are disabled and there's nothing to save. */
const ReadOnlySettings = ({on, children}) => on ? children
  : <fieldset disabled style={{border:'none', padding:0, margin:0, minWidth:0}}>{children}</fieldset>;
/* The company's task defaults (Settings → Defaults since 2026-11-26): they prefill a new task's due
   date, time and reminder; Edit Defaults changes them. */
function TaskDefaultsSection({data, setData, head}){
  const can = defaultsCan();
  const {draft:d, set, actions} = useSettingsForm(companyTaskDefaults(data), v => setData(x => ({...x, taskDefaults:v})));
  return (<>
    {head(can && actions)}
    <div style={{display:'flex', flexDirection:'column', gap:16}}>
      <ReadOnlySettings on={can}>
      <div style={{display:'flex', flexDirection:'column', gap:20}}>
        <StField label="Default Due Date" required><StSelect value={d.dueDate} options={TASK_DUE_DATES} onChange={v=>set({dueDate:v})}/></StField>
        <StField label="Default Due Time" required>
          <TimeField required value={d.dueTime} onChange={v=>set({dueTime:v})} ariaLabel="Default due time" inputStyle={stInput}/>
        </StField>
        <StField label="Default Reminder" required><StSelect value={d.reminder} options={TASK_REMINDERS} onChange={v=>set({reminder:v})}/></StField>
        {d.reminder === 'custom' && (
          <div style={{display:'flex', alignItems:'center', gap:8, width:310, marginTop:-8}}>
            <input type="number" min={1} value={d.customAmount} aria-label="Reminder amount"
              onChange={e=>{ const n = Math.round(Number(e.target.value)); if(n >= 1) set({customAmount:n}); }}
              style={{...stInput, width:80}}/>
            <div style={{flex:1}}><StSelect value={d.customUnit} options={REMINDER_UNITS} onChange={v=>set({customUnit:v})}/></div>
            <span style={{...stTextB, flexShrink:0}}>before</span>
          </div>
        )}
      </div>
      {/* Task pipelines are fixed for now (2026-11-17: Not Started, In Progress, On Hold, Overdue,
          Completed) — the pipelines section isn't shown; TaskPipelinesSection is kept for later. */}
      </ReadOnlySettings>
    </div>
  </>);
}

/* General (Settings → General, 2026-11-30, Mohsin; it was Defaults): four tabs, as Brand's — Region
   (Time Zone, Language, Working Days — the weekdays a Calls target counts, 2026-12-21), Currency (the default currency, Multi-currency, Exchange Rates), Tasks (the
   task defaults) and Office Location (the office's address and who's told a client is coming). Each
   tab's Cancel / Save sits at the right of the tab row; Region and Currency share one form. */
const GENERAL_TABS = [{id:'region', label:'Region', icon:'clock'}, {id:'currency', label:'Currency', icon:'coins'}, {id:'tasks', label:'Tasks', icon:'tasks'}, {id:'office', label:'Office Location', icon:'home'}];
/* Currency: the default for every amount (any amount can be in another); totals are in it.
   Exchange Rates: what one unit of each other currency is worth in the default one — totals
   convert at these. They start at sample rates; changing the default currency restates them in
   the new one. */
const ratesOf = (d) => ({...sampleRatesIn(d.currency), ...(d.rates || {})});
function DefaultsSettings({data, setData}){
  // Edit Defaults: everything but the rates; Edit Exchange Rates: the rates (2026-11-26).
  const can = defaultsCan(), canRates = ratesCan();
  const ratesOk = (x) => CURRENCY_LIST.every(c => c.code === x.currency || Number(ratesOf(x)[c.code]) > 0) && workingDaysOf(x).length > 0;
  const {draft:d, set, actions} = useSettingsForm(data.defaults, v => setData(x => { const rates = Object.fromEntries(Object.entries(ratesOf(v)).map(([k, r]) => [k, Number(r)]));
    return {...x, defaults: can ? {...v, rates: canRates || v.currency !== x.defaults.currency ? rates : x.defaults.rates} : {...x.defaults, rates}}; }), ratesOk);
  const rates = ratesOf(d);
  const setCurrency = (cur) => { if(cur === d.currency) return; const per = Number(rates[cur]) || 1;
    set({currency:cur, rates:Object.fromEntries(CURRENCY_LIST.map(c => [c.code, c.code === cur ? 1 : Number(((Number(rates[c.code]) || 0) / per).toPrecision(6))]))}); };
  const [tab, setTab] = useRoutedState('tab', 'region', (id) => GENERAL_TABS.some(t => t.id === id));   // in the address (router.jsx): ?tab=currency …
  // The tab row, the open tab's Cancel / Save at its right.
  const head = (acts) => (
    <SettingsTabsRow right={acts} style={{marginBottom:20}}>
      {GENERAL_TABS.map(t => <UtTab key={t.id} icon={t.icon} label={t.label} active={tab === t.id} onClick={()=>setTab(t.id)}/>)}
    </SettingsTabsRow>
  );
  if(tab === 'tasks') return <SettingsPage><TaskDefaultsSection data={data} setData={setData} head={head}/></SettingsPage>;
  if(tab === 'office') return <SettingsPage><OfficeMeetingSettings data={data} setData={setData} head={head}/></SettingsPage>;
  return (
    <SettingsPage>
      {head((can || canRates) && actions)}
      {tab === 'region' && <ReadOnlySettings on={can}>
      <div style={{display:'flex', flexDirection:'column', gap:20}}>
        <StField label="Time Zone" required><StSelect value={d.timeZone} options={TIME_ZONES} onChange={v=>set({timeZone:v})}/></StField>
        <StField label="Language" required><StSelect value={d.language} options={LANGUAGES} onChange={v=>set({language:v})}/></StField>
        {/* Working Days (2026-12-21, Mohsin; goals.jsx workingDaysOf): the weekdays a Calls target counts — at least one. */}
        <StField label="Working Days" required width="auto">
          <div role="group" aria-label="Working days" style={{display:'flex', flexWrap:'wrap', gap:'10px 20px'}}>
            {WEEK_DAYS.map(day => { const days = workingDaysOf(d), on = days.includes(day.id);
              const toggle = () => can && set({workingDays:WEEK_DAYS.filter(x => x.id === day.id ? !on : days.includes(x.id)).map(x => x.id)});
              return <span key={day.id} role="checkbox" aria-checked={on} onClick={toggle} style={{display:'flex', alignItems:'center', gap:8, fontSize:14, color:T.attioText, cursor: can ? 'pointer' : 'default'}}>
                <RowCheckbox checked={on} onChange={toggle}/>{day.label}</span>; })}
          </div>
        </StField>
      </div>
      </ReadOnlySettings>}
      {tab === 'currency' && <ReadOnlySettings on={can}>
      <div style={{display:'flex', flexDirection:'column', gap:20}}>
        <StField label="Currency" required><StSelect value={d.currency} options={currencyOptions()} onChange={setCurrency}/></StField>
        {/* Multi-currency (2026-11-26): off — new quotes and payment plans take the default currency only; what's saved keeps its own. */}
        <div style={{display:'flex', alignItems:'center', gap:12, width:310}}>
          <span style={{flex:1, fontSize:14, fontWeight:500, color:T.black}}>Multi-currency</span>
          <UtToggle on={d.multiCurrency !== false} disabled={!can} onChange={(on)=>set({multiCurrency:on})}/>
        </div>
      </div>
      </ReadOnlySettings>}
      {tab === 'currency' && <ReadOnlySettings on={canRates}>
      <div style={{display:'flex', flexDirection:'column', gap:12, marginTop:32, paddingTop:24, borderTop:`1px solid ${T.border}`}}>
        <div style={{fontSize:14, fontWeight:600, color:T.attioText}}>Exchange Rates<Req/></div>
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(230px, 1fr))', gap:'10px 24px'}}>
          {CURRENCY_LIST.filter(c => c.code !== d.currency).map(c => { const bad = !(Number(rates[c.code]) > 0);
            return (
              <label key={c.code} style={{display:'flex', alignItems:'center', gap:8, ...stTextB, color:T.attioText}}>
                <span style={{width:58, flexShrink:0, whiteSpace:'nowrap'}}>1 {c.code} =</span>
                <input type="number" min="0" step="any" value={rates[c.code]} aria-label={`${c.code} in ${d.currency}`}
                  onChange={e=>set({rates:{...rates, [c.code]:e.target.value}})}
                  style={{...stInput, height:30, flex:1, minWidth:0, ...(bad ? {border:`1px solid ${T.red}`} : {})}}/>
                <span style={{width:32, flexShrink:0, color:T.gray600}}>{d.currency}</span>
              </label>
            ); })}
        </div>
      </div>
      </ReadOnlySettings>}
    </SettingsPage>
  );
}

/* ── Router ────────────────────────────────────────────────────────────────────────────── */

const SETTINGS_PAGES = {
  // Tools: the signed-in person's own connections (2026-11-30); Booking Link (booking.jsx) and Notifications (notifications.jsx) add themselves.
  'settings.email':      personalPage(EmailSettings),
  'settings.calls':      personalPage(CallsSettings),
  'settings.meetings':   personalPage(MeetingsSettings),
  'settings.calendar':   personalPage(CalendarSettings),
  'settings.defaults':   DefaultsSettings,
  'settings.usersTeams': UsersTeamsSettings,
  'settings.layouts':    LayoutSettingsPage,   // Layout Settings (2026-12-21 — layouts.jsx; Navigation is its first tab)
  'settings.objects':    ObjectsSettings,
  'settings.properties': PropertiesSettings,
  'settings.pipelines':  PipelinesSettings,
  // Customer Profile: the forms of what we collect about customers (customerProfile.jsx).
  'settings.customerProfile': ProfileFormsSettings,
};

// `records`: record data a Settings page reads (Pipelines counts each stage's deals); `nav` /
// `setNav`: the CRM navigation (Navigation).
// `onWorkflowOpen(open)`: a workflow opened or closed (Pipelines) — App collapses the Settings menu meanwhile.
// `target` / `onTargetDone`: an entity picked in Quick Search — the page opens it, then clears it.
// `updateRecords(objectId, fn)`: a settings change that reaches the records (a property's values, a link removed).
// `branchNav` / `setBranchNav`: the branch's navigation (Settings → Navigation — everyone's own starts from it).
function CrmSettingsPage({pageId, data, setData, navigate, records, updateRecords, nav, setNav, branchNav, setBranchNav, onWorkflowOpen, target, onTargetDone}){
  const Page = SETTINGS_PAGES[pageId];
  // A page the person may not open (Edit Permissions — nav.jsx settingsPageCan): nothing.
  if(!Page || !settingsPageCan(pageId)) return <EmptyCrmCanvas activeId={pageId}/>;
  return <Page key={pageId} data={data} setData={setData} navigate={navigate} records={records} updateRecords={updateRecords} nav={nav} setNav={setNav} branchNav={branchNav} setBranchNav={setBranchNav} onWorkflowOpen={onWorkflowOpen}
    target={target && target.page === pageId ? target : null} onTargetDone={onTargetDone}/>;
}

Object.assign(window, {openSettingsPage, companyTaskDefaults, officeMeetingsOf, TIME_ZONES, applyTimeZone, myTimeZone, chooseTimeZone, taskDueDefaults, personalSettingsOf, SearchableSelect, SETTINGS_PAGES, CrmSettingsPage, DEFAULT_SETTINGS_DATA, SettingsPage, SettingsTabsRow, StCta, StSecondary, StTextAction,
  StField, StSelect, StRadioCard, StModal, stTextB, stControl,
  useToolsPage, ToolHistoryTable, HistoryTable, toolEntry, withToolHistory, withPersonalHistory, toolProviderLabel, historyWhen});
