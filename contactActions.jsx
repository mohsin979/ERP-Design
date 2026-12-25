/* HOF Pulse ERP — Contact record actions, shared by the Contacts Table and Board.

   One menu, one form and one copy helper, so the table row and the board card can't drift
   apart: both call ContactActionsMenu with the same callbacks, and add/edit both go through
   ContactFormModal.
    While an email or phone is typed, SameValueHint names the record that already has it (2026-12-23). */

/* ── Copy ───────────────────────────────────────────────────────────────────────────────── */

/* The async Clipboard API needs a secure context and focus; the textarea fallback covers a
   plain-http localhost preview and older browsers. */
function copyText(text){
  if(navigator.clipboard && window.isSecureContext){
    return navigator.clipboard.writeText(text).then(()=>true, ()=>fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}
function fallbackCopy(text){
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch(e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}

/* "Copy contact" = name, phone number and email, one per line, in that order. Missing values
   are skipped rather than copied as blank lines. */
const contactCopyText = (c) => [c.name, c.phone, c.email].filter(Boolean).join('\n');

/* Brief confirmation after a copy — the only feedback the action has, since nothing on screen
   changes when the clipboard does. */
/* `action`: an optional link after the message ({label, onClick}), e.g. Open deal. Every toast
   stays TOAST_MS (one with an action TOAST_ACTION_MS, time to reach it). */
// One with Undo (2026-12-23) stays TOAST_UNDO_MS.
const TOAST_MS = 2500, TOAST_ACTION_MS = 5000, TOAST_UNDO_MS = 8000;
/* Motion (2026-12-04): a toast rises and fades in (200 ms) and fades away as it goes. */
function CopyToast({message, action}){
  const box = React.useRef(null);
  useCloseGhost(box, !!message, [{opacity:1}, {opacity:0}], 160);
  if(!message) return null;
  return (
    <div style={{position:'fixed', left:'50%', bottom:28, transform:'translateX(-50%)', zIndex:120, pointerEvents: action ? 'auto' : 'none'}}>
    <div ref={box} key={message} className="hof-rise-in" style={{
      background:T.attioText, color:'#fff', fontSize:12.5, padding:'8px 14px', borderRadius:8,
      boxShadow:'0 8px 20px rgba(16,24,40,.2)', zIndex:120,
      display:'flex', alignItems:'center', gap:12,
    }}>{message}
      {action && <button onClick={action.onClick} style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontSize:12.5, fontWeight:600, color:'#fff', textDecoration:'underline', textUnderlineOffset:2, fontFamily:'inherit'}}>{action.label}</button>}
    </div>
    </div>
  );
}

/* ── Menu ───────────────────────────────────────────────────────────────────────────────── */

const MENU_W = 196;

/* Rendered position:fixed from the trigger's rect instead of MenuShell's absolute placement:
   both hosts are scroll containers (the grid body, each board column), and an absolute menu
   inside them is clipped at their edge — the bottom rows' menus would be cut off. It flips
   above the trigger when there isn't room below, and closes on scroll since a fixed menu
   would otherwise float away from its row. */
/* The record ⋯ menu, one pattern for Contacts, Deals and Customers: groups of actions set
   apart by dividers — activity actions, related records, the record itself and copying, View
   settings (only where the menu opens from the record), then Delete. `groups`: arrays of
   {label, onClick, danger?, disabled?, icon?}; empty groups and falsy items are left out. */
function RecordActionsMenu({title, groups, visible = true}){
  const gs = groups.map(g => g.filter(Boolean)).filter(g => g.length);
  const height = gs.reduce((n, g) => n + g.length, 0) * 34 + (gs.length - 1) * 9 + 12;
  return (
    <ActionsMenu title={title} width={MENU_W} height={height} visible={visible}>
      {(close) => gs.map((g, i) => (
        <React.Fragment key={i}>
          {i > 0 && <div style={{height:1, background:T.border, margin:'4px 2px'}}/>}
          {g.map(it => <MenuItem key={it.label} icon={it.icon} label={it.label} danger={it.danger} disabled={it.disabled}
            onClick={(e)=>{ e && e.stopPropagation(); close(); it.onClick(); }}/>)}
        </React.Fragment>
      ))}
    </ActionsMenu>
  );
}
/* Copy a value, confirmed by the toast (`onCopied`); nothing to copy says so. */
const copyAction = (text, label, onCopied) => () => {
  if(!text){ onCopied && onCopied(`No ${label} to copy`); return; }
  copyText(text).then(ok => onCopied && onCopied(ok ? `${label[0].toUpperCase()+label.slice(1)} copied` : 'Copy failed'));
};
const viewSettingsItem = (onViewSettings) => onViewSettings && {label:'Side Panel Settings', icon:<Icon name="settingsGear" size={13} color={T.gray600}/>, onClick:onViewSettings};

/* ── The record ⋯ menu ── one structure for Contacts, Deals and Customers, named for the record:
     Tools          Call, Email, Meeting, Task, Note, File, Quote (by tool permission)
     Create         Create Deal, Create Customer (only where the Object can create them and the link's
                    type lets the record take another — quickActionAvailable), then Create
                    Referral Lead (a lead's and a customer's) / Create Referral Deal (a deal's) —
                    2026-11-23, a menu item only (not a quick action), for whoever may create that
                    record type (recordCreateCan); `onCreateReferral` opens its form; then Go to
                    <Type> for each type the record has linked records of (goToLinked, 2026-11-27)
     Record         Copy Email, Edit <Record>, Edit <Record> Owner, Copy Phone Number, Copy <Record>,
                    Split <Record> (a record others were merged into, with the Merge permission — merge.jsx)
     Layout Settings  (only where the menu opens from the record)
     Delete         Delete <Record>
   `onTool(key)`: what a tool does is the Object's (the record's tab, its form, the call window…).
   `email` / `phone`: what Copy Email / Copy Phone Number copy (a deal's are its contact's). */
const RECORD_TOOLS = [['call', 'Call'], ['email', 'Email'], ['meeting', 'Meeting'], ['task', 'Task'], ['note', 'Note'], ['file', 'File'], ['quote', 'Quote']];
// May the signed-in person create records of this type (Records → Create)? No permissions set up: allowed.
const recordCreateCan = (object) => { if(!ACCESS.user || !ACCESS.perms) return true; const p = ACCESS.perms[object]; return !!(p && p.enabled && p.create && p.create.on); };
// What a record's referral is: a deal's, a deal; a lead's and a customer's, a lead.
const referralTypeOf = (object) => object === 'deals' ? 'deals' : 'contacts';
const createReferralLabel = (object) => `Create Referral ${typeSingular(referralTypeOf(object), referralTypeOf(object) === 'deals' ? 'Deal' : 'Lead')}`;
function StandardRecordMenu({object, record, noun, email, phone, copyText:copied, onTool, onCreateDeal, createDealDisabled, onCreateCustomer, onGoToDeal, onCreateReferral,
                             onEdit, onOwner, onDelete, onCopied, onViewSettings, visible = true}){
  const hub = useRecordHub();
  const [splitting, setSplitting] = React.useState(null);   // the merge being split
  const merged = record && recordCan(object, record, 'merge') ? mergeSplitEntry(hub, object, record.id) : null;
  return (<>
    <RecordActionsMenu title={`${noun} actions`} visible={visible} groups={[
      onTool ? RECORD_TOOLS.filter(([k]) => canAdd(object, record, k)).map(([k, label]) => ({label, onClick:()=>onTool(k)})) : [],
      /* What a person may do with this record decides what the menu offers (2026-12-01, the permissions audit —
         the items showed for everyone and Delete went through unchecked): Create Deal / Customer —
         Create Associated Record covering this record (quickActionAvailable — decision 1); Edit — Edit on this record; Delete — Delete on it. */
      [onCreateDeal && workspaceHasType('deals') && quickActionAvailable(object, 'createDeal', record) && {label:quickActionLabel(object, 'createDeal'), disabled:!!createDealDisabled, onClick:onCreateDeal},
       onCreateCustomer && workspaceHasType('customers') && quickActionAvailable(object, 'createCustomer', record) && {label:quickActionLabel(object, 'createCustomer'), onClick:onCreateCustomer},
       onCreateReferral && workspaceHasType(referralTypeOf(object)) && recordCreateCan(referralTypeOf(object)) && {label:createReferralLabel(object), onClick:onCreateReferral},
       // Go to <Type> for each linked type the record has (2026-11-27; `onGoToDeal` is no longer needed).
       ...RECORD_OBJECTS.filter(t => t !== object && workspaceHasType(t) && quickActionAvailable(object, GO_TO_KEY[t], record))
         .map(t => ({label:quickActionLabel(object, GO_TO_KEY[t]), onClick:()=>goToLinked(object, record, t)}))],
      [{label:'Copy Email', onClick:copyAction(email, 'email', onCopied)},
       onEdit && (!record || recordCan(object, record, 'edit')) && {label:`Edit ${noun}`, onClick:onEdit},
       onOwner && (!record || ownerChangeCan(object, record)) && {label:`Edit ${noun} Owner`, onClick:onOwner},   // Administrative → Assign <Record> Owner (2026-12-01)
       {label:'Copy Phone Number', onClick:copyAction(phone, 'phone number', onCopied)},
       {label:`Copy ${noun}`, onClick:copyAction(copied, noun.toLowerCase(), onCopied)},
       merged && {label:`Split ${noun}`, onClick:()=>setSplitting(merged)}],
      [viewSettingsItem(onViewSettings)],
      [onDelete && (!record || recordCan(object, record, 'delete')) && {label:`Delete ${noun}`, danger:true, onClick:onDelete}],
    ]}/>
    {splitting && <SplitRecordPanel object={object} entry={splitting} onClose={()=>setSplitting(null)}/>}
  </>);
}
function ContactActionsMenu({contact, onEdit, onDelete, onCopied, onTool, onOwner, onCreateRecord, onCreateReferral, onViewSettings, visible=true}){
  return (
    <StandardRecordMenu object="contacts" record={contact} noun={typeSingular('contacts', 'Lead')} email={contact.email} phone={contact.phone} copyText={contactCopyText(contact)}
      onTool={onTool && ((k) => onTool(k, contact))}
      onCreateDeal={onCreateRecord && (() => onCreateRecord('Create deal', contact))}
      onCreateCustomer={onCreateRecord && (() => onCreateRecord('Create customer', contact))}
      onCreateReferral={onCreateReferral && (() => onCreateReferral(contact))}
      onEdit={onEdit && (() => onEdit(contact))} onOwner={onOwner && (() => onOwner(contact))}
      onDelete={onDelete && (() => onDelete(contact))} onCopied={onCopied} onViewSettings={onViewSettings} visible={visible}/>
  );
}

/* ── Quick actions ── one set for Contacts, Deals and Customers, named as in the ⋯ menu: the tools,
   then the owner, then what the Object creates (Create Deal, Create Customer) or opens (a deal's
   Go to Contact). Which ones a card or panel shows, and their order, are set in Card Settings /
   Layout Settings. `runQuickAction` sends each to the same handler its menu item uses. */
const QUICK_ACTION_DEFS = {
  call:{label:'Call', icon:'call'}, email:{label:'Email', icon:'envelope'}, meeting:{label:'Meeting', icon:'calendar'},
  task:{label:'Task', icon:'tasks'}, note:{label:'Note', icon:'notepad'}, file:{label:'File', icon:'folder'}, quote:{label:'Quote', icon:'quote'},
  owner:{label:(noun) => `Edit ${noun} Owner`, icon:'userSwitch'},
  // Named by the workspace's record types (HOF Partners: Create Lead, Go to Lead).
  createDeal:{get label(){ return `Create ${typeSingular('deals', 'Deal')}`; }, icon:'deals', needs:'deals'},
  createCustomer:{get label(){ return `Create ${typeSingular('customers', 'Customer')}`; }, icon:'customers', needs:'customers'},
  goToContact:{get label(){ return `Go to ${typeSingular('contacts', 'Lead')}`; }, icon:'contacts', needs:'contacts'},
  // Go to Deal / Customer: shown once the record has one; switched on as Create Deal / Customer is (it takes its place once the limit is reached).
  goToDeal:{get label(){ return `Go to ${typeSingular('deals', 'Deal')}`; }, icon:'deals', inherits:'createDeal', needs:'deals'},
  goToCustomer:{get label(){ return `Go to ${typeSingular('customers', 'Customer')}`; }, icon:'customers', inherits:'createCustomer', needs:'customers'},
};
const QUICK_TOOL_KEYS = ['call', 'email', 'meeting', 'task', 'note', 'file', 'quote'];
/* Go to and Create, every record type alike (2026-11-27): each record has Go to <Type> for every
   linked type it has records of (one opens it; several, a menu of them — goToLinked), and Create Deal
   / Create Customer while the link's type lets it take another (dataModel.jsx canLink) — in its
   quick actions and its ⋯ menu. Leads have no Create Lead (a deal makes its lead on its forms). */
const OBJECT_QUICK_ACTIONS = {
  contacts:  [...QUICK_TOOL_KEYS, 'owner', 'createDeal', 'createCustomer', 'goToDeal', 'goToCustomer'],
  deals:     [...QUICK_TOOL_KEYS, 'owner', 'goToContact', 'createCustomer', 'goToCustomer'],
  customers: [...QUICK_TOOL_KEYS, 'owner', 'createDeal', 'goToDeal', 'goToContact'],
};
const GO_TO_KEY = {contacts:'goToContact', deals:'goToDeal', customers:'goToCustomer'};
const CREATE_KEY = {deals:'createDeal', customers:'createCustomer'};
/* The records as the engine has them now (workflowEngine.jsx WF_LIVE.records), by type and id —
   what a record's links are read from (a list row may not carry its link fields). */
let QUICK_LINK_CACHE = {src:null, by:{contacts:[], deals:[], customers:[]}, ids:new Map()};
const quickLinkRecords = () => {
  const src = (typeof WF_LIVE !== 'undefined' && WF_LIVE && WF_LIVE.records) || [];
  if(QUICK_LINK_CACHE.src !== src){
    const by = {contacts:[], deals:[], customers:[]}, ids = new Map();
    src.forEach(r => { const o = recordObjectOf(r.id); if(by[o]){ by[o].push(r); ids.set(`${o}|${r.id}`, r); } });
    QUICK_LINK_CACHE = {src, by, ids};
  }
  return QUICK_LINK_CACHE;
};
const liveLinkRecord = (object, record) => (record && quickLinkRecords().ids.get(`${object}|${record.id}`)) || record;
// A record's linked records of one type, and whether it may take one more (a new one).
const linkedRecordsOf = (object, record, type) => record ? linkedOf(quickLinkRecords().by, object, liveLinkRecord(object, record), type) : [];
// …those the person may see (Records → View): what Go to offers. The link rules above count them all.
const seenLinkedOf = (object, record, type) => linkedRecordsOf(object, record, type).filter(r => recordSeen(type, r.id));
const canCreateLinked = (object, record, type) => !record || canLink(quickLinkRecords().by, object, liveLinkRecord(object, record), type, NEW_RECORD);
/* Go to <Type>: one linked record opens on its page; several, a menu of them where the click was
   (recordHub.jsx GoToMenuHost). */
const goToLinked = (object, record, type) => { const list = seenLinkedOf(object, record, type); if(!list.length) return;
  window.dispatchEvent(new CustomEvent('hof-go-to', {detail:{object:type, records:list.map(r => ({id:r.id, name:r.name}))}})); };
// Kept for the customer's own checks (customers.jsx): the same rules.
const customerHasDeal = (c) => linkedRecordsOf('customers', c, 'deals').length > 0;
const customerTakesDeal = (c) => !!c && canCreateLinked('customers', c, 'deals');
const quickActionAvailable = (object, key, record) => {
  if(!record) return true;
  if(key === 'owner') return ownerChangeCan(object, record);   // Administrative → Assign <Record> Owner (2026-12-01)
  const go = Object.keys(GO_TO_KEY).find(t => GO_TO_KEY[t] === key), make = Object.keys(CREATE_KEY).find(t => CREATE_KEY[t] === key);
  if(go) return go !== object && seenLinkedOf(object, record, go).length > 0;
  // Create Deal / Customer: Create Associated Record on this record (decision 1) — and a record type they have at all (not switched off for them).
  if(make) return make !== object && associatedCreateCan(object, record) && recordTypeCan(make) && canCreateLinked(object, record, make);
  return true;
};
const OBJECT_NOUNS = {get contacts(){ return typeSingular('contacts', 'Lead'); }, get deals(){ return typeSingular('deals', 'Deal'); }, get customers(){ return typeSingular('customers', 'Customer'); }};
// The Object's quick actions in the open workspace: none that goes to or creates a record type it doesn't have.
const objectQuickActions = (object) => (OBJECT_QUICK_ACTIONS[object] || []).filter(k => !(QUICK_ACTION_DEFS[k] || {}).needs || workspaceHasType(QUICK_ACTION_DEFS[k].needs));
const quickActionLabel = (object, key) => { const d = QUICK_ACTION_DEFS[key]; return !d ? key : typeof d.label === 'function' ? d.label(OBJECT_NOUNS[object]) : d.label; };
/* The name under a side panel's quick action icon (2026-11-18): just what it is — Call,
   Email, Task, Note, Owner, Contact, Deal — and "Create …" only where it creates a deal or customer. */
const QUICK_SHORT = {owner:'Owner', get goToContact(){ return typeSingular('contacts', 'Lead'); }, get goToDeal(){ return typeSingular('deals', 'Deal'); }, get goToCustomer(){ return typeSingular('customers', 'Customer'); }};
const quickActionShort = (object, key) => QUICK_SHORT[key] || quickActionLabel(object, key);
const quickActionLabels = (object) => Object.fromEntries(objectQuickActions(object).map(k => [k, quickActionLabel(object, k)]));
// Saved before Quote replaced Send Quote.
const QUICK_ACTION_RENAMES = {sendQuote:'quote'};
const DEFAULT_QUICK_ON = ['call', 'email', 'task', 'note'];
/* The Object's quick actions in the saved order ({key, enabled}): renamed ones mapped, unknown ones
   dropped, new ones added at the end — switched on only for a fresh list (`enabled` defaults). */
const normalizeQuickActions = (list, object, enabledByDefault = DEFAULT_QUICK_ON) => {
  const keys = objectQuickActions(object), out = [];
  (list || []).forEach(it => { const key = QUICK_ACTION_RENAMES[it.key] || it.key; if(keys.includes(key) && !out.some(x => x.key === key)) out.push({key, enabled:!!it.enabled}); });
  // A new one that takes another's place (Go to Deal for Create Deal) is switched on as that one is.
  keys.forEach(k => { if(!out.some(x => x.key === k)){ const twin = list && (QUICK_ACTION_DEFS[k] || {}).inherits && out.find(x => x.key === QUICK_ACTION_DEFS[k].inherits);
    out.push({key:k, enabled: twin ? twin.enabled : !list && enabledByDefault.includes(k)}); } });
  return out;
};
const defaultQuickActions = (object, enabled) => normalizeQuickActions(null, object, enabled);
// The enabled quick actions a record shows, with their labels and icons (tools by permission).
const shownQuickActions = (list, object, record) => normalizeQuickActions(list, object)
  .filter(q => q.enabled && (!QUICK_TOOL_KEYS.includes(q.key) || canAdd(object, record, q.key)) && quickActionAvailable(object, q.key, record))
  .map(q => ({key:q.key, label:quickActionLabel(object, q.key), short:quickActionShort(object, q.key), icon:QUICK_ACTION_DEFS[q.key].icon}));
/* A side panel's primary quick action (Layout Settings → Quick Actions → Primary, 2026-11-17): one
   of the actions the record shows, drawn on its own beneath the icons as a filled button with its
   icon and name — and so left out of the icons. None unless one is chosen (`primaryKey`). */
const splitQuickActions = (list, primaryKey, object, record) => { const on = shownQuickActions(list, object, record), primary = (primaryKey && on.find(q => q.key === primaryKey)) || null;
  return {primary, icons: primary ? on.filter(q => q !== primary) : on}; };
/* Each record type's primary quick action to start with (2026-11-17): a contact's Create Deal, a
   deal's Create Customer, a customer's Call. Panel settings saved before there was one take it
   (and show it); set to none since (`null`), it stays none. */
const DEFAULT_PRIMARY_ACTION = {contacts:'createDeal', deals:'createCustomer', customers:'call'};
const withPrimaryAction = (settings, object) => { const key = DEFAULT_PRIMARY_ACTION[object];
  if(!settings || settings.primaryAction !== undefined || !key || !objectQuickActions(object).includes(key)) return settings;
  return {...settings, primaryAction:key, quickActions:normalizeQuickActions(settings.quickActions, object).map(x => x.key === key ? {...x, enabled:true} : x)}; };
/* `h`: the record's handlers — onTool(key), onOwner, onCreateDeal, onCreateCustomer, goTo(type)
   (goToLinked — else onGoToContact, onGoToDeal); one that's missing falls back to `onStub(label)`. */
const runQuickAction = (key, h, label) => {
  const goType = Object.keys(GO_TO_KEY).find(t => GO_TO_KEY[t] === key);
  const run = QUICK_TOOL_KEYS.includes(key) ? h.onTool && (() => h.onTool(key))
    : goType && h.goTo ? () => h.goTo(goType)
    : ({owner:h.onOwner, createDeal:h.onCreateDeal, createCustomer:h.onCreateCustomer, goToContact:h.onGoToContact, goToDeal:h.onGoToDeal})[key];
  return run ? run() : h.onStub && h.onStub(label || key);
};

/* What a delete confirmation says about the record's associated records: they stay, unlinked.
   `counts`: [[singular, plural, n]]. Nothing associated: nothing to say. */
const associatedNote = (counts, noun) => {
  const parts = counts.filter(([, , n]) => n > 0).map(([one, many, n]) => `${n} ${n === 1 ? one : many}`);
  return parts.length ? `Its ${parts.join(' and ')} will stay, no longer linked to this ${noun}.` : null;
};

/* Edit <Record> Owner — any activated user; only the owner changes (each change is recorded as an
   owner-change activity by the Object). `noun`: Contact, Deal, Customer.
   Owner handover (2026-11-23): a record that has an owner, given to someone else than oneself, is a
   handover — the button reads Hand Over, an optional Handover Note goes with it (it waits for the
   handover the save starts — workflowEngine.jsx stageHandoverNote), and the record stays with its
   owner until the new one accepts. One still pending shows here, with Cancel Handover. */
function ChangeOwnerModal({record, noun, users, ownerName, onClose, onSave}){
  const ctx = useWorkflowEngineCtx();
  const [owner, setOwner] = React.useState(record.owner || '');
  const [note, setNote] = React.useState('');
  const me = (accessUser() || {}).id || '';
  const handover = !!record.owner && !!owner && owner !== record.owner && owner !== me;
  const pending = ctx ? pendingHandover(ctx, recordObjectOf(record.id), record.id) : null;
  return (
    <StModal title={`Edit ${noun} Owner`} primary={handover ? 'Hand Over' : 'Change Owner'} canSubmit={!!owner && owner !== record.owner} onCancel={onClose}
      onSubmit={()=>{ if(handover) stageHandoverNote(record.id, owner, note); onSave(owner); }}
      textAction={pending ? {label:'Cancel Handover', onClick:()=>{ ctx.api.answerHandover(pending.id, 'cancel'); onClose(); }} : undefined}>
      <div style={stTextB}>{record.name} · {record.owner ? `Currently ${ownerName(record.owner)}` : 'No owner'}{pending ? ` · Handover to ${ownerName(pending.to)} pending` : ''}</div>
      <div>
        <label style={fieldLabel}>{noun} Owner<Req/></label>
        <SearchableSelect value={owner} options={users.map(u => ({value:u.id, label:u.name}))} onChange={setOwner}
          placeholder="Select user" searchPlaceholder="Search users"/>
      </div>
      {handover && <div>
        <label style={fieldLabel} htmlFor="handover-note">Handover Note</label>
        <textarea id="handover-note" value={note} onChange={e=>setNote(e.target.value)} rows={3} style={{...fieldInput, height:'auto', padding:'8px 10px', resize:'vertical'}}/>
      </div>}
    </StModal>
  );
}

/* ── Add / Edit form ─────────────────────────────────────────────────────────────────────── */

const todayLabel = () => new Date().toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'});

const fieldLabel = {fontSize:12.5, color:T.gray600, marginBottom:6, display:'block'};
const fieldInput = {
  width:'100%', border:`1px solid ${T.borderStrong}`, borderRadius:8, padding:'8px 10px',
  fontSize:13, fontFamily:'inherit', color:T.attioText, background:'#fff',
};

/* A form's dropdown (Dropdown, shared.jsx): options are plain strings, or {value, label} when the
   stored value is an id, or {group, options, disabled} for a labelled group of them (a disabled
   group shows but can't be picked). The placeholder is offered first, to clear the choice ('').
   `ariaLabel`: its name where no label names it. */
function FormSelect({value, placeholder, options, onChange, invalid, ariaLabel}){
  return <Dropdown value={value} options={options} onChange={onChange} placeholder={placeholder} invalid={invalid} ariaLabel={ariaLabel} controlStyle={fieldInput}/>;
}

/* Built from the Contact object's properties (Settings → Properties): every property that's
   available during creation, in property order, with the control its type generates. By
   default that's today's form — Name, Email, Phone, Contact Owner, Types of Contact — with Name
   and Owner required (locked on). Owner has NO default — not the logged-in user, not the first
   in the list — the person creating the record picks it. `initial` pre-fills for Edit, and for
   Add from a board column it carries that column's stage. */
const sentenceCase = (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
/* Another Object's form (Deals) passes its `noun`, its own `optionsFor(property, values)` — options
   can depend on other fields (a Deal's stages follow its Pipeline) — and `adjust(next, key)` to
   keep dependent fields valid when one changes. */
/* One record's fields on a form: one field per row. Each value is checked by its type (an email's format, a range's order, …) and
   a required one must be filled in (propertyValueError); `tried`: the form was submitted, so the
   errors show — nothing invalid is saved. */
const formErrors = (fields, v) => Object.fromEntries(fields.map(p => [p.key, propertyValueError(p, v[p.key], p.required)]).filter(([, e]) => e));
const formMissing = formErrors;
const GROUPED_INPUT_TYPES = ['Phone Number', 'Currency', 'Location', 'Date Range', 'Custom Range'];
/* A new record's owner (2026-12-01, Mohsin: "Only themselves"): without Records → Administrative →
   Assign <Record> Owner, whoever creates a record is its owner — the owner field shows them, fixed
   (`fixed`: RecordFields greys it and takes no input); with it, anyone. On every creation form (Add,
   Create Deal / Customer, Create Referral, a new associated record, a workflow's create prompt) and
   an import's owner column. A form without the owner field creates the record with no owner, as before. */
const newRecordOwner = (object) => ACCESS.user && ACCESS.perms && object && !ownerChangeAny(object) ? ACCESS.user.id : null;
const withFixedOwner = (fields, object) => newRecordOwner(object) ? fields.map(p => p.key === 'owner' ? {...p, fixed:true} : p) : fields;
const withOwnOwner = (fields, object, initial) => { const me = newRecordOwner(object); return me && fields.some(p => p.key === 'owner') ? {...(initial || {}), owner:me} : initial; };
/* Duplicates as you type (2026-12-23, Mohsin): under a form's Email and Phone, the record of the same
   type that has it already — the oldest one, by the rule duplicates are found with (merge.jsx
   mergeEmailKey / mergePhoneKey) — with Open; saving isn't stopped. Only for a record type whose
   duplicates are looked for (Enable Merge Cases Reporting). One the person may not see isn't named.
   `selfId`: the record being edited. */
function SameValueHint({object, field, value, selfId, onOpen}){
  const hub = useRecordHub();
  const on = !!hub && ['email', 'phone'].includes(field) && RECORD_FORM_NOUN[object] && mergeReportingOn(hub.data, object);
  const keyOf = field === 'phone' ? mergePhoneKey : mergeEmailKey;
  const key = on ? keyOf(field === 'phone' ? storePropertyValue({key:'phone', type:'Phone Number'}, value) : value) : '';
  const list = on ? hub.records[object] : null;
  const same = React.useMemo(() => !key ? [] : (list || []).filter(r => String(r.id) !== String(selfId ?? '') && keyOf(r[field]) === key).sort(mergeOldestFirst), [key, list, selfId]);
  if(!same.length) return null;
  const what = field === 'email' ? 'email' : 'phone number', shown = same.find(r => hub.canSee(object, r.id));
  return <div className="hof-fade-in" style={{display:'flex', alignItems:'center', gap:8, fontSize:12.5, color:T.attioText, marginTop:6, minWidth:0}}>
    {shown && <RecordAvatar name={shown.name} photo={shown.photo} size={18}/>}
    <span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{shown ? shown.name : `Another ${typeNoun(object, RECORD_FORM_NOUN[object])}`} has this {what}</span>
    {shown && onOpen && <button type="button" className={LINK_CLASS} onClick={()=>onOpen(object, shown.id)} style={{border:'none', background:'transparent', padding:0, fontSize:12.5, fontFamily:'inherit', cursor:'pointer', flexShrink:0}}>Open</button>}
  </div>;
}
function RecordFields({fields, values, set, optionsFor, tried, autoFocus, selfId, onOpenRecord}){
  const errors = formErrors(fields, values);
  return fields.map((p, i) => {
    const label = p.formLabel || p.label, err = tried && errors[p.key];
    // A Boolean: its toggle, then its label, on one line.
    const toggle = propertyTypeId(p.type) === 'Boolean';
    return (
      // One field per row, its label beside it (as every create and edit panel); a grouped input (a
      // phone's country code and number, a timestamp's date and time, …) keeps its parts on it.
      <div key={p.key} style={{gridColumn:'1 / -1', minWidth:0, display:'flex', alignItems:'flex-start', gap:12}}>
        <label style={{...actFieldLabel, paddingTop: avatarProp(p) ? 21 : 9}}>{label}{p.required && <span style={{color:T.red}}> *</span>}</label>
        <div style={{flex:1, minWidth:0}}>
        {amountCurrencyKey(p)
          // An amount with its currency (Deal Amount): the Currency input, the two kept on their own keys.
          ? <PropertyInput prop={{...p, type:'Currency'}} value={{currency:values[amountCurrencyKey(p)] || defaultCurrency(), amount:values[p.key]}} invalid={err} autoFocus={autoFocus && i === 0}
              onChange={m=>set({[p.key]:m.amount, [amountCurrencyKey(p)]:m.currency})}/>
          : <div aria-disabled={p.fixed ? 'true' : undefined} style={p.fixed ? {pointerEvents:'none', opacity:.6} : toggle ? {paddingTop:7} : undefined}><PropertyInput prop={p} value={values[p.key]} onChange={val=>!p.fixed && set({[p.key]:val})} options={optionsFor(p)} invalid={err} autoFocus={autoFocus && i === 0 && !p.fixed}
              {...(avatarProp(p) ? {photo:values.photo || null, onPhoto:(url)=>set({photo:url})} : {})}/></div>}
        {err && <div style={{fontSize:12, color:T.red, marginTop:4}}>{err}</div>}
        {(p.key === 'email' || p.key === 'phone') && <SameValueHint object={p.objectId} field={p.key} value={values[p.key]} selfId={selfId} onOpen={onOpenRecord}/>}
        </div>
      </div>
    );
  });
}
// An amount's currency (amountCurrencyKey) comes with it: the record's, else the default currency.
// The Avatar (the record's name) brings its photo (`photo`, kept on the record) with it.
const avatarProp = (p) => propertyTypeId(p.type) === 'Avatar';
const emptyValues = (fields, initial) => Object.fromEntries(fields.flatMap(p => [[p.key, inputPropertyValue(p, initial ? initial[p.key] : '')],
  ...(amountCurrencyKey(p) ? [[amountCurrencyKey(p), (initial && initial[amountCurrencyKey(p)]) || defaultCurrency()]] : []),
  ...(avatarProp(p) ? [['photo', (initial && initial.photo) || null]] : [])]));
const storedValues = (fields, v) => Object.fromEntries(fields.flatMap(p => [[p.key, storePropertyValue(p, v[p.key])],
  ...(amountCurrencyKey(p) ? [[amountCurrencyKey(p), v[amountCurrencyKey(p)] || defaultCurrency()]] : []),
  ...(avatarProp(p) ? [['photo', v.photo || null]] : [])]));

/* ── Create through associated object (Add forms) ── one line; it opens the Objects this record
   can be associated with (Settings → Associations; Objects that have records). Each Object can be
   added once, and links one record: an existing one — only those the relationship allows are
   listed (`existing`) — or, unless `existingOnly`, a new one created with it (its own creation
   fields). Records don't need one another: leaving it empty is fine. `pull(id)`: values the form
   takes from a picked existing record (a deal's name, email and phone from its contact) → onPull.
   `association`: [{object, noun, existing:[{value, label}], existingNote?, existingOnly?, pull?, fields?, optionsFor?, adjust?}]
   `value`: [{object, mode:'existing'|'new', id, values}] — one per Object added. */
function AssociatedCreation({options, value, onChange, tried, onPull, onOpenRecord}){
  const [menu, setMenu] = React.useState(false);
  const list = value || [];
  const left = options.filter(o => !list.some(a => a.object === o.object));
  const update = (object, next) => onChange(list.map(a => a.object === object ? next : a));
  return (<>
    {list.map(a => {
      const opt = options.find(o => o.object === a.object);
      return opt && <AssociationEntry key={a.object} opt={opt} value={a} tried={tried} onOpenRecord={onOpenRecord} onChange={(next)=>{
        update(a.object, next);
        if(onPull && opt.pull && next.mode === 'existing' && next.id && next.id !== a.id) onPull(opt.pull(next.id));
      }} onRemove={()=>onChange(list.filter(x => x.object !== a.object))}/>;
    })}
    {left.length > 0 && (
      <div style={{gridColumn:'1 / -1', position:'relative'}}>
        <button type="button" onClick={()=>setMenu(m => !m)} style={{display:'inline-flex', alignItems:'center', gap:6, border:'none', background:'transparent', padding:'4px 0',
          fontSize:13, fontWeight:500, color:T.attioText, cursor:'pointer', fontFamily:'inherit'}}>
          <Icon name="plus" size={13} color={T.gray600}/>Add Associated Record<Icon name="chevDown" size={T.chevronSize} color={T.gray600}/>
        </button>
        <MenuShell open={menu} onClose={()=>setMenu(false)} width={220}>
          {left.map(o => <MenuItem key={o.object} label={sentenceCase(o.noun)} onClick={()=>{ setMenu(false);
            onChange([...list, {object:o.object, mode: o.existingOnly || o.existing.length ? 'existing' : 'new', id:'', values:emptyValues(o.fields || [], withOwnOwner(o.fields || [], o.object, null))}]); }}/>)}
        </MenuShell>
      </div>
    )}
  </>);
}
// One associated record on an Add form: Existing / New (unless existing only), then the picker or its fields.
function AssociationEntry({opt, value, onChange, onRemove, tried, onOpenRecord}){
  const set = (patch) => onChange({...value, values:(() => { const next = {...value.values, ...patch}; return opt.adjust ? opt.adjust(next, Object.keys(patch)[0]) : next; })()});
  const seg = (mode, label) => (
    <button type="button" role="radio" aria-checked={value.mode === mode} onClick={()=>onChange({...value, mode})} style={{border:'none', cursor:'pointer', padding:'5px 12px',
      fontSize:12.5, fontWeight:500, fontFamily:'inherit', background: value.mode === mode ? T.black : 'transparent', color: value.mode === mode ? '#fff' : T.gray600}}>{label}</button>
  );
  const noExisting = tried && value.mode === 'existing' && !value.id;
  return (
    <div style={{gridColumn:'1 / -1', border:`1px solid ${T.attioLine}`, borderRadius:10, padding:12, display:'flex', flexDirection:'column', gap:12}}>
      <div style={{display:'flex', alignItems:'center', gap:8}}>
        <span style={{flex:1, minWidth:0, fontSize:13, fontWeight:600, color:T.attioText, whiteSpace:'nowrap'}}>Associated {opt.noun}</span>
        {!opt.existingOnly && (
          <div role="radiogroup" aria-label={`Associated ${opt.noun}`} style={{display:'inline-flex', border:`1px solid ${T.borderStrong}`, borderRadius:8, overflow:'hidden'}}>
            {seg('existing', `Existing ${opt.noun}`)}{seg('new', `New ${opt.noun}`)}
          </div>
        )}
        <button type="button" title={`Remove associated ${opt.noun}`} onClick={onRemove} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4}}>
          <Icon name="close" size={13} color={T.gray600}/>
        </button>
      </div>
      {value.mode === 'existing' ? (
        <div>
          {opt.existing.length
            ? <SearchableSelect value={value.id} options={opt.existing} onChange={(id)=>onChange({...value, id})} placeholder={`Select ${opt.noun}`} searchPlaceholder={`Search ${opt.noun}s`}/>
            : <div style={{fontSize:13, color:T.attioMuted}}>No {opt.noun}s can be associated.</div>}
          {noExisting && <div style={{fontSize:12, color:T.red, marginTop:4}}>{opt.existingOnly ? `Choose a ${opt.noun}, or remove it` : `Choose a ${opt.noun}, or create a new one`}</div>}
          {opt.existingNote && <div style={{...stTextB, marginTop:6}}>{opt.existingNote}</div>}
        </div>
      ) : (
        <div style={{display:'grid', gridTemplateColumns:'minmax(0, 1fr)', gap:14}}>
          <RecordFields fields={opt.fields} values={value.values} set={set} optionsFor={(p)=>opt.optionsFor(p, value.values)} tried={tried} onOpenRecord={onOpenRecord}/>
        </div>
      )}
    </div>
  );
}
// The associations as the caller saves them: [{object, existingId} | {object, values} (stored values)].
const associationResult = (options, list) => (list || []).map(a => {
  const opt = options.find(o => o.object === a.object);
  if(!opt) return null;
  return a.mode === 'existing' ? {object:a.object, existingId:a.id} : {object:a.object, values:storedValues(opt.fields, a.values)};
}).filter(Boolean);
const associationMissing = (options, list) => (list || []).some(a => {
  const opt = options.find(o => o.object === a.object);
  if(!opt) return false;
  return a.mode === 'existing' ? !a.id : Object.values(formMissing(opt.fields, a.values)).some(Boolean);
});

