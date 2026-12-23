/* headerSearch.jsx — the header's search (2026-12-23, Mohsin, from a sketch: "Sketch it first", then
   "compact like Apple"; the middle was tried: "it doesn't make any sense"): one quiet field at the left of the header, "Search or Ask", which opens
   the search large over the page, as Spotlight does — by a click or ⌘K (Ctrl K on Windows). It was
   Find or Ask, which did nothing.

   What it finds (globalSearch):
     Records — leads, deals and customers by name, email or phone, only those the person may see
       (recordHub.jsx hubSeen); a record opens on its full page. Best matches first, eight at most.
     Pages — the CRM's pages and its Settings pages, only those the person may open (nav.jsx).
     Ask Spring — always last: what's typed goes to Spring full screen (spring.jsx), for someone with
       Spring → Dashboard and Ask Spring in Searches.
   Before anything is typed: Recent — the records this person opened last, kept in this browser
   (`hof-erp-recent-records:<branch>:<person>`; read from the address, router.jsx).
   ↑ ↓ Enter Esc. From the ERP home it opens the CRM on what's picked. */

const RECENT_RECORDS_MAX = 8;
const recentRecordsKey = () => `hof-erp-recent-records:${ACTIVE_CRM.id}:${String(CURRENT_USER.email || '').toLowerCase()}`;
const recentRecords = () => { try { return JSON.parse(window.localStorage.getItem(recentRecordsKey())) || []; } catch(e){ return []; } };
const recentRecordAdd = (object, id) => { try {
  const rest = recentRecords().filter(r => !(r.object === object && String(r.id) === String(id)));
  window.localStorage.setItem(recentRecordsKey(), JSON.stringify([{object, id}, ...rest].slice(0, RECENT_RECORDS_MAX)));
} catch(e){} };

const searchFold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// How well a name answers what's typed: 0 the name itself … 3 somewhere in it; null: not at all.
const searchNameScore = (name, q) => { const n = searchFold(name);
  return n === q ? 0 : n.startsWith(q) ? 1 : n.split(/[^\p{L}\p{N}]+/u).some(w => w.startsWith(q)) ? 2 : n.includes(q) ? 3 : null; };
const recordResult = (object, r) => ({kind:'record', key:`${object}:${r.id}`, object, id:r.id, record:r, name:r.name || '—', sub:String(r.email || r.phone || '').trim(), meta:typeSingular(object, 'Record')});
function searchPages(hub){
  const main = navWithObjects(CRM_NAV_DEFAULT(), (hub.data || {}).objects).flatMap(e => e.hidden ? [] : e.group ? e.items.filter(i => !i.hidden) : [e])
    .filter(i => navCan(i.id)).map(i => ({kind:'page', key:i.id, id:i.id, name:i.label, icon:i.icon, meta:''}));
  const settings = CRM_SETTINGS_NAV.flatMap(g => g.items).filter(i => settingsPageCan(i.id)).map(i => ({kind:'page', key:i.id, id:i.id, name:i.label, icon:i.icon, meta:'Settings'}));
  return [...main, ...settings];
}
// → [{title, items}] for what's typed; nothing typed: the recent records.
function globalSearch(hub, text){
  const q = searchFold(text), seen = hubSeen(hub), objects = hubObjects().filter(recordTypeCan);
  if(!q){
    const items = recentRecords().filter(x => objects.includes(x.object)).map(x => { const r = (seen[x.object] || []).find(y => String(y.id) === String(x.id)); return r && recordResult(x.object, r); }).filter(Boolean);
    return items.length ? [{title:'Recent', items}] : [];
  }
  const digits = /^[+\d\s().-]+$/.test(q) ? q.replace(/\D/g, '') : '';
  const found = objects.flatMap((object, o) => (seen[object] || []).map(r => {
    const name = searchNameScore(r.name, q), email = searchFold(r.email);
    const score = name != null ? name : email.startsWith(q) ? 4 : digits.length >= 3 && String(r.phone || '').replace(/\D/g, '').includes(digits) ? 5 : q.length >= 3 && email.includes(q) ? 6 : null;
    return score == null ? null : {score, o, r, object};
  }).filter(Boolean)).sort((a, b) => a.score - b.score || String(a.r.name).localeCompare(String(b.r.name)) || a.o - b.o).slice(0, 8).map(x => recordResult(x.object, x.r));
  const pages = searchPages(hub).map(p => ({p, score:searchNameScore(p.name, q)})).filter(x => x.score != null && (x.score < 3 || q.length >= 3))
    .sort((a, b) => a.score - b.score || (a.p.meta ? 1 : 0) - (b.p.meta ? 1 : 0)).slice(0, 5).map(x => x.p);
  return [...(found.length ? [{title:'Records', items:found}] : []), ...(pages.length ? [{title:'Pages', items:pages}] : [])];
}

