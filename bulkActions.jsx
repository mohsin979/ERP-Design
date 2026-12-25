/* HOF Pulse ERP — Bulk actions in tables and on the Board.

   Rows ticked in a table (the grid's selection) get a Bulk Actions dropdown beside the selection
   readout at the bottom of the table. A table offers only what it already does for one row:
     Leads, Deals, Customers — the record actions below, the same as the Board's.
     Other tables — Delete, where they delete a row today (Forms, Quotes, Services, Email
                    Templates and Sequences, Quote Templates, Playbooks, Customer Profile
                    forms, Records, Pipelines).
     Settings lists — their row actions that apply to several rows: Disconnect (Email, Calls,
                    Meetings, Calendar); Archive, Restore, Delete (Properties); Reactivate,
                    Deactivate, Delete (Users). Edit-one-at-a-time actions stay on the row.
   Each table passes `bulkActions(ids, clear)` in its schema (RecordSchema); the grid shows the
   dropdown while rows are ticked.

   Edit Properties: a side panel with the record type's editable properties (not its name, and not
   Pipeline / Stage — those move with Move to Stage / Move to Pipeline). A
   property the selected records share shows its value; one they differ on shows "Mixed values".
   Only the properties changed are written — to every selected record the person may edit (the
   others are skipped and counted). Delete: confirmed by typing Delete; records the person may not
   delete, and records with payments recorded, are skipped and counted. Enroll in Email Sequence: the sequence's emails are scheduled for
   each record from now (as the workflow action does); records without an email address are skipped.
   Cc and Bcc typed there go on every email of the sequence, for each record enrolled.

   Leads, Deals and Customers have the same record actions everywhere — a table's Bulk Actions,
   the Board's selection bar and a stage's ⋯ menu (board.jsx, through `board(pipeline)`) — with
   the same names, in this order (Mohsin 2026-11-27); one the record type can't do isn't shown:
     Email             one email written once in the composer, sent to each record (emails.jsx).
     Enroll in Email Sequence, then
     Move to Pipeline  another pipeline the records sit in, entered at its first open stage — as
                       the workflow action does. Only where a record type has more than one such
                       manual pipeline (Leads too since 2026-11-27, once they have two; Type of
                       Lead is a property's and isn't one).
     Move to Stage     a Pipeline (asked only when the record type has more than one; filled in —
                       the Board's, or the one every ticked record shares) and a Stage of it;
                       records in another pipeline move into the one chosen; records already
                       there stay. Into a Lost stage — any record type's, Type of Lead too: one
                       Lost Reason asked once, for all (board.jsx askLostReason); Cancel moves none.
     Edit Properties, Delete.
   A stage's ⋯ menu also has Add Workflow: the builder, its context the board's pipeline and stage.
   Moves are written in one change through the page's `move` (the workflow engine): a record a
   Block Entry workflow keeps out stays where it was, and is counted; records the person may not
   move between stages are skipped and counted. */

// The signed-in person's permission on a record (Settings → Users & Teams); none set up: allowed.
const recordCan = (object, record, action) => {
  if(!ACCESS.user || !ACCESS.perms) return true;
  const p = ACCESS.perms[object];
  return !!(p && p.enabled && permissionCovers(p[action], object, record, action));
};
const bulkPlural = (n, noun, plural) => `${n} ${n === 1 ? noun : (plural || `${noun}s`)}`;

/* The Bulk Actions dropdown: the filled button beside the selection count (a table's bottom bar,
   the Board's selection bar), opening upward — `down` where the count sits above a list (Tools →
   Emails → Bounced, at the right of its Select All row). `width` fits the longest action on one line. */
