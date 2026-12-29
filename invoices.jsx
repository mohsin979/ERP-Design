/* HOF Pulse ERP — Invoices: one per payment of a Payment Plan (accounting.jsx), and Tools → Invoices.

   Rebuilt on 2026-12-29 (Mohsin), in two steps the same day. A SCHEDULED payment — an installment, each month
   or year of a subscription, the balance of a part-paid one — has its invoice SENT on its Invoice Issue Date
   (InvoiceIssuer, invoicesDueOn): the next number, dated that day, emailed to the record's person as a PDF
   (logInvoiceEmail), listed as Sent until it's paid. Not before the quote is signed, not while the plan is
   frozen (what fell due meanwhile goes out once it isn't), not after a subscription's end, and never for a
   payment whose date is "Not decided yet". The DEPOSIT and a ONE-TIME payment are billed by the quote itself: their
   invoice exists only once the payment is confirmed.

   A payment confirmed on its plan (confirmInvoice) makes its sent invoice Paid; with none sent, it takes the next number (INV-<year>-<nnnn>, a counter per CRM branch that only goes up), the issue and due dates
   the quote gave that payment, and goes to the record's person with the PAID stamp, as a PDF
   (logPaidInvoiceEmail). Unpaid, it shows on its plan, in Payments Due and Payments Overdue.
   A part payment's invoice is for what was received (the sent one is archived); its balance has its own.

   An invoice never changes. It keeps the amount, currency, dates, person, brand and the plan's payments
   as they were (`structure`). It is Sent (stored as `issued`), Paid, or Archived: superseded by a plan's change, part paid, or its
   payment reversed (accounting.jsx reversePayment). An archived one can be deleted.

   Invoices issued unpaid before that day, of any type, are Sent too: the client has them.

   Tools → Invoices: the record types as tabs, then Sent (to start with), Paid and Archived; search and Filters (quotes.jsx
   ToolStatusHead). Permissions: the record type's Tools → Invoices. */

const INVOICE_STATUS = {sent:{label:'Sent', tone:'info'}, paid:{label:'Paid', tone:'success', mark:'check'}, archived:{label:'Archived', tone:'neutral', mark:'grey'}};
const invoiceStatusOf = (inv) => inv.status === 'paid' || inv.status === 'archived' ? inv.status : 'sent';
const InvoiceStatusPill = ({invoice}) => <StatusTag status={invoiceStatusOf(invoice)} map={INVOICE_STATUS}/>;
// The next number: from a counter that only goes up (store.jsx `ids.invoices`), never below one used.
const invoiceNumber = (list, year) => {
  ensureIdFloor('invoices', quoteSeqFloor(list));
  return `INV-${year || new Date().getFullYear()}-${String(newRecordId('invoices')).padStart(4, '0')}`;
};
// A payment's invoice that counts: the one issued or paid (an archived one no longer does).
const currentInvoiceOf = (invoices, planId, instId) => (invoices || []).find(v => v.planId === planId && v.instId === instId && v.status !== 'archived') || null;
const planInvoices = (invoices, planId) => (invoices || []).filter(v => v.planId === planId);
const paidSum = (inst) => r2((inst.payments || []).reduce((a, p) => a + (Number(p.amount) || 0), 0));
const paidDays = (inst) => (inst.payments || []).map(p => dayOf(p.paidOn)).filter(Boolean).sort();
// The plan's payments as an invoice shows them (kept on it as they were when it was issued).
const invoiceStructure = (s) => (s.installments || []).filter(x => !(s.installments || []).some(b => b.parentId === x.id))
  .map(x => ({id:x.id, description:x.description, amount:x.amount, dueDate:x.dueDate || '', tentative:x.tentative || ''}));
