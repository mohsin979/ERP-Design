/* HOF Pulse ERP — Contacts Board view.

   Card layout and information hierarchy come from Figma node 6320:12760 ("contact-card");
   the styling is the product's own design system, not the Figma pixels.

   ── Pipeline model ────────────────────────────────────────────────────────────────────────
   The product will support two kinds of pipeline. Only one is mocked here, but both are
   representable, so the Board does not have to be rewritten when the Pipeline CRUD arrives:

     source:'property' — the stages ARE the values of a single-select property on the object.
                         Types of Contact works this way, off the `contactType` property.
                         Lead Status / Canada Application / US Application would be the same
                         shape with a different propertyKey.
     source:'manual'   — the stages belong to the pipeline itself and have no backing property.
                         The record stores its stage id per pipeline, so one record can sit in
                         several manual pipelines at once.
     source:'record'   — the record references ONE pipeline and a stage of it ({pipeline, stage},
                         ids). Deals work this way (Pipeline → Stages → Deal): a deal's stage
                         always belongs to its own pipeline, never a global status.

   Everything reads and writes a record's stage through `stageIdOf` / `withStage` and never
   touches the property directly. That is also the seam future automation plugs into: a rule
   that moves a record on a property change ends up calling `withStage`, so it cannot diverge
   from what the Board does by hand. No automation is implemented here.

   Pipeline CRUD is explicitly out of scope — this list is a mock, not an editable store.

   ── Stage actions and bulk selection ──────────────────────────────────────────────────────
   A page that has bulk actions (Contacts, Deals) passes `bulk` — its record type's actions on
   this pipeline (useRecordBulk().board, bulkActions.jsx); an action the record type doesn't
   support isn't there, and isn't shown. A stage's ⋯ menu starts with Select All, then, under a
   separator, the actions on the records shown in that stage: Add Workflow (the pipeline and
   stage as its context), then the same actions, names and order as Bulk Actions (Mohsin
   2026-11-27): Email, Enroll in Email Sequence, Move to Pipeline, Move to Stage, Edit
   Properties, Delete. Cards ticked (Select All, then each card's checkbox) get the selection
   bar under the columns for as long as one is ticked: the count, Bulk Actions — the same
   actions — on exactly the cards ticked, and Deselect All, which also leaves selection. A
   finished bulk action clears the selection. Without `bulk` a stage's menu is Select All alone.

   ── Lost Reason ───────────────────────────────────────────────────────────────────────────
   A lead, deal or customer a person moves into a Lost stage is asked for its Lost Reason first
   (withLostReason, below StageDot) — the board's drag, the record's Pipeline / Stage, the Edit
   form, Bulk Actions / Move to Stage. Leads have manual pipelines too since 2026-11-27 (their
   board lists them beside Type of Lead). */

/* Type of Lead — the leads' pipeline (Mohsin, 2026-11-19): Not Assigned, Assigned, Contacted,
   Opportunity, Not Responded, Others. A lead without an owner is Not Assigned; giving it an owner
   moves it to Assigned, removing its owner moves it back (app.jsx). */
const CONTACT_TYPE_STAGES = [
  {id:'not-assigned',  label:'Not Assigned',  value:'Not Assigned'},
  {id:'assigned',      label:'Assigned',      value:'Assigned'},
  {id:'contacted',     label:'Contacted',     value:'Contacted'},
  {id:'opportunity',   label:'Opportunity',   value:'Opportunity'},
  {id:'not-responded', label:'Not Responded', value:'Not Responded'},
  {id:'others',        label:'Others',        value:'Others'},
];
const LEAD_STAGE_VALUES = CONTACT_TYPE_STAGES.map(s => s.value);

/* Stages that are gone (Lead, Marketing / Sales Qualified Lead; then, 2026-11-19, Subscriber,
   Customer, Evangelist). A lead in one of them — or in none — takes a new one: Not Assigned without
   an owner; with one, it's spread over the others for the prototype (by its id, so it stays put).
   A lead without an owner is always Not Assigned, and one with an owner never is. */
