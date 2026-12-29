/* HOF Pulse ERP — Quotes: the agreement a client is sent, reads and signs.

   Rebuilt on 2026-12-29 (Mohsin): there are no services. A quote is a web page made from its Quote
   Template's HTML file (quotePages.jsx: its layers, its editor, what the CRM fills in), a payment plan,
   and the client's own electronic signature on the page.

   WHO IT'S FOR. A record of its own (App: `quotes`), on a deal. Which record types quotes are made on is
   a permission, not a rule in the code: Edit Permissions → Records → <record type> → Tools → Quotes →
   Create — on for Deals only to start with (usersTeams.jsx withQuotesOnDeals); the builder offers the
   ones ticked (quoteObjects).

   THE BUILDER (QuoteBuilder), a quote and a template alike:
   (a page over the content area, its steps along its top — activityCards.jsx CreatePageFrame)
     Basics          the deal, then the client's name and email (filled in from it), Valid Until; under a line the
                     quote's number and the consultant, who is whoever is signed in and making it (quotePages.jsx quotePageFill); a template:
                     its name. No quote title or description: a quote goes by its number and its template's
                     name (`title`, set by itself).
     Quote Template  the template and, for whoever may make or edit quote templates (quotePageCan), its page to
                     change, or a page of their own instead: Free Text or Upload HTML (`ownPage`); everyone else only
                     picks a template (required). A template's step is Page, with the same two starts (quotePages.jsx
                     QuotePageStart). Choosing a template brings its payment plan (templatePlanOf) and its switches.
     Payment Plan    the template's, to change: Amount, discount, VAT, the deposit (an amount; % by its switch),
                     the installments and an open schedule, dates "Not decided yet" until chosen; the Total stays
                     in sight at the foot (accounting.jsx PaymentTermsFields `fromSigning`). Its own permission:
                     Records → Payment Plans → Edit on the record; without it the plan is shown as the template
                     has it (QuotePlanReadOnly). A template carries one plan or none; its dates are Days only.
                     A switch turns it off (`noPlan`): no payment plan on the page or the record, no total.
     Signature       a switch for the electronic signature; off (`noSign`): the page is only read. Both switches are
                     for whoever makes the page; on a quote made from a template by anyone else they're the
                     template's, and a step with nothing to do isn't there.
     Preview         the page as the client sees it; Download PDF, Save as Template, Send Quote.
     Save as Draft stands on every step once Basics is filled in; a draft saved before the end is `unfinished`.

   SENDING puts the quote's payment plan on its record's Accounting (accounting.jsx plansOnQuoteSent) and
   emails the client the link (#q~<CRM branch>~<quote>, PublicQuotePage). From then its amounts and dates
   can't be changed: Edit & Clone Quote (sent or signed) makes a new quote from a copy, and sending that
   one updates the same plan (`clonedFrom`, quoteFamily) — what's paid stays.

   SIGNING. The client signs on the page itself; nobody can mark a quote signed for them. The signature
   comes back through the branch's quote inbox (QuoteViewInbox → signQuote): Signed, the plan's
   payments dated and owed from that day. Then the quote's consultant (quoteConsultant), and only them,
   signs the company's side — Sign as Consultant takes them to their card on the page, where they draw or type it as the client does (`consultantSigned`); the quote's status doesn't change.

   WITHOUT A SIGNATURE (`noSign`, 2026-12-29) a quote is Sent and stays so; its payment plan starts the day it's
   first sent (`startedOn`, Mohsin: "When it's sent"): owed and dated from then, as signing does. From then it's
   in effect (quoteInEffect): it doesn't expire and can't be deleted, like a signed one.

   A QUOTE OPENS as a page (QuoteScreen; recordHub.jsx hub.openQuote) from everywhere: Tools → Quotes, a
   record's Quotes tab, its plan in Accounting, its line on the trail.

   Numbers (Q-<year>-<nnnn>) come from a counter that only goes up. Past Valid Until a sent quote is
   Expired: it can't be sent or signed. A signed quote can't be deleted. Download PDF is the page's own
   print layout. The first view is "Quote viewed" on the trail, past its date "Quote expired".

   BEFORE THIS (quotes with no `pageId`): they keep the letterhead they went out on (LetterheadQuote,
   BrandedDocument — shared with Documents), their `items` and `installments`; their amount is what the
   items came to. The sample ones let go of their services (quoteWithoutServices).

   Referral Discount (2026-11-23): a second discount under the Discount, only while the quote's record has a
   referral link (recordHub.jsx hasReferralLink); both come off before VAT.

   Tools → Quotes' head: the record types as tabs, then Sent, Signed, Draft, Expired (ToolStatusHead, shared
   with Invoices and Documents). */

// `mark` (2026-11-27): the status's mark on its tag and its filled tab (shared.jsx StatusMark).
const QUOTE_STATUS = {draft:{label:'Draft', tone:'neutral', mark:'grey'}, sent:{label:'Sent', tone:'info'}, signed:{label:'Signed', tone:'success', mark:'check'}, expired:{label:'Expired', tone:'danger', mark:'red'}};
/* Past its date: a draft or sent quote past its Valid Until date — it can't be sent, signed or
   pulled into Payment Terms, and can be deleted. Worked out from the date, not stored (editing a
   draft's date brings it back). Expired (the status, its tab and tag — 2026-11-27): a SENT quote
   past its date only; a draft past its date stays a Draft. */
// Its payment plan runs: signed, or sent without a signature.
const quoteInEffect = (q) => !!q && (q.status === 'signed' || (!!q.startedOn && !q.noPlan));
const quotePastValid = (q) => !!q && (q.status === 'draft' || q.status === 'sent') && !quoteInEffect(q) && !!q.validUntil && q.validUntil < ymdOf(new Date());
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
/* The Amount that comes to a total (the payments typed in the schedule, 2026-12-29): VAT and the discounts taken back.
   Where no amount in whole cents comes to it, the amount keeps two more decimals (`exact`), shown to the cent. */
