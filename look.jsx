/* ── Compact look (2026-12-25, a trial for Mohsin: "more compact, clean … cute, and like something even
   more finished … also with micro interactions") ──
   Scope: how the CRM looks and moves, nothing else — the same screens, words, order, permissions and
   behaviour. Colours and cleanliness come from the "Dashboards by role" page he liked.
   Loaded right before shared.jsx. On unless the page is a public one (#f~ #s~ #q~).
   How: as React creates an element its inline style passes through `lookStyle` —
     · colours by role (text, fill, line, icon): one ink, two greys (both readable on white), one blue,
       one green, one red, hairlines a step lighter;
     · spacing, control heights and text a step down, all by the same scale; corners a step rounder;
     · shadows softer and wider;
   and the CSS below draws the frame (the page a white rounded sheet on a soft ground, side panels
   against the page's edge), tables, links and tabs. The small movements are in motion.jsx ("Compact look").
   What a client receives keeps its own look: anything inside a component marked `hofOwnLook`
   (lkInOwnLook). `hofKeepSize` on a component keeps its own sizes (it measures itself), its
   colours still follow. */
const LOOK_ON = !/^#(f|s|q)~/.test(window.location.hash || '');
const lkInternals = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
const LK = {ink:'#14151A', mute:'#5C5E6A', faint:'#737582', icon:'#5C5E6A', iconFaint:'#9A9CA8',
  line:'#ECEDF2', lineStrong:'#E1E3EA', lineDeep:'#CBCED8', soft:'#F4F5F8', softer:'#F7F8FA', sunk:'#ECEDF2', ground:'#F1F2F6',
  blue:'#1F47FF', blueSoft:'#EAEFFF', green:'#12A150', greenText:'#0B7A47', greenSoft:'#E6F7ED',
  red:'#D0341B', redSoft:'#FFF1EE', orangeText:'#A84300'};

/* Exact colours first, then the greys by how light they are. Everything else (avatars, tags, charts,
   Spring's orange, a brand's own colours) stays as it is. */
const LK_BLUES = new Set(['#1869EC', '#2B6DF1', '#0C6FFF', '#2F6BFF', '#3A5BF9', '#0A77FF']);
const LK_BLUE_SOFT = new Set(['#EAF2FE', '#E9F0FE', '#EEF2FF']);
const LK_REDS = new Set(['#D92D20', '#E5484D', '#C5221F', '#E0301E']), LK_RED_SOFT = new Set(['#FEF3F2', '#FCE8E6']);
const LK_GREENS = new Set(['#0E9F6E', '#027A48', '#137333', '#12A150']), LK_GREEN_SOFT = new Set(['#ECFDF3']);
function lookHex(hex, role){
  const h = hex.length === 4 ? '#' + hex.slice(1).split('').map(c => c + c).join('') : hex, H = h.toUpperCase();
  if(H.length !== 7) return hex;
  if(LK_BLUES.has(H)) return LK.blue;
  if(LK_BLUE_SOFT.has(H)) return LK.blueSoft;
  if(LK_REDS.has(H)) return LK.red;
  if(LK_RED_SOFT.has(H)) return LK.redSoft;
  if(LK_GREENS.has(H)) return role === 'text' ? LK.greenText : LK.green;
  if(LK_GREEN_SOFT.has(H)) return LK.greenSoft;
  const r = parseInt(H.slice(1, 3), 16), g = parseInt(H.slice(3, 5), 16), b = parseInt(H.slice(5, 7), 16);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 510;
  if(max - min > (l > .88 ? 10 : 14)) return hex;      // a colour, not a grey
  if(role === 'text') return l < .2 ? LK.ink : l < .5 ? LK.mute : l < .75 ? LK.faint : hex;
  if(role === 'icon') return l < .2 ? LK.ink : l < .5 ? LK.icon : l < .75 ? LK.iconFaint : hex;
  if(role === 'line') return l < .2 ? LK.ink : l < .6 ? hex : l < .86 ? LK.lineDeep : l < .915 ? LK.lineStrong : l < .995 ? LK.line : hex;
  return l < .12 ? LK.ink : l < .88 ? hex : l < .945 ? LK.sunk : l < .972 ? LK.soft : l < .998 ? LK.softer : hex;
}
const LK_HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
const lkMemo = {text:new Map(), fill:new Map(), line:new Map(), icon:new Map()};
function lookColor(v, role){
  if(typeof v !== 'string' || v.indexOf('#') < 0 || v.indexOf('url(') >= 0) return v;
  const m = lkMemo[role]; let out = m.get(v);
  if(out === undefined){ out = v.replace(LK_HEX, (h) => lookHex(h, role)); if(m.size > 3000) m.clear(); m.set(v, out); }
  return out;
}

