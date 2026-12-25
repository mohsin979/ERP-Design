/* HOF Pulse ERP — Quotes: sales quotations for a Contact, Deal or Customer.

   A quotation is a workspace record of its own (App: `quotes`), linked to the record it's for.
   Building one is six steps (QuoteBuilder):
     1. Basics — a saved quote template to start from (it fills in the steps), the record (when
        not started from one), the recipient's name and email, the quote's title, a description
        (rich text) and how long it's valid;
     2. Services — services added one by one from the catalog — Choose
        Service: the saved services as cards in a window, one picked and added —
        (Settings → Templates → Services), or a new one made here (New service: the Services
        panel, the service then ready to add): each with its name, description and milestones
        (name, description, price — the price editable for this quote), or, without milestones,
        its price; the services subtotal;
     3. Payment Plan — the quote's currency (part of the payment plan since 2026-11-17: the
        default one to start with; another restates every price at Settings' exchange rates),
        then the payment plan for the quote's total (PaymentTermsFields, accounting.jsx:
        One-Time, Installment or Recurring, Quote Signed or a fixed date), then the services
        subtotal (changeable), the discount on it (a percentage or an amount) and 5% VAT on the discounted subtotal,
        down to the total;
     4. Terms & Conditions — rich text, and Show bank details (2026-11-19: on to start with once the
        Digital Letterhead has bank details; with none saved it's off and can't be turned on; a
        template never carries it — each quote decides);
     5. E-Signature — Require e-signature adds a signature section for the customer;
     6. Preview — the quotation as the customer sees it, in the workspace's brand (Settings →
        Brand: its full logo and the saved Digital Letterhead, used on every quote without
        choosing it); Save as Template, Save as Draft, Send Quote.
   A quote template is made and edited in the same six steps (QuoteBuilder `template`): Basics
   without the record, recipient and validity — the template's name and code, the quote's title
   and description — and Preview with sample details.
   A quote keeps its own copy of each service as quoted. Its number (Q-<year>-<nnnn>) comes from a
   counter that only goes up, so a deleted quote's number isn't reused. Its payment plan is a plan
   (`payment`) for its total: the payments it makes (planSchedule) are dated once it's signed (Day N
   from signing until then), and signing makes it a Payment Plan on the record (plansOnQuoteSigned,
   accounting.jsx) — its invoices issued from then on; a quote saved before plans keeps its installments (shares of the total)
   and, edited, opens with them as a deposit and equal installments (planOfShares). Sending marks it Sent, keeps the brand it went out
   with, and puts the quote and its email on the record's activity. Past its Valid Until date a
   draft or sent quote is Expired: it can't be sent, signed or pulled, and can be deleted. A
   signed quote can't be deleted; it's signed on a date from its sending to today. Nothing is really emailed or signed (the
   prototype has no mailbox and no signing service).

   Quote templates (Settings → Templates → Quote Templates, each with a code) hold a configured
   quote's services and milestones, payment terms, discount and VAT, and terms; picking one on
   Basics fills those in. A template is made in the same builder (QuoteBuilder `template`).

   The client's link (2026-11-18): #q~<CRM branch>~<quote> opens the quotation alone
   (PublicQuotePage) — Copy Link on a sent quote, and in its email; the first view is "Quote viewed"
   on the record's trail, and a quote past its date "Quote expired" (QuoteViewInbox, QuoteExpiryWatch).

   Shown on the record's Quotes tab (RecordQuotesTab) and on Tools → Quotes (QuotesPage), both
   with the same quotation view (QuoteDocument). Documents (documents.jsx) share its letterhead
   frame (BrandedDocument) and the brand a sent one keeps (keepQuoteBrand / quoteBrand).

   From the dev build (2026-11-19): a One-Time payment shows no Payment plan section (the view, the
   PDF, the email) — only Installments and Recurring do; Bank details after the terms (only the
   filled fields); Download PDF in a quote's ⋯ menu — the quotation exactly as the view shows it, on
   A4 pages (quotePdfBlob: html2pdf.js from cdnjs, loaded when first needed); Send Quote attaches
   that PDF to the quote's email.

   Referral Discount (2026-11-23): a second, optional discount on the Payment Plan step, under the
   Discount and entered with the same control (`referralDiscount` {type, value}) — offered only
   while the quote's record has a referral link on either side (recordHub.jsx hasReferralLink: it,
   or its person lead, was referred or has referred someone); without one it isn't shown, counts as
   nothing in the builder and isn't saved. Worked out on the services subtotal as the Discount is,
   both off before VAT (quoteTotals), so the Payment Plan is for the lowered total. The quotation —
   Preview, the view, the client's page, the PDF — and the quote's email show it as its own line,
   "Referral Discount", under Discount, only when it's above zero. A quote template never carries
   one; a saved quote keeps the one it was saved with.

   Payment plans and sent quotes (2026-11-24): the Payment Plan step's Existing Plan starts the
   quote from one of its record's running plans — its terms, discount and VAT — and links them
   (`linkedPlanId`); Add Payment Plan can pull a quote in the other way (accounting.jsx). Sending a
   linked quote updates that plan (plansOnQuoteSent; 2026-12-14, ERP-863 — it was on signing, and a
   draft changes nothing on the record); signing then dates it. A signed quote can't be edited.

   Edit & Clone Quote (Mohsin 2026-11-27; it replaced editing a sent quote as its next version): a
   sent quote is never changed. Edit & Clone Quote opens the builder on a copy of it; saving makes a
   new quote — its own number, a Draft (or sent at once with Send Quote), on the same record, the
   same linked plan, `clonedFrom` the original — and the original stays exactly as it was, Sent,
   its link still working. A draft's Edit Quote still changes it in place. Quotes saved earlier with
   a `version` keep it in their data; it's no longer shown.

   Tools → Quotes' head (Mohsin 2026-11-27): the record types as main tabs (All Quotes, Lead
   Quotes …) with New service and New Quote at their right, then the statuses as filled tabs —
   Sent (to start with), Signed, Draft, Expired; no All; an expired quote (quoteExpired: sent and
   past its date) only under Expired — then search and Filters (ToolStatusHead, shared with Invoices and Documents). Each
   status has its mark, on its tab and its Status tag (QUOTE_STATUS `mark`, shared.jsx StatusTag):
   Signed a green check, Draft a grey dot (greyed), Expired a red dot, Sent none. The views that
   only picked a status (Drafts, Sent, Signed) were dropped from saved views (withoutStatusViews). */

// `mark` (2026-11-27): the status's mark on its tag and its filled tab (shared.jsx StatusMark).
const QUOTE_STATUS = {draft:{label:'Draft', tone:'neutral', mark:'grey'}, sent:{label:'Sent', tone:'info'}, signed:{label:'Signed', tone:'success', mark:'check'}, expired:{label:'Expired', tone:'danger', mark:'red'}};
/* Past its date: a draft or sent quote past its Valid Until date — it can't be sent, signed or
   pulled into Payment Terms, and can be deleted. Worked out from the date, not stored (editing a
   draft's date brings it back). Expired (the status, its tab and tag — 2026-11-27): a SENT quote
   past its date only; a draft past its date stays a Draft. */
const quotePastValid = (q) => !!q && (q.status === 'draft' || q.status === 'sent') && !!q.validUntil && q.validUntil < ymdOf(new Date());
const quoteExpired = (q) => !!q && q.status === 'sent' && quotePastValid(q);
const quoteStatusOf = (q) => quoteExpired(q) ? 'expired' : q.status;
/* The brand a quote was sent with: kept once per distinct brand in the CRM store (`quoteBrands`),
   the quote holding its `brandId` — a later Brand change doesn't alter quotes already sent (its logo,
   colours and Digital Letterhead); drafts and new quotes show the latest. */
let QUOTE_BRANDS = null;
const quoteBrandsOf = () => QUOTE_BRANDS || (QUOTE_BRANDS = savedSlice('quoteBrands') || {});
const brandKeyOf = (b) => { const str = JSON.stringify(b); let h = 5381; for(let i = 0; i < str.length; i++) h = (h * 33 + str.charCodeAt(i)) | 0; return `b${(h >>> 0).toString(36)}`; };
function keepQuoteBrand(){
  const b = orgBrand(), lh = quoteLetterhead(b), snap = {logo:b.logo || null, colors:b.colors, ...(lh ? {letterhead:lh} : {})}, id = brandKeyOf(snap);
  if(!quoteBrandsOf()[id]){ QUOTE_BRANDS = {...quoteBrandsOf(), [id]:snap}; persistSlice('quoteBrands', QUOTE_BRANDS); }
  return id;
}
const quoteBrand = (q) => (q && q.brandId && quoteBrandsOf()[q.brandId]) || orgBrand();
// The brand's saved Digital Letterhead (Settings → Brand), or null while none is saved.
const quoteLetterhead = (b) => b && b.letterhead && !b.letterhead.dataUrl && b.letterhead.companyName ? b.letterhead : null;
// The letterhead's bank details, as label / value rows — only the filled ones (Settings → Brand → Digital Letterhead).
const QUOTE_BANK_ROWS = [['bankAccountName', 'Account name'], ['bankName', 'Bank'], ['bankAccountNumber', 'Account number'], ['bankIban', 'IBAN'], ['bankSwift', 'SWIFT / BIC'], ['bankBranchAddress', 'Branch address']];
const quoteBankRows = (b) => { const lh = quoteLetterhead(b); return lh ? QUOTE_BANK_ROWS.map(([k, l]) => [l, String(lh[k] || '').trim()]).filter(([, v]) => v) : []; };
const hasBankDetails = (b) => quoteBankRows(b).length > 0;
// A One-Time payment has no Payment plan section on the quotation (only Installments and Recurring).
const quoteShowsPlan = (q) => q.payment ? quotePlanOf(q).paymentType !== 'one-time' : (q.installments || []).length > 0;
// The brand's logo, whole (uncropped); without one uploaded, the HOF logo the Brand page shows.
const BrandLogo = ({brand, height = 28}) => brand.logo
  ? <img src={brand.logo} alt="" style={{display:'block', maxHeight:height, maxWidth:220, objectFit:'contain'}}/> : <Logo variant="main" height={height}/>;
const QUOTE_VAT_RATE = 5;   // the default VAT (%), on the discounted subtotal
const qid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
/* A quote's currency: the default one when it's made, changeable on the Payment Plan step (its prices
   restated at Settings' exchange rates). A quote saved before currencies could be chosen is AED. */
const quoteCurrency = (q) => (q && q.currency) || LEGACY_CURRENCY;
const itemsIn = (items, from, to) => (items || []).map(it => ({...it, price:convertAmount(it.price, from, to),
  milestones:(it.milestones || []).map(m => ({...m, price: m.price === '' || m.price == null ? m.price : convertAmount(m.price, from, to)}))}));
const discountIn = (d, from, to) => d && d.type === 'amount' && d.value !== '' && d.value != null ? {...d, value:String(convertAmount(d.value, from, to))} : d;
// A service's total in a quote: its milestones' prices (a quote saved before them: its price).
const quoteItemTotal = (it) => (it.milestones || []).some(m => m.price != null && m.price !== '')
  ? it.milestones.reduce((s, m) => s + (Number(m.price) || 0), 0) : Number(it.price) || 0;
/* The quote's money, top to bottom: services subtotal − discount − referral discount = discounted
   subtotal; + VAT = total. A quote saved before VAT had none.
   Referral Discount (2026-11-23, `referralDiscount` {type, value}): a second, optional discount on
   the same base as Discount — the services subtotal (a percentage of it, or an amount) — both taken
   off before VAT, together never more than the subtotal (the total never goes below zero). */
const discountAmount = (d, subtotal) => { const dv = Math.max(0, Number((d || {}).value) || 0);
  return round2((d || {}).type === 'amount' ? Math.min(dv, subtotal) : subtotal * Math.min(dv, 100) / 100); };
/* The services subtotal (2026-12-25, Mohsin): what the services come to, until another amount is typed
   on the Payment Plan step (`subtotal` on the quote or template) — the discount, VAT, total and payments
   then follow it. Changing the services brings their own amount back (QuoteBuilder `set`). */
const quoteServicesTotal = (q) => round2((q.items || []).reduce((s, it) => s + quoteItemTotal(it), 0));
const subtotalTyped = (q) => q.subtotal != null && q.subtotal !== '' && Number.isFinite(Number(q.subtotal));
function quoteTotals(q){
  const subtotal = subtotalTyped(q) ? round2(q.subtotal) : quoteServicesTotal(q);
  const discount = discountAmount(q.discount, subtotal);
  const referralDiscount = Math.min(discountAmount(q.referralDiscount, subtotal), round2(subtotal - discount));
  const discounted = round2(subtotal - discount - referralDiscount);
  const vatRate = q.vatRate == null ? 0 : Number(q.vatRate) || 0;
  const vat = round2(discounted * vatRate / 100);
  return {subtotal, discount, referralDiscount, discounted, vatRate, vat, total:round2(discounted + vat)};
}
const quoteTotal = (q) => quoteTotals(q).total;
/* Installment amounts from their percentages: each rounded to the cent, the last one taking what's
   left so they add up to the total exactly (when the percentages make 100%). */
const splitAmounts = (total, percents) => {
  const amounts = percents.map(p => round2((Number(total) || 0) * (Number(p) || 0) / 100));
  const sum = percents.reduce((s, p) => s + (Number(p) || 0), 0);
  if(amounts.length && Math.abs(sum - 100) < 0.001) amounts[amounts.length - 1] = round2((Number(total) || 0) - amounts.slice(0, -1).reduce((s, a) => s + a, 0));
  return amounts;
};
const installmentAmount = (q, inst) => {
  const list = q.installments || [], i = list.findIndex(x => x === inst || (inst.id != null && x.id === inst.id));
  return i < 0 ? round2(quoteTotal(q) * (Number(inst.percent) || 0) / 100) : splitAmounts(quoteTotal(q), list.map(x => x.percent))[i];
};
// A quote's payment terms as a plan (saved before plans: its installments as one), and the payments it makes.
const quotePlanOf = (q) => q.payment ? newPaymentPlan(q.payment) : planOfShares(q.installments);
const quoteSchedule = (q) => planSchedule(quotePlanOf(q), {id:q.id || 'q', total:quoteTotal(q), signedOn: q.status === 'signed' ? q.signedAt : '', preview:3});
/* Saved before plans — an installment's tentative payment: days after the quote is sent (`{type:'days', days}`, "Day 0"),
   a calendar date (`{type:'date', date:'YYYY-MM-DD'}`), or a delivery milestone — due when that
   share of the work is delivered (`{type:'delivery', at:20}`, "At 20% delivery"). */