function SearchWindow({hub, canAsk, onClose}){
  const [text, setText] = React.useState(''), [cursor, setCursor] = React.useState(0);
  const root = React.useRef(null), list = React.useRef(null);
  useExitGhost(root, [{opacity:1}, {opacity:0}], 120);
  useEscapeClose(onClose);
  const groups = React.useMemo(() => globalSearch(hub, text), [hub, text]);
  const said = text.trim();
  const shown = canAsk ? [...groups, {title:'', items:[{kind:'spring', key:'spring', name: said ? `Ask Spring “${said}”` : 'Ask Spring', meta:''}]}] : groups;
  const items = shown.flatMap(g => g.items), at = Math.min(cursor, items.length - 1);
  React.useEffect(() => { const el = list.current && list.current.querySelector('[aria-selected="true"]'); if(el) el.scrollIntoView({block:'nearest'}); }, [at, shown.length]);
  const pick = (it) => { if(!it) return; onClose();
    if(it.kind === 'spring') return openSpring(said);
    if(it.kind === 'page') return it.id === 'settings' ? openSettingsPage() : hub.openPage(it.id);
    hub.openPage(it.object); hub.openRecord(it.object, it.id, 'full'); };
  const onKey = (e) => {
    if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); onClose(); }
    else if(e.key === 'ArrowDown'){ e.preventDefault(); setCursor(Math.min(at + 1, items.length - 1)); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); setCursor(Math.max(at - 1, 0)); }
    else if(e.key === 'Enter' && !e.nativeEvent.isComposing){ e.preventDefault(); pick(items[at]); }
    else if(e.key === 'Tab') e.preventDefault();   // the field keeps the keyboard; ↑ ↓ walk the list
  };
  let i = -1;
  return ReactDOM.createPortal(
    <div ref={root} role="dialog" aria-modal="true" aria-label="Search" onMouseDown={onClose} style={{position:'fixed', inset:0, zIndex:140, display:'flex', justifyContent:'center', alignItems:'flex-start', padding:'14vh 16px 16px'}}>
      <div className="hof-backdrop-in" style={{position:'absolute', inset:0, background:'rgba(16,24,40,.18)'}}/>
      <div className="hof-card-in" onMouseDown={e=>e.stopPropagation()} style={{position:'relative', width:600, maxWidth:'100%', background:'#fff', borderRadius:16, overflow:'hidden', boxShadow:'0 24px 64px rgba(16,24,40,.22), 0 0 0 1px rgba(16,24,40,.06)'}}>
        <div style={{display:'flex', alignItems:'center', gap:12, height:54, padding:'0 18px', borderBottom: shown.length || said ? `1px solid ${T.border}` : 'none'}}>
          <Icon name="search" size={18} color={T.gray600}/>
          <input autoFocus value={text} onChange={e=>{ setText(e.target.value); setCursor(0); }} onKeyDown={onKey} placeholder={canAsk ? 'Search or Ask' : 'Search'} aria-label={canAsk ? 'Search or Ask' : 'Search'}
            role="combobox" aria-expanded={items.length > 0} aria-controls="hof-search-results" aria-activedescendant={items.length ? `hof-search-${at}` : undefined}
            style={{flex:1, minWidth:0, border:'none', outline:'none', boxShadow:'none', background:'transparent', padding:0, fontSize:17, color:T.attioText, fontFamily:'inherit'}}/>
        </div>
        {(shown.length > 0 || said) && <div ref={list} id="hof-search-results" role="listbox" aria-label="Results" style={{maxHeight:'min(440px, 62vh)', overflowY:'auto', padding:6}}>
          {said && !groups.length && <div style={{padding:'10px 12px', fontSize:13, color:T.attioMuted}}>No results</div>}
          {shown.map(g => <React.Fragment key={g.title || 'spring'}>
            {g.title ? <div style={{padding:'10px 12px 4px', fontSize:12, color:T.attioMuted}}>{g.title}</div> : groups.length > 0 && <div style={{height:1, background:T.border, margin:'6px 12px'}}/>}
            {g.items.map(it => { i += 1; const n = i, on = n === at; return (
              <div key={it.key} id={`hof-search-${n}`} role="option" data-hof-hover="" aria-selected={on} onMouseMove={()=>{ if(!on) setCursor(n); }} onMouseDown={e=>e.preventDefault()} onClick={()=>pick(it)}
                style={{display:'flex', alignItems:'center', gap:12, height:40, padding:'0 12px', borderRadius:10, cursor:'pointer', background: on ? HOVER_TINT.light : 'transparent'}}>
                <span style={{width:24, flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center'}}>
                  {it.kind === 'record' ? <RecordAvatar name={it.name} photo={it.record.photo} size={24}/> : it.kind === 'spring' ? <SpringMark w={20}/> : <Icon name={it.icon} size={16} color={T.gray600}/>}</span>
                <span style={{fontSize:14, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', minWidth:0}}>{it.name}</span>
                {it.sub && <span style={{fontSize:12.5, color:T.attioMuted, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', minWidth:0, flex:'0 10 auto'}}>{it.sub}</span>}
                {it.meta && <span style={{marginLeft:'auto', paddingLeft:12, flexShrink:0, fontSize:12.5, color:T.attioMuted}}>{it.meta}</span>}
              </div>); })}
          </React.Fragment>)}
        </div>}
      </div>
    </div>, document.body);
}

/* The field in the header: a button that reads as a field. `here`: whether this header is the one on
   screen (the CRM's stays mounted under the ERP home) — ⌘K opens only that one's. */
const MAC_KEYS = /Mac|iPhone|iPad/.test(navigator.platform || '');
function HeaderSearch({context}){
  const hub = useRecordHub(), [open, setOpen] = React.useState(false), field = React.useRef(null);
  const canAsk = context === 'crm' && springCan('dashboard') && springCan('search');
  const label = canAsk ? 'Search or Ask' : 'Search';
  React.useEffect(() => {
    const key = (e) => { if((MAC_KEYS ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === 'k' && field.current && field.current.offsetParent){ e.preventDefault();
      // Over a window that covers the page (a form being filled in) it stays closed: the field itself is out of reach.
      const r = field.current.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      setOpen(o => o ? false : field.current.contains(top)); } };
    const seen = (r) => { if(r && r.area === 'crm' && r.record && HUB_OBJECTS.includes(r.page)) recentRecordAdd(r.page, r.record.id); };
    window.addEventListener('keydown', key); const stop = ROUTER.watch(seen);
    return () => { window.removeEventListener('keydown', key); stop(); };
  }, []);
  if(!hub || crmNoAccess()) return null;   // the search is the CRM's: none for someone with no CRM branch
  return <>
    <button ref={field} type="button" onClick={()=>setOpen(true)} aria-label={label} aria-haspopup="dialog" data-tip={MAC_KEYS ? '⌘K' : 'Ctrl K'}
      style={{width:280, minWidth:120, flexShrink:1, height:28, border:'none', borderRadius:8, background:T.headerBg, display:'flex', alignItems:'center', gap:8, padding:'0 10px', cursor:'text', fontFamily:'inherit', fontSize:13, color:T.gray600}}>
      <Icon name="search" size={13} color={T.gray600}/>{label}
    </button>
    {open && <SearchWindow hub={hub} canAsk={canAsk} onClose={()=>setOpen(false)}/>}
  </>;
}

Object.assign(window, {HeaderSearch, globalSearch, recentRecords});