function BulkActionsMenu({items, width = 220, down}){
  const [open, setOpen] = React.useState(false);
  return (
    <span style={{position:'relative', display:'inline-flex'}}>
      <button onClick={()=>setOpen(o => !o)} aria-expanded={open}
        style={{display:'inline-flex', alignItems:'center', gap:6, height:28, padding:'0 10px', borderRadius:8, border:'none', background:T.black,
          fontSize:13, fontWeight:500, color:'#fff', cursor:'pointer', fontFamily:'inherit'}}>
        Bulk Actions<Icon name="chevDown" size={T.chevronSize} color="#fff"/>
      </button>
      <MenuShell open={open} onClose={()=>setOpen(false)} up={!down} anchorRight={down} width={width}>
        {items.map(it => <MenuItem key={it.label} label={it.label} danger={it.danger} disabled={it.disabled} onClick={()=>{ setOpen(false); it.onClick(); }}/>)}
      </MenuShell>
    </span>
  );
}

/* Delete confirmation for several rows (the record Delete's: type Delete). `skipped`: rows the
   person may not delete (or that can't be deleted), named in the note. */
function BulkDeleteModal({count, noun, plural, note, skipped = 0, skipNote, kept = false, plans, onCancel, onConfirm}){
  const extra = [note, skipped ? `${bulkPlural(skipped, noun, plural)} ${skipNote || 'you can’t delete'} will be skipped.` : ''].filter(Boolean).join(' ');
  return <DeleteConfirmModal contactName={bulkPlural(count, noun, plural)} noun={count === 1 ? noun.replace(/^./, c => c.toUpperCase()) : (plural || `${noun}s`).replace(/^./, c => c.toUpperCase())}
    note={extra} plans={plans} kept={kept} many={count !== 1} onCancel={onCancel} onConfirm={onConfirm}/>;
}

/* Edit Properties — the selected records' editable properties; untouched ones stay as they are. */
const BULK_EXCLUDED_KEYS = ['name', 'pipeline', 'stage'];
function BulkEditPanel({data, object, records, onSave, onClose}){
  // A property-driven pipeline's property (a contact's Contact Type) is its stage: one record at a time too.
  const stageKeys = objectPipelines(data, object).filter(pl => pl.source === 'property').map(pl => pl.propertyKey);
  const props = objectFormProperties(data, object).filter(p => !p.auto && !p.derived && !p.archived && !BULK_EXCLUDED_KEYS.includes(p.key) && !stageKeys.includes(p.key)
    && !['Pipeline', 'Pipeline stage'].includes(p.type) && propKeyCan(object, p.key));
  // A property's shared value (stored), or `mixed`.
  const shared = (p) => { const vs = records.map(r => r[p.key] ?? ''); return vs.every(v => samePropertyValue(v, vs[0])) ? {value:vs[0]} : {mixed:true}; };
  const [edits, setEdits] = React.useState({});   // key → the value entered (input shape)
  const [search, setSearch] = React.useState('');
  const [tried, setTried] = React.useState(false);
  const shown = props.filter(p => !search.trim() || p.label.toLowerCase().includes(search.trim().toLowerCase()));
  const errors = Object.fromEntries(Object.entries(edits).map(([k, v]) => { const p = props.find(x => x.key === k); return [k, p && propertyValueError(p, v, p.mandatory)]; }).filter(([, e]) => e));
  const changed = Object.keys(edits).length;
  const save = () => {
    setTried(true);
    if(Object.keys(errors).length || !changed) return;
    onSave(Object.fromEntries(Object.entries(edits).map(([k, v]) => [k, storePropertyValue(props.find(x => x.key === k), v)])));
  };
  return (
    <CreatePanelFrame title="Edit Properties" onClose={onClose} zIndex={90}
      top={<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search properties" aria-label="Search properties" style={fieldInput}/>}
      actions={<><StSecondary label="Cancel" onClick={onClose}/><StCta label={changed ? `Update ${bulkPlural(records.length, 'record')}` : 'Update'} disabled={!changed} onClick={save}/></>}>
      <div style={{display:'flex', flexDirection:'column', gap:16}}>
        {shown.map(p => {
          const s = shared(p), dirty = p.key in edits;
          const value = dirty ? edits[p.key] : s.mixed ? loadPropertyValueOf(p, '') : loadPropertyValueOf(p, s.value);
          return (
            // Its label beside the field (as every edit panel); Undo or "Mixed values" under the field.
            <div key={p.key} style={{display:'flex', alignItems:'flex-start', gap:12}}>
              <span title={p.label} style={{...actFieldLabel, paddingTop:9, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{p.label}{p.mandatory && <Req/>}</span>
              <div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:4}}>
              <TypedPropertyInput prop={p} value={value} invalid={tried && !!errors[p.key]} onChange={(v)=>setEdits(e => ({...e, [p.key]:v}))}/>
              <div style={{display:'flex', alignItems:'baseline', gap:8}}>
                {dirty ? <button onClick={()=>setEdits(e => { const n = {...e}; delete n[p.key]; return n; })} className={LINK_CLASS} style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontSize:12, color:T.attioText, fontFamily:'inherit'}}>Undo</button>
                  : s.mixed && <span style={{fontSize:12, color:T.attioMuted}}>Mixed values</span>}
              </div>
              {tried && errors[p.key] && <span style={{fontSize:12, color:T.red}}>{errors[p.key]}</span>}
              </div>
            </div>
          );
        })}
        {!shown.length && <div style={{fontSize:13, color:T.attioMuted}}>No properties match</div>}
      </div>
    </CreatePanelFrame>
  );
}