const REMOVED_CONTACT_STAGES = ['Lead', 'Marketing Qualified Lead', 'Sales Qualified Lead', 'Subscriber', 'Customer', 'Evangelist'];
const LEAD_STAGE_SPREAD = ['Assigned', 'Contacted', 'Opportunity', 'Not Responded', 'Others'];
const leadIdHash = (id) => [...String(id)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
/* `stages`: the stages this branch's Type of Lead has — one added in Settings is a stage like the others (2026-12-25). */
const withoutRemovedStage = (c, stages = LEAD_STAGE_VALUES) => {
  if(!c.owner) return c.contactType === 'Not Assigned' ? c : {...c, contactType:'Not Assigned'};
  if(c.contactType === 'Not Assigned') return {...c, contactType:'Assigned'};
  return LEAD_STAGE_VALUES.includes(c.contactType) || stages.includes(c.contactType) ? c : {...c, contactType:LEAD_STAGE_SPREAD[leadIdHash(c.id) % LEAD_STAGE_SPREAD.length]};
};
const PIPELINES = [
  {id:'typesOfContact', object:'contact', label:'Type of Lead',
   source:'property', propertyKey:'contactType', stages:CONTACT_TYPE_STAGES},
];

/* The Contacts pipelines in use: Settings → Pipelines' (app.jsx sets them, so one added there
   shows on the Contacts board); PIPELINES until then. */
let CONTACT_PIPELINES = PIPELINES;
const setContactPipelines = (list) => { CONTACT_PIPELINES = list && list.length ? list : PIPELINES; };
const pipelineById = (id) => CONTACT_PIPELINES.find(p => p.id === id) || CONTACT_PIPELINES[0];

/* Stage Type — every pipeline stage has one: Open (an active stage), or one of the closed types
   Won, Lost and Undecided (closed with no final decision). Open stages hold the active records;
   the three closed types together are Closed, each kept apart for reporting. It replaces the
   former "Outcome stage" checkbox: a stage saved with it takes its type from its name (Deal Won →
   Won, Deal Lost / Visa Denied → Lost, Visa Granted → Won, anything else → Undecided). */
const STAGE_TYPES = [
  {id:'open', label:'Open'}, {id:'won', label:'Won'}, {id:'lost', label:'Lost'}, {id:'undecided', label:'Undecided'},
];
const CLOSED_STAGE_TYPES = ['won', 'lost', 'undecided'];
const legacyOutcomeType = (label) => /\b(won|granted)\b/i.test(label || '') ? 'won' : /\b(lost|denied)\b/i.test(label || '') ? 'lost' : 'undecided';
const stageTypeOf = (stage) => !stage ? 'open' : STAGE_TYPES.some(t => t.id === stage.type) ? stage.type : stage.outcome ? legacyOutcomeType(stage.label) : 'open';
const isClosedStage = (stage) => CLOSED_STAGE_TYPES.includes(stageTypeOf(stage));
/* A stage's Time Limit (2026-12-31; Edit Pipeline, customers' pipelines): the days a case may stay in it, a whole
   number from 1; none set: null. Read by Cases On Time, Cases Late and My Cases. */
const stageLimit = (stage) => { const n = Math.floor(Number(stage && stage.limitDays)); return n > 0 && !isClosedStage(stage) ? n : null; };
const stageTypeLabel = (type) => (STAGE_TYPES.find(t => t.id === type) || STAGE_TYPES[0]).label;
// A stage saved in the new shape: its type set, the old checkbox gone.
const withStageType = (stage) => { const {outcome, ...rest} = stage; return {...rest, type:stageTypeOf(stage)}; };
/* Every pipeline (Settings → Pipelines; app.jsx sets them) — what a record's stage type is read
   from: a deal's or customer's own pipeline and stage; a contact's, in the Contacts pipeline given
   (its first by default), from its property value. */
let STAGE_PIPELINES = [];
const setStagePipelines = (list) => { STAGE_PIPELINES = list || []; };
/* The same for every record type (2026-11-27): in the pipeline given, else the record's own manual
   pipeline, else its type's first property-based one (a lead outside any manual pipeline: Type of Lead). */
function recordStageType(object, record, pipelineId){
  if(!record) return null;
  const pls = STAGE_PIPELINES.filter(p => p.objectId === object);
  const pl = (pipelineId && pls.find(p => p.id === pipelineId)) || pls.find(p => p.source !== 'property' && p.id === record.pipeline) || pls.find(p => p.source === 'property');
  if(!pl) return null;
  const st = pl.stages.find(s => s.id === stageIdOf(pl, record));
  return st ? stageTypeOf(st) : null;
}
/* A record's Pipeline or Stage property as text — the pipeline's and the stage's names (the record
   keeps ids); any other key: undefined. */
function pipelineValueText(object, key, record){
  if(!record || (key !== 'pipeline' && key !== 'stage')) return undefined;
  const pl = STAGE_PIPELINES.find(p => p.objectId === object && p.source !== 'property' && p.id === record.pipeline);
  if(!pl) return '';
  return key === 'pipeline' ? pl.label : ((pl.stages.find(s => s.id === record.stage) || {}).label || '');
}
/* A stage's dot (2026-12-23, Mohsin's subtle colours; it was only on the board's closed columns): by
   its Stage Type — Won green, Lost red, Open and Undecided grey; a closed one is named on hover.
   Before the stage's name on the board's columns, in the tables and on a record. */
const STAGE_TYPE_TONE = {open:'#C9CDD6', won:'#3E9A6A', lost:'#D0594F', undecided:'#A9ADB8'};
/* A board column's colours (2026-12-25, Mohsin: "a slight color variations on a pipeline view … very
   minimal and contemporary"): a flat, very light ground and the stage's dot. Open stages step from
   blue to violet in the pipeline's order, so the color says how far along a stage is; Won green, Lost
   red, Undecided and no stage grey. `STATUS_TONES`: the task board's, by status. */
const stageTone = (h, s = 46) => ({ground:`hsl(${h} ${s}% 96.6%)`, dot:`hsl(${h} ${Math.min(s + 22, 80)}% 62%)`});
const STATUS_TONES = {grey:{ground:'hsl(228 16% 96.4%)', dot:'#A9ADB8'}, blue:stageTone(220), orange:stageTone(34, 58), red:{ground:'hsl(10 60% 97.4%)', dot:STAGE_TYPE_TONE.lost}, green:{...stageTone(146, 32), dot:STAGE_TYPE_TONE.won}};
function columnTone(stage, stages){
  const type = stageTypeOf(stage), open = (stages || []).filter(s => stageTypeOf(s) === 'open'), i = open.findIndex(s => s.id === stage.id);
  if(type === 'won') return STATUS_TONES.green;
  if(type === 'lost') return STATUS_TONES.red;
  if(type === 'undecided' || i < 0) return STATUS_TONES.grey;
  return stageTone(Math.round(208 + (open.length > 1 ? i / (open.length - 1) : 0) * 58));
}
function StageDot({type, color}){
  const closed = type !== 'open', name = stageTypeLabel(type);
  return <span role={closed ? 'img' : undefined} aria-hidden={closed ? undefined : 'true'} aria-label={closed ? name : undefined} title={closed ? name : undefined}
    style={{width:7, height:7, borderRadius:9999, background:color || STAGE_TYPE_TONE[type], flexShrink:0, display:'inline-block'}}/>;
}
/* The Stage Type of a stage shown by its name: `key` is the Stage property (in the pipeline given, by
   id or name, else any manual one with that stage) or a property a pipeline follows (Type of Lead).
   Not a stage: null. */
function stageTypeNamed(object, key, label, pipeline){
  if(!label || typeof label !== 'string') return null;
  const pls = STAGE_PIPELINES.filter(p => p.objectId === object && (key === 'stage' ? p.source !== 'property' : p.source === 'property' && p.propertyKey === key));
  const own = pls.filter(p => pipeline && (p.id === pipeline || p.label === pipeline));
  for(const p of own.length ? own : pls){ const st = p.stages.find(s => s.label === label); if(st) return stageTypeOf(st); }
  return null;
}
// A stage's name after its dot; `type` from stageTypeNamed.
const StageName = ({type, children}) => <span style={{display:'inline-flex', alignItems:'center', gap:8, minWidth:0, maxWidth:'100%', verticalAlign:'middle'}}>
  <StageDot type={type}/><span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis'}}>{children}</span></span>;

/* Lost Reason (2026-11-20; every record type since 2026-11-27): a lead, deal or customer a person
   moves into a Lost stage (Stage Type Lost) is asked for its Lost Reason — a built-in property of
   each record type (dataModel.jsx `lostReason`, its options editable per type in Settings →
   Properties) — before the move is written: dragging a card on the board, Pipeline / Stage on the
   record's side panel, full page and Highlights, the Edit form, and Bulk Actions / a stage's ⋯ → Move
   to Stage (asked once, the same reason for all). A property-based pipeline (Leads' Type of Lead)
   asks too when its value moves into a Lost stage. Cancel: the move doesn't happen. A workflow's
   move doesn't ask and leaves the reason as it is; moving out of a Lost stage keeps it. The reason
   is written with the move, so it's logged as a Property change. */
/* The Lost stage a record of `object` moves into, or null — none when it stays where it is. `after`:
   {pipeline?, stage} (a manual pipeline) and / or a property-based pipeline's value ({contactType}). */
function lostStageMove(data, before, after, object = 'deals'){
  // Lost Reason switched off for this record type (Settings → Properties, 2026-11-27): never asked.
  if(!propertyOn(data, object, 'lostReason')) return null;
  const b = before || {}, a = after || {};
  const pipeline = a.pipeline || b.pipeline, stage = a.stage;
  if(stage && !(before && b.stage === stage && b.pipeline === pipeline)){
    const pl = recordPipelines(data, object).find(p => p.id === pipeline), st = pl && pl.stages.find(s => s.id === stage);
    if(st && stageTypeOf(st) === 'lost') return st;
  }
  for(const pl of objectPipelines(data, object).filter(p => p.source === 'property')){
    const v = a[pl.propertyKey];
    if(v === undefined || (before && b[pl.propertyKey] === v)) continue;
    const st = pl.stages.find(s => s.value === v);
    if(st && stageTypeOf(st) === 'lost') return st;
  }
  return null;
}
function LostReasonModal({stage, options, initial, onSubmit, onCancel}){
  const [reason, setReason] = React.useState(initial && options.includes(initial) ? initial : '');
  return (
    <StModal title="Lost Reason" primary={`Move to ${stage.label}`} canSubmit={!!reason} onCancel={onCancel} onSubmit={()=>reason && onSubmit(reason)}>
      <div><label style={fieldLabel}>Lost Reason<Req/></label>
        <FormSelect value={reason} placeholder="Select reason" options={options} onChange={setReason} ariaLabel="Lost Reason"/></div>
    </StModal>
  );
}
/* Asks for the Lost Reason over the page (its own root, so any page, panel or bulk window can ask):
   `onMove(reason)` once one is chosen; Cancel or Esc, nothing. `initial`: a reason to start with. */
function askLostReason(data, stage, onMove, initial, object = 'deals'){
  const prop = (data.properties || []).find(p => p.objectId === object && p.key === 'lostReason');
  const options = prop && (prop.options || []).length ? prop.options : LOST_REASONS;
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = ReactDOM.createRoot(el);
  let closed = false;
  const close = () => { if(closed) return; closed = true; setTimeout(() => { root.unmount(); el.remove(); }); };
  root.render(<LostReasonModal stage={stage} options={options} initial={initial} onCancel={close} onSubmit={(reason)=>{ close(); onMove(reason); }}/>);
}
/* A record's move by a person: straight through, or — into a Lost stage — once its Lost Reason is
   chosen (`write(patch)`: the move's own write, with {lostReason} to add to it). */
function withLostReason(data, before, after, write, initial, object = 'deals'){
  const lost = lostStageMove(data, before, after, object);
  if(!lost) return write({});
  askLostReason(data, lost, (lostReason) => write({lostReason}), initial, object);
}

/* The record types' names in the open workspace (Settings → Records; app.jsx sets them), for the
   words a page uses — a workspace whose Deals are named "Leads" reads "Lead" throughout. */
let OBJECT_NAMES = {};
const setObjectNames = (objects) => { OBJECT_NAMES = Object.fromEntries((objects || []).map(o => [o.id, o.name])); };
const typePlural = (id, fallback) => OBJECT_NAMES[id] || fallback;
const typeSingular = (id, fallback) => { const n = OBJECT_NAMES[id]; return n ? n.replace(/ies$/, 'y').replace(/s$/, '') : fallback; };
/* The owner as each record type names it: its owner property's label (Contact Owner, Deal Owner,
   a Case Manager…), set from Settings → Properties (App). */
let OWNER_LABELS = {};
const setOwnerLabels = (properties) => { OWNER_LABELS = Object.fromEntries((properties || []).filter(p => p.key === 'owner').map(p => [p.objectId, p.label])); };
const ownerLabel = (id) => OWNER_LABELS[id] || `${typeSingular(id, 'Record')} Owner`;
// Whether the open workspace has a record type (Accounting has no Contacts) — every type until names are set.
const workspaceHasType = (id) => !Object.keys(OBJECT_NAMES).length || id in OBJECT_NAMES;
/* Whose Customer Profile a record has (profiles are kept by this id): a contact's own; a deal's or
   customer's contact. In a workspace without Contacts (HOF Partners) the lead holds it — a lead's
   own, and a customer's is its lead's (the customer is made from the lead: one person, one
   profile); a customer with no lead keeps its own. */
const profileHolderId = (object, record) => !record ? null : object === 'contacts' ? record.id
  : personIdOf(record) != null ? personIdOf(record) : workspaceHasType('contacts') ? null
  : object === 'deals' ? record.id
  /* A customer whose own profile was filled (before a lead was linked) keeps it; else its lead's —
     so linking or deleting a lead later doesn't make the answers vanish from view. */
  : PROFILE_HOLDERS_WITH_DATA.has(String(record.id)) ? record.id : ((record.dealIds || [])[0] ?? record.id);
// The holders that have Customer Profile answers (App registers them; profileHolderId reads it).
let PROFILE_HOLDERS_WITH_DATA = new Set();
const setProfileHolders = (data) => { PROFILE_HOLDERS_WITH_DATA = new Set(Object.keys(data || {}).filter(k => Object.values((data || {})[k] || {}).some(v => v && Object.keys(v.values || {}).length))); };
// A record type's noun in running text: "lead", "deal".
const typeNoun = (id, fallback) => typeSingular(id, fallback).toLowerCase();

function stageIdOf(pipeline, record){
  if(pipeline.source === 'property'){
    const v = record[pipeline.propertyKey];
    const stage = pipeline.stages.find(s => s.value === v);
    return stage ? stage.id : null;
  }
  if(pipeline.source === 'record') return record.pipeline === pipeline.id ? (record.stage || null) : null;
  return (record.pipelineStage || {})[pipeline.id] || null;
}

function withStage(pipeline, record, stageId){
  const stage = pipeline.stages.find(s => s.id === stageId);
  if(!stage) return record;
  if(pipeline.source === 'property') return {...record, [pipeline.propertyKey]: stage.value};
  if(pipeline.source === 'record') return {...record, pipeline:pipeline.id, stage:stage.id};
  return {...record, pipelineStage: {...(record.pipelineStage||{}), [pipeline.id]: stage.id}};
}

/* ── Contact card ───────────────────────────────────────────────────────────────────────── */

/* Card tags (Lead Temperature, Lead Score, Deal Health, Deal Score) are gone from every card and
   from Card Settings (2026-11-27); the values stored on records stay as they are. */

/* Contact name — the primary-record treatment used in both the Table and on cards: underlined
   as every click action's (shared.jsx LINK_CLASS): dark, blue on hover. Clicking it opens the record. */
function ContactName({name, onOpen, style}){
  return (
    <span onClick={onOpen ? (e)=>{ e.stopPropagation(); onOpen(); } : undefined}
      className={LINK_CLASS} style={{
      fontSize:13.5, fontWeight:600, color:T.attioText, cursor:'pointer', minWidth:0,
      whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis',
      ...style,
    }}>{name}</span>
  );
}

const cardIconBtnBase = {
  width:28, height:28, borderRadius:8, border:'none', background:'transparent',
  display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', flexShrink:0,
};

function CardIconButton({icon, title, onClick}){
  const [h, setH] = React.useState(false);
  return (
    <button title={title} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      onMouseDown={e=>e.stopPropagation()}
      onClick={e=>{ e.stopPropagation(); onClick && onClick(); }}
      style={{...cardIconBtnBase, background:'transparent'}}>
      <Icon name={icon} size={15} color={T.attioMuted}/>
    </button>
  );
}

const initialsOf = (name) => name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();

/* Related Properties — one card row per configured pair; either side resolves a related field. */
function relatedValue(key, contact, acts){
  if(key === 'owner') return contact.owner || null;
  if(key === 'company') return contact.company || null;
  if(key === 'ownerAssigned' || key === 'ownerChanged' || key === 'ownerAssignedBy'){
    const d = ownerDates(contact, acts);
    return (key === 'ownerAssigned' ? d.assigned : key === 'ownerAssignedBy' ? d.assignedBy : d.changed) || null;
  }
  if(key === 'deals') return contact.dealCount ? String(contact.dealCount) : null;
  // Any other property, as text: a Location, Currency or range is stored as an object; Yes / No and 0 show too.
  const v = contact[key];
  if(v == null || v === '') return null;
  return typeof v === 'object' || typeof v === 'boolean' || typeof v === 'number' ? (String(formatValue(v) ?? '') || null) : v;
}
function RelatedValue({field, contact, acts, right}){
  if(!field) return <span/>;
  const v = relatedValue(field, contact, acts);
  const text = {fontSize:12.5, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', minWidth:0};
  if(field === 'owner'){
    if(!v) return <span style={{fontSize:12.5, color:T.attioFaint, flexShrink:0}}>No owner</span>;
    return (
      <span style={{display:'flex', alignItems:'center', gap:8, minWidth:0, justifyContent: right ? 'flex-end' : 'flex-start'}}>
        <span style={{
          width:20, height:20, borderRadius:9999, background:avatarTint(v)[0], color:avatarTint(v)[1], flexShrink:0,
          fontSize:9, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center',
        }}>{initialsOf(v)}</span>
        <PersonLink name={v} style={text}/>
      </span>
    );
  }
  if(field === 'ownerAssignedBy' && v) return <PersonLink name={v} style={text}/>;
  return <span style={{...text, color: v ? T.attioText : T.attioFaint, flexShrink: right ? 0 : 1}}>{v || '—'}</span>;
}

/* What the card shows, and in what order, is set per view in Card Settings (cardSettings.jsx).
   The name row always leads; each section below draws the rule above it, so hiding or moving
   any of them never leaves a doubled or dangling border. */
function ContactCard({contact, acts, dragging, onStub, onDragStart, actions, selectable, checked, onToggleSelect, onOpen, settings, properties}){
  // The one Card Settings structure (normalizeCardSettings), whatever shape the view saved.
  const cs = normalizeCardSettings(settings || DEFAULT_CARD_SETTINGS(), 'contacts', properties);
  const rule = {borderTop:`1px solid ${T.attioLine}`};
  const stop = {onMouseDown:e=>e.stopPropagation()};

  const sections = {
    // The shared quick actions, in the order set in Card Settings; each runs its ⋯ menu item's handler.
    quickActions: () => {
      const quick = shownQuickActions(cs.quickActions, 'contacts', contact);
      if(!quick.length) return null;
      const h = contactQuickHandlers(contact, actions, onStub);
      return (
        <div style={{display:'flex', alignItems:'center', gap:4, padding:'8px 12px', ...rule}}>
          {quick.map(q => <CardIconButton key={q.key} icon={q.icon} title={q.label} onClick={()=>runQuickAction(q.key, h, q.label)}/>)}
        </div>
      );
    },

    properties: () => {
      // In the order set in Card Settings; Associated Deals shows only when the contact has deals (as before).
      const props = cs.properties.filter(x => x.enabled).map(x => (properties || []).find(p => p.key === x.key)).filter(p => p && (p.key !== 'deals' || contact.dealCount > 0));
      if(!props.length) return null;
      return (
        <div style={{padding:'14px 16px', display:'flex', flexDirection:'column', gap:10, ...rule}}>
          {props.map(p => {
            /* Clickable (relationship) properties open their record: Associated Deals opens the
               contact's deals; the others aren't defined yet (standard placeholder). See CLICKABLE_PROPERTIES. */
            const link = CLICKABLE_PROPERTIES[p.key];
            const value = link && link.value ? link.value(contact) : p.extended ? (extendedValueText(p.key, contact) || '—') : pipelineValueText('contacts', p.key, contact) ?? formatValue(contact[p.key]);
            return (
              <div key={p.key} style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:12}}>
                <span style={{fontSize:12.5, color:T.attioMuted, flexShrink:0}}>{p.label}</span>
                {p.key === 'mergeStatus' && contact.mergeStatus ? (
                  <span {...stop} style={{fontSize:12.5, color:T.attioText, minWidth:0}}><MergeStatusValue object="contacts" id={contact.id} value={contact.mergeStatus}/></span>
                ) : link && link.show(contact) ? (
                  <button {...stop} onClick={e=>{ e.stopPropagation(); p.key === 'deals' && actions.onOpenDeals ? actions.onOpenDeals(contact) : onStub(link.open(contact)); }}
                    className={LINK_CLASS} style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontSize:12.5, fontWeight:500, color:T.attioText,
                            minWidth:0, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{value}</button>
                ) : (p.key === 'owner' || p.key === 'ownerAssignedBy') && value && value !== '—' ? (
                  <PersonLink name={value}/>
                ) : urlProp(p) && urlHref(contact[p.key]) ? (
                  <UrlButton href={urlHref(contact[p.key])} small/>
                ) : (
                  <span style={{fontSize:12.5, color:T.attioText, minWidth:0, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{value || '—'}</span>
                )}
              </div>
            );
          })}
        </div>
      );
    },

    relatedProperties: () => {
      const rows = cs.relatedProperties.rows.filter(r => r.left || r.right);
      if(!rows.length) return null;
      return (
        <div style={{padding:'12px 16px', display:'flex', flexDirection:'column', gap:10, ...rule}}>
          {rows.map(r => (
            <div key={r.id} style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
              <RelatedValue field={r.left} contact={contact} acts={acts}/>
              <div style={{flex:1}}/>
              <RelatedValue field={r.right} contact={contact} acts={acts} right/>
            </div>
          ))}
        </div>
      );
    },

    /* Smart Features: Smart Summary and Smart Actions, each switched on its own (both off by default). */
    smartFeatures: () => {
      const sf = cs.smartFeatures || {};
      if(!sf.summary && !sf.actions) return null;
      return (
        <div {...stop} style={{padding:'12px 16px', display:'flex', flexDirection:'column', gap:8, ...rule}}>
          {sf.summary && <div style={activityBox}><SummaryBlock contact={contact} acts={acts} source="From activity"/></div>}
          {sf.actions && <SmartActionsBox noun={typeNoun('contacts', 'lead')}/>}
        </div>
      );
    },

    /* One dropdown per enabled activity type; each expands in place to its latest N items. */
    dropdowns: () => {
      const on = cs.dropdowns.filter(x => x.enabled).map(x => ({...CARD_DROPDOWNS.find(dd => dd.key === x.key), count:x.count})).filter(dd => dd.key);
      if(!on.length) return null;
      return (
        <div style={{padding:'12px 16px', ...rule}}>
          <div {...stop} style={activityBox}>
            {on.map((dd, i) => (
              <ActivityDropdown key={dd.key} first={i === 0} icon={dd.icon} label={dd.label} contact={contact}
                context={dd.type ? 'type' : 'all'}
                items={dd.type ? acts.filter(a => a.type === dd.type) : listedActivities(acts)} count={dd.count}
                emptyText={dd.empty} linkLabel={dd.link} onLink={()=>onStub(dd.link)}/>
            ))}
          </div>
        </div>
      );
    },
  };

  // A violation card chose this contact (Violations panel): it's pointed out here.
  const [focused, focusRef] = useRecordFocus(contact.id);
  return (
    <div ref={focusRef} onMouseDown={onDragStart}
      style={{
        background:'#fff', border:`1px solid ${checked ? T.attioBlue : T.borderStrong}`, borderRadius:10,
        boxShadow: dragging ? '0 10px 24px rgba(16,24,40,.16)' : '0 1px 2px rgba(16,24,40,.05)',
        opacity: dragging ? .5 : 1, cursor:'grab', userSelect:'none', ...(focused ? RECORD_FOCUS_RING : {}),
      }}>

      {/* Header — name, open record, record menu. Always first. */}
      <div style={{display:'flex', alignItems:'center', gap:8, padding:'12px 12px 12px 16px'}}>
        {/* Checkbox appears only while the column is in selection (see BoardColumn). */}
        {selectable && (
          <div {...stop} style={{display:'flex'}}>
            <RowCheckbox checked={checked} onChange={onToggleSelect}/>
          </div>
        )}
        <ContactName name={contact.name} onOpen={()=>onOpen(contact)}/>
        {/* Its workflow violations, as on a deal's and a customer's card (2026-11-27). */}
        <DealPromptMarker dealId={contact.id}/>
        <div style={{flex:1}}/>
        {/* Opens the Contact Detail panel. */}
        <CardIconButton icon="openRecord" title={`Open ${typeNoun('contacts', 'lead')}`} onClick={()=>onOpen(contact)}/>
        {/* Same contact actions as the table's row menu. */}
        <ContactActionsMenu contact={contact} {...actions}/>
      </div>

      {cs.order.map(id => sections[id] ? <React.Fragment key={id}>{sections[id]()}</React.Fragment> : null)}
    </div>
  );
}

/* Smart Actions — its own Smart Feature on Contact and Deal cards. What it suggests or does is
   not defined yet, so it only shows that it's there. */
function SmartActionsBox({noun}){
  return (
    <div style={{...activityBox, padding:'10px 12px'}}>
      <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4}}>
        <span style={{fontSize:11.5, fontWeight:600, color:T.attioText, letterSpacing:.2}}>Smart Actions</span>
        <span style={{fontSize:11, color:T.attioFaint}}>Not defined yet</span>
      </div>
      <div style={{fontSize:12.5, lineHeight:1.5, color:T.attioMuted}}>Smart Actions for this {noun} will appear here.</div>
    </div>
  );
}