const exactAmount = (v) => Math.round((Number(v) || 0) * 10000) / 10000;
const amountForTotal = (q, total) => {
  const per = (d) => (d || {}).type === 'amount' ? 0 : Math.min(Math.max(0, Number((d || {}).value) || 0), 100) / 100, flat = (d) => (d || {}).type === 'amount' ? Math.max(0, Number(d.value) || 0) : 0;
  const keep = 1 - per(q.discount) - per(q.referralDiscount), vat = quoteTotals(q).vatRate; if(!(keep > 0)) return q.subtotal;
  const a = round2((total / (1 + vat / 100) + flat(q.discount) + flat(q.referralDiscount)) / keep), off = (x) => Math.abs(quoteTotals({...q, subtotal:x}).total - total);
  return [a, round2(a - .01), round2(a + .01), exactAmount((total / (1 + vat / 100) + flat(q.discount) + flat(q.referralDiscount)) / keep)].sort((x, y) => off(x) - off(y))[0];
};
function quoteTotals(q){
  const exact = subtotalTyped(q) ? exactAmount(q.subtotal) : quoteServicesTotal(q), subtotal = round2(exact);
  const discount = discountAmount(q.discount, subtotal);
  const referralDiscount = Math.min(discountAmount(q.referralDiscount, subtotal), round2(subtotal - discount));
  const discounted = round2(subtotal - discount - referralDiscount);
  const vatRate = q.vatRate == null ? 0 : Number(q.vatRate) || 0;
  const total = exact === subtotal ? round2(discounted + round2(discounted * vatRate / 100)) : round2((exact - discount - referralDiscount) * (1 + vatRate / 100));
  return {subtotal, exact, discount, referralDiscount, discounted, vatRate, vat:round2(total - discounted), total};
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
const quoteSchedule = (q) => planSchedule(quotePlanOf(q), {id:q.id || 'q', total:quoteTotal(q), locked:rowsWithId(q.paidRows, q.id || 'q'), signedOn: q.status === 'signed' ? q.signedAt : q.startedOn || '', preview:3});
// Its total as text; nothing on one without a payment plan.
const quoteTotalText = (q) => q.noPlan ? '—' : fmtMoney(quoteTotal(q), quoteCurrency(q));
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
// Quotes made before 2026-12-29 hold items with milestones; one from before milestone prices has its price on the first.
const withItemMilestonePrices = (it) => (it.milestones || []).some(m => m.price != null) || !(it.milestones || []).length ? it
  : {...it, milestones:it.milestones.map((m, i) => ({...m, price: i === 0 ? Number(it.price) || 0 : 0}))};

/* ── Quote templates (Settings → Templates → Quote Templates) ── */
const SAMPLE_QUOTE_TERMS = '<ol><li>Fees are payable as set out in the payment terms; work on each stage starts once its installment is received.</li><li>Government, translation and courier fees are not included and are charged at cost.</li><li>Fees for work already performed are non-refundable.</li></ol>';
/* A template carries one payment plan, which a quote made from it starts with (Mohsin, 2026-12-29); none: the quote's is made on
   the quote. The three samples': AED 70,000 for the USA, 30,000 for Australia and Canada (his amounts), plus 5% VAT, half as the
   deposit and two installments, their dates not decided. */
const samplePlan = (amount) => ({subtotal:amount, vatRate:QUOTE_VAT_RATE, currency:'AED', discount:{type:'amount', value:0}, payment:newPaymentPlan({paymentType:'installments', depositBy:'amount', depositPercent:50, count:2, schedule:'custom', rowDates:'own',
  rows:[0, 1].map(() => ({amount:'', invoiceDate:'', dueDate:'', invoiceDay:'', dueDay:''}))})});
const SAMPLE_QUOTE_TEMPLATES = () => [{...samplePlan(70000), id:'qt-1', code:'QT-001', name:'USA EB-2 NIW', pageId:'file:usa-eb2-niw', fileName:'USA Agreement.html', pageEdits:{}, createdBy:'Waleed bin Zaman', createdAt:new Date(2026, 8, 1, 10, 0)},
  {...samplePlan(30000), id:'qt-au', code:'QT-002', name:'Australia Permanent Residency', pageId:'file:australia-pr', fileName:'Australia Agreement.html', pageEdits:{}, createdBy:'Waleed bin Zaman', createdAt:new Date(2026, 11, 29, 10, 0)},
  {...samplePlan(30000), id:'qt-ca', code:'QT-003', name:'Canada Permanent Residency', pageId:'file:canada-pr', fileName:'Canada Agreement.html', pageEdits:{}, createdBy:'Waleed bin Zaman', createdAt:new Date(2026, 11, 29, 10, 0)}];
/* The Australia and Canada templates join a CRM that already keeps its own list, once (app.jsx). */
const withCountryTemplates = (have) => SAMPLE_QUOTE_TEMPLATES().filter(t => /^qt-(au|ca)$/.test(t.id) && !have.some(x => x.id === t.id)).reduce((list, t) => [...list, {...t, code:nextTemplateCode(list)}], have);
// The samples saved before templates carried a plan (the USA one: with the file's own 6,000) take theirs, once (app.jsx).
const withTemplatePlans = (have) => have.map(t => { const s = (!templatePlanOf(t) || (t.id === 'qt-1' && Number(t.subtotal) === 6000)) && SAMPLE_QUOTE_TEMPLATES().find(x => x.id === t.id && x.pageId === t.pageId); return s ? {...t, subtotal:s.subtotal, vatRate:s.vatRate, currency:s.currency, discount:s.discount, payment:s.payment} : t; });
// AED 0 is an amount too (Mohsin: "If it's zero, call it zero"): whoever makes the quote sets it.
const templatePlanOf = (t) => t && !t.noPlan && t.payment && t.subtotal != null && t.subtotal !== '' ? {subtotal:t.subtotal, vatRate:t.vatRate, currency:t.currency, discount:t.discount, payment:t.payment} : null;
const quoteTemplatesOf = (data) => data.quoteTemplates || (SEED ? SAMPLE_QUOTE_TEMPLATES() : []);
const nextTemplateCode = (list, prefix = 'QT') => `${prefix}-${String((list || []).reduce((mx, t) => { const m = /(\d+)$/.exec(t.code || ''); return m ? Math.max(mx, Number(m[1])) : mx; }, 0) + 1).padStart(3, '0')}`;

/* Sample quotes on sample deals: one sent, one a draft. */
const SAMPLE_QUOTES = () => {
  const person = (name) => { const c = SAMPLE_CONTACTS.find(x => x.name === name) || {}; return {name, email:c.email || ''}; };
  const thirds = [{id:'in-1', description:'On signing the agreement', percent:40, due:{type:'days', days:0}}, {id:'in-2', description:'On filing', percent:40, due:{type:'days', days:60}}, {id:'in-3', description:'On the decision', percent:20, due:{type:'days', days:180}}];
  const base = {pageId:'file:usa-eb2-niw', templateId:'qt-1', title:'USA EB-2 NIW', object:'deals', items:[], installments:thirds, discount:{type:'percent', value:0}, vatRate:QUOTE_VAT_RATE, description:''};
  return [
    {...base, id:'q-1', number:'Q-2026-001', recordId:'deal-3', recipient:person('Ahmed Raza'), subtotal:45000, validUntil:'2026-11-06', status:'sent', createdAt:new Date(2026, 8, 7, 11, 20), sentAt:new Date(2026, 8, 7, 11, 40), createdBy:'Asim Ali'},
    {...base, id:'q-3', number:'Q-2026-003', recordId:'deal-6', recipient:person('Zainab Hussain'), subtotal:54000, validUntil:'2026-11-12', status:'draft', createdAt:new Date(2026, 9, 12, 10, 0), createdBy:'Hamza Siddiqui'},
  ];
};
/* The sample quotes made while there were services (app.jsx, as the quotes are read): their amount is what
   the services came to; the US NIW ones take the sample template's page. Anyone's own quotes aren't touched. */
const isSampleQuote = (q) => /^q-([a-z]{1,3})?\d+$/.test(q.id || '');
const quoteWithoutServices = (q) => q.pageId || !(q.items || []).length ? q
  : {...q, items:[], subtotal:quoteTotals(q).subtotal, ...(/\bNIW\b/.test(q.title || '') ? {pageId:'file:usa-eb2-niw', templateId:'qt-1'} : {})};

/* What a person may do to a quote's page: whoever may make or edit quote templates — Compliance, a Super
   Admin, managers — edits it; anyone else who makes quotes sets the payment plan only. */
const quotePageCan = () => templateCan('quoteTemplates', 'create') || templateCan('quoteTemplates', 'edit');
// The record types a quote can be made on (Tools → Quotes → Create), Deals first.
const quoteObjects = () => { const l = hubObjects().filter(o => canAddType(o, 'quote')); return l.includes('deals') ? ['deals', ...l.filter(o => o !== 'deals')] : l; };
// A quote and the ones it was cloned from, newest first: they share one payment plan.
const quoteFamily = (quotes, q) => { const out = [], seen = new Set(); for(let x = q; x && !seen.has(x.id); x = (quotes || []).find(y => y.id === x.clonedFrom)){ seen.add(x.id); out.push(x.id); } return out; };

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
function QuoteDocument(p){ return p.quote.pageId ? <QuotePageView {...p}/> : <LetterheadQuote {...p}/>; }
function LetterheadQuote({quote, flat, brand:given}){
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

        {/* What it listed, made before 2026-12-29: each item, then its milestones. */}
        {(quote.items || []).length > 0 && <div>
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
        </div>}

        {/* The money: subtotal, discount, discounted subtotal, VAT, total. */}
        <div className="pdf-keep" style={{marginLeft:'auto', width:'100%', maxWidth:340}}>
          {sumRow('Subtotal', fmtMoney(t.subtotal, cur))}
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
    return await window.html2pdf().set({margin:[20, 0, 20, 0], image:{type:'jpeg', quality:.92}, html2canvas:{scale:2, useCORS:true, backgroundColor:'#ffffff'},
      jsPDF:{unit:'pt', format:'a4', orientation:'portrait'}, pagebreak:{mode:['css', 'legacy'], avoid:'.pdf-keep'}}).from(host.firstChild).outputPdf('blob');
  } finally { root.unmount(); host.remove(); }
}
const blobDataUrl = (blob) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob); });
// Download PDF: the quotation's PDF, saved as "<number>.pdf".
const saveBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
async function downloadQuotePdf(hub, q){
  try { q.pageId ? await downloadQuotePage(hub, q) : saveBlob(await quotePdfBlob(hub, q), `${q.number}.pdf`); } catch(e){ hub.toast('The PDF could not be made'); }
}
/* A quote from before pages (2026-12-29, Mohsin: "PDF viewer is making more sense") opens as its PDF, as it was sent. */
function OldQuotePdf({quote}){
  const hub = useRecordHub(), [st, setSt] = React.useState({}), what = JSON.stringify(quote);
  React.useEffect(() => { let on = true; setSt({});
    quotePdfBlob(hub, quote).then(blobDataUrl).then(url => on && setSt({url})).catch(() => on && setSt({error:true}));
    return () => { on = false; }; }, [what]);
  return <div style={{maxWidth:DOC_PAGE_W, margin:'24px auto', padding:'0 16px', boxSizing:'border-box'}}>
    {st.error ? <EmptyState compact title="This quote’s PDF could not be made"/> : st.url ? <PdfPages url={st.url}/> : <SkeletonLines lines={6} style={{padding:'8px 2px'}}/>}</div>;
}
/* …and edited or cloned it becomes a page: in the partner branch one with its own services, prices and terms
   (partnerQuotes.jsx); in Migration its country's agreement. Its amounts and payment plan stay as they were. */
