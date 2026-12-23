/* HOF Pulse ERP — Recently Deleted (2026-12-23, Mohsin: 90 days; restored by permission).

   Settings → Data Management → Recently Deleted: what was deleted in the last 90 days — leads, deals
   and customers, quotes, documents, archived invoices, every kind of template, services, workflows
   and marketing forms — with who deleted it, when and how many days are left; Restore on a row, or on
   the ticked ones (Bulk Actions). After 90 days an item is gone for good.
   Who: Edit Permissions → Settings & Administration → Recently Deleted → Restore Deleted Items —
   Their Items (theirs, or deleted by them), Their Team Items, All Items (usersTeams.jsx
   recentlyDeletedCan). A Super Admin starts with All; everyone else without it. The page shows only
   what the person may restore.
   Not here: activity (calls, notes, tasks, emails, files), properties, pipelines, views and users;
   a record merged into another comes back with Split (merge.jsx).

   How it's kept: whatever deletes an item calls `keepDeleted(kind, ids)` right before it goes (a
   record: App's unlinkDeleted, the workflow engine's removeRecord; a table's Bulk Actions → Delete:
   bulkActions.jsx useTableBulkDelete `kept`). App's useRecentlyDeleted answers it and keeps each as
   {id, kind, item, name, at, by, byId, ownerId, object?, links?, activities?} in the
   `recentlyDeleted` slice.
   Restoring is as Split: written straight to the stores, so no workflow runs on it. A record comes
   back with its values, its activity and its links — a link to a record still deleted waits for that
   record's own restore, one the link's limit has no room for any more is left out. Its quotes,
   documents and payment plans never left; they read its name again. A scheduled email whose time
   passed meanwhile isn't sent. A workflow comes back turned off; a template whose code was taken
   since gets the next one. */

const RD_DAYS = 90, RD_DAY = 86400000;
const RD_NOTE = `It stays in Recently Deleted for ${RD_DAYS} days.`, RD_NOTE_MANY = `They stay in Recently Deleted for ${RD_DAYS} days.`;
const RD_RECORDS = ['contacts', 'deals', 'customers'];
const rdNumbered = (x) => [x.number || x.code, x.title || x.name].filter(Boolean).join(' · ');
const RD_KINDS = {
  quotes:{label:'Quote', name:rdNumbered}, documents:{label:'Document', name:rdNumbered}, invoices:{label:'Invoice', name:rdNumbered},
  emailTemplates:{label:'Email Template'}, emailSequences:{label:'Email Sequence'},
  quoteTemplates:{label:'Quote Template', name:rdNumbered, prefix:'QT'}, documentTemplates:{label:'Document Template', name:rdNumbered, prefix:'DT'},
  playbooks:{label:'Playbook'}, services:{label:'Service'}, profileForms:{label:'Customer Profile'}, workflows:{label:'Workflow'}, forms:{label:'Form'},
};
const rdLabel = (kind) => RD_RECORDS.includes(kind) ? typeSingular(kind, HUB_NOUN[kind] || kind) : (RD_KINDS[kind] || {}).label || '';
const rdName = (kind, x) => ((RD_KINDS[kind] || {}).name || (y => y.name))(x) || rdLabel(kind);
const rdDaysLeft = (e, now = Date.now()) => Math.ceil((new Date(e.at).getTime() + RD_DAYS * RD_DAY - now) / RD_DAY);

// Answered by App (useRecentlyDeleted); `live`: the engine's records and activity as they are right now.
const RD_KEEPER = {keep:null};
const keepDeleted = (kind, ids, live) => { if(RD_KEEPER.keep) RD_KEEPER.keep(kind, ids, live); };

/* `s`: {data, setData, records, activities, setRecords, live, editActivities, quotes, setQuotes, …} —
   the stored lists and their raw setters. → {list, restore(ids)}. */
