/* HOF Pulse ERP — the ERP Admin's console (2026-11-26).

   ERP Admins are the admins of the company that sells Pulse (workspaces.jsx ERP_ADMIN: one hard-coded
   default in every company, and those invited). Signed in, an ERP Admin starts here — not on the
   ERP home — under the Pulse header (app.jsx Header `console`):

   Companies (ErpCompaniesPage) — the companies they administer, as a list (the prototype has one:
     the Organization, HOF Global): the company, its CRM branches, users and ERP Admins; two text
     actions on each row:
       Access ERP — into that company's ERP (the ERP home, as its people see it, with every branch);
         the ERP header's back arrow returns to Companies. Inside, the CRM's Seats tab has the seat
         controls only ERP Admins have (usersTeams.jsx SeatsModule).
       Access ERP Admins — that company's ERP Admins (ErpAdminsPage).
   ERP Admins (ErpAdminsPage) — the default first (tagged Default), then the invited: Name, Email,
     Status (Pending until their first sign-in, then Activated — workspaces.jsx
     acceptErpAdminInvite), Invited By, Invited On. New ERP Admin invites someone (name and email;
     not someone already an ERP Admin, nor one of the company's users). Row ⋯: a pending invite —
     Resend Invite, Cancel Invite; an activated one — Remove ERP Admin (asked first). The default
     ERP Admin can't be removed, and no one removes themselves. Only ERP Admins see any of this.
   No invite is really emailed. */

const ERP_COMPANY_COLUMNS = [{key:'name', label:'Company', width:260}, {key:'crm', label:'CRM Branches', width:160}, {key:'users', label:'Users', width:120}, {key:'admins', label:'ERP Admins', width:140}];
const ERP_ADMIN_COLUMNS = [{key:'name', label:'Name', width:240}, {key:'email', label:'Email', width:260}, {key:'status', label:'Status', width:140},
  {key:'invitedBy', label:'Invited By', width:180}, {key:'invitedOn', label:'Invited On', width:150}];
const erpDate = (iso) => iso ? new Date(iso).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'}) : '—';