// Its due date: the payment's, never before the day the invoice is issued (2026-12-25); none set: that day.
const invoiceDueOn = (inst, on) => { const due = dayOf(inst.dueDate) || on; return due < on ? on : due; };
// A new invoice for a payment of plan `s`, issued `on` (a day), as it stands now.
// The consultant on it: who holds the record, as on its quote (quotePages.jsx quotePerson).
const invoiceConsultant = (hub, x) => { const {name, email, phone} = quotePageFill(hub, {...((hub.quotes || []).find(q => q.id === x.quoteId) || {}), object:x.object, recordId:x.recordId, createdBy:x.createdBy}).owner; return {name, email, phone}; };
function buildInvoice(hub, s, inst, {on, number, brandId}){
  const person = hubRecordPerson(hub, s.object, s.recordId) || {name:'', email:''};
  return {id:acId('inv'), number, planId:s.id, planNumber:s.number || '', revision:s.revision || 1, instId:inst.id, object:s.object, recordId:s.recordId,
    description:inst.description, paymentType:paymentTypeOf(s), amount:r2(inst.amount), currency:scheduleCurrency(s),
    issueDate:on, dueDate:on ? invoiceDueOn(inst, on) : dayOf(inst.dueDate) || '', plannedIssue:dayOf(inst.invoiceDate) || '', issuedAt:new Date().toISOString(),
    billTo:{name:person.name || '', email:person.email || '', phone:person.phone || ''}, consultant:invoiceConsultant(hub, s), brandId, structure:invoiceStructure(s), ongoing:planOngoing(s.plan), status:'issued'};
}
/* A deleted record's plan stops (2026-12-25, Mohsin): what's unpaid on it is no longer owed; the record
   restored, it is back — read from whether the record is there, nothing is written on the plan. */
const recordStands = (hub, object, id) => { const list = (hub.records || {})[object]; return !list || id == null || list.some(r => sameId(r.id, id)); };
/* The invoice as a PDF (2026-12-14, ERP-866 / 867): InvoiceDocument on A4, as a quotation's
   (quotes.jsx quotePdfBlob), attached to its email — the invoice as issued, then the paid invoice
   with the PAID stamp. → an attachment, or null when it can't be made (the email goes without it). */
