/* HOF Pulse ERP — Contact Side Panel Settings.

   Same pattern as Board Card Settings (shared SettingsModalShell, settingsKit.jsx): four
   sections whose left-nav order IS their order in the panel, each configured in the middle,
   with a live preview of the panel body on the right. The profile (name, email, phone) always
   stays at the top and is not a section.

   Quick Actions: which actions show, in what order — and (2026-11-17) one of them may be the
   Primary: it shows beneath the icons as a filled button with its icon and name, not among them.
   Choosing one shows it; choosing it again, or unticking it, leaves none (`primaryAction`). To
   start with: a contact's Create Deal, a deal's Create Customer, a customer's Call.

   Properties (2026-11-19, as Card Settings' ordered properties): the ticked ones on top, dragged
   among themselves; the unticked below them — a property ticked far down joins the end of the
   ticked, no long drag up (DragCheckList `tickedFirst`). Above the list, a property search (the
   matches only tick on or off) and Select All / Deselect All.

   One setting for every contact, in both the side panel and the full page's left column —
   they are the same component, so they never differ. Opened from Layout Settings in the
   contact's ⋯ menu; applies on Apply. */

const PANEL_SECTIONS = {
  avatarSubtitle:    'Avatar subtitle',   // fixed: what shows under the name (not a place in the layout)
  cardStyle:         'Card Style',        // fixed: the header card's look — Dark or Light (2026-11-18)
  quickActions:      'Quick Actions',
  dropdowns:         'Dropdowns',
  contactProperties: 'Lead Properties',
};

// The side panel's header card: dark (to start with) or light (contactDetail.jsx PanelHeroCard).
const CARD_STYLES = [{value:'dark', label:'Dark'}, {value:'light', label:'Light'}];
// The shared quick actions (contactActions.jsx) — the same set and labels as the card and the ⋯ menu.
const PANEL_QUICK_ACTIONS = quickActionLabels('contacts');

/* The side panel's Contact Properties, in their existing order. Contact Owner and Associated
   Deals are clickable (relationship) properties — see CLICKABLE_PROPERTIES. */
const PANEL_PROPERTIES = [
  {key:'owner',         label:'Lead Owner'},
  {key:'ownerAssigned', label:'Owner Assignment Date'},
  {key:'ownerAssignedBy', label:'Owner Assigned By'},
  {key:'ownerChanged',  label:'Owner Change Date'},
  {key:'contactType',   label:'Type of Lead'},
  // The lead's manual pipeline and stage (2026-11-27) — while Leads have one, as on a deal's panel.
  {key:'pipeline',      label:'Lead Pipeline'},
  {key:'stage',         label:'Lead Stage'},
  {key:'profileType',   label:'Customer Profile Type'},
  {key:'created',       label:'Created Date'},
  {key:'lastContacted', label:'Last Contacted'},
  {key:'lastActivity',  label:'Last Activity Date'},
  {key:'source',        label:'Source'},
  {key:'jobTitle',      label:'Job Title'},
  {key:'city',          label:'City'},
  {key:'country',       label:'Country'},
  {key:'deals',         label:'Associated Deals'},
  {key:'customers',     label:'Associated Customers'},
  {key:'referrer',      label:'Referred By'},   // the record a referral lead was created from (2026-11-23): shown to start with, a link
];

/* The panel's Contact Properties from Settings: the list above (labels from Settings; the worked-out
   ones — owner dates, Associated Deals — keep theirs), then every other Contact property (name,
   email and phone are the panel's header). Like Deals: a property added since the settings were
   saved joins the end — a custom one shown, a built-in one hidden (the default panel is unchanged). */
const CONTACT_PANEL_DERIVED = {ownerAssigned:'Owner Assignment Date', ownerAssignedBy:'Owner Assigned By', ownerChanged:'Owner Change Date', deals:'Associated Deals', customers:'Associated Customers', profileType:'Customer Profile Type'};
const contactPanelProperties = (props) => {
  const prop = (k) => (props || []).find(p => p.key === k);
  const base = PANEL_PROPERTIES.filter(p => CONTACT_PANEL_DERIVED[p.key] || !props || prop(p.key))
    .map(p => ({key:p.key, label:(prop(p.key) || {}).label || CONTACT_PANEL_DERIVED[p.key] || p.label}));
  const extra = (props || []).filter(p => !['name', 'email', 'phone'].includes(p.key) && !base.some(b => b.key === p.key))
    .map(p => ({key:p.key, label:p.label, system:!!p.system}));
  return [...base, ...extra];
};
// Properties added since a panel's settings were saved: at the end — Owner Assigned By beside Owner Assignment Date.
const withAddedPanelProperties = (list, added) => {
  const by = added.find(p => p.key === 'ownerAssignedBy'), at = list.findIndex(p => p.key === 'ownerAssigned'), rest = added.filter(p => p !== by);
  return by && at >= 0 ? [...list.slice(0, at + 1), by, ...list.slice(at + 1), ...rest] : [...list, ...added];
};
// (And the panel's primary quick action, where none was ever set — contactActions.jsx withPrimaryAction: Create Deal.)
const withContactPanelProperties = (saved, props) => {
  const settings = withPrimaryAction(saved, 'contacts');
  const known = settings.contactProperties.map(p => p.key);
  // Lead Pipeline / Lead Stage join shown, as a deal's Pipeline and Stage are (2026-11-27).
  const added = contactPanelProperties(props).filter(p => !known.includes(p.key)).map(p => ({key:p.key, enabled:!p.system || ['pipeline', 'stage'].includes(p.key)}));
  return added.length ? {...settings, contactProperties:withAddedPanelProperties(settings.contactProperties, added)} : settings;
};

