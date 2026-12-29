/* HOF Pulse ERP — Quote pages (2026-12-29, Mohsin: "one of the biggest changes … in our CRM").

   A quote is a web page: an HTML file uploaded on its Quote Template, its design kept as it is. Here:
   what the file holds as named layers, what the CRM fills in, the page editor, and the page shown.

   THE FILE. Kept once in the CRM store (`quotePages`, by its content: keepQuotePage), whoever uses it
   — a template or a quote holds its `pageId` and only its own changes, `pageEdits`:
     {layers:{<layer id>:{html, color, background, size, weight, italic, underline, href, block, hidden, fill, w, h}}, colors:{<page color>: value},
      added:[{id, after}]}.
   A layer's id is its element's place in the file (`data-lid`), so it never moves. The sample file is
   read from assets/quotes (QUOTE_PAGE_FILES), not stored.

   WHAT THE CRM FILLS IN. The file marks these with `data-erp="…"` (QUOTE_FILLS): the client's name,
   email and phone, the quote's number and dates, the consultant and the
   amounts. A text with no mark can be given one in the
   editor (Fill From). The sample number written in the file is replaced everywhere by the quote's.

   LAYERS (quoteLayers). Sections by the comment above them in the file, their label or their heading;
   texts by their words; what the CRM fills in by what it is ("Client Name"), locked. Plain wrappers
   aren't layers: what's in them moves up.

   PAYMENT PLAN AND SIGNATURE are the CRM's own, one design on every quote (quotePlanHtml, quoteSignHtml): a
   file's own are found and taken out as it comes in (quoteTakeOut); ours are the page's last two sections, under
   its footer: Payment Plan, then Signature. They're no part of a template: the editor and its layers don't have
   them; a template's preview shows the payment plan it carries, a quote's Preview and its page both.

   TEXT AREAS. Add Text Area puts the person's own text under the part picked. It, and any text of the page,
   can be resized by its right and bottom edges — what's under it moves down — but nothing can be moved.

   THE EDITOR (QuotePageEditor). Layers at the left, the page at the right. A click on the page picks
   the layer, a click on a layer shows it on the page; a text is typed in where it stands. Nothing moves:
   the design is the file's. Over the page, the picked layer's Text Size, Bold, Italic, Underline, Numbered
   and Bulleted List, Link, text and background color — on the words selected, else the whole text —, and
   Fill From; with nothing picked, the page's own colors. The page's scripts don't run here.

   FREE TEXT (2026-12-29, Mohsin: "similar to what we have in the documents"). A page needs no file: written on
   the brand's Digital Letterhead with the document editor (QuoteTextEditor). Its `pageId` is QUOTE_TEXT_PAGE, a
   page of the CRM's own, and what's written is `pageEdits.body`; the number, the date and Valid Until stand under
   the logo. A template's text holds fetched properties (Fetch Property), filled in for the deal as a quote is made.

   TURNED OFF. A template or a quote may go without its payment plan (`noPlan`) or its signature (`noSign`): that
   section isn't on the page, nor are the page's links to it.

   THE PAGE (QuotePageView). Its scripts run in a frame of their own with no access to the CRM. In the
   CRM it can't be signed; on the client's link it can (quotes.jsx PublicQuotePage): the signature comes
   back as `onSigned({name, png, width, hash})`. A signed quote opens signed. */

const QUOTE_PAGE_FILES = {'file:usa-eb2-niw':{path:'assets/quotes/usa-eb2-niw.html', name:'USA EB-2 NIW.html'},
  'file:australia-pr':{path:'assets/quotes/australia-pr.html', name:'Australia.html'}, 'file:canada-pr':{path:'assets/quotes/canada-pr.html', name:'Canada.html'}, ...partnerFiles()};   // HOF Partners' (partnerQuotes.jsx)
const QUOTE_FILLS = {
  'recipient.name':'Client Name', 'recipient.email':'Client Email', 'recipient.phone':'Client Phone', 'recipient.initials':'Client Initials',
  number:'Quote Number', sentAt:'Issue Date', validUntil:'Valid Until', 'owner.name':'Consultant Name', 'owner.email':'Consultant Email', 'owner.phone':'Consultant Phone', 'owner.designation':'Consultant Designation',
  'totals.subtotal':'Amount', 'totals.total':'Total', 'installments[0].amount':'First Payment'};
// Filled in as a whole: a list, a table, the signing form.
const QUOTE_FILL_BLOCKS = {};
const QUOTE_MARK_NAMES = {terms:'Terms & Conditions', 'template.contractIntro':'Contract Introduction', 'brand.letterhead':'Company Address', 'brand.letterhead.footer':'Footer Note', 'signing.signatory':'Consultant Signatory'};
const MAX_PAGE_BYTES = 3 * 1024 * 1024;

/* ── The file ── */
let QUOTE_PAGES = null;
const quotePagesOf = () => QUOTE_PAGES || (QUOTE_PAGES = savedSlice('quotePages') || {});
const QUOTE_PAGE_TEXT = new Map(), QUOTE_PAGE_BASE = new Map();
// Free Text: the sheet every written page stands on (freeTextFill puts the letterhead and the text in).
const QUOTE_TEXT_PAGE = 'text';
QUOTE_PAGE_TEXT.set(QUOTE_TEXT_PAGE, '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap"><style>'
  + '*{box-sizing:border-box}html,body{margin:0}body{font-family:"DM Sans",system-ui,sans-serif;font-size:14px;line-height:1.6;color:#141416;background:#fff}.bar{height:4px}.in{max-width:968px;margin:0 auto;padding:0 24px}.head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:16px;padding-top:28px;padding-bottom:22px;border-bottom:1px solid #EDEDEF}'
  + '.head img{display:block;max-height:28px;max-width:220px;object-fit:contain}.no{margin-top:14px;font-size:13px;line-height:1.5;font-variant-numeric:tabular-nums}.no i,.co{color:#6B6B70}.no i{font-style:normal}.co{max-width:320px;text-align:right;font-size:12px;line-height:1.5;overflow-wrap:anywhere}.co b{display:block;font-size:13.5px;font-weight:600;color:#141416}.pre{white-space:pre-line}'
  + '#ftBody{padding-top:28px;padding-bottom:56px;min-height:220px}.foot{padding-top:10px;padding-bottom:18px;border-top:1px solid #EDEDEF;font-size:11.5px;color:#6B6B70;text-align:center}@media(max-width:720px){.co{text-align:left}}@media print{.in{padding-left:48px;padding-right:48px}#ftBody{min-height:0;padding-bottom:28px}}'
  + '</style></head><body><main><div class="bar"></div><header class="in head"></header><div class="in hof-rich" id="ftBody"></div><footer class="in foot"></footer></main></body></html>');
const quotePageId = (html) => { let h = 5381; for(let i = 0; i < html.length; i++) h = (h * 33 + html.charCodeAt(i)) | 0; return `p${(h >>> 0).toString(36)}${html.length.toString(36)}`; };
// A page written but not saved yet (a quote from before pages, being edited): shown from here, kept once its quote is saved (keepStagedPage).
const stageQuotePage = (html) => { const id = quotePageId(html); QUOTE_PAGE_TEXT.set(id, html); return id; };
const keepStagedPage = (id) => { if(id && id !== QUOTE_TEXT_PAGE && !QUOTE_PAGE_FILES[id] && !quotePagesOf()[id] && QUOTE_PAGE_TEXT.has(id)) keepQuotePage(QUOTE_PAGE_TEXT.get(id)); };
function keepQuotePage(html){
  const id = quotePageId(html);
  if(!quotePagesOf()[id]){ QUOTE_PAGES = {...quotePagesOf(), [id]:html}; persistSlice('quotePages', QUOTE_PAGES); }
  return id;
}
// `stored`: another CRM branch's pages (the client's link, where no branch is open).
function loadQuotePage(id, stored){
  if(QUOTE_PAGE_TEXT.has(id)) return Promise.resolve(QUOTE_PAGE_TEXT.get(id));
  const own = (stored || {})[id] || quotePagesOf()[id];
  const got = own ? Promise.resolve(own) : QUOTE_PAGE_FILES[id] ? fetch(QUOTE_PAGE_FILES[id].path).then(r => { if(!r.ok) throw new Error('missing'); return r.text(); }) : Promise.reject(new Error('missing'));
  return got.then(t => { QUOTE_PAGE_TEXT.set(id, t); return t; });
}
// → {base} once read, {error} when the file is gone.
function useQuotePage(id, stored){
  const [st, setSt] = React.useState(() => id && QUOTE_PAGE_TEXT.has(id) ? {base:quotePageBase(id)} : {});
  React.useEffect(() => { if(!id) return; let on = true;
    loadQuotePage(id, stored).then(() => on && setSt({base:quotePageBase(id)})).catch(() => on && setSt({error:true}));
    return () => { on = false; }; }, [id]);
  return st.base && st.base.id !== id ? {} : st;
}
const isHtmlPage = (text) => /<(html|body|section|main|div|table|h1|p)\b/i.test(text || '');

/* ── Payment Plan and Signature ── the CRM's own, one design on every quote (Mohsin, 2026-12-29): black on
   white, whatever the page around them; only its typeface is the page's. `#qpPlan` and `#qpSign` start from the
   browser's own look (`all:revert`), so no style of the file reaches in. */
const QUOTE_OWN_CSS = '#qpPlan,#qpPlan *,#qpSign,#qpSign *{all:revert;box-sizing:border-box;letter-spacing:normal;text-transform:none}#qpPlan [hidden],#qpSign [hidden]{display:none!important}'
  + '#qpPlan,#qpSign{display:block;position:relative;z-index:1;clear:both;width:100%;background:#fff;color:#141416;font-size:16px;line-height:1.5;text-align:left;padding:80px 24px;scroll-margin-top:0}#qpSign{background:#F6F6F7}'
  + '#qpPlan .in,#qpSign .in{display:block;max-width:920px;margin:0 auto}#qpPlan h2,#qpSign h2{margin:0;font-size:34px;line-height:1.15;font-weight:600;letter-spacing:-.02em;color:#141416}'
  + '#qpPlan .top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px 32px;margin:0 0 32px}#qpPlan .total{display:block;text-align:right;font-size:34px;line-height:1.15;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap}'
  + '#qpPlan .box{display:block;border:1px solid #E3E3E6;border-radius:16px;overflow:hidden;background:#fff}#qpPlan .row{display:grid;grid-template-columns:1fr 1fr auto;gap:24px;align-items:center;padding:18px 24px;border-top:1px solid #EDEDEF}#qpPlan .row:first-child{border-top:0}'
  + '#qpPlan .row b{font-weight:500}#qpPlan .row span{color:#6B6B70}#qpPlan .row strong{font-weight:600;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}'
  + '#qpPlan .sums{display:block;margin:20px 0 0 auto;max-width:360px;padding:0 24px 0 0}#qpPlan .sums div{display:flex;justify-content:space-between;gap:24px;padding:5px 0;color:#6B6B70;font-size:15px;font-variant-numeric:tabular-nums}#qpPlan .sums .grand{color:#141416;font-weight:600;border-top:1px solid #E3E3E6;margin-top:6px;padding-top:11px}'
  + '#qpPlan h3,#qpSign h3{margin:0;font-size:15px;line-height:1.4;font-weight:600;color:#141416}#qpPlan .bank{display:block;margin-top:40px}#qpPlan dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px 32px;margin:14px 0 0}#qpPlan dt,#qpSign .cap{display:block;font-size:13px;color:#6B6B70;font-weight:400}#qpPlan dd{margin:2px 0 0;font-weight:500;overflow-wrap:anywhere}'
  + '#qpSign .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px;margin-top:32px;align-items:stretch}#qpSign .two.signing{align-items:start}#qpSign .card{scroll-margin-bottom:24px;display:flex;flex-direction:column;min-width:0;background:#fff;border:1px solid #E3E3E6;border-radius:16px;padding:24px}'
  + '#qpSign h3{font-size:13px;font-weight:400;color:#6B6B70;margin:0 0 2px}#qpSign .ppr{display:none}#qpSign .end{display:block;margin-top:auto}#qpSign .info{margin:4px 0 0;font-size:14px;line-height:1.55;color:#6B6B70;overflow-wrap:anywhere}#qpSign label.cap{margin:18px 0 6px}#qpSign input[type=text]{display:block;width:100%;height:44px;padding:0 14px;border:1px solid #D0D0D5;border-radius:10px;background:#fff;color:#141416;font:inherit;outline-offset:1px}'
  + '#qpSign .padtop{display:flex;align-items:center;justify-content:space-between;margin:18px 0 6px}#qpSign .seg{display:inline-flex;background:#F0F0F2;border-radius:8px;padding:2px}#qpSign .seg button{border:0;background:transparent;font:inherit;font-size:13px;font-weight:500;color:#6B6B70;padding:4px 12px;border-radius:6px;cursor:pointer}#qpSign .seg button[aria-pressed=true]{background:#fff;color:#141416;box-shadow:0 1px 2px rgba(0,0,0,.12)}'
  + '#qpSign .pad{display:block;position:relative;height:168px;border:1px solid #D0D0D5;border-radius:10px;background:#fff;overflow:hidden}#qpSign canvas{display:block;position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none;cursor:crosshair}#qpSign .pad::after{content:"";position:absolute;left:20px;right:20px;bottom:40px;border-top:1px solid #E3E3E6;pointer-events:none}'
  + '#qpSign .clear{border:0;background:none;padding:0;margin:8px 0 0;font:inherit;font-size:13px;color:#141416;text-decoration:underline;text-underline-offset:3px;cursor:pointer}#qpSign .agree{display:flex;gap:10px;align-items:flex-start;margin:18px 0 0;font-size:15px;cursor:pointer}#qpSign .agree input{margin:4px 0 0;width:16px;height:16px;flex:none;accent-color:#141416}'
  + '#qpSign .go{display:block;width:100%;height:48px;margin:18px 0 0;border:0;border-radius:12px;background:#141416;color:#fff;font:inherit;font-weight:600;cursor:pointer}#qpSign .err{display:block;margin:10px 0 0;font-size:14px;color:#B42318}#qpSign .err:empty{display:none}'
  + '#qpSign .line{display:flex;align-items:flex-end;justify-content:center;height:104px;margin:18px 0 14px;padding:0 0 10px;border-bottom:1px solid #D0D0D5}#qpSign .line img{display:block;max-width:100%;max-height:92px;width:auto;height:auto}#qpSign .line em{font:400 40px/1.1 "Mrs Saint Delafield","Snell Roundhand","Savoye LET",cursive;color:#1c28b4}#qpSign .who{display:block;font-size:17px;line-height:1.4;font-weight:600;overflow-wrap:anywhere}'
  + '@media(max-width:720px){#qpPlan,#qpSign{padding:56px 20px}#qpPlan .total{text-align:left}#qpPlan .row{grid-template-columns:1fr auto;gap:2px 16px;padding:16px 20px}#qpPlan .row span{grid-column:1;grid-row:2}#qpPlan .row strong{grid-row:1 / span 2;grid-column:2}#qpSign .two{grid-template-columns:minmax(0,1fr)}#qpSign .card{padding:20px}}'
  + '@media print{#qpPlan,#qpSign{padding:10mm 0;background:#fff;font-size:10pt}#qpPlan h2,#qpSign h2,#qpPlan .total{font-size:22pt}#qpPlan .row,#qpPlan .sums,#qpPlan .bank,#qpSign .in{break-inside:avoid}#qpPlan .row{padding:3.5mm 5mm}#qpSign .two{grid-template-columns:1fr 1fr;gap:6mm;margin-top:6mm}#qpSign form,#qpSign .scr{display:none!important}#qpSign .ppr{display:inline!important}#qpSign h3.ppr{display:block!important}#qpSign .paper{display:block!important;margin-top:auto}}';