async function invoicePdfAttachment(hub, inv, name){
  try {
    await loadFileScript(HTML2PDF_JS);
    const host = document.createElement('div');
    host.style.cssText = `position:fixed;left:-${QUOTE_PDF_W + 200}px;top:0;width:${QUOTE_PDF_W}px;background:#fff;font-family:'DM Sans',sans-serif`;
    document.body.appendChild(host);
    const root = ReactDOM.createRoot(host);
    try {
      // Drawn apart from the page, so the hub is passed in.
      root.render(<RecordHubCtx.Provider value={hub}><InvoiceDocument invoice={inv} flat/></RecordHubCtx.Provider>);
      await new Promise(r => setTimeout(r, 250));
      await Promise.all([...host.querySelectorAll('img')].map(img => img.complete ? null : new Promise(r => { img.onload = img.onerror = r; })));
      const blob = await window.html2pdf().set({margin:[20, 0, 20, 0], image:{type:'jpeg', quality:.9}, html2canvas:{scale:1.5, useCORS:true, backgroundColor:'#ffffff'},
        jsPDF:{unit:'pt', format:'a4', orientation:'portrait'}}).from(host.firstChild).outputPdf('blob');
      return {id:`att-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name, size:blob.size, mime:'application/pdf', dataUrl:await blobDataUrl(blob)};
    } finally { root.unmount(); host.remove(); }
  } catch(e){ return null; }
}
// The invoice emails go out one after another, in the order they're asked for (the invoice before its paid invoice).
let invoiceMails = Promise.resolve();
const queueInvoiceMail = (send) => (invoiceMails = invoiceMails.then(send, send));
// The email a sent invoice goes out in (on the record's activity, as a sent quote's), the invoice attached.
function logInvoiceEmail(hub, inv){
  if(!hub.add) return;
  queueInvoiceMail(async () => { const pdf = await invoicePdfAttachment(hub, inv, `${inv.number}.pdf`);
  hub.add(inv.object, inv.recordId, {type:'email', direction:'sent', status:'sent', to:[inv.billTo.email].filter(Boolean), source:'you', by:null, invoiceId:inv.id, ...(pdf ? {attachments:[pdf]} : {}),
    title:`Invoice ${inv.number}: ${inv.description}`,
    body:`Hi ${emailFirstName(inv.billTo.name) || 'there'},\n\nPlease find your invoice ${inv.number} for ${inv.description} (${PAYMENT_TYPE_LABEL[inv.paymentType] || 'Payment'}${inv.planNumber ? `, ${inv.planNumber}` : ''}).\n\n`
      + `Amount: ${fmtMoney(inv.amount, inv.currency)}\nInvoice issue date: ${fmtQuoteDate(inv.issueDate)}\nDue date: ${fmtQuoteDate(inv.dueDate)}\n\nKind regards,\n${CURRENT_USER.name}`}); });
}
/* The paid invoice (2026-12-14, ERP-866): once a payment makes an invoice Paid, the same invoice — its
   number and issue date, now with the PAID stamp — goes to the record's person as the receipt, an email
   on the record's activity after the invoice's own, the paid invoice attached ("<number> (Paid).pdf"). */
function logPaidInvoiceEmail(hub, inv, paidOn){
  if(!hub.add) return;
  const paid = {...inv, status:'paid', paidOn:inv.paidOn || dayOf(paidOn)};
  queueInvoiceMail(async () => { const pdf = await invoicePdfAttachment(hub, paid, `${inv.number} (Paid).pdf`);
  hub.add(inv.object, inv.recordId, {type:'email', direction:'sent', status:'sent', to:[inv.billTo.email].filter(Boolean), source:'you', by:null, invoiceId:inv.id, receipt:true, ...(pdf ? {attachments:[pdf]} : {}),
    title:`Paid invoice ${inv.number}: ${inv.description}`,
    body:`Hi ${emailFirstName(inv.billTo.name) || 'there'},\n\nThank you for your payment. Please find your paid invoice ${inv.number} for ${inv.description} (${PAYMENT_TYPE_LABEL[inv.paymentType] || 'Payment'}${inv.planNumber ? `, ${inv.planNumber}` : ''}).\n\n`
      + `Amount paid: ${fmtMoney(inv.amount, inv.currency)}\nPaid on: ${fmtQuoteDate(paidOn)}\nInvoice issue date: ${fmtQuoteDate(inv.issueDate)}\n\nKind regards,\n${CURRENT_USER.name}`}); });
}
/* A payment confirmed (accounting.jsx savePayment): its invoice, Paid. `partial`: for what was received,
   the balance (due `balanceDue`) listed beside it. One issued unpaid before 2026-12-29 becomes it. */
function confirmInvoice(hub, s, inst, {payment, partial, balanceDue}){
  const at = new Date().toISOString(), paidOn = dayOf(payment.paidOn), before = currentInvoiceOf(hub.invoices, s.id, inst.id);
  const paid = {status:'paid', paidOn, paymentId:payment.id, paidAt:at};
  let inv = before && !partial ? {...before, ...paid} : null;
  if(!inv){
    const amount = r2(payment.amount), v = buildInvoice(hub, s, inst, {on:dayOf(inst.invoiceDate) || paidOn, number:invoiceNumber(hub.invoices || [], paidOn.slice(0, 4)), brandId:keepQuoteBrand()});
    inv = {...v, ...paid, ...(partial ? {amount, structure:v.structure.flatMap(x => x.id !== inst.id ? [x] : [{...x, amount}, {id:'balance', description:`Balance of ${inst.description}`, amount:r2(inst.amount - amount), dueDate:balanceDue || '', tentative:''}])} : {})};
  }
  hub.setInvoices(list => before && !partial ? list.map(x => x.id === inv.id ? inv : x)
    : [...list.map(x => before && x.id === before.id ? {...x, status:'archived', archivedAt:at, archivedReason:'partial', received:r2(payment.amount)} : x), inv]);
  // "Invoice issued" on the record's trail, then the paid invoice to the client.
  if(!before || partial) hub.add(inv.object, inv.recordId, {type:'invoice', invoiceId:inv.id, number:inv.number, amountText:fmtMoney(inv.amount, inv.currency), payment:inv.description, planNumber:inv.planNumber || '', source:'team', by:''});
  logPaidInvoiceEmail(hub, inv, paidOn);
  return inv;
}
/* A plan saved with changes (accounting.jsx): its unpaid invoices whose payment changed — its amount,
   due date or invoice date, or gone from the plan — are archived (superseded at the revision before
   `s`'s); the plan's next sync issues the new ones. */
function archiveChangedInvoices(list, s){
  const at = new Date().toISOString();
  return list.map(v => {
    if(v.planId !== s.id || v.status !== 'issued') return v;
    const inst = (s.installments || []).find(x => x.id === v.instId);
    const changed = !inst || r2(inst.amount) !== r2(v.amount) || invoiceDueOn(inst, v.issueDate || '') !== (v.dueDate || '') || (!!inst.invoiceDate && dayOf(inst.invoiceDate) !== v.plannedIssue && !!v.plannedIssue);
    return changed ? {...v, status:'archived', archivedAt:at, archivedReason:'superseded', archivedRevision:(s.revision || 2) - 1} : v;
  });
}
/* Payments recorded before invoicing, once, quietly: each paid one's invoice, in the order they were paid. */
function backfillInvoices(hub){
  const items = (hub.accounting || []).filter(s => recordStands(hub, s.object, s.recordId)).flatMap(s => (s.installments || []).filter(i => paidSum(i) > 0 && !currentInvoiceOf(hub.invoices, s.id, i.id))
    .map(inst => ({s, inst, on:dayOf(inst.invoiceDate) || dayOf(inst.invoicedAt) || paidDays(inst)[0] || ''}))).filter(x => x.on).sort((a, b) => a.on.localeCompare(b.on));
  if(!items.length) return;
  const brandId = keepQuoteBrand();
  let all = [...(hub.invoices || [])];
  const made = items.map(({s, inst, on}) => { const last = inst.payments[inst.payments.length - 1];
    const v = {...buildInvoice(hub, s, inst, {on, number:invoiceNumber(all, on.slice(0, 4)), brandId}), amount:paidSum(inst), status:'paid', paidOn:dayOf(last.paidOn), paymentId:last.id, paidAt:last.recordedAt || new Date().toISOString()};
    all = [...all, v]; return v; });
  hub.setInvoices(list => [...list, ...made]);
}
function InvoiceBackfill(){
  const hub = useRecordHub(), done = !!(hub.data || {}).invoicesBackfilled;
  React.useEffect(() => { if(done || DB.isStale()) return; backfillInvoices(hub); hub.setData(d => ({...d, invoicesBackfilled:true})); }, [done]);
  return null;
}

/* A scheduled payment: any of a subscription's; an installment plan's, the deposit (its first) and its balance apart. */
const isScheduledPayment = (s, inst) => { const type = paymentTypeOf(s), list = s.installments || []; if(type === 'recurring') return true; if(type !== 'installments') return false;
  const first = list.find(x => !x.parentId); let x = inst; while(x.parentId){ const up = list.find(y => y.id === x.parentId); if(!up) break; x = up; } return !!first && x.id !== first.id; };
// The scheduled payments whose invoice goes out by `today`: dated, unpaid, with none yet, not split into a balance.
function invoicesDueOn(hub, today){
  const has = new Set((hub.invoices || []).filter(v => v.status !== 'archived').map(v => `${v.planId}|${v.instId}`));
  return (hub.accounting || []).flatMap(s => s.frozen || !planOwed(s) || !recordStands(hub, s.object, s.recordId) ? [] : (s.installments || []).filter(i => { const on = dayOf(i.invoiceDate);
    return on && on <= today && !(s.cancelledOn && on > s.cancelledOn) && Number(i.amount) > 0 && !(i.payments || []).length && !has.has(`${s.id}|${i.id}`)
      && !(s.installments || []).some(x => x.parentId === i.id) && isScheduledPayment(s, i); }).map(inst => ({s, inst, on:dayOf(inst.invoiceDate)})));
}
/* The sending: on every change of the plans and invoices, and as the day turns; in the order they fell due, each
   dated the day it's sent. A tab whose data is out of date leaves it to the current one. */
function InvoiceIssuer(){
  const hub = useRecordHub(), [day, setDay] = React.useState(() => ymdOf(new Date())), sent = React.useRef(new Set());   // sent here, until the invoices show them
  const ready = !!(hub.data || {}).invoicesBackfilled;
  React.useEffect(() => { const t = setInterval(() => setDay(ymdOf(new Date())), 60000); return () => clearInterval(t); }, []);
  React.useEffect(() => {
    if(!ready || DB.isStale()) return;
    const key = (x) => `${x.s.id}|${x.inst.id}`, seen = new Set((hub.invoices || []).map(v => `${v.planId}|${v.instId}`)); sent.current.forEach(k => seen.has(k) && sent.current.delete(k));
    const due = invoicesDueOn(hub, day).filter(x => !sent.current.has(key(x))).sort((a, b) => a.on.localeCompare(b.on)); if(!due.length) return;
    due.forEach(x => sent.current.add(key(x)));
    const brandId = keepQuoteBrand(); let all = [...(hub.invoices || [])];
    const made = due.map(({s, inst}) => { const v = buildInvoice(hub, s, inst, {on:day, number:invoiceNumber(all, day.slice(0, 4)), brandId}); all = [...all, v]; return v; });
    hub.setInvoices(list => [...list, ...made.filter(v => !currentInvoiceOf(list, v.planId, v.instId))]);
    made.forEach(v => { hub.add(v.object, v.recordId, {type:'invoice', invoiceId:v.id, number:v.number, amountText:fmtMoney(v.amount, v.currency), payment:v.description, planNumber:v.planNumber || '', source:'team', by:''}); logInvoiceEmail(hub, v); });
  }, [hub.accounting, hub.invoices, hub.records, day, ready]);
  return null;
}

/* ── The invoice ── on the brand it was issued with: who it's for, its dates, the payment it's for
   and its amount, then the plan's payments with this one marked. Paid: the PAID stamp, beside the
   amount. */
function PaidStamp({on}){
  return (
    <div aria-label="Paid" style={{flexShrink:0, alignSelf:'center', transform:'rotate(-12deg)', border:'3px solid #12B76A', borderRadius:10, padding:'6px 18px 5px',
      color:'#12B76A', textAlign:'center', pointerEvents:'none', margin:'0 6px'}}>
      <div style={{fontSize:30, fontWeight:800, letterSpacing:5, lineHeight:1}}>PAID</div>
      {on && <div style={{fontSize:11, fontWeight:600, letterSpacing:.4, marginTop:3}}>{fmtQuoteDate(on)}</div>}
    </div>
  );
}
function InvoiceDocument({invoice, flat}){
  const hub = useRecordHub();
  const brand = quoteBrand(invoice), record = hubRecord(hub, invoice.object, invoice.recordId);
  const status = invoiceStatusOf(invoice), cur = invoice.currency;
  const muted = {fontSize:12, color:T.attioMuted};
  const section = {fontSize:11, fontWeight:700, letterSpacing:.6, textTransform:'uppercase', color:brand.colors.secondary, marginBottom:10};
  const money = {fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'};
  const cell = (label, value) => <div><div style={muted}>{label}</div><div style={{fontSize:13.5, color:T.attioText, overflowWrap:'anywhere'}}>{value || '—'}</div></div>;
  const rows = invoice.structure || [];
  return (
    <div style={{position:'relative'}}>
      <BrandedDocument brand={brand} label="Invoice" number={invoice.number} flat={flat}>
        <div style={{padding:'18px 24px', display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(150px, 1fr))', gap:16, borderBottom:`1px solid ${T.attioLine}`}}>
          <div><div style={muted}>Bill to</div><div style={{fontSize:13.5, fontWeight:500, color:T.attioText}}>{invoice.billTo.name || '—'}</div>
            <div style={{fontSize:12.5, color:T.attioMuted, overflowWrap:'anywhere'}}>{invoice.billTo.email}</div>{invoice.billTo.phone && <div style={{fontSize:12.5, color:T.attioMuted}}>{invoice.billTo.phone}</div>}</div>
          {invoice.consultant && invoice.consultant.name && <div><div style={muted}>Consultant</div><div style={{fontSize:13.5, fontWeight:500, color:T.attioText}}>{invoice.consultant.name}</div>
            <div style={{fontSize:12.5, color:T.attioMuted, overflowWrap:'anywhere'}}>{invoice.consultant.email}</div>{invoice.consultant.phone && <div style={{fontSize:12.5, color:T.attioMuted}}>{invoice.consultant.phone}</div>}</div>}
          {cell(HUB_NOUN[invoice.object], record ? record.name : '')}
          {cell('Invoice issue date', fmtQuoteDate(invoice.issueDate))}
          {cell('Due date', fmtQuoteDate(invoice.dueDate))}
        </div>
        <div style={{padding:'20px 24px', display:'flex', flexDirection:'column', gap:22}}>
          <div>
            <div style={section}>Payment</div>
            <div style={{display:'flex', alignItems:'flex-start', gap:16, flexWrap:'wrap'}}>
              <div style={{flex:1, minWidth:180}}>
                <div style={{fontSize:16, fontWeight:600, color:T.attioText}}>{invoice.description}</div>
                <div style={{fontSize:12.5, color:T.attioMuted, marginTop:3}}>{PAYMENT_TYPE_LABEL[invoice.paymentType] || 'Payment'}{invoice.planNumber ? ` · Payment plan ${invoice.planNumber}` : ''}</div>
              </div>
              {status === 'paid' && <PaidStamp on={invoice.paidOn}/>}
              <div style={{textAlign:'right'}}>
                <div style={muted}>{status === 'paid' ? 'Amount paid' : 'Amount'}</div>
                <div style={{...money, fontSize:22, fontWeight:700, color:T.attioText}}>{fmtMoney(invoice.amount, cur)}</div>
                <div style={{marginTop:4}}><StatusTag status={status} map={INVOICE_STATUS}/></div>
              </div>
            </div>
          </div>
          {rows.length > 0 && (
            <div>
              <div style={section}>Payment plan</div>
              <div style={{display:'flex', gap:12, padding:'0 0 6px', fontSize:11.5, color:T.attioMuted}}>
                <span style={{flex:1}}>Payment</span><span style={{width:110, textAlign:'right'}}>Due</span><span style={{width:120, textAlign:'right'}}>Amount</span></div>
              {rows.map(x => { const me = x.id === invoice.instId; return (
                <div key={x.id} style={{display:'flex', gap:12, alignItems:'baseline', padding:'7px 8px', margin:'0 -8px', borderTop:`1px solid ${T.attioLine}`, fontSize:13,
                  color:T.attioText, fontWeight: me ? 600 : 400, background: me ? T.headerBg : 'transparent', borderRadius: me ? 6 : 0}}>
                  <span style={{flex:1, minWidth:0}}>{x.description}{me && <span style={{fontWeight:500, color:T.attioMuted}}> · this invoice</span>}</span>
                  <span style={{...money, width:110, textAlign:'right', color:T.attioMuted}}>{fmtQuoteDate(x.dueDate) || x.tentative || '—'}</span>
                  <span style={{...money, width:120, textAlign:'right'}}>{fmtMoney(x.amount, cur)}</span>
                </div>); })}
              {invoice.ongoing && <div style={{borderTop:`1px solid ${T.attioLine}`, paddingTop:7, fontSize:13, color:T.attioMuted}}>Until cancelled</div>}
            </div>
          )}
        </div>
      </BrandedDocument>
    </div>
  );
}
InvoiceDocument.hofOwnLook = true;   // the client's copy keeps its own look
// An invoice in a side panel (Tools → Invoices, the record's Accounting tab): the document; an archived one can be deleted.
// Its title switches to another invoice, as a quote's does (quotes.jsx quoteSwitcher): this record's first, then the newest.
const invoiceSwitcher = (hub, list, open, onPick) => { const near = (v) => v.object === open.object && sameId(v.recordId, open.recordId) ? 0 : 1;
  return switcherOf([...list].sort((a, b) => near(a) - near(b) || String(b.number || '').localeCompare(String(a.number || ''), undefined, {numeric:true})).map(v => { const r = hubRecord(hub, v.object, v.recordId);
    return {id:v.id, name:v.number, sub:[r && r.name, v.description].filter(Boolean).join(' · '), meta:INVOICE_STATUS[invoiceStatusOf(v)].label, words:`${v.planNumber || ''} ${v.description || ''}`}; }), open.id, 'Invoices', onPick); };
function InvoicePanel({invoice, onClose, onDelete, switcher}){
  const note = invoice.status !== 'archived' ? '' : `Archived ${fmtQuoteDate(invoice.archivedAt)} · ${invoice.archivedReason === 'partial' ? `part payment of ${fmtMoney(invoice.received || 0, invoice.currency)} recorded`
    : invoice.archivedReason === 'reversed' ? 'its payment was reversed' : `superseded by revision ${(invoice.archivedRevision || 1) + 1} of the plan`}`;
  return (
    <PageSidePanel width={PANEL_DOC} title={invoice.number} switcher={switcher} onClose={onClose} menuItems={onDelete && invoice.status === 'archived' ? [{label:'Delete Invoice', danger:true, onClick:()=>onDelete(invoice)}] : undefined}>
      <div key={invoice.id} style={{flex:1, overflowY:'auto', padding:'4px 20px 24px', display:'flex', flexDirection:'column', gap:12}}>
        {note && <div style={{fontSize:12.5, color:T.attioMuted, padding:'8px 12px', borderRadius:8, background:T.headerBg}}>{note}</div>}
        <InvoiceDocument invoice={invoice}/>
      </div>
    </PageSidePanel>
  );
}
function DeleteInvoiceModal({invoice, onCancel, onDeleted}){
  const hub = useRecordHub();
  return (
    <StModal title="Delete Invoice" primary="Delete Invoice" danger onCancel={onCancel}
      onSubmit={()=>{ if(invoice.status === 'archived') keepDeleted('invoices', [invoice.id]); hub.setInvoices(list => list.filter(v => !(v.id === invoice.id && v.status === 'archived'))); hub.toast(`Invoice ${invoice.number} deleted`); onDeleted && onDeleted(); }}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>Archived invoice {invoice.number} will be deleted. {RD_NOTE}</div>
    </StModal>
  );
}

/* ── Tools → Invoices ── the Quotes table: Sent, Paid, Archived. */
const INVOICE_COLUMNS = [
  {key:'number', label:'Invoice', width:140}, {key:'recordName', label:'Record', width:200}, {key:'objectLabel', label:'Record Type', width:130},
  {key:'planNumber', label:'Payment Plan', width:150}, {key:'description', label:'Payment', width:170}, {key:'amountText', label:'Amount', width:140, money:true},
  {key:'currency', label:'Currency', width:110}, {key:'issueText', label:'Invoice Issue Date', width:160}, {key:'dueText', label:'Due Date', width:130}, {key:'paidText', label:'Paid On', width:130}, {key:'statusLabel', label:'Status', width:130},
];
function InvoicesPage(){
  const hub = useRecordHub();
  const [openId, setOpenId] = React.useState(null);
  const [deleting, setDeleting] = React.useState(null);
  const can = (v, action) => { const r = hubRecord(hub, v.object, v.recordId); return !r || toolCan(v.object, r, 'invoices', action); };
  const visible = (hub.invoices || []).filter(v => can(v, 'view') && (v.status !== 'issued' || recordStands(hub, v.object, v.recordId)));
  const [scope, setScope] = React.useState(() => mainRecordType('invoices'));   // the record type (main tabs): the one the person has the most access to, else All
  const [status, setStatus] = React.useState('sent');
  const listed = visible.filter(v => invoiceStatusOf(v) === status);
  const rows = listed.filter(v => scope === 'all' || v.object === scope).map(v => { const r = hubRecord(hub, v.object, v.recordId); return {...v, recordName:r ? r.name : '—', objectLabel:HUB_NOUN[v.object],
    amountValue:toDefaultCurrency(v.amount, v.currency), amountText:fmtMoney(v.amount, v.currency), issueText:fmtQuoteDate(v.issueDate), dueText:fmtQuoteDate(v.dueDate), paidText:fmtQuoteDate(v.paidOn),
    statusLabel:INVOICE_STATUS[invoiceStatusOf(v)].label}; });
  const open = visible.find(v => v.id === openId) || null;
  const deletable = (v) => v.status === 'archived' && can(v, 'delete');
  // Bulk Actions: Delete — archived invoices only.
  const bulk = useTableBulkDelete({rows:visible, kept:'invoices', noun:'invoice', canDelete:deletable, skipNote:'not archived',
    remove:(ids) => { hub.setInvoices(list => list.filter(v => !(ids.includes(v.id) && v.status === 'archived'))); if(ids.includes(openId)) setOpenId(null); },
    onDone:(n) => hub.toast(`${bulkPlural(n, 'invoice')} deleted`)});
  const schema = {
    emptyTitle: visible.length ? `No ${INVOICE_STATUS[status].label.toLowerCase()} invoices` : undefined,   // an empty status tab: "No paid invoices"
    properties:INVOICE_COLUMNS, noun:'invoice', searchKeys:['number', 'recordName', 'planNumber', 'description'], canCreateProperty:false, bulkActions:bulk.bulkActions,
    filterProps:[{key:'statusLabel', label:'Status', type:'select'}, {key:'objectLabel', label:'Record Type', type:'select'}, {key:'currency', label:'Currency', type:'select'},
      {key:'amountValue', label:'Amount', type:'number'}],
    selectValues:{statusLabel:['Sent', 'Paid', 'Archived'], objectLabel:['Lead', 'Deal', 'Customer'], currency:[...new Set(visible.map(v => v.currency))]},
    renderCell:(key, r) => key === 'number' ? <ContactName name={r.number} onOpen={()=>setOpenId(r.id)} style={{fontSize:'inherit', fontWeight:500}}/>
      : key === 'recordName' && r.recordName !== '—' ? <HubRecordLink object={r.object} id={r.recordId} name={r.recordName}/>
      : key === 'statusLabel' ? <StatusTag status={invoiceStatusOf(r)} map={INVOICE_STATUS}/> : undefined,
    renderActions:(r) => <RowActionsMenu title="Invoice Actions" width={MENU_W} items={[{label:'View Invoice', onClick:()=>setOpenId(r.id)},
      ...(deletable(r) ? [{label:'Delete Invoice', danger:true, onClick:()=>setDeleting(visible.find(v => v.id === r.id))}] : [])]}/>,
  };
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', position:'relative', overflow:'hidden'}}>
      <ToolStatusHead plural="Invoices" scope={scope} onScope={setScope} statuses={['sent', 'paid', 'archived']} map={INVOICE_STATUS} status={status} onStatus={setStatus}/>
      <RecordViewsModule inset="page" place="invoicesViews" searchOnly schema={schema} rows={rows} columns={INVOICE_COLUMNS.map(c => c.key)} storeKey="views:invoices"
        defaultViews={[{id:'iv-all', name:'All Invoices', sort:{key:'number', dir:'desc'}}]}
        adaptSaved={withoutStatusViews(['iv-sent', 'iv-outstanding', 'iv-paid', 'iv-archived'], {id:'iv-all', name:'All Invoices'})}
        overlay={open && <InvoicePanel invoice={open} switcher={invoiceSwitcher(hub, visible, open, setOpenId)} onClose={()=>setOpenId(null)} onDelete={deletable(open) ? setDeleting : null}/>}/>
      {bulk.bulkModal}
      {deleting && <DeleteInvoiceModal invoice={deleting} onCancel={()=>setDeleting(null)} onDeleted={()=>{ if(openId === deleting.id) setOpenId(null); setDeleting(null); }}/>}
    </div>
  );
}

Object.assign(window, {invoiceSwitcher, INVOICE_STATUS, invoiceStatusOf, InvoiceStatusPill, currentInvoiceOf, planInvoices, buildInvoice, confirmInvoice, logPaidInvoiceEmail,
  archiveChangedInvoices, InvoiceBackfill, InvoiceIssuer, invoicesDueOn, isScheduledPayment, InvoiceDocument, InvoicePanel, DeleteInvoiceModal, InvoicesPage});