const fmtTentative = (due) => !due ? '' : due.type === 'date' ? fmtQuoteDate(due.date)
  : due.type === 'delivery' ? (due.at === '' || due.at == null ? '' : `At ${Number(due.at)}% delivery`)
  : due.days === '' || due.days == null ? '' : `Day ${Number(due.days)}`;
const tentativeOk = (due) => !!due && (due.type === 'date' ? /^\d{4}-\d{2}-\d{2}$/.test(due.date || '')
  : due.type === 'delivery' ? due.at !== '' && due.at != null && Number(due.at) > 0 && Number(due.at) <= 100
  : due.days !== '' && due.days != null && Number.isInteger(Number(due.days)) && Number(due.days) >= 0);
// The real date: a Day N counts from the quote's sent date; a delivery milestone has none.
const tentativeDate = (due, sentAt) => !due || due.type === 'delivery' ? '' : due.type === 'date' ? due.date : sentAt ? ymdOf(new Date(new Date(sentAt).getTime() + (Number(due.days) || 0) * 86400000)) : '';
const normalizeDue = (due) => !due ? due : due.type === 'days' ? {type:'days', days:Number(due.days)} : due.type === 'delivery' ? {type:'delivery', at:Number(due.at)} : due;
/* Quote numbers come from a counter that only goes up (store.jsx, `ids.quotes`), never below the
   numbers already used: a deleted quote's number isn't given again. `preview`: the next number,
   not taken (the builder before saving). */
const quoteSeqFloor = (quotes) => (quotes || []).reduce((mx, q) => { const m = /-(\d+)$/.exec(q.number || ''); return m ? Math.max(mx, Number(m[1])) : mx; }, 0) + 1;
const quoteNumber = (quotes, preview) => {
  ensureIdFloor('quotes', quoteSeqFloor(quotes));
  const n = preview ? Math.max(peekRecordId('quotes'), quoteSeqFloor(quotes)) : newRecordId('quotes');
  return `Q-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`;
};
// A "YYYY-MM-DD" day stays that day; a moment shows in the app's time zone.
const fmtQuoteDate = (v) => { if(!v) return ''; const day = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v), d = day ? new Date(`${v}T00:00:00`) : new Date(v);
  return d.toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric', ...(day ? {timeZone:LOCAL_TZ} : {})}); };
// A service as quoted: its name, description and milestones with their prices — or, without milestones, its price.
const quoteItemOf = (s) => { const svc = withMilestonePrices(s);
  return {id:qid('qi'), serviceId:s.id, name:s.name, description:s.description || '', price:Number(s.price) || 0, milestones:(svc.milestones || []).map(m => ({...m, id:qid('qm'), price:Number(m.price) || 0}))}; };
// A quote saved before milestone prices: its service price on the first milestone.
const withItemMilestonePrices = (it) => (it.milestones || []).some(m => m.price != null) || !(it.milestones || []).length ? it
  : {...it, milestones:it.milestones.map((m, i) => ({...m, price: i === 0 ? Number(it.price) || 0 : 0}))};
const copyItems = (items) => (items || []).map(it => ({...withItemMilestonePrices(it), id:qid('qi'), milestones:(withItemMilestonePrices(it).milestones || []).map(m => ({...m, id:qid('qm')}))}));

/* ── Quote templates (Settings → Templates → Quote Templates) ── */
const SAMPLE_QUOTE_TERMS = '<ol><li>Fees are payable as set out in the payment terms; work on each stage starts once its installment is received.</li><li>Government, translation and courier fees are not included and are charged at cost.</li><li>Fees for work already performed are non-refundable.</li></ol>';
const SAMPLE_QUOTE_TEMPLATES = () => {
  const svc = SAMPLE_SERVICES();
  const item = (id) => quoteItemOf(svc.find(s => s.id === id));
  return [{id:'qt-1', code:'QT-001', name:'US NIW Standard', items:[item('svc-1')],
    installments:[{id:'qi-a', description:'On signing the agreement', percent:40, due:{type:'days', days:0}}, {id:'qi-b', description:'On petition filing', percent:40, due:{type:'days', days:60}}, {id:'qi-c', description:'On the USCIS decision', percent:20, due:{type:'days', days:180}}],
    discount:{type:'percent', value:0}, vatRate:QUOTE_VAT_RATE, terms:SAMPLE_QUOTE_TERMS, createdBy:'Waleed bin Zaman', createdAt:new Date(2026, 8, 1, 10, 0)}];
};
const quoteTemplatesOf = (data) => data.quoteTemplates || (SEED ? SAMPLE_QUOTE_TEMPLATES() : []);
const nextTemplateCode = (list, prefix = 'QT') => `${prefix}-${String((list || []).reduce((mx, t) => { const m = /(\d+)$/.exec(t.code || ''); return m ? Math.max(mx, Number(m[1])) : mx; }, 0) + 1).padStart(3, '0')}`;

/* Sample quotations for the sample records: drafts and sent quotes on a contact, deals and a customer. */
const SAMPLE_QUOTES = (services) => {
  const svc = (id) => quoteItemOf(services.find(s => s.id === id));
  const contactId = (name) => (SAMPLE_CONTACTS.find(c => c.name === name) || {}).id;
  const person = (name) => { const c = SAMPLE_CONTACTS.find(x => x.name === name) || {}; return {name, email:c.email || ''}; };
  const thirds = [{id:'in-1', description:'On signing the agreement', percent:40, due:{type:'days', days:0}}, {id:'in-2', description:'On filing', percent:40, due:{type:'days', days:60}}, {id:'in-3', description:'On the decision', percent:20, due:{type:'days', days:180}}];
  const base = {discount:{type:'percent', value:0}, vatRate:QUOTE_VAT_RATE, terms:SAMPLE_QUOTE_TERMS};
  return [
    {...base, id:'q-1', number:'Q-2026-001', title:'US NIW Petition', object:'deals', recordId:'deal-3', recipient:person('Ahmed Raza'), items:[svc('svc-1')], installments:thirds, eSignature:true,
      validUntil:'2026-11-06', description:'', status:'sent', createdAt:new Date(2026, 8, 7, 11, 20), sentAt:new Date(2026, 8, 7, 11, 40), createdBy:'Asim Ali'},
    {...base, id:'q-2', number:'Q-2026-002', title:'Canada Express Entry with spouse', object:'customers', recordId:'cust-4', recipient:person('Ali Raza Shah'), items:[svc('svc-2'), svc('svc-4')],
      installments:[{id:'in-4', description:'On signing the agreement', percent:50, due:{type:'days', days:0}}, {id:'in-5', description:'On the ITA', percent:50, due:{type:'date', date:'2026-12-15'}}], discount:{type:'amount', value:2500}, eSignature:true,
      validUntil:'2026-10-26', description:'', status:'sent', createdAt:new Date(2026, 8, 26, 15, 5), sentAt:new Date(2026, 8, 26, 15, 30), createdBy:'Asim Ali'},
    {...base, id:'q-3', number:'Q-2026-003', title:'US NIW Petition and RFE cover', object:'deals', recordId:'deal-6', recipient:person('Zainab Hussain'), items:[svc('svc-1'), svc('svc-5')], installments:thirds,
      validUntil:'2026-11-12', description:'<p>The <b>RFE Response</b> applies only if USCIS issues a Request for Evidence.</p>', status:'draft', createdAt:new Date(2026, 9, 12, 10, 0), createdBy:'Hamza Siddiqui'},
    {...base, id:'q-4', number:'Q-2026-004', title:'Australia Skilled Migration', object:'contacts', recordId:contactId('Sara Malik'), recipient:person('Sara Malik'), items:[svc('svc-3'), svc('svc-6')],
      installments:[], discount:{type:'percent', value:10}, validUntil:'2026-11-14', description:'', status:'draft', createdAt:new Date(2026, 9, 14, 16, 45), createdBy:'Ali Noor'},
  ].filter(q => q.recordId != null);
};

function QuoteStatusPill({status}){ return <StatusTag status={status} map={QUOTE_STATUS}/>; }

/* The quotation as the customer sees it — in the Organization's brand (logo, primary and secondary
   colours from Settings → Brand) on its Digital Letterhead: the logo with the company's name,
   address, additional info and contact lines, the quotation's number under them and the footer
   note at the end (without a saved letterhead, the logo with the number beside it). Then who it's
   for, the services and their milestones, the money (subtotal, discount, VAT, total), the payment
   terms, the terms and conditions, and — when an e-signature is required — the customer's
   signature section. A quote template's preview (templates.jsx) is the same page with sample
   details: `quote.sampleRecord` stands in for its record. */