/* Enroll in Email Sequence — choose the sequence; the records with an email address are enrolled.
   Cc / Bcc (emails.jsx): copied on every email of the sequence. */
function BulkEnrollModal({data, records, onEnroll, onCancel}){
  // Only the sequences the person may use (Templates → Email Sequences → Use, 2026-11-26).
  const sequences = emailSequencesOf(data).filter(q => templateCan('emailSequences', 'use', q));
  const [seq, setSeq] = React.useState('');
  const [cc, setCc] = React.useState(''), [bcc, setBcc] = React.useState('');
  const withEmail = records.filter(r => String(r.email || '').trim()).length, without = records.length - withEmail;
  return ReactDOM.createPortal(
    <StModal title="Enroll in Email Sequence" primary={`Enroll ${bulkPlural(withEmail, 'record')}`} canSubmit={!!seq && withEmail > 0 && emailListValid(cc) && emailListValid(bcc)} onCancel={onCancel} onSubmit={()=>onEnroll(seq, emailCopiesOf(cc, bcc))}>
      <div style={{display:'flex', flexDirection:'column', gap:12}}>
        <div><label style={fieldLabel}>Email Sequence<Req/></label>
          <FormSelect value={seq} placeholder="Select sequence" options={sequences.map(q => ({value:q.id, label:`${q.name} · ${bulkPlural(q.emails.length, 'email')}`}))} onChange={setSeq}/></div>
        <div><label style={fieldLabel}>Cc</label><EmailListInput label="Cc" value={cc} onChange={setCc} style={fieldInput}/></div>
        <div><label style={fieldLabel}>Bcc</label><EmailListInput label="Bcc" value={bcc} onChange={setBcc} style={fieldInput}/></div>
      </div>
    </StModal>, document.body);
}

/* Move to Pipeline / Move to Stage — choose where; `note(to)`: a line under the choice. */
function BulkMoveModal({title, label, placeholder, options, primary, note, onMove, onCancel}){
  const [to, setTo] = React.useState('');
  const line = note && note(to);
  return ReactDOM.createPortal(
    <StModal title={title} primary={primary} canSubmit={!!to} onCancel={onCancel} onSubmit={()=>onMove(to)}>
      <div style={{display:'flex', flexDirection:'column', gap:12}}>
        <div><label style={fieldLabel}>{label}<Req/></label>
          <FormSelect value={to} placeholder={placeholder} options={options} onChange={setTo}/></div>
        {line && <div style={{fontSize:12.5, color:T.attioMuted, lineHeight:1.5}}>{line}</div>}
      </div>
    </StModal>, document.body);
}