const qpEsc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
/* `q`: the quote; none (a template): sample payments. */
function quotePlanHtml(q, brand){
  const t = q ? quoteTotals(q) : {subtotal:10000, discount:0, referralDiscount:0, vatRate:5, vat:500, total:10500}, cur = q ? quoteCurrency(q) : defaultCurrency(), m = (n) => qpEsc(qpMoney(n, cur));
  const rows = q ? quotePageRows(q) : [{name:'Deposit', when:'Upon signing', amount:4500}, {name:'Installment 1', when:'30 days after signing', amount:3000}, {name:'Installment 2', when:'60 days after signing', amount:3000}];
  // A subscription is one line, not one a month.
  const p = q && q.payment ? quotePlanOf(q) : {}, sub = p.paymentType === 'recurring', yearly = p.frequency === 'yearly', unit = p.duration === 'months' ? 'month' : 'year', n = Number(p.count) || 0;
  const lines = sub ? [{name: yearly ? 'Yearly payment' : 'Monthly payment', when:`${q.noSign ? 'On the issue date' : 'Upon signing'}, then every ${yearly ? 'year' : 'month'}${planOngoing(p) ? ' until cancelled' : n ? ` for ${n} ${unit}${n === 1 ? '' : 's'}` : ''}`, amount:t.total}] : rows;
  const off = (d) => d && d.type !== 'amount' ? ` (${Number(d.value)}%)` : '', line = (l, v, c = '') => `<div class="${c}"><i style="font-style:normal">${qpEsc(l)}</i><i style="font-style:normal">${v}</i></div>`, bank = quoteBankRows(brand);
  const more = t.discount > 0 || t.referralDiscount > 0 || t.vat > 0;
  return `<div class="in"><div class="top"><h2>Payment Plan</h2><div class="total">${m(t.total)}</div></div>`
    + `<div class="box">${lines.map(x => `<div class="row"><b>${qpEsc(x.name)}</b><span>${qpEsc(x.when)}</span><strong>${m(x.amount)}</strong></div>`).join('')}</div>`
    + (more ? `<div class="sums">${line('Amount', m(t.subtotal))}${t.discount > 0 ? line(`Discount${off(q.discount)}`, `− ${m(t.discount)}`) : ''}${t.referralDiscount > 0 ? line(`Referral Discount${off(q.referralDiscount)}`, `− ${m(t.referralDiscount)}`) : ''}${t.vat > 0 ? line(`VAT (${t.vatRate}%)`, m(t.vat)) : ''}${line('Total', m(t.total), 'grand')}</div>` : '')
    + (bank.length ? `<div class="bank"><h3>Bank Details</h3><dl>${bank.map(([l, v]) => `<div><dt>${qpEsc(l)}</dt><dd>${qpEsc(v)}</dd></div>`).join('')}</dl></div>` : '') + '</div>';
}
/* The Signature section (2026-12-29, Mohsin): two cards, the client's and the consultant's, each with who they are. Your own
   is "Your Signature" with your name (`side`: 'client' on their link and in previews, 'consultant' for the quote's
   consultant in the CRM, 'team' for everyone else and on paper); the other one is the client by name, or Consultant and
   their name. The form — Draw or Type — stands in the card of whoever signs now: the client, then the consultant. */
function quoteSignHtml(q, who, side = 'client'){
  const o = who ? who.owner : {}, own = q && q.consultantSigned, signed = !!q && q.status === 'signed', sig = (q && q.signature) || {};
  const client = {name:(signed && sig.name) || (who ? who.name : 'Client Name'), info:who ? [who.email, who.phone] : [], done:signed && {name:sig.name || who.name, png:sig.png, when:sig.when || `${dayOf(q.signedAt)}T09:00:00`}, form: side === 'client' && !signed};
  const consultant = {name:own ? own.name : who ? o.name : 'Consultant Name', info:[o.designation, o.email, o.phone], done:own && {name:own.name, png:own.png, when:own.at}, form: side === 'consultant' && signed && !own};
  const info = (l) => { const x = l.filter(Boolean); return x.length ? `<p class="info">${x.map(qpEsc).join('<br>')}</p>` : ''; };
  const line = (d) => `<div class="line">${!d ? '' : d.png ? `<img src="${qpEsc(d.png)}" alt="Signature of ${qpEsc(d.name)}">` : `<em>${qpEsc(d.name)}</em>`}</div><span class="cap">${d ? qpEsc(qpDate(d.when)) : '<span class="scr">Not signed yet</span><span class="ppr">Date</span>'}</span>`;
  const form = (p, agree) => `<form data-qp-sign novalidate>${agree ? '<label class="cap" for="qpName">Full name</label>' : ''}<input id="qpName" type="${agree ? 'text' : 'hidden'}" autocomplete="name" value="${qpEsc(p.name)}">`
    + '<div class="padtop"><span class="cap">Signature</span><span class="seg"><button type="button" data-mode="draw" aria-pressed="true">Draw</button><button type="button" data-mode="type" aria-pressed="false">Type</button></span></div>'
    + '<div class="pad"><canvas id="qpInk" aria-label="Draw your signature here"></canvas></div><button type="button" class="clear" id="qpClear">Clear</button>'
    + (agree ? '<label class="agree"><input type="checkbox" id="qpAgree"><span>I have read this agreement, I understand it, and I accept it.</span></label>' : '') + `<p class="err" id="qpErr" role="alert"></p><button type="submit" class="go">Sign</button></form><div class="paper" hidden>${line(null)}</div>`;
  const card = (p, mine, title) => `<div class="card"${p.form ? ' data-qp-mine' : ''}>${mine ? `<h3 class="scr">Your Signature</h3>${title ? `<h3 class="ppr">${title}</h3>` : ''}` : title ? `<h3>${title}</h3>` : ''}<span class="who">${qpEsc(p.name)}</span>${info(p.info)}${p.form ? form(p, p === client) : `<div class="end">${line(p.done)}</div>`}</div>`;
  return `<div class="in"><h2>Signature</h2><div class="two${client.form || consultant.form ? ' signing' : ''}">${card(client, side === 'client', '')}${card(consultant, side === 'consultant', 'Consultant')}</div></div>`;
}
// The signing form's own script. `__qpLive`: where signing counts — the client's link, and the CRM for the consultant whose turn it is.
const QUOTE_OWN_SCRIPT = `(function(){var s=document.getElementById('qpSign'),f=s&&s.querySelector('[data-qp-sign]');if(!f)return;var $=function(i){return document.getElementById(i)},c=$('qpInk'),x=c.getContext('2d'),name=$('qpName'),lines=[],line=null,mode='draw',k=2;
  function size(){var r=c.getBoundingClientRect();if(!r.width)return;c.width=r.width*k;c.height=r.height*k;paint()}
  function paint(){var w=c.width/k,h=c.height/k;x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,w,h);x.strokeStyle=x.fillStyle='#1c28b4';x.lineWidth=2.2;x.lineCap=x.lineJoin='round';
    if(mode==='type'){var t=name.value.trim(),p=64,face='"Mrs Saint Delafield","Snell Roundhand","Savoye LET",cursive';x.font=p+'px '+face;var n=x.measureText(t).width;if(n>w-48){p=p*(w-48)/n;x.font=p+'px '+face}x.textAlign='center';x.textBaseline='alphabetic';x.fillText(t,w/2,h-48);return}
    lines.forEach(function(l){x.beginPath();x.moveTo(l[0][0]*w,l[0][1]*h);l.forEach(function(p){x.lineTo(p[0]*w,p[1]*h)});x.stroke()})}
  function at(e){var r=c.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]}
  c.addEventListener('pointerdown',function(e){if(mode!=='draw')return;c.setPointerCapture(e.pointerId);line=[at(e)];lines.push(line);e.preventDefault()});
  c.addEventListener('pointermove',function(e){if(line){line.push(at(e));paint()}});['pointerup','pointercancel'].forEach(function(t){c.addEventListener(t,function(){line=null})});
  $('qpClear').addEventListener('click',function(){lines=[];paint()});name.addEventListener('input',paint);
  [].forEach.call(f.querySelectorAll('[data-mode]'),function(b){b.addEventListener('click',function(){mode=b.getAttribute('data-mode');[].forEach.call(f.querySelectorAll('[data-mode]'),function(o){o.setAttribute('aria-pressed',String(o===b))});$('qpClear').hidden=mode!=='draw';paint()})});
  new ResizeObserver(size).observe(c);size();if(document.fonts)document.fonts.ready.then(paint);
  function trim(){var w=c.width,h=c.height,d=x.getImageData(0,0,w,h).data,a=w,b=h,e=0,g=0;for(var i=0;i<h;i+=2)for(var j=0;j<w;j+=2)if(d[(i*w+j)*4+3]){if(j<a)a=j;if(j>e)e=j;if(i<b)b=i;if(i>g)g=i}
    var o=document.createElement('canvas'),m=12;o.width=Math.max(1,e-a+m*2);o.height=Math.max(1,g-b+m*2);o.getContext('2d').drawImage(c,a-m,b-m,o.width,o.height,0,0,o.width,o.height);return{png:o.toDataURL('image/png'),width:Math.round(o.width/k)}}
  function done(v){var k=f.parentNode,p=k.querySelector('.paper'),i=document.createElement('img');i.src=v.png;i.alt='Signature of '+v.name;p.querySelector('.line').appendChild(i);p.querySelector('.cap').textContent=new Date(v.when).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});k.querySelector('.who').textContent=v.name;p.className='end';p.hidden=false;f.remove();s.querySelector('.two').className='two'}
  function hash(t){return window.crypto&&crypto.subtle?crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)).then(function(h){return[].map.call(new Uint8Array(h),function(v){return v.toString(16).padStart(2,'0')}).join('')}).catch(function(){return''}):Promise.resolve('')}
  f.addEventListener('submit',function(e){e.preventDefault();if(!window.__qpLive)return;var n=name.value.trim(),m=!n?'Enter your full name.':mode==='draw'&&!lines.some(function(l){return l.length>2})?'Draw your signature.':$('qpAgree')&&!$('qpAgree').checked?'Tick the box to accept.':'';$('qpErr').textContent=m;if(m)return;
    var v=trim();v.name=n;v.when=new Date().toISOString();hash((document.body.innerText+n+v.when).replace(/\\s+/g,' ')).then(function(h){done(v);parent.postMessage({quotePage:1,type:'signed',name:n,png:v.png,width:v.width,hash:h},'*')})});})();`;

/* ── A file's own payment plan and signature ── taken out as the file comes in (Mohsin: "our engine will
   automatically remove the payment plan and e-signature part"), ours standing where they stood. Found by the
   file's marks (`data-erp`), else by what they are: a part under a heading about payments that lists
   amounts; one about signing, or with somewhere to sign. A clause of a contract is neither: numbered
   headings are left alone. The file's own script may still look for what was taken out, so with one it stays
   in the page, never shown; else it's gone. */
