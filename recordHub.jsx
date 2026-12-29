/* HOF Pulse ERP — The record hub: every record's activity, in one place.

   Contacts, Deals and Customers each keep their own activity (App). The hub is the one way the
   workspace-wide pages (Tools → Calls, Tasks, Emails, Meetings, Notes, Quotes, Documents), the
   email composer, files, quotations and documents read and change it — so a call logged from Tools → Calls is the
   same activity a contact's Calls tab shows, and the other way round. Deal and Customer activity
   goes through the workflow engine (App), so workflows see it as they see any other.

   `hub` (App): {data, records:{contacts, deals, customers}, activities:{…}, add, update, remove,
   openRecord, quotes, setQuotes, documents, setDocuments}. The provider adds the overlays every
   page shares: the email composer, the call window and the quotation builder.
   `hub.leadCreation` (App): how a new lead is saved from a form outside the Leads page — Create
   Referral Lead on a customer (contacts.jsx ReferralLeadForm). `hasReferralLink`: whether a record
   has a referral link on either side. `hub.recordForms` (App, 2026-11-27): {saveNew(object, values,
   association, extra) → the record, setLinks(object, id, {[type]: ids})} — how every Add and Edit
   form of Leads, Deals and Customers saves a record with its links.
   One call window (2026-11-27): every call — from any record type, any page — is `hub.startCall`,
   one at a time, and offers Run Customer Profile when the record has a person (hubProfileHolder).
   `hub.offerProfile(object, id, holderId)`: after Create Deal on any record type, the person without a
   Customer Profile is offered one. Go to <Type> (contactActions.jsx goToLinked, event `hof-go-to`):
   one record opens, several open a menu of them where the click was.
   `hub.removeActivity` (Delete on an activity, from wherever it's shown) also takes a meeting that
   is a real Google Calendar event off that calendar (2026-11-30, booking.jsx googleMeetingDeleted), and
   emails everyone in a meeting still to come that it's cancelled (2026-12-23). */

const RecordHubCtx = React.createContext(null);
const useRecordHub = () => React.useContext(RecordHubCtx);

const HUB_OBJECTS = ['contacts', 'deals', 'customers'];
// The open workspace's record types (HOF Partners: Leads and Customers — no Contacts), each by its name there.
const hubObjects = () => HUB_OBJECTS.filter(workspaceHasType);
const HUB_NOUN = {get contacts(){ return typeSingular('contacts', 'Lead'); }, get deals(){ return typeSingular('deals', 'Deal'); }, get customers(){ return typeSingular('customers', 'Customer'); }};

const hubRecord = (hub, object, id) => hub && ((hub.records[object] || []).find(r => r.id === id) || null);
/* Who a record's email and calls reach: the contact itself; a customer's own details, else its
   person's (its first contact); a deal's first contact with an email address, else its first
   contact — and without one with an email, the deal's own Email (2026-11-19, as the dev build:
   most deals there have no contact). The To of a quote, an email and a meeting invite. */
function hubRecordPerson(hub, object, id){
  const r = hubRecord(hub, object, id);
  if(!r) return null;
  const contactOf = (cid) => cid != null ? hubRecord(hub, 'contacts', cid) : null;
  if(object === 'contacts') return {name:r.name, email:r.email || '', phone:r.phone || ''};
  if(object === 'customers'){ const c = contactOf(personIdOf(r)); return {name:r.name, email:r.email || (c && c.email) || '', phone:r.phone || (c && c.phone) || ''}; }
  const linked = contactIdsOf(r).map(contactOf).filter(Boolean);
  const c = linked.find(x => String(x.email || '').trim()) || linked[0] || null;
  return {name: c ? c.name : r.name, email:(c && String(c.email || '').trim()) || r.email || '', phone:(c && c.phone) || r.phone || ''};
}
/* The record that holds a record's Customer Profile (board.jsx profileHolderId — a lead itself, a
   deal's or customer's person), or null when it has none: what Run Customer Profile fills after a
   call (2026-11-27, every record type alike). */
function hubProfileHolder(hub, object, id){
  const r = hubRecord(hub, object, id), hid = profileHolderId(object, r);
  if(hid == null) return null;
  return ((hub.records[recordObjectOf(hid)] || []).find(x => sameId(x.id, hid))) || null;
}
/* Does a record have a referral link, on either side (2026-11-23 — what a quote's Referral Discount
   is offered on, quotes.jsx)? The record itself, or its person — a deal's or customer's first lead —
   was referred by a record that still exists (`referredBy`, dataModel.jsx referrerOf), or is the
   referrer of some record (referralsOf). Pure: read from `hub.records` only. */