/* Move to Stage — a Pipeline (only when the record type has more than one; filled in when every
   record is in the same one) and a Stage of it. `stagesOf(pipelineId)`: its stage options. */
function BulkStageModal({pipelines, initialPipeline, stagesOf, primary, note, onMove, onCancel}){
  const [pl, setPl] = React.useState(initialPipeline || (pipelines.length === 1 ? pipelines[0].id : ''));
  const [to, setTo] = React.useState('');
  const line = note && note(pl, to);
  return ReactDOM.createPortal(
    <StModal title="Move to Stage" primary={primary} canSubmit={!!pl && !!to} onCancel={onCancel} onSubmit={()=>onMove(pl, to)}>
      <div style={{display:'flex', flexDirection:'column', gap:12}}>
        {pipelines.length > 1 && <div><label style={fieldLabel}>Pipeline<Req/></label>
          <FormSelect value={pl} placeholder="Select pipeline" options={pipelines.map(p => ({value:p.id, label:p.label}))} onChange={(v)=>{ setPl(v); setTo(''); }}/></div>}
        <div><label style={fieldLabel}>Stage<Req/></label>
          <FormSelect value={to} placeholder="Select stage" options={pl ? stagesOf(pl) : []} onChange={setTo}/></div>
        {line && <div style={{fontSize:12.5, color:T.attioMuted, lineHeight:1.5}}>{line}</div>}
      </div>
    </StModal>, document.body);
}

/* A record table's bulk actions and their windows. `records`: the table's records; `update(ids,
   patch)` / `remove(ids)`: the table's own edit and delete (each record as it's edited or deleted
   today: owner history, unlinking, its activity). `move(ids, fn)`: the page's stage write for
   several records in one change (through the workflow engine) — the Board's moves. */