function useRecentlyDeleted(s){
  const [list, setList] = usePersistedState('recentlyDeleted', []);
  // Past 90 days: gone for good.
  React.useEffect(() => {
    const clear = () => setList(l => l.some(e => rdDaysLeft(e) <= 0) ? l.filter(e => rdDaysLeft(e) > 0) : l);
    clear(); const t = setInterval(clear, 3600000); return () => clearInterval(t);
  }, []);
  const store = (kind) => ({quotes:[s.quotes, s.setQuotes], documents:[s.documents, s.setDocuments], invoices:[s.invoices, s.setInvoices],
    services:[s.services, s.setServices], forms:[s.forms, s.setForms]})[kind];
  const settingsList = {emailTemplates:emailTemplatesOf, emailSequences:emailSequencesOf, playbooks:playbooksOf, quoteTemplates:quoteTemplatesOf, documentTemplates:documentTemplatesOf};
  const dataList = (d, kind) => settingsList[kind] ? settingsList[kind](d) : d[kind] || [];

  RD_KEEPER.keep = (kind, ids, live) => {
    const me = accessUser(), base = {at:new Date().toISOString(), by:actorName(), byId:(me || {}).id || null};
    const records = (live && live.records) || s.records, isRecord = RD_RECORDS.includes(kind);
    const from = isRecord ? records[kind] : store(kind) ? store(kind)[0] : dataList(s.data, kind);
    const made = (from || []).filter(x => ids.some(id => sameId(id, x.id)) && !x.deleted).map((x, i) => {
      const on = x.recordId != null && RD_RECORDS.includes(x.object) ? (records[x.object] || []).find(r => sameId(r.id, x.recordId)) : null;
      const e = {id:`rd-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 6)}`, kind, item:x, name:rdName(kind, x), ...base,
        ownerId: (isRecord ? x.owner : (on && on.owner) || x.ownerId || userIdOf(x.createdBy, s.data.users)) || null, ...(on ? {object:x.object} : {})};
      if(!isRecord) return e;
      // The links other records hold to it, each at its place (the first lead of a deal is its person).
      e.links = RD_RECORDS.filter(o => o !== kind && linkStoreOf(kind, o) && linkStoreOf(kind, o).holder === o).flatMap(o => { const field = linkStoreOf(kind, o).field;
        return (records[o] || []).map(r => ({object:o, id:r.id, at:(r[field] || []).findIndex(v => sameId(v, x.id))})).filter(l => l.at > -1); });
      const acts = live && live.activities ? live.activities : s.activities[kind];
      e.activities = (acts || {})[x.id] || [];
      return e; });
    if(made.length) setList(l => [...l.filter(e => !made.some(m => m.kind === e.kind && sameId(m.item.id, e.item.id))), ...made]);
  };

  const restore = (ids) => {
    const now = Date.now(), chosen = list.filter(e => ids.includes(e.id) && rdDaysLeft(e, now) > 0 && recentlyDeletedCan(e));
    if(!chosen.length) return 0;
    const live = s.live(), cur = Object.fromEntries(RD_RECORDS.map(o => [o, [...(live[o] || [])]]));
    let bin = list.map(e => ({...e, item:{...e.item}, links:[...(e.links || [])]}));
    const inBin = (o, id) => bin.find(e => e.kind === o && sameId(e.item.id, id));
    const added = {contacts:[], deals:[], customers:[]}, patched = {contacts:{}, deals:{}, customers:{}}, acts = {};
    const swap = (o, rec) => { cur[o] = cur[o].map(r => sameId(r.id, rec.id) ? rec : r); };
    chosen.filter(e => RD_RECORDS.includes(e.kind)).forEach(c => {
      const e = inBin(c.kind, c.item.id), kind = e.kind; bin = bin.filter(x => x !== e);
      if(cur[kind].some(r => sameId(r.id, e.item.id))) return;   // already back
      const rec = {...e.item};
      cur[kind].push(rec);
      RD_RECORDS.filter(o => o !== kind && linkStoreOf(kind, o)).forEach(o => { const {holder, field} = linkStoreOf(kind, o);
        if(holder === kind){
          const had = rec[field] || []; rec[field] = [];
          had.forEach((id, at) => { const other = cur[o].find(r => sameId(r.id, id)), gone = !other && inBin(o, id);
            if(other){ if(canLink(cur, kind, rec, o, other)) rec[field] = [...rec[field], id]; }
            else if(gone && !gone.links.some(l => l.object === kind && sameId(l.id, rec.id))) gone.links.push({object:kind, id:rec.id, at}); });
          return; }
        const put = (ids2, at) => [...ids2.slice(0, at), rec.id, ...ids2.slice(at)];
        e.links.filter(l => l.object === o).forEach(l => { const other = cur[o].find(r => sameId(r.id, l.id)), gone = !other && inBin(o, l.id), at = l.at;
          const has = (r) => (r[field] || []).some(v => sameId(v, rec.id));
          if(other){ if(has(other) || !canLink(cur, kind, rec, o, other)) return;
            const next = {...other, [field]:put(other[field] || [], at)}; swap(o, next); patched[o][next.id] = {...(patched[o][next.id] || {}), [field]:next[field]}; }
          else if(gone && !has(gone.item)) gone.item[field] = put(gone.item[field] || [], at); }); });
      added[kind].push(rec.id);
      const key = kind === 'contacts' ? 'contactId' : kind === 'deals' ? 'dealId' : 'customerId';
      acts[rec.id] = [{id:`restored-${rec.id}-${now}`, [key]:rec.id, type:'recordRestored', at:new Date(), source:'you', by:CURRENT_USER.name, deletedBy:e.by, deletedAt:new Date(e.at)},
        // An email whose time passed while the record was deleted isn't sent.
        ...(e.activities || []).filter(a => !(a.type === 'email' && a.status === 'scheduled' && a.scheduledFor && new Date(a.scheduledFor).getTime() <= now))];
    });
    RD_RECORDS.forEach(o => { const back = cur[o].filter(r => added[o].some(id => sameId(id, r.id))), patch = patched[o];
      if(back.length || Object.keys(patch).length) s.setRecords[o](l => [...l.filter(r => !back.some(b => sameId(b.id, r.id))).map(r => patch[r.id] ? {...r, ...patch[r.id]} : r), ...back]); });
    if(Object.keys(acts).length) s.editActivities(m => ({...m, ...acts}));
    // Everything else goes back to its list.
    const rest = chosen.filter(e => !RD_RECORDS.includes(e.kind)), kinds = [...new Set(rest.map(e => e.kind))];
    const putBack = (kind, l) => rest.filter(e => e.kind === kind).reduce((out, e) => {
      if(kind === 'forms'){ const stub = out.find(f => f.id === e.item.id), back = {...e.item, submissions:(stub || e.item).submissions || []};   // its submissions stayed with the records
        return stub ? out.map(f => f === stub ? back : f) : [...out, back]; }
      if(out.some(x => sameId(x.id, e.item.id))) return out;
      const prefix = RD_KINDS[kind].prefix, item = kind === 'workflows' ? {...e.item, active:false}
        : prefix && out.some(x => x.code === e.item.code) ? {...e.item, code:nextTemplateCode(out, prefix)} : e.item;
      return [...out, item]; }, l || []);
    kinds.filter(k => store(k)).forEach(k => store(k)[1](l => putBack(k, l)));
    const inData = kinds.filter(k => !store(k));
    if(inData.length) s.setData(d => ({...d, ...Object.fromEntries(inData.map(k => [k, putBack(k, dataList(d, k))]))}));
    // Off the list; what the restore wrote on items still deleted (a link waiting for them) stays with them.
    const left = new Map(bin.map(e => [e.id, e]));
    setList(l => l.filter(e => !chosen.some(c => c.id === e.id)).map(e => left.get(e.id) || e));
    return chosen.length;
  };
  return {list, restore};
}