function hasReferralLink(hub, object, record){
  const records = hub && hub.records;
  if(!records || !record) return false;
  const pid = object === 'contacts' ? null : personIdOf(record);
  const person = pid == null ? null : (records.contacts || []).find(c => sameId(c.id, pid)) || null;
  return [[object, record], ...(person ? [['contacts', person]] : [])].some(([o, r]) => !!referrerOf(records, r) || referralsOf(records, o, r.id).length > 0);
}
// Every activity of the workspace (of one type), with the record it's on.
const hubActivities = (hub, type) => HUB_OBJECTS.flatMap(object => Object.entries((hub && hub.activities[object]) || {}).flatMap(([rid, list]) => {
  const record = (hub.records[object] || []).find(r => String(r.id) === String(rid));
  if(!record) return [];
  return (list || []).filter(a => !type || a.type === type).map(act => ({object, recordId:record.id, record, act}));
}));
// Where an activity lives: {object, recordId} (it may be on another record than the one shown — an associated feed).
const hubFindActivity = (hub, actId) => {
  for(const object of HUB_OBJECTS){
    const hit = Object.entries((hub && hub.activities[object]) || {}).find(([, list]) => (list || []).some(a => a.id === actId));
    if(hit){ const r = (hub.records[object] || []).find(x => String(x.id) === String(hit[0])); return {object, recordId: r ? r.id : hit[0]}; }
  }
  return null;
};
/* Deleting an activity from wherever it's shown (a record's tabs, Tools pages): ⋯ → Delete asks
   first, then removes it from its record (DetailMoreMenu). */
const ActivityDeleteCtx = React.createContext(null);
const useActivityDelete = () => React.useContext(ActivityDeleteCtx);
/* A record as a choice in a picker (SearchableSelect): its name, with its email and phone under it
   and searched too — names repeat, so a record is found by its email or phone as well (2026-11-18,
   every record picker in the CRM). */
const recordOption = (r, extra) => { const reach = [r.email, r.phone].map(x => String(x || '').trim()).filter(Boolean);
  return {value:r.id, label:r.name || '—', ...(reach.length ? {sub:reach.join(' · '), search:reach.join(' ')} : {}), ...(extra || {})}; };
/* The records a person may see (2026-12-01, the permissions audit): `hub.visible` — Records → View
   applied once in App (app.jsx). Whatever lists, picks, names or opens records reads this; `hub.records`
   is every record, for the rules and the hosts. `recordSeen(object, id)`: the same, outside React
   (Go to, a record's name as a link) — App sets it each render. */
const hubSeen = (hub) => (hub && (hub.visible || hub.records)) || {};
let HUB_CAN_SEE = null;
const setHubCanSee = (fn) => { HUB_CAN_SEE = fn || null; };
const recordSeen = (object, id) => !HUB_CAN_SEE || HUB_CAN_SEE(object, id);
const hubRecordOptions = (hub, object) => (hubSeen(hub)[object] || []).map(r => recordOption(r));

/* A record to attach something to: the Object (Contact / Deal / Customer — the workspace's), then
   the record. `value`: {object, id}. `can`: lists only the records it allows. */
function RecordPicker({value, onChange, objects: given, can}){
  const hub = useRecordHub();
  const objects = (given || HUB_OBJECTS).filter(workspaceHasType).filter(recordTypeCan);   // only the record types they may see
  const v = value && objects.includes(value.object) ? value : {object:objects[0], id:null};
  const seg = (o) => (
    <button key={o} type="button" role="radio" aria-checked={v.object === o} onClick={()=>onChange({object:o, id:null})}
      style={{border:'none', cursor:'pointer', padding:'5px 12px', fontSize:12.5, fontWeight:500, fontFamily:'inherit',
        background: v.object === o ? T.black : 'transparent', color: v.object === o ? '#fff' : T.gray600}}>{HUB_NOUN[o]}</button>
  );
  return (
    <div style={{display:'flex', flexDirection:'column', gap:8}}>
      {objects.length > 1 && <div role="radiogroup" aria-label="Record type" style={{display:'inline-flex', alignSelf:'flex-start', border:`1px solid ${T.borderStrong}`, borderRadius:8, overflow:'hidden'}}>
        {objects.map(seg)}
      </div>}
      <SearchableSelect value={v.id ?? ''} options={hubRecordOptions(hub, v.object).filter(o => !can || can(v.object, hubRecord(hub, v.object, o.value)))} onChange={(id)=>onChange({object:v.object, id})}
        placeholder={`Select ${HUB_NOUN[v.object].toLowerCase()}`} searchPlaceholder={`Search ${HUB_NOUN[v.object].toLowerCase()}s`}/>
    </div>
  );
}