/* One scale for the whole product. Vertical space tightens more than horizontal; negative values (a list
   pulled to its panel's edges) follow the same scale, so they keep cancelling out. */
const lkStep = (table) => (n) => { const a = Math.abs(n), s = n < 0 ? -1 : 1; if(table[a] != null) return s * table[a]; return a > 48 || a < 7 ? n : s * Math.round(a * .82); };
const LK_V = lkStep({7:6, 8:7, 9:7, 10:8, 11:9, 12:10, 13:10, 14:11, 15:12, 16:13, 18:14, 20:16, 22:18, 24:20, 28:22, 32:26, 40:32});
const LK_H = lkStep({7:7, 8:8, 9:9, 10:10, 11:11, 12:11, 13:12, 14:12, 15:13, 16:14, 18:15, 20:16, 22:18, 24:20, 28:24, 30:29, 32:30, 34:32, 36:32, 40:34, 44:44});
const LK_GAP = lkStep({7:6, 8:7, 9:8, 10:8, 11:9, 12:10, 13:10, 14:11, 16:13, 18:14, 20:16, 24:20, 28:22, 32:26});
const LK_HEIGHT = {29:28, 30:28, 32:28, 34:30, 36:32};
const LK_FONT = {13.5:13, 14:13, 14.5:13.5, 15:14, 16:15, 17:16, 18:17, 20:18, 22:20, 24:21, 26:23, 28:24};
const LK_RADIUS = {3:4, 4:5, 5:6, 6:8, 7:8, 8:9, 9:10, 10:12, 12:16, 14:17, 16:18};
const lkPx = (v) => typeof v === 'number' ? v : typeof v === 'string' && /^-?[\d.]+(px)?$/.test(v.trim()) ? parseFloat(v) : null;
const lkSides = new Map();
// "a b c d" of plain lengths, each by its side; anything with calc() or % is left alone.
function lookSides(v){
  if(typeof v === 'number') return null;
  let out = lkSides.get(v); if(out !== undefined) return out;
  const parts = String(v).trim().split(/\s+/);
  if(parts.length < 1 || parts.length > 4 || parts.some(p => p !== 'auto' && lkPx(p) == null)) out = v;
  else { const f = (p, i) => p === 'auto' ? p : `${(i % 2 ? LK_H : LK_V)(lkPx(p))}px`; const four = parts.length === 1 ? [parts[0], parts[0]] : parts; out = four.map(f).join(' '); }
  if(lkSides.size > 3000) lkSides.clear(); lkSides.set(v, out); return out;
}
const lookRadius = (v) => { const n = lkPx(v); if(n != null) return LK_RADIUS[n] != null ? (typeof v === 'number' ? LK_RADIUS[n] : `${LK_RADIUS[n]}px`) : v;
  return typeof v === 'string' && /^[\d.px\s]+$/.test(v) ? v.trim().split(/\s+/).map(p => { const x = lkPx(p); return x != null && LK_RADIUS[x] != null ? `${LK_RADIUS[x]}px` : p; }).join(' ') : v; };