/* Defaults reproduce today's panel: the four quick actions, the summary, View Activity (now a
   dropdown showing the latest 10), and every Contact Property in its existing order. */
/* `subtitle`: the property shown under the contact's name ('' = none); Job Title by default. */
const DEFAULT_PANEL_SETTINGS = () => withPrimaryAction({
  subtitle: 'jobTitle',
  order: ['quickActions', 'dropdowns', 'contactProperties'],   // Smart Summary moved to the Overview (2026-11-23 — overviewSettings.jsx RecordSmartSummary)
  quickActions: defaultQuickActions('contacts'),
  smartSummary: {enabled:false},
  dropdowns: [{id:'d-all', type:'all', enabled:false, count:10}],
  contactProperties: PANEL_PROPERTIES.map(p => ({key:p.key, enabled:true})),
}, 'contacts');

/* Summary and Activity off in the side panel (2026-11-18): Smart Summary and every
   activity dropdown switched off — new settings start so, saved ones are switched off once
   (`quietPanel`), and either can be switched back on in Side Panel Settings. */
const QUIET_PANEL_V = 1;
const quietPanelSettings = (s) => !s || typeof s !== 'object' || (s.quietPanel || 0) >= QUIET_PANEL_V ? s
  : {...s, quietPanel:QUIET_PANEL_V, smartSummary:{...(s.smartSummary || {}), enabled:false}, dropdowns:(s.dropdowns || []).map(d => ({...d, enabled:false}))};

/* A draggable checkbox list — Quick Actions, Dropdowns and Contact Properties all use it. */
/* onChange receives an updater (list => next list), so quick successive changes never overwrite
   each other. */
/* `tickedFirst` (property lists, 2026-11-19): the ticked ones on top in their order, the only ones
   dragged; the unticked below a line. Ticking one puts it at the end of the ticked; unticking, at
   the top of the unticked. */
const tickedFirstOrder = (list) => [...list.filter(x => x.enabled), ...list.filter(x => !x.enabled)];
function DragCheckList({items, labelOf, onChange, right, tickedFirst}){
  const arrange = tickedFirst ? tickedFirstOrder : (l) => l;
  const change = (fn) => onChange(list => arrange(fn(arrange(list))));
  const drag = useDragReorder((from, to) => change(list => moveItem(list, from, to)));
  const idOf = (x) => x.id || x.key;
  const shown = arrange(items), ticked = shown.filter(x => x.enabled).length;
  return shown.map((it, i) => {
    const movable = !tickedFirst || it.enabled;
    return (
      <React.Fragment key={idOf(it)}>
        {tickedFirst && i === ticked && i > 0 && <div style={{borderTop:`1px solid ${T.border}`, margin:'6px 6px'}}/>}
        <SettingsCheckRow label={labelOf(it)} checked={it.enabled}
          onToggle={()=>change(list => list.map(x => idOf(x) === idOf(it) ? {...x, enabled:!x.enabled} : x))}
          drag={movable ? drag.props(i) : null} dragOver={movable && drag.over === i} handleSpace={tickedFirst} right={right && right(it)}/>
      </React.Fragment>
    );
  });
}

/* `kind`: another record's panel (Deals) — its sections, quick action labels, dropdowns, its
   properties section (`propertiesKey` and `properties`) and preview. The Contact panel's by default. */
