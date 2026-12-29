/* HOF Pulse ERP — CRM → Automation → Workflows: every configured workflow in one list.

   Workflows are built from a pipeline stage (Settings → Pipelines) or a pipeline; this page is
   where all of them can be found and managed — including ones with no stage (a pipeline- or
   Object-level context), which no stage lists. + creates a workflow here (Company-wide until a
   context is chosen in the builder). The name opens the builder (full section, as from a
   pipeline); ⋯ turns a workflow on or off, renames it or deletes it.
   Since 2026-11-24 the page opens on Spring (as Reports does — reports.jsx ReportsHome): "Ask
   Spring to create a workflow", then Create Workflow Manually (the builder, as before) and All
   Workflows (the list). The list's New Workflow brings Spring back; a workflow made by hand
   lands on the list once the builder closes. A request to Spring opens Spring full screen with it
   (spring.jsx). The two buttons sit under the box, from its left edge.
   IF / ELSE IF (2026-11-27): Triggers lists each branch's ("IF: …  ·  ELSE IF: …"),
   Actions counts every branch's. */

const WORKFLOW_LIST_COLS = [
  {key:'name', label:'Workflow', width:240}, {key:'typeName', label:'Type', width:150}, {key:'objectName', label:'Record', width:120}, {key:'pipelineName', label:'Pipeline', width:180},
  {key:'stageName', label:'Stage', width:160}, {key:'triggerText', label:'Triggers', width:280}, {key:'actionCount', label:'Actions', width:100},
  {key:'status', label:'Status', width:110}, {key:'appliesTo', label:'Applies To', width:200}, {key:'version', label:'Version', width:100}, {key:'lastRun', label:'Last Run', width:170}, {key:'createdBy', label:'Created By', width:170},
];
// Views saved before the Applies To column get it, after Status.
const withAppliesToColumn = (list) => Array.isArray(list) ? list.map(v => !v || !Array.isArray(v.columnOrder) || v.columnOrder.includes('appliesTo') ? v
  : {...v, columnOrder:(i => i < 0 ? [...v.columnOrder, 'appliesTo'] : [...v.columnOrder.slice(0, i + 1), 'appliesTo', ...v.columnOrder.slice(i + 1)])(v.columnOrder.indexOf('status'))}) : list;
// Who a workflow applies to, on one line (2026-11-26): Everyone, else its teams and people by name.
const appliesToText = (data, w) => { const list = (w && w.appliesTo) || [];
  if(!list.length) return 'Everyone';
  return list.map(v => { const [k, id] = v.split(':'); const x = (k === 'team' ? (data.teams || []) : (data.users || [])).find(y => y.id === id);
    return x ? x.name : k === 'team' ? 'Deleted team' : 'Deleted user'; }).join(', '); };