const LK_SHADOW = (v) => {
  if(typeof v !== 'string' || v.indexOf('16,24,40') < 0) return lookColor(v, 'line');
  const blur = +(v.match(/^-?\d+(?:px)?\s+-?\d+px\s+(\d+)px/) || [])[1] || 0;
  if(/^-\d+px 0 /.test(v)) return '-12px 0 40px rgba(20,21,26,.07)';
  if(blur >= 40) return '0 24px 64px rgba(20,21,26,.18), 0 2px 8px rgba(20,21,26,.05)';
  if(blur >= 12) return '0 10px 32px rgba(20,21,26,.10), 0 2px 6px rgba(20,21,26,.05)';
  return '0 1px 2px rgba(20,21,26,.05)';
};
const LK_TEXT = new Set(['color', 'caretColor', 'textDecorationColor', 'accentColor']), LK_FILL = new Set(['background', 'backgroundColor', 'backgroundImage']);
const LK_LINE = new Set(['border', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'outline', 'outlineColor']);
const LK_RAD = new Set(['borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius']);
const LK_VERT = new Set(['paddingTop', 'paddingBottom', 'marginTop', 'marginBottom', 'rowGap']), LK_HORI = new Set(['paddingLeft', 'paddingRight', 'marginLeft', 'marginRight', 'columnGap']);
function lookStyle(style, type, keepSize){
  if(!style || typeof style !== 'object' || Array.isArray(style)) return style;
  let out = null; const put = (k, v) => { if(v === style[k]) return; if(!out) out = {...style}; out[k] = v; };
  // A line drawn as a 1px block is a line.
  const hair = (style.height === 1 || style.width === 1) && typeof style.background === 'string';
  for(const k in style){
    const v = style[k]; if(v == null || v === '') continue;
    if(LK_TEXT.has(k)) put(k, lookColor(v, 'text'));
    else if(LK_FILL.has(k)) put(k, lookColor(v, hair ? 'line' : 'fill'));
    else if(LK_LINE.has(k)) put(k, lookColor(v, 'line'));
    else if(k === 'boxShadow') put(k, LK_SHADOW(v));
    else if(LK_RAD.has(k)) put(k, lookRadius(v));
    else if(keepSize || ((type === 'td' || type === 'th') && k.startsWith('padding'))) continue;   // a table's rows keep their room (Mohsin: "tables now are too compact")
    else if(k === 'padding' || k === 'margin'){ const n = typeof v === 'number' ? v : null; if(n != null){ if(n) put(k, n < 7 ? n : LK_V(n)); } else put(k, lookSides(v)); }
    else if(LK_VERT.has(k)){ const n = lkPx(v); if(n != null) put(k, LK_V(n)); }
    else if(LK_HORI.has(k)){ const n = lkPx(v); if(n != null) put(k, LK_H(n)); }
    else if(k === 'gap'){ const n = lkPx(v); if(n != null) put(k, LK_GAP(n)); }
    else if(k === 'fontSize'){ const n = lkPx(v); if(n != null && LK_FONT[n] != null) put(k, LK_FONT[n]); }
    else if(k === 'height'){ if(LK_HEIGHT[v] != null){ put('height', LK_HEIGHT[v]); if(style.width === v) put('width', LK_HEIGHT[v]); if(style.minWidth === v) put('minWidth', LK_HEIGHT[v]); } }
    else if(k === 'minHeight'){ if(LK_HEIGHT[v] != null) put('minHeight', LK_HEIGHT[v]); }
  }
  // Headings and figures sit a little tighter.
  const s = out || style, size = lkPx(s.fontSize);
  if(size != null && size >= 14 && s.letterSpacing == null && (+s.fontWeight || 400) >= 500) put('letterSpacing', size >= 22 ? '-0.03em' : size >= 17 ? '-0.02em' : '-0.012em');
  return out || style;
}

/* Inside a component marked `hofOwnLook` (what a client receives): left as it is. */
const lkOwnFibers = new WeakMap();
function lkInOwnLook(){
  const owner = lkInternals && lkInternals.ReactCurrentOwner && lkInternals.ReactCurrentOwner.current; if(!owner) return false;
  const known = lkOwnFibers.get(owner); if(known !== undefined) return known;
  let f = owner, out = false, steps = 0;
  while(f && steps++ < 400){ if(f.type && f.type.hofOwnLook){ out = true; break; } f = f.return; }
  lkOwnFibers.set(owner, out); return out;
}

/* A component that measures itself in px (the workflow canvas lines, …) keeps its sizes: `hofKeepSize`. */
const lkKeepFibers = new WeakMap();
function lookKeepsSize(){
  const owner = lkInternals && lkInternals.ReactCurrentOwner && lkInternals.ReactCurrentOwner.current; if(!owner) return false;
  const known = lkKeepFibers.get(owner); if(known !== undefined) return known;
  let f = owner, out = false, steps = 0;
  while(f && steps++ < 400){ if(f.type && f.type.hofKeepSize){ out = true; break; } f = f.return; }
  lkKeepFibers.set(owner, out); return out;
}