const QP_MONEY = /(?:[A-Z]{3}|[$€£₹])\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:AED|USD|EUR|GBP|SAR|QAR|CAD|AUD|PKR|INR)\b/g;
const QP_PLAN_HEAD = /\b(payments?|instal+ments?|pric(?:e|es|ing)|estimate|fees?|costs?|investment|invoice)\b/i, QP_SIGN_HEAD = /\b(signatures?|e-?sign(?:ature)?|sign here|acceptance|accepted by|signed by|authori[sz]ation|signatories)\b/i;
// Named as a plan outright: one amount, or a table or list with figures, is enough.
const QP_PLAN_SURE = /\bpayments?\s+(?:plan|schedule|structure|breakdown|milestones|options?)\b|\binstal+ments?\b|\bschedule of (?:payments?|fees)\b/i;
function quoteOwnParts(doc){
  const all = qpText(doc.body).length || 1, marked = (keys) => [...doc.querySelectorAll('[data-erp]')].filter(e => keys.some(k => e.getAttribute('data-erp').startsWith(k)));
  const around = (els) => { if(!els.length) return null; let e = els[0]; while(e && !els.every(x => e.contains(x))) e = e.parentElement; return e; };
  const small = (e) => !!e && !/^(BODY|MAIN|HTML)$/.test(e.tagName) && qpText(e).length < all * .6;
  const section = (e, other) => { const s = e && e.closest('section,article'); return small(s) && !(other && s.contains(other)) ? s : small(e) ? e : null; };
  const pay = marked(['installments[]', 'totals']).filter(e => ['installments[]', 'totals'].includes(e.getAttribute('data-erp'))), field = marked(['signing.signers'])[0], sign0 = field && (field.closest('form') || field), plan0 = around(pay);
  const plan = plan0 && (section(plan0, sign0) ? [section(plan0, sign0)] : pay), sign = sign0 && section(sign0, plan0) ? [section(sign0, plan0)] : sign0 ? [sign0] : null;
  // Under a heading, without marks: the smallest box that heading opens, else what follows it up to the next one.
  const heads = [...doc.body.querySelectorAll('h1,h2,h3,h4')], rank = (h) => Number(h.tagName[1]);
  const part = (h) => { let e = h; while(e.parentElement && small(e.parentElement) && [...e.parentElement.querySelectorAll('h1,h2,h3,h4')].every(x => x === h || rank(x) > rank(h))) e = e.parentElement;
    if(e !== h) return [e]; const out = [h]; for(let n = h.nextElementSibling; n && !(/^H[1-4]$/.test(n.tagName) && rank(n) <= rank(h)) && !/^(SCRIPT|STYLE|FOOTER)$/.test(n.tagName) && !(n.querySelector('h1,h2,h3,h4') && [...n.querySelectorAll('h1,h2,h3,h4')].some(x => rank(x) <= rank(h))); n = n.nextElementSibling) out.push(n); return out; };
  const words = (els) => els.map(qpText).join(' '), clause = (h) => /^\s*(?:\d+[.)]?|clause|article|section)\s/i.test(qpText(h)) || !!h.closest('nav,header.bar,ol');
  const find = (test, holds) => { const got = []; heads.forEach(h => { if(clause(h) || !test.test(qpText(h)) || got.some(e => e.contains(h))) return; const els = part(h); if(words(els).length < all * .6 && holds(els, h)) got.push(...els); }); return got.length ? got : null; };
  return {plan: plan || find(QP_PLAN_HEAD, (els, h) => { const n = (words(els).match(QP_MONEY) || []).length; return n >= 2 || (QP_PLAN_SURE.test(qpText(h)) && (n > 0 || els.some(e => (e.matches('table,ul,dl') || e.querySelector('table,ul,dl')) && /\d{3}/.test(qpText(e))))); }) || [],
    sign: sign || find(QP_SIGN_HEAD, els => { const t = words(els); return t.length < 2400 && (els.some(e => e.matches('form,canvas') || e.querySelector('canvas,input,form')) || /_{4,}|\bsign(?:ed|ature)?\b|\bdate\b/i.test(t)); }) || []};
}
function quoteTakeOut(doc){
  const {plan, sign} = quoteOwnParts(doc), scripts = [...doc.querySelectorAll('script')].some(x => x.textContent.trim() && !/json/i.test(x.type || ''));
  const ours = (id, name) => { const x = doc.createElement('section'); x.id = id; x.setAttribute('aria-label', name); x.setAttribute('data-lid', id);
    // Last on the page, but before its closing scripts: they look for the parts their links go to.
    let at = doc.body.lastElementChild; while(at && /^(SCRIPT|STYLE|TEMPLATE)$/.test(at.tagName)) at = at.previousElementSibling;
    at ? at.after(x) : doc.body.prepend(x); return x; };
  // Always the last two, under the page's own footer: Payment Plan, then Signature (Mohsin, 2026-12-29).
  const p = ours('qpPlan', 'Payment Plan'), g = ours('qpSign', 'Signature');
  [[p, plan], [g, sign]].forEach(([own, els]) => els.forEach(e => { if(!e.isConnected) return; e.setAttribute('data-qp-old', own.id); }));
  quoteAnchors(doc);
  doc.querySelectorAll('[data-qp-old]').forEach(e => { if(!scripts) return e.remove(); e.style.setProperty('display', 'none', 'important'); e.setAttribute('aria-hidden', 'true'); [e, ...e.querySelectorAll('[data-erp]')].forEach(x => x.removeAttribute('data-erp')); });
  const st = doc.createElement('style'); st.textContent = QUOTE_OWN_CSS; doc.head.appendChild(st);
}
// A link to something taken out ("Review and sign") goes to ours.
const quoteAnchors = (doc) => doc.querySelectorAll('a[href^="#"]').forEach(a => { const id = decodeURIComponent(a.getAttribute('href').slice(1)), to = id && doc.getElementById(id), old = to && to.closest('[data-qp-old]'); if(old) a.setAttribute('href', `#${old.getAttribute('data-qp-old')}`); });

/* The file read once: its elements numbered, what's missing added, the sample number found, its layers and colors. */
function quotePageBase(id){
  if(QUOTE_PAGE_BASE.has(id)) return QUOTE_PAGE_BASE.get(id);
  const doc = new DOMParser().parseFromString(QUOTE_PAGE_TEXT.get(id), 'text/html');
  const no = doc.querySelector('[data-erp="number"]'), sampleNo = no ? no.textContent.trim() : '';
  doc.body.querySelectorAll('*').forEach((el, i) => el.setAttribute('data-lid', String(i)));   // the file's own places first, so a change kept earlier stays on its text
  quoteTakeOut(doc);
  const base = {id, doc, sampleNo, layers:quoteLayers(doc), colors:quotePageColors(doc)};
  QUOTE_PAGE_BASE.set(id, base);
  return base;
}