/* A record's name as a link that opens it on its own page. */
/* The record whose page (or side panel) is open — {object, id}, given by the record shell
   (contactDetail.jsx). Inside its own page a record is never a link: its name is plain text.
   `{all:true}` (a record's activity, activityViews.jsx — 2026-11-19): no record is a link there. */
const OpenRecordCtx = React.createContext(null);
function useIsOpenRecord(object, id){
  const open = React.useContext(OpenRecordCtx);
  if(open && open.all) return true;
  return !!(open && object && open.object === object && id != null && String(open.id) === String(id));
}
function HubRecordLink({object, id, name}){
  const hub = useRecordHub();
  // Its own page, or a record they may not see (Records → View): its name, not a link.
  if(useIsOpenRecord(object, id) || !recordSeen(object, id)) return <span style={{color:T.attioText, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{name}</span>;
  return <ContactName name={name} onOpen={()=>hub && hub.openRecord(object, id, 'panel')} style={{fontSize:'inherit', fontWeight:400}}/>;
}

/* The provider: the hub plus the overlays every page shares. */
function RecordHubProvider({value, children}){
  const [composer, setComposer] = React.useState(null);   // {object, id, replyTo?, initial?} | {recipients, onSent?} — several records
  const [call, setCall] = React.useState(null);           // {object, id}
  const [profileRun, setProfileRun] = React.useState(null);   // {object, id, holderId, call} — Run Customer Profile from a call
  const [profileOffer, setProfileOffer] = React.useState(null);   // {object, id, holderId} — after Create Deal, a person without a profile
  const profileForms = useProfileForms();
  /* Go to <Type> (contactActions.jsx goToLinked, 2026-11-27): one record opens on its page; several,
     a menu of them where the click was. */
  const [goTo, setGoTo] = React.useState(null);   // {object, records, x, y}
  const pointer = React.useRef({x:0, y:0}), openRef = React.useRef(null);
  openRef.current = value.openRecord;
  React.useEffect(() => {
    const down = (e) => { pointer.current = {x:e.clientX, y:e.clientY}; };
    const go = (e) => { const d = e.detail || {}, list = d.records || [];
      if(list.length === 1) return openRef.current(d.object, list[0].id, 'full');
      if(list.length > 1) setGoTo({object:d.object, records:list, ...pointer.current}); };
    document.addEventListener('pointerdown', down, true); window.addEventListener('hof-go-to', go);
    return () => { document.removeEventListener('pointerdown', down, true); window.removeEventListener('hof-go-to', go); };
  }, []);
  useEscapeClose(() => setGoTo(null), !!goTo);
  const [quote, setQuote] = React.useState(null);         // {mode:'new', object, id} | {mode:'edit', id}
  const [quoteSign, setQuoteSign] = React.useState(false);   // opened to be signed by its consultant
  const [quoteOpen, setQuoteOpen] = React.useState(null); // the quote open as a page (quotes.jsx QuoteScreen)
  const [quoteSaved, setQuoteSaved] = React.useState(null);
  const [toast, setToast] = React.useState(null);
  const toastTimer = React.useRef(null);
  // `action` ({label, onClick}): a link after the message — Undo (workflowEngine.jsx withUndo) stays longer.
  const showToast = (message, action) => { setToast(message ? {message, action} : null); clearTimeout(toastTimer.current);
    if(message) toastTimer.current = setTimeout(()=>setToast(null), !action ? TOAST_MS : action.label === 'Undo' ? TOAST_UNDO_MS : TOAST_ACTION_MS); };
  const hub = {...value,
    // The composer opens on a record only for someone whose Tools → Emails → Create covers it (2026-12-01, decision 3) — every way to write an email (a record's email address, quick action, trail, My Day, Spring).
    composeEmail:(opts) => { const o = opts || {}; if(o.object && o.id != null && !o.edit){ const rec = (value.records[o.object] || []).find(r => String(r.id) === String(o.id));
      if(rec && !canAdd(o.object, rec, 'email')) return showToast("You can't send emails on this record"); }
      setComposer(o); },
    // One call at a time: another can't start while a call's panel is open (it would be saved on the wrong record).
    // …and only to a record with a phone number (as Tools → Calls).
    // …and only by someone whose Tools → Calls → Create covers the record — checked here, so every way to call does (a phone number in a table, a record's header, My Day, Call Next Lead, a Brief, Spring; 2026-12-01).
    startCall:(target) => { const person = target && hubRecordPerson(hub, target.object, target.id);
      const rec = target && ((hub.records[target.object] || []).find(r => String(r.id) === String(target.id)) || null);
      if(rec && !canAdd(target.object, rec, 'call')) return showToast("You can't call from this record");
      if(!person || !String(person.phone || '').trim()) return showToast('No phone number to call');
      setCall(c => { if(c && (c.object !== target.object || String(c.id) !== String(target.id))){ showToast('Finish the current call first'); return c; } return target; }); },
    /* After Create Deal — on any record type (2026-11-27): when the new deal's person (`holderId`,
       board.jsx profileHolderId) has no Customer Profile yet, it's offered; filled from their latest
       call, then the record it was created on (`object`, `id`) opens on its Customer Profile. */
    // Offered only to someone who may fill in profile answers (Customer Profile Properties — 2026-12-01, the audit).
    offerProfile:(object, id, holderId) => { if(holderId == null || !profileForms || !profileEditAny()) return;
      if(Object.keys((profileForms.data || {})[holderId] || {}).length) return;
      setProfileOffer({object, id, holderId}); },
    // Run Customer Profile from a note or an email (2026-12-25): the record's person, read from everything they have.
    runProfile:(object, id) => { const holder = hubProfileHolder(hub, object, id); if(holder && profileForms && profileEditAny()) setProfileRun({object, id, holderId:holder.id}); },
    newQuote:(target) => setQuote({mode:'new', ...(target || {})}),
    editQuote:(id) => { setQuoteOpen(null); setQuote({mode:'edit', id, back:quoteOpen === id}); },
    // A quote opens as a page of its own, never in a side panel (Mohsin, 2026-12-29); → whether there was one to open.
    openQuote:(id, opts) => { const q = (value.quotes || []).find(x => x.id === id); if(!q || !quoteCan(value, q, 'view')) return false;
      // A draft saved before its last step opens where it's finished.
      if(q.unfinished && quoteCan(value, q, 'edit')){ setQuoteOpen(null); setQuote({mode:'edit', id}); return true; } setQuoteOpen(id); setQuoteSign(!!(opts && opts.sign)); return true; },
    quoteSaved,   // the quote last saved from the builder (Tools → Quotes shows its status's tab)
    toast:showToast,
    onCall:!!call,   // the call window is open (the sale moment isn't shown over it — notifications.jsx)
    /* A deleted call, meeting or task keeps its notes: they stay on the record, no longer linked to it. */
    // …and a meeting that is a real Google Calendar event leaves the calendar too (booking.jsx googleMeetingDeleted).
    removeActivity:(actId) => { const f = hubFindActivity(value, actId); if(!f) return;
      googleMeetingDeleted(((value.activities[f.object] || {})[f.recordId] || []).find(x => x.id === actId));
      ((value.activities[f.object] || {})[f.recordId] || []).filter(n => n.type === 'note' && (n.callId === actId || n.meetingId === actId || n.taskId === actId))
        .forEach(n => value.update(f.object, f.recordId, n.id, n.callId === actId ? {callId:null} : n.meetingId === actId ? {meetingId:null} : {taskId:null}));
      value.remove(f.object, f.recordId, actId);
      // A deleted call leaves its trace (2026-12-23), as a deleted file does: its outcome, its time, who deleted it.
      const gone = ((value.activities[f.object] || {})[f.recordId] || []).find(x => x.id === actId);
      if(gone && gone.type === 'call') value.add(f.object, f.recordId, callChangeOf(gone, 'deleted'));
      // A deleted meeting still to come: everyone it invited is told (2026-12-23, activityCards.jsx meetingCancelledEmail).
      if(gone && gone.type === 'meeting'){ const z = clientZoneOf(value, f.object, hubRecord(value, f.object, f.recordId));
        const mail = meetingCancelledEmail(value.data || {}, hubRecordPerson(value, f.object, f.recordId), gone, z && z.zone);
        if(mail) value.add(f.object, f.recordId, mail); } },
  };
  const callPerson = call && hubRecordPerson(hub, call.object, call.id);
  const callHolder = call && hubProfileHolder(hub, call.object, call.id);
  const runHolder = profileRun && hubRecord(hub, recordObjectOf(profileRun.holderId), profileRun.holderId);
  const offerHolder = profileOffer && ((hub.records[recordObjectOf(profileOffer.holderId)] || []).find(x => sameId(x.id, profileOffer.holderId)) || null);
  // The person's latest call with a transcript or Sales Notes — what a profile is filled from.
  const lastCallOf = (holder) => { const a = (((value.activities || {})[recordObjectOf(holder.id)] || {})[holder.id] || []).find(x => x.type === 'call' && ((x.transcript && x.transcript.length) || x.notes));
    return a ? {id:a.id, segments:a.transcript || [], notes:a.notes || '', startedAt:a.at} : null; };
  return (
    <RecordHubCtx.Provider value={hub}>
      <ActivityDeleteCtx.Provider value={(a)=>hub.removeActivity(a.id)}>{children}</ActivityDeleteCtx.Provider>
      {/* Opened from a list's quick actions: the creation panel at the CRM's right edge. */}
      {composer && <EmailComposer {...composer} placement="fixed" onClose={()=>setComposer(null)}/>}
      {call && callPerson && <CallPanel contact={{id:call.id, ...callPerson}} time={<ClientTimeNow object={call.object} record={hubRecord(hub, call.object, call.id)}/>} onClose={()=>setCall(null)}
        onEnded={({startedAt, durationMs, segments, lang, notes = ''})=>{
          const a = hub.add(call.object, call.id, {type:'call', at:startedAt, source:'you', by:CURRENT_USER.name, direction:'outbound', outcome:'Connected', logged:false,
            durationMin:Math.max(1, Math.round(durationMs / 60000)), body: segments.length ? `Live transcript · ${segments.length} lines` : 'No transcript captured',
            transcript:segments, notes, lang});
          if(notes) hub.add(call.object, call.id, {type:'note', at:new Date(startedAt.getTime() + durationMs), source:'you', by:CURRENT_USER.name, body:notes, callId:a && a.id});
          return {id:a && a.id, startedAt, durationMs, segments, notes};
        }}
        onRunProfile={callHolder && profileEditAny() ? (rec)=>{ setProfileRun({object:call.object, id:call.id, holderId:callHolder.id, call:rec}); setCall(null); } : undefined}/>}
      {offerHolder && <ProfilePromptModal contact={offerHolder} onCancel={()=>setProfileOffer(null)}
        onCreate={()=>{ const o = profileOffer; setProfileOffer(null); setProfileRun({object:o.object, id:o.id, holderId:offerHolder.id, call:lastCallOf(offerHolder)}); }}/>}
      {/* Run Customer Profile from the call: the person's profile (board.jsx profileHolderId), then the record opens on it. */}
      {runHolder && <ProfileFormFill contact={runHolder} call={profileRun.call} onCancel={()=>setProfileRun(null)}
        onSave={(summary)=>{ const r = profileRun; setProfileRun(null); hub.openRecord(r.object, r.id, 'full', 'profile'); showToast(`Customer Profile saved · ${summary.formName}`); }}/>}
      {/* Opened from a list's quick actions: the creation panel at the CRM's right edge. */}
      {quoteOpen && <QuoteScreen key={quoteOpen} id={quoteOpen} sign={quoteSign} onPick={(id)=>value.openQuote(id)} onClose={()=>setQuoteOpen(null)}/>}
      {quote && <QuoteBuilder key={quote.id || 'new'} {...quote} onLeave={()=>setQuote(null)} onClose={(saved)=>{ setQuote(null); if(saved){ setQuoteSaved(saved.id); setQuoteOpen(saved.unfinished ? null : saved.id); } else if(quote.back) setQuoteOpen(quote.id); }}/>}
      {goTo && <div style={{position:'fixed', left:goTo.x, top:goTo.y, width:0, height:0, zIndex:1200}}>
        <MenuShell open onClose={()=>setGoTo(null)} anchorRight={goTo.x > window.innerWidth - 240} up={goTo.y > window.innerHeight - 260} width={220}>
          {goTo.records.map(r => <MenuItem key={r.id} label={r.name || '—'} onClick={()=>{ setGoTo(null); value.openRecord(goTo.object, r.id, 'full'); }}/>)}
        </MenuShell>
      </div>}
      <CopyToast {...(toast || {})}/>
    </RecordHubCtx.Provider>
  );
}

Object.assign(window, {hasReferralLink, hubFindActivity, ActivityDeleteCtx, useActivityDelete, RecordHubCtx, useRecordHub, HUB_OBJECTS, hubObjects, HUB_NOUN, hubRecord, hubRecordPerson, hubActivities, hubRecordOptions, recordOption, RecordPicker, HubRecordLink, OpenRecordCtx, useIsOpenRecord, RecordHubProvider});