if(LOOK_ON){
  const create = React.createElement;
  const PAINT = new Set(['rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line', 'path', 'text', 'tspan']);
  React.createElement = function(type, props){
    if(props && typeof type === 'string' && (props.style || props.fill || props.stroke) && !lkInOwnLook()){
      let p = props; const set = (k, v) => { if(v === p[k]) return; if(p === props) p = {...props}; p[k] = v; };
      if(props.style) set('style', lookStyle(props.style, type, lookKeepsSize()));
      if(type === 'svg' || PAINT.has(type)){
        if(props.fill) set('fill', lookColor(props.fill, type === 'text' || type === 'tspan' ? 'text' : 'icon'));
        if(props.stroke) set('stroke', lookColor(props.stroke, type === 'line' || type === 'rect' ? 'line' : 'icon'));
      }
      if(p !== props){ const args = Array.prototype.slice.call(arguments); args[1] = p; return create.apply(this, args); }
    }
    return create.apply(this, arguments);
  };

  const css = document.createElement('style'); css.id = 'hof-look-style';
  css.textContent = [
    `body{background:${LK.ground};color:${LK.ink}}`,
    `::selection{background:#D3DDFF}`,
    `::placeholder{color:${LK.faint}!important;opacity:1}`,
    `::-webkit-scrollbar-thumb{background:#D9DBE4!important}::-webkit-scrollbar-thumb:hover{background:#B4B7C4!important}`,
    // The frame: the page is a white sheet with round corners on a soft ground; the navigation sits on the ground itself.
    `[data-hof-frame="window"]{background:${LK.ground}!important}`,
    `[data-hof-frame="rail"]{background:transparent!important;border-right-color:transparent!important}`,
    `[data-hof-frame="canvas"]{margin:8px 8px 8px 0;border-radius:18px;overflow:hidden;background:#fff!important;box-shadow:0 0 0 1px ${LK.lineStrong},0 1px 3px rgba(20,21,26,.03)}`,
    `[data-hof-frame="canvas-full"]{background:#fff!important}`,
    // Settings' own menu: a second column of the same ground, between the navigation and the page — a faint hairline
    // between the two menus, the window's whole height (2026-12-25, Mohsin: "very subtle and clean … from end to end").
    `[data-hof-frame="subrail"]{position:relative;background:transparent!important;border-right-color:transparent!important}`,
    `[data-hof-frame="subrail"]::before{content:"";position:absolute;left:0;top:0;bottom:0;width:1px;background:${LK.lineStrong}}`,
    `[data-hof-frame="header"]{background:#fff!important}`,
    // Navigation.
    `[data-hof-nav="item"]{position:relative;border-radius:9px!important}`,
    `[data-hof-nav="item"][data-active="true"]{box-shadow:0 1px 2px rgba(20,21,26,.18)}`,
    `[data-hof-nav="item"][data-active="true"]>span{font-weight:500}`,
    // Side panels stand against the page's right edge, from the header to the bottom (Mohsin: "side panel should work like a side panel").
    `body:not(:has([data-hof-frame="canvas-full"])) [data-hof-panel="side"]{top:53px!important;right:8px!important;bottom:8px!important;max-width:calc(100% - 16px)!important;border-width:0 0 0 1px!important;border-radius:0 0 17px 0!important;overflow:hidden;box-shadow:-12px 0 32px rgba(20,21,26,.08)!important}`,
    // Names in lists: ink, the line quiet until the pointer is there.
    `html .hof-link{text-decoration-color:${LK.lineDeep}}`,
    `html .hof-link:hover,html button:hover>.hof-link{color:${LK.blue}!important;text-decoration-color:currentColor}`,
    `html .hof-reach{color:${LK.blue}}`,
    `:where(input,textarea):not([type="checkbox"]):not([type="radio"]):not([type="range"]){transition:border-color 120ms cubic-bezier(.2,.8,.2,1),box-shadow 120ms cubic-bezier(.2,.8,.2,1)}`,
    // A field being written in: a blue edge and a soft ring.
    `:where(input[style*="border: 1px solid"],textarea[style*="border: 1px solid"]):focus{border-color:${LK.blue}!important;box-shadow:0 0 0 3px rgba(31,71,255,.12)!important;outline:none}`,
    // The open tab's line is a little thicker and round.
    `[data-tab-on]>div:last-child{border-radius:2px}`,
    // Tables.
    // The row under the pointer: a soft ground over every cell, the pinned ones too.
    `[data-hof-grid] tbody tr:hover>td{background-image:linear-gradient(rgba(20,21,26,.03),rgba(20,21,26,.03))!important}`,
    `[data-hof-grid] tbody tr:last-child>td{border-bottom-color:transparent!important}`,
    // The rows a little bolder than body text (Mohsin: "not very regular text, slightly bold").
    `[data-hof-grid] thead th,[data-hof-grid] tbody td{font-weight:500}`,
    // A list's stacked toolbar rows read as one: no line between them, less room.
    `[data-hof-toolrow]:has(+ [data-hof-toolrow]){border-bottom-color:transparent!important;padding-bottom:0!important}`,
    `[data-hof-toolrow] + [data-hof-toolrow]{padding-top:8px!important}`,
    `[data-hof-toolrow="pills"]>[role="tablist"]{padding-bottom:0!important}[data-hof-toolrow="pills"]{padding-bottom:0!important;border-bottom-color:transparent!important}[data-hof-toolrow="pills"] ~ * [data-hof-toolrow]{padding-top:8px!important}`,
    // Segments on one ground (Today / This Week …): the picked one a rounded pill just inside the edge.
    `:is([data-hof-seg],[role="radiogroup"][style*="inline-flex"][style*="overflow: hidden"]){padding:2px!important;border-radius:10px!important}:is([data-hof-seg],[role="radiogroup"][style*="inline-flex"][style*="overflow: hidden"])>button{border:none!important;border-radius:8px!important;height:24px!important;padding-top:0!important;padding-bottom:0!important}`,
    // Small movements, by the motion system's rules (motion.jsx): one quick move under the pointer, none from the keyboard;
    // Reduce Motion stills them there.
    `[data-hof-nav="item"] svg{transition:transform var(--hof-base) var(--hof-out)}[data-hof-nav="item"]:hover svg{transform:scale(1.12)}`,
    `@keyframes lk-turn{to{transform:rotate(90deg)}}@keyframes lk-spin{to{transform:rotate(180deg)}}@keyframes lk-ring{25%{transform:rotate(-12deg)}55%{transform:rotate(10deg)}80%{transform:rotate(-5deg)}}@keyframes lk-up{45%{transform:translateY(-2px)}}@keyframes lk-tilt{45%{transform:rotate(-10deg)}}`,
    `:is(button,[role="button"])[data-hof-on] svg[data-icon="plus"]{animation:lk-turn 220ms var(--hof-out)}`,
    `:is(button,[role="button"])[data-hof-on] svg[data-icon="settingsGear"]{animation:lk-turn 320ms var(--hof-out)}`,
    `:is(button,[role="button"])[data-hof-on] svg:is([data-icon="refresh"]){animation:lk-spin 320ms var(--hof-out)}`,
    `:is(button,[role="button"])[data-hof-on] svg:is([data-icon="call"]){animation:lk-ring 320ms var(--hof-inout)}`,
    `:is(button,[role="button"])[data-hof-on] svg:is([data-icon="arrowUp"],[data-icon="export"]){animation:lk-up 240ms var(--hof-out)}`,
    `:is(button,[role="button"])[data-hof-on] svg:is([data-icon="envelope"],[data-icon="notepad"],[data-icon="edit"]){animation:lk-tilt 240ms var(--hof-out)}`,
    // A board's card rises a touch under the pointer.
    `[data-hof-board] [data-motion-id]>div{transition:transform var(--hof-base) var(--hof-out),box-shadow var(--hof-base) var(--hof-out)}[data-hof-board] [data-motion-id]>div:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(20,21,26,.08),0 1px 3px rgba(20,21,26,.05)!important}`,
  ].join('');
  document.head.appendChild(css);
}
Object.assign(window, {LOOK_ON, LK, lookStyle, lookColor});