/* The page's start: Ask Spring to create a workflow, or make one by hand, or see them all. */
function WorkflowsHome({onManual, onAll, onAsk}){
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, overflowY:'auto', background:T.pageBg}}>
      <div style={{maxWidth:760, margin:'0 auto', padding:'72px 24px 40px', display:'flex', flexDirection:'column', gap:20}}>
        <span style={{fontSize:22, fontWeight:600, color:T.attioText, textAlign:'center'}}>Workflows</span>
        {/* It creates a workflow: Spring → Workflows and a workflow Create (2026-12-01, the audit). */}
        {springCan('workflows') && workflowCan('create') && <SpringAsk onAsk={onAsk} placeholder="Ask Spring to create a workflow"/>}
        {/* Under the box, from its left edge (2026-11-24). */}
        <div style={{display:'flex', justifyContent:'flex-start', gap:8}}>
          {onManual && <StSecondary label="Create Workflow Manually" onClick={onManual}/>}
          <StSecondary label="All Workflows" onClick={onAll}/>
        </div>
      </div>
    </div>
  );
}
// `previewOnly`: drawn hidden for a Preview of one of its views (Settings → Layout Settings): the list, nothing in the address.
function WorkflowsPage({data, setData, previewOnly}){
  const ctx = useWorkflowEngineCtx();
  /* In the address (router.jsx, 2026-11-30): workflows (Spring), workflows/all (the list),
     workflows/<id> (a saved workflow's builder), workflows/new (one not saved yet — not restored). */
  const savedWorkflow = (id) => (data.workflows || []).find(w => w.id === id && workflowCan('view', w)) || null;
  const routeSub = useRouteInitial('sub');
  const [view, setView] = React.useState(routeSub || previewOnly ? 'list' : 'home');         // 'home' (Spring) | 'list'
  const [editing, setEditing] = React.useState(() => !previewOnly && routeSub && routeSub !== 'all' ? savedWorkflow(routeSub) : null);     // a workflow
  const sub = editing ? ((data.workflows || []).some(w => w.id === editing.id) ? editing.id : 'new') : view === 'list' ? 'all' : null;
  useRouteParam('sub', sub, {off:!!previewOnly, isDefault:!sub, push:(a, b) => a !== 'new',   // a new workflow's first save isn't a place of its own
    apply:(x) => x !== sub && leaveAsk(() => { setView(x ? 'list' : 'home'); setEditing(x && x !== 'all' && x !== 'new' ? savedWorkflow(x) : null); })});
  const [reverting, setReverting] = React.useState(null);   // workflows: Revert Workflow, one's ⋯ or the ticked ones' (the Revert side panel, 2026-12-29)
  const [deleting, setDeleting] = React.useState(null);   // a workflow
  const [renaming, setRenaming] = React.useState(null);   // a workflow
  const [stub, setStub] = React.useState(null);
  const pipelineOf = (id) => (data.pipelines || []).find(p => p.id === id);
  const lastRunOf = (id) => ctx && ctx.state.runs.filter(r => r.workflowId === id && r.startedAt).sort((a, b) => b.startedAt - a.startedAt)[0];
  // Active (green), Needs attention (on, but a stage, template or person it uses is gone — fixed in the builder), Off.
  const WORKFLOW_LIST_STATUS = {'Active':{label:'Active', tone:'success'}, 'Needs attention':{label:'Needs attention', tone:'warn'}, 'Off':{label:'Off', tone:'neutral'}};
  const rows = (data.workflows || []).filter(raw => workflowCan('view', raw)).map(raw => {
    const w = normalizeWorkflow(raw), views = workflowAllTriggerViews(w), branches = workflowIfBranches(w);
    // Its context's pipeline and stage (else its stage trigger's stage) — not the place it was opened from.
    const pl = pipelineOf(workflowPipeline(w)), stage = workflowStage(w) || (pl ? (views.find(v => v.triggerConfig.stage) || {triggerConfig:{}}).triggerConfig.stage : null);
    const ready = workflowReady(w, data);
    const run = lastRunOf(w.id);
    return {id:w.id, raw, createdBy:creatorOf(w), name:w.name || workflowTitle(data, w) || 'Workflow', typeName:(workflowTypeOf(w.type) || {}).label || '—', objectName: w.context.object ? objectName(data, w.context.object) : '—',
      pipelineName: pl ? pl.label : '—', stageName: stage && pl ? ((pl.stages.find(s => s.id === stage) || {}).label || '—') : '—',
      // Each branch's triggers; with ELSE IFs, each named ("IF … · ELSE IF …").
      triggerText: branches.map((b, i) => { const t = workflowTriggerViews(b).map(v => triggerSummary(data, v) || (workflowTrigger(v.trigger) || {}).label).filter(Boolean).join(b.triggerMatch === 'any' ? ' · or · ' : ' · and · ');
        return branches.length > 1 ? `${ifBranchLabel(i).replace(/ \d+$/, '')}: ${t || '—'}` : t; }).filter(Boolean).join('  ·  ') || '—',
      actionCount:workflowAllActions(w).length, appliesTo:appliesToText(data, w), status: w.active === false ? 'Off' : ready ? 'Active' : 'Needs attention', ready, version:`v${w.version || 1}`,
      lastRun: run ? new Date(run.startedAt).toLocaleString('en-US', {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}) : '—'};
  });
  const hub = useRecordHub();
  /* Bulk Actions: Turn On, Turn Off, Revert Workflows and Delete — the row ⋯'s, for each ticked workflow the person may
     (Turn On only for one that's ready). Rename stays on the row. */
  const say = (m) => hub && hub.toast(m);
  const pick = (ids, ok) => rows.filter(r => ids.includes(r.id) && ok(r));
  const turn = (ids, clear, on) => { const list = pick(ids, r => canWorkflow(data, r.raw, 'stop') && (on ? r.status === 'Off' && r.ready : r.status !== 'Off'));
    list.forEach(r => setWorkflowActiveIn(setData, r.id, on)); clear(); say(`${plural(list.length, 'workflow')} turned ${on ? 'on' : 'off'}`); };
  const wfBulk = useTableBulkDelete({kept:'workflows', rows, noun:'workflow', canDelete:(r) => canWorkflow(data, r.raw, 'delete'), skipNote:'not yours to delete',
    remove:(ids) => ids.forEach(id => deleteWorkflowIn(setData, id, true)), onDone:(n) => say(`${plural(n, 'workflow')} deleted`)});
  const schema = {
    properties:WORKFLOW_LIST_COLS, noun:'workflow', searchKeys:['name', 'pipelineName', 'stageName'], fillWidth:true, canCreateProperty:false,
    bulkActions:(ids, clear) => [{label:'Turn On', onClick:()=>turn(ids, clear, true)}, {label:'Turn Off', onClick:()=>turn(ids, clear, false)},
      ...(pick(ids, r => canWorkflow(data, r.raw, 'revert')).length ? [{label:'Revert Workflows', onClick:()=>setReverting(pick(ids, r => canWorkflow(data, r.raw, 'revert')).map(r => r.raw))}] : []), ...wfBulk.bulkActions(ids, clear)],
    filterProps:[{key:'name', label:'Workflow', type:'text'}, {key:'appliesTo', label:'Applies To', type:'text'}, {key:'typeName', label:'Type', type:'select'}, {key:'pipelineName', label:'Pipeline', type:'select'}, {key:'stageName', label:'Stage', type:'select'}, {key:'status', label:'Status', type:'select'}],
    selectValues:{typeName:WORKFLOW_TYPES.map(t => t.label), pipelineName:(data.pipelines || []).map(p => p.label), stageName:[...new Set((data.pipelines || []).flatMap(p => p.stages.map(s => s.label)))], status:['Active', 'Needs attention', 'Off']},
    renderCell:(key, r) => key === 'name' ? <ContactName name={r.name} onOpen={()=>setEditing(r.raw)} style={{fontSize:'inherit', fontWeight:500}}/>
      : key === 'status' ? <StatusPill status={r.status} map={WORKFLOW_LIST_STATUS}/>
      : undefined,
    // Turn on / off, Rename and Delete: Create · Edit · View · Delete · Revert in the workflow's section (by its Applies To — 2026-11-26).
    renderActions:(r) => <RowActionsMenu title="Workflow Actions" width={MENU_W} items={[
      {label:'Open Workflow', onClick:()=>setEditing(r.raw)},
      // Turn on: only a workflow that's ready (one needing attention is opened and fixed first).
      ...(canWorkflow(data, r.raw, 'stop') ? [{label: r.status === 'Off' ? 'Turn On' : 'Turn Off', disabled: r.status === 'Off' && !r.ready, onClick:()=>setWorkflowActiveIn(setData, r.id, r.status === 'Off')}] : []),
      ...(canWorkflow(data, r.raw, 'edit') ? [{label:'Rename Workflow', onClick:()=>setRenaming(r)}] : []),
      ...(canWorkflow(data, r.raw, 'revert') ? [{label:'Revert Workflow', onClick:()=>setReverting([r.raw])}] : []),
      ...(canWorkflow(data, r.raw, 'delete') ? [{label:'Delete Workflow', danger:true, onClick:()=>setDeleting(r.raw)}] : []),
    ]}/>,
  };
  return (
    <div style={{position:'relative', flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden'}}>
      {view === 'home'
        ? <WorkflowsHome onAll={()=>setView('list')} onAsk={(q, files)=>openSpring(q, files)}
            onManual={workflowCan('create') ? ()=>setEditing(newWorkflowDraft({}, {type:'workflows'})) : null}/>
        : <RecordViewsModule inset="page" place="workflowsViews" schema={schema} rows={rows} columns={WORKFLOW_LIST_COLS.map(c => c.key)} defaultViews={[{id:'wfl-all', name:'All Workflows'}]}
            adaptSaved={withAppliesToColumn}
            actions={() => workflowCan('create') && <NewButton label="New Workflow" onClick={()=>setView('home')}/>}/>}
      {/* The builder: a full section over the page, as from a pipeline stage; closed, the list shows. */}
      {editing && <WorkflowEditorOverlay data={data} setData={setData} workflow={editing} switcher={switcherOf(rows.map(r => ({id:r.id, name:r.name, sub:r.objectName, meta:r.status})), editing.id, 'Workflows', (id)=>setEditing(savedWorkflow(id)))} onClose={()=>{ setEditing(null); setView('list'); }} onStub={setStub}/>}
      {renaming && <RenameWorkflowModal name={renaming.raw.name || renaming.name} onCancel={()=>setRenaming(null)}
        onSave={(name)=>{ renameWorkflowIn(setData, renaming.id, name); setRenaming(null); }}/>}
      {reverting && <RevertPanel workflows={reverting} onClose={()=>setReverting(null)}/>}
      {deleting && (
        <StModal title="Delete Workflow" primary="Delete Workflow" danger onCancel={()=>setDeleting(null)}
          onSubmit={()=>{ deleteWorkflowIn(setData, deleting.id); setDeleting(null); }}>
          <div style={{fontSize:13, color:T.attioText}}>Delete {deleting.name || 'this workflow'}? It stops running; its run history stays. {RD_NOTE}</div>
        </StModal>
      )}
      {wfBulk.bulkModal}
      {stub && <StubPanel title={stub} onClose={()=>setStub(null)} zIndex={110}/>}
    </div>
  );
}

Object.assign(window, {WorkflowsPage});