/* Associated records chosen on the form, existing ones only (a customer's Contact and Deals; a
   deal's Contact when it's created from a customer). `link`: {key, noun, multiple, options:[{value,
   label}]}. Single: one record or none. Multiple: any number — each shown with a remove button,
   then a picker for one more. Every link is optional. */
function RecordLinkField({link, value, onChange}){
  const label = `Associated ${sentenceCase(link.noun)}${link.multiple ? 's' : ''}`, hub = useRecordHub();
  /* Linked records the person may not view (2026-12-25): said by their number, never named, and kept —
     they can't be removed here, and saving leaves them (app.jsx setRecordLinks). */
  const unseen = hub && link.self ? linkedOf(hub.records, link.object, link.self, link.key).filter(r => !recordSeen(link.key, r.id)) : [];
  const unseenText = unseen.length ? `${unseen.length} ${unseen.length > 1 ? typePlural(link.key, link.noun + 's').toLowerCase() : link.noun} you can’t view` : '';
  /* None left to link (each already at its limit — e.g. every deal has its lead): the picker stays,
     empty and greyed, saying so (2026-11-27, every type pair alike). */
  const noneLeft = `No ${typePlural(link.key, link.noun + 's').toLowerCase()} can be linked`;
  if(!link.multiple) return (
    <div style={{gridColumn:'1 / -1', minWidth:0, display:'flex', alignItems:'flex-start', gap:12}}>
      <label style={{...actFieldLabel, paddingTop:9}}>{label}</label>
      <div style={{flex:1, minWidth:0, display:'flex', alignItems:'center', gap:6}}>
        <div style={{flex:1, minWidth:0}}>
          <SearchableSelect value={unseenText ? '' : value || ''} options={link.options} onChange={onChange} disabled={!!unseenText || (!value && !link.options.length)}
            placeholder={unseenText ? unseenText : !link.options.length ? noneLeft : `Select ${link.noun}`} searchPlaceholder={`Search ${link.noun}s`}/>
        </div>
        {value && !unseenText && <button type="button" title={`Remove ${link.noun}`} onClick={()=>onChange(null)} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4}}>
          <Icon name="close" size={13} color={T.gray600}/></button>}
      </div>
    </div>
  );
  const all = value || [], ids = all.filter(id => !unseen.some(r => sameId(r.id, id)));
  const rest = link.options.filter(o => !ids.includes(o.value));
  return (
    <div style={{gridColumn:'1 / -1', minWidth:0, display:'flex', alignItems:'flex-start', gap:12}}>
      <label style={{...actFieldLabel, paddingTop:9}}>{label}</label>
      <div style={{flex:1, minWidth:0}}>
      {(ids.length > 0 || unseenText) && (
        <div style={{display:'flex', flexWrap:'wrap', gap:6, marginBottom:8}}>
          {unseenText && <span style={{padding:'3px 9px', borderRadius:6, background:T.headerBg, border:`1px solid ${T.attioLine}`, fontSize:12.5, color:T.attioMuted}}>{unseenText}</span>}
          {ids.map(id => (
            <span key={id} style={{display:'inline-flex', alignItems:'center', gap:4, maxWidth:'100%', padding:'3px 4px 3px 9px', borderRadius:6, background:T.headerBg,
              border:`1px solid ${T.attioLine}`, fontSize:12.5, color:T.attioText}}>
              <span style={{whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{(link.options.find(o => o.value === id) || {}).label || id}</span>
              <button type="button" title={`Remove ${link.noun}`} onClick={()=>onChange(all.filter(x => x !== id))} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:2}}>
                <Icon name="close" size={11} color={T.gray600}/></button>
            </span>
          ))}
        </div>
      )}
      <SearchableSelect value="" options={rest} onChange={(id)=>onChange([...all, id])} disabled={!rest.length}
        placeholder={rest.length ? `Add ${link.noun}` : noneLeft} searchPlaceholder={`Search ${link.noun}s`}/>
      </div>
    </div>
  );
}