const quoteLines = (html) => { const d = new DOMParser().parseFromString(String(html || '').replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n$&'), 'text/html'); return d.body.textContent.split('\n').map(l => l.replace(/^[\s•·–-]+/, '').trim()).filter(Boolean); };
function translatedPage(q, templates){
  if(q.pageId) return null;
  if(CRM_TEMPLATE === 'accounting') return {pageId:stageQuotePage(partnerPageOf(q, quoteLines, (it) => fmtMoney(quoteItemTotal(withItemMilestonePrices(it)), quoteCurrency(q)))), title:q.title || ((q.items || [])[0] || {}).name || 'Quotation', fileName:`${q.number}.html`};
  const words = [q.title, ...(q.items || []).map(i => i.name)].join(' '), id = /\bNIW\b|\bUSA?\b|United States/i.test(words) ? 'file:usa-eb2-niw' : /Australia/i.test(words) ? 'file:australia-pr' : /Canad|Express Entry/i.test(words) ? 'file:canada-pr' : null;
  const t = id && templates.find(x => x.pageId === id);
  return t ? {pageId:t.pageId, pageEdits:t.pageEdits || {}, templateId:t.id, title:t.name, fileName:t.fileName || ''} : null;   // none fits: its template is picked in the builder
}

/* Sending a quote: Sent, its payment plan on the record, and the quote and its email on the record's
   activity — the email with the link the client reads and signs at. A quote from before pages goes with
   its PDF. → a promise, done once sent. */
async function sendQuoteVia(hub, q){
  let pdf = null;
  if(!q.pageId) try { const blob = await quotePdfBlob(hub, q); pdf = {id:`att-${Date.now().toString(36)}`, name:`${q.number}.pdf`, size:blob.size, mime:'application/pdf', dataUrl:await blobDataUrl(blob)}; } catch(e){}
  const sentAt = new Date(), t = quoteTotals(q), cur = quoteCurrency(q), brandId = keepQuoteBrand();
  // Its consultant as they are now: who they are and the number they're connected on stay on the quote.
  const o = quotePageFill(hub, q).owner, consultant = {id:o.id, name:o.name, phone:o.phone};
  // Without a signature its payment plan starts now, once: Send Again doesn't move it.
  const startedOn = q.noSign ? q.startedOn || ymdOf(sentAt) : undefined, sent = {...q, status:'sent', sentAt, startedOn}, rows = q.noPlan ? [] : quotePageRows(sent);
  hub.setQuotes(qs => qs.map(x => x.id === q.id ? {...x, status:'sent', sentAt, brandId, consultant, ...(startedOn ? {startedOn} : {})} : x));
  plansOnQuoteSent(hub, sent);
  hub.add(q.object, q.recordId, {type:'quote', status:'sent', title:`${q.number} · ${q.title}`, quoteId:q.id, total: q.noPlan ? undefined : t.total, source:'you', by:null});
  // A page of its own has no template's name to go by.
  const named = !q.ownPage;
  hub.add(q.object, q.recordId, {type:'email', direction:'sent', status:'sent', to:[q.recipient.email].filter(Boolean), source:'you', by:null, quoteId:q.id, ...(pdf ? {attachments:[pdf]} : {}),
    title:`Your agreement ${q.number}${named ? `: ${q.title}` : ''}`,
    body:`Hi ${emailFirstName(q.recipient.name) || 'there'},\n\nYour ${named ? `${q.title} ` : ''}agreement is ready. ${q.noSign ? 'You can read it here:' : 'Please read it and sign it here:'}\n${quoteLink(q)}${q.noPlan ? '' : `\n\nTotal: ${fmtMoney(t.total, cur)}`}`
      + (!q.noPlan && quoteShowsPlan(q) ? `\n\nPayments:\n` + rows.map((x, i) => `${i + 1}. ${x.name}: ${fmtMoney(x.amount, cur)}${x.when ? `, ${x.when.charAt(0).toLowerCase()}${x.when.slice(1)}` : ''}`).join('\n') + (q.payment && planOngoing(quotePlanOf(q)) ? '\nUntil cancelled' : '') : '')
      + (q.validUntil ? `\n\nIt ${q.noSign ? 'is valid' : 'can be signed'} until ${fmtQuoteDate(q.validUntil)}.` : '') + `\n\nKind regards,\n${CURRENT_USER.name}`});
  hub.toast(`Quote ${q.number} sent`);
}
/* Signed by the client on the page: Signed, its plan dated and owed, "Quote signed" on the trail. */
function signQuote(hub, q, {name, png, width, hash, at}){
  const when = new Date(at || Date.now()), signedAt = ymdOf(when), signature = {name:String(name || q.recipient.name).slice(0, 120), png, width, hash, when:when.toISOString()};
  hub.setQuotes(qs => qs.map(x => x.id === q.id ? {...x, status:'signed', signedAt, signature} : x));
  plansOnQuoteSigned(hub, q, signedAt);
  hub.add(q.object, q.recordId, {type:'quote', status:'signed', title:`${q.number} · ${q.title} signed`, quoteId:q.id, total:quoteTotal(q), source:'client', by:signature.name, at:when});
}

/* ── The builder ── a page over the content area, its steps along its top (activityCards.jsx CreatePageFrame). */
const priceOk = (v) => v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0;
/* What the Payment Plan step checks: an amount, the discount within it (or 100%), the payment terms
   complete for the total (planOk). */
/* The Referral Discount is checked as the Discount is, and the two together stay within the subtotal. */
function quoteConfigChecks(q){
  const totals = quoteTotals(q), d = q.discount || {type:'percent', value:''}, rd = q.referralDiscount || {type:'percent', value:''};
  const within = (x) => x.value === '' || x.value == null || (Number(x.value) >= 0 && (x.type === 'amount' ? Number(x.value) <= totals.subtotal : Number(x.value) <= 100));
  const discountOk = within(d);
  const referralOk = within(rd) && round2(totals.discount + discountAmount(rd, totals.subtotal)) <= totals.subtotal;
  const vatOk = q.vatRate == null || q.vatRate === '' || (Number(q.vatRate) >= 0 && Number(q.vatRate) <= 100);
  const paymentOk = !(totals.total > 0) || planOk(quotePlanOf(q), totals.total);
  return {totals, amountOk:totals.subtotal > 0, discountOk, referralOk, vatOk, paymentOk};
}
// The amount, payment terms and discount as saved; the plan without an amount or currency of its own (the quote's).
const normalizeQuoteConfig = (q) => ({items:[], subtotal:exactAmount(q.subtotal), installments:undefined,
  payment:(({amount, currency, discount, vatRate, ...p}) => p)(normalizePlan(quotePlanOf(q))),
  discount:{type:(q.discount || {}).type || 'percent', value:Number((q.discount || {}).value) || 0}});
const QUOTE_SECTION = {fontSize:11, fontWeight:600, color:T.attioFaint, textTransform:'uppercase', letterSpacing:.4};
const QUOTE_MONEY = {fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'};
const quoteSumRow = (l, v, strong) => <div style={{display:'flex', justifyContent:'space-between', gap:12, padding:'6px 0', fontSize: strong ? 15 : 13, fontWeight: strong ? 700 : 400, color:T.attioText}}><span>{l}</span><span style={QUOTE_MONEY}>{v}</span></div>;

/* Payment Plan — Amount and its currency, discount (`referral`: a Referral Discount too), VAT; then the
   payment terms (PaymentTermsFields). `kept`: the plan a clone changes ({id, signedOn, locked, paid}) — what's
   paid on it stays as it is. */
function QuotePaymentFields({q, set, checks, referral, kept, template}){
  const {totals, discountOk, referralOk} = checks, cur = quoteCurrency(q), k = kept || {}, plan = planWithKept(quotePlanOf(q), totals.total, kept);
  // Another currency restates the amount (and an amount discount) in it.
  const setCurrency = (c) => c && c !== cur && set({currency:c, subtotal: subtotalTyped(q) ? String(convertAmount(q.subtotal, cur, c)) : q.subtotal, discount:discountIn(q.discount, cur, c),
    ...(q.referralDiscount ? {referralDiscount:discountIn(q.referralDiscount, cur, c)} : {})});
  const discountField = (label, key, ok, off) => <DiscountControl label={label} value={q[key]} currency={cur} ok={ok} off={off} onChange={(d)=>set({[key]:d})}/>;
  return (
    <PaymentTermsFields fromSigning dayOnly={template} plan={plan} onChange={(p)=>set({payment:p})} onTotal={(t, p)=>set({payment:p, subtotal:String(amountForTotal(q, t))})} total={totals.total} currency={cur} locked={k.locked} scheduleId={k.id} paid={k.paid}
      amountFields={<>
        <Field label="Amount" wide required={!template}><div style={{display:'grid', gridTemplateColumns:`${PT_W}px ${PT_W}px`, gap:12}}>
          <input value={/\.\d{3,}$/.test(q.subtotal ?? '') ? round2(q.subtotal) : q.subtotal ?? ''} onChange={e=>set({subtotal:e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')})}
            inputMode="decimal" placeholder="0" aria-label="Amount" style={{...fieldInput, height:PT_H, boxSizing:'border-box', textAlign:'right', fontVariantNumeric:'tabular-nums'}}/>
          {k.any ? <div style={{display:'flex', alignItems:'center', fontSize:13, color:T.attioText}}>{cur}</div>
            : <Dropdown required value={cur} options={quoteCurrencyOptions(cur)} controlStyle={{...fieldControl, height:PT_H, boxSizing:'border-box'}} ariaLabel="Currency" onChange={setCurrency}/>}</div></Field>
        {discountField('Discount', 'discount', discountOk, totals.discount)}
        {referral && discountField('Referral Discount', 'referralDiscount', referralOk, totals.referralDiscount)}
        <Field label="VAT" wide><div style={{width:PT_W, display:'flex', alignItems:'center', gap:6, border:`1px solid ${checks.vatOk ? T.borderStrong : T.red}`, borderRadius:8, padding:'0 10px', height:PT_H, boxSizing:'border-box', background:'#fff'}}>
          <input value={q.vatRate ?? ''} onChange={e=>set({vatRate:e.target.value.replace(/[^0-9.]/g, '')})} inputMode="decimal" placeholder="0" aria-label="VAT percentage"
            style={{flex:1, minWidth:0, border:'none', outline:'none', fontSize:13, fontFamily:'inherit', color:T.attioText, background:'transparent', textAlign:'right', fontVariantNumeric:'tabular-nums'}}/>
          <span style={{fontSize:12, color:T.attioMuted, whiteSpace:'nowrap', fontVariantNumeric:'tabular-nums'}}>%{totals.vat > 0 ? ` · ${fmtMoney(totals.vat, cur)}` : ''}</span></div></Field>
      </>}/>
  );
}
/* The plan as it stands, for someone without Payment Plans → Edit on the record: the template's, unchanged. */
function QuotePlanReadOnly({q, checks}){
  const {totals} = checks, cur = quoteCurrency(q), plan = quotePlanOf(q), money = (n) => fmtMoney(n, cur);
  if(!(totals.total > 0)) return <div style={{fontSize:13, color:T.attioMuted}}>This quote template has no payment plan</div>;
  return <div style={{display:'flex', flexDirection:'column', gap:16}}>
    <PlanScheduleTable rows={quoteSchedule(q)} currency={cur} ongoing={planOngoing(plan)} none={NOT_DECIDED}/>
    {(totals.discount > 0 || totals.referralDiscount > 0 || totals.vat > 0) && <div>{quoteSumRow('Amount', money(totals.subtotal))}{totals.discount > 0 && quoteSumRow('Discount', `− ${money(totals.discount)}`)}
      {totals.referralDiscount > 0 && quoteSumRow('Referral Discount', `− ${money(totals.referralDiscount)}`)}{totals.vat > 0 && quoteSumRow(`VAT (${totals.vatRate}%)`, money(totals.vat))}</div>}
  </div>;
}
/* A quote template as the page a client would get, with sample details where a quote has its own; its payment plan is the one it carries. */
const sampleQuoteOf = (t) => ({...t, isTemplate:true, noPlan:!templatePlanOf(t), items:[], installments:undefined, ...(templatePlanOf(t) || {subtotal:0, vatRate:0, discount:undefined, currency:defaultCurrency(), payment:newPaymentPlan()}), number:`Q-${new Date().getFullYear()}-0000`, title:t.title || t.name, object:'deals', recordId:null,
  sampleRecord:{name:'Sample Deal', phone:'+971 50 000 0000'}, recipient:{name:'Sample Client', email:'sample.client@email.com'}, createdAt:new Date(),
  validUntil:ymdOf(new Date(Date.now() + 30 * 86400000)), eSignature:!t.noSign, status:'draft'});
/* The terms of a quote from before payment plans, kept as they were when it becomes a page (Edit, Edit & Clone): the
   first share is the Deposit, each other one an installment with its name, amount and date — invoiced the day before
   it's due. A date that has passed, or one tied to delivery, is Not decided yet. */
const oldSharesPlan = (q) => {
  const list = (q && !q.payment && q.installments) || [], base = quotePlanOf(q);
  if(!list.length) return base;
  const total = quoteTotal(q), today = ymdOf(new Date()), days = (due) => due && due.type === 'days' && due.days !== '' && due.days != null ? Number(due.days) : null, first = days(list[0].due);
  const due = {due:{type:'net', days:first || 0}};
  if(list.length === 1) return {...base, ...due};
  const at = (due) => { const n = days(due), d = due && due.type === 'date' && due.date > today ? due.date : ''; return n != null ? {invoiceDay:Math.max(0, n - 1), dueDay:n, invoiceDate:'', dueDate:''} : d ? {invoiceDate:addDays(d, -1), dueDate:d, invoiceDay:'', dueDay:''} : {invoiceDate:'', dueDate:'', invoiceDay:'', dueDay:''}; };
  return {...base, ...due, schedule:'custom', rowDates:'own', rows:list.slice(1).map(x => ({...(x.description ? {name:x.description} : {}), amount:Math.round(total * (Number(x.percent) || 0)) / 100, ...at(x.due)}))};
};
// A clone starts from the installments as they are on the plan now: their dates may have been edited there (accounting.jsx Edit Payment Plan).
const datesOnPlan = (hub, q) => { const s = planOfQuote(hub, q), p = s && s.quoteId === q.id && (s.revision || 1) > 1 ? s.plan : null; return p && p.paymentType === 'installments' && p.rowDates === 'own' ? {schedule:'custom', rowDates:'own', rows:p.rows} : {}; };
/* `mode` 'new' (`object` / `id`: the record it's for, when started from one) or 'edit' (`id`: the quote — a
   draft in place, a sent or signed one as a clone). `onClose(saved)`: the saved quote, or nothing.
   `template` {initial?, templates, onSave(values)}: the same steps make or edit a quote template. */
function QuoteBuilder({mode, id, object, onClose, onLeave, template}){
  const hub = useRecordHub();
  const isTpl = !!template, tpl0 = isTpl ? template.initial || null : null;
  const existing = mode === 'edit' ? hub.quotes.find(q => q.id === id) : null, cloning = !!existing && existing.status !== 'draft';
  const recordId0 = mode === 'new' && object && id != null ? id : null;
  const [at, setAt] = React.useState('Basics'), [discarding, setDiscarding] = React.useState(null);
  const [target, setTarget] = React.useState(() => existing ? {object:existing.object, id:existing.recordId} : {object:object || quoteObjects()[0] || 'deals', id:recordId0});
  const fixedRecord = !!existing || (mode === 'new' && object && recordId0 != null);
  const person0 = target.id != null ? hubRecordPerson(hub, target.object, target.id) : null;
  const from = existing || tpl0, templates = quoteTemplatesOf(hub.data), asPage = React.useMemo(() => existing ? translatedPage(existing, templates) : null, []);
  const [q, setQ] = React.useState(() => ({name:(tpl0 && tpl0.name) || '', recipient:existing ? {...existing.recipient} : {name:(person0 && person0.name) || '', email:(person0 && person0.email) || '', phone:(person0 && person0.phone) || ''},
    pageId:(from && from.pageId) || null, pageEdits:(from && from.pageEdits) || {}, fileName:(from && from.fileName) || '', templateId:(existing && existing.pageId && existing.templateId) || null, title:(existing && existing.pageId && existing.title) || '', ownPage:!!(existing && existing.ownPage), noPlan:!!(from && from.noPlan), noSign:!!(from && from.noSign),
    ...(asPage || {}), subtotal: from && (existing ? existing.subtotal !== '' && existing.subtotal != null || (existing.items || []).length : templatePlanOf(tpl0)) ? String(quoteTotals(from).exact) : '', payment:openSchedule(from ? {...(existing ? oldSharesPlan(from) : quotePlanOf(from)), ...(cloning ? datesOnPlan(hub, existing) : {}), ...(cloning ? {} : {issue:{type:'signed'}})} : newPaymentPlan({depositBy:'amount'}), from ? quoteTotals(from).total : 0), discount:(from && from.discount) || {type:'amount', value:''}, referralDiscount:existing ? existing.referralDiscount : undefined,
    vatRate:(from && from.vatRate) ?? QUOTE_VAT_RATE, currency:from ? quoteCurrency(from) : defaultCurrency(),
    validUntil: existing && existing.validUntil && (!cloning || existing.validUntil >= ymdOf(new Date())) ? existing.validUntil : isTpl ? '' : ymdOf(new Date(Date.now() + 30 * 86400000))}));
  const set = (p) => setQ(x => ({...x, ...p}));
  // What's typed isn't lost on the way out: Close, Cancel, Escape and another page ask first once something has changed.
  const now = JSON.stringify([q, target]), openedAs = React.useRef(now), touched = React.useRef(false), dirty = touched.current && now !== openedAs.current;
  useLeaveGuard(dirty, (go) => setDiscarding({go}));
  const close = () => dirty ? setDiscarding({}) : onClose();
  const [sending, setSending] = React.useState(false), [replacing, setReplacing] = React.useState(false), [templating, setTemplating] = React.useState(null);
  // A record picked here fills in its person.
  React.useEffect(() => { if(fixedRecord || isTpl) return; const p = target.id != null ? hubRecordPerson(hub, target.object, target.id) : null; set({recipient:{name:(p && p.name) || '', email:(p && p.email) || '', phone:(p && p.phone) || ''}}); }, [target.object, target.id]);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((q.recipient.email || '').trim());
  /* Referral Discount (2026-11-23): offered while the quote's record has a referral link on either
     side (recordHub.jsx hasReferralLink) — never on a template. */
  const referralOn = React.useMemo(() => { const record = !isTpl && target.id != null ? hubRecord(hub, target.object, target.id) : null;
    return !!record && hasReferralLink(hub, target.object, record); }, [hub.records.contacts, hub.records.deals, hub.records.customers, target.object, target.id, isTpl]);
  const referralValue = referralOn && q.referralDiscount ? Number(q.referralDiscount.value) || 0 : 0;
  const checks = quoteConfigChecks(referralOn ? q : {...q, referralDiscount:undefined}), totals = checks.totals;
  // A clone changes the plan its original made: what's paid on it stays (accounting.jsx keptOfPlan).
  const plan = existing ? planOfQuote(hub, existing) : null, kept = plan ? keptOfPlan(plan) : null;
  // The consultant: whoever makes the quote (a draft someone else opens keeps its maker).
  const madeBy = existing && !cloning ? existing.createdBy : CURRENT_USER.name, consultant = isTpl ? {} : quotePageFill(hub, {createdBy:madeBy, status:'draft', object:target.object, recordId:target.id, recipient:q.recipient}).owner;
  const terms = planWithKept(quotePlanOf(q), totals.total, kept), fits = keptFits(terms, totals.total, kept);
  /* A quote: who it's for, its template (its page to change there, for whoever may), the payment plan that came with
     the template, and the whole of it (Mohsin, 2026-12-29). A template: its name, its page and one payment plan (or none). */
  const canPage = isTpl || quotePageCan(), TPL = 'Quote Template', paidOn = !!(kept && kept.any);
  // The payment plan is a permission of its own (Records → Payment Plans → Edit, on this record): without it the template's stands.
  const planRecord = !isTpl && target.id != null ? hubRecord(hub, target.object, target.id) : null, canPlan = isTpl || !planRecord || paymentTermsCan('edit', target.object, planRecord);
  // The payment plan and the signature can each be turned off by whoever makes the page; for anyone else a step turned off isn't there.
  const steps = ['Basics', isTpl ? 'Page' : TPL, ...(canPage || !q.noPlan ? ['Payment Plan'] : []), ...(canPage ? ['Signature'] : []), 'Preview'], step = Math.max(0, steps.indexOf(at)), last = steps.length - 1;
  const hasPage = !!q.pageId && (q.pageId !== QUOTE_TEXT_PAGE || !richIsEmpty((q.pageEdits || {}).body));
  const ok = {Basics: isTpl ? !!q.name.trim() : target.id != null && !!q.recipient.name.trim() && validEmail, Page:hasPage, [TPL]:hasPage,
    Signature:true, 'Payment Plan': q.noPlan || (isTpl && !(Number(q.subtotal) > 0)) || checks.amountOk && checks.discountOk && checks.referralOk && checks.vatOk && checks.paymentOk && fits, Preview:true};
  const allOk = steps.every(s => ok[s]), filled = !!from;
  const draft = () => ({title:q.title || 'Quote', recipient:{name:q.recipient.name.trim(), email:q.recipient.email.trim(), phone:String(q.recipient.phone || '').trim()}, consultant:undefined, templateId:q.templateId, pageId:q.pageId, pageEdits:q.pageEdits, ownPage:q.ownPage || undefined, noPlan:q.noPlan || undefined, noSign:q.noSign || undefined,
    vatRate:Number(q.vatRate) || 0, currency:q.currency, validUntil:q.validUntil, eSignature:!q.noSign, ...normalizeQuoteConfig({...q, payment:terms, ...(q.noPlan ? {subtotal:0, discount:undefined} : {})}), paidRows:isTpl ? undefined : keptRows(terms, kept),
    referralDiscount: referralValue > 0 ? {type:q.referralDiscount.type || 'percent', value:referralValue} : undefined, object:target.object, recordId:target.id});
  const save = (andSend) => {
    keepStagedPage(q.pageId);
    let saved; const d = {...draft(), unfinished:allOk ? undefined : true};   // saved before its last step: it opens in the builder and can't be sent until it's complete
    // On a record whose Tools → Quotes covers it: Create for a new quote (or a clone), Edit for a draft's changes.
    { const need = existing && !cloning ? 'edit' : 'create', rec = (hub.records[d.object] || []).find(r => String(r.id) === String(d.recordId)) || null;
      if(rec && !toolCan(d.object, rec, 'quotes', need)) return hub.toast(`You can't ${need === 'edit' ? 'edit a quote' : 'add a quote'} on this ${(HUB_NOUN[d.object] || 'record').toLowerCase()}`); }
    if(existing && !cloning){ saved = {...existing, ...d}; hub.setQuotes(qs => qs.map(x => x.id === existing.id ? saved : x)); }
    else {
      saved = {...d, id:`q-${Date.now().toString(36)}`, number:quoteNumber(hub.quotes), status:'draft', createdAt:new Date(), createdBy:CURRENT_USER.name, ...(cloning ? {clonedFrom:existing.id} : {})};
      hub.setQuotes(qs => [...qs, saved]);
      hub.add(saved.object, saved.recordId, {type:'quote', status:'draft', title:`${saved.number} · ${saved.title}${cloning ? ` · cloned from ${existing.number}` : ''}`, quoteId:saved.id, total: saved.noPlan ? undefined : quoteTotal(saved), source:'you', by:null});
    }
    if(andSend){ setSending(true); return sendQuoteVia(hub, saved).then(() => onClose(saved)); }
    hub.toast(existing && !cloning ? 'Quote saved' : `Quote ${saved.number} saved as draft`);
    onClose(saved);
  };
  // What a template holds: its page, and its payment plan when it has one (no calendar dates: they'd have passed by the next quote).
  const templatePlan = () => { if(q.noPlan || !String(q.subtotal ?? '').trim()) return {subtotal:undefined, payment:undefined, discount:undefined, vatRate:undefined, currency:undefined};
    const c = normalizeQuoteConfig(q), p = c.payment; return {subtotal:c.subtotal, discount:c.discount, vatRate:Number(q.vatRate) || 0, currency:q.currency,
      payment:{...p, issue:{type:'signed'}, due: (p.due || {}).type === 'date' ? {type:'net', days:0} : p.due, rows:(p.rows || []).map(r => ({...r, invoiceDate:'', dueDate:''}))}}; };
  // A written page made a template: the record's name, email and phone turn back into properties (documents.jsx templateFromDocument).
  const templateEdits = () => q.pageId === QUOTE_TEXT_PAGE && !isTpl && target.id != null ? {...q.pageEdits, body:templateFromDocument(hub, {body:q.pageEdits.body, embeds:{}}, target).body} : q.pageEdits;
  const templateValues = (name) => ({name, pageId:q.pageId, pageEdits:templateEdits(), fileName:q.fileName, noPlan:q.noPlan || undefined, noSign:q.noSign || undefined, title:undefined, description:undefined, terms:undefined, ...templatePlan()});
  // The template chosen: its page and its payment plan (one with none clears the plan the last one brought). A clone of a quote with something paid keeps its own plan.
  // A written template's properties, filled in for the record; again if the record changes while its text is untouched.
  const filled0 = React.useRef(null), textOf = (t) => t.pageId === QUOTE_TEXT_PAGE ? {...(t.pageEdits || {}), body:documentFromTemplate(hub, {body:(t.pageEdits || {}).body || '', embeds:{}}, target.id != null ? target : null).body} : t.pageEdits || {};
  React.useEffect(() => { const f = filled0.current, t = f && f.tid === q.templateId && f.body === (q.pageEdits || {}).body && templates.find(x => x.id === f.tid); if(!t) return;
    const e = textOf(t); filled0.current = {tid:t.id, body:e.body}; set({pageEdits:e}); }, [target.object, target.id]);
  const ownWork = () => q.ownPage && (q.pageId !== QUOTE_TEXT_PAGE || !richIsEmpty(q.pageEdits.body));
  const pickTemplate = (tid) => tid && tid !== q.templateId && ownWork() ? setReplacing({tid}) : useTemplate(tid);
  const useTemplate = (tid) => { const t = templates.find(x => x.id === tid); if(!t || t.id === q.templateId) return;
    const p = templatePlanOf(t), had = templatePlanOf(templates.find(x => x.id === q.templateId));
    const plan = (kept && kept.any) || (existing && !q.pageId) ? {} : p ? {...p, subtotal:String(p.subtotal), payment:openSchedule(quotePlanOf(p), quoteTotals(p).total)}
      : had ? {subtotal:'', discount:{type:'amount', value:''}, vatRate:QUOTE_VAT_RATE, currency:defaultCurrency(), payment:openSchedule(newPaymentPlan({depositBy:'amount'}), 0)} : {};
    const e = textOf(t); filled0.current = t.pageId === QUOTE_TEXT_PAGE ? {tid:t.id, body:e.body} : null;
    set({templateId:t.id, title:t.name, ownPage:false, pageId:t.pageId, pageEdits:e, fileName:t.fileName || '', noPlan:!!t.noPlan && !paidOn, noSign:!!t.noSign, ...plan}); };
  // A page of the quote's own, in place of a template's.
  const ownPage = (p) => set(isTpl ? p : {...p, templateId:null, ownPage:true, title: p.pageId === QUOTE_TEXT_PAGE ? 'Free Text' : 'Uploaded HTML'});
  const [publishQt, publishQtModal] = usePublishTemplate('quoteTemplates', 'Template');
  const saveTemplate = (name) => publishQt(null, (where) => {
    const t = {id:`qt-${Date.now().toString(36)}`, code:nextTemplateCode(templates), ...templateValues(name), createdBy:CURRENT_USER.name, createdAt:new Date(), ...where};
    hub.setData(x => ({...x, quoteTemplates:[...quoteTemplatesOf(x), t]}));
    setTemplating(null); hub.toast(`Template ${t.code} published`);
  });
  const preview = isTpl ? sampleQuoteOf({pageId:q.pageId, pageEdits:q.pageEdits, name:q.name, noPlan:q.noPlan, noSign:q.noSign, ...templatePlan()})
    : {...draft(), number: existing && !cloning ? existing.number : quoteNumber(hub.quotes, true), createdAt:new Date(), createdBy:madeBy, status:'draft'};
  // Only templates with a page that the person may use (Templates → Quote Templates → Use).
  const usable = templates.filter(t => t.pageId && (templateCan('quoteTemplates', 'use', t) || t.id === q.templateId)), objects = quoteObjects();
  const pageStep = at === 'Page' || (at === TPL && canPage), written = q.pageId === QUOTE_TEXT_PAGE;
  const picker = <FormSelect value={usable.some(t => t.id === q.templateId) ? q.templateId : ''} placeholder={q.ownPage ? q.title : usable.length ? 'Select quote template' : 'No quote templates yet'}
    options={usable.map(t => ({value:t.id, label:t.name}))} onChange={pickTemplate}/>;
  const switchRow = (label, on, onChange, disabled) => <div style={{display:'flex', alignItems:'center', gap:10, padding:'4px 0'}}><UtToggle on={on} disabled={disabled} onChange={onChange}/><span style={{fontSize:14, fontWeight:600, color:T.attioText}}>{label}</span></div>;
  const [pdfing, setPdfing] = React.useState(false), pdf = () => { setPdfing(true); downloadQuotePdf(hub, preview).finally(() => setPdfing(false)); };
  // Back to the two starts; asked first once there's something to lose.
  const replacePage = () => written && richIsEmpty(q.pageEdits.body) ? startAgain() : setReplacing({});
  const startAgain = () => set({pageId:null, pageEdits:{}, fileName:'', templateId:null, ownPage:false, title:''});
  const openedOn = object && id != null && !existing ? hubRecord(hub, object, id) : null;
  return (
    <CreatePageFrame title={isTpl ? (tpl0 ? 'Edit Quote Template' : 'Add Quote Template') : cloning ? 'Edit & Clone Quote' : existing ? 'Edit Quote' : 'Add Quote'}
      back={isTpl ? 'Quote Templates' : openedOn ? recordOption(openedOn).label : 'Quotes'} onClose={close} onLeave={onLeave || (()=>onClose())}
      steps={steps.map((st, i) => ({id:st, label:st, done:(i < step || filled) && ok[st], reachable:i <= step || steps.slice(0, i).every(s => ok[s])}))} at={at} onStep={setAt}
      actions={<>
        {/* No Cancel (Mohsin, 2026-12-29): × closes. The way on is always the filled one, last; Back beside it. */}
        {!isTpl && step === last && templateCan('quoteTemplates', 'create') && <StSecondary label="Save as Template" onClick={()=>setTemplating(q.ownPage ? '' : q.title || '')}/>}
        {!isTpl && step === last && <StSecondary label="Download PDF" busy={pdfing} onClick={pdf}/>}
        {!isTpl && <StSecondary label="Save as Draft" disabled={!ok.Basics} onClick={()=>save(false)}/>}
        {step > 0 && <StSecondary label="Back" onClick={()=>setAt(steps[step - 1])}/>}
        {step < last ? <StCta label="Next" disabled={!ok[at]} onClick={()=>setAt(steps[step + 1])}/>
          : isTpl ? <StCta label="Publish Template" disabled={!allOk} onClick={()=>template.onSave(templateValues(q.name.trim()))}/>
          : <StCta label="Send Quote" busy={sending} disabled={!allOk || (!!q.validUntil && q.validUntil < ymdOf(new Date()))} onClick={()=>save(true)}/>}
      </>}>
      <div onPointerDownCapture={()=>{ touched.current = true; }} onKeyDownCapture={()=>{ touched.current = true; }} style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
      {pageStep ? <>
        {at === TPL && <div style={{display:'flex', alignItems:'center', gap:12, padding:'8px 16px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
          <span style={{fontSize:13, color:T.attioText, whiteSpace:'nowrap'}}>Quote Template</span><div style={{width:260}}>{picker}</div></div>}
        <div style={{flex:1, minHeight:0, display:'flex'}}>
          {written ? <QuoteTextEditor key={q.templateId || 'own'} body={q.pageEdits.body} onChange={(body)=>set({pageEdits:{...q.pageEdits, body}})} quote={preview} template={isTpl} target={target} onReplace={replacePage}/>
            : q.pageId ? <QuotePageEditor key={q.pageId + (q.templateId || '')} pageId={q.pageId} edits={q.pageEdits} onChange={(pageEdits)=>set({pageEdits})} quote={isTpl ? null : preview} onReplace={replacePage}/>
            : <QuotePageStart onPage={ownPage}/>}</div></>
        : at === 'Preview' ? <div style={{flex:1, minHeight:0}}><QuotePageView bare quote={preview} brand={orgBrand()} height="100%"/></div>
        : <div style={{flex:1, minHeight:0, overflowY:'auto'}}><div style={{maxWidth:760, margin:'0 auto', padding:'28px 20px', boxSizing:'border-box'}}>
          {at === 'Basics' && (isTpl
            ? stack(<Field label="Template Name" required><input autoFocus value={q.name} onChange={e=>set({name:e.target.value})} placeholder="e.g. USA EB-2 NIW" style={fieldText}/></Field>)
            : stack(<>
              {!fixedRecord && <Field label={objects.length === 1 ? HUB_NOUN[objects[0]] : 'Record'} wide={objects.length > 1} required><RecordPicker value={target} onChange={setTarget} objects={objects} can={(o, r) => toolCan(o, r, 'quotes', 'create')}/></Field>}
              <Field label="Client Name" required><input value={q.recipient.name} onChange={e=>set({recipient:{...q.recipient, name:e.target.value}})} style={fieldText}/></Field>
              <Field label="Client Email" required><input value={q.recipient.email} onChange={e=>set({recipient:{...q.recipient, email:e.target.value}})}
                style={{...fieldText, borderColor: q.recipient.email && !validEmail ? T.red : T.borderStrong}}/></Field>
              <Field label="Valid Until"><DateField value={q.validUntil} onChange={(v)=>set({validUntil:v})} min={ymdOf(new Date())}/></Field>
              {/* Who prepares and signs it: whoever is making it, under a line of its own. */}
              <div style={{borderTop:`1px solid ${T.border}`, margin:'8px 0'}}/>
              <Field label="Quote Number"><div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{preview.number}</div></Field>
              {consultant.name && <Field label="Consultant"><div style={{fontSize:13, color:T.attioText, lineHeight:1.5, overflowWrap:'anywhere'}}>{consultant.name}<div style={{fontSize:12, color:T.attioMuted}}>{[consultant.designation, consultant.email].filter(Boolean).join(' · ')}</div></div></Field>}
            </>))}
          {at === TPL && stack(<Field label="Quote Template" required>{picker}</Field>)}
          {at === 'Signature' && <>{switchRow('Electronic Signature', !q.noSign, (on)=>set({noSign:!on}))}
            {!q.noSign && !isTpl && <div style={{marginTop:12, border:`1px solid ${T.border}`, borderRadius:12, overflow:'hidden'}}>
              {[['Client', q.recipient.name, q.recipient.email], ['Consultant', consultant.name, consultant.email]].map(([who, name, email], i) => <div key={who} style={{display:'grid', gridTemplateColumns:'110px minmax(0,1fr) minmax(0,1fr)', gap:12, alignItems:'center', minHeight:44, padding:'0 16px', borderTop: i ? `1px solid ${T.attioLine}` : 'none', fontSize:13}}>
                <span style={{color:T.attioMuted}}>{who}</span><span style={{fontWeight:500, color:T.attioText, overflowWrap:'anywhere'}}>{name}</span><span style={{color:T.attioMuted, overflowWrap:'anywhere'}}>{email}</span></div>)}</div>}</>}
          {at === 'Payment Plan' && canPage && canPlan && <div style={{paddingBottom: q.noPlan ? 0 : 16}}>{switchRow('Payment Plan', !q.noPlan, (on)=>set({noPlan:!on}), paidOn)}</div>}
          {at === 'Payment Plan' && !canPlan && !q.noPlan && <QuotePlanReadOnly q={preview} checks={checks}/>}
          {at === 'Payment Plan' && !canPlan && q.noPlan && <div style={{fontSize:13, color:T.attioMuted}}>This quote has no payment plan</div>}
          {at === 'Payment Plan' && canPlan && !q.noPlan && <>
            <QuotePaymentFields q={q} set={set} checks={checks} referral={referralOn} kept={kept} template={isTpl}/>
            {!fits && <div style={{fontSize:13, color:'#B54708', paddingTop:12}}>{fmtMoney(kept.received, quoteCurrency(q))} is already paid. The payments left must come to the rest of the total.</div>}
          </>}
        </div></div>}
      {/* The Total, always in sight under the plan (Mohsin: "fixed in the end, and then you can scroll"). */}
      {at === 'Payment Plan' && !q.noPlan && <div style={{flexShrink:0, borderTop:`1px solid ${T.border}`}}><div style={{maxWidth:760, margin:'0 auto', padding:'14px 20px', boxSizing:'border-box', display:'flex', alignItems:'baseline', gap:8, fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'}}>
        <span style={{flex:1, fontSize:14, color:T.attioMuted}}>Total</span><span style={{fontSize:26, fontWeight:600, letterSpacing:-.4, color:T.attioText}}>{fmtMoney(totals.total, quoteCurrency(q))}</span>
        {paymentTypeOf(quotePlanOf(q)) === 'recurring' && <span style={{fontSize:14, color:T.attioMuted}}>a {quotePlanOf(q).frequency === 'yearly' ? 'year' : 'month'}</span>}</div></div>}
      </div>
      {discarding && ReactDOM.createPortal(
        <StModal title="Discard Changes" primary="Discard" danger onCancel={()=>setDiscarding(null)} onSubmit={()=>{ const go = discarding.go; setDiscarding(null); go && onLeave ? onLeave() : onClose(); if(go) go(); }}>
          <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>Changes to this quote{isTpl ? ' template' : ''} haven’t been saved.</div>
        </StModal>, document.body)}
      {replacing && ReactDOM.createPortal(
        <StModal title="Replace Page" primary="Replace Page" onCancel={()=>setReplacing(false)} onSubmit={()=>{ const {tid} = replacing; setReplacing(false); tid ? useTemplate(tid) : startAgain(); }}>
          <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>This page and its changes are taken off the quote{isTpl ? ' template' : ''}.</div>
        </StModal>, document.body)}
      {publishQtModal && ReactDOM.createPortal(publishQtModal, document.body)}
      {templating != null && ReactDOM.createPortal(
        <StModal title="Save as Template" primary="Save as Template" canSubmit={!!templating.trim()} onCancel={()=>setTemplating(null)} onSubmit={()=>saveTemplate(templating.trim())}>
          <div><label style={fieldLabel}>Template Name<Req/></label><input autoFocus value={templating} onChange={e=>setTemplating(e.target.value)} style={fieldInput}/></div>
        </StModal>, document.body)}
    </CreatePageFrame>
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

/* The consultant's signature (Mohsin, 2026-12-29): once the client has signed, the quote's consultant — "Prepared
   by": whoever made the quote — signs the company's side, and only them, signed in as
   themself. Until then the quote reads Signed by Client; to them, Your Signature Needed. */
const QUOTE_AWAITS = {mine:{label:'Your Signature Needed', tone:'warning', mark:'orange'}, client:{label:'Signed by Client', tone:'warning', mark:'orange'}};
const quoteConsultant = (hub, q) => quotePageFill(hub, q).owner.name;
const quoteAwaits = (q) => !!q && !!q.pageId && q.status === 'signed' && !q.consultantSigned;
const quoteAwaitsMe = (hub, q) => quoteAwaits(q) && quoteConsultant(hub, q) === CURRENT_USER.name;
function QuoteStatusTag({quote}){
  const hub = useRecordHub(); if(!quoteAwaits(quote)) return <QuoteStatusPill status={quoteStatusOf(quote)}/>;
  return <StatusTag status={quoteAwaitsMe(hub, quote) ? 'mine' : 'client'} map={QUOTE_AWAITS}/>;
}
/* A quote's actions, wherever it's shown: Sign as Consultant (once the client has signed), Edit Quote (a
   draft) or Edit & Clone Quote (sent or signed), Send, Send Again, Download PDF, Copy Link, Delete (not
   a signed one). */
/* What a person may do with a quote (2026-12-01, the permissions audit — Tools → Quotes checked nothing,
   the record's tab only Edit and Delete): by Tools → Quotes on the record the quote is on, and only on
   a record they may see. View lists and opens it (View Quote, Download PDF, Copy Link); Edit — Edit,
   Edit & Clone, Send, Send Again; Delete — Delete; Create — a
   new one (checked when it's saved). One place: every menu of a quote's actions goes through it. */
const quoteRecordOf = (hub, q) => q && hub ? ((hub.records[q.object] || []).find(r => String(r.id) === String(q.recordId)) || null) : null;
const quoteCan = (hub, q, action) => { if(!q) return false; const r = quoteRecordOf(hub, q);
  return r ? recordSeen(q.object, r.id) && toolCan(q.object, r, 'quotes', action) : toolCan(q.object, null, 'quotes', action); };
function quoteActions(hub, q, handlers){
  return quoteActionsAll(hub, q, handlers).filter(it => /^Delete/.test(it.label) ? quoteCan(hub, q, 'delete') : /^(Edit|Send)/.test(it.label) ? quoteCan(hub, q, 'edit') : true);
}
function quoteActionsAll(hub, q, {onDelete, onEdit, onSign} = {}){
  const expired = quotePastValid(q);
  return [
    ...(quoteAwaitsMe(hub, q) && onSign ? [{label:'Sign as Consultant', onClick:()=>onSign(q)}] : []),
    {label:q.status === 'draft' ? 'Edit Quote' : 'Edit & Clone Quote', onClick:()=>onEdit ? onEdit(q.id) : hub.editQuote(q.id)},
    ...(q.status === 'draft' && !expired && !q.unfinished ? [{label:'Send Quote', onClick:()=>sendQuoteVia(hub, q)}] : []),
    ...(q.status === 'sent' && !expired ? [{label:'Send Again', onClick:()=>sendQuoteVia(hub, q)}] : []),
    ...(!q.unfinished ? [{label:'Download PDF', onClick:()=>{ hub.toast('Preparing the PDF'); return downloadQuotePdf(hub, q); }}] : []),
    // The client's link to view it (the quote's sent email carries it too).
    ...(q.status !== 'draft' ? [{label:'Copy Link', onClick:()=>copyText(quoteLink(q)).then(ok => hub.toast(ok ? 'Quote link copied' : 'Copy failed'))}] : []),
    ...(!quoteInEffect(q) ? [{label:'Delete Quote', danger:true, onClick:()=>onDelete && onDelete(q)}] : []),
  ];
}
// An uploaded file, read (a payment's screenshot; ≤2 MB).
const readUpload = (file, maxBytes = 2 * 1024 * 1024) => new Promise((resolve, reject) => {
  if(!file) return resolve(null);
  if(file.size > maxBytes) return reject(new Error('The file is larger than 2 MB.'));
  const r = new FileReader(); r.onload = () => resolve({name:file.name, size:file.size, type:file.type, dataUrl:r.result}); r.onerror = () => reject(new Error('The file could not be read.')); r.readAsDataURL(file);
});
/* The consultant signs their side of the page as themself, in the page (QuotePageView): drawn or typed, as the client
   signs theirs. The client's side is the client's alone. */
function signAsConsultant(hub, quote, {png, width, hash}){
  if(!quoteAwaitsMe(hub, quote)) return; const name = CURRENT_USER.name;
  hub.setQuotes(qs => qs.map(x => x.id === quote.id ? {...x, consultantSigned:{id:CURRENT_USER.id, name, png, width, hash, at:new Date().toISOString()}} : x));
  hub.add(quote.object, quote.recordId, {type:'quote', status:'countersigned', title:`${quote.number} · ${quote.title} signed by ${name}`, quoteId:quote.id, source:'you', by:null});
  hub.toast(`You signed ${quote.number}`);
}
// An uploaded file (a payment's or refund's evidence): its name and size, or Upload.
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

/* ── A record's Quotes tab ── its quotes, a line each, the tab's whole width; one clicked opens as a page. */
const QUOTE_LINE = {display:'grid', gap:16, alignItems:'center', padding:'0 20px'};
// In a narrow window a line keeps its number, status and total; then the template, then the date come back.
const QUOTE_LINES_CSS = `.hof-quote-lines{container-type:inline-size} .hof-quote-line{grid-template-columns:110px minmax(0,1fr) 110px} .hof-quote-line>[data-at]{display:none}
@container (min-width:600px){.hof-quote-line{grid-template-columns:110px minmax(0,1fr) 180px 110px} .hof-quote-line>[data-at="600"]{display:block}}
@container (min-width:720px){.hof-quote-line{grid-template-columns:120px minmax(0,1fr) 190px 110px 130px} .hof-quote-line>[data-at="720"]{display:block}}`;
function RecordQuotesTab({contact}){
  const hub = useRecordHub(), ra = useRecordAccess();
  const object = ra ? ra.object : 'contacts', record = ra ? ra.record : contact;
  const can = (action) => !ra || toolCan(object, record, 'quotes', action);
  // Listed only with Tools → Quotes → View on this record (2026-12-01).
  const list = !can('view') ? [] : hub.quotes.filter(q => q.object === object && String(q.recordId) === String(record.id)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const cell = {fontSize:13, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', minWidth:0, fontVariantNumeric:'tabular-nums'}, head = {fontSize:12, color:T.attioMuted, whiteSpace:'nowrap'};
  return (
    <div style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
      <div style={{display:'flex', alignItems:'center', gap:10, padding:'12px 20px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
        <span style={{fontSize:13, color:T.attioMuted}}>{plural(list.length, 'quote')}</span>
        <div style={{flex:1}}/>
        {can('create') && <button onClick={()=>hub.newQuote({object, id:record.id})} style={{...btnPrimarySm(), display:'inline-flex', alignItems:'center', gap:6}}><Icon name="plus" size={13} color="#fff"/> Add Quote</button>}
      </div>
      <div className="hof-quote-lines" style={{flex:1, minHeight:0, overflowY:'auto'}}><style>{QUOTE_LINES_CSS}</style>
        {list.length > 0 && <div className="hof-quote-line" style={{...QUOTE_LINE, height:36, background:T.headerBg, borderBottom:`1px solid ${T.attioLine}`}}><span style={head}>Quote</span><span data-at="600" style={head}>Template</span><span style={head}>Status</span><span data-at="720" style={head}>Created</span><span style={{...head, textAlign:'right'}}>Total</span></div>}
        {list.map(q => <div key={q.id} className="hof-quote-line" role="button" tabIndex={0} onClick={()=>hub.openQuote(q.id)} onKeyDown={e=>{ if(e.key === 'Enter') hub.openQuote(q.id); }} style={{...QUOTE_LINE, height:48, borderBottom:`1px solid ${T.attioLine}`, cursor:'pointer'}}>
          <span style={{...cell, fontWeight:500}}>{q.number}</span><span data-at="600" style={cell}>{q.title}</span><span style={{display:'flex'}}><QuoteStatusTag quote={q}/></span>
          <span data-at="720" style={{...cell, color:T.attioMuted}}>{fmtQuoteDate(q.createdAt)}</span><span style={{...cell, textAlign:'right'}}>{quoteTotalText(q)}</span></div>)}
        {!list.length && <EmptyState compact title="No quotes yet"/>}
      </div>
    </div>
  );
}
/* ── A quote, open ── a page over the content area (2026-12-29, Mohsin: not "in a side panel anymore … a big panel
   on top where you can see and take action"): the page its client gets, its actions at the bottom right — the
   one that moves it on filled, the other beside it, the rest under ⋯. Its number switches to another. */
function QuoteScreen({id, sign, onPick, onClose}){
  const hub = useRecordHub(), q = hub.quotes.find(x => x.id === id);
  const [deleting, setDeleting] = React.useState(false), [toSign, setToSign] = React.useState(sign ? 1 : 0), [sending, setSending] = React.useState(null);   // the action under way, by its name
  React.useEffect(() => { if(!q) onClose(); }, [!q]);
  if(!q) return null;
  const r = hubRecord(hub, q.object, q.recordId), all = quoteActions(hub, q, {onDelete:()=>setDeleting(true), onSign:()=>setToSign(n => n + 1)}), of = (re) => all.find(it => re.test(it.label));
  const main = of(/^Sign as/) || of(/^Send/) || of(/^Download/), second = of(/^Edit/), pdf = main && /^Download/.test(main.label) ? null : of(/^Download/), rest = all.filter(it => it !== main && it !== second && it !== pdf), waits = quoteAwaits(q) && !quoteAwaitsMe(hub, q);
  const run = (it) => { const p = it.onClick(); if(p && p.finally){ setSending(it.label); p.finally(() => setSending(null)); } };
  return (
    <CreatePageFrame title={<QuickSwitch strong current={{name:q.number}} {...quoteSwitcher(hub, hub.quotes.filter(x => quoteCan(hub, x, 'view')), q, onPick)}/>} back={r ? r.name : 'Quotes'} onClose={onClose}
      mark={<QuoteStatusTag quote={q}/>}
      actions={<>
        {waits && <span style={{flex:1, fontSize:13, color:T.attioMuted, paddingLeft:4}}>Waiting for {quoteConsultant(hub, q)} to sign</span>}
        {rest.length > 0 && <RowActionsMenu title="Quote Actions" width={MENU_W} items={rest}/>}
        {q.signedCopy && <a href={q.signedCopy.dataUrl} download={q.signedCopy.name} style={{...btnSecondarySm, textDecoration:'none'}}><Icon name="paperclip" size={13} color={T.gray600}/> Signed copy</a>}
        {pdf && <StSecondary label={pdf.label} busy={sending === pdf.label} onClick={()=>run(pdf)}/>}
        {second && <StSecondary label={second.label} onClick={()=>run(second)}/>}
        {main && <StCta label={main.label} busy={sending === main.label} onClick={()=>run(main)}/>}
      </>}>
      {q.pageId ? <div style={{flex:1, minHeight:0}}><QuotePageView bare quote={q} height="100%" side={quoteConsultant(hub, q) === CURRENT_USER.name ? 'consultant' : 'team'} live={quoteAwaitsMe(hub, q)} toSign={toSign}
          onSigned={(m)=>{ setToSign(n => n + 1); signAsConsultant(hub, q, m); }}/></div>
        : <div style={{flex:1, minHeight:0, overflowY:'auto', background:T.headerBg}}><OldQuotePdf quote={q}/></div>}
      {deleting && ReactDOM.createPortal(<DeleteQuoteModal quote={q} onCancel={()=>setDeleting(false)} onDeleted={onClose}/>, document.body)}
    </CreatePageFrame>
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
    // The record it's for and the people it's from, by name (the page has no hub to look them up in).
    const rec = (saved[q.object] || []).find(r => String(r.id) === String(q.recordId));
    // Signed a moment ago, not taken in by the CRM yet: it still opens signed.
    const s = q.status === 'sent' && readQuoteViews(route.crmId).find(v => v.quoteId === q.id && v.signed);
    return {pages:saved.quotePages || {}, q:{...q, ...(rec ? {sampleRecord:rec} : {}), sampleUsers:((saved.settings || {}).users || []).map(u => ({id:u.id, name:u.name, email:u.email, profile:u.profile, signature:u.signature})),
      ...(s ? {status:'signed', signedAt:dayOf(s.at), signature:{...s.signed, when:s.at}} : {})}, brand:{...b, colors:{...DEFAULT_BRAND(), ...(b.colors || {})}}};
  }, []);
  React.useEffect(() => { if(found) writeQuoteViews(route.crmId, [...readQuoteViews(route.crmId), {id:`qv-${Date.now().toString(36)}`, quoteId:route.quoteId, at:new Date().toISOString()}]); }, []);
  const bar = {background:'#fff', border:`1px solid ${T.border}`, borderRadius:12, padding:'14px 16px', fontSize:13, color:T.attioText};
  // The page itself, whole window: the client reads and signs it there.
  if(found && found.q.pageId) return (
    <div style={{height:'100%', display:'flex', flexDirection:'column', background:'#fff'}}>
      {quoteExpired(found.q) && <div style={{padding:'10px 16px', borderBottom:`1px solid ${T.border}`, fontSize:13, color:T.attioText, textAlign:'center', flexShrink:0}}>This agreement expired on {fmtQuoteDate(found.q.validUntil)}. Please ask for a new one.</div>}
      <div style={{flex:1, minHeight:0}}><QuotePageView bare quote={found.q} brand={found.brand} stored={found.pages} height="100%" live={found.q.status === 'sent' && !quoteExpired(found.q)}
        onSigned={(m)=>writeQuoteViews(route.crmId, [...readQuoteViews(route.crmId), {id:`qs-${Date.now().toString(36)}`, quoteId:route.quoteId, at:new Date().toISOString(), signed:{name:m.name, png:m.png, width:m.width, hash:m.hash}}])}/></div>
    </div>);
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
    let ready = false, poll = null;
    const take = () => {
      if(!ready || DB.isStale()) return;
      const pending = readQuoteViews(crmId);
      if(!pending.length) return;
      const hub = live.current, quotes = hub.quotes || [];
      writeQuoteViews(crmId, pending.filter(r => !quotes.some(q => q.id === r.quoteId)));
      const signed = pending.filter(r => r.signed).filter((r, i, l) => l.findIndex(x => x.quoteId === r.quoteId) === i);
      const seen = {};
      pending.filter(r => !r.signed).forEach(r => { const q = quotes.find(x => x.id === r.quoteId);
        if(!q || q.viewedAt || seen[q.id]) return;
        seen[q.id] = r.at;
        hub.add(q.object, q.recordId, {type:'quote', status:'viewed', title:`${q.number} · ${q.title}`, quoteId:q.id, source:'client', by:'', at:new Date(r.at)});
      });
      if(Object.keys(seen).length) hub.setQuotes(qs => qs.map(q => seen[q.id] ? {...q, viewedAt:seen[q.id]} : q));
      signed.forEach(r => { const q = quotes.find(x => x.id === r.quoteId); if(q && q.status === 'sent') signQuote(hub, q, {...r.signed, at:r.at}); });
    };
    /* Not in the first moments: NotificationHost takes what's there then as where it starts, and a client who
       signed while the CRM was closed is news — the consultant has to hear it's their turn. */
    const first = setTimeout(() => { ready = true; take(); if(DB.sqlite) poll = setInterval(take, 4000); }, 5000);
    const onStorage = (e) => { if(e.key === QUOTE_VIEW_INBOX_KEY(crmId)) take(); };
    window.addEventListener('storage', onStorage);
    return () => { clearTimeout(first); window.removeEventListener('storage', onStorage); if(poll) clearInterval(poll); };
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
  {key:'number', label:'Quote', width:130}, {key:'title', label:'Template', width:240}, {key:'recordName', label:'Record', width:200}, {key:'objectLabel', label:'Record Type', width:130},
  {key:'recipientName', label:'Recipient', width:180}, {key:'totalText', label:'Total', width:140, money:true}, {key:'statusLabel', label:'Status', width:200},
  {key:'createdText', label:'Created', width:140}, {key:'createdBy', label:'Created By', width:160},
];
function QuotesPage(){
  const hub = useRecordHub();
  const [deleting, setDeleting] = React.useState(null);
  const [scope, setScope] = React.useState(() => mainRecordType('quotes'));   // the record type (main tabs): the one the person has the most access to, else All
  const [status, setStatus] = React.useState('sent');   // the status (filled tabs): Sent, Signed, Draft, Expired
  // A quote saved from the builder: its status's tab, so it's in the list under its page.
  React.useEffect(() => { const q = hub.quoteSaved && hub.quotes.find(x => x.id === hub.quoteSaved); if(q) setStatus(quoteStatusOf(q)); }, [hub.quoteSaved]);
  // Only the quotes they may view: Tools → Quotes → View on the quote's record, a record they may see (2026-12-01).
  const mine = React.useMemo(() => hub.quotes.filter(q => quoteCan(hub, q, 'view')), [hub.quotes, hub.records, hub.visible]);
  const rows = mine.filter(q => (scope === 'all' || q.object === scope) && quoteStatusOf(q) === status).map(q => { const r = hubRecord(hub, q.object, q.recordId); return {...q, title: q.unfinished && !q.pageId ? '' : q.title, recordName:r ? r.name : '—', objectLabel:HUB_NOUN[q.object],
    recipientName:q.recipient.name, total: q.noPlan ? null : toDefaultCurrency(quoteTotal(q), quoteCurrency(q)), totalText:quoteTotalText(q), statusLabel:QUOTE_STATUS[quoteStatusOf(q)].label, createdText:fmtQuoteDate(q.createdAt)}; });
  // Bulk Actions: Delete (as a quote's Delete).
  const quoteBulk = useTableBulkDelete({rows:mine, kept:'quotes', noun:'quote', canDelete:(q) => !quoteInEffect(q) && quoteCan(hub, q, 'delete'), skipNote:'already signed, with a running payment plan, or not yours to delete',
    remove:(ids) => { hub.setQuotes(qs => qs.filter(q => !ids.includes(q.id))); }, onDone:(n) => hub.toast(`${bulkPlural(n, 'quote')} deleted`)});
  const schema = {
    // An empty status tab while other tabs have quotes: "No sent quotes" (as Accounting's "No paid payment plans").
    emptyTitle: mine.length ? `No ${QUOTE_STATUS[status].label.toLowerCase()} quotes` : undefined,
    properties:QUOTE_COLUMNS, noun:'quote', searchKeys:['number', 'title', 'recordName', 'recipientName'], canCreateProperty:false, bulkActions:quoteBulk.bulkActions,
    filterProps:[{key:'statusLabel', label:'Status', type:'select'}, {key:'objectLabel', label:'Record Type', type:'select'}, {key:'total', label:'Total', type:'number'},
      {key:'createdBy', label:'Created By', type:'select'}],
    selectValues:{statusLabel:['Draft', 'Sent', 'Signed', 'Expired'], objectLabel:['Lead', 'Deal', 'Customer'], createdBy:[...new Set(hub.quotes.map(q => q.createdBy).filter(Boolean))]},
    renderCell:(key, r) => key === 'number' ? <ContactName name={r.number} onOpen={()=>hub.openQuote(r.id)} style={{fontSize:'inherit', fontWeight:500}}/>
      : key === 'recordName' && r.recordName !== '—' ? <HubRecordLink object={r.object} id={r.recordId} name={r.recordName}/>
      : key === 'statusLabel' ? <QuoteStatusTag quote={r}/> : undefined,
    renderActions:(r) => <RowActionsMenu title="Quote Actions" width={MENU_W} items={[{label:'View Quote', onClick:()=>hub.openQuote(r.id)}, ...quoteActions(hub, hub.quotes.find(q => q.id === r.id), {onDelete:setDeleting, onSign:(q)=>hub.openQuote(q.id, {sign:true})})]}/>,
  };
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', position:'relative', overflow:'hidden'}}>
      <ToolStatusHead plural="Quotes" scope={scope} onScope={setScope} statuses={['sent', 'signed', 'draft', 'expired']} map={QUOTE_STATUS} status={status} onStatus={setStatus}
        right={canAddAny('quote') && <NewButton label="New Quote" onClick={()=>hub.newQuote()}/>}/>
      {/* The status views of before (Drafts, Sent, Signed) are the filled tabs now (withoutStatusViews). */}
      <RecordViewsModule inset="page" place="quotesViews" searchOnly schema={schema} rows={rows} columns={QUOTE_COLUMNS.map(c => c.key)} storeKey="views:qv-all"
        defaultViews={[{id:'qv-all', name:'All Quotes', sort:{key:'number', dir:'desc'}}]}
        adaptSaved={withoutStatusViews(['qv-draft', 'qv-sent', 'qv-signed'], {id:'qv-all', name:'All Quotes'})}/>
      {quoteBulk.bulkModal}
      {deleting && <DeleteQuoteModal quote={deleting} onCancel={()=>setDeleting(null)} onDeleted={()=>setDeleting(null)}/>}
    </div>
  );
}

Object.assign(window, {QuoteScreen, quoteInEffect, quoteTotalText, quoteAwaits, quoteAwaitsMe, quoteConsultant, quoteSwitcher, quotePdfBlob, downloadQuotePdf, hasBankDetails, quoteShowsPlan, quotePlanOf, quoteSchedule, BrandedDocument, InstallmentsTable, QuoteSignaturePreview, keepQuoteBrand, quoteBrand, quoteNumber, DeleteQuoteModal, PercentAmountField, quoteSeqFloor, splitAmounts, quoteExpired, quotePastValid, quoteStatusOf, tentativeOk, normalizeDue, readUpload, EvidenceFile, fmtTentative, tentativeDate, installmentAmount, SAMPLE_QUOTES, SAMPLE_QUOTE_TEMPLATES, quoteTemplatesOf, quoteTotals, quoteItemTotal, nextTemplateCode, QuoteBuilder, QuoteDocument, RecordQuotesTab, QuoteActivityDetail, QuotesPage, quoteTotal, QUOTE_STATUS, sendQuoteVia, quoteLink, quoteViewRoute, PublicQuotePage, QuoteViewInbox, QuoteExpiryWatch,
  isSampleQuote, quoteWithoutServices, quoteFamily, quoteObjects, quotePageCan, quotePageRows, signQuote, sampleQuoteOf, withCountryTemplates, withTemplatePlans, QuotePaymentFields, quoteConfigChecks, normalizeQuoteConfig, QUOTE_SECTION, QUOTE_VAT_RATE});