// `flat`: no card border (the PDF's page).
function QuoteDocument({quote, flat, brand:given}){
  const hub = useRecordHub();
  const brand = given || quoteBrand(quote);
  const record = quote.sampleRecord || hubRecord(hub, quote.object, quote.recordId);
  const t = quoteTotals(quote), cur = quoteCurrency(quote);
  const muted = {fontSize:12, color:T.attioMuted};
  const section = {fontSize:11, fontWeight:700, letterSpacing:.6, textTransform:'uppercase', color:brand.colors.secondary, marginBottom:10};
  const money = {fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'};
  const sumRow = (label, value, strong) => (
    <div style={{display:'flex', justifyContent:'space-between', alignItems:'baseline', gap:12, padding:'5px 0', fontSize: strong ? 15 : 13, fontWeight: strong ? 700 : 400, color:T.attioText}}>
      <span>{label}</span><span style={money}>{value}</span>
    </div>
  );
  const installments = quote.installments || [];
  return (
    <BrandedDocument brand={brand} label="Quotation" number={quote.number} flat={flat}>
      <div style={{padding:'18px 24px', display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(150px, 1fr))', gap:16, borderBottom:`1px solid ${T.attioLine}`}}>
        <div><div style={muted}>Prepared for</div><div style={{fontSize:13.5, fontWeight:500, color:T.attioText}}>{quote.recipient.name || '—'}</div>
          <div style={{fontSize:12.5, color:T.attioMuted, overflowWrap:'anywhere'}}>{quote.recipient.email}</div></div>
        <div><div style={muted}>{HUB_NOUN[quote.object]}</div><div style={{fontSize:13.5, color:T.attioText}}>{record ? record.name : '—'}</div></div>
        <div><div style={muted}>Date</div><div style={{fontSize:13.5, color:T.attioText}}>{fmtQuoteDate(quote.sentAt || quote.createdAt)}</div></div>
        <div><div style={muted}>Valid until</div><div style={{fontSize:13.5, color:T.attioText}}>{fmtQuoteDate(quote.validUntil) || '—'}</div></div>
      </div>
      <div style={{padding:'20px 24px', display:'flex', flexDirection:'column', gap:22}}>
        <div>
          <div style={{fontSize:17, fontWeight:600, color:T.attioText}}>{quote.title}</div>
          <RichTextView html={quote.description} style={{fontSize:13, color:T.attioMuted, marginTop:6}}/>
          {quote.notes && <div style={{marginTop:6, fontSize:12.5, color:T.attioMuted, lineHeight:1.55, whiteSpace:'pre-line'}}>{quote.notes}</div>}
        </div>

        {/* Services — name, description, then each milestone: name, description, price. */}
        <div>
          <div style={section}>Services</div>
          {(quote.items || []).map(raw => { const it = withItemMilestonePrices(raw); return (
            <div key={it.id} className="pdf-keep" style={{borderTop:`1px solid ${T.attioLine}`, padding:'14px 0', display:'flex', flexDirection:'column', gap:10}}>
              <div style={{display:'flex', gap:12, alignItems:'baseline'}}>
                <div style={{flex:1, minWidth:0}}>
                  <div style={{fontSize:14, fontWeight:600, color:T.attioText}}>{it.name}</div>
                  <RichTextView html={it.description} style={{fontSize:12.5, color:T.attioMuted, marginTop:4}}/>
                </div>
                {!(it.milestones || []).length && <span style={{...money, fontSize:13, color:T.attioText}}>{fmtMoney(quoteItemTotal(it), cur)}</span>}
              </div>
              {(it.milestones || []).map((m, i) => (
                <div key={m.id || i} style={{display:'flex', gap:12, alignItems:'baseline', paddingLeft:12, borderLeft:`2px solid ${T.attioLine}`}}>
                  <div style={{flex:1, minWidth:0}}>
                    <div style={{fontSize:13, fontWeight:500, color:T.attioText}}>{m.name}</div>
                    {m.description && <div style={{fontSize:12.5, color:T.attioMuted, lineHeight:1.5}}>{m.description}</div>}
                  </div>
                  <span style={{...money, fontSize:13, color:T.attioText}}>{fmtMoney(m.price, cur)}</span>
                </div>
              ))}
            </div>
          ); })}
          {!(quote.items || []).length && <div style={{fontSize:13, color:T.attioMuted, padding:'12px 0'}}>No services yet</div>}
        </div>

        {/* The money: subtotal, discount, discounted subtotal, VAT, total. */}
        <div className="pdf-keep" style={{marginLeft:'auto', width:'100%', maxWidth:340}}>
          {sumRow('Services subtotal', fmtMoney(t.subtotal, cur))}
          {t.discount > 0 && sumRow(`Discount${quote.discount && quote.discount.type === 'percent' ? ` (${Number(quote.discount.value)}%)` : ''}`, `− ${fmtMoney(t.discount, cur)}`)}
          {/* Referral Discount: its own line under Discount, only when there is one. */}
          {t.referralDiscount > 0 && sumRow(`Referral Discount${quote.referralDiscount.type === 'percent' ? ` (${Number(quote.referralDiscount.value)}%)` : ''}`, `− ${fmtMoney(t.referralDiscount, cur)}`)}
          {(t.discount > 0 || t.referralDiscount > 0) && sumRow('Discounted subtotal', fmtMoney(t.discounted, cur))}
          {quote.vatRate != null && sumRow(`VAT (${t.vatRate}%)`, fmtMoney(t.vat, cur))}
          <div style={{borderTop:`2px solid ${brand.colors.primary}`, marginTop:6, paddingTop:6}}>{sumRow('Total', fmtMoney(t.total, cur), true)}</div>
        </div>

        {/* Payment terms: the plan's payments (saved before plans: the installments as they were). */}
        {quoteShowsPlan(quote) && (
          <div>
            <div style={{...section, display:'flex', justifyContent:'space-between', gap:12}}>Payment plan
              {quote.payment && <span style={{color:T.attioMuted, fontWeight:500, letterSpacing:0, textTransform:'none', fontSize:12}}>{PAYMENT_TYPE_LABEL[quotePlanOf(quote).paymentType]}</span>}</div>
            {quote.payment ? <PaymentPlanTable rows={quoteSchedule(quote)} currency={cur} rule={brand.colors.primary} ongoing={planOngoing(quotePlanOf(quote))}/>
              : <InstallmentsTable installments={installments} total={t.total} currency={cur}/>}
          </div>
        )}

        {!richIsEmpty(richHtmlOf(quote.terms)) && (
          <div>
            <div style={section}>Terms & conditions</div>
            <RichTextView html={quote.terms} style={{fontSize:12.5}}/>
          </div>
        )}

        {/* Bank details (the letterhead's), when the quote shows them: only the filled fields. */}
        {quote.showBankDetails && quoteBankRows(brand).length > 0 && (
          <div className="pdf-keep">
            <div style={section}>Bank details</div>
            {quoteBankRows(brand).map(([label, value]) => (
              <div key={label} style={{display:'flex', gap:12, padding:'3px 0', fontSize:12.5, lineHeight:1.5}}>
                <span style={{width:140, flexShrink:0, color:T.attioMuted}}>{label}</span>
                <span style={{flex:1, minWidth:0, color:T.attioText, whiteSpace:'pre-line', overflowWrap:'anywhere'}}>{value}</span>
              </div>
            ))}
          </div>
        )}

        {/* E-signature: the customer signs here. */}
        {quote.eSignature && <div className="pdf-keep"><QuoteSignaturePreview name={quote.recipient.name} brand={brand}/></div>}
      </div>
    </BrandedDocument>
  );
}
QuoteDocument.hofOwnLook = true;   // the client's quotation keeps its own look
/* A document on the brand's letterhead (Quotes, Documents — documents.jsx): the brand's top line;
   the logo with the letterhead's company information and, under them, `label` and `number` (no
   letterhead saved: the label and number beside the logo); the content; the letterhead's footer
   note (else its company name and website), as on Settings → Brand. `noNumber` (Documents): no
   label and number at the top; `beneathLogo`: what goes under the logo instead (a document's
   number and date). */
function BrandedDocument({brand, label, number, children, noNumber, beneathLogo, flat}){
  const lh = quoteLetterhead(brand);
  const head = (
    <div style={{textAlign: lh ? 'left' : 'right'}}>
      <div style={{fontSize:11, fontWeight:600, letterSpacing:.6, textTransform:'uppercase', color:brand.colors.secondary}}>{label}</div>
      <div style={{fontSize:15, fontWeight:600, color:T.attioText, fontVariantNumeric:'tabular-nums'}}>{number}</div>
    </div>
  );
  return (
    <div style={{border: flat ? 'none' : `1px solid ${T.border}`, borderRadius: flat ? 0 : 12, overflow:'hidden', background:'#fff'}}>
      <div style={{height:4, background:brand.colors.primary}}/>
      <div style={{padding:'22px 24px', display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:16, borderBottom:`1px solid ${T.attioLine}`, flexWrap:'wrap'}}>
        <div style={{display:'flex', flexDirection:'column', alignItems:'flex-start', gap:14, minWidth:0}}><BrandLogo brand={brand}/>{beneathLogo}</div>
        {lh ? <QuoteLetterheadBlock lh={lh}/> : !noNumber && head}
      </div>
      {lh && !noNumber && <div style={{padding:'14px 24px', borderBottom:`1px solid ${T.attioLine}`}}>{head}</div>}
      {children}
      {lh && <div style={{borderTop:`1px solid ${T.attioLine}`, padding:'10px 24px', fontSize:11.5, color:T.gray600, lineHeight:1.5, textAlign:'center'}}>
        {lh.footer || [lh.companyName, lh.website].filter(Boolean).join(' · ')}</div>}
    </div>
  );
}
// What the client receives keeps its own look.
BrandedDocument.hofOwnLook = true;
/* Payment terms as the customer reads them: each installment's number,
   description, percentage, tentative date and amount — amounts from the percentages of `total`,
   the last taking the cents left (splitAmounts). */
function InstallmentsTable({installments, total, currency}){
  const money = {fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'};
  const amounts = splitAmounts(total, installments.map(x => x.percent));
  return (<>
    <div style={{display:'flex', gap:12, padding:'0 0 6px', fontSize:11.5, color:T.attioMuted}}>
      <span style={{width:22}}/><span style={{flex:1}}>Installment</span><span style={{width:52, textAlign:'right'}}>Percentage</span>
      <span style={{width:110, textAlign:'right'}}>Tentative date</span><span style={{width:120, textAlign:'right'}}>Amount</span>
    </div>
    {installments.map((inst, i) => (
      <div key={inst.id || i} style={{display:'flex', gap:12, alignItems:'baseline', padding:'7px 0', borderTop:`1px solid ${T.attioLine}`, fontSize:13, color:T.attioText}}>
        <span style={{width:22, color:T.attioMuted, fontVariantNumeric:'tabular-nums'}}>{i + 1}.</span>
        <span style={{flex:1, minWidth:0}}>{inst.description}</span>
        <span style={{...money, color:T.attioMuted, width:52, textAlign:'right'}}>{round2(inst.percent)}%</span>
        <span style={{...money, color:T.attioMuted, width:110, textAlign:'right'}}>{fmtTentative(inst.due) || '—'}</span>
        <span style={{...money, width:120, textAlign:'right'}}>{fmtMoney(amounts[i], currency)}</span>
      </div>
    ))}
  </>);
}
// The letterhead's company information, right of the logo (Settings → Brand → Digital Letterhead).
function QuoteLetterheadBlock({lh}){
  const small = {fontSize:12, color:T.gray600, lineHeight:1.5};
  return (
    <div style={{textAlign:'right', minWidth:0, maxWidth:320}}>
      <div style={{fontSize:13.5, fontWeight:600, color:T.attioText}}>{lh.companyName}</div>
      {lh.address && <div style={{...small, whiteSpace:'pre-line'}}>{lh.address}</div>}
      {lh.additional && <div style={{...small, whiteSpace:'pre-line'}}>{lh.additional}</div>}
      {[lh.phone, lh.email, lh.website].filter(Boolean).map(x => <div key={x} style={{...small, overflowWrap:'anywhere'}}>{x}</div>)}
    </div>
  );
}

/* The quotation as a PDF: the quote view (QuoteDocument, without its card border) drawn on A4
   pages, page breaks kept off a service, the totals, bank details and signature. → a Blob. */
const HTML2PDF_JS = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
const QUOTE_PDF_W = 794;   // an A4 page's width in CSS pixels
async function quotePdfBlob(hub, q){
  await loadFileScript(HTML2PDF_JS);
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-${QUOTE_PDF_W + 200}px;top:0;width:${QUOTE_PDF_W}px;background:#fff;font-family:'DM Sans',sans-serif`;
  document.body.appendChild(host);
  const root = ReactDOM.createRoot(host);
  try {
    // Drawn apart from the page: its record is passed in (no hub there).
    root.render(<QuoteDocument quote={{...q, sampleRecord:q.sampleRecord || hubRecord(hub, q.object, q.recordId)}} flat/>);
    await new Promise(r => setTimeout(r, 250));
    await Promise.all([...host.querySelectorAll('img')].map(img => img.complete ? null : new Promise(r => { img.onload = img.onerror = r; })));
    return await window.html2pdf().set({margin:[20, 0, 20, 0], image:{type:'jpeg', quality:.92}, html2canvas:{scale:1.6, useCORS:true, backgroundColor:'#ffffff'},
      jsPDF:{unit:'pt', format:'a4', orientation:'portrait'}, pagebreak:{mode:['css', 'legacy'], avoid:'.pdf-keep'}}).from(host.firstChild).outputPdf('blob');
  } finally { root.unmount(); host.remove(); }
}
const blobDataUrl = (blob) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob); });
// Download PDF: the quotation's PDF, saved as "<number>.pdf".
async function downloadQuotePdf(hub, q){
  try {
    const blob = await quotePdfBlob(hub, q), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `${q.number}.pdf`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch(e){ hub.toast('The PDF could not be made'); }
}

/* Sending a quote: Sent, and the quote and its email on the record's activity — the email with the
   quotation's PDF attached (made first; without it if it can't be). → a promise, done once sent. */
async function sendQuoteVia(hub, q){
  let pdf = null;
  try { const blob = await quotePdfBlob(hub, q); pdf = {id:`att-${Date.now().toString(36)}`, name:`${q.number}.pdf`, size:blob.size, mime:'application/pdf', dataUrl:await blobDataUrl(blob)}; } catch(e){}
  const sentAt = new Date();
  const t = quoteTotals(q), cur = quoteCurrency(q);
  const brandId = keepQuoteBrand();
  hub.setQuotes(qs => qs.map(x => x.id === q.id ? {...x, status:'sent', sentAt, brandId} : x));
  // Its linked payment plan takes the quote's terms now (accounting.jsx plansOnQuoteSent, ERP-863).
  plansOnQuoteSent(hub, {...q, status:'sent', sentAt});
  hub.add(q.object, q.recordId, {type:'quote', status:'sent', title:`${q.number} · ${q.title}`, quoteId:q.id, total:t.total, source:'you', by:null});
  hub.add(q.object, q.recordId, {type:'email', direction:'sent', status:'sent', to:[q.recipient.email].filter(Boolean), source:'you', by:null, quoteId:q.id, ...(pdf ? {attachments:[pdf]} : {}),
    title:`Quotation ${q.number}: ${q.title}`,
    body:`Hi ${emailFirstName(q.recipient.name) || 'there'},\n\nPlease find your quotation ${q.number} for ${q.title} below.\n\n`
      + (q.items || []).map(it => `${it.name} — ${fmtMoney(quoteItemTotal(it), cur)}`).join('\n')
      + `\n\nSubtotal: ${fmtMoney(t.subtotal, cur)}` + (t.discount ? `\nDiscount: − ${fmtMoney(t.discount, cur)}` : '') + (t.referralDiscount ? `\nReferral Discount: − ${fmtMoney(t.referralDiscount, cur)}` : '') + (q.vatRate != null ? `\nVAT (${t.vatRate}%): ${fmtMoney(t.vat, cur)}` : '')
      + `\nTotal: ${fmtMoney(t.total, cur)}` + (q.validUntil ? `\nValid until ${fmtQuoteDate(q.validUntil)}.` : '')
      + (!quoteShowsPlan(q) ? '' : q.payment ? `\n\nPayment plan (${PAYMENT_TYPE_LABEL[quotePlanOf(q).paymentType]}):\n` + quoteSchedule(q).map((x, i) => `${i + 1}. ${x.description} — ${fmtMoney(x.amount, cur)} — due ${fmtQuoteDate(x.dueDate) || x.tentative}`).join('\n') + (planOngoing(quotePlanOf(q)) ? '\nUntil cancelled' : '')
        : (q.installments || []).length ? `\n\nPayment plan:\n` + q.installments.map((x, i) => `${i + 1}. ${x.description} — ${round2(x.percent)}% — ${fmtMoney(installmentAmount(q, x), cur)}${fmtTentative(x.due) ? ` — ${fmtTentative(x.due)}` : ''}`).join('\n') : '')
      + (q.eSignature ? `\n\nPlease review and sign the quotation.` : '') + `\n\nView your quotation here:\n${quoteLink(q)}` + `\n\nKind regards,\n${CURRENT_USER.name}`});
  hub.toast(`Quote ${q.number} sent`);
}

/* ── The builder (new, or editing a draft) ── the creation side panel (CreatePanelFrame), the
   builder width (PANEL_BUILDER, 1160) for its six steps, which run down their own column on the left; the step's content on the
   right — on Basics, under Record Type and the record when it isn't known (Tools → Quotes). */
const QUOTE_STEPS = ['Basics', 'Services', 'Payment Plan', 'Terms & Conditions', 'E-Signature', 'Preview'];
const priceOk = (v) => v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0;
const itemPricesOk = (it) => (it.milestones || []).length ? it.milestones.every(m => priceOk(m.price)) : priceOk(it.price);
/* What the Services and Payment Terms steps check (the builder and a quote template): a service
   or more, every price given; the discount within the subtotal (or 100%); the payment terms
   complete for the total (planOk). */
/* The Referral Discount is checked as the Discount is, and the two together stay within the subtotal. */
function quoteConfigChecks(q){
  const totals = quoteTotals(q), d = q.discount || {type:'percent', value:''}, rd = q.referralDiscount || {type:'percent', value:''};
  const within = (x) => x.value === '' || x.value == null || (Number(x.value) >= 0 && (x.type === 'amount' ? Number(x.value) <= totals.subtotal : Number(x.value) <= 100));
  const discountOk = within(d);
  const referralOk = within(rd) && round2(totals.discount + discountAmount(rd, totals.subtotal)) <= totals.subtotal;
  const paymentOk = !(totals.total > 0) || planOk(quotePlanOf(q), totals.total);
  return {totals, itemsOk:(q.items || []).length > 0 && q.items.every(itemPricesOk), discountOk, referralOk, paymentOk};
}
// The services, payment terms and discount as saved: prices as numbers; the plan without an amount or currency (the quote's).
const normalizeQuoteConfig = (q) => ({
  items:(q.items || []).map(it => ({...it, price:Number(it.price) || 0, milestones:(it.milestones || []).map(m => ({...m, price:Number(m.price)}))})),
  payment:(({amount, currency, discount, vatRate, ...p}) => p)(normalizePlan(quotePlanOf(q))), installments:undefined,
  discount:{type:(q.discount || {}).type || 'percent', value:Number((q.discount || {}).value) || 0},
  subtotal: subtotalTyped(q) && round2(q.subtotal) !== quoteServicesTotal(q) ? round2(q.subtotal) : undefined,
});
const QUOTE_SECTION = {fontSize:11, fontWeight:600, color:T.attioFaint, textTransform:'uppercase', letterSpacing:.4};
const QUOTE_MONEY = {fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'};
const quoteSumRow = (l, v, strong) => <div style={{display:'flex', justifyContent:'space-between', gap:12, padding:'6px 0', fontSize: strong ? 15 : 13, fontWeight: strong ? 700 : 400, color:T.attioText}}><span>{l}</span><span style={QUOTE_MONEY}>{v}</span></div>;

/* Services (`template`: a quote template's) — a
   saved service (Choose Service: the cards' window, above), or a new one (New Service, the filled
   button: the Services panel; the new service goes straight onto the quote); each service added
   with its milestone prices (or its price) editable here; the services subtotal. */
/* Choose Service (2026-11-17): the saved services not on the quote yet, as cards — its name, its
   price, what it covers and its milestones; pick one, then Add Service puts it on the quote. */
function ServicePickerModal({services, onCancel, onAdd}){
  const [picked, setPicked] = React.useState('');
  const [q, setQ] = React.useState('');
  const f = q.trim().toLowerCase(), shown = services.filter(s => !f || String(s.name || '').toLowerCase().includes(f));
  return ReactDOM.createPortal(
    <StModal title="Choose Service" primary="Add Service" width={760} canSubmit={!!picked} onCancel={onCancel} onSubmit={()=>picked && onAdd(picked)}>
      <div style={{position:'relative'}}>
        <div style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', display:'flex'}}><Icon name="search" size={13} color={T.gray400}/></div>
        <input autoFocus value={q} onChange={e=>setQ(e.target.value)} placeholder="Search services" aria-label="Search services" style={{...fieldInput, paddingLeft:30}}/>
      </div>
      <div role="radiogroup" aria-label="Services" style={{display:'grid', gridTemplateColumns:'repeat(2, minmax(0, 1fr))', gap:12, maxHeight:'min(460px, calc(100vh - 300px))', overflowY:'auto', padding:2}}>
        {shown.map(s => { const svc = withMilestonePrices(s), on = s.id === picked, text = richTextPlain(s.description || ''); return (
          <div key={s.id} role="radio" aria-checked={on} tabIndex={0} onClick={()=>setPicked(s.id)} onDoubleClick={()=>onAdd(s.id)}
            onKeyDown={e=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); setPicked(s.id); } }}
            style={{border:`1px solid ${on ? T.black : T.attioLine}`, boxShadow: on ? `0 0 0 1px ${T.black}` : 'none', borderRadius:12, padding:14, cursor:'pointer', display:'flex', flexDirection:'column', gap:8, minWidth:0, background:'#fff'}}>
            <div style={{display:'flex', alignItems:'baseline', gap:10}}>
              <span style={{flex:1, minWidth:0, fontSize:14, fontWeight:600, color:T.attioText}}>{s.name}</span>
              <span style={{fontSize:13, color:T.attioText, fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'}}>{fmtMoney(servicePrice(svc), s.currency)}</span>
            </div>
            {text && <div style={{fontSize:12.5, color:T.attioMuted, lineHeight:1.5, display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden'}}>{text}</div>}
            {(svc.milestones || []).length > 0 && <div style={{fontSize:12, color:T.gray600}}>{bulkPlural(svc.milestones.length, 'milestone')}</div>}
          </div>); })}
        {!shown.length && <div style={{gridColumn:'1 / -1', fontSize:13, color:T.attioMuted, padding:'16px 4px'}}>{services.length ? 'No services match' : 'No services to add'}</div>}
      </div>
    </StModal>, document.body);
}
function QuoteServicesFields({q, set, checks, template}){
  const hub = useRecordHub(), cur = quoteCurrency(q);
  const [choosing, setChoosing] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  // Only the services the person may use (Templates → Services → Use, 2026-11-26); a new one is published first.
  const catalog = hub.services.filter(s => !q.items.some(it => it.serviceId === s.id) && templateCan('services', 'use', s));
  const [publishSvc, publishSvcModal] = usePublishTemplate('services', 'Service');
  const label = {fontSize:12.5, color:T.gray600, marginBottom:6, display:'block'};
  const setMilestone = (iid, mid, p) => set({items:q.items.map(it => it.id !== iid ? it : {...it, milestones:it.milestones.map(m => m.id === mid ? {...m, ...p} : m)})});
  const setItem = (iid, p) => set({items:q.items.map(it => it.id !== iid ? it : {...it, ...p})});
  // A service in another currency comes in at Settings' exchange rate.
  const addRecord = (s) => set({items:[...q.items, ...itemsIn([quoteItemOf(s)], s.currency, cur)], ...(q.title === '' ? {title:s.name} : {})});
  const addService = (id) => { const s = hub.services.find(x => x.id === id); if(s) addRecord(s); };
  const priceInput = (value, onChange, ariaLabel) => (
    <div style={{width:150, flexShrink:0, position:'relative'}}>
      <span style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', fontSize:12, color:T.attioMuted, pointerEvents:'none'}}>{cur}</span>
      <input value={value} onChange={e=>onChange(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" aria-label={ariaLabel}
        style={{...fieldText, paddingLeft:44, textAlign:'right', fontVariantNumeric:'tabular-nums', borderColor: priceOk(value) ? T.borderStrong : T.red}}/>
    </div>
  );
  return (<>
    {/* Choose Service: the saved services as cards (ServicePickerModal); New Service: the Services panel. */}
    <div style={{display:'flex', alignItems:'center', gap:8}}>
      <StSecondary label="Choose Service" onClick={()=>setChoosing(true)}/>
      {templateCan('services', 'create') && <StCta label="New Service" onClick={()=>setCreating(true)}/>}
    </div>
    {q.items.map(it => (
      <div key={it.id} style={{border:`1px solid ${T.attioLine}`, borderRadius:12, padding:16, display:'flex', flexDirection:'column', gap:12}}>
        <div style={{display:'flex', alignItems:'flex-start', gap:10}}>
          <div style={{flex:1, minWidth:0}}>
            <div style={{fontSize:14.5, fontWeight:600, color:T.attioText}}>{it.name}</div>
            <RichTextView html={it.description} style={{fontSize:12.5, color:T.attioMuted, marginTop:4}}/>
          </div>
          {!it.milestones.length && priceInput(it.price ?? '', (v)=>setItem(it.id, {price:v}), `${it.name} price`)}
          <button type="button" title="Remove service" onClick={()=>set({items:q.items.filter(x => x.id !== it.id)})} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4}}>
            <Icon name="trash" size={14} color={T.gray600}/></button>
        </div>
        {it.milestones.map((m, i) => (
          <div key={m.id} style={{display:'flex', alignItems:'center', gap:12, padding:'10px 12px', borderRadius:8, background:T.headerBg}}>
            <span style={{width:20, height:20, borderRadius:9999, background:'#fff', border:`1px solid ${T.attioLine}`, fontSize:11, fontWeight:600, color:T.attioText,
              display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, fontVariantNumeric:'tabular-nums'}}>{i + 1}</span>
            <div style={{flex:1, minWidth:0}}>
              <div style={{fontSize:13, fontWeight:500, color:T.attioText}}>{m.name}</div>
              {m.description && <div style={{fontSize:12.5, color:T.attioMuted, lineHeight:1.45}}>{m.description}</div>}
            </div>
            {priceInput(m.price, (v)=>setMilestone(it.id, m.id, {price:v}), `${m.name} price`)}
          </div>
        ))}
        {it.milestones.length > 0 && <div style={{display:'flex', justifyContent:'flex-end', gap:12, fontSize:12.5, color:T.attioMuted}}>
          <span>Service total</span><span style={{...QUOTE_MONEY, color:T.attioText, fontWeight:500}}>{fmtMoney(quoteItemTotal(it), cur)}</span>
        </div>}
      </div>
    ))}
    {!q.items.length && <div style={{fontSize:13, color:T.attioMuted}}>{template ? 'Add the services this template is for.' : 'Add the services this quote is for.'}</div>}
    {q.items.length > 0 && <div style={{borderTop:`1px solid ${T.border}`, paddingTop:8}}>{quoteSumRow('Services subtotal', fmtMoney(quoteServicesTotal(q), cur), true)}</div>}
    {choosing && <ServicePickerModal services={catalog} onCancel={()=>setChoosing(false)} onAdd={(id)=>{ addService(id); setChoosing(false); }}/>}
    {creating && <ServiceFormPanel zIndex={90} onCancel={()=>setCreating(false)}
      onSave={(vals)=>publishSvc(null, (where) => { const rec = {...newServiceRecord(vals), ...where}; hub.setServices(ss => [...ss, rec]); addRecord(rec); setCreating(false); hub.toast('Service published'); })}/>}
    {publishSvcModal && ReactDOM.createPortal(publishSvcModal, document.body)}
  </>);
}
/* Payment Plan — the quote's currency, then the payment terms for the quote's total
   (PaymentTermsFields), then the discount on the services subtotal (a percentage or an amount)
   and VAT on the discounted subtotal, down to the total. `referral`: the quote's record has a
   referral link — the Referral Discount is offered under the Discount, with the same control. */
/* `plans` (2026-11-24): the record's payment plans the quote can start from — Existing Payment Plan,
   first: picking one puts its terms, discount and VAT on the quote and links them (`linkedPlanId`;
   sending the quote then updates that plan — plansOnQuoteSent); None unlinks, keeping what's set. */
function QuotePaymentFields({q, set, checks, referral, plans}){
  const {totals, discountOk, referralOk} = checks, cur = quoteCurrency(q);
  // Another currency restates every price (and an amount discount) in it.
  const setCurrency = (c) => c && c !== cur && set({currency:c, items:itemsIn(q.items, cur, c), subtotal: subtotalTyped(q) ? String(convertAmount(q.subtotal, cur, c)) : undefined, discount:discountIn(q.discount, cur, c),
    ...(q.referralDiscount ? {referralDiscount:discountIn(q.referralDiscount, cur, c)} : {})});
  // A discount's field — Discount and Referral Discount alike (accounting.jsx DiscountControl).
  const discountField = (label, key, ok, off) => <DiscountControl label={label} value={q[key]} currency={cur} ok={ok} off={off} onChange={(d)=>set({[key]:d})}/>;
  // A plan's terms on the quote: its payment terms; its discount (an amount restated in the quote's currency) and VAT.
  const usePlan = (id) => {
    if(!id){ set({linkedPlanId:undefined}); return; }
    const s = (plans || []).find(x => x.id === id); if(!s) return;
    const p = planOf(s), pc = s.currency || p.currency, {amount, currency, discount, vatRate, ...terms} = p;
    set({linkedPlanId:id, payment:newPaymentPlan(terms), discount:discountIn({type:(discount || {}).type || 'percent', value:(discount || {}).value || ''}, pc, cur),
      ...(vatRate != null && vatRate !== '' ? {vatRate:Number(vatRate) || 0} : {})});
  };
  return (<>
    {/* The plan it starts from, then the plan's own fields (accounting.jsx PaymentTermsFields); what the
        quote comes to in their Amount section (2026-12-25: it was under the schedule). */}
    <PaymentTermsFields plan={quotePlanOf(q)} onChange={(p)=>set({payment:p})} total={totals.total} currency={cur} head={(plans || []).length > 0 &&
      <Field label="Existing Plan" wide><div style={{display:'grid', gridTemplateColumns:`${PT_W}px ${PT_W}px`, gap:12}}>
        <Dropdown value={q.linkedPlanId || ''} placeholder="Select payment plan" controlStyle={{...fieldControl, height:PT_H, boxSizing:'border-box'}} ariaLabel="Existing payment plan"
          options={[{value:'', label:'None'}, ...plans.map(s => ({value:s.id, label:`${s.number} · ${PAYMENT_TYPE_LABEL[paymentTypeOf(s)]} · ${fmtMoney(s.total, scheduleCurrency(s))}`}))]} onChange={usePlan}/><span/></div></Field>}
      amountFields={<>
        <Field label="Services Subtotal" wide><div style={{display:'grid', gridTemplateColumns:`${PT_W}px ${PT_W}px`, gap:12}}>
          {/* The services' amount, changeable; left empty, it's theirs again. */}
          <input value={q.subtotal ?? String(quoteServicesTotal(q))} onChange={e=>set({subtotal:e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')})} onBlur={()=>q.subtotal != null && !subtotalTyped(q) && set({subtotal:undefined})}
            inputMode="decimal" placeholder={String(quoteServicesTotal(q))} aria-label="Services subtotal" style={{...fieldInput, height:PT_H, boxSizing:'border-box', textAlign:'right', fontVariantNumeric:'tabular-nums'}}/>
          <Dropdown required value={cur} options={quoteCurrencyOptions(cur)} controlStyle={{...fieldControl, height:PT_H, boxSizing:'border-box'}} ariaLabel="Currency" onChange={setCurrency}/></div></Field>
        {discountField('Discount', 'discount', discountOk, totals.discount)}
        {referral && discountField('Referral Discount', 'referralDiscount', referralOk, totals.referralDiscount)}
        <Field label="VAT" wide><div style={{display:'flex', alignItems:'center', height:PT_H, fontSize:13, color:T.attioText, fontVariantNumeric:'tabular-nums'}}>{totals.vatRate}% · {fmtMoney(totals.vat, cur)}</div></Field>
        <PlanTotalRow total={totals.total} currency={cur} per={paymentTypeOf(quotePlanOf(q)) === 'recurring' ? `a ${quotePlanOf(q).frequency === 'yearly' ? 'year' : 'month'}` : null}/>
      </>}/>
  </>);
}
const QUOTE_STEPPER_W = 200, QUOTE_PANEL_W = PANEL_BUILDER;   // 1160 (2026-12-10, as before 2026-11-27); the steps column and the step share it
/* A quote template as the quotation a customer would get (QuoteDocument), with sample details
   where a quote has its own: who it's for, its record, number and dates. */
const sampleQuoteOf = (t) => ({...t, number:`Q-${new Date().getFullYear()}-0000`, title:t.title || t.name, object:'deals', recordId:null,
  sampleRecord:{name:'Sample Deal'}, recipient:{name:'Sample Client', email:'sample.client@email.com'}, createdAt:new Date(),
  validUntil:ymdOf(new Date(Date.now() + 30 * 86400000)), eSignature:!!t.eSignature, status:'draft'});
/* `mode` 'new' (`object` / `id`: the record it's for, when started from one) or 'edit' (`id`: the
   quote). Always full height at the CRM's right edge (placement 'fixed'), wherever it's opened.
   `onClose(saved)`: the saved quote, or nothing (cancelled).
   `template` {initial?, templates, onSave(values)} (2026-11-17): the same six steps make or edit a
   quote template (Settings → Templates → Quote Templates) — Basics without a record, recipient or
   validity: the template's name and code, the quote's title and description; Preview with sample
   details. */
function QuoteBuilder({mode, id, object, onClose, placement = 'fixed', template}){
  const hub = useRecordHub();
  const isTpl = !!template, tpl0 = isTpl ? template.initial || null : null;
  const existing = mode === 'edit' ? hub.quotes.find(q => q.id === id) : null;
  const recordId0 = mode === 'new' && object && id != null ? id : null;
  const [step, setStep] = React.useState(0);
  const [target, setTarget] = React.useState(() => existing ? {object:existing.object, id:existing.recordId} : {object:object || hubObjects()[0], id:recordId0});
  const fixedRecord = !!existing || (mode === 'new' && object && recordId0 != null);
  const person0 = target.id != null ? hubRecordPerson(hub, target.object, target.id) : null;
  const [q, setQ] = React.useState(() => existing ? {...JSON.parse(JSON.stringify(existing)), description:existing.description || richHtmlOf(existing.notes || ''), notes:undefined,
      items:(existing.items || []).map(withItemMilestonePrices), payment:quotePlanOf(existing), installments:undefined, discount:existing.discount || {type:'percent', value:''},
      vatRate:existing.vatRate ?? QUOTE_VAT_RATE, terms:existing.terms || '', eSignature:!!existing.eSignature, currency:quoteCurrency(existing), showBankDetails:!!existing.showBankDetails}
    : tpl0 ? {name:tpl0.name || '', title:tpl0.title || '', recipient:{name:'', email:''}, description:tpl0.description || '', items:copyItems(tpl0.items), subtotal:tpl0.subtotal, payment:quotePlanOf(tpl0),
      discount:tpl0.discount || {type:'percent', value:''}, vatRate:tpl0.vatRate ?? QUOTE_VAT_RATE, terms:tpl0.terms || '', eSignature:!!tpl0.eSignature, templateId:null, currency:quoteCurrency(tpl0), validUntil:''}
    : {name:'',
    title:'', recipient:{name:(person0 && person0.name) || '', email:(person0 && person0.email) || ''}, description:'', items:[], payment:newPaymentPlan(),
    discount:{type:'percent', value:''}, vatRate:QUOTE_VAT_RATE, terms:'', eSignature:false, templateId:null, currency:defaultCurrency(),
    validUntil:ymdOf(new Date(Date.now() + 30 * 86400000)), showBankDetails:hasBankDetails(orgBrand())});
  const bankSaved = hasBankDetails(orgBrand());
  const [sending, setSending] = React.useState(false);
  // Other services, or other prices: their own amount again, not one typed over it.
  const set = (p) => setQ(x => ({...x, ...('items' in p && !('subtotal' in p) ? {subtotal:undefined} : {}), ...p}));
  // A record picked here fills in its person.
  React.useEffect(() => { if(fixedRecord || isTpl) return; const p = target.id != null ? hubRecordPerson(hub, target.object, target.id) : null; set({recipient:{name:(p && p.name) || '', email:(p && p.email) || ''}}); }, [target.object, target.id]);
  const [pick, setPick] = React.useState('');
  const [expanded, setExpanded] = React.useState(false);   // Preview: the quotation in a larger modal
  const [templating, setTemplating] = React.useState(null); // Save as template: its name
  const templates = quoteTemplatesOf(hub.data);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((q.recipient.email || '').trim());
  /* Referral Discount (2026-11-23): offered while the quote's record has a referral link on either
     side (recordHub.jsx hasReferralLink) — never on a template. Without one the field isn't shown,
     what it holds counts as nothing and isn't saved with the quote. */
  const referralOn = React.useMemo(() => { const record = !isTpl && target.id != null ? hubRecord(hub, target.object, target.id) : null;
    return !!record && hasReferralLink(hub, target.object, record); }, [hub.records.contacts, hub.records.deals, hub.records.customers, target.object, target.id, isTpl]);
  const referralValue = referralOn && q.referralDiscount ? Number(q.referralDiscount.value) || 0 : 0;
  const checks = quoteConfigChecks(referralOn ? q : {...q, referralDiscount:undefined}), totals = checks.totals;
  const stepOk = [isTpl ? !!q.name.trim() : target.id != null && !!q.recipient.name.trim() && validEmail, checks.itemsOk, checks.discountOk && checks.referralOk && checks.paymentOk, true, true, true];
  // The payment plans the quote can start from (2026-11-24): the ones its record shows, still running.
  const linkablePlans = React.useMemo(() => { const record = !isTpl && target.id != null ? hubRecord(hub, target.object, target.id) : null;
    // Only plans they may view, each on its own record (decision 5).
    return record ? recordPlansOf(hub.accounting, target.object, record, hub.records).filter(s => planState(s) !== 'paid' && !s.cancelledOn
      && (() => { const r = (hub.records[s.object] || []).find(x => String(x.id) === String(s.recordId)); return !r || paymentTermsCan('view', s.object, r); })()) : []; },
    [hub.accounting, hub.records, target.object, target.id, isTpl]);
  const draft = () => ({...q, title:q.title.trim() || (q.items[0] && q.items[0].name) || 'Quotation', recipient:{name:q.recipient.name.trim(), email:q.recipient.email.trim()},
    ...normalizeQuoteConfig(q), referralDiscount: referralValue > 0 ? {type:q.referralDiscount.type || 'percent', value:referralValue} : undefined, object:target.object, recordId:target.id,
    linkedPlanId: q.linkedPlanId && linkablePlans.some(s => s.id === q.linkedPlanId) ? q.linkedPlanId : undefined});
  // Edit & Clone Quote (2026-11-27): a sent quote is never changed — saving makes a new quote from the copy (see the header).
  const cloning = !!existing && existing.status === 'sent';
  const save = (andSend) => {
    let saved;
    // On a record whose Tools → Quotes covers it: Create for a new quote (or a clone), Edit for a draft's changes.
    { const d0 = draft(), need = existing && !cloning ? 'edit' : 'create', rec = (hub.records[d0.object] || []).find(r => String(r.id) === String(d0.recordId)) || null;
      if(rec && !toolCan(d0.object, rec, 'quotes', need)) return hub.toast(`You can't ${need === 'edit' ? 'edit a quote' : 'add a quote'} on this ${(HUB_NOUN[d0.object] || 'record').toLowerCase()}`); }
    if(cloning){
      saved = {...draft(), id:`q-${Date.now().toString(36)}`, number:quoteNumber(hub.quotes), status:'draft', createdAt:new Date(), createdBy:CURRENT_USER.name, clonedFrom:existing.id};
      hub.setQuotes(qs => [...qs, saved]);
      hub.add(saved.object, saved.recordId, {type:'quote', status:'draft', title:`${saved.number} · ${saved.title} · cloned from ${existing.number}`, quoteId:saved.id, total:quoteTotal(saved), source:'you', by:null});
    }
    else if(existing){ saved = {...existing, ...draft()}; hub.setQuotes(qs => qs.map(x => x.id === existing.id ? saved : x)); }
    else {
      saved = {...draft(), id:`q-${Date.now().toString(36)}`, number:quoteNumber(hub.quotes), status:'draft', createdAt:new Date(), createdBy:CURRENT_USER.name};
      hub.setQuotes(qs => [...qs, saved]);
      hub.add(saved.object, saved.recordId, {type:'quote', status:'draft', title:`${saved.number} · ${saved.title}`, quoteId:saved.id, total:quoteTotal(saved), source:'you', by:null});
    }
    if(andSend){ setSending(true); return sendQuoteVia(hub, saved).then(() => onClose(saved)); }
    hub.toast(existing && !cloning ? 'Quote saved' : `Quote ${saved.number} saved as draft`);
    onClose(saved);
  };
  // A template, saved from the steps: its name, the quote's title and description, and what the steps set.
  const saveAsTemplate = () => template.onSave({name:q.name.trim(), title:q.title.trim(), description:q.description, ...normalizeQuoteConfig(q), vatRate:q.vatRate, terms:q.terms,
    eSignature:!!q.eSignature, currency:q.currency});
  // A saved template (chosen on Basics) fills in the title and description still empty, the services and milestones, payment terms, discount and VAT, terms and e-signature.
  const useTemplate = (tid) => {
    const t = templates.find(x => x.id === tid); if(!t) return;
    // Its prices in the quote's currency (Settings' exchange rates).
    const from = quoteCurrency(t), to = quoteCurrency(q);
    set({templateId:t.id, items:itemsIn(copyItems(t.items), from, to), subtotal: subtotalTyped(t) ? String(convertAmount(t.subtotal, from, to)) : undefined, payment:quotePlanOf(t),
      discount:discountIn({type:(t.discount || {}).type || 'percent', value:(t.discount || {}).value || ''}, from, to),
      vatRate:t.vatRate ?? QUOTE_VAT_RATE, terms:t.terms || '', title:q.title || t.title || t.name,
      description: richIsEmpty(richHtmlOf(q.description)) ? t.description || '' : q.description, ...(t.eSignature != null ? {eSignature:!!t.eSignature} : {})});
  };
  // Save as Template: named, then published (Publish For — templates.jsx PublishTemplateModal).
  const [publishQt, publishQtModal] = usePublishTemplate('quoteTemplates', 'Template');
  const saveTemplate = (name) => publishQt(null, (where) => {
    const d = draft();
    const t = {id:`qt-${Date.now().toString(36)}`, code:nextTemplateCode(templates), name, title:d.title, description:d.description, eSignature:!!d.eSignature,
      items:d.items, subtotal:d.subtotal, payment:d.payment, discount:d.discount, vatRate:d.vatRate, terms:d.terms, currency:quoteCurrency(d),
      createdBy:CURRENT_USER.name, createdAt:new Date(), ...where};
    hub.setData(x => ({...x, quoteTemplates:[...quoteTemplatesOf(x), t]}));
    setTemplating(null); hub.toast(`Template ${t.code} published`);
  });
  const section = QUOTE_SECTION;
  const preview = isTpl ? sampleQuoteOf({...q, name:q.name.trim() || 'Quote Template'})
    : {...draft(), number: existing && !cloning ? existing.number : quoteNumber(hub.quotes, true), createdAt: existing && !cloning ? existing.createdAt : new Date(), status:'draft'};
  // A template or a quote already made (a draft or a sent one — 2026-11-24): every step reads as done and any can be opened.
  const last = QUOTE_STEPS.length - 1, filled = (isTpl && !!tpl0) || !!existing;
  return (
    <CreatePanelFrame title={isTpl ? (tpl0 ? 'Edit Quote Template' : 'Add Quote Template') : cloning ? 'Edit & Clone Quote' : existing ? 'Edit Quote' : 'Add Quote'} onClose={()=>onClose()} placement={placement} width={QUOTE_PANEL_W} flush
      actions={<>
        {step > 0 && <StSecondary label="Back" onClick={()=>setStep(s => s - 1)}/>}
        <StSecondary label="Cancel" onClick={()=>onClose()}/>
        {step < last ? <StCta label="Next" disabled={!stepOk[step]} onClick={()=>setStep(s => s + 1)}/>
          : isTpl ? <StCta label="Publish Template" disabled={!stepOk.every(Boolean)} onClick={saveAsTemplate}/>
          : <>{templateCan('quoteTemplates', 'create') && <StSecondary label="Save as Template" onClick={()=>setTemplating(q.title.trim() || (q.items[0] && q.items[0].name) || '')}/>}
              <StSecondary label={existing && !cloning ? 'Save Changes' : 'Save as Draft'} onClick={()=>save(false)}/><StCta label="Send Quote" busy={sending} disabled={!!q.validUntil && q.validUntil < ymdOf(new Date())} onClick={()=>save(true)}/></>}
      </>}>
      {/* The steps, in their own column on the left. A template or quote already made (`filled`): every step reads as done — no progress to show — and the open one is the light grey row. */}
      <div style={{width:QUOTE_STEPPER_W, flexShrink:0, borderRight:`1px solid ${T.border}`, padding:'16px 12px', display:'flex', flexDirection:'column', gap:2}}>
        {QUOTE_STEPS.map((st, i) => {
          const reachable = i <= step || stepOk.slice(0, i).every(Boolean);
          return (
            <button key={st} type="button" onClick={()=>{ if(reachable) setStep(i); }}
              style={{display:'flex', alignItems:'center', gap:10, border:'none', borderRadius:8, padding:'8px 10px', textAlign:'left', fontFamily:'inherit',
                background: i === step ? T.headerBg : 'transparent', cursor: reachable ? 'pointer' : 'default',
                fontSize:13, fontWeight: i === step ? 600 : 400, color: i === step ? T.attioText : T.attioMuted}}>
              <span style={{width:20, height:20, borderRadius:9999, fontSize:11, fontWeight:600, display:'inline-flex', alignItems:'center', justifyContent:'center', flexShrink:0,
                background: i <= step || filled ? T.black : '#fff', color: i <= step || filled ? '#fff' : T.attioMuted, border: i <= step || filled ? 'none' : `1px solid ${T.borderStrong}`}}>{i + 1}</span>
              {st}
            </button>
          );
        })}
      </div>
      <div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column'}}>
        {!isTpl && !fixedRecord && step === 0 && <div style={{padding:'16px 20px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}><CreateRecordField value={target} onChange={setTarget}/></div>}
        <div style={{flex:1, minHeight:0, overflowY:'auto', padding:20, display:'flex', flexDirection:'column', gap:16}}>

          {/* 1 · Basics — a quote: a saved template to start from, who it's for, its title, description and validity; a template: its name and code, the title and description. */}
          {step === 0 && (isTpl ? stack(<>
            <Field label="Template Name" required><input autoFocus value={q.name} onChange={e=>set({name:e.target.value})} placeholder="e.g. US NIW Standard" style={fieldText}/></Field>
            <Field label="Code"><ReadValue>{tpl0 ? tpl0.code : nextTemplateCode(template.templates)}</ReadValue></Field>
            <Field label="Quote Title"><input value={q.title} onChange={e=>set({title:e.target.value})} placeholder="e.g. US NIW Petition" style={fieldText}/></Field>
            <Field label="Description"><RichTextEditor value={q.description} onChange={(v)=>set({description:v})} ariaLabel="Quote description"/></Field>
          </>) : stack(<>
            {/* Only the templates the person may use (Templates → Quote Templates → Use, 2026-11-26). */}
            {(() => { const usable = templates.filter(t => templateCan('quoteTemplates', 'use', t) || t.id === q.templateId);
              return <Field label="Quote Template"><FormSelect value={q.templateId || ''} placeholder={usable.length ? 'Select quote template' : 'No quote templates yet'}
                options={usable.map(t => ({value:t.id, label:`${t.code} · ${t.name}`}))} onChange={useTemplate}/></Field>; })()}
            <Field label="Recipient Name" required><input value={q.recipient.name} onChange={e=>set({recipient:{...q.recipient, name:e.target.value}})} style={fieldText}/></Field>
            <Field label="Recipient Email" required><input value={q.recipient.email} onChange={e=>set({recipient:{...q.recipient, email:e.target.value}})}
              style={{...fieldText, borderColor: q.recipient.email && !validEmail ? T.red : T.borderStrong}}/></Field>
            <Field label="Quote Title"><input value={q.title} onChange={e=>set({title:e.target.value})} placeholder="e.g. US NIW Petition" style={fieldText}/></Field>
            <Field label="Description"><RichTextEditor value={q.description} onChange={(v)=>set({description:v})} ariaLabel="Quote description"/></Field>
            <Field label="Valid Until"><DateField value={q.validUntil} onChange={(v)=>set({validUntil:v})}/></Field>
          </>))}

          {/* 2 · Services */}
          {step === 1 && <QuoteServicesFields q={q} set={set} checks={checks} template={isTpl}/>}

          {/* 3 · Payment Terms — the payment terms, then the discount and VAT. */}
          {step === 2 && <QuotePaymentFields q={q} set={set} checks={checks} referral={referralOn} plans={linkablePlans}/>}

          {/* 4 · Terms & Conditions */}
          {step === 3 && <>
            <span style={section}>Terms & conditions</span>
            <RichTextEditor value={q.terms} onChange={(v)=>set({terms:v})} minHeight={260} ariaLabel="Terms and conditions"/>
            {/* A quote (never a template) decides whether the letterhead's bank details follow the terms. */}
            {!isTpl && <div style={{display:'flex', flexDirection:'column', gap:6}}>
              <label style={{display:'flex', alignItems:'center', gap:10, fontSize:13.5, color: bankSaved ? T.attioText : T.gray400, cursor: bankSaved ? 'pointer' : 'default', alignSelf:'flex-start'}}>
                <UtToggle on={bankSaved && !!q.showBankDetails} disabled={!bankSaved} onChange={(v)=>set({showBankDetails:v})}/> Show bank details
              </label>
              {!bankSaved && <span style={{fontSize:12, color:T.attioMuted}}>No bank details saved. Add them in Settings → Brand → Digital Letterhead.</span>}
            </div>}
          </>}

          {/* 5 · E-Signature */}
          {step === 4 && <>
            <label style={{display:'flex', alignItems:'center', gap:10, fontSize:13.5, color:T.attioText, cursor:'pointer', alignSelf:'flex-start'}}>
              <UtToggle on={q.eSignature} onChange={(v)=>set({eSignature:v})}/> Require e-signature
            </label>
            {q.eSignature && <div style={{opacity:.95}}><QuoteSignaturePreview name={isTpl ? 'Sample Client' : q.recipient.name}/></div>}
          </>}

          {/* 6 · Preview — the quotation as the customer will see it (a template: with sample details). */}
          {step === 5 && <>
            <button type="button" onClick={()=>setExpanded(true)} style={{...btnSecondarySm, alignSelf:'flex-end'}}><Icon name="expand" size={13} color={T.gray600}/> Expand</button>
            <QuoteDocument quote={preview}/>
          </>}
        </div>
      </div>
      {expanded && ReactDOM.createPortal(
        <StModal title={isTpl ? 'Quote Template' : `Quote ${preview.number}`} width={880} onCancel={()=>setExpanded(false)}>
          <div style={{maxHeight:'70vh', overflowY:'auto'}}><QuoteDocument quote={preview}/></div>
        </StModal>, document.body)}
      {publishQtModal && ReactDOM.createPortal(publishQtModal, document.body)}
      {templating != null && ReactDOM.createPortal(
        <StModal title="Save as Template" primary="Save as Template" canSubmit={!!templating.trim()} onCancel={()=>setTemplating(null)} onSubmit={()=>saveTemplate(templating.trim())}>
          <div><label style={fieldLabel}>Template Name<Req/></label><input autoFocus value={templating} onChange={e=>setTemplating(e.target.value)} style={fieldInput}/></div>
          <div style={{fontSize:12.5, color:T.attioMuted}}>Code {nextTemplateCode(templates)}</div>
        </StModal>, document.body)}
    </CreatePanelFrame>
  );
}
/* The amount-and-percentage field: a deposit's (PaymentTermsFields, accounting.jsx). */
/* `label`: what the percentage is of, for screen readers (the installment's share, or the delivery reached).
   An amount typed here is kept exactly: its percentage is stored unrounded (so the amount reads back as
   typed) and shown to 4 decimals at most. */
const pctShown = (p) => /\.\d{5,}$/.test(String(p)) ? String(Math.round(Number(p) * 10000) / 10000) : String(p ?? '');
// `shown`: the amount to show when it differs from total × percent (the last installment's cents).
// `name`: what it's the amount of, for screen readers (an installment by default; the Deposit).
function PercentAmountField({percent, total, onPercent, index, label = 'percentage', amountLabel = 'amount', shown, currency = defaultCurrency(), name}){
  const [amountText, setAmountText] = React.useState(null);   // while the amount is being typed
  const [percentText, setPercentText] = React.useState(null); // while the percentage is being typed
  const amount = shown != null ? shown : (Number(total) || 0) * (Number(percent) || 0) / 100;
  const box = {display:'flex', alignItems:'stretch', border:`1px solid ${T.borderStrong}`, borderRadius:8, background:'#fff', overflow:'hidden', height:34};
  const input = {border:'none', outline:'none', fontSize:13, fontFamily:'inherit', color:T.attioText, background:'transparent', textAlign:'right', fontVariantNumeric:'tabular-nums', minWidth:0};
  const unit = {fontSize:12, color:T.attioMuted, display:'flex', alignItems:'center'};
  return (
    // Amount first, then its percentage.
    <div style={box}>
      <div style={{display:'flex', alignItems:'center', gap:4, padding:'0 10px', flex:'1 1 0', minWidth:0}}>
        <span style={unit}>{currency}</span>
        {/* The amount needs the total it's a share of; until there's one, it says so. */}
        <input value={amountText != null ? amountText : (Number(total) > 0 ? String(Math.round(amount * 100) / 100) : '')} inputMode="decimal"
          placeholder={Number(total) > 0 ? '0' : 'Set total'} title={Number(total) > 0 ? undefined : 'Enter the total first'} aria-label={`${name || `Installment ${index + 1}`} ${amountLabel}`}
          disabled={!(Number(total) > 0)}
          onFocus={()=>setAmountText(Number(total) > 0 ? String(Math.round(amount * 100) / 100) : '')} onBlur={()=>setAmountText(null)}
          onChange={e=>{ const v = e.target.value.replace(/[^0-9.]/g, ''); setAmountText(v); if(Number(total) > 0) onPercent(v === '' ? '' : String(Number(v) / Number(total) * 100)); }}
          style={{...input, flex:1, width:'100%'}}/>
      </div>
      <span style={{width:1, background:T.borderStrong, margin:'6px 0'}}/>
      <div style={{display:'flex', alignItems:'center', gap:4, padding:'0 10px', flex:'1 1 0', minWidth:0}}>
        <input value={percentText != null ? percentText : pctShown(percent)} onFocus={()=>setPercentText(pctShown(percent))} onBlur={()=>setPercentText(null)}
          onChange={e=>{ const v = e.target.value.replace(/[^0-9.]/g, ''); setPercentText(v); onPercent(v); }} inputMode="decimal" placeholder="0" aria-label={`${name || `Installment ${index + 1}`} ${label}`} style={{...input, width:'100%'}}/>
        <span style={unit}>%</span>
      </div>
    </div>
  );
}
// The signature section as it appears on the quotation (E-Signature step).
function QuoteSignaturePreview({name, brand = orgBrand()}){
  return (
    <div style={{border:`1.5px dashed ${brand.colors.primary}`, borderRadius:10, padding:'16px 18px', display:'flex', flexDirection:'column', gap:14}}>
      <div style={{display:'flex', alignItems:'center', gap:8}}>
        <Icon name="edit" size={14} color={brand.colors.primary}/>
        <span style={{fontSize:12, fontWeight:700, letterSpacing:.6, textTransform:'uppercase', color:brand.colors.primary}}>Customer signature</span>
      </div>
      <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(150px, 1fr))', gap:16}}>
        {[['Name', name], ['Signature', ''], ['Date', '']].map(([label, value]) => (
          <div key={label}>
            <div style={{height:30, borderBottom:`1px solid ${T.attioText}`, fontSize:13, color:T.attioText, display:'flex', alignItems:'flex-end', paddingBottom:4}}>{value}</div>
            <div style={{fontSize:12, color:T.attioMuted, marginTop:4}}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* A quote's actions, wherever it's shown: Edit Quote (drafts), Edit & Clone Quote (sent — 2026-11-27), Send (drafts not
   expired), Send Again (sent, not expired), Mark as signed
   (sent, not expired), Download PDF (any — 2026-11-19), Delete (anything not signed — a signed quote is kept). */
/* What a person may do with a quote (2026-12-01, the permissions audit — Tools → Quotes checked nothing,
   the record's tab only Edit and Delete): by Tools → Quotes on the record the quote is on, and only on
   a record they may see. View lists and opens it (View Quote, Download PDF, Copy Link); Edit — Edit,
   Edit & Clone, Send, Send Again, Mark as Signed (they change the quote); Delete — Delete; Create — a
   new one (checked when it's saved). One place: every menu of a quote's actions goes through it. */
const quoteRecordOf = (hub, q) => q && hub ? ((hub.records[q.object] || []).find(r => String(r.id) === String(q.recordId)) || null) : null;
const quoteCan = (hub, q, action) => { if(!q) return false; const r = quoteRecordOf(hub, q);
  return r ? recordSeen(q.object, r.id) && toolCan(q.object, r, 'quotes', action) : toolCan(q.object, null, 'quotes', action); };
function quoteActions(hub, q, handlers){
  return quoteActionsAll(hub, q, handlers).filter(it => /^Delete/.test(it.label) ? quoteCan(hub, q, 'delete') : /^(Edit|Send|Mark)/.test(it.label) ? quoteCan(hub, q, 'edit') : true);
}
function quoteActionsAll(hub, q, {onDelete, onEdit, onSign} = {}){
  const expired = quotePastValid(q);
  return [
    ...(q.status === 'sent' && !expired && onSign ? [{label:'Mark as Signed', onClick:()=>onSign(q)}] : []),
    // A draft is edited in place; a sent one through a clone (2026-11-27); a signed one can't be.
    ...(q.status === 'draft' || q.status === 'sent' ? [{label:q.status === 'sent' ? 'Edit & Clone Quote' : 'Edit Quote', onClick:()=>onEdit ? onEdit(q.id) : hub.editQuote(q.id)}] : []),
    ...(q.status === 'draft' && !expired ? [{label:'Send Quote', onClick:()=>sendQuoteVia(hub, q)}] : []),
    ...(q.status === 'sent' && !expired ? [{label:'Send Again', onClick:()=>sendQuoteVia(hub, q)}] : []),
    {label:'Download PDF', onClick:()=>{ hub.toast('Preparing the PDF'); downloadQuotePdf(hub, q); }},
    // The client's link to view it (the quote's sent email carries it too).
    ...(q.status !== 'draft' ? [{label:'Copy Link', onClick:()=>copyText(quoteLink(q)).then(ok => hub.toast(ok ? 'Quote link copied' : 'Copy failed'))}] : []),
    ...(q.status !== 'signed' ? [{label:'Delete Quote', danger:true, onClick:()=>onDelete && onDelete(q)}] : []),
  ];
}
/* A sent quote's signed copy came back: when it was signed, and the copy (optional, ≤2 MB). The
   quote becomes Signed, and its payment plan a Payment Plan on the record (plansOnQuoteSigned). */
const readUpload = (file, maxBytes = 2 * 1024 * 1024) => new Promise((resolve, reject) => {
  if(!file) return resolve(null);
  if(file.size > maxBytes) return reject(new Error('The file is larger than 2 MB.'));
  const r = new FileReader(); r.onload = () => resolve({name:file.name, size:file.size, type:file.type, dataUrl:r.result}); r.onerror = () => reject(new Error('The file could not be read.')); r.readAsDataURL(file);
});
function SignQuoteModal({quote, onCancel, onSigned}){
  const hub = useRecordHub();
  return <MarkSignedModal sentAt={quote.sentAt} onCancel={onCancel} onSave={({signedAt, signedCopy}) => {
    hub.setQuotes(qs => qs.map(x => x.id === quote.id ? {...x, status:'signed', signedAt, signedCopy} : x));
    // Payment terms set to Quote Signed (pulled from it, or on its record) are dated from its signing.
    plansOnQuoteSigned(hub, quote, signedAt);
    hub.add(quote.object, quote.recordId, {type:'quote', status:'signed', title:`${quote.number} · ${quote.title} signed`, quoteId:quote.id, total:quoteTotal(quote), source:'you', by:null});
    hub.toast(`Quote ${quote.number} marked as signed`);
    onSigned && onSigned();
  }}/>;
}
/* Mark as Signed (a sent quote): the date it was signed — from its sending to today —
   and the signed copy (optional, ≤2 MB), entered by the team; `onSave({signedAt, signedCopy})`. */
function MarkSignedModal({sentAt, onCancel, onSave}){
  const [date, setDate] = React.useState(() => ymdOf(new Date()));
  const [copy, setCopy] = React.useState(null);
  const [error, setError] = React.useState('');
  const pickFile = (f) => readUpload(f).then(v => { setCopy(v); setError(''); }).catch(e => setError(e.message));
  // Signed on: from the day it was sent to today.
  const today = ymdOf(new Date()), sentOn = sentAt ? ymdOf(new Date(sentAt)) : null;
  const dateOk = !!date && date <= today && (!sentOn || date >= sentOn);
  const save = () => onSave({signedAt:date, signedCopy:copy});
  return ReactDOM.createPortal(
    <StModal title="Mark as Signed" primary="Mark as Signed" canSubmit={dateOk} onCancel={onCancel} onSubmit={()=>dateOk && save()}>
      <div><label style={fieldLabel}>Signed on<Req/></label><DateField required value={date} onChange={setDate}/>
        {date && !dateOk && <div style={{fontSize:12, color:T.red, marginTop:4}}>Choose a date from {fmtQuoteDate(sentOn || today)} to today.</div>}</div>
      <div>
        <label style={fieldLabel}>Signed Copy</label>
        <EvidenceFile value={copy} onChange={pickFile} onClear={()=>setCopy(null)} accept=".pdf,image/*"/>
        {error && <div style={{fontSize:12, color:T.red, marginTop:4}}>{error}</div>}
      </div>
    </StModal>, document.body);
}
// An uploaded file (signed copy, payment screenshot): its name and size, or Upload.
/* `tall`: the empty state is a taller box with Upload file in its centre (Update Status). */
function EvidenceFile({value, onChange, onClear, accept, tall}){
  const ref = React.useRef(null);
  return value ? (
    <div style={{display:'flex', alignItems:'center', gap:8, border:`1px solid ${T.attioLine}`, borderRadius:8, padding:'7px 10px'}}>
      <Icon name="paperclip" size={13} color={T.gray600}/>
      <span style={{flex:1, minWidth:0, fontSize:13, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{value.name}</span>
      <span style={{fontSize:12, color:T.attioMuted}}>{Math.max(1, Math.round(value.size / 1024))} KB</span>
      <button type="button" title="Remove file" onClick={onClear} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:2}}><Icon name="close" size={11} color={T.gray600}/></button>
    </div>
  ) : (<>
    <input ref={ref} type="file" accept={accept} style={{display:'none'}} onChange={e=>{ onChange(e.target.files[0]); e.target.value = ''; }}/>
    <button type="button" onClick={()=>ref.current.click()} style={tall
      ? {...btnSecondarySm, width:'100%', height:74, justifyContent:'center', fontSize:13, border:`1px solid ${T.borderStrong}`}
      : btnSecondarySm}><Icon name="paperclip" size={13} color={T.gray600}/> Upload File</button>
  </>);
}
function DeleteQuoteModal({quote, onCancel, onDeleted}){
  const hub = useRecordHub();
  return (
    <StModal title="Delete Quote" primary="Delete Quote" danger onCancel={onCancel}
      onSubmit={()=>{ keepDeleted('quotes', [quote.id]); hub.setQuotes(qs => qs.filter(x => x.id !== quote.id)); hub.toast(`Quote ${quote.number} deleted`); onDeleted && onDeleted(); }}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{quote.number} · {quote.title} will be deleted. The record's activity keeps that it was {quote.status === 'sent' ? 'sent' : 'created'}. {RD_NOTE}</div>
    </StModal>
  );
}

/* ── A record's Quotes tab ── its quotes on the left, the selected one on the right. */
function QuoteNavItem({q, selected, onSelect}){
  const [h, setH] = React.useState(false);
  return (
    <div onClick={onSelect} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      style={{padding:'10px 20px', cursor:'pointer', background: selected ? '#F4F5F7' : 'transparent', display:'flex', flexDirection:'column', gap:4}}>
      <div style={{display:'flex', alignItems:'center', gap:8}}>
        <span style={{fontSize:12, color:T.attioMuted, fontVariantNumeric:'tabular-nums'}}>{q.number}</span>
        <QuoteStatusPill status={quoteStatusOf(q)}/>
        <span style={{flex:1}}/>
        <span style={{fontSize:12, color:T.attioMuted}}>{fmtQuoteDate(q.sentAt || q.createdAt)}</span>
      </div>
      <div style={{display:'flex', alignItems:'baseline', gap:8}}>
        <span style={{flex:1, minWidth:0, fontSize:13, fontWeight:500, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{q.title}</span>
        <span style={{fontSize:12.5, color:T.attioText, fontVariantNumeric:'tabular-nums'}}>{fmtMoney(quoteTotal(q), quoteCurrency(q))}</span>
      </div>
    </div>
  );
}
function RecordQuotesTab({contact}){
  const hub = useRecordHub(), ra = useRecordAccess();
  const object = ra ? ra.object : 'contacts', record = ra ? ra.record : contact;
  const can = (action) => !ra || toolCan(object, record, 'quotes', action);
  // Listed only with Tools → Quotes → View on this record (2026-12-01).
  const list = !can('view') ? [] : hub.quotes.filter(q => q.object === object && String(q.recordId) === String(record.id)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const [selectedId, setSelectedId] = React.useState(null);
  const [deleting, setDeleting] = React.useState(null);
  const [builder, setBuilder] = React.useState(null);   // {mode:'new'} | {mode:'edit', id}: the creation panel over this tab
  const [signing, setSigning] = React.useState(null);   // the sent quote being marked as signed
  const [sendingId, setSendingId] = React.useState(null);   // the quote being sent (its PDF made first)
  const send = (q) => { setSendingId(q.id); sendQuoteVia(hub, q).finally(() => setSendingId(null)); };
  const selected = list.find(q => q.id === selectedId) || list[0] || null;
  const actions = selected ? quoteActions(hub, selected, {onDelete:setDeleting, onEdit:(qid)=>setBuilder({mode:'edit', id:qid}), onSign:setSigning}).filter(it => /^Delete/.test(it.label) ? can('delete') : /^Edit/.test(it.label) ? can('edit') : true) : [];
  return (
    <div style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
      <div style={{display:'flex', alignItems:'center', gap:10, padding:'12px 20px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
        <span style={{fontSize:13, color:T.attioMuted}}>{plural(list.length, 'quote')}</span>
        <div style={{flex:1}}/>
        {can('create') && <button onClick={()=>setBuilder({mode:'new'})} style={{...btnPrimarySm(), display:'inline-flex', alignItems:'center', gap:6}}><Icon name="plus" size={13} color="#fff"/> Add Quote</button>}
      </div>
      <div style={{flex:1, minHeight:0, display:'flex', overflow:'hidden', position:'relative'}}>
        <div style={{width:380, flexShrink:0, overflowY:'auto', borderRight:`1px solid ${T.border}`, padding:'8px 0'}}>
          {list.map(q => <QuoteNavItem key={q.id} q={q} selected={selected && selected.id === q.id} onSelect={()=>setSelectedId(q.id)}/>)}
          {!list.length && <EmptyState compact title="No quotes yet"/>}
        </div>
        <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column'}}>
          {selected && (
            <DetailFrame head={<span style={{fontSize:13, color:T.attioMuted}}>{selected.number} · created by {selected.createdBy}{selected.status === 'signed' ? ` · signed ${fmtQuoteDate(selected.signedAt)}` : ''}</span>}
              actions={<>{(selected.status === 'draft' || selected.status === 'sent') && can('edit') && headerBtn(selected.status === 'sent' ? 'Edit & Clone' : 'Edit', ()=>setBuilder({mode:'edit', id:selected.id}))}
                {selected.status === 'draft' && !quotePastValid(selected) && can('edit') && <button onClick={()=>send(selected)} disabled={sendingId === selected.id}
                  style={{...btnPrimarySm(), display:'inline-flex', alignItems:'center', gap:6, cursor: sendingId === selected.id ? 'default' : 'pointer'}}>{sendingId === selected.id && <Spinner size={13} color="#fff"/>}Send</button>}
                {selected.status === 'sent' && !quoteExpired(selected) && can('edit') && <button onClick={()=>setSigning(selected)} style={btnPrimarySm()}>Mark as signed</button>}
                {selected.signedCopy && <a href={selected.signedCopy.dataUrl} download={selected.signedCopy.name} style={{...btnSecondarySm, textDecoration:'none'}}><Icon name="paperclip" size={13} color={T.gray600}/> Signed copy</a>}
                {actions.some(it => !/^(Edit Quote|Edit & Clone|Send Quote|Mark)/.test(it.label)) && <DetailMoreMenu items={actions.filter(it => !/^(Edit Quote|Edit & Clone|Send Quote|Mark)/.test(it.label))}/>}</>}>
              <QuoteDocument quote={selected}/>
            </DetailFrame>
          )}
        </div>
        {/* New / edit: the creation panel over this tab — the record is this one. */}
        {builder && <QuoteBuilder key={builder.id || 'new'} {...(builder.mode === 'new' ? {mode:'new', object, id:record.id} : builder)}
          onClose={(saved)=>{ setBuilder(null); if(saved) setSelectedId(saved.id); }}/>}
      </div>
      {deleting && <DeleteQuoteModal quote={deleting} onCancel={()=>setDeleting(null)} onDeleted={()=>{ setDeleting(null); setSelectedId(null); }}/>}
      {signing && <SignQuoteModal quote={signing} onCancel={()=>setSigning(null)} onSigned={()=>setSigning(null)}/>}
    </div>
  );
}

// A quote activity opened from the Activity feed: the quotation (if it still exists).
/* ── The client's view (2026-11-18) ── #q~<CRM branch>~<quote>: the quotation alone, for
   the client, signed in or not — in the brand it went out with. Opening it leaves a view in the
   branch's quote inbox (store.jsx DB), taken in by the app (QuoteViewInbox): "Quote viewed" on the
   record's trail, the first time. A quote past its Valid Until date gets "Quote expired" there
   (QuoteExpiryWatch). */
const QUOTE_VIEW_INBOX_KEY = (crmId) => `hof-erp-quote-views:${crmId}`;
const quoteLink = (q, crmId = ACTIVE_CRM.id) => `${window.location.origin}${window.location.pathname}#q~${crmId}~${q.id}`;
const quoteViewRoute = (hash) => { const m = /^#q~([A-Za-z0-9._-]+)~([A-Za-z0-9._-]+)$/.exec(hash || ''); return m ? {crmId:m[1], quoteId:m[2]} : null; };
const readQuoteViews = (crmId) => { try { return JSON.parse(DB.fresh(QUOTE_VIEW_INBOX_KEY(crmId)) || '[]') || []; } catch(e){ return []; } };
const writeQuoteViews = (crmId, list) => { try { DB.setItem(QUOTE_VIEW_INBOX_KEY(crmId), JSON.stringify(list)); DB.flush(); return true; } catch(e){ return false; } };
function PublicQuotePage({route}){
  const found = React.useMemo(() => {
    if(!ORG_REGISTRY.crm.some(c => c.id === route.crmId)) return null;
    let saved = null; try { const raw = DB.getItem(crmStoreKey(route.crmId)); saved = raw ? JSON.parse(raw) : null; } catch(e){}
    const q = saved && (saved.quotes || []).find(x => x.id === route.quoteId && x.status !== 'draft');
    if(!q) return null;
    const b = (q.brandId && (saved.quoteBrands || {})[q.brandId]) || crmBrandOf(route.crmId);
    // The record it's for, by name (the page has no hub to look it up in).
    const rec = (saved[q.object] || []).find(r => String(r.id) === String(q.recordId));
    return {q:rec ? {...q, sampleRecord:rec} : q, brand:{...b, colors:{...DEFAULT_BRAND(), ...(b.colors || {})}}};
  }, []);
  React.useEffect(() => { if(found) writeQuoteViews(route.crmId, [...readQuoteViews(route.crmId), {id:`qv-${Date.now().toString(36)}`, quoteId:route.quoteId, at:new Date().toISOString()}]); }, []);
  const bar = {background:'#fff', border:`1px solid ${T.border}`, borderRadius:12, padding:'14px 16px', fontSize:13, color:T.attioText};
  return (
    <div style={{minHeight:'100%', background:T.headerBg, padding:'32px 16px', boxSizing:'border-box', overflowY:'auto'}}>
      <div style={{maxWidth:DOC_PAGE_W, margin:'0 auto', display:'flex', flexDirection:'column', gap:12}}>
        {!found ? <div style={{...bar, textAlign:'center', padding:'28px 16px'}}>
            <div style={{fontSize:16, fontWeight:600}}>This quotation isn’t available</div>
            <div style={{color:T.attioMuted, marginTop:6}}>The link may be wrong, or the quotation was deleted.</div></div>
          : <>
            {quoteExpired(found.q) && <div style={bar}>This quotation expired on {fmtQuoteDate(found.q.validUntil)}.</div>}
            <QuoteDocument quote={found.q} brand={found.brand}/>
          </>}
      </div>
    </div>
  );
}
function QuoteViewInbox(){
  const hub = useRecordHub();
  const live = React.useRef(hub); live.current = hub;
  React.useEffect(() => {
    const crmId = ACTIVE_CRM.id;
    const take = () => {
      if(DB.isStale()) return;
      const pending = readQuoteViews(crmId);
      if(!pending.length) return;
      const hub = live.current, quotes = hub.quotes || [];
      writeQuoteViews(crmId, pending.filter(r => !quotes.some(q => q.id === r.quoteId)));
      const seen = {};
      pending.forEach(r => { const q = quotes.find(x => x.id === r.quoteId);
        if(!q || q.viewedAt || seen[q.id]) return;
        seen[q.id] = r.at;
        hub.add(q.object, q.recordId, {type:'quote', status:'viewed', title:`${q.number} · ${q.title}`, quoteId:q.id, source:'client', by:'', at:new Date(r.at)});
      });
      if(Object.keys(seen).length) hub.setQuotes(qs => qs.map(q => seen[q.id] ? {...q, viewedAt:seen[q.id]} : q));
    };
    take();
    const onStorage = (e) => { if(e.key === QUOTE_VIEW_INBOX_KEY(crmId)) take(); };
    window.addEventListener('storage', onStorage);
    const poll = DB.sqlite ? setInterval(take, 4000) : null;
    return () => { window.removeEventListener('storage', onStorage); if(poll) clearInterval(poll); };
  }, []);
  return null;
}
/* "Quote expired" on the record's trail, once, the day a draft or sent quote passes its Valid Until
   date — from 2026-11-18 on (quotes that expired before keep their history as it was). */
const QUOTE_EXPIRY_LOG_FROM = '2026-11-17';
function QuoteExpiryWatch(){
  const hub = useRecordHub();
  const [day, setDay] = React.useState(() => ymdOf(new Date()));
  React.useEffect(() => { const t = setInterval(() => setDay(ymdOf(new Date())), 60000); return () => clearInterval(t); }, []);
  React.useEffect(() => {
    const due = (hub.quotes || []).filter(q => quoteExpired(q) && !q.expiredLogged && q.validUntil >= QUOTE_EXPIRY_LOG_FROM && q.recordId != null);
    if(!due.length) return;
    due.forEach(q => hub.add(q.object, q.recordId, {type:'quote', status:'expired', title:`${q.number} · ${q.title}`, quoteId:q.id, source:'team', by:''}));
    hub.setQuotes(qs => qs.map(q => due.some(d => d.id === q.id) ? {...q, expiredLogged:true} : q));
  }, [day, hub.quotes]);
  return null;
}
function QuoteActivityDetail({a, contact}){
  const hub = useRecordHub();
  const q = hub && hub.quotes.find(x => x.id === a.quoteId);
  return (
    <DetailFrame head={activityHead(a, contact)}>
      {q ? <QuoteDocument quote={q}/> : <div style={{fontSize:13, color:T.attioMuted}}>This quote was deleted.</div>}
    </DetailFrame>
  );
}

/* ── Tools → Quotes, Invoices, Documents: the head (2026-11-27, Mohsin) ── as Tools → Notes: the
   record types as the main tabs — "All Quotes, Lead Quotes, Deal Quotes, Customer Quotes" — with
   the page's New at their right; under them the statuses as filled tabs (no All; the first is
   open to start with), each with its mark (shared.jsx StatusMark — Draft also reads greyed); then
   the table's own row, search and Filters with Layout Settings and Save View at its right
   (RecordViewsModule `searchOnly`). The table lists what the tab and the status hold. */
const recordTypeTabs = (plural) => [{id:'all', name:`All ${plural}`}, ...hubObjects().filter(recordTypeCan).map(o => ({id:o, name:`${HUB_NOUN[o]} ${plural}`}))];   // only the record types they may see
function ToolStatusHead({plural, scope, onScope, right, statuses, map, status, onStatus}){
  const items = statuses.map(id => { const s = map[id], on = id === status;
    return {id, name:<span style={{display:'inline-flex', alignItems:'center', gap:6, ...(id === 'draft' && !on ? {color:T.gray600} : {})}}><StatusMark mark={s.mark} onDark={on}/>{s.label}</span>}; });
  return <>
    <PrimaryTabs items={recordTypeTabs(plural)} active={scope} onSelect={onScope} right={right}/>
    <div data-hof-toolrow="pills" style={{paddingTop:4, borderBottom:`1px solid ${T.border}`}}><SecondaryPills inset="page" items={items} active={status} onSelect={onStatus}/></div>
  </>;
}
/* Views saved before the status tabs: the views that only picked a status go — the filled tabs do
   that now. Without the page's base view left, the first saved view's table settings become it. */
const withoutStatusViews = (ids, base) => (list) => {
  if(!Array.isArray(list)) return list;
  const drop = new Set(ids), kept = list.filter(v => !drop.has(v.id));
  if(kept.length === list.length || kept.some(v => v.id === base.id)) return kept;
  return [{...list[0], id:base.id, name:base.name, filters:{nodes:[]}, isDefault:true, hidden:false}, ...kept];
};

/* The open quote's title switches to another (headerSearch.jsx QuickSwitch, 2026-12-25): by number,
   title, record or recipient — this record's own first, then the newest. `list`: the ones the person may view. */
const quoteSwitcher = (hub, list, open, onPick) => { const same = (q) => q.object === open.object && sameId(q.recordId, open.recordId) ? 0 : 1;
  return switcherOf([...list].sort((a, b) => same(a) - same(b) || String(b.number).localeCompare(String(a.number), undefined, {numeric:true})).map(q => { const r = hubRecord(hub, q.object, q.recordId);
    return {id:q.id, name:q.number, sub:r ? r.name : '', meta:QUOTE_STATUS[quoteStatusOf(q)].label, words:`${q.title || ''} ${(q.recipient || {}).name || ''}`}; }), open.id, 'Quotes', onPick); };

/* ── Tools → Quotes ── every quotation in the workspace. */
const QUOTE_COLUMNS = [
  {key:'number', label:'Quote', width:130}, {key:'title', label:'Title', width:240}, {key:'recordName', label:'Record', width:200}, {key:'objectLabel', label:'Record Type', width:130},
  {key:'recipientName', label:'Recipient', width:180}, {key:'totalText', label:'Total', width:140, money:true}, {key:'statusLabel', label:'Status', width:130},
  {key:'createdText', label:'Created', width:140}, {key:'createdBy', label:'Created By', width:160},
];
function QuotesPage(){
  const hub = useRecordHub();
  const [openId, setOpenId] = React.useState(null);
  const [builder, setBuilder] = React.useState(null);   // {mode:'new'} | {mode:'edit', id}: the creation panel
  const [signing, setSigning] = React.useState(null);
  const [deleting, setDeleting] = React.useState(null);
  const [newService, setNewService] = React.useState(false);   // New service: the Services panel
  const [publishSvc, publishSvcModal] = usePublishTemplate('services', 'Service');
  const [scope, setScope] = React.useState(() => mainRecordType('quotes'));   // the record type (main tabs): the one the person has the most access to, else All
  const [status, setStatus] = React.useState('sent');   // the status (filled tabs): Sent, Signed, Draft, Expired
  // A quote saved from the builder: its status's tab, so it's in the list beside its panel.
  const [follow, setFollow] = React.useState(null);
  const showSaved = (q) => setFollow(q.id);
  React.useEffect(() => { const q = follow && hub.quotes.find(x => x.id === follow); if(q){ setStatus(quoteStatusOf(q)); setFollow(null); } }, [follow, hub.quotes]);
  // Only the quotes they may view: Tools → Quotes → View on the quote's record, a record they may see (2026-12-01).
  const mine = React.useMemo(() => hub.quotes.filter(q => quoteCan(hub, q, 'view')), [hub.quotes, hub.records, hub.visible]);
  const rows = mine.filter(q => (scope === 'all' || q.object === scope) && quoteStatusOf(q) === status).map(q => { const r = hubRecord(hub, q.object, q.recordId); return {...q, recordName:r ? r.name : '—', objectLabel:HUB_NOUN[q.object],
    recipientName:q.recipient.name, total:toDefaultCurrency(quoteTotal(q), quoteCurrency(q)), totalText:fmtMoney(quoteTotal(q), quoteCurrency(q)), statusLabel:QUOTE_STATUS[quoteStatusOf(q)].label, createdText:fmtQuoteDate(q.createdAt)}; });
  const open = mine.find(q => q.id === openId) || null;
  const edit = (qid) => { setOpenId(null); setBuilder({mode:'edit', id:qid}); };
  // Bulk Actions: Delete (as a quote's Delete).
  const quoteBulk = useTableBulkDelete({rows:mine, kept:'quotes', noun:'quote', canDelete:(q) => q.status !== 'signed' && quoteCan(hub, q, 'delete'), skipNote:'already signed or not yours to delete',
    remove:(ids) => { hub.setQuotes(qs => qs.filter(q => !ids.includes(q.id))); if(ids.includes(openId)) setOpenId(null); }, onDone:(n) => hub.toast(`${bulkPlural(n, 'quote')} deleted`)});
  const schema = {
    // An empty status tab while other tabs have quotes: "No sent quotes" (as Accounting's "No paid payment plans").
    emptyTitle: mine.length ? `No ${QUOTE_STATUS[status].label.toLowerCase()} quotes` : undefined,
    properties:QUOTE_COLUMNS, noun:'quote', searchKeys:['number', 'title', 'recordName', 'recipientName'], canCreateProperty:false, bulkActions:quoteBulk.bulkActions,
    filterProps:[{key:'statusLabel', label:'Status', type:'select'}, {key:'objectLabel', label:'Record Type', type:'select'}, {key:'total', label:'Total', type:'number'},
      {key:'createdBy', label:'Created By', type:'select'}],
    selectValues:{statusLabel:['Draft', 'Sent', 'Signed', 'Expired'], objectLabel:['Lead', 'Deal', 'Customer'], createdBy:[...new Set(hub.quotes.map(q => q.createdBy).filter(Boolean))]},
    renderCell:(key, r) => key === 'number' ? <ContactName name={r.number} onOpen={()=>setOpenId(r.id)} style={{fontSize:'inherit', fontWeight:500}}/>
      : key === 'recordName' && r.recordName !== '—' ? <HubRecordLink object={r.object} id={r.recordId} name={r.recordName}/>
      : key === 'statusLabel' ? <QuoteStatusPill status={quoteStatusOf(r)}/> : undefined,
    renderActions:(r) => <RowActionsMenu title="Quote Actions" width={MENU_W} items={[{label:'View Quote', onClick:()=>setOpenId(r.id)}, ...quoteActions(hub, hub.quotes.find(q => q.id === r.id), {onDelete:setDeleting, onEdit:edit, onSign:setSigning})]}/>,
  };
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', position:'relative', overflow:'hidden'}}>
      <ToolStatusHead plural="Quotes" scope={scope} onScope={setScope} statuses={['sent', 'signed', 'draft', 'expired']} map={QUOTE_STATUS} status={status} onStatus={setStatus}
        right={<>
          {templateCan('services', 'create') && <button className="hof-press" onClick={()=>setNewService(true)} style={toolbarButton}><Icon name="services" size={13} color={T.gray600}/> New service</button>}
          {canAddAny('quote') && <NewButton label="New Quote" onClick={()=>{ setOpenId(null); setBuilder({mode:'new'}); }}/>}
        </>}/>
      {/* The status views of before (Drafts, Sent, Signed) are the filled tabs now (withoutStatusViews). */}
      <RecordViewsModule inset="page" place="quotesViews" searchOnly schema={schema} rows={rows} columns={QUOTE_COLUMNS.map(c => c.key)} storeKey="views:qv-all"
        defaultViews={[{id:'qv-all', name:'All Quotes', sort:{key:'number', dir:'desc'}}]}
        adaptSaved={withoutStatusViews(['qv-draft', 'qv-sent', 'qv-signed'], {id:'qv-all', name:'All Quotes'})}
        overlay={newService ? <ServiceFormPanel onCancel={()=>setNewService(false)} onSave={(vals)=>publishSvc(null, (where) => { hub.setServices(ss => [...ss, {...newServiceRecord(vals), ...where}]); setNewService(false); hub.toast('Service published'); })}/>
          : builder ? <QuoteBuilder key={builder.id || 'new'} {...builder} onClose={(saved)=>{ setBuilder(null); if(saved){ setOpenId(saved.id); showSaved(saved); } }}/>
          : open && <PageSidePanel width={PANEL_DOC} title={open.number} switcher={quoteSwitcher(hub, mine, open, setOpenId)}
          onClose={()=>setOpenId(null)} menuItems={quoteActions(hub, open, {onDelete:setDeleting, onEdit:edit, onSign:setSigning})}>
          <div key={open.id} style={{flex:1, overflowY:'auto', padding:'4px 20px 24px'}}><QuoteDocument quote={open}/></div>
        </PageSidePanel>}/>
      {quoteBulk.bulkModal}
      {deleting && <DeleteQuoteModal quote={deleting} onCancel={()=>setDeleting(null)} onDeleted={()=>{ if(openId === deleting.id) setOpenId(null); setDeleting(null); }}/>}
      {publishSvcModal && ReactDOM.createPortal(publishSvcModal, document.body)}
      {signing && <SignQuoteModal quote={signing} onCancel={()=>setSigning(null)} onSigned={()=>setSigning(null)}/>}
    </div>
  );
}

Object.assign(window, {quoteSwitcher, quotePdfBlob, downloadQuotePdf, hasBankDetails, quoteShowsPlan, quotePlanOf, quoteSchedule, BrandedDocument, InstallmentsTable, MarkSignedModal, QuoteSignaturePreview, keepQuoteBrand, quoteBrand, quoteNumber, DeleteQuoteModal, PercentAmountField, quoteSeqFloor, splitAmounts, quoteExpired, quotePastValid, quoteStatusOf, tentativeOk, normalizeDue, readUpload, EvidenceFile, fmtTentative, tentativeDate, installmentAmount, SAMPLE_QUOTES, SAMPLE_QUOTE_TEMPLATES, quoteTemplatesOf, quoteTotals, quoteItemTotal, nextTemplateCode, copyItems, QuoteBuilder, QuoteDocument, RecordQuotesTab, QuoteActivityDetail, QuotesPage, quoteTotal, QUOTE_STATUS, sendQuoteVia, quoteLink, quoteViewRoute, PublicQuotePage, QuoteViewInbox, QuoteExpiryWatch,
  sampleQuoteOf, QuoteServicesFields, QuotePaymentFields, quoteConfigChecks, normalizeQuoteConfig, QUOTE_SECTION, QUOTE_PANEL_W, QUOTE_VAT_RATE});