const CONTACT_PANEL_KIND = {
  object:'contacts', sections:PANEL_SECTIONS, quickActionLabels:PANEL_QUICK_ACTIONS, dropdowns:CARD_DROPDOWNS,
  // Read when the modal opens: the Contact properties are defined in contacts.jsx, loaded after this file.
  get subtitleOptions(){ return CONTACT_PROPERTIES.filter(p => p.key !== 'name').map(p => ({value:p.key, label:p.label})); },
  propertiesKey:'contactProperties', properties:PANEL_PROPERTIES,
  renderPreview:(draft, sample) => sample && sample.contact && <ContactDetailBody contact={sample.contact} acts={sample.acts || []} settings={draft} actions={{}}
    onStub={()=>{}} onCopied={()=>{}}/>,
};
// The Contact panel's kind, with its properties from Settings.
const contactPanelKind = (props) => {
  const list = contactPanelProperties(props);
  return {...CONTACT_PANEL_KIND, properties:list,
    subtitleOptions:(props || []).filter(p => p.key !== 'name').map(p => ({value:p.key, label:p.label})),
    renderPreview:(draft, sample) => sample && sample.contact && <ContactDetailBody contact={sample.contact} acts={sample.acts || []} settings={draft} actions={{}}
      panelProperties={list} onStub={()=>{}} onCopied={()=>{}}/>};
};
function PanelSettingsModal({draft, setDraft, sample, onApply, onClose, kind = CONTACT_PANEL_KIND, layoutBar, footerLeft}){
  const [section, setSection] = React.useState(draft.order[0]);
  /* Properties (2026-11-19): a search over them, as Card Settings' — while searching, the matches
     only tick on or off — and Select All / Deselect All for the whole list. */
  const [query, setQuery] = React.useState('');
  const propList = draft[kind.propertiesKey] || [];
  const q = query.trim().toLowerCase();
  const flipProp = (key) => set(kind.propertiesKey, list => tickedFirstOrder(tickedFirstOrder(list).map(x => x.key === key ? {...x, enabled:!x.enabled} : x)));
  const allOn = propList.length > 0 && propList.every(x => x.enabled);
  const setAllProps = (on) => set(kind.propertiesKey, list => list.map(x => ({...x, enabled:on})));
  const [addOpen, setAddOpen] = React.useState(false);
  const set = (key, value) => setDraft(d => ({...d, [key]: typeof value === 'function' ? value(d[key]) : value}));
  const dropdownOf = (type) => kind.dropdowns.find(d => d.key === type);
  const propLabel = (k) => (kind.properties.find(p => p.key === k) || {}).label || k;
  const missing = kind.dropdowns.filter(dd => !draft.dropdowns.some(x => x.type === dd.key));
  const preview = kind.renderPreview(draft, sample);
  // Quick Actions: the list, and the one that's Primary (it's always a shown one).
  const quickOf = (d) => normalizeQuickActions(d.quickActions, kind.object || 'contacts');
  const setQuick = (v) => setDraft(d => { const next = typeof v === 'function' ? v(quickOf(d)) : v, kept = d.primaryAction && next.some(x => x.key === d.primaryAction && x.enabled);
    return {...d, quickActions:next, primaryAction: kept ? d.primaryAction : null}; });
  const togglePrimary = (key) => setDraft(d => d.primaryAction === key ? {...d, primaryAction:null}
    : {...d, primaryAction:key, quickActions:quickOf(d).map(x => x.key === key ? {...x, enabled:true} : x)});

  return (
    <SettingsModalShell title="Side Panel Settings" sections={kind.sections} order={draft.order.filter(id => id !== 'smartSummary')}
      onReorder={(from, to)=>set('order', o => moveItem(o, from, to))}
      section={section} onSection={(id)=>{ setSection(id); setQuery(''); }} onApply={onApply} onClose={onClose} layoutBar={layoutBar} footerLeft={footerLeft}
      toolbar={section === kind.propertiesKey && (
        <div style={{padding:'0 20px 8px', display:'flex', alignItems:'center', gap:12}}>
          <div style={{position:'relative', flex:1, minWidth:0}}>
            <div style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', display:'flex'}}>
              <Icon name="search" size={13} color={T.gray400}/>
            </div>
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search properties" aria-label="Search properties"
              style={{width:'100%', padding:'8px 10px 8px 30px', fontSize:13, fontFamily:'inherit', border:`1px solid ${T.borderStrong}`, borderRadius:8}}/>
          </div>
          <button type="button" onClick={()=>setAllProps(!allOn)} className={LINK_CLASS}
            style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:13, color:T.attioText, whiteSpace:'nowrap', flexShrink:0}}>
            {allOn ? 'Deselect All' : 'Select All'}</button>
        </div>
      )} fixed={['avatarSubtitle', ...(HERO_LIGHT_ONLY ? [] : ['cardStyle'])].filter(id => kind.sections[id])}
      preview={preview && (
        <div style={{background:'#fff', border:`1px solid ${T.borderStrong}`, borderRadius:10, padding:'16px 14px'}}>{preview}</div>
      )}>

      {section === 'avatarSubtitle' && (
        <div style={{padding:'4px 6px', maxWidth:320}}>
          <label style={fieldLabel}>Subtitle</label>
          <FormSelect value={draft.subtitle ?? ''} placeholder="Select subtitle" options={kind.subtitleOptions} onChange={v=>set('subtitle', v)}/>
        </div>
      )}

      {section === 'cardStyle' && (
        <div style={{padding:'4px 6px', maxWidth:320}}>
          <label style={fieldLabel}>Card Style</label>
          <FormSelect value={draft.cardStyle || 'dark'} options={CARD_STYLES} onChange={v=>v && set('cardStyle', v)}/>
        </div>
      )}

      {section === 'quickActions' && (
        <DragCheckList items={quickOf(draft)} labelOf={it => kind.quickActionLabels[it.key]} onChange={setQuick}
          right={it => { const on = draft.primaryAction === it.key;
            // As the dashboard's Pin as first; picking the Primary again clears it.
            return <label style={{display:'flex', alignItems:'center', gap:6, fontSize:12.5, color: on ? T.attioText : T.attioMuted, cursor:'pointer', flexShrink:0}}>
              <input type="radio" checked={on} onClick={()=>togglePrimary(it.key)} onChange={()=>{}} aria-label={`Make ${kind.quickActionLabels[it.key]} the primary action`}
                style={{margin:0, width:14, height:14, accentColor:T.black, cursor:'pointer'}}/>Primary
            </label>; }}/>
      )}



      {section === 'dropdowns' && (<>
        <DragCheckList items={draft.dropdowns} labelOf={it => dropdownOf(it.type).setting} onChange={v=>set('dropdowns', v)}
          right={it => (<>
            <ItemsInput value={it.count} disabled={!it.enabled}
              onChange={n=>set('dropdowns', ds => ds.map(x => x.id === it.id ? {...x, count:n} : x))}/>
            <button title="Remove dropdown" onClick={()=>set('dropdowns', ds => ds.filter(x => x.id !== it.id))}
              style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4, flexShrink:0}}>
              <Icon name="trash" size={15} color={T.gray600}/>
            </button>
          </>)}/>
        {draft.dropdowns.length === 0 && <div style={{fontSize:12.5, color:T.gray400, padding:'8px 6px'}}>No dropdowns yet</div>}
        {/* Add one of the dropdown types not already in the list. */}
        <div style={{position:'relative', alignSelf:'flex-start', padding:'4px 6px'}}>
          <button disabled={!missing.length} onClick={()=>setAddOpen(o=>!o)} className={missing.length ? LINK_CLASS : undefined}
            style={{display:'flex', alignItems:'center', gap:6, border:'none', background:'transparent', padding:'4px 0',
                    cursor: missing.length ? 'pointer' : 'default', fontSize:13, fontFamily:'inherit',
                    color: missing.length ? T.attioText : T.gray400}}>
            <Icon name="plus" size={13} color={missing.length ? T.attioText : T.gray400}/> Add Dropdown
          </button>
          <MenuShell open={addOpen} onClose={()=>setAddOpen(false)} width={200}>
            {missing.map(dd => (
              <MenuItem key={dd.key} label={dd.setting} onClick={()=>{
                setAddOpen(false);
                set('dropdowns', ds => [...ds, {id:`d-${dd.key}`, type:dd.key, enabled:true, count:10}]);
              }}/>
            ))}
          </MenuShell>
        </div>
      </>)}

      {section === kind.propertiesKey && !q && (
        <DragCheckList tickedFirst items={propList} labelOf={it => propLabel(it.key)} onChange={v=>set(kind.propertiesKey, v)}/>
      )}
      {section === kind.propertiesKey && q && propList.filter(it => String(propLabel(it.key)).toLowerCase().includes(q)).map(it =>
        <SettingsCheckRow key={it.key} label={propLabel(it.key)} checked={it.enabled} onToggle={()=>flipProp(it.key)}/>)}
      {section === kind.propertiesKey && q && !propList.some(it => String(propLabel(it.key)).toLowerCase().includes(q)) && (
        <div style={{fontSize:12.5, color:T.gray400, padding:'8px 6px'}}>No properties match "{query.trim()}"</div>
      )}
    </SettingsModalShell>
  );
}

Object.assign(window, {quietPanelSettings, PanelSettingsModal, DEFAULT_PANEL_SETTINGS, PANEL_PROPERTIES, DragCheckList, tickedFirstOrder, contactPanelProperties, withContactPanelProperties, contactPanelKind});
