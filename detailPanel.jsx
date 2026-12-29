/* HOF Pulse ERP — Detail panels: the side panel over a page (PageSidePanel), its label | value rows
   (PanelFields) and a template's detail panel (DetailPanel); and an amount as text (fmtMoney).
   They came from services.jsx, removed on 2026-12-29 with Services (quotePages.jsx). */

// Whole amounts as they are; a fraction (a discount, VAT, an installment) to two decimals.
const fmtMoney = (n, currency = defaultCurrency()) => n === '' || n == null || isNaN(n) ? ''
  : `${currency} ${Number.isInteger(Number(n)) ? formatAmount(Number(n)) : Number(n).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2})}`;

/* A side panel over the page (a quote, a template, an activity on the Tools pages): the Contact
   side panel's header — its title only, no subtitle (panels carry none) — its content scrolling
   below. `divided`: a separator under the header. Escape closes it. */
// A detail panel's width to start with (DETAIL_SIDE_W): a form's, 560 (2026-12-10, as before 2026-11-27); a page shown in it, PANEL_DOC.
const DETAIL_SIDE_W = PANEL_FORM;
function PageSidePanel({title, onClose, menuItems, children, width = DETAIL_SIDE_W, divided, switcher}){
  useEscapeClose(onClose);
  return (
    <ContentSidePanel width={width} zIndex={75} style={{background:'#fff', borderLeft:`1px solid ${T.border}`, boxShadow:'-8px 0 24px rgba(16,24,40,.08)', display:'flex', flexDirection:'column'}}>
      <div style={divided ? {borderBottom:`1px solid ${T.border}`, flexShrink:0} : {flexShrink:0}}><SidePanelHeader title={title} onClose={onClose} menuItems={menuItems} switcher={switcher}/></div>
      <div style={{flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden'}}>{children}</div>
    </ContentSidePanel>
  );
}
/* A detail panel's structured information: label | value rows, as a record panel's properties. */
function PanelFields({rows}){
  return (
    <div>
      {rows.filter(Boolean).map(([label, value]) => (
        <div key={label} style={{display:'flex', alignItems:'baseline', gap:12, padding:'7px 0', borderBottom:`1px solid ${T.attioLine}`, minHeight:32}}>
          <span style={{width:120, flexShrink:0, fontSize:12.5, color:T.attioMuted}}>{label}</span>
          <span style={{fontSize:13, color:T.attioText, minWidth:0, overflowWrap:'anywhere', fontVariantNumeric:'tabular-nums'}}>{value === '' || value == null ? '—' : dateShown(value)}</span>
        </div>
      ))}
    </div>
  );
}
/* A template's detail panel: one title, a separator, its fields (label | value), then its content. */
function DetailPanel({title, onClose, menuItems, width, fields, children, switcher}){
  return (
    <PageSidePanel width={width} title={title} onClose={onClose} menuItems={menuItems} switcher={switcher} divided>
      <div style={{flex:1, overflowY:'auto', padding:'8px 20px 24px', display:'flex', flexDirection:'column', gap:18}}>
        {fields && <PanelFields rows={fields}/>}
        {children}
      </div>
    </PageSidePanel>
  );
}

Object.assign(window, {DETAIL_SIDE_W, PageSidePanel, PanelFields, DetailPanel, fmtMoney});