/* A record form's link fields (RecordLinkField) to the record types it's linked to, as the links'
   types allow (dataModel.jsx linkRule): several when the record may have more than one; the choices
   are the records that can still take it, and the ones it has. `records`: {contacts, deals,
   customers}; `self`: the record with its links (NEW_RECORD when adding). Values: {[type]: id | ids}. */
function recordLinkFields(records, object, self, others){
  return others.filter(o => workspaceHasType(o) && linkRule(object, o)).map(o => {
    const rule = linkRule(object, o), st = linkStoreOf(object, o), counts = new Map();
    if(st.holder === object) (records[object] || []).forEach(x => (x[st.field] || []).forEach(id => counts.set(String(id), (counts.get(String(id)) || 0) + 1)));
    const countOf = (r) => st.holder === object ? counts.get(String(r.id)) || 0 : linkedOf(records, o, r, object).length;
    const options = (records[o] || []).filter(r => isLinked(object, self, o, r) || countOf(r) < rule.perY)
      .map(r => recordOption(r));
    return {key:o, noun:typeNoun(o, o === 'contacts' ? 'lead' : o.replace(/s$/, '')), multiple:rule.perX > 1, options, object, self};
  });
}
/* The Add and Edit forms' links (2026-11-27 — Leads, Deals and Customers alike; App saves them:
   hub.recordForms). Edit: a field for each of the other two record types (recordLinkFields), starting
   at the record's links (recordFormLinkIds). Add: "Add Associated Record" → each other record type —
   an existing one that can take another link of this type (canLink), or a new one created with it
   from its own creation form (unless the person may not create that type: existing only). Picking an
   existing one fills the form's empty email, phone and shared properties (dataModel.jsx carriedValues) from it (a deal's empty name, from a lead —
   as Add Deal did). `records`: {contacts, deals, customers}. */