/* ── Layers ── */
const QP_INLINE = new Set(['A', 'B', 'STRONG', 'EM', 'I', 'U', 'SPAN', 'SMALL', 'BR', 'WBR', 'SVG', 'SUP', 'SUB', 'CODE', 'MARK', 'TIME', 'ABBR', 'IMG']);
const QP_TEXT = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'A', 'BUTTON', 'SPAN', 'DT', 'DD', 'TD', 'TH', 'LABEL', 'SUMMARY', 'FIGCAPTION', 'BLOCKQUOTE', 'ADDRESS', 'STRONG', 'SMALL', 'B', 'EM', 'CITE', 'DIV', 'CAPTION', 'LEGEND']);
const QP_SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'BR', 'WBR', 'CANVAS', 'OUTPUT', 'IFRAME', 'OBJECT', 'SELECT', 'TEXTAREA', 'LINK', 'META']);
const qpWords = (s) => String(s || '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
const qpTitle = (s) => { const t = qpWords(s); return t.charAt(0).toUpperCase() + t.slice(1); };
const qpCut = (s, n = 44) => s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
// An element's words, a space between its pieces ("1 Recitals").
const qpText = (el) => { const out = []; const go = (n) => { n.childNodes.forEach(c => { if(c.nodeType === 3) out.push(c.data); else if(c.nodeType === 1 && !QP_SKIP.has(c.tagName) && c.tagName !== 'svg') go(c); }); }; go(el); return out.map(x => x.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1'); };
const qpComment = (el) => { let p = el.previousSibling; while(p && p.nodeType === 3 && !p.data.trim()) p = p.previousSibling;
  if(!p || p.nodeType !== 8) return ''; const t = p.data.replace(/[=*#~\-–—]{2,}/g, ' ').replace(/\s+/g, ' ').trim(); return t && t.length <= 36 && !/[:;<>{}]/.test(t) ? qpTitle(t) : ''; };
const qpHeading = (el) => [...el.children].find(c => /^H[1-6]$/.test(c.tagName)) || null;
function quoteLayers(doc){
  const ours = ['qpPlan', 'qpSign'].map(id => doc.getElementById(id));   // no part of a template: added to each quote
  const used = new Set();   // headings that already name the section they open
  const node = (el, type, name, children = [], fill) => ({id:el.getAttribute('data-lid'), type, name:name || 'Group', children, ...(fill ? {fill} : {})});
  const inside = (el) => [...el.children].flatMap(walk);
  const fillsIn = (el) => [...el.querySelectorAll('[data-erp]')].filter(x => QUOTE_FILLS[x.getAttribute('data-erp')] || QUOTE_FILL_BLOCKS[x.getAttribute('data-erp')]).map(x => node(x, 'fill', QUOTE_FILLS[x.getAttribute('data-erp')] || QUOTE_FILL_BLOCKS[x.getAttribute('data-erp')], [], x.getAttribute('data-erp')));
  const filled = (el, key) => !!key && (!!QUOTE_FILL_BLOCKS[key] || (!!QUOTE_FILLS[key] && !(key === 'owner.email' && !/@/.test(el.textContent))));
  function walk(el){
    const tag = el.tagName; if(QP_SKIP.has(tag)) return [];
    if(ours.includes(el) || el.hasAttribute('data-qp-old')) return [];
    if(tag === 'svg' || tag === 'SVG') return [];
    const key = el.getAttribute('data-erp');
    if(filled(el, key)) return [node(el, 'fill', QUOTE_FILL_BLOCKS[key] || QUOTE_FILLS[key], [], key)];
    if(tag === 'INPUT') return [];
    if(tag === 'IMG') return el.getAttribute('src') ? [node(el, 'image', el.getAttribute('alt') || 'Image')] : [];
    const text = qpText(el), own = [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim()), kids = [...el.children];
    if(text && QP_TEXT.has(tag) && (own || kids.every(k => QP_INLINE.has(k.tagName.toUpperCase())))){
      const blocks = kids.filter(k => !QP_INLINE.has(k.tagName.toUpperCase()));
      const button = tag === 'BUTTON' || (tag === 'A' && /\bbtn\b|button/i.test(el.className));
      return [node(el, button ? 'button' : 'text', qpCut(text), blocks.length ? blocks.flatMap(walk) : fillsIn(el))];
    }
    if(!text){ const art = tag !== 'I' && el.querySelector('svg,img') && el.className && typeof el.className === 'string'; return art && !el.closest('[hidden]') ? [node(el, 'image', qpTitle(el.className.split(' ')[0]))] : []; }
    // A container: named by the comment above it, its label, its mark or its heading; else what's in it moves up.
    const top = !el.parentElement || ['BODY', 'MAIN'].includes(el.parentElement.tagName), h = qpHeading(el), first = el.querySelector('h1,h2,h3');
    if(tag === 'MAIN') return inside(el);
    let name = (top && qpComment(el)) || el.getAttribute('aria-label') || QUOTE_MARK_NAMES[key] || '';
    if(!name && top && first){ used.add(first); name = qpText(first); }
    if(name && first && qpText(first).toLowerCase() === name.toLowerCase()) used.add(first);
    if(!name && h && h.tagName !== 'H1' && !used.has(h)) name = qpText(h);
    if(!name && ['NAV', 'FORM', 'FOOTER', 'TABLE', 'FIGURE', 'OL', 'UL', 'DETAILS'].includes(tag)) name = {NAV:'Navigation', FORM:'Form', FOOTER:'Footer', TABLE:'Table', FIGURE:qpText(el.querySelector('figcaption') || el), OL:'List', UL:'List', DETAILS:'Details'}[tag];
    if(!name && top && (el.id || el.className)) name = qpTitle(el.id || String(el.className).split(' ')[0]);
    const list = inside(el);
    if(!list.length) return [];
    return name && (top || list.length > 1) ? [node(el, 'section', qpCut(qpTitle(name)), list)] : list;
  }
  return [...doc.body.children].flatMap(walk);
}
const qpFlat = (list, path = []) => list.flatMap(l => [{...l, path}, ...qpFlat(l.children, [...path, l.id])]);

/* ── The page's colors ── its named ones (CSS variables) when it has them, else the ones it uses most. */
const QP_HEX = /^#[0-9a-f]{3,8}$/i, qpHex = (v) => { v = String(v || '').trim(); return /^#[0-9a-f]{3}$/i.test(v) ? '#' + [...v.slice(1)].map(c => c + c).join('') : /^#[0-9a-f]{6}$/i.test(v) ? v : ''; };
function quotePageColors(doc){
  const css = [...doc.querySelectorAll('style')].map(s => s.textContent).join('\n'), vars = [], seen = new Set();
  css.replace(/(--[\w-]+)\s*:\s*(#[0-9a-f]{3,6})\b/gi, (m, name, v) => { if(!seen.has(name) && qpHex(v)){ seen.add(name); vars.push({key:name, name:qpTitle(name.slice(2)), value:qpHex(v)}); } });
  if(vars.length >= 2) return vars.slice(0, 10);
  const n = {}; css.replace(/#[0-9a-f]{3,6}\b/gi, (m) => { const h = qpHex(m).toLowerCase(); if(h) n[h] = (n[h] || 0) + 1; });
  return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([v]) => ({key:v, name:v.toUpperCase(), value:v}));
}

/* ── What the CRM fills in ── */
const qpDate = (v) => { if(!v) return ''; const day = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); return new Date(day ? `${v}T12:00:00` : v).toLocaleDateString('en-GB', {day:'numeric', month:'long', year:'numeric'}); };
const qpMoney = (n, cur) => `${cur} ${(Number(n) || 0).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2})}`;
// `noSign`: a quote without a signature counts from the day it's sent, its issue date.
const qpWhen = (date, day, noSign) => date ? qpDate(date) : day ? (/^Day 0$/.test(day) ? (noSign ? 'On the issue date' : 'Upon signing') : /^Day (\d+)$/.test(day) ? `${day.slice(4)} days after ${noSign ? 'the issue date' : 'signing'}` : day) : '';
// A quote's payments as the page lists them; one saved before payment plans keeps its own installments.
const quotePageRows = (q) => q.payment ? quoteSchedule(q).map(x => ({name:x.description, when:qpWhen(x.dueDate, x.tentative, q.noSign) || 'Not decided yet', amount:x.amount, now:x.tentative === 'Day 0' || (!!x.dueDate && x.dueDate <= ymdOf(new Date(q.sentAt || Date.now())))}))
  : (q.installments || []).map((x, i) => { const due = fmtTentative(x.due) && x.due.type !== 'date' && !q.sentAt ? '' : tentativeDate(x.due, q.sentAt); return {name:x.description, when:qpWhen(due, fmtTentative(x.due)), amount:installmentAmount(q, x), now:i === 0}; });
/* The client: as written on the quote, a phone it doesn't carry from their record. The consultant: whoever
   makes the quote, signed in (Mohsin, 2026-12-29 — it was the record's owner, who stays the consultant of quotes sent
   before that), kept on the quote as it's sent (`consultant` {id, name, phone}). Their phone is the number they've connected
   in the CRM (Settings → Tools → Calls), else their email signature's, else the company's; nobody types it. */
const connectedPhone = (hub, u) => { const p = ((((hub && hub.data && hub.data.personal) || {})[(u || {}).id] || {}).phones || []).find(x => x.number && (!x.status || x.status === 'Connected')); return p ? p.number : ''; };
const quotePerson = (u, brand) => { const s = (u || {}).signature || {}; return {name:(u || {}).name || '', email:(u || {}).email || '', designation:s.designation || userDesignation(u) || '', phone:s.phone || s.whatsapp || (quoteLetterhead(brand) || {}).phone || '', whatsapp:s.whatsapp || ''}; };
function quotePageFill(hub, q){
  const person = (hub && q.recordId != null && hubRecordPerson(hub, q.object, q.recordId)) || {}, record = q.sampleRecord || (hub && q.recordId != null ? hubRecord(hub, q.object, q.recordId) : null) || {};
  const users = (hub && hub.data && hub.data.users) || q.sampleUsers || [], c = q.consultant;
  const by = users.find(u => u.name === q.createdBy) || (hub && q.createdBy === CURRENT_USER.name ? CURRENT_USER : null), kept = c && c.name && (users.find(u => c.id ? u.id === c.id : u.name === c.name) || {name:c.name});
  const owner = (q.status === 'draft' ? by : kept) || users.find(u => u.id === record.owner || u.name === record.owner) || by || (hub ? CURRENT_USER : {});
  const r = q.recipient || {}, name = r.name || person.name || '';
  return {name, email:r.email || '', phone:r.phone || person.phone || record.phone || '', owner:quoteConsultantOf(hub, q, owner)};
}
function quoteConsultantOf(hub, q, owner){
  const p = quotePerson(owner, null), name = owner.name || q.createdBy || '', own = q.status !== 'draft' && q.consultant ? q.consultant : null;
  return {...p, id:owner.id, name, phone: own ? own.phone || '' : connectedPhone(hub, owner) || p.phone || (quoteLetterhead(q.brandId ? quoteBrand(q) : orgBrand()) || {}).phone || ''};
}
function fillQuotePage(doc, q, who, edit){
  const t = quoteTotals(q), cur = quoteCurrency(q), rows = quotePageRows(q), each = (k, f) => doc.querySelectorAll(`[data-erp="${k}"]`).forEach(f);
  const money = (n) => (el) => { const s = el.querySelector('small'); if(s){ s.textContent = cur; [...el.childNodes].forEach(c => c !== s && c.remove()); el.append(` ${qpMoney(n, '').trim()}`); } else el.textContent = qpMoney(n, cur); };
  const put = (k, v) => each(k, el => { el.textContent = v; });
  put('recipient.name', who.name); put('recipient.initials', who.name.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase());
  put('number', q.number || ''); put('sentAt', qpDate(q.sentAt || new Date())); put('validUntil', qpDate(q.validUntil)); put('owner.name', who.owner.name); put('owner.designation', who.owner.designation || '');
  // A page that gives the consultant's email and no phone: the phone goes under it.
  if(!edit && who.owner.phone && !doc.querySelector('[data-erp="owner.phone"]')) each('owner.email', el => { if(!/@/.test(el.textContent)) return; const a = el.cloneNode(false); a.removeAttribute('data-lid'); a.setAttribute('data-erp', 'owner.phone'); a.textContent = who.owner.phone; el.after(doc.createElement('br'), a); });
  const link = (k, v, href) => each(k, el => { if(el.tagName === 'A'){ el.setAttribute('href', href); if(el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', v); } if(el.tagName !== 'A' || el.textContent.trim() && (/[@+\d]/.test(el.textContent))) el.textContent = v; el.toggleAttribute('hidden', !v); });
  link('recipient.email', who.email, `mailto:${who.email}`); link('recipient.phone', who.phone, `tel:${who.phone.replace(/[^\d+]/g, '')}`); link('owner.email', who.owner.email, `mailto:${who.owner.email}`); link('owner.phone', who.owner.phone || '', `tel:${(who.owner.phone || '').replace(/[^\d+]/g, '')}`);
  if(who.owner.whatsapp) each('owner.whatsapp', el => el.setAttribute('href', `https://wa.me/${who.owner.whatsapp.replace(/\D/g, '')}`));
  if(q.noPlan) return;   // without a payment plan the file's own amounts stay
  each('totals.subtotal', money(t.subtotal)); each('totals.total', money(t.total)); each('installments[0].amount', money(rows.length ? rows[0].amount : t.total));
}

// A written page: the brand's letterhead (as Documents': quotes.jsx BrandedDocument), then the text.
function freeTextFill(doc, edits, q, brand){
  const b = brand || orgBrand(), lh = quoteLetterhead(b), E = qpEsc, line = (l, v) => v ? `<div>${l ? `<i>${l}</i> ` : ''}${E(v)}</div>` : '';
  doc.querySelector('.bar').style.background = b.colors.primary;
  doc.querySelector('.head').innerHTML = `<div><img src="${E(b.logo || `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvgString('main', 28, '#141416'))}`)}" alt="${E((lh || {}).companyName || b.name || '')}">`
    + (q ? `<div class="no">${line('#', q.number)}${line('', qpDate(q.sentAt || new Date()))}${line('Valid until', qpDate(q.validUntil))}</div>` : '') + '</div>'
    + (lh ? `<div class="co"><b>${E(lh.companyName)}</b>${[lh.address, lh.additional].filter(Boolean).map(x => `<div class="pre">${E(x)}</div>`).join('')}${[lh.phone, lh.email, lh.website].filter(Boolean).map(x => `<div>${E(x)}</div>`).join('')}</div>` : '');
  doc.querySelector('.foot').innerHTML = lh ? E(lh.footer || [lh.companyName, lh.website].filter(Boolean).join(' · ')) : '';
  if(!lh) doc.querySelector('.foot').remove();
  doc.getElementById('ftBody').innerHTML = sanitizeRichText(richHtmlOf((edits || {}).body || ''), {sizes:true, images:true});
  const st = doc.createElement('style'); st.textContent = RICH_CSS; doc.head.appendChild(st);
}

/* ── Building the page ── the file with its changes, filled in for a quote (`q`; none: as uploaded).
   `edit`: for the editor — no scripts, and the marks it reads. */
const qpClean = (html) => { const d = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html'); qpStrip(d.body); d.body.querySelectorAll('[contenteditable],[data-qp-on],[data-qp-over]').forEach(el => ['contenteditable', 'data-qp-on', 'data-qp-over'].forEach(a => el.removeAttribute(a))); return d.body.innerHTML; };
function qpStrip(root){
  root.querySelectorAll('script,iframe,object,embed,base,meta[http-equiv]').forEach(x => x.remove());
  root.querySelectorAll('*').forEach(el => [...el.attributes].forEach(a => { if(/^on/i.test(a.name) || (/^(href|src|xlink:href|action|formaction)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name); }));
}
const QP_STYLES = {color:'color', background:'background', size:'font-size', weight:'font-weight', italic:'font-style', underline:'text-decoration'};
/* A list can't stand in a paragraph or a heading: it becomes a plain block that keeps the look it had. */
const QP_BLOCK_CSS = ['font-size', 'line-height', 'font-weight', 'font-family', 'letter-spacing', 'color', 'max-width', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left'];
const qpBlockCss = (el) => { const c = el.ownerDocument.defaultView.getComputedStyle(el); return QP_BLOCK_CSS.map(k => `${k}:${c.getPropertyValue(k)}`).join(';'); };
function qpBlock(el, css){
  if(!/^(P|H[1-6])$/.test(el.tagName)) return el;
  const d = el.ownerDocument.createElement('div'); [...el.attributes].forEach(a => d.setAttribute(a.name, a.value));
  d.setAttribute('style', `${css};${el.getAttribute('style') || ''}`); d.append(...el.childNodes); el.replaceWith(d); return d;
}
const QP_LIST_STYLE = {UL:'list-style:disc outside;margin:.5em 0;padding:0 0 0 1.3em', OL:'list-style:decimal outside;margin:.5em 0;padding:0 0 0 1.5em'};
const qpCanList = (el) => !!el && /^(P|H[1-6]|DIV|LI|TD|TH|DD|BLOCKQUOTE|FIGCAPTION|ADDRESS|CAPTION|UL|OL)$/.test(el.tagName);
/* Bulleted or numbered: the lines the selection touches (all of them with nothing selected) become items; on
   a list of that kind, back to lines; on the other kind, it changes kind. */
function qpToggleList(el, range, tag){
  const doc = el.ownerDocument, at = range.startContainer, node = at.nodeType === 1 ? at : at.parentElement, only = el.children.length === 1 && /^(UL|OL)$/.test(el.firstElementChild.tagName) ? el.firstElementChild : null;
  let cur = node && node.closest('ul,ol'); if(!cur || cur === el || !el.contains(cur)) cur = only;
  if(cur){
    if(cur.tagName !== tag){ const l = doc.createElement(tag); l.setAttribute('style', QP_LIST_STYLE[tag]); l.append(...cur.childNodes); cur.replaceWith(l); }
    else { const out = [...cur.children].flatMap((li, i) => [...(i ? [doc.createElement('br')] : []), ...li.childNodes]); cur.replaceWith(...out); }
    return;
  }
  const lines = [[]]; [...el.childNodes].forEach(n => { if(n.nodeName === 'BR'){ lines[lines.length - 1].br = n; lines.push([]); } else lines[lines.length - 1].push(n); });
  const full = lines.filter(l => l.some(n => n.textContent.trim() || n.nodeType === 1)), on = range.collapsed ? full : full.filter(l => l.some(n => range.intersectsNode(n)));
  if(!on.length) return;
  const list = doc.createElement(tag); list.setAttribute('style', QP_LIST_STYLE[tag]); on[0][0].before(list);
  on.forEach(l => { const li = doc.createElement('li'); li.setAttribute('style', 'display:list-item;margin:.25em 0'); li.append(...l); list.appendChild(li); if(l.br) l.br.remove(); });
}
const qpHref = (v) => { v = String(v || '').trim(); return !v ? '' : /^(https?:|mailto:|tel:|#)/i.test(v) ? v : /^[^\s@/]+@[^\s@]+\.[^\s@]+$/.test(v) ? `mailto:${v}` : `https://${v}`; };
const QP_SIZES = [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80, 96];
function qpApply(doc, id, e, edit){
  let el = doc.querySelector(`[data-lid="${id}"]`); if(!el || !e) return;
  if(e.block) el = qpBlock(el, e.block);
  if(e.html != null && el.innerHTML !== e.html) el.innerHTML = qpClean(e.html);
  if('fill' in e){ if(e.fill) el.setAttribute('data-erp', e.fill); else el.removeAttribute('data-erp'); }
  Object.entries(QP_STYLES).forEach(([k, css]) => e[k] ? el.style.setProperty(css, e[k], 'important') : k in e && el.style.removeProperty(css));
  // Resized: a width it keeps to (never wider than what holds it) and a height it's at least — what's under it moves down.
  if('w' in e){ if(e.w){ el.style.setProperty('width', `${e.w}px`, 'important'); el.style.setProperty('max-width', '100%', 'important'); } else ['width', 'max-width'].forEach(k => el.style.removeProperty(k)); }
  if('h' in e){ if(e.h) el.style.setProperty('min-height', `${e.h}px`, 'important'); else el.style.removeProperty('min-height'); }
  if(e.w || e.h) el.style.setProperty('box-sizing', 'border-box', 'important');
  if(e.href != null && el.tagName === 'A') el.setAttribute('href', e.href);
  if(e.hidden) el.style.setProperty('display', 'none', 'important'); else if('hidden' in e) el.style.removeProperty('display');
}
/* A text area (2026-12-29, Mohsin): the person's own text, added under the text or part picked (`after`, its
   layer), kept in the page's flow — it can't be moved; `edits.added` [{id, after}], its words and look in `layers`. */
function qpAddTexts(doc, edits, edit){
  ((edits || {}).added || []).forEach(a => { const at = doc.querySelector(`[data-lid="${a.after}"]`); if(!at) return; const x = doc.createElement('div'); x.setAttribute('data-lid', a.id); x.setAttribute('data-qp-text', '');
    const page = /^(BODY|MAIN)$/.test(at.parentElement.tagName); x.setAttribute('style', page ? 'display:block;box-sizing:border-box;width:100%;max-width:968px;margin:32px auto;padding:0 24px' : 'display:block;box-sizing:border-box;width:100%;max-width:100%;margin:16px 0'); at.after(x); });
}
// Where a text area goes for the part picked: after it, once what holds it stacks its pieces; a whole section: at its end.
const qpFlows = (el) => { const s = el.ownerDocument.defaultView.getComputedStyle(el); return /^(block|flow-root|list-item)$/.test(s.display) && !/^(P|H[1-6]|A|BUTTON|LI|UL|OL|DL|TABLE)$/.test(el.tagName) && /^(auto|1)?$/.test(s.columnCount); };
const qpInFlow = (el) => { const s = el.ownerDocument.defaultView.getComputedStyle(el); return s.display !== 'none' && !/absolute|fixed/.test(s.position) && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName); };
function qpAfter(el){
  if(el.closest('#qpPlan,#qpSign')) return el.closest('#qpPlan,#qpSign');
  const top = (x) => /^(BODY|MAIN)$/.test(x.parentElement.tagName);
  if(top(el)){ let c = el; for(;;){ const kids = [...c.children].filter(qpInFlow); if(!qpFlows(c) || !kids.length) return c; if(kids.length > 1) return kids[kids.length - 1]; if(!qpFlows(kids[0])) return kids[0]; c = kids[0]; } }
  let e = el; while(!top(e) && !qpFlows(e.parentElement)) e = e.parentElement; return e;
}
// The layers with the text areas among them, each after what it was added under.
function qpWithTexts(base, edits){
  const added = (edits || {}).added || []; if(!added.length) return base.layers;
  const doc = base.doc, copy = (l) => ({...l, children:l.children.map(copy)}), out = base.layers.map(copy), elOf = (id) => doc.querySelector(`[data-lid="${id}"]`);
  added.forEach(a => { const node = {id:a.id, type:'text', name:'Text Area', children:[], added:true}; let root = a.after; for(let p; (p = added.find(x => x.id === root)); ) root = p.after; const at = elOf(root); if(!at) return;
    let list = out, i = -1;
    for(;;){ const k = list.findIndex(l => { const e = !l.added && elOf(l.id); return e && e !== at && e.contains(at); }); if(k < 0) break; list = list[k].children; }
    list.forEach((l, k) => { if(l.id === a.after){ i = k; return; } const e = !l.added && elOf(l.id); if(e && l.type !== 'locked' && (at === e || at.contains(e) || (at.compareDocumentPosition(e) & 2))) i = Math.max(i, k); });
    list.splice(i + 1, 0, node); });
  return out;
}
function qpColors(doc, base, colors){
  Object.entries(colors || {}).forEach(([k, v]) => { if(k.startsWith('--')) doc.documentElement.style.setProperty(k, v);
    else doc.querySelectorAll('style').forEach(s => { s.textContent = s.textContent.replace(new RegExp(k + '\\b', 'gi'), v); }); });
}
const QP_EDIT_CSS = 'html{scroll-behavior:auto!important}*{cursor:default!important;animation:none!important}[data-qp-on]{outline:2px solid #2563EB!important;outline-offset:2px}[data-qp-over]:not([data-qp-on]){outline:1px solid #2563EB!important;outline-offset:2px}[hidden][data-qp-show]{display:block!important}[contenteditable=true],[contenteditable=true] *{cursor:text!important}[data-qp-text]{min-height:1.5em}[data-qp-text]:empty::before{content:"Write here";opacity:.45}'
  + 'html [data-qp-grip]{all:initial;position:absolute;z-index:2147483000;background:#fff;border:1.5px solid #2563EB;border-radius:3px;box-sizing:border-box}html [data-qp-grip=w]{width:8px;height:22px;cursor:ew-resize!important}html [data-qp-grip=h]{width:22px;height:8px;cursor:ns-resize!important}html [data-qp-grip=wh]{width:11px;height:11px;cursor:nwse-resize!important}';
const qpJson = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
// A signature kept without its picture (a quote signed before): the name, handwritten.
const qpNamePng = (name) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="90"><text x="160" y="58" text-anchor="middle" font-family="Snell Roundhand,Savoye LET,cursive" font-size="42" fill="#1c28b4">${String(name).replace(/[<>&]/g, '')}</text></svg>`)}`;
function buildQuotePage(base, {edits, q, who, brand, edit, live, side} = {}){
  const doc = base.doc.cloneNode(true), layers = (edits || {}).layers || {};
  qpAddTexts(doc, edits, edit);
  Object.keys(layers).sort((a, b) => (Number(a) || 1e9) - (Number(b) || 1e9)).forEach(id => qpApply(doc, id, layers[id], edit));
  if(!edit) doc.querySelectorAll('[data-qp-text]').forEach(x => { if(!x.textContent.trim() && !x.querySelector('img')) x.remove(); });
  quoteAnchors(doc);
  qpColors(doc, base, (edits || {}).colors);
  if(base.id === QUOTE_TEXT_PAGE) freeTextFill(doc, edits, q, brand);
  if(q) fillQuotePage(doc, q, who, edit);
  // The Payment Plan and Signature are each quote's: the editor and its layers don't have them; a template's preview shows the payment plan it carries, if any (Mohsin, 2026-12-29).
  const plan = doc.getElementById('qpPlan'), sign = doc.getElementById('qpSign');
  if(edit || !q || q.noPlan) plan.remove(); else plan.innerHTML = quotePlanHtml(q, brand);
  if(edit || !q || q.isTemplate || q.noSign) sign.remove(); else sign.innerHTML = quoteSignHtml(q, who, side);
  // Turned off: "Review and sign" and the like go with their section.
  if(!edit && q) [q.noPlan && 'qpPlan', q.noSign && 'qpSign'].filter(Boolean).forEach(id => doc.querySelectorAll(`a[href="#${id}"]`).forEach(a => a.remove()));
  const add = (tag, text, first) => { const el = doc.createElement(tag); el.textContent = text; first ? doc.head.prepend(el) : doc.head.appendChild(el); return el; };
  if(edit){
    qpStrip(doc);
    const m = doc.createElement('meta'); m.setAttribute('http-equiv', 'Content-Security-Policy'); m.setAttribute('content', "script-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'"); doc.head.prepend(m);
    add('style', QP_EDIT_CSS);
  } else {
    const s = q && q.status === 'signed' ? {name:(q.signature && q.signature.name) || who.name, when:(q.signature && q.signature.when) || `${dayOf(q.signedAt)}T09:00:00`, png:(q.signature && q.signature.png) || qpNamePng(who.name), width:(q.signature && q.signature.width) || 280, hash:(q.signature && q.signature.hash) || ''} : null;
    // A signed quote opens signed: handed to the page's own script.
    if(s) add('script', `window.__qpSigned=${qpJson(s)};window.claude={hot:{data:{strokes:[],name:${qpJson(s.name)},agree:true,state:{mode:'draw',hand:1,signed:window.__qpSigned}}}};`, true);
    if(live) add('script', 'window.__qpLive=1', true); else add('style', '#qpSign form{pointer-events:none}');
    const b = doc.createElement('script');
    // A link within the page scrolls to its place: in a frame of its own the browser would open the CRM's address instead.
    b.textContent = QUOTE_OWN_SCRIPT + "document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^=\"#\"]');if(!a)return;e.preventDefault();var t=document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));if(t)t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});else if(a.getAttribute('href')==='#')scrollTo(0,0)});addEventListener('message',function(e){if(!e.data)return;if(e.data.quotePageDo==='print')print();if(e.data.quotePageDo==='sign'){var g=document.querySelector('#qpSign [data-qp-mine]')||document.getElementById('qpSign');g.scrollIntoView({behavior:e.data.now?'instant':'smooth',block:e.data.now?'end':'center'})}});parent.postMessage({quotePage:1,type:'ready'},'*');";
    doc.body.appendChild(b);
  }
  let html = '<!DOCTYPE html>' + doc.documentElement.outerHTML;
  if(q && q.number && base.sampleNo && base.sampleNo !== q.number) html = html.split(base.sampleNo).join(q.number);
  return html;
}

/* ── The page, shown ── the quote as its client sees it. It scrolls by itself: `height` is its window. */
function QuotePageView({quote, brand, stored, live, side, toSign, onSigned, height = 'max(480px, calc(100vh - 170px))', bare}){
  const hub = useRecordHub(), ref = React.useRef(null);
  const {base, error} = useQuotePage(quote.pageId, stored);
  const who = quote.recordId != null || quote.sampleRecord ? quotePageFill(hub, quote) : {name:quote.recipient.name || '', email:quote.recipient.email || '', phone:quote.recipient.phone || '', owner:{...quotePerson(CURRENT_USER, orgBrand()), name:quote.createdBy || CURRENT_USER.name || ''}};
  const html = React.useMemo(() => base ? buildQuotePage(base, {edits:quote.pageEdits, q:quote.asUploaded ? null : quote, who, brand:brand || quoteBrand(quote), live, side}) : '', [base, live, side, JSON.stringify([quote, who])]);
  React.useEffect(() => { if(!onSigned) return;
    const on = (e) => { if(ref.current && e.source === ref.current.contentWindow && e.data && e.data.quotePage && e.data.type === 'signed') onSigned(e.data); };
    window.addEventListener('message', on); return () => window.removeEventListener('message', on); }, [onSigned]);
  // `toSign` {n}: counts the times it's asked to show where to sign; a page drawn again (just signed) comes back to the same place.
  const want = React.useRef(toSign); want.current = toSign;
  const show = (now) => ref.current && ref.current.contentWindow && ref.current.contentWindow.postMessage({quotePageDo:'sign', now}, '*');
  React.useEffect(() => { if(toSign) show(false); }, [toSign]);
  React.useEffect(() => { const on = (e) => { if(want.current && ref.current && e.source === ref.current.contentWindow && e.data && e.data.type === 'ready') setTimeout(() => show(true), 60); };
    window.addEventListener('message', on); return () => window.removeEventListener('message', on); }, []);
  if(error) return <EmptyState compact title="This quote’s page is missing"/>;
  if(!base) return <div style={{padding:24}}><SkeletonLines/></div>;
  return <iframe ref={ref} title={quote.number ? `Quote ${quote.number}` : 'Quote'} srcDoc={html} sandbox="allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox" allow="clipboard-write"
    style={{display:'block', width:'100%', height, border: bare ? 'none' : `1px solid ${T.border}`, borderRadius: bare ? 0 : 12, background:'#fff', boxSizing:'border-box'}}/>;
}
/* Download PDF (Mohsin, 2026-12-29). A file that brings its own Download PDF (`data-pdf`: the Migration agreements) keeps
   its print layout, saved from the browser's print window. Any other page: the CRM makes the PDF. */
async function downloadQuotePage(hub, q){
  await loadQuotePage(q.pageId);
  if(quotePageBase(q.pageId).doc.querySelector('[data-pdf]')) return printQuotePage(hub, q);
  saveBlob(await quotePagePdf(hub, q), `${q.number}.pdf`);
}
const HTML2CANVAS_JS = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', JSPDF_JS = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
const A4_W = 794, A4_H = 1123, A4_TOP = 44, A4_END = 36;   // an A4 page in CSS pixels, and the room kept where a page breaks
/* The page laid out A4 wide with its own print styles, drawn, and cut into pages. No block is cut in two: one that would
   be starts the next page, and its heading goes with it. → a Blob. */
async function quotePagePdf(hub, q){
  await Promise.all([loadFileScript(HTML2CANVAS_JS), loadFileScript(JSPDF_JS)]);
  const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.style.cssText = `position:fixed;left:-${A4_W + 400}px;top:0;width:${A4_W}px;height:${A4_H}px;border:0`;   // no scripts
  f.srcdoc = buildQuotePage(quotePageBase(q.pageId), {edits:q.pageEdits, q, who:quotePageFill(hub, q), brand:quoteBrand(q), side:'team'});
  const loaded = new Promise(r => { f.onload = r; }); document.body.appendChild(f); let faces = null;
  try {
    await loaded; const d = f.contentDocument, add = (css) => { const s = d.createElement('style'); s.textContent = css; d.head.appendChild(s); };
    // Its print styles, as they'd apply on paper.
    [...d.styleSheets].forEach(s => { let rules; try { rules = [...s.cssRules]; } catch(e){ return; } rules.filter(r => r.media && /\bprint\b/.test(r.media.mediaText)).forEach(r => add([...r.cssRules].filter(x => x.selectorText).map(x => x.cssText).join(''))); });
    add('html,body{background:#fff!important}html body #qpPlan,html body #qpSign{padding:36px 48px}#qpPlan .in,#qpSign .in{break-inside:avoid!important}*{animation:none!important;transition:none!important}');
    await Promise.race([d.fonts.ready, new Promise(r => setTimeout(r, 5000))]);
    await Promise.all([...d.images].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })));
    faces = await quotePdfFonts(d); await quotePdfShapes(d);
    quotePageBreaks(d);
    const h = d.documentElement.scrollHeight, pages = Math.max(1, Math.ceil((h - 2) / A4_H)), scale = Math.min(2, 30000 / (pages * A4_H));
    const all = await window.html2canvas(d.body, {scale, width:A4_W, height:pages * A4_H, windowWidth:A4_W, windowHeight:pages * A4_H, useCORS:true, backgroundColor:'#ffffff', logging:false});
    const pdf = new window.jspdf.jsPDF({unit:'pt', format:'a4', compress:true}), w = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), cut = Math.round(A4_H * scale);
    for(let i = 0; i < pages; i++){
      const c = document.createElement('canvas'); c.width = all.width; c.height = cut; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, cut); x.drawImage(all, 0, -i * cut);
      if(i) pdf.addPage(); pdf.addImage(c.toDataURL('image/jpeg', .93), 'JPEG', 0, 0, w, ph);
    }
    pdf.setProperties({title:`${q.number} ${q.ownPage ? '' : q.title || ''}`.trim()});
    return pdf.output('blob');
  } finally { f.remove(); faces && faces.remove(); }
}
// The drawing is done in the CRM's own document, so the page's fonts are lent to it meanwhile. → the <style> to take away.
async function quotePdfFonts(d){
  const faceOf = (css, base) => (css.match(/@font-face\s*{[^}]*}/g) || []).map(x => x.replace(/url\((['"]?)(?!data:)([^'")]+)\1\)/g, (m, q, u) => `url("${new URL(u, base).href}")`)).join('\n');
  const linked = await Promise.all([...d.querySelectorAll('link[rel~="stylesheet"][href]')].map(l => fetch(l.href).then(r => r.ok ? r.text() : '').then(t => faceOf(t, l.href)).catch(() => '')));
  const st = document.createElement('style'); st.textContent = [...linked, ...[...d.querySelectorAll('style')].map(x => faceOf(x.textContent, document.baseURI))].join('\n'); document.head.appendChild(st);
  const used = new Set([...d.fonts].filter(x => x.status === 'loaded').map(x => [x.family, x.weight, x.style, x.unicodeRange].join()));
  await Promise.race([Promise.all([...document.fonts].filter(x => used.has([x.family, x.weight, x.style, x.unicodeRange].join())).map(x => x.load().catch(() => {}))), new Promise(r => setTimeout(r, 5000))]);
  return st;
}
// Drawn shapes (SVG) become pictures of themselves, their colors as the page's styles give them.
async function quotePdfShapes(d){
  const win = d.defaultView;
  await Promise.all([...d.querySelectorAll('svg')].filter(x => !x.parentElement.closest('svg')).map(svg => { const b = svg.getBoundingClientRect(); if(!b.width || !b.height) return;
    const c = svg.cloneNode(true), from = [svg, ...svg.querySelectorAll('*')], to = [c, ...c.querySelectorAll('*')];
    from.forEach((e, i) => { const s = win.getComputedStyle(e); ['fill', 'stroke', 'color', 'opacity', 'stroke-width'].forEach(k => to[i].style.setProperty(k, s.getPropertyValue(k))); });
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', b.width * 3); c.setAttribute('height', b.height * 3); if(!c.getAttribute('viewBox')) c.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
    c.removeAttribute('class');
    const img = d.createElement('img'), s = win.getComputedStyle(svg); img.className = svg.getAttribute('class') || ''; img.alt = ''; img.style.cssText = `width:${b.width}px;height:${b.height}px;display:${s.display === 'inline' ? 'inline-block' : s.display};vertical-align:${s.verticalAlign}`;
    return new Promise(r => { img.onload = img.onerror = r; img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(c))}`; svg.replaceWith(img); }); }));
}
function quotePageBreaks(d){
  const win = d.defaultView, top = (e) => e.getBoundingClientRect().top + win.scrollY, bottom = (e) => e.getBoundingClientRect().bottom + win.scrollY;
  const whole = (e, s) => bottom(e) - top(e) < A4_H * .62 && (/^(P|H[1-6]|LI|TR|IMG|SVG|FIGURE|DT|DD|BUTTON)$/i.test(e.tagName) || /grid|flex/.test(s.display) || s.breakInside === 'avoid' || (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/^(SECTION|MAIN|BODY)$/.test(e.tagName)));
  const heading = (e) => e && /^H[1-6]$/.test(e.tagName);
  // What moves: the block, and the heading right before it (or before the box it opens).
  const lead = (e) => { for(let p = e; p && p !== d.body; p = p.parentElement){ if(heading(p.previousElementSibling)) return p.previousElementSibling; if(p.previousElementSibling) break; } return e; };
  const push = (e) => { const at = lead(e), t = top(at), next = (Math.floor(top(e) / A4_H) + 1) * A4_H, by = next + A4_TOP - t; if(by <= 0 || by > A4_H) return;
    if(at.tagName === 'TR'){ const r = d.createElement('tr'), c = d.createElement('td'); c.colSpan = 99; c.style.cssText = `height:${by}px;padding:0;border:0`; r.appendChild(c); at.before(r); return; }
    const gap = d.createElement('div'); gap.style.cssText = `display:block;height:${by}px;grid-column:1/-1;border:0;background:none`; at.before(gap); };
  const walk = (e) => { const s = win.getComputedStyle(e); if(s.display === 'none' || /^(SCRIPT|STYLE)$/.test(e.tagName) || s.position === 'absolute' || s.position === 'fixed') return;
    const t = top(e), b = bottom(e), end = (Math.floor(t / A4_H) + 1) * A4_H; if(b <= end - (t % A4_H < 2 ? 0 : A4_END) || b - t < 1) return;
    if(whole(e, s)) return push(e);
    [...e.children].forEach(walk); };
  walk(d.body);
}
async function printQuotePage(hub, q){
  await loadQuotePage(q.pageId);
  const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts allow-modals'); f.style.cssText = 'position:fixed;left:-1300px;top:0;width:1200px;height:900px;border:0';
  f.srcdoc = buildQuotePage(quotePageBase(q.pageId), {edits:q.pageEdits, q, who:quotePageFill(hub, q), brand:quoteBrand(q), side:'team'});
  document.body.appendChild(f);
  const go = (e) => { if(e.source !== f.contentWindow || !e.data || e.data.type !== 'ready') return; window.removeEventListener('message', go);
    setTimeout(() => f.contentWindow.postMessage({quotePageDo:'print'}, '*'), 700); setTimeout(() => f.remove(), 120000); };
  window.addEventListener('message', go);
}

/* ── The editor ── */
const QP_W = 1200, QP_LAYERS_W = 232;
const QP_ICON = {locked:'lock', section:'cube', text:'textLayer', button:'buttonLayer', image:'imageLayer', fill:'fillLayer'};
// A color: a dot that opens the picker.
function QpColor({value, label, onChange, size = 20}){
  const v = qpHex(value) || '#ffffff', none = !qpHex(value);
  return <label data-tip={none ? `No ${label.toLowerCase()}` : `${label} ${v.toUpperCase()}`} style={{position:'relative', width:size, height:size, borderRadius:9999, background:v, border:`1px solid ${T.gray400}`, boxSizing:'border-box', overflow:'hidden', cursor:'pointer', flexShrink:0, display:'inline-block'}}>
    {none && <span style={{position:'absolute', left:'50%', top:-2, bottom:-2, width:1, background:T.gray400, transform:'rotate(45deg)'}}/>}
    <input type="color" aria-label={label} value={v} onChange={e=>onChange(e.target.value)} style={{position:'absolute', inset:0, width:'100%', height:'100%', opacity:0, cursor:'pointer', padding:0, border:0}}/></label>;
}
const qpRgb = (s) => { const m = /rgba?\((\d+), ?(\d+), ?(\d+)(?:, ?([\d.]+))?\)/.exec(s || ''); return !m || m[4] === '0' ? '' : '#' + [1, 2, 3].map(i => Number(m[i]).toString(16).padStart(2, '0')).join(''); };
function QpLayerRow({l, depth, open, onOpen, on, hidden, onPick, onHide, onOver}){
  const [h, setH] = React.useState(false), can = l.children.length > 0;
  return (
    <div data-qp-row={l.id} role="treeitem" aria-selected={on} onClick={()=>onPick(l.id)} onMouseEnter={()=>{ setH(true); onOver(l.id); }} onMouseLeave={()=>{ setH(false); onOver(null); }}
      style={{display:'flex', alignItems:'center', gap:6, height:28, padding:`0 6px 0 ${6 + depth * 14}px`, borderRadius:6, cursor:'pointer', background: on ? T.headerBg : 'transparent', opacity: hidden ? .45 : 1, minWidth:0}}>
      <button type="button" data-hof-nohover="" aria-label={open ? 'Collapse' : 'Expand'} tabIndex={can ? 0 : -1} onClick={e=>{ e.stopPropagation(); can && onOpen(l.id); }}
        style={{width:12, height:20, border:'none', background:'transparent', padding:0, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', visibility: can ? 'visible' : 'hidden', flexShrink:0}}>
        <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{transform: open ? 'none' : 'rotate(-90deg)'}}/></button>
      <Icon name={QP_ICON[l.type] || 'cube'} size={13} color={l.fill ? T.blue : T.gray600} style={{flexShrink:0}}/>
      <span style={{flex:1, minWidth:0, fontSize:12.5, fontWeight: on || depth === 0 ? 500 : 400, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{l.name}</span>
      {(h || hidden) && l.type !== 'locked' && <button type="button" data-tip={hidden ? 'Show' : 'Hide'} aria-label={`${hidden ? 'Show' : 'Hide'} ${l.name}`} onClick={e=>{ e.stopPropagation(); onHide(l.id); }}
        style={{border:'none', background:'transparent', padding:2, display:'flex', cursor:'pointer', flexShrink:0}}><Icon name={hidden ? 'eyeOff' : 'eye'} size={13} color={T.gray600}/></button>}
    </div>);
}
// The link's address, under its button. `own`: the layer is itself a link (it keeps one).
function LinkBox({url, own, had, onSave, onClose}){
  const [v, setV] = React.useState(url); useEscapeClose(onClose);
  return <div style={{position:'absolute', top:34, left:-120, zIndex:5, width:300, background:'#fff', border:`1px solid ${T.border}`, borderRadius:10, boxShadow:'0 8px 24px rgba(16,24,40,.12)', padding:8, display:'flex', gap:6, boxSizing:'border-box'}}>
    <input autoFocus value={v} onChange={e=>setV(e.target.value)} placeholder="https://" aria-label="Link address" onKeyDown={e=>{ if(e.key === 'Enter'){ e.preventDefault(); onSave(v); } }} style={{...fieldInput, flex:1, minWidth:0, height:30, boxSizing:'border-box'}}/>
    {had && !own && <StSecondary label="Remove" onClick={()=>onSave('')}/>}
    <StCta label="Save" disabled={!v.trim()} onClick={()=>onSave(v)}/>
  </div>;
}
/* `quote`: filled in for it (its page, in the quote builder); none — a template — the file as uploaded. */
function QuotePageEditor({pageId, edits, onChange, quote, onReplace}){
  const hub = useRecordHub(), {base, error} = useQuotePage(pageId);
  const frame = React.useRef(null), host = React.useRef(null), tree = React.useRef(null);
  const [sel, setSel] = React.useState(null), [opened, setOpened] = React.useState(() => new Set()), [box, setBox] = React.useState({w:0, h:0}), [build, setBuild] = React.useState(0), [, redraw] = React.useState(0);
  const now = React.useRef(edits || {}); now.current = edits || {};
  const past = React.useRef([]), next = React.useRef([]), mark = React.useRef({k:'', at:0}), keepY = React.useRef(0);
  const texts = JSON.stringify((edits || {}).added || []), layers = React.useMemo(() => base ? qpWithTexts(base, edits) : [], [base, texts]);
  const flat = React.useMemo(() => qpFlat(layers), [layers]), byId = React.useMemo(() => new Map(flat.map(l => [l.id, l])), [flat]);
  const layerEdits = (edits || {}).layers || {}, picked = sel && byId.get(sel);
  const fillOf = (l) => l && ((layerEdits[l.id] || {}).fill != null ? layerEdits[l.id].fill : l.fill) || '';
  const html = React.useMemo(() => base ? buildQuotePage(base, {edits:now.current, q:quote || null, who:quote ? quotePageFill(hub, quote) : null, brand:orgBrand(), edit:true}) : '', [base, build]);
  const docOf = () => frame.current && frame.current.contentDocument;
  const elOf = (id) => { const d = docOf(); return d && d.querySelector(`[data-lid="${id}"]`); };
  React.useEffect(() => { if(!host.current) return; const ro = new ResizeObserver(([e]) => setBox({w:e.contentRect.width, h:e.contentRect.height})); ro.observe(host.current); return () => ro.disconnect(); }, [base]);
  // A change: kept, and one step of Undo (typing and dragging a color are one step while they go on).
  const commit = (key, to) => { const t = Date.now(); if(mark.current.k !== key || t - mark.current.at > 1200){ past.current = [...past.current.slice(-49), now.current]; } mark.current = {k:key, at:t}; next.current = []; now.current = to; onChange(to); };
  const change = (id, patch, key) => { const to = {...now.current, layers:{...(now.current.layers || {}), [id]:{...((now.current.layers || {})[id] || {}), ...patch}}}; commit(`${id}:${key || Object.keys(patch)[0]}`, to); if(!('html' in patch)) qpApply(docOf(), id, patch, true); redraw(n => n + 1); };
  const step = (from, to) => { if(!from.current.length) return; to.current = [...to.current, now.current]; const v = from.current[from.current.length - 1]; from.current = from.current.slice(0, -1); mark.current = {k:'', at:0};
    keepY.current = (docOf() && docOf().scrollingElement.scrollTop) || 0; now.current = v; onChange(v); setBuild(n => n + 1); };
  const setColor = (c, v) => { const colors = {...(now.current.colors || {}), [c.key]:v}; commit(`color:${c.key}`, {...now.current, colors}); if(c.key.startsWith('--')) docOf().documentElement.style.setProperty(c.key, v); else { keepY.current = docOf().scrollingElement.scrollTop; setBuild(n => n + 1); } };
  // A text area: under the part picked, else under what's in the middle of the page; taken out again with its text.
  const addText = () => { const d = docOf(); if(!d) return; let at = sel && elOf(sel); if(!at){ const w = d.defaultView; for(let e = d.elementFromPoint(w.innerWidth / 2, w.innerHeight / 2); e && !at; e = e.parentElement) if(byId.has(e.getAttribute('data-lid'))) at = e; } if(!at) at = elOf(layers[0].id); at = qpAfter(at);
    const id = `t${Date.now().toString(36)}`; keepY.current = d.scrollingElement.scrollTop; commit(`add:${id}`, {...now.current, added:[...(now.current.added || []), {id, after:at.getAttribute('data-lid')}]}); setSel(id); fresh.current = id; setBuild(n => n + 1); };
  const removeText = (id) => { const mine = (now.current.added || []).find(a => a.id === id), rest = {...(now.current.layers || {})}; delete rest[id]; keepY.current = docOf().scrollingElement.scrollTop;
    commit(`remove:${id}`, {...now.current, layers:rest, added:(now.current.added || []).filter(a => a.id !== id).map(a => a.after === id ? {...a, after:mine.after} : a)}); setSel(null); setBuild(n => n + 1); };
  const fresh = React.useRef(null);
  /* Resizing (Mohsin: "you cannot nudge it, but you can resize it"): the picked text's right edge, bottom edge
     and corner; the rest of the page moves down as it grows. */
  const canSize = (l) => { if(!l || l.type !== 'text') return false; const el = elOf(l.id); return !!el && !/^(inline|contents|table.*|none)$/.test(el.ownerDocument.defaultView.getComputedStyle(el).display); };
  const grips = () => { const d = docOf(); if(!d || !d.documentElement) return; const el = canSize(sel && byId.get(sel)) ? elOf(sel) : null, w = d.defaultView;
    ['w', 'h', 'wh'].forEach(k => { let g = d.querySelector(`[data-qp-grip="${k}"]`); if(!el){ if(g) g.remove(); return; }
      if(!g){ g = d.createElement('i'); g.setAttribute('data-qp-grip', k); d.documentElement.appendChild(g); }
      const r = el.getBoundingClientRect(), x = r.right + w.scrollX + 3, y = r.bottom + w.scrollY + 3;
      g.style.left = `${k === 'h' ? r.left + w.scrollX + r.width / 2 - 11 : x - (k === 'w' ? 4 : 5.5)}px`; g.style.top = `${k === 'w' ? r.top + w.scrollY + r.height / 2 - 11 : y - (k === 'h' ? 4 : 5.5)}px`; }); };
  React.useEffect(grips);
  const sizing = (e) => { const g = e.target.closest && e.target.closest('[data-qp-grip]'); if(!g) return false; e.preventDefault(); e.stopPropagation(); const id = sizer.current, el = id && elOf(id); if(!el) return true;
    const k = g.getAttribute('data-qp-grip'), r = el.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, key = `size${Date.now()}`, mid = /center/.test(el.ownerDocument.defaultView.getComputedStyle(el.parentElement).justifyItems) ? 2 : 1; g.setPointerCapture(e.pointerId);
    const move = (m) => { sizerDo.current(id, {...(k !== 'h' ? {w:Math.max(80, Math.round(r.width + (m.clientX - sx) * mid))} : {}), ...(k !== 'w' ? {h:Math.max(24, Math.round(r.height + m.clientY - sy))} : {})}, key); };
    const up = () => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); }; g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); return true; };
  const sizer = React.useRef(null), sizerDo = React.useRef(null); sizer.current = sel; sizerDo.current = (id, patch, key) => { change(id, patch, key); grips(); };
  const outline = (attr, id) => { const d = docOf(); if(!d) return; d.querySelectorAll(`[${attr}]`).forEach(x => x.removeAttribute(attr)); const el = id && elOf(id); if(el) el.setAttribute(attr, ''); };
  // A text's name follows what's typed in it.
  const nameOf = (l) => { const h = (layerEdits[l.id] || {}).html; if(h == null || !['text', 'button'].includes(l.type)) return l.name; return qpCut(qpText(new DOMParser().parseFromString(h, 'text/html').body)) || l.name; };
  const canType = (l) => !!l && (l.type === 'text' || l.type === 'button') && !fillOf(l);
  const pick = (id, fromPage) => { const d = docOf(); if(!d) return; d.querySelectorAll('[contenteditable]').forEach(x => x.removeAttribute('contenteditable'));
    d.querySelectorAll('[data-qp-show]').forEach(x => x.removeAttribute('data-qp-show')); for(let h = id && elOf(id); h && (h = h.closest('[hidden]')); h = h.parentElement) h.setAttribute('data-qp-show', '');   // a part shown only once signed
    setSel(id); setLinking(null); kept.current = null; outline('data-qp-on', id); const l = byId.get(id), el = id && elOf(id); if(!el) return;
    if(canType(l)){ el.setAttribute('contenteditable', 'true'); el.setAttribute('spellcheck', 'false'); el.querySelectorAll('[data-erp]').forEach(x => (QUOTE_FILLS[x.getAttribute('data-erp')] || QUOTE_FILL_BLOCKS[x.getAttribute('data-erp')]) && x.setAttribute('contenteditable', 'false')); }
    setOpened(s => new Set([...s, ...l.path]));
    if(fromPage) setTimeout(() => { const r = tree.current && tree.current.querySelector(`[data-qp-row="${id}"]`); if(r) r.scrollIntoView({block:'nearest'}); }, 30);
    else { const w = d.defaultView, r = el.getBoundingClientRect(); w.scrollTo({top:Math.max(0, w.scrollY + r.top - Math.max(80, (w.innerHeight - r.height) / 2)), behavior:'smooth'}); } };
  const onLoad = () => {
    const d = docOf(); if(!d || !d.body) return;
    const layerAt = (t) => { let e = t && t.nodeType === 3 ? t.parentElement : t; while(e && e !== d.documentElement){ const id = e.getAttribute && e.getAttribute('data-lid'); if(id && byId.has(id)) return id; e = e.parentElement; } return null; };
    const live = React.createRef(); live.current = null;
    d.addEventListener('pointerdown', sizing, true); new d.defaultView.ResizeObserver(() => grips()).observe(d.body);
    d.addEventListener('mousedown', e => { if(e.target.closest && e.target.closest('[data-qp-grip]')) return e.preventDefault(); const id = layerAt(e.target); if(id && id !== live.current){ live.current = id; pick(id, true); } }, true);
    d.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); live.current = null; }, true);
    d.addEventListener('mouseover', e => outline('data-qp-over', layerAt(e.target)), true); d.addEventListener('mouseleave', () => outline('data-qp-over', null));
    d.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-lid]'); if(el && byId.has(el.getAttribute('data-lid'))) change(el.getAttribute('data-lid'), {html:qpClean(el.innerHTML)}, 'html'); }, true);
    d.addEventListener('selectionchange', () => { const g = d.getSelection(); if(g.rangeCount && d.hasFocus()) kept.current = g.getRangeAt(0).cloneRange(); redraw(n => n + 1); });
    d.addEventListener('paste', e => { e.preventDefault(); d.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); }, true);
    d.addEventListener('keydown', e => { if(e.key === 'Enter'){ const g = d.getSelection(), n = g.anchorNode, li = n && (n.nodeType === 1 ? n : n.parentElement).closest('li'); if(li && !li.isContentEditable) return; if(li && li.getAttribute('contenteditable') !== 'true' && li.parentElement.isContentEditable) return;   // a new item
        e.preventDefault(); d.execCommand('insertLineBreak'); } else if(e.key === 'Escape'){ e.preventDefault(); pick(null); d.activeElement && d.activeElement.blur(); }
      else if((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z'){ e.preventDefault(); e.shiftKey ? step(next, past) : step(past, next); } }, true);
    if(keepY.current){ d.defaultView.scrollTo(0, keepY.current); keepY.current = 0; }
    if(sel && byId.has(sel)){ pick(sel, true); if(fresh.current === sel){ fresh.current = null; const x = elOf(sel); x.scrollIntoView({block:'nearest'}); x.focus({preventScroll:true}); } }
  };
  /* Text formatting: on the words selected in the layer, else on the whole text. The selection is kept while
     a menu or the color picker has the focus. */
  const [linking, setLinking] = React.useState(null), kept = React.useRef(null);
  const rangeIn = () => { const d = docOf(), el = sel && elOf(sel), g = d && d.getSelection(); if(!el || !g || !g.rangeCount) return null; const r = g.getRangeAt(0); return el.contains(r.commonAncestorContainer) ? r : null; };
  const words = () => { const r = rangeIn() || (kept.current && elOf(sel) && elOf(sel).contains(kept.current.commonAncestorContainer) ? kept.current : null); return r && !r.collapsed && r.toString().trim() ? r : null; };
  const saveHtml = (key) => { const el = elOf(sel); change(sel, {html:qpClean(el.innerHTML)}, `${key}${Date.now()}`); };
  // Runs `fn` with the words selected again, what the CRM fills in among them too.
  const onWords = (r, fn) => { const d = docOf(), el = elOf(sel), g = d.getSelection(), off = [...el.querySelectorAll('[contenteditable=false]')];
    el.focus({preventScroll:true}); g.removeAllRanges(); g.addRange(r); off.forEach(x => x.removeAttribute('contenteditable')); d.execCommand('styleWithCSS', false, false); fn(d, el); off.forEach(x => x.setAttribute('contenteditable', 'false'));
    if(g.rangeCount) kept.current = g.getRangeAt(0).cloneRange(); };
  const spans = (el, tag, css) => el.querySelectorAll(tag).forEach(f => { const x = el.ownerDocument.createElement('span'); x.setAttribute('style', css); x.append(...f.childNodes); x.querySelectorAll('span').forEach(y => y.style.removeProperty(css.split(':')[0])); f.replaceWith(x); });
  const format = (kind, v) => { const el = elOf(sel), r = words(); if(!el) return; const c = look();
    if(kind === 'size') return r ? (onWords(r, (d, e) => { d.execCommand('fontSize', false, '7'); spans(e, 'font[size]', `font-size:${v}px`); }), saveHtml('size')) : change(sel, {size:`${v}px`});
    if(kind === 'color') return r ? (onWords(r, (d, e) => { d.execCommand('foreColor', false, v); spans(e, 'font[color]', `color:${v}`); }), change(sel, {html:qpClean(el.innerHTML)}, 'wordColor')) : change(sel, {color:v});
    if(r){ onWords(r, (d) => d.execCommand(kind)); return saveHtml(kind); }
    change(sel, kind === 'bold' ? {weight: c.bold ? '400' : '700'} : kind === 'italic' ? {italic: c.italic ? 'normal' : 'italic'} : {underline: c.underline ? 'none' : 'underline'}); };
  const list = (tag) => { let el = elOf(sel); if(!qpCanList(el)) return; const d = docOf(), r = rangeIn() || d.createRange(); if(!el.contains(r.startContainer)) r.selectNodeContents(el);
    const css = /^(P|H[1-6])$/.test(el.tagName) ? qpBlockCss(el) : null; qpToggleList(el, r, tag);
    if(css) el = qpBlock(el, css);
    { const g = d.getSelection(), x = d.createRange(); x.selectNodeContents(el.querySelector('ul,ol') || el); x.collapse(false); while(x.startContainer.nodeType === 1 && x.startContainer.lastChild) x.setStart(x.startContainer.lastChild, x.startContainer.lastChild.nodeType === 3 ? x.startContainer.lastChild.length : x.startContainer.lastChild.childNodes.length); x.collapse(true); g.removeAllRanges(); g.addRange(x); kept.current = x.cloneRange(); }   // the cursor at its end
    change(sel, {html:qpClean(el.innerHTML), ...(css ? {block:css} : {})}, `list${Date.now()}`); el.focus({preventScroll:true}); };
  // The link at the cursor, else the layer's own (a button).
  const linkAt = () => { const el = sel && elOf(sel), r = rangeIn() || kept.current; if(!el) return null; const n = r && (r.startContainer.nodeType === 1 ? r.startContainer.childNodes[r.startOffset] || r.startContainer : r.startContainer), a = n && (n.nodeType === 1 ? n : n.parentElement); const x = a && a.closest && a.closest('a'); return x && el.contains(x) ? x : el.tagName === 'A' ? el : null; };
  const saveLink = (url) => { const el = elOf(sel), a = linkAt(), href = qpHref(url), r = words(); setLinking(null); if(!el) return;
    if(a === el){ if(href) change(sel, {href}); return; }
    if(a){ if(href) a.setAttribute('href', href); else a.replaceWith(...a.childNodes); return saveHtml('link'); }
    if(!href) return;
    const at = r || (() => { const x = docOf().createRange(); x.selectNodeContents(el); return x; })();
    onWords(at, (d, e) => { d.execCommand('createLink', false, href); e.querySelectorAll('a[href]').forEach(x => { if(x.getAttribute('href') === href && !x.className){ x.setAttribute('style', 'color:inherit;text-decoration:underline'); if(/^http/.test(href)){ x.setAttribute('target', '_blank'); x.setAttribute('rel', 'noopener'); } } }); }); saveHtml('link'); };
  // How the text at the cursor looks: what the toolbar shows.
  const look = () => { const el = sel && elOf(sel); if(!el) return {}; const r = words() || rangeIn(), n = r && (r.startContainer.nodeType === 1 ? r.startContainer.childNodes[r.startOffset] || r.startContainer : r.startContainer);
    let x = n && el.contains(n) ? (n.nodeType === 1 ? n : n.parentElement) : el; const w = el.ownerDocument.defaultView, c = w.getComputedStyle(x), up = []; for(let y = x; y; y = y === el ? null : y.parentElement) up.push(y);
    const ul = up.find(y => y !== el && /^(UL|OL)$/.test(y.tagName));
    return {size:Math.round(parseFloat(c.fontSize)), bold:Number(c.fontWeight) >= 600, italic:c.fontStyle === 'italic', underline:up.some(y => /underline/.test(w.getComputedStyle(y).textDecorationLine)), list:ul ? ul.tagName : '', color:qpRgb(c.color), link:!!linkAt()}; };
  if(error) return <EmptyState compact title="This page is missing"/>;
  if(!base) return <div style={{padding:24, flex:1}}><SkeletonLines/></div>;
  const el = picked && elOf(picked.id), cs = el && el.ownerDocument.defaultView.getComputedStyle(el), e = (picked && layerEdits[picked.id]) || {};
  const scale = box.w ? Math.min(1, box.w / QP_W) : 1, colors = (edits || {}).colors || {};
  const tool = (icon, tip, onClick, off) => <button type="button" data-tip={tip} aria-label={tip} disabled={off} onClick={onClick} style={{...TOOL_ICON_BUTTON, border:'none', opacity: off ? .35 : 1, cursor: off ? 'default' : 'pointer'}}><Icon name={icon} size={15} color={T.gray600}/></button>;
  const word = {fontSize:12.5, color:T.attioMuted, whiteSpace:'nowrap'}, dot = (label, v, k) => <span style={{display:'inline-flex', alignItems:'center', gap:6}}><span style={word}>{label}</span><QpColor label={label} value={v} onChange={(x)=>change(picked.id, {[k]:x})}/></span>;
  const l0 = picked ? look() : {}, canList = qpCanList(el), bar = <span style={{width:1, height:16, background:T.borderStrong, margin:'0 4px'}}/>;
  const fmt = (id, tip, on, run, off) => <button key={id} type="button" data-tip={tip} aria-label={tip} aria-pressed={!!on} disabled={off} onMouseDown={x=>x.preventDefault()} onClick={run}
    style={{width:28, height:28, border:'none', borderRadius:6, padding:0, background: on ? T.headerBg : 'transparent', boxShadow: on ? `inset 0 0 0 1px ${T.borderStrong}` : 'none', display:'inline-flex', alignItems:'center', justifyContent:'center', fontSize:13, fontFamily:'inherit', color:T.attioText, opacity: off ? .35 : 1, cursor: off ? 'default' : 'pointer'}}>
    {id === 'ul' || id === 'ol' ? <Icon name={id === 'ul' ? 'bulletList' : 'numberList'} size={15} color={T.attioText}/> : RICH_TOOLS.find(t => t.id === id).label}</button>;
  const rows = (list, depth) => list.flatMap(l => [<QpLayerRow key={l.id} l={{...l, fill:fillOf(l), name:nameOf(l)}} depth={depth} open={opened.has(l.id)} on={sel === l.id} hidden={!!(layerEdits[l.id] || {}).hidden} onPick={(id)=>pick(id)} onOver={(id)=>outline('data-qp-over', id)}
      onOpen={(id)=>setOpened(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; })} onHide={(id)=>change(id, {hidden:!(layerEdits[id] || {}).hidden})}/>, ...(opened.has(l.id) ? rows(l.children, depth + 1) : [])]);
  return (
    <div data-qp-editor="" style={{flex:1, minWidth:0, minHeight:0, display:'flex'}}>
      <div ref={tree} role="tree" aria-label="Layers" style={{width:QP_LAYERS_W, flexShrink:0, borderRight:`1px solid ${T.border}`, overflowY:'auto', padding:8, boxSizing:'border-box'}}>{rows(layers, 0)}</div>
      <div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column'}}>
        <div style={{height:44, flexShrink:0, display:'flex', alignItems:'center', gap:14, padding:'0 8px 0 14px', borderBottom:`1px solid ${T.border}`}}>
          {picked ? <>
            <span style={{fontSize:12.5, fontWeight:500, color:T.attioText, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{nameOf(picked)}</span>
            {(picked.type === 'text' || picked.type === 'button') && !fillOf(picked) && <span style={{display:'inline-flex', alignItems:'center', gap:2, flexShrink:0}}>
              <span style={{width:64, marginRight:4}}><Dropdown required value={String(l0.size || '')} ariaLabel="Text Size" minPanelWidth={76} controlStyle={{...fieldControl, height:28, boxSizing:'border-box', fontSize:12.5, padding:'0 8px'}}
                options={[...new Set([...QP_SIZES, ...(l0.size ? [l0.size] : [])])].sort((a, b) => a - b).map(n => ({value:String(n), label:String(n)}))} onChange={(v)=>format('size', Number(v))}/></span>
              {fmt('bold', 'Bold', l0.bold, () => format('bold'))}{fmt('italic', 'Italic', l0.italic, () => format('italic'))}{fmt('underline', 'Underline', l0.underline, () => format('underline'))}
              {bar}{fmt('ol', 'Numbered List', l0.list === 'OL', () => list('OL'), !canList)}{fmt('ul', 'Bulleted List', l0.list === 'UL', () => list('UL'), !canList)}
              {bar}<span style={{position:'relative', display:'inline-flex'}}>{fmt('link', 'Link', l0.link, () => { const a = linkAt(); setLinking({url:a ? a.getAttribute('href') || '' : '', own: !!a && a === elOf(sel), had:!!a}); }, picked.type === 'button' && el && el.tagName !== 'A')}
                {linking && <LinkBox {...linking} onSave={saveLink} onClose={()=>setLinking(null)}/>}</span>{bar}
            </span>}
            {!['image', 'locked'].includes(picked.type) && <span style={{display:'inline-flex', alignItems:'center', gap:6}}><span style={word}>Text</span><QpColor label="Text color" value={l0.color || (cs && qpRgb(cs.color))} onChange={(v)=>format('color', v)}/></span>}
            {!['image', 'locked'].includes(picked.type) && dot('Background', e.background || (cs && qpRgb(cs.backgroundColor)), 'background')}
            {picked.type === 'text' && !picked.children.length && <div style={{width:136, flexShrink:0}}><Dropdown required value={fillOf(picked)} ariaLabel="Fill From" placeholder="Fill from quote" controlStyle={{...fieldControl, height:28, boxSizing:'border-box', fontSize:12.5}}
              options={[{value:'', label:'Own text'}, ...Object.entries(QUOTE_FILLS).map(([value, label]) => ({value, label}))]} onChange={(v)=>{ change(picked.id, {fill:v || ''}); if(quote){ keepY.current = docOf().scrollingElement.scrollTop; setBuild(n => n + 1); } }}/></div>}
            {picked.added && tool('trash', 'Delete Text Area', ()=>removeText(picked.id))}
            {picked.type === 'fill' && <span style={word}>Filled from the quote</span>}
            {picked.type === 'locked' && <Icon name="lock" size={13} color={T.gray600}/>}
          </> : <>
            <span style={word}>Page colors</span>
            <span style={{display:'inline-flex', alignItems:'center', gap:6}}>{base.colors.map(c => <QpColor key={c.key} label={c.name} value={colors[c.key] || c.value} onChange={(v)=>setColor(c, v)}/>)}</span>
          </>}
          <span style={{flex:1}}/>
          <span style={{display:'inline-flex', alignItems:'center'}}>
            {tool('textLayer', 'Add Text Area', addText)}{bar}
            {tool('undo', 'Undo', ()=>step(past, next), !past.current.length)}{tool('redo', 'Redo', ()=>step(next, past), !next.current.length)}
            {onReplace && tool('files', 'Replace Page', onReplace)}
          </span>
        </div>
        <div ref={host} style={{flex:1, minHeight:0, overflow:'hidden', background:T.headerBg}}>
          <iframe key={build} ref={frame} title="Page" srcDoc={html} onLoad={onLoad} style={{display:'block', width:Math.max(QP_W, box.w || QP_W), height: box.h ? box.h / scale : '100%', border:'none', background:'#fff', transform:`scale(${scale})`, transformOrigin:'0 0'}}/>
        </div>
      </div>
    </div>
  );
}
/* Where a page starts (2026-12-29, Mohsin): Free Text, or an HTML file, chosen or dropped anywhere here.
   `onPage({pageId, fileName, pageEdits})`. */
function QuotePageStart({onPage}){
  const ref = React.useRef(null), [over, setOver] = React.useState(false), [error, setError] = React.useState('');
  const take = (f) => { if(!f) return; if(!/\.html?$/i.test(f.name)) return setError('Choose an HTML file.'); if(f.size > MAX_PAGE_BYTES) return setError('The file is larger than 3 MB.');
    f.text().then(t => { if(!isHtmlPage(t)) return setError('This file has no page in it.'); setError(''); onPage({pageId:keepQuotePage(t), fileName:f.name, pageEdits:{}}); }).catch(() => setError('The file could not be read.')); };
  const card = (icon, label, onClick, on) => <button type="button" className="hof-press" onClick={onClick} style={{width:220, height:132, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:12, border:`1px solid ${on ? T.blue : T.borderStrong}`, borderRadius:12, background:'#fff', cursor:'pointer', fontFamily:'inherit', fontSize:14, fontWeight:500, color:T.attioText}}>
    <Icon name={icon} size={22} color={T.gray600}/>{label}</button>;
  return (
    <div style={{flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:14, padding:24}}
      onDragOver={e=>{ e.preventDefault(); setOver(true); }} onDragLeave={()=>setOver(false)} onDrop={e=>{ e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}>
      <div style={{display:'flex', flexWrap:'wrap', justifyContent:'center', gap:16}}>
        {card('textLayer', 'Free Text', ()=>onPage({pageId:QUOTE_TEXT_PAGE, fileName:'', pageEdits:{body:''}}))}
        {card('files', over ? 'Drop the file' : 'Upload HTML', ()=>ref.current.click(), over)}
      </div>
      <input ref={ref} type="file" accept=".html,.htm,text/html" style={{display:'none'}} onChange={e=>{ take(e.target.files[0]); e.target.value = ''; }}/>
      {error && <span role="alert" style={{fontSize:12.5, color:T.red}}>{error}</span>}
    </div>);
}
/* Free Text: the page written in place, on the letterhead, with the document editor's toolbar (documents.jsx
   DocumentBuilder). `template`: Fetch Property; a quote: Add Record Info, from its record (`target`) to start with.
   The Payment Plan and Signature have steps of their own, so they aren't put in the text. */
function QuoteTextEditor({body, onChange, quote, template, target, onReplace}){
  const hub = useRecordHub(), brand = orgBrand(), [bar, setBar] = React.useState(null), [adding, setAdding] = React.useState(false), insertRef = React.useRef(null);
  const put = (html) => { const insert = insertRef.current; setAdding(false); if(insert) setTimeout(() => insert(html), 0); };
  const line = {fontSize:13, color:T.attioText, fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'}, soft = {color:T.attioMuted};
  const tools = ({insert, keep}) => <>
    <button type="button" onMouseDown={e=>{ e.preventDefault(); keep(); }} onClick={()=>{ insertRef.current = insert; setAdding(true); }} style={{...btnSecondarySm, height:26, padding:'0 10px'}}><Icon name="contacts" size={12} color={T.gray600}/> {template ? 'Fetch Property' : 'Add Record Info'}</button>
    {onReplace && <button type="button" onClick={onReplace} style={{...btnSecondarySm, height:26, padding:'0 10px'}}><Icon name="files" size={12} color={T.gray600}/> Replace Page</button>}</>;
  return (
    <div style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column'}}>
      <div ref={setBar} style={{padding:'4px 16px', borderBottom:`1px solid ${T.border}`, background:'#fff', flexShrink:0, minHeight:34, display:'flex', alignItems:'center'}}/>
      <div style={{flex:1, minHeight:0, overflowY:'auto', background:T.headerBg, padding:'24px 20px'}}>
        <div style={{maxWidth:DOC_PAGE_W, margin:'0 auto'}}>
          <BrandedDocument brand={brand} label="Quote" number="" noNumber beneathLogo={<div style={{display:'flex', flexDirection:'column', gap:2}}>
              <span style={line}><span style={soft}>#</span> {quote.number}</span><span style={line}>{qpDate(new Date())}</span>{quote.validUntil && <span style={line}><span style={soft}>Valid until</span> {qpDate(quote.validUntil)}</span>}</div>}>
            <div style={{padding:'20px 24px 24px'}}><RichTextEditor page sizes images tools={tools} toolbarTarget={bar} value={body || ''} onChange={onChange} minHeight={380} placeholder="Start writing…" ariaLabel="Quote page"/></div>
          </BrandedDocument>
        </div>
      </div>
      {adding && (template ? <FetchPropertyModal data={hub.data} onCancel={()=>setAdding(false)} onPick={(key, label)=>put(`${emailTokenHtml(key, label)}&nbsp;`)}/>
        : <RecordInfoModal defaultRecord={target} onCancel={()=>setAdding(false)} onSave={({fields})=>put(recordInfoText(fields))}/>)}
    </div>);
}

Object.assign(window, {QUOTE_PAGE_FILES, QUOTE_FILLS, keepQuotePage, stageQuotePage, keepStagedPage, downloadQuotePage, quotePagePdf, loadQuotePage, quotePageBase, quoteLayers, quotePageRows, quotePageFill, quotePerson, buildQuotePage, QuotePageView, QuotePageEditor, QuotePageStart, QuoteTextEditor, QUOTE_TEXT_PAGE, printQuotePage, qpFlat});