function useRecordBulk({object, data, records, update, remove, move}){
  const hub = useRecordHub(), engineCtx = useWorkflowEngineCtx();
  // {kind:'edit'|'delete'|'enroll'|'moveStage'|'movePipeline', ids, clear, pipeline?} | {kind:'workflow', workflow}
  const [bulk, setBulk] = React.useState(null);
  const [stub, setStub] = React.useState(null);
  const noun = (HUB_NOUN[object] || 'Record').toLowerCase();
  const pick = (ids) => records.filter(r => ids.some(id => String(id) === String(r.id)));
  /* The actions, the same in a table's Bulk Actions, the Board's selection bar and a stage's ⋯
     menu (Mohsin 2026-11-27): each takes the records' ids and `clear` (the selection to empty
     once done); one the record type can't do is null. `pipeline`: the Board's (null in a table). */
  const allPipelines = objectPipelines(data, object), heldPipelines = recordPipelines(data, object);
  const actionsFor = (pipeline) => {
    const open = (kind) => (ids, clear) => setBulk({kind, ids, clear, pipeline});
    return {
      // Email and Enroll in Email Sequence: Tools → Emails → Create somewhere (2026-12-01, decision 3); each record is checked as it's sent to (the composer) or enrolled (below).
      email: hub && canAddAny('email') ? (ids, clear) => hub.composeEmail({recipients:ids.map(id => ({object, id})), onSent:clear}) : null,
      enroll: canAddAny('email') ? open('enroll') : null,
      // Records sit in one of several pipelines (Deals, Customers today): somewhere else to go.
      movePipeline: move && heldPipelines.length > 1 && (!pipeline || pipeline.source !== 'property') ? open('movePipeline') : null,
      moveStage: move && allPipelines.length ? open('moveStage') : null,
      edit: open('edit'),
      remove: open('delete'),
    };
  };
  const ACTION_LABELS = [['email', 'Email'], ['enroll', 'Enroll in Email Sequence'], ['movePipeline', 'Move to Pipeline'], ['moveStage', 'Move to Stage'], ['edit', 'Edit Properties'], ['remove', 'Delete']];
  const bulkActions = (ids, clear) => { const a = actionsFor(null);
    return ACTION_LABELS.filter(([k]) => a[k]).map(([k, label]) => ({label, danger:k === 'remove', onClick:()=>a[k](ids, clear)})); };
  // The Board: the same actions on its pipeline, and a stage's Add Workflow.
  const board = (pipeline) => ({...actionsFor(pipeline),
    workflow: hub && workflowsAvailableFor(object) && workflowCan('create')
      ? (stage) => setBulk({kind:'workflow', workflow:newWorkflowDraft({object, pipeline:pipeline.id, stage:stage.id}, {type:'pipelineStage', pipelineId:pipeline.id, stageId:stage.id})}) : null});
  const toast = (m) => hub && hub.toast && hub.toast(m);
  const done = () => { if(bulk && bulk.clear) bulk.clear(); setBulk(null); };
  let modal = null;
  if(bulk && bulk.kind === 'workflow') modal = <WorkflowEditorOverlay data={hub.data} setData={hub.setData} workflow={bulk.workflow} onClose={()=>setBulk(null)} onStub={setStub}/>;
  else if(bulk && (bulk.kind === 'moveStage' || bulk.kind === 'movePipeline')){
    const toPipeline = bulk.kind === 'movePipeline', chosen = pick(bulk.ids);
    // The pipeline every record is in (the Board's; in a table, the one they share), if any.
    const held = [...new Set(chosen.map(r => r.pipeline))];
    const shared = bulk.pipeline ? bulk.pipeline.id : allPipelines.length === 1 ? allPipelines[0].id
      : held.length === 1 && heldPipelines.some(p => p.id === held[0]) ? held[0] : '';
    const entryStage = (p) => p && (p.stages.find(s => !isClosedStage(s)) || p.stages[0]);
    const pipelineOf = (id) => allPipelines.find(p => p.id === id);
    // Records → Pipelines (2026-12-01): Move Between Pipelines, or moving between the chosen pipeline's stages.
    // Move to Stage into another pipeline moves the records between pipelines too: then Move Between Pipelines as well (2026-12-01, the audit).
    const mayIn = (p) => chosen.filter(r => toPipeline ? pipelineMoveCan(object, r)
      : stageMoveCan(object, r, p ? p.id : r.pipeline) && (!p || p.source === 'property' || recordInPipeline(p, r) || pipelineMoveCan(object, r)));
    const may = mayIn(pipelineOf(shared)), skipped = chosen.length - may.length;
    // A record already where it's sent stays (and isn't counted as moved).
    const isThere = (r, p, stage) => toPipeline ? recordInPipeline(p, r) : stageIdOf(p, r) === stage.id;
    const skipNote = skipped ? `${bulkPlural(skipped, noun)} skipped (no permission).` : '';
    const run = (p, stage) => {
      if(!p || !stage) return setBulk(null);
      const mayHere = mayIn(p), skippedHere = chosen.length - mayHere.length, list = mayHere.filter(r => !isThere(r, p, stage));
      const write = (extra) => {
        withUndo(hub, () => list.length ? move(list.map(r => r.id), r => ({...withStage(p, r, stage.id), ...extra})) : null, (_changes, res) => {
        const blocked = res && res.blocked ? res.blocked.length : 0;
        return `${bulkPlural(list.length - blocked, noun)} moved to ${toPipeline ? p.label : stage.label}${blocked ? ` · ${blocked} blocked by a workflow` : ''}${skippedHere ? ` · ${skippedHere} skipped (no permission)` : ''}`; });
        done();
      };
      // Into a Lost stage: one Lost Reason, asked once, for all of them (board.jsx); Cancel moves none.
      const lost = list.length && lostStageMove(data, null, withStage(p, {}, stage.id), object);
      if(!lost) return write({});
      askLostReason(data, lost, (lostReason) => write({lostReason}), undefined, object);
      setBulk(null);
    };
    // Move to Pipeline: another pipeline the records sit in, entered at its first open stage.
    const targets = heldPipelines.filter(p => !(held.length === 1 && p.id === held[0]));
    modal = toPipeline ? <BulkMoveModal title="Move to Pipeline" label="Pipeline" placeholder="Select pipeline"
        options={targets.map(p => ({value:p.id, label:p.label}))} primary={`Move ${bulkPlural(may.length, noun)}`} onCancel={()=>setBulk(null)}
        note={(to) => [to && entryStage(pipelineOf(to)) ? `They enter ${entryStage(pipelineOf(to)).label}.` : '', skipNote].filter(Boolean).join(' ')}
        onMove={(to)=>run(pipelineOf(to), entryStage(pipelineOf(to)))}/>
      // Move to Stage: a pipeline (filled in when they share one), then its stage — the stage they're all in already isn't offered.
      : <BulkStageModal pipelines={allPipelines} initialPipeline={shared} primary={`Move ${bulkPlural(may.length, noun)}`} onCancel={()=>setBulk(null)}
        stagesOf={(id) => { const p = pipelineOf(id); if(!p) return []; const here = new Set(chosen.map(r => stageIdOf(p, r)));
          return p.stages.filter(s => !(here.size === 1 && here.has(s.id))).map(s => ({value:s.id, label:s.label})); }}
        note={(pl, to) => { const p = pipelineOf(pl);
          const out = p && p.source !== 'property' && to ? chosen.filter(r => !recordInPipeline(p, r)).length : 0;
          return [out ? `${bulkPlural(out, noun)} in another pipeline will move into ${p.label}.` : '', skipNote].filter(Boolean).join(' '); }}
        onMove={(pl, to)=>{ const p = pipelineOf(pl); run(p, p && p.stages.find(s => s.id === to)); }}/>;
  }
  else if(bulk){
    const chosen = pick(bulk.ids);
    if(bulk.kind === 'edit') modal = <BulkEditPanel data={data} object={object} records={chosen} onClose={()=>setBulk(null)}
      /* Values go to the records the person may edit; the owner, to those whose owner they may assign
         (Administrative → Assign <Record> Owner — 2026-12-01; it went with Edit). */
      onSave={(patch)=>{ const {owner, ...values} = patch, withOwner = 'owner' in patch, withValues = Object.keys(values).length > 0;
        const mayEdit = (r) => withValues && recordCan(object, r, 'edit'), mayOwner = (r) => withOwner && ownerChangeCan(object, r);
        const both = chosen.filter(r => mayEdit(r) && mayOwner(r)), onlyValues = chosen.filter(r => mayEdit(r) && !mayOwner(r)), onlyOwner = chosen.filter(r => !mayEdit(r) && mayOwner(r));
        const done1 = both.length + onlyValues.length + onlyOwner.length, skipped = chosen.length - done1;
        withUndo(hub, () => {
          if(both.length) update(both.map(r => r.id), patch);
          if(onlyValues.length) update(onlyValues.map(r => r.id), values);
          if(onlyOwner.length) update(onlyOwner.map(r => r.id), {owner});
        }, `${bulkPlural(done1, noun)} updated${skipped ? ` · ${skipped} skipped (no permission)` : ''}`); done(); }}/>;
    // Delete: records with payments recorded are kept (they can't be deleted), as are those without permission.
    if(bulk.kind === 'delete'){ const may = chosen.filter(r => recordCan(object, r, 'delete')), ok = may.filter(r => !recordHasPayments(object, r.id));
      const noPerm = chosen.length - may.length, paid = may.length - ok.length;
      modal = <BulkDeleteModal kept plans={{object, ids:ok.map(r => r.id)}} count={ok.length} noun={noun} skipped={noPerm} note={paid ? `${bulkPlural(paid, noun)} with payments recorded will be kept.` : ''} onCancel={()=>setBulk(null)}
        onConfirm={()=>{ if(ok.length) remove(ok.map(r => r.id));
          toast(`${bulkPlural(ok.length, noun)} deleted${noPerm ? ` · ${noPerm} skipped (no permission)` : ''}${paid ? ` · ${paid} kept (payments recorded)` : ''}`); done(); }}/>; }
    if(bulk.kind === 'enroll') modal = <BulkEnrollModal data={data} records={chosen} onCancel={()=>setBulk(null)}
      onEnroll={(seqId, copies)=>{ const may = chosen.filter(r => canAdd(object, r, 'email')), noPerm = chosen.length - may.length;   // Tools → Emails → Create on each record
        const withEmail = may.filter(r => String(r.email || '').trim());
        const results = engineCtx ? withEmail.map(r => engineCtx.api.enrollInSequence(object === 'contacts' ? String(r.id) : r.id, seqId, copies)) : [];
        const n = results.filter(x => x === 'enrolled').length, already = results.filter(x => x === 'already').length, noEmail = may.length - withEmail.length;
        const seq = emailSequencesOf(data).find(q => q.id === seqId);
        // Records already in the sequence are skipped (their emails aren't scheduled twice).
        toast(`${bulkPlural(n, noun)} enrolled in ${seq ? seq.name : 'the sequence'}${already ? ` · ${already} already enrolled` : ''}${noEmail ? ` · ${noEmail} skipped (no email)` : ''}${noPerm ? ` · ${noPerm} skipped (no permission)` : ''}`); done(); }}/>;
  }
  return {bulkActions, board, bulkModal:<>{modal}{stub && <StubPanel title={stub} onClose={()=>setStub(null)}/>}</>};
}