const RECORD_FORM_NOUN = {contacts:'lead', deals:'deal', customers:'customer'};
const recordFormOthers = (object) => RECORD_OBJECTS.filter(o => o !== object && workspaceHasType(o) && linkRule(object, o) && linkStoreOf(object, o));
const recordFormLinkFields = (records, object, record) => recordLinkFields(records, object, record || NEW_RECORD, recordFormOthers(object));
const recordFormLinkIds = (records, object, record) => Object.fromEntries(recordFormOthers(object).map(o => [o, record ? linkedOf(records, object, record, o).map(r => r.id) : []]));
function recordFormAssociation(data, records, object){
  if(!data) return [];
  const recs = {contacts:(records && records.contacts) || [], deals:(records && records.deals) || [], customers:(records && records.customers) || []};
  const ownerOptions = ownerUserOptions(data.users);
  // A new associated record created with this one: Create Associated Record, as on an existing record (decision 1) — the new record is the creator's.
  const mayCreateWith = associatedCreateCan(object, ACCESS.user ? {owner:ACCESS.user.id} : null);
  return recordFormOthers(object).map(o => ({object:o, noun:typeNoun(o, RECORD_FORM_NOUN[o]), existingOnly:!mayCreateWith,
    existing:recs[o].filter(r => canLink(recs, o, r, object, NEW_RECORD)).map(r => { if(o !== 'deals') return recordOption(r);
      const row = dealRowOf(data, r); return recordOption(r, {label:`${r.name} · ${row.pipeline} · ${row.stage}`}); }),
    pull:(id) => { const r = recs[o].find(x => sameId(x.id, id)) || {};
      return {...carriedValues(data, object, [{object:o, record:r}]), email:r.email || '', phone:r.phone || '', ...(object === 'deals' && o === 'contacts' ? {name:r.name || ''} : {})}; },
    fields:withFixedOwner(objectFormProperties(data, o).filter(p => p.onCreate), o),   // a new one's owner: its creator, without Assign <Record> Owner
    optionsFor:(p, v) => (o === 'contacts' ? leadFormOptions(data, ownerOptions) : pipelineFormOptions(data, o))(p, v || {}) || p.options || [],
    adjust:pipelineFormAdjust(data, o)}));
}
// A record's links as the fields' values, and the fields' values back as id lists ({[type]: ids}).
const linkFieldValues = (fields, ids) => Object.fromEntries(fields.map(f => { const v = ids[f.key] || []; return [f.key, f.multiple ? v : v[0] ?? null]; }));
const linkFieldIds = (fields, values) => Object.fromEntries(fields.map(f => { const v = values[f.key]; return [f.key, f.multiple ? v || [] : v != null && v !== '' ? [v] : []]; }));