function ErpCompaniesPage({onAccessErp, onAccessAdmins}){
  const reg = useOrg();
  // The companies the signed-in ERP Admin is one of (the prototype's one Organization).
  const rows = isErpAdmin() ? [{id:'org', name:reg.org.name, logo:reg.org.logo, crm:String(reg.crm.length), users:String(orgUsers().length), admins:String(erpAdmins().length)}] : [];
  const schema = {
    properties:ERP_COMPANY_COLUMNS, filterProps:[{key:'name', label:'Company', type:'text'}], selectValues:{}, noun:'company', nounPlural:'companies', searchKeys:['name'],
    selectable:false, boards:false, fillWidth:true, canCreateProperty:false, pinGutter:false, actionsWidth:260,
    renderCell:(key, r) => key === 'name' ? <span style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
        <MarkTile logo={r.logo} size={22}/><span style={{fontWeight:500, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{r.name}</span></span>
      : undefined,
    renderActions:() => <span onMouseDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} style={{display:'flex', gap:14, whiteSpace:'nowrap'}}>
      <StTextAction label="Access ERP" onClick={onAccessErp}/><StTextAction label="Access ERP Admins" onClick={onAccessAdmins}/></span>,
  };
  return (
    <SettingsPage fill>
      <RecordViewsModule flushTop place={null} savedViews={false} storeKey="views:erp-companies-v1" schema={schema} rows={rows} columns={ERP_COMPANY_COLUMNS.map(c => c.key)}
        defaultViews={[{id:'erp-companies-all', name:'All Companies', sort:{key:'name', dir:'asc'}}]}/>
    </SettingsPage>
  );
}

function ErpAdminsPage({onBack}){
  const reg = useOrg();
  const hub = useRecordHub();
  const [inviting, setInviting] = React.useState(false);
  const [confirm, setConfirm] = React.useState(null);   // {kind:'remove'|'cancel', admin}
  const me = erpAdminSelf();
  const toast = (m) => hub && hub.toast && hub.toast(m);
  const rows = erpAdmins().map(a => ({...a, invitedBy:a.isDefault ? '—' : a.invitedBy || '—', invitedOn:a.isDefault ? '—' : erpDate(a.invitedAt)}));
  const invited = () => ORG_REGISTRY.erpAdmins || [];
  const schema = {
    properties:ERP_ADMIN_COLUMNS, filterProps:[{key:'name', label:'Name', type:'text'}, {key:'email', label:'Email', type:'text'}, {key:'status', label:'Status', type:'select'}],
    selectValues:{status:['Activated', 'Pending']}, noun:'ERP Admin', searchKeys:['name', 'email'],
    selectable:false, boards:false, fillWidth:true, canCreateProperty:false, pinGutter:false,
    renderCell:(key, r) => key === 'name' ? <span style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
        <Avatar name={r.name} size={22}/><span style={{fontWeight:500, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{r.name}</span>
        {r.isDefault && <span style={{fontSize:11.5, fontWeight:500, color:T.gray600, background:T.headerBg, borderRadius:6, padding:'2px 6px', flexShrink:0}}>Default</span>}</span>
      : key === 'status' ? <StatusPill status={r.status} map={STATUS_PILLS}/>
      : undefined,
    // The default, and oneself, have nothing to remove.
    renderActions:(r) => {
      const items = r.status === 'Pending'
        ? [{label:'Resend Invite', onClick:()=>{ setErpAdmins(invited().map(a => a.id === r.id ? {...a, invitedAt:new Date().toISOString(), invitedBy:CURRENT_USER.name} : a)); toast(`Invite sent again to ${r.email}`); }},
           {label:'Cancel Invite', danger:true, onClick:()=>setConfirm({kind:'cancel', admin:r})}]
        : !r.isDefault && !(me && me.id === r.id) ? [{label:'Remove ERP Admin', danger:true, onClick:()=>setConfirm({kind:'remove', admin:r})}] : [];
      return items.length ? <RowActionsMenu title="ERP Admin Actions" items={items}/> : null;
    },
  };
  const drop = (a) => { setErpAdmins(invited().filter(x => x.id !== a.id)); setConfirm(null); };
  return (
    <SettingsPage fill>
      <div style={{display:'flex', alignItems:'center', gap:10, padding:'4px 0 12px'}}>
        <button onClick={onBack} title="Companies" aria-label="Companies" style={{display:'flex', border:'none', background:'transparent', padding:0, cursor:'pointer'}}><Icon name="arrowLeft" size={16} color={T.gray600}/></button>
        <MarkTile logo={reg.org.logo} size={22}/>
        <span style={{fontSize:15, fontWeight:600, color:T.attioText}}>{reg.org.name}</span>
        <span style={{fontSize:15, color:T.attioMuted}}>ERP Admins</span>
      </div>
      <RecordViewsModule flushTop place={null} savedViews={false} storeKey="views:erp-admins-v1" schema={schema} rows={rows} columns={ERP_ADMIN_COLUMNS.map(c => c.key)}
        defaultViews={[{id:'erp-admins-all', name:'All ERP Admins'}]}
        actions={() => <NewButton label="New ERP Admin" onClick={()=>setInviting(true)}/>}/>
      {inviting && <InviteErpAdminModal onClose={()=>setInviting(false)} onInvite={(name, email) => {
        const base = name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '') || 'erp-admin';
        setErpAdmins([...invited(), {id:`erp-${base}-${Date.now().toString(36)}`, name, email, status:'Pending', invitedBy:CURRENT_USER.name, invitedAt:new Date().toISOString()}]);
        setInviting(false); toast(`Invite sent to ${email}`); }}/>}
      {confirm && confirm.kind === 'remove' && <StModal title="Remove ERP Admin" primary="Remove ERP Admin" danger onCancel={()=>setConfirm(null)}
        onSubmit={()=>{ drop(confirm.admin); toast(`${confirm.admin.name} removed as ERP Admin`); }}>
        <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{confirm.admin.name} will no longer be an ERP Admin of {reg.org.name}.</div>
      </StModal>}
      {confirm && confirm.kind === 'cancel' && <StModal title="Cancel Invite" primary="Cancel Invite" danger onCancel={()=>setConfirm(null)}
        onSubmit={()=>{ drop(confirm.admin); toast(`Invite to ${confirm.admin.email} cancelled`); }}>
        <div style={{fontSize:13, color:T.gray600}}>{confirm.admin.name} won't be able to join with this invite.</div>
      </StModal>}
    </SettingsPage>
  );
}

/* New ERP Admin: their name and email; the invite is Pending until they first sign in. */
function InviteErpAdminModal({onClose, onInvite}){
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const e = email.trim().toLowerCase(), valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const error = !e || !valid ? '' : isErpAdminEmail(e) ? 'Already an ERP Admin' : orgUserByEmail(e) ? `Already a user of ${ORG_REGISTRY.org.name}` : '';
  return (
    <StModal title="New ERP Admin" primary="Send Invite" canSubmit={!!name.trim() && valid && !error} onCancel={onClose} onSubmit={()=>onInvite(name.trim(), e)}>
      <div><label style={fieldLabel}>Full Name<Req/></label><input value={name} onChange={ev=>setName(ev.target.value)} style={fieldInput} aria-label="Full Name" autoFocus/></div>
      <div><label style={fieldLabel}>Email<Req/></label><input value={email} onChange={ev=>setEmail(ev.target.value)} style={fieldInput} aria-label="Email" type="email"/>
        {error && <div style={{fontSize:12, color:T.red, marginTop:6}}>{error}</div>}</div>
    </StModal>
  );
}

Object.assign(window, {ErpCompaniesPage, ErpAdminsPage, InviteErpAdminModal});