/* A non-record table's bulk Delete: `remove(ids)` deletes; `canDelete(row)` (optional) keeps rows
   that can't be deleted (a template in use…) out, named by `skipNote`. */
// `kept`: the kind these go to Recently Deleted as (recentlyDeleted.jsx RD_KINDS); without it they're gone for good.
function useTableBulkDelete({rows, noun, plural, remove, canDelete, skipNote, note, kept, onDone}){
  const [bulk, setBulk] = React.useState(null);   // {ids, clear}
  const bulkActions = (ids, clear) => [{label:'Delete', danger:true, onClick:()=>setBulk({ids, clear})}];
  let bulkModal = null;
  if(bulk){
    const chosen = rows.filter(r => bulk.ids.includes(r.id)), ok = chosen.filter(r => !canDelete || canDelete(r));
    const Plural = (plural || `${noun}s`).replace(/^./, c => c.toUpperCase());
    // None of them can go: said so, nothing to confirm.
    bulkModal = !ok.length ? <StModal title={`Can't Delete ${Plural}`} cancelLabel="Close" onCancel={()=>setBulk(null)}>
        <div style={{fontSize:13, color:T.gray600, lineHeight:1.5}}>None of the selected {plural || `${noun}s`} can be deleted.</div>
      </StModal>
      : <BulkDeleteModal kept={!!kept} count={ok.length} noun={noun} plural={plural} note={note} skipped={chosen.length - ok.length} skipNote={skipNote} onCancel={()=>setBulk(null)}
      onConfirm={()=>{ if(ok.length){ if(kept) keepDeleted(kept, ok.map(r => r.id)); remove(ok.map(r => r.id)); } if(bulk.clear) bulk.clear(); setBulk(null); onDone && onDone(ok.length, chosen.length - ok.length); }}/>;
  }
  return {bulkActions, bulkModal};
}

Object.assign(window, {bulkPlural, recordCan, BulkActionsMenu, BulkDeleteModal, BulkEditPanel, BulkEnrollModal, BulkMoveModal, useRecordBulk, useTableBulkDelete});