/* Add / Edit a record — Contacts, Deals and Customers alike — in the creation side panel
   (CreatePanelFrame): one field per row, label above its input; a field with two parts (a phone's
   country code and number, a timestamp's date and time) keeps them on its one row. Add shows the
   properties available during creation (required: mandatory ones); Edit shows every property a
   person can edit — all but the ones the system sets (`auto`) — so a property that isn't on the
   creation form can still be edited, with a search to find a field quickly. Mandatory ones stay
   required. `initial`: values it starts with (a record created from another carries its name,
   email and phone — all editable). `association` (Add
   only): Create through associated object; onSave(values, [association]). `links` (Add and Edit):
   associated records picked from existing ones, starting at `initialLinks` ({key: id | ids});
   onSave(values, association, links). `zIndex`: over a modal it's opened from. `title`: the Add
   form under another name (Create Referral Lead / Deal — the same form). */
/* `canEditField(p)`: editing, the fields the signed-in user may change (Records → Edit — its stage
   moves and property values); the others aren't offered, and keep their values. */
/* `initialAssoc` (Add): associated records it starts with ([{object, id}] — Create Customer on a lead or a deal). */
function ContactFormModal({mode, initial, properties, owners, stages, onCancel, onSave, noun = 'lead', optionsFor: optionsForProp, adjust, association, initialAssoc, links, initialLinks, zIndex, canEditField, title:titleProp}){
  // Adding: the record type the form creates (its properties'), for the new record's owner (newRecordOwner).
  const formObject = mode === 'add' ? ((properties || []).find(p => p.objectId) || {}).objectId : null;
  const fields = withFixedOwner((properties || []).filter(p => mode === 'edit' ? !p.auto && (!canEditField || canEditField(p)) : p.onCreate)
    .map(p => mode === 'edit' ? {...p, required:!!p.mandatory} : p), formObject);
  // Typed and closed: kept (shared.jsx useFormDraft), per form and what it starts from — an edit, per record.
  const draft = useFormDraft([((properties || []).find(p => p.objectId) || {}).objectId || noun, mode, titleProp || '', mode === 'edit' ? (initial || {}).id : JSON.stringify([initial || null, initialAssoc || null, initialLinks || null])].join('|'));
  const [v, setV] = useDraftState(draft, 'v', () => emptyValues(fields, withOwnOwner(fields, formObject, initial)));
  // Choices come from the property (Settings); owners (users, by ID) and the pipeline's stages from the caller.
  const optionsFor = (p) => optionsForProp ? optionsForProp(p, v) || p.options || [] : ({owner:owners, contactType:stages})[p.key] || p.options || [];
  const [tried, setTried] = React.useState(false);
  const [assoc, setAssoc] = useDraftState(draft, 'assoc', () => (initialAssoc || []).map(a => { const o = (association || []).find(x => x.object === a.object);
    return o && o.existing.some(x => sameId(x.value, a.id)) ? {object:a.object, mode:'existing', id:a.id, values:emptyValues(o.fields || [], withOwnOwner(o.fields || [], a.object, null))} : null; }).filter(Boolean));
  const [linked, setLinked] = useDraftState(draft, 'linked', () => Object.fromEntries((links || []).map(l => [l.key, (initialLinks || {})[l.key] ?? (l.multiple ? [] : null)])));
  const [query, setQuery] = React.useState('');   // Edit: the field search
  const assocOptions = mode === 'add' && association && association.length ? association : null;
  const set = (patch) => setV(s => { const next = {...s, ...patch}; return adjust ? adjust(next, Object.keys(patch)[0]) : next; });
  const submit = () => {
    setTried(true);
    // A field with a problem is never hidden by the search.
    if(Object.keys(formErrors(fields, v)).length || (assocOptions && associationMissing(assocOptions, assoc))){ setQuery(''); return; }
    draft.leave = true;   // saved: let go as it closes
    onSave(storedValues(fields, v), assocOptions ? associationResult(assocOptions, assoc) : null, links ? linked : undefined);
  };
  // Open on a record that has the same email or phone: this form closes, its typing kept.
  const hub = useRecordHub(), openOther = (object, id) => { draft.leave = false; onCancel(); hub.openRecord(object, id, 'full'); };
  const q = query.trim().toLowerCase();
  const shown = q ? fields.filter(p => String(p.formLabel || p.label).toLowerCase().includes(q)) : fields;
  const linksShown = (links || []).filter(l => !q || `associated ${l.noun}`.includes(q));
  // Title Case: "Add Contact", "Edit Deal"; the button "Add Contact" / "Save Changes".
  const Noun = String(noun).replace(/\b\w/g, c => c.toUpperCase());
  const title = titleProp || (mode === 'edit' ? `Edit ${Noun}` : `Add ${Noun}`);
  const top = mode === 'edit' ? (
    <div style={{position:'relative'}}>
      <div style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', display:'flex'}}><Icon name="search" size={13} color={T.gray400}/></div>
      <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search fields" aria-label="Search fields" style={{...fieldInput, paddingLeft:30}}/>
    </div>
  ) : null;

  return (
    <CreatePanelFrame title={title} onClose={()=>{ draft.leave = false; onCancel(); }} top={top} zIndex={zIndex} actions={<>
      <StSecondary label="Cancel" onClick={()=>{ draft.leave = true; onCancel(); }}/>
      <StCta label={mode === 'edit' ? 'Save Changes' : `Add ${Noun}`} onClick={submit}/>
    </>}>
      <div style={{display:'grid', gridTemplateColumns:'minmax(0, 1fr)', gap:16}}>
        <DraftLine draft={draft}/>
        <RecordFields fields={shown} values={v} set={set} optionsFor={optionsFor} tried={tried} autoFocus={mode === 'add'}
          selfId={mode === 'edit' ? (initial || {}).id : null} onOpenRecord={openOther}/>
        {/* An existing associated record picked: its email and phone fill the form's empty ones. */}
        {assocOptions && <AssociatedCreation options={assocOptions} value={assoc} onChange={setAssoc} tried={tried} onOpenRecord={openOther}
          onPull={(patch)=>{ const blank = (k) => !v[k] || (Array.isArray(v[k]) && !v[k].length) || (k === 'phone' && !ptPhone(v[k]).number), field = (k) => fields.find(p => p.key === k);
            // Only the fields on the form, as their inputs hold them; the rest are carried as it's saved (App saveFormRecord).
            const fill = Object.fromEntries(Object.entries(patch).filter(([k, x]) => x && field(k) && blank(k)).map(([k, x]) => [k, inputPropertyValue(field(k), x)])); if(Object.keys(fill).length) set(fill); }}/>}
        {linksShown.map(l => <RecordLinkField key={l.key} link={l} value={linked[l.key]} onChange={(val)=>setLinked(s => ({...s, [l.key]:val}))}/>)}
        {q && !shown.length && !linksShown.length && <div style={{fontSize:13, color:T.attioMuted}}>No fields match "{query.trim()}"</div>}
      </div>
    </CreatePanelFrame>
  );
}

Object.assign(window, {RECORD_FORM_NOUN, recordFormOthers, recordFormLinkFields, recordFormLinkIds, recordFormAssociation, recordCreateCan, createReferralLabel, quickActionShort, TOAST_MS, TOAST_ACTION_MS, TOAST_UNDO_MS, customerHasDeal, customerTakesDeal, quickActionAvailable, GO_TO_KEY, linkedRecordsOf, canCreateLinked, goToLinked, RecordFields, AssociatedCreation, RecordLinkField, recordLinkFields, linkFieldValues, linkFieldIds, RecordActionsMenu, StandardRecordMenu, RECORD_TOOLS, ChangeOwnerModal, associatedNote, QUICK_ACTION_DEFS, QUICK_TOOL_KEYS, OBJECT_QUICK_ACTIONS, objectQuickActions, OBJECT_NOUNS, quickActionLabel, quickActionLabels, normalizeQuickActions, defaultQuickActions, shownQuickActions, splitQuickActions, runQuickAction, copyAction, viewSettingsItem, contactCopyText, ContactActionsMenu, ContactFormModal, CopyToast, copyText, todayLabel});