const RD_COLUMNS = [{key:'name', label:'Name', width:215}, {key:'type', label:'Type', width:150}, {key:'owner', label:'Owner', width:140},
  {key:'deletedBy', label:'Deleted By', width:140}, {key:'deleted', label:'Deleted', width:150}, {key:'left', label:'Days Left', width:112}];
function RecentlyDeletedSettings(){
  const hub = useRecordHub(), rd = (hub && hub.recentlyDeleted) || {list:[]};
  const shown = rd.list.filter(e => rdDaysLeft(e) > 0 && (!RD_RECORDS.includes(e.kind) || workspaceHasType(e.kind)) && recentlyDeletedCan(e));
  const rows = shown.map(e => ({id:e.id, name:e.name, type:rdLabel(e.kind), owner:userLabel(e.ownerId) || '', deletedBy:e.by, deletedAt:new Date(e.at).getTime(), deleted:new Date(e.at).toISOString(), left:rdDaysLeft(e)}));
  const restore = (ids) => { const one = ids.length === 1 && shown.find(e => e.id === ids[0]), n = rd.restore(ids);
    if(n) hub.toast(one ? `${rdLabel(one.kind)} restored` : `${bulkPlural(n, 'item')} restored`); };
  const schema = {properties:RD_COLUMNS, noun:'item', emptyTitle: rows.length ? undefined : 'Nothing deleted', searchKeys:['name', 'type', 'owner', 'deletedBy'], fillWidth:true, canCreateProperty:false, boards:false,
    bulkActions:(ids, clear) => [{label:'Restore', onClick:()=>{ restore(ids); clear && clear(); }}],
    filterProps:[{key:'type', label:'Type', type:'select'}, {key:'owner', label:'Owner', type:'select'}, {key:'deletedBy', label:'Deleted By', type:'select'}, {key:'left', label:'Days Left', type:'number'}],
    selectValues:Object.fromEntries(['type', 'owner', 'deletedBy'].map(k => [k, [...new Set(rows.map(r => r[k]).filter(Boolean))].sort()])),
    renderCell:(key, r) => key === 'name' ? <span style={{fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{r.name}</span>   // nothing to open while it's deleted
      : key === 'deleted' ? <span style={{whiteSpace:'nowrap'}}>{fmtActStamp(new Date(r.deletedAt))}</span> : key === 'left' ? <span style={{fontVariantNumeric:'tabular-nums'}}>{r.left}</span> : undefined,
    renderActions:(r) => <button type="button" className={LINK_CLASS} onClick={()=>restore([r.id])} style={{border:'none', background:'transparent', padding:0, fontFamily:'inherit', fontSize:13, cursor:'pointer'}}>Restore</button>};
  return (
    <SettingsPage fill>
      <div style={{display:'flex', flexDirection:'column', flex:1, minHeight:0}}>
        <RecordViewsModule flushTop schema={schema} rows={rows} columns={RD_COLUMNS.map(c => c.key)} storeKey="views:recently-deleted" savedViews={false} saveView={false}
          defaultViews={[{id:'rdv-all', name:'All Items', sort:{key:'deleted', dir:'desc'}}]}/>
      </div>
    </SettingsPage>
  );
}
SETTINGS_PAGES['settings.recentlyDeleted'] = RecentlyDeletedSettings;

Object.assign(window, {RD_DAYS, RD_NOTE, RD_NOTE_MANY, keepDeleted, useRecentlyDeleted, RecentlyDeletedSettings});