/* ── Board ──────────────────────────────────────────────────────────────────────────────── */

const COLUMN_WIDTH = 320;
/* Column container fill — a step darker than the page so column bounds read without borders. */
const COLUMN_BG = '#F3F4F6';

/* Search on every record board and table (2026-11-27 — Leads, Deals and Customers alike): name,
   email, phone and owner. A board's records keep the owner as a user ID: it's searched by name. */
const RECORD_SEARCH_KEYS = ['name', 'email', 'phone', 'owner'];
const boardSearchText = (r, k) => String((k === 'owner' ? userLabel(r.owner) : r[k]) || '').toLowerCase();
/* Another object's board (Deals) passes `renderCard`, its `searchKeys` and `noun`. `bulk`: the
   record type's stage actions (see the header); without it the column menu is Select All alone. */
function BoardColumn({stage, contacts, activities, isDropTarget, columnRef, onStub, onCardDragStart, draggingId, actions, onAddToStage, cardSettings, cardProperties,
                      selected, selectionOn, onSelectAll, onDeselectAll, onToggleSelect, onOpenContact,
                      renderCard, searchKeys = RECORD_SEARCH_KEYS, noun = 'lead', bulk, dropBefore, dropH = 0, tone}){
  const [menuOpen, setMenuOpen] = React.useState(false);

  /* Column search — narrows this column only, on top of the page search and filters. Same
     fields as the page search (name, email). Closing the field clears it. */
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [q, setQ] = React.useState('');
  const toggleSearch = () => { if(searchOpen) setQ(''); setSearchOpen(o => !o); };
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? contacts.filter(c => searchKeys.some(k => boardSearchText(c, k).includes(needle)))
    : contacts;

  /* Selection starts with Select All. The column checkbox reflects the cards on screen:
     checked = all, minus = some, empty = none (reachable by unchecking cards one by one).
     Clicking it selects all; clicking it when all are selected clears the column and leaves
     selection, which hides the checkboxes. A column also counts as selecting if a selected
     card was dragged into it. */
  const ids = shown.map(c => c.id);
  const shownSelected = ids.filter(id => selected.has(id)).length;
  const columnSelected = contacts.filter(c => selected.has(c.id)).length;   // incl. cards hidden by column search
  const selecting = selectionOn || columnSelected > 0;
  const allSelected = ids.length > 0 && shownSelected === ids.length;
  const someSelected = shownSelected > 0 && !allSelected;
  const pick = (fn) => () => { setMenuOpen(false); fn(); };
  const none = ids.length === 0;   // nothing shown in the stage to act on

  return (
    <div ref={columnRef} style={{
      width:COLUMN_WIDTH, flexShrink:0, display:'flex', flexDirection:'column', minHeight:0,
      background: isDropTarget ? T.blueLight : tone ? tone.ground : COLUMN_BG,
      border:`1px solid ${isDropTarget ? T.attioBlue : 'transparent'}`,
      borderRadius:14, transition:'background var(--hof-fast) var(--hof-out), border-color var(--hof-fast) var(--hof-out)',
    }}>
      <div style={{display:'flex', alignItems:'center', gap:8, padding:'14px 12px 12px 16px', flexShrink:0}}>
        {selecting && (
          <RowCheckbox checked={allSelected} indeterminate={someSelected}
            onChange={() => allSelected ? onDeselectAll(contacts.map(c => c.id)) : onSelectAll(ids)}/>
        )}
        <StageDot type={stageTypeOf(stage)} color={tone && tone.dot}/>
        {/* One line always: a long stage name truncates rather than wrapping the header. */}
        <span title={stage.label} style={{fontSize:13, fontWeight:600, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', minWidth:0}}>{stage.label}</span>
        <span style={{
          fontSize:11.5, color:T.attioMuted, background:'#fff', borderRadius:9999,
          padding:'1px 7px', minWidth:22, textAlign:'center', flexShrink:0,
        }}>{shown.length}</span>
        {/* Adds a contact directly into this stage. Not offered on the unmapped bucket, which
            is not a stage a record can be placed in. */}
        {/* + and Search sit together as one small group, so the added icon doesn't push long
            stage names onto a second line. */}
        <div style={{display:'flex', alignItems:'center', gap:2, flexShrink:0}}>
          {stage.id !== '__unmapped' && onAddToStage && (   /* only for someone who may create this record type (Records → Create) */
            <button title={`Add ${noun} to ${stage.label}`} onClick={()=>onAddToStage(stage.id)}
              style={{...cardIconBtnBase, width:24, height:24, borderRadius:6}}>
              <Icon name="plus" size={13} color={T.attioMuted}/>
            </button>
          )}
          <button title={`Search ${stage.label}`} onClick={toggleSearch}
            style={{...cardIconBtnBase, width:24, height:24, borderRadius:6, background: searchOpen ? '#fff' : 'transparent'}}>
            <Icon name="search" size={13} color={searchOpen ? T.attioText : T.attioMuted}/>
          </button>
        </div>
        <div style={{flex:1}}/>
        <div style={{position:'relative'}}>
          <button title="Stage Actions" onClick={()=>setMenuOpen(o=>!o)} style={cardIconBtnBase}>
            <Icon name="moreDots" size={15} color={T.attioMuted}/>
          </button>
          <MenuShell open={menuOpen} onClose={()=>setMenuOpen(false)} anchorRight width={210}>
            {/* Select All first, set apart: disabled once every card on screen in the column is
                already selected, or when the column has none. */}
            <MenuItem label="Select All" disabled={allSelected || !ids.length} onClick={pick(()=>onSelectAll(ids))}/>
            {bulk && menuDivider}
            {/* The stage's actions act on every record shown in it — the cards ticked have the
                selection bar. Add Workflow isn't offered on the unmapped bucket: not a stage. */}
            {bulk && bulk.workflow && stage.id !== '__unmapped' && <MenuItem label="Add Workflow" onClick={pick(()=>bulk.workflow(stage))}/>}
            {/* The table's and the selection bar's order: Email, Enroll, Move, Edit, Delete. */}
            {bulk && bulk.email && <MenuItem label="Email" disabled={none} onClick={pick(()=>bulk.email(ids))}/>}
            {bulk && <MenuItem label="Enroll in Email Sequence" disabled={none} onClick={pick(()=>bulk.enroll(ids))}/>}
            {bulk && bulk.movePipeline && <MenuItem label="Move to Pipeline" disabled={none} onClick={pick(()=>bulk.movePipeline(ids))}/>}
            {bulk && bulk.moveStage && <MenuItem label="Move to Stage" disabled={none} onClick={pick(()=>bulk.moveStage(ids))}/>}
            {bulk && <MenuItem label="Edit Properties" disabled={none} onClick={pick(()=>bulk.edit(ids))}/>}
            {bulk && <MenuItem label="Delete" danger disabled={none} onClick={pick(()=>bulk.remove(ids))}/>}
          </MenuShell>
        </div>
      </div>

      {searchOpen && (
        <div style={{padding:'0 10px 12px', flexShrink:0}}>
          <div style={{position:'relative'}}>
            <div style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', display:'flex'}}>
              <Icon name="search" size={12} color={T.gray400}/>
            </div>
            <input autoFocus value={q} onChange={e=>setQ(e.target.value)}
              onKeyDown={e=>{ if(e.key === 'Escape') toggleSearch(); }}
              placeholder={`Search ${stage.label}`}
              style={{width:'100%', padding:'7px 10px 7px 28px', fontSize:12.5, border:`1px solid ${T.borderStrong}`,
                      borderRadius:8, fontFamily:'inherit', color:T.attioText, background:'#fff'}}/>
          </div>
        </div>
      )}

      {/* Each column scrolls on its own vertical axis. */}
      <div style={{flex:1, minHeight:0, overflowY:'auto', overflowX:'hidden', padding:'0 10px 14px', display:'flex', flexDirection:'column', gap:12}}>
        {/* Motion (2026-12-04): each card carries its id (the board's cards glide to their new
            places, board.jsx useListMotion); while a card is dragged over this column, the others
            make room where it will land (`dropBefore`: before that card, null: at the end). */}
        {(() => { const at = dropBefore === undefined ? undefined : dropBefore && shown.some(c => c.id === dropBefore) ? dropBefore : null;
          const room = <div data-motion-id="__drop" aria-hidden="true" style={{height:dropH, borderRadius:10, border:'1.5px dashed #C9CBD1', flexShrink:0, boxSizing:'border-box'}}/>;
          return <>{shown.map(c => <React.Fragment key={c.id}>
            {at === c.id && room}
            <div data-motion-id={c.id}>{renderCard ? renderCard(c, {
              dragging:draggingId===c.id, selectable:selecting, checked:selected.has(c.id), onToggleSelect:()=>onToggleSelect(c.id), onDragStart:(e)=>onCardDragStart(e, c)}) : (
              <ContactCard contact={c} acts={activities[c.id] || []} dragging={draggingId===c.id} actions={actions}
                selectable={selecting} checked={selected.has(c.id)} onToggleSelect={()=>onToggleSelect(c.id)} onOpen={onOpenContact}
                settings={cardSettings} properties={cardProperties}
                onStub={onStub} onDragStart={(e)=>onCardDragStart(e, c)}/>)}</div>
          </React.Fragment>)}{at === null && room}</>; })()}
        {shown.length === 0 && (
          <div style={{
            border:`1px dashed #DCDDE1`, borderRadius:10, padding:'18px 12px',
            fontSize:12.5, color:T.attioFaint, textAlign:'center',
          }}>{needle ? `No ${noun}s match "${q.trim()}"` : `No ${noun}s`}</div>
        )}
      </div>
    </div>
  );
}

/* The records a board shows, in its order: down each stage, left to right, then the ones in no stage —
   for a record's Previous / Next. `records`: the records themselves where `rows` are a list's rows. */
function boardOrder(rows, search, pipeline, records){
  if(!pipeline) return [];
  const byId = records && new Map(records.map(r => [String(r.id), r])), q = (search || '').trim().toLowerCase();
  const list = rows.map(r => byId ? byId.get(String(r.id)) : r).filter(r => r && recordInPipeline(pipeline, r) && (!q || RECORD_SEARCH_KEYS.some(k => boardSearchText(r, k).includes(q))));
  const place = new Map(pipeline.stages.map((s, i) => [s.id, i])), of = (r) => place.get(stageIdOf(pipeline, r)) ?? pipeline.stages.length;
  return list.map((r, i) => ({r, i, s:of(r)})).sort((a, b) => a.s - b.s || a.i - b.i).map(x => x.r);
}
function ContactBoard({rows, search, pipelineId, onChangeStage, actions, onAddToStage, activities, onOpenContact, cardSettings, cardProperties,
                       pipeline: pipelineProp, renderCard, searchKeys = RECORD_SEARCH_KEYS, noun = 'lead', bulk}){
  const pipeline = pipelineProp || pipelineById(pipelineId);
  const [stub, setStub] = React.useState(null);
  /* Selected contact ids across the Board. Select All in a column adds that column's
     (currently visible) cards; each card's checkbox toggles itself. */
  const [selected, setSelected] = React.useState(()=>new Set());
  const [selectingStages, setSelectingStages] = React.useState(()=>new Set());   // columns with selection on
  const setStageOn = (stageId, on) => setSelectingStages(s => { const n = new Set(s); on ? n.add(stageId) : n.delete(stageId); return n; });
  const selectAll = (stageId, ids) => {
    setStageOn(stageId, true);
    setSelected(s => { const n = new Set(s); ids.forEach(id => n.add(id)); return n; });
  };
  /* Clearing a column from its checkbox also leaves selection for that column. */
  const deselectAll = (stageId, ids) => {
    setStageOn(stageId, false);
    setSelected(s => { const n = new Set(s); ids.forEach(id => n.delete(id)); return n; });
  };
  const toggleSelect = (id) => setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  /* Deselect all — and leave selection in every column. Another pipeline starts unselected. */
  const clearSelection = () => { setSelected(s => s.size ? new Set() : s); setSelectingStages(s => s.size ? new Set() : s); };
  React.useEffect(() => { clearSelection(); }, [pipeline.id]);

  /* Card drag between columns. Built on plain mouse events for the same reason the table's
     column reorder is: listeners are attached synchronously on mousedown, so a fast gesture
     can't start before React has committed the drag state. Dragging writes the stage through
     `withStage` (via onChangeStage) — it is the same write path automation would use later. */
  const [drag, setDrag] = React.useState(null); // {id, x, y, overStageId, h}
  const colRefs = React.useRef({});
  const dragRef = React.useRef(null);
  /* Motion (2026-12-04): the card dragged lifts (a copy of it, 102 % with a shadow, follows the
     pointer); the target column makes room where it will land; on the drop the copy settles into
     the card's place (180 ms) — or back, when the move doesn't happen (the same column, a Lost
     Reason asked, a workflow's block). Cards moved another way (Move to Stage) glide (300 ms). */
  const boardRef = React.useRef(null), settle = React.useRef(null);

  const searched = React.useMemo(()=>{
    const q = (search || '').trim().toLowerCase();
    if(!q) return rows;
    return rows.filter(r => searchKeys.some(k => boardSearchText(r, k).includes(q)));
  }, [rows, search]);

  /* Records whose property value matches no stage would otherwise vanish from the board. They
     get a trailing bucket, and only when such records actually exist — it is a safety net for
     unmapped data, not a stage of the pipeline. */
  const buckets = React.useMemo(()=>{
    const m = new Map(pipeline.stages.map(s => [s.id, []]));
    const orphans = [];
    searched.forEach(c => {
      const sid = stageIdOf(pipeline, c);
      if(sid && m.has(sid)) m.get(sid).push(c); else orphans.push(c);
    });
    return {m, orphans};
  }, [searched, pipeline]);

  const beginDrag = (e, contact) => {
    if(e.button !== 0) return;
    const startX = e.clientX, startY = e.clientY, src = e.currentTarget;
    let started = false, lift = null;

    const move = (ev) => {
      if(!started && Math.hypot(ev.clientX-startX, ev.clientY-startY) < 4) return;
      if(!started && src && src.getBoundingClientRect){
        const r = src.getBoundingClientRect();
        lift = src.cloneNode(true); lift.removeAttribute('data-motion-id'); lift.setAttribute('aria-hidden', 'true'); lift.inert = true;
        Object.assign(lift.style, {position:'fixed', left:`${r.left}px`, top:`${r.top}px`, width:`${r.width}px`, margin:'0', zIndex:'95', pointerEvents:'none', opacity:'1',
          transition:'scale var(--hof-fast) var(--hof-out), box-shadow var(--hof-fast) var(--hof-out)'});
        lift.dataset.x = r.left; lift.dataset.y = r.top; lift.dataset.h = r.height;
        document.body.appendChild(lift);
        requestAnimationFrame(() => { lift.style.scale = '1.02'; lift.style.boxShadow = '0 10px 24px rgba(16,24,40,.16)'; });
      }
      started = true;
      if(lift) lift.style.translate = `${ev.clientX - startX}px ${ev.clientY - startY}px`;
      let over = null;
      for(const [sid, el] of Object.entries(colRefs.current)){
        if(!el) continue;
        const r = el.getBoundingClientRect();
        if(ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom){ over = sid; break; }
      }
      const next = {id:contact.id, name:contact.name, x:ev.clientX, y:ev.clientY, overStageId:over, h: lift ? Number(lift.dataset.h) : 0};
      dragRef.current = next;
      setDrag(next);
    };

    const up = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
      const d = dragRef.current;
      if(lift) settle.current = {id:contact.id, lift};   // settled into the card's place on the next render (below)
      if(d && d.overStageId && d.overStageId !== stageIdOf(pipeline, contact)){
        onChangeStage(contact.id, d.overStageId);
      }
      dragRef.current = null;
      setDrag(null);
    };

    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  };

  const columns = pipeline.stages.map(s => ({stage:s, contacts:buckets.m.get(s.id) || []}));
  if(buckets.orphans.length) columns.push({stage:{id:'__unmapped', label:'No stage'}, contacts:buckets.orphans});
  // Where the dragged card will land in the column it's over: its place in the list's order.
  const orderIdx = React.useMemo(() => new Map(searched.map((r, i) => [r.id, i])), [searched]);
  const dropBeforeIn = (stage, list) => {
    if(!drag || !drag.overStageId || drag.overStageId !== stage.id || stage.id === '__unmapped') return undefined;
    const dragged = searched.find(r => r.id === drag.id);
    if(!dragged || stageIdOf(pipeline, dragged) === stage.id) return undefined;
    const mine = orderIdx.get(drag.id), next = list.find(c => (orderIdx.get(c.id) ?? 0) > mine);
    return next ? next.id : null;
  };
  const motionKey = columns.map(c => `${c.stage.id}:${c.contacts.map(x => x.id).join(',')}:${dropBeforeIn(c.stage, c.contacts) ?? '-'}`).join('|');
  useListMotion(boardRef, motionKey, {x:true, ms: drag ? 180 : 300, skip:() => settle.current ? [settle.current.id] : []});
  React.useLayoutEffect(() => {
    const s = settle.current; if(!s) return;
    settle.current = null;
    const el = boardRef.current && boardRef.current.querySelector(`[data-motion-id="${CSS.escape(String(s.id))}"]`);
    const done = () => { s.lift.remove(); if(el) el.style.opacity = ''; };
    if(!el || reduceMotion()){ done(); return; }
    const r = el.getBoundingClientRect(), x0 = Number(s.lift.dataset.x), y0 = Number(s.lift.dataset.y);
    el.style.opacity = '0';
    const a = s.lift.animate([{translate:s.lift.style.translate || '0px 0px', scale:'1.02'}, {translate:`${r.left - x0}px ${r.top - y0}px`, scale:'1'}], {duration:180, easing:MOTION.out, fill:'forwards'});
    a.onfinish = a.oncancel = done; setTimeout(done, 600);
  });

  /* The cards ticked that are on the Board now — what the selection bar counts and acts on (a
     record deleted, or filtered out of the page, isn't one of them). */
  const picked = bulk ? searched.filter(r => selected.has(r.id)).map(r => r.id) : [];
  const forPicked = (fn) => () => fn(picked, clearSelection);
  const pickedActions = !bulk ? [] : [
    // The table's Bulk Actions names and order (bulkActions.jsx), plus the Board's own.
    bulk.email && {label:'Email', onClick:forPicked(bulk.email)},
    {label:'Enroll in Email Sequence', onClick:forPicked(bulk.enroll)},
    bulk.movePipeline && {label:'Move to Pipeline', onClick:forPicked(bulk.movePipeline)},
    bulk.moveStage && {label:'Move to Stage', onClick:forPicked(bulk.moveStage)},
    {label:'Edit Properties', onClick:forPicked(bulk.edit)},
    {label:'Delete', danger:true, onClick:forPicked(bulk.remove)},
  ].filter(Boolean);

  return (
    <div style={{flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden'}}>
      <div ref={boardRef} data-hof-board="" style={{flex:1, minHeight:0, display:'flex', gap:16, alignItems:'stretch', overflowX:'auto', overflowY:'hidden', padding:'20px 24px'}}>
        {columns.map(({stage, contacts}) => (
          <BoardColumn key={stage.id} stage={stage} tone={LOOK_ON ? columnTone(stage, pipeline.stages) : undefined} contacts={contacts} activities={activities || {}}
            dropBefore={dropBeforeIn(stage, contacts)} dropH={drag ? drag.h : 0}
            columnRef={el => { colRefs.current[stage.id] = el; }}
            isDropTarget={!!drag && drag.overStageId === stage.id && stage.id !== '__unmapped'}
            draggingId={drag ? drag.id : null}
            onStub={setStub} actions={actions}
            selected={selected} selectionOn={selectingStages.has(stage.id)}
            onSelectAll={(ids)=>selectAll(stage.id, ids)}
            onDeselectAll={(ids)=>deselectAll(stage.id, ids)}
            onToggleSelect={toggleSelect}
            onOpenContact={onOpenContact}
            cardSettings={cardSettings} cardProperties={cardProperties}
            onAddToStage={onAddToStage ? (stageId)=>onAddToStage(pipeline, stageId) : undefined}
            onCardDragStart={beginDrag}
            renderCard={renderCard} searchKeys={searchKeys} noun={noun} bulk={bulk}/>
        ))}
      </div>

      {/* The selection bar — the table's selection readout and Bulk Actions, under the columns. */}
      {picked.length > 0 && (
        <div style={{display:'flex', alignItems:'center', gap:12, padding:'10px 16px', borderTop:`1px solid ${T.border}`, flexShrink:0, fontSize:13, color:T.blue, background:'#fff'}}>
          {`${picked.length} ${picked.length > 1 ? noun + 's' : noun} selected`}
          <BulkActionsMenu items={pickedActions} width={260}/>
          <StTextAction label="Deselect All" onClick={clearSelection}/>
        </div>
      )}

      {/* While dragging, a copy of the card follows the pointer (motion, 2026-12-04 — it was a name label). */}

      {stub && <StubPanel title={stub} onClose={()=>setStub(null)}/>}
    </div>
  );
}

/* The toolbar dropdown button (pipeline, whose activities, people): one size wherever they sit together. */
const toolbarDropdownBtn = (open) => ({display:'inline-flex', alignItems:'center', gap:6, height:32, boxSizing:'border-box', border:`1px solid ${T.borderStrong}`,
  background: open ? T.headerBg : '#fff', borderRadius:8, padding:'0 10px 0 12px', fontSize:13, fontFamily:'inherit', color:T.gray800, cursor:'pointer', maxWidth:220, whiteSpace:'nowrap'});
/* The pipeline button (2026-12-29, Mohsin; it was a dropdown beside Table / Board): in the list's
   second row, opposite Search and Filters (Merge Cases and Workflow Violations are in the first, beside
   Table / Board), and made as they are — the pipeline icon, its name, how many records it holds here (the view's filters and search
   applied). The Board names the pipeline it shows; the Table lists every one: "All Pipelines", and one
   picked narrows the table until All Pipelines, another view, or the Board (which then opens on it).
   Its menu: each pipeline with its number; a search box once there are more than 10. */
function PipelineButton({pipelines, value, count, onChange, all}){
  const [open, setOpen] = React.useState(false), [q, setQ] = React.useState('');
  useEscapeClose(() => setOpen(false), open);
  if(!pipelines.length) return null;
  const current = value && pipelines.find(p => p.id === value), name = current ? current.label : 'All Pipelines', n = count(current ? current.id : null);
  const rows = [...(all ? [{id:null, label:'All Pipelines'}] : []), ...pipelines].filter(p => !q.trim() || String(p.label).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <span style={{position:'relative', display:'inline-flex', minWidth:0}} onMouseDown={e=>e.stopPropagation()}>
      <button className="hof-press" onClick={()=>{ setQ(''); setOpen(o => !o); }} aria-expanded={open} aria-haspopup="menu" data-tip="Pipeline" aria-label={`Pipeline: ${name} (${n})`}
        style={{...TOOL_ICON_BUTTON, width:'auto', maxWidth:320, padding:'0 8px', background: open ? T.headerBg : '#fff', fontSize:13, fontFamily:'inherit', color:T.attioText}}>
        <Icon name="kanbanView" size={15} color={T.attioText}/>
        <span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{name}</span>
        <PopCount n={n.toLocaleString('en-US')} style={{flexShrink:0, minWidth:18, height:18, padding:'0 5px', boxSizing:'border-box', borderRadius:9999, background:T.attioText, color:'#fff', fontSize:11, fontWeight:700,
          display:'inline-flex', alignItems:'center', justifyContent:'center'}}/>
      </button>
      <MenuShell open={open} onClose={()=>setOpen(false)} anchorRight width={300}>
        {pipelines.length > 10 && <input autoFocus value={q} onChange={e=>setQ(e.target.value)} placeholder="Search pipelines" aria-label="Search pipelines"
          style={{width:'100%', boxSizing:'border-box', height:32, padding:'0 10px', marginBottom:4, fontSize:13, fontFamily:'inherit', color:T.attioText, border:`1px solid ${T.borderStrong}`, borderRadius:8, outline:'none'}}/>}
        <div role="menu" style={{maxHeight:320, overflowY:'auto'}}>
          {rows.map(p => { const on = (current ? current.id : null) === p.id; return (
            <button key={p.id || 'all'} role="menuitemradio" aria-checked={on} onClick={()=>{ setOpen(false); if(!on) onChange(p.id); }}
              style={{display:'flex', alignItems:'center', gap:8, width:'100%', padding:'7px 10px', border:'none', borderRadius:6, background:'transparent', cursor:'pointer', textAlign:'left', fontFamily:'inherit', fontSize:13, color:T.attioText}}>
              <span style={{flex:1, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}} title={p.label}>{p.label}</span>
              <span style={{flexShrink:0, fontSize:12, color:T.attioMuted, fontVariantNumeric:'tabular-nums'}}>{count(p.id).toLocaleString('en-US')}</span>
              <span style={{width:14, flexShrink:0, display:'flex'}}>{on && <Icon name="check" size={13} color={T.attioBlue}/>}</span>
            </button>); })}
          {!rows.length && <div style={{padding:'7px 10px', fontSize:13, color:T.gray400}}>No matches</div>}
        </div>
      </MenuShell>
    </span>
  );
}
/* A list's pipeline (Leads, Deals, Customers): which one the Table is narrowed to — kept only while it's
   on screen, never in the view —, what it then lists, and the button. `rows` are the filtered rows,
   `recordOf(row)` the record, `rowOf(row)` the row the table searches. */
function useListPipeline({mode, setMode, pipelineId, setPipelineId, pipelines, rows, search, searchKeys, viewId, recordOf = (r)=>r, rowOf = (r)=>r}){
  const [picked, setPicked] = React.useState(null), board = mode === 'board';
  React.useEffect(() => setPicked(null), [viewId]);
  const narrow = !board && picked ? pipelines.find(p => p.id === picked) || null : null;
  const listed = React.useMemo(() => narrow ? rows.filter(r => { const x = recordOf(r); return !!x && recordInPipeline(narrow, x); }) : rows, [rows, narrow]);
  const counts = React.useMemo(() => {
    const q = (search || '').trim().toLowerCase(), by = new Map(pipelines.map(p => [p.id, 0])); let all = 0;
    if(pipelines.length) rows.forEach(r => { const x = recordOf(r); if(!x) return;
      if(q && !(board ? RECORD_SEARCH_KEYS.some(k => boardSearchText(x, k).includes(q)) : (row => searchKeys.some(k => String(row[k] || '').toLowerCase().includes(q)))(rowOf(r)))) return;
      all++; pipelines.forEach(p => { if(recordInPipeline(p, x)) by.set(p.id, by.get(p.id) + 1); }); });
    return {all, by};
  }, [rows, pipelines, search, board]);
  const shown = board ? (pipelines.find(p => p.id === pipelineId) || pipelines[0] || {}).id : narrow ? narrow.id : null;
  return {listed, narrowedTo:narrow ? narrow.id : null,
    setMode:(m) => { if(m === 'board' && narrow) setPipelineId(narrow.id); setPicked(null); setMode(m); },
    button:<PipelineButton pipelines={pipelines} value={shown} all={!board} count={(id) => id == null ? counts.all : counts.by.get(id) || 0} onChange={board ? setPipelineId : setPicked}/>};
}

Object.assign(window, {RECORD_SEARCH_KEYS, boardSearchText, boardOrder, REMOVED_CONTACT_STAGES, LEAD_STAGE_VALUES, withoutRemovedStage, 
  CONTACT_TYPE_STAGES, PIPELINES, pipelineById, setContactPipelines, stageIdOf, withStage,
  setObjectNames, typePlural, typeSingular, typeNoun, workspaceHasType, profileHolderId,
  setOwnerLabels, ownerLabel, setProfileHolders, STATUS_TONES, columnTone, StageDot, StageName, stageTypeNamed, STAGE_TYPES, CLOSED_STAGE_TYPES, stageTypeOf, isClosedStage, stageLimit, stageTypeLabel, withStageType, setStagePipelines, recordStageType, pipelineValueText, 
  lostStageMove, LostReasonModal, askLostReason, withLostReason,
  ContactBoard, PipelineButton, useListPipeline, toolbarDropdownBtn, ContactName, ContactCard, COLUMN_BG,
});
