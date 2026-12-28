/* HOF Pulse ERP — Motion (2026-12-04, Mohsin: "polished interaction … smooth and contemporary",
   the 30 enhancements he kept on the Pulse Motion Demo page).

   One motion system for the whole product. Rules:
     · fast — most moves are 120–240 ms; nothing makes anyone wait;
     · things decelerate as they arrive (`out`) and leave a little faster than they came;
     · a menu grows from its trigger; a side panel comes from the right; a toast rises;
     · nothing loops but loading and Spring thinking;
     · keyboard repetition (arrow keys in a menu) never animates;
     · the system's Reduce Motion turns all of it off (CSS below; JS through `motionAnimate`);
     · only transform, opacity and colour move (smooth on slower laptops).
   Speeds: fast 120 ms, base 200 ms, slow 320 ms; curves: `out` (arriving) and `inout` (moving
   across). CSS custom properties --hof-fast / --hof-base / --hof-slow / --hof-out / --hof-inout.

   What it gives the rest of the code (loaded right after shared.jsx):
     · classes: hof-press (a button shrinks to 97% while held), hof-fade-in (page content, 120 ms),
       hof-panel-in (a side panel slides in from the right, 240 ms), hof-modal-in with its
       hof-backdrop-in / hof-card-in, hof-menu-in / hof-menu-in-up (from the trigger, 140 ms),
       hof-rise-in (a toast, 200 ms), hof-shimmer (a skeleton's sheen, 1.4 s), hof-fill (a progress
       bar filling, 400 ms), hof-text-shimmer (Spring's "Reading…", 1.2 s);
     · a keyboard focus ring (focus-visible only) and hover colours that fade (120 ms) on buttons,
       tabs, menu items and rows;
     · hover and press on everything clickable (2026-12-08 — see "Hover and press" below);
     · motionAnimate(el, frames, opts) — Element.animate unless Reduce Motion;
     · useExitGhost(ref, frames, ms) — on unmount, a still copy of the element animates out (a
       panel sliding away, a modal fading) — the callers don't keep anything mounted;
     · useCloseGhost(ref, open) — the same when `open` ends in a component that stays (a menu, a toast);
     · hof-tick — a checkbox's tick drawing itself (160 ms);
     · useFlashOnChange(ref, value, identity) — a value that changed flashes light blue (600 ms);
     · useBump(ref, value, frames, ms) — an element moves once when a value changes (bell, badges);
     · useCountUp(number) — a number counting to its new value (400 ms);
     · Collapse({open}) — an accordion's body opening and closing by height (200 ms);
     · useListMotion(ref, key, opts) — in a list whose items carry data-motion-id: new items fade
       in, the others glide to their new places, removed ones fade away (200 ms; boards 300 ms);
     · SlidingIndicator — a tab's underline or a pill's fill gliding to the selected one (200 ms). */

const MOTION = {fast:120, base:200, slow:320, out:'cubic-bezier(.2,.8,.2,1)', inout:'cubic-bezier(.4,0,.2,1)'};
const reduceMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){ return false; } };
// Element.animate, unless the person asked for less motion. → the Animation, or null.
const motionAnimate = (el, frames, opts) => { if(!el || !el.animate || reduceMotion()) return null; try { return el.animate(frames, opts); } catch(e){ return null; } };

if(!document.getElementById('hof-motion-css')){
  const st = document.createElement('style'); st.id = 'hof-motion-css';
  st.textContent = [
    `:root{--hof-fast:${MOTION.fast}ms;--hof-base:${MOTION.base}ms;--hof-slow:${MOTION.slow}ms;--hof-out:${MOTION.out};--hof-inout:${MOTION.inout}}`,
    // Tabs: while a ground glides (usePillSlide) no ground fades and the picked one's waits; an icon's colour fades with its label;
    // a label that turns semibold keeps the semibold's width (`hof-stable`, data-label), so its neighbours never move.
    `[data-hof-glide]>*{transition-property:color!important}[data-hof-glide-on]{background-color:transparent!important;box-shadow:none!important}`,
    // Separate pills (slidePill below): the picked one looks unpicked under the ground passing over it.
    `[data-hof-slide]>*{transition:none!important}[data-hof-slide-on]{background:var(--hof-slide-bg)!important;color:var(--hof-slide-fg)!important;border-color:var(--hof-slide-line)!important}`,
    `[role="tab"] svg,[role="radio"] svg,[data-tab-on] svg,.hof-tab svg{transition:fill var(--hof-fast) var(--hof-out),stroke var(--hof-fast) var(--hof-out)}`,
    `.hof-tab,.hof-tab span{transition:background-color var(--hof-fast) var(--hof-out),color var(--hof-fast) var(--hof-out)}`,
    `.hof-stable{display:inline-grid;justify-items:center}.hof-stable::after{content:attr(data-label);font-weight:600;height:0;visibility:hidden;overflow:hidden;pointer-events:none}`,
    // Hover colours fade instead of snapping (an inline transition of the element's own wins).
    `button,a,[role="tab"],[role="row"],[role="radio"],[data-hof-hover],[data-hof-k]{transition-property:background-color,border-color,color,box-shadow,opacity,--hof-tint;transition-duration:var(--hof-fast);transition-timing-function:var(--hof-out)}`,
    // Press feedback.
    `.hof-press{transition:transform var(--hof-fast) var(--hof-out),background-color var(--hof-fast) var(--hof-out),border-color var(--hof-fast) var(--hof-out),color var(--hof-fast) var(--hof-out),--hof-tint var(--hof-fast) var(--hof-out)}`,
    `.hof-press:not(:disabled):active{transform:scale(.97)}`,
    // The keyboard focus ring: only from the keyboard, over any inline outline:none.
    `:where(button,a,[role="button"],[role="tab"],[role="switch"],[role="radio"],[role="checkbox"],[role="menuitem"],[role="option"],[tabindex]:not([tabindex="-1"])):focus-visible{outline:2px solid rgba(24,105,236,.45)!important;outline-offset:2px;transition:outline-offset var(--hof-fast) var(--hof-out)}`,
    // Surfaces arriving.
    `@keyframes hof-fade-in{from{opacity:0}}.hof-fade-in{animation:hof-fade-in var(--hof-fast) var(--hof-out)}.hof-fade-in-slow{animation:hof-fade-in 160ms var(--hof-out)}`,
    `@keyframes hof-panel-in{from{transform:translateX(100%)}}.hof-panel-in{animation:hof-panel-in 240ms var(--hof-out)}`,
    /* A window opened inside a record lives in the record's layer (z70), under the header (z85): while one is
       open the header steps under that layer, so the window covers the whole screen (2026-12-25). */
    `body:has([data-hof-window]) :is([data-hof-topbar],[data-hof-springdock]){z-index:1!important}`,
    `@keyframes hof-backdrop-in{from{opacity:0}}.hof-backdrop-in{animation:hof-backdrop-in 180ms var(--hof-out)}`,
    `@keyframes hof-card-in{from{opacity:0;transform:scale(.96)}}.hof-card-in{animation:hof-card-in 180ms var(--hof-out)}`,
    `@keyframes hof-menu-in{from{opacity:0;transform:translateY(-4px) scale(.98)}}.hof-menu-in{transform-origin:top center;animation:hof-menu-in 140ms var(--hof-out)}`,
    `@keyframes hof-menu-in-up{from{opacity:0;transform:translateY(4px) scale(.98)}}.hof-menu-in-up{transform-origin:bottom center;animation:hof-menu-in-up 140ms var(--hof-out)}`,
    `@keyframes hof-rise-in{from{opacity:0;transform:translateY(8px)}}.hof-rise-in{animation:hof-rise-in var(--hof-base) var(--hof-out)}`,
    // Loading and filling.
    `@keyframes hof-shimmer{from{background-position:100% 0}to{background-position:0 0}}`,
    `.hof-shimmer{background:linear-gradient(90deg,#EEEEF0 0%,#EEEEF0 35%,#F7F7F9 50%,#EEEEF0 65%,#EEEEF0 100%)!important;background-size:300% 100%!important;animation:hof-shimmer 1.4s linear infinite}`,
    `@keyframes hof-fill{from{transform:scaleX(0)}}.hof-fill{transform-origin:left center;animation:hof-fill 400ms var(--hof-out)}`,
    // A sheen passing once over a card while it refreshes (Smart Summary, 900 ms).
    `@keyframes hof-glint{to{transform:translateX(350%)}}.hof-glint{position:absolute;top:0;bottom:0;left:-40%;width:40%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,236,220,.85),rgba(255,255,255,0));pointer-events:none;animation:hof-glint 900ms ease-in-out forwards}`,
    // A checkbox's tick draws itself (160 ms).
    `@keyframes hof-tick{from{stroke-dashoffset:24}}.hof-tick path{stroke-dasharray:24;animation:hof-tick 160ms var(--hof-out)}`,
    `.hof-text-shimmer{background:linear-gradient(90deg,#6B6A70 0%,#6B6A70 35%,#F07B1A 50%,#6B6A70 65%,#6B6A70 100%);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:hof-shimmer 1.2s linear infinite}`,
    /* Spring's boxes (2026-12-28, Mohsin: "a little bit interactive", "while typing"): the pointer over one darkens
       its edge a touch and the rays of Spring's mark rise a little; clicked, its edge and its cursor turn blue and stay
       so while it is written in (Mohsin: "so it will tell now you are typing inside it"), each key stirring the rays
       (below); Send wakes as there is something to send, its arrow rising under the pointer. */
    `.hof-ask{transition:border-color var(--hof-base) var(--hof-out),box-shadow var(--hof-base) var(--hof-out)}.hof-ask textarea{caret-color:#2B6DF1}`,
    `.hof-ask:hover{border-color:#C6CAD3!important}.hof-ask:has(textarea:focus){border-color:#2B6DF1!important}`,
    `:not([data-hof-springdock])>.hof-ask:is(:hover,:has(textarea:focus)){box-shadow:0 4px 16px rgba(16,24,40,.07)!important}`,
    `[data-hof-mark]{transform-origin:50% 100%}.hof-ask [data-hof-mark],[data-hof-askscope] [data-hof-mark]{transition:transform var(--hof-slow) var(--hof-out)}.hof-ask:hover [data-hof-mark],[data-hof-askscope]:has(.hof-ask:hover) [data-hof-mark]{transform:scaleY(1.14)}`,
    `@keyframes hof-wake{from{transform:scale(.78)}60%{transform:scale(1.07)}}.hof-ask [aria-label="Send"]:not(:disabled){animation:hof-wake 260ms var(--hof-out)}`,
    `.hof-ask [aria-label="Send"] svg{transition:transform var(--hof-base) var(--hof-out)}.hof-ask [aria-label="Send"]:not(:disabled):hover svg{transform:translateY(-2px)}`,
    // Reduce Motion: everything still.
    `@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}.hof-text-shimmer{color:#6B6A70;background:none}}`,
  ].join('');
  document.head.appendChild(st);
}

/* A key in one of Spring's boxes: the rays of its mark rise and settle — once at a time, however fast the typing. */
{
  const stir = new WeakMap();
  document.addEventListener('input', (e) => {
    const box = e.target && e.target.closest && e.target.closest('.hof-ask'); if(!box) return;
    const mark = (box.closest('[data-hof-askscope]') || box).querySelector('[data-hof-mark]'), was = mark && stir.get(mark);
    if(!mark || (was && was.playState === 'running')) return;
    stir.set(mark, motionAnimate(mark, [{}, {transform:'scaleY(1.5)', offset:.4}, {}], {duration:300, easing:MOTION.out}));
  });
}

/* Hover and press (2026-12-08, Mohsin: "everything that is clickable should have a hover state, and
   the hover state should be different from the press state"). One rule for every clickable thing —
   a button, link, tab, pill, menu item, row, card, checkbox, icon — whatever its colours:
     · only the innermost clickable thing under the pointer lights up (a button in a row, not both);
     · hover: a light tint over its own ground; press: a deeper one (and the 97% shrink where hof-press
       is on). On a dark ground (a black button, a checked box, a blue fill) the hover lightens and the
       press darkens;
     · a small control with no padding (an icon, an avatar with a name) gets the tint as a rounded halo
       4px around it, so the hover isn't tighter than the thing;
     · plain text with no padding (a text action) underlines on hover and dims while pressed;
     · something that draws its own hover keeps it (data-hof-hover; LINK_CLASS and REACH_LINK_CLASS
       links, which turn blue) and gets the press only;
     · disabled — or not showing a pointer — no hover, no press. data-hof-nohover opts out entirely.
   How: a delegated pointerover finds the clickable element (a button, link or role, or an inline
   cursor:pointer), sorts it once into a kind (data-hof-k) and marks the one under the pointer
   (data-hof-on); the CSS below draws the kind's tint through --hof-tint (a registered colour, so it
   fades where the element has no inline transition of its own). Nothing is added to an element until
   the pointer first reaches it. */
const HOVER_TINT = {light:'rgba(21,20,27,.045)', lightPress:'rgba(21,20,27,.1)', dark:'rgba(255,255,255,.18)', darkPress:'rgba(0,0,0,.2)'};
if(!document.getElementById('hof-hover-css')){
  const st = document.createElement('style'); st.id = 'hof-hover-css';
  const on = (k) => k.split(',').map(x => `[data-hof-k="${x}"][data-hof-on]:not(:disabled):not([aria-disabled="true"])`).join(',');
  const pressed = (k) => k.split(',').flatMap(x => [':active', '[data-hof-down]'].map(p => `[data-hof-k="${x}"][data-hof-on]:not(:disabled):not([aria-disabled="true"])${p}`)).join(',');
  st.textContent = [
    `@property --hof-tint{syntax:'<color>';inherits:false;initial-value:rgba(0,0,0,0)}`,
    `[data-hof-k="tint"],[data-hof-k="dark"]{background-image:linear-gradient(var(--hof-tint),var(--hof-tint))!important}`,
    `[data-hof-k="inset"],[data-hof-k="inset-dark"]{box-shadow:inset 0 0 0 999px var(--hof-tint)!important}`,
    `[data-hof-k="halo"],[data-hof-k="halo-dark"]{box-shadow:0 0 0 4px var(--hof-tint),inset 0 0 0 999px var(--hof-tint)!important}`,
    `[data-hof-k][data-hof-r]{border-radius:6px!important}`,
    `${on('tint,inset,halo')}{--hof-tint:${HOVER_TINT.light}}`,
    `${pressed('tint,inset,halo')}{--hof-tint:${HOVER_TINT.lightPress}}`,
    `${on('dark,inset-dark,halo-dark')}{--hof-tint:${HOVER_TINT.dark}}`,
    `${pressed('dark,inset-dark,halo-dark')}{--hof-tint:${HOVER_TINT.darkPress}}`,
    `${on('text')}{text-decoration-line:underline!important;text-decoration-thickness:1px;text-underline-offset:2px}`,
    `${on('text-u')}{text-decoration-color:currentColor!important}`,
    `${pressed('text,text-u,link')}{opacity:.6}`,
    `${pressed('own')}{opacity:.7}`,
  ].join('');
  document.head.appendChild(st);
}
const HOVER_CLICKABLE = 'button,a[href],[role="button"],[role="tab"],[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"],[role="option"],[role="radio"],[role="checkbox"],[role="switch"],summary,label';
// The luminance (0–1) of a CSS colour, or null when it's (mostly) transparent.
const hoverLum = (c) => { const m = String(c || '').match(/[\d.]+/g); if(!m || m.length < 3) return null; const [r, g, b, a = 1] = m.map(Number); if(a < .5) return null; return (.2126 * r + .7152 * g + .0722 * b) / 255; };
// The colour an element is seen on: the first ancestor (or itself) with a ground of its own.
const hoverGround = (el) => { for(let e = el; e && e.nodeType === 1; e = e.parentElement){ const l = hoverLum(getComputedStyle(e).backgroundColor); if(l != null) return l; } return 1; };
// The clickable element a pointer over `t` is on — the innermost — or null.
function hoverTarget(t){
  for(let e = t && t.nodeType === 1 ? t : t && t.parentElement; e && e !== document.body && e !== document.documentElement; e = e.parentElement){
    if(e.hasAttribute('data-hof-nohover')) return null;
    // data-hof-hover-to="prev": a part that lights the thing before it (a quick action's caption, its button).
    if((e.style && e.style.cursor === 'pointer') || e.matches(HOVER_CLICKABLE)) return e.getAttribute('data-hof-hover-to') === 'prev' && e.previousElementSibling ? e.previousElementSibling : e;
  }
  return null;
}
// How `el` shows its hover (see above), or null for none.
function hoverKind(el){
  if(el.matches('[data-tab-on="1"],[role="tab"][aria-selected="true"]')) return null;   // the open tab: a click does nothing (and its ground stays one colour as it lands)
  const cs = getComputedStyle(el);
  if(cs.cursor !== 'pointer' || el.disabled || el.getAttribute('aria-disabled') === 'true') return null;
  const r = el.getBoundingClientRect();
  if(!r.width || !r.height || r.width * r.height > window.innerWidth * window.innerHeight * .4) return null;   // a whole surface (a backdrop)
  const textLike = parseFloat(cs.paddingTop) < 2 && parseFloat(cs.paddingBottom) < 2 && parseFloat(cs.paddingLeft) < 2 && parseFloat(cs.paddingRight) < 2 && !(parseFloat(cs.borderTopWidth) > 0);
  if(el.hasAttribute('data-hof-hover') || el.classList.contains('hof-link') || el.classList.contains('hof-reach')) return textLike && hoverLum(cs.backgroundColor) == null ? 'link' : 'own';
  const own = hoverLum(cs.backgroundColor);
  if(own != null){
    if(/gradient|url\(/.test(el.style.backgroundImage)) return own < .45 ? 'inset-dark' : 'inset';   // its own gradient stays
    return own < .45 ? 'dark' : 'tint';
  }
  const dark = hoverGround(el.parentElement) < .45;
  if(!textLike || (r.width >= 24 && r.height >= 24 && !el.matches('label'))) return dark ? 'dark' : 'tint';
  const plain = !el.querySelector('svg,img,canvas,video,input,textarea,select,[role="checkbox"],[role="switch"],[role="radio"]')
    && ![...el.querySelectorAll('*')].some(c => hoverLum(getComputedStyle(c).backgroundColor) != null || parseFloat(getComputedStyle(c).borderTopWidth) > 0);
  if(plain && (el.textContent || '').trim()) return /underline/.test(cs.textDecorationLine) ? 'text-u' : 'text';
  if(cs.boxShadow !== 'none' && !/^halo/.test(el.getAttribute('data-hof-k') || '')) return null;   // its own shadow stays
  return dark ? 'halo-dark' : 'halo';
}
let hoverOn = null;
function hoverMark(el){
  const kind = el && hoverKind(el);
  if(el && kind){
    if(el.getAttribute('data-hof-k') !== kind) el.setAttribute('data-hof-k', kind);
    // A tint on a square-cornered thing with no ground or border of its own (an underlined tab, a halo)
    // gets soft corners — nothing else of it changes. Rows and anything with a ground or lines keep theirs.
    if(!el.hasAttribute('data-hof-r')){
      const cs = getComputedStyle(el), bare = hoverLum(cs.backgroundColor) == null && !['Top','Right','Bottom','Left'].some(sd => parseFloat(cs[`border${sd}Width`]) > 0);
      if(parseFloat(cs.borderTopLeftRadius) === 0 && (/^halo/.test(kind) || (/^(tint|dark)$/.test(kind) && bare && el.getBoundingClientRect().height <= 44))) el.setAttribute('data-hof-r', '');
    }
  }
  const next = el && kind ? el : null;
  if(next === hoverOn) return;
  if(hoverOn) hoverOn.removeAttribute('data-hof-on');
  hoverOn = next;
  if(next) next.setAttribute('data-hof-on', '');
}
if(!window.__hofHover){
  window.__hofHover = true;
  document.addEventListener('pointerover', (e) => { if(e.pointerType === 'touch') return; const el = hoverTarget(e.target); if(el !== hoverOn) hoverMark(el); }, true);
  document.addEventListener('pointerout', (e) => { if(!e.relatedTarget) hoverMark(null); }, true);
  // Pressed: while the pointer is down on the lit thing (also when a part of it is pressed, or the
  // press is a mousedown the code takes over).
  let down = null;
  const up = () => { if(down){ down.removeAttribute('data-hof-down'); down = null; } };
  document.addEventListener('pointerdown', (e) => { up(); if(e.button === 0 && hoverOn && e.pointerType !== 'touch'){ down = hoverOn; down.setAttribute('data-hof-down', ''); } }, true);
  window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true); window.addEventListener('blur', up);
  window.addEventListener('blur', () => hoverMark(null));
  // A click can change what the element is (a pill becoming the selected, black one): sort it again.
  document.addEventListener('click', () => requestAnimationFrame(() => { if(hoverOn && hoverOn.isConnected) hoverMark(hoverOn); else hoverMark(null); }), true);
}

/* A still copy of `node` (still in the page or just taken out of it) where it stood (`r`), animating
   out and then removed — never left behind (a tab in the background pauses animations). */
function ghostOut(node, r, z, frames, ms){
  if(!node || !r || !r.width || !r.height || reduceMotion() || !node.animate) return;
  const g = node.cloneNode(true);
  g.removeAttribute('id'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
  Object.assign(g.style, {position:'fixed', left:`${r.left}px`, top:`${r.top}px`, width:`${r.width}px`, height:`${r.height}px`, right:'auto', bottom:'auto', margin:'0',
    pointerEvents:'none', zIndex: z && z !== 'auto' ? z : '200', animation:'none'});
  document.body.appendChild(g);
  const a = g.animate(frames, {duration:ms, easing:MOTION.out, fill:'forwards'});
  a.onfinish = a.oncancel = () => g.remove();
  setTimeout(() => g.remove(), ms + 400);
}
/* On unmount, a still copy of the element animates out (`frames`, `ms`) where it stood — a panel
   sliding away, a modal fading. Nothing for an element not on screen. */
function useExitGhost(ref, frames, ms = 160){
  const live = React.useRef(null); live.current = {frames, ms};
  React.useLayoutEffect(() => () => {
    const el = ref.current; if(!el || !el.isConnected) return;
    ghostOut(el, el.getBoundingClientRect(), getComputedStyle(el).zIndex, live.current.frames, live.current.ms);
  }, []);
}
/* The same for an element shown while `open` (a menu, a toast) in a component that stays mounted:
   when `open` ends, a still copy fades out where it last stood (100 ms). */
function useCloseGhost(ref, open, frames = [{opacity:1}, {opacity:0}], ms = 100){
  const last = React.useRef(null), live = React.useRef(null); live.current = {frames, ms};
  React.useLayoutEffect(() => { const el = ref.current; if(open && el) last.current = {node:el, rect:el.getBoundingClientRect(), z:el.style.zIndex}; });
  React.useLayoutEffect(() => { if(!open) return; return () => { const l = last.current; last.current = null; if(l) ghostOut(l.node, l.rect, l.z, live.current.frames, live.current.ms); }; }, [open]);
}

/* A value that changed flashes a soft light blue (600 ms) — an edit in place, a bulk action, a
   workflow's change. `identity`: what the value belongs to (a cell reused for another record doesn't flash). */
const FLASH_FRAMES = [{backgroundColor:'rgba(24,105,236,.16)'}, {backgroundColor:'rgba(24,105,236,.16)', offset:.25}, {backgroundColor:'rgba(24,105,236,0)'}];
function useFlashOnChange(ref, value, identity){
  const prev = React.useRef(null);
  const key = typeof value === 'string' || typeof value === 'number' || value == null ? String(value ?? '') : JSON.stringify(value);
  React.useEffect(() => {
    const was = prev.current; prev.current = {key, identity};
    if(!was || was.identity !== identity || was.key === key) return;
    motionAnimate(ref.current, FLASH_FRAMES, {duration:600, easing:'ease-out'});
  }, [key, identity]);
}
/* An element moving once when `value` changes (not when it first shows): the bell's swing, a badge's pop. */
const BUMP_POP = [{transform:'scale(1)'}, {transform:'scale(1.25)'}, {transform:'scale(1)'}];
const BELL_SWING = [{transform:'rotate(0)'}, {transform:'rotate(14deg)'}, {transform:'rotate(-10deg)'}, {transform:'rotate(6deg)'}, {transform:'rotate(-3deg)'}, {transform:'rotate(0)'}];
function useBump(ref, value, frames = BUMP_POP, ms = 220, only){
  const prev = React.useRef(value);
  React.useEffect(() => { const was = prev.current; prev.current = value; if(was === value || (only && !only(was, value))) return; motionAnimate(ref.current, frames, {duration:ms, easing:MOTION.out}); }, [value]);
}
/* A number counting from what it showed to its new value (400 ms, decelerating). → the number to show (not rounded). */
function useCountUp(target, ms = 400){
  const [shown, setShown] = React.useState(target);
  const now = React.useRef(target), raf = React.useRef(0), first = React.useRef(true);
  React.useEffect(() => {
    if(first.current){ first.current = false; return; }
    cancelAnimationFrame(raf.current);
    const from = now.current;
    if(typeof target !== 'number' || !isFinite(target) || typeof from !== 'number' || !isFinite(from) || reduceMotion()){ now.current = target; setShown(target); return; }
    const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3), v = from + (target - from) * e; now.current = v; setShown(k < 1 ? v : target); if(k < 1) raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target]);
  return shown;
}
/* An accordion's body: opens and closes by height (200 ms); closed, it isn't rendered. */
function Collapse({open, children, style}){
  const ref = React.useRef(null), anim = React.useRef(null), first = React.useRef(true);
  const [mounted, setMounted] = React.useState(!!open);
  if(open && !mounted) setMounted(true);
  React.useLayoutEffect(() => {
    if(first.current){ first.current = false; return; }
    const el = ref.current; if(!el) return;
    if(anim.current){ anim.current.cancel(); anim.current = null; }
    if(reduceMotion() || !el.animate){ if(!open) setMounted(false); return; }
    const h = el.scrollHeight;
    el.style.overflow = 'hidden';
    const a = el.animate(open ? [{height:'0px', opacity:0}, {height:`${h}px`, opacity:1}] : [{height:`${h}px`, opacity:1}, {height:'0px', opacity:0}], {duration:MOTION.base, easing:MOTION.inout});
    anim.current = a;
    a.onfinish = () => { anim.current = null; el.style.overflow = ''; if(!open) setMounted(false); };
  }, [open]);
  return mounted ? <div ref={ref} style={style}>{children}</div> : null;
}
/* A list whose items carry data-motion-id (`key` changes when the items do): new items fade in, the
   others glide to their new places, removed ones fade away where they stood. `opts.x`: items may move
   sideways too (a board's columns); `opts.ms`: 200, a board's 300; `opts.enter`: false — no fade-in;
   `opts.attr`: another id attribute (data-act-id); `opts.skip()`: ids left alone (a card being dropped). */
function useListMotion(ref, key, opts = {}){
  const before = React.useRef(null);
  React.useLayoutEffect(() => {
    const box = ref.current; if(!box) return;
    const boxRect = box.getBoundingClientRect(), shown = boxRect.width > 0;
    const attr = opts.attr || 'data-motion-id';
    const items = [...box.querySelectorAll(`[${attr}]`)];
    // Where each item stands in its list's content (scrolling a list moves nothing), and on screen.
    const at = (el) => { const r = el.getBoundingClientRect(); let sx = 0, sy = 0;
      for(let n = el.parentElement; n; n = n.parentElement){ sx += n.scrollLeft; sy += n.scrollTop; if(n === box) break; }
      return {x:r.left - boxRect.left + sx, y:r.top - boxRect.top + sy, w:r.width, h:r.height, vx:r.left, vy:r.top}; };
    const now = new Map(items.map(el => [el.getAttribute(attr), {el, r:at(el)}]));
    const was = before.current;
    before.current = now;
    if(!was || !shown || reduceMotion()) return;
    const ms = opts.ms || MOTION.base, skip = new Set((opts.skip && opts.skip()) || []);
    now.forEach(({el, r}, id) => {
      if(skip.has(id)) return;
      const old = was.get(id);
      if(!old){ if(opts.enter !== false) motionAnimate(el, [{opacity:0, transform:'translateY(-4px)'}, {opacity:1, transform:'none'}], {duration:ms, easing:MOTION.out}); return; }
      const dx = opts.x ? old.r.x - r.x : 0, dy = old.r.y - r.y;
      if(Math.abs(dx) > 1 || Math.abs(dy) > 1) motionAnimate(el, [{transform:`translate(${dx}px, ${dy}px)`}, {transform:'none'}], {duration:ms, easing:MOTION.out});
    });
    was.forEach(({el, r}, id) => {
      if(now.has(id) || skip.has(id) || opts.exit === false) return;
      const g = el.cloneNode(true); g.removeAttribute(attr); g.setAttribute('aria-hidden', 'true'); g.inert = true;
      Object.assign(g.style, {position:'fixed', left:`${r.vx}px`, top:`${r.vy}px`, width:`${r.w}px`, height:`${r.h}px`, margin:'0', pointerEvents:'none', zIndex:'5'});
      document.body.appendChild(g);
      const a = g.animate([{opacity:1}, {opacity:0}], {duration:ms, easing:MOTION.out, fill:'forwards'}); a.onfinish = a.oncancel = () => g.remove(); setTimeout(() => g.remove(), ms + 400);
    });
  }, [key]);
}
/* A tab's underline or a pill's fill that glides to the selected one (200 ms). Put it inside the
   tabs' container (position: relative); the selected tab carries data-tab-on="1". `kind`
   'line' (a 2px underline at the bottom) or 'fill' (the selected pill's ground, behind it). */
function SlidingIndicator({box, kind = 'line', color = '#15141B', radius = 6, inset = 0, deps}){
  const [pos, setPos] = React.useState(null), ready = React.useRef(false);
  const measure = React.useCallback(() => {
    const b = box.current, el = b && b.querySelector('[data-tab-on="1"]');
    if(!el || !el.offsetWidth){ setPos(null); return; }
    const p = {left:el.offsetLeft, width:el.offsetWidth, top:el.offsetTop, height:el.offsetHeight};
    setPos(o => o && o.left === p.left && o.width === p.width && o.top === p.top && o.height === p.height ? o : p);
  }, [box]);
  React.useLayoutEffect(measure);
  React.useEffect(() => {
    const b = box.current; if(!b || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure); ro.observe(b); return () => ro.disconnect();
  }, [measure]);
  React.useEffect(() => { if(pos && !ready.current){ const t = requestAnimationFrame(() => { ready.current = true; }); return () => cancelAnimationFrame(t); } }, [pos]);
  if(!pos) return null;
  const move = ready.current ? `left var(--hof-base) var(--hof-inout), width var(--hof-base) var(--hof-inout), top var(--hof-base) var(--hof-inout), height var(--hof-base) var(--hof-inout)` : 'none';
  return kind === 'fill'
    ? <span aria-hidden="true" style={{position:'absolute', left:pos.left + inset, width:pos.width - inset * 2, top:pos.top + inset, height:pos.height - inset * 2, background:color, borderRadius:radius, transition:move, pointerEvents:'none', zIndex:0}}/>
    : <span aria-hidden="true" style={{position:'absolute', left:pos.left, width:pos.width, bottom:0, height:2, background:color, borderRadius:2, transition:move, pointerEvents:'none'}}/>;
}

/* A tab's underline gliding from the tab that was open to the one opened (200 ms) — UtTab and the
   record's workspace tabs. `ref`: the underline; its tab row is two levels up. A tab opened while the
   line is still moving takes it from where it is. */
const TAB_LINES = new WeakMap();
function useTabLine(ref, active){
  React.useLayoutEffect(() => {
    const el = ref.current, row = el && el.parentElement && el.parentElement.parentElement;
    if(!active || !row) return;
    const rr = row.getBoundingClientRect(), at = (r) => ({x:r.left - rr.left + row.scrollLeft, w:r.width});
    const last = TAB_LINES.get(row), moving = last && last.el !== el && last.el.isConnected ? last.el.getBoundingClientRect() : null;
    if(el.getAnimations) el.getAnimations().forEach(a => a.cancel());
    const r = el.getBoundingClientRect();
    if(!r.width) return;
    const now = at(r), was = moving && moving.width ? at(moving) : last && last.now;
    TAB_LINES.set(row, {el, now});
    if(!was || (Math.abs(was.x - now.x) < 1 && Math.abs(was.w - now.w) < 1)) return;
    el.style.transformOrigin = 'left center';
    motionAnimate(el, [{transform:`translateX(${was.x - now.x}px) scaleX(${was.w / now.w})`}, {transform:'none'}], {duration:MOTION.base, easing:MOTION.inout});
  }, [active]);
}
/* A selected tab's ground, moving to the tab picked (redone 2026-12-23, Mohsin: "not perfect and clean").
   Segments on one shared ground (Table / Board, KPIs / Graph, My Day's tabs): the ground glides (200 ms).
   Separate pills, each with its own white ground (view pills, status tabs): the selected ground slides
   over them, their names turning white exactly where it is (`slidePill` — it was a crossfade until later
   that day, Mohsin: "not very smooth").
   `rowRef`: the tabs' container; the selected one is a direct child with aria-selected / aria-checked
   "true" or data-tab-on="1". While it glides a copy of the ground moves under the labels and the grounds'
   own fade is off, so nothing blinks as the copy gives way; one picked meanwhile takes it from where it is.
   `name`: a row that is built again by the pick itself (Table / Board on Tasks, whose toolbar changes
   with it) starts from where the one just taken away had its ground. */
const PILL_LAST = new WeakMap(), PILL_RUN = new WeakMap(), PILL_GONE = {};
function usePillSlide(rowRef, key, name){
  React.useLayoutEffect(() => { const row = rowRef.current;
    return () => { if(name && row && PILL_LAST.get(row)) PILL_GONE[name] = {pos:PILL_LAST.get(row), at:performance.now()}; }; }, []);
  React.useLayoutEffect(() => {
    const row = rowRef.current; if(!row) return;
    const running = PILL_RUN.get(row), rr = row.getBoundingClientRect();
    const at = (r) => ({x:r.left - rr.left - row.clientLeft + row.scrollLeft, y:r.top - rr.top - row.clientTop + row.scrollTop, w:r.width, h:r.height});
    const gone = name && !PILL_LAST.get(row) && PILL_GONE[name], from = running ? (running.at ? running.at() : at(running.fill.getBoundingClientRect())) : gone && performance.now() - gone.at < 100 ? gone.pos : PILL_LAST.get(row);
    if(running) running.finish();
    const kids = [...row.children], el = kids.find(c => c.getAttribute('aria-selected') === 'true' || c.getAttribute('aria-checked') === 'true' || c.getAttribute('data-tab-on') === '1');
    if(!el) return;
    const r = el.getBoundingClientRect(); if(!r.width) return;
    const now = at(r); PILL_LAST.set(row, now);
    if(!from || reduceMotion() || (Math.abs(from.x - now.x) < 1 && Math.abs(from.y - now.y) < 1)) return;
    const clear = (c) => !c || c === 'transparent' || c === 'rgba(0, 0, 0, 0)', other = kids.find(c => c !== el && c.tagName === el.tagName);
    if(other && !clear(other.style.backgroundColor)) return slidePill(row, kids, el, other, from, now);   // separate pills
    const bg = el.style.backgroundColor; if(clear(bg)) return;
    const cs = getComputedStyle(el), staticRow = getComputedStyle(row).position === 'static';
    const fill = document.createElement('span'); fill.setAttribute('aria-hidden', 'true');
    Object.assign(fill.style, {position:'absolute', left:`${now.x}px`, top:`${now.y}px`, width:`${now.w}px`, height:`${now.h}px`, background:bg, borderRadius:cs.borderRadius, boxShadow:el.style.boxShadow, zIndex:'0', pointerEvents:'none'});
    if(staticRow) row.style.position = 'relative';
    const kept = kids.map(c => [c, c.style.position, c.style.zIndex]);
    kids.forEach(c => { if(getComputedStyle(c).position === 'static') c.style.position = 'relative'; c.style.zIndex = '1'; });
    row.setAttribute('data-hof-glide', ''); el.setAttribute('data-hof-glide-on', '');   // the grounds: no fade, and the picked one's waits (CSS above)
    row.insertBefore(fill, row.firstChild);
    let done = false;
    const finish = () => { if(done) return; done = true; PILL_RUN.delete(row);
      el.removeAttribute('data-hof-glide-on'); void el.offsetWidth;   // its own ground is there before the copy goes
      fill.remove(); row.removeAttribute('data-hof-glide');
      kept.forEach(([c, p, z]) => { c.style.position = p; c.style.zIndex = z; }); if(staticRow) row.style.position = ''; };
    PILL_RUN.set(row, {fill, finish});
    const a = fill.animate([{transform:`translate(${from.x - now.x}px, ${from.y - now.y}px)`, width:`${from.w}px`, height:`${from.h}px`}, {transform:'none', width:`${now.w}px`, height:`${now.h}px`}], {duration:MOTION.base, easing:MOTION.inout, fill:'forwards'});
    a.onfinish = a.oncancel = finish; setTimeout(finish, MOTION.base + 400);
  }, [key]);
}

/* Separate pills: over the row lies a copy of it with every pill as the selected one looks, cut to the shape of
   one pill, and the cut moves from the pill that was open to the one picked — one clean ground, the names under
   it turning as it passes, nothing flashing in the gaps. A pick meanwhile goes on from where the cut is. */
function slidePill(row, kids, el, other, from, now){
  const W = row.scrollWidth, H = row.clientHeight, cs = getComputedStyle(el), radius = cs.borderRadius || '8px';
  const cut = (p) => `inset(${p.y}px ${W - p.x - p.w}px ${H - p.y - p.h}px ${p.x}px round ${radius})`;
  const rr = row.getBoundingClientRect(), layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true'); layer.inert = true;
  Object.assign(layer.style, {position:'absolute', left:'0', top:'0', width:`${W}px`, height:`${H}px`, pointerEvents:'none', zIndex:'1', clipPath:cut(now)});
  kids.filter(c => c.tagName === el.tagName).forEach(c => {
    const r = c.getBoundingClientRect(), k = c.cloneNode(true);
    ['id', 'data-tab-on', 'aria-selected', 'data-hof-k', 'data-hof-on', 'data-hof-down', 'data-hof-slide-on'].forEach(n => k.removeAttribute(n));
    [...el.attributes].forEach(a => { if(/^data-/.test(a.name) && !/^data-(tab-on|hof-k|hof-on|hof-down)$/.test(a.name)) k.setAttribute(a.name, a.value); });
    k.style.cssText = el.style.cssText;
    Object.assign(k.style, {position:'absolute', boxSizing:'border-box', margin:'0', left:`${r.left - rr.left - row.clientLeft + row.scrollLeft}px`, top:`${r.top - rr.top - row.clientTop + row.scrollTop}px`, width:`${r.width}px`, height:`${r.height}px`, whiteSpace:'nowrap', transition:'none'});
    layer.appendChild(k);
  });
  const staticRow = getComputedStyle(row).position === 'static'; if(staticRow) row.style.position = 'relative';
  const os = other.style;
  row.setAttribute('data-hof-slide', '');
  el.style.setProperty('--hof-slide-bg', os.backgroundColor); el.style.setProperty('--hof-slide-fg', os.color); el.style.setProperty('--hof-slide-line', os.borderTopColor || 'transparent');
  el.setAttribute('data-hof-slide-on', '');
  row.appendChild(layer);
  let done = false;
  const finish = () => { if(done) return; done = true; PILL_RUN.delete(row);
    el.removeAttribute('data-hof-slide-on'); ['--hof-slide-bg', '--hof-slide-fg', '--hof-slide-line'].forEach(v => el.style.removeProperty(v)); void el.offsetWidth;   // its own look is there before the copy goes
    layer.remove(); if(staticRow) row.style.position = '';
    requestAnimationFrame(() => { if(!PILL_RUN.get(row)) row.removeAttribute('data-hof-slide'); }); };
  const where = () => { const m = String(getComputedStyle(layer).clipPath).match(/-?[\d.]+(?=px)/g); if(!m || m.length < 4) return now; const [t, r, b, l] = m.map(Number); return {x:l, y:t, w:W - l - r, h:H - t - b}; };
  PILL_RUN.set(row, {fill:layer, finish, at:where});
  const a = layer.animate([{clipPath:cut(from)}, {clipPath:cut(now)}], {duration:240, easing:'cubic-bezier(.3,.7,.2,1)', fill:'forwards'});
  a.onfinish = a.oncancel = finish; setTimeout(finish, 700);
}
/* A tab answers at once, its list follows: the tab picked shows as open in the same frame while the page
   behind it is worked out once the slide is nearly there (120 ms), without holding it up (a React
   transition) — working it out at once froze the first half of the slide. → [the tab to show, pick] */
function useSmoothPick(active, onSelect){
  const [pick, setPick] = React.useState(null), timer = React.useRef(0), latest = React.useRef(onSelect);
  latest.current = onSelect;
  return [pick != null ? pick : active, (id) => { clearTimeout(timer.current);
    if(id === active && pick == null) return latest.current(id);
    setPick(id);
    timer.current = setTimeout(() => React.startTransition(() => { latest.current(id); setPick(null); }), reduceMotion() ? 0 : MOTION.fast); }];
}

/* A CRM page's content fading in as the page opens (120 ms; no slide) — app.jsx, around the pages that
   aren't kept alive (the kept-alive record pages fade in through hof-fade-in). */
function PageFade({page, children}){
  const ref = React.useRef(null);
  React.useLayoutEffect(() => { motionAnimate(ref.current, [{opacity:0}, {opacity:1}], {duration:MOTION.fast, easing:MOTION.out}); }, [page]);
  return <div ref={ref} style={{display:'flex', flex:1, flexDirection:'column', minWidth:0, minHeight:0}}>{children}</div>;
}

/* A count badge that pops (to 125 % and back, 220 ms) when its number changes — Merge Cases,
   Workflow Violations, the bell's unread count. */
function PopCount({n, style}){
  const ref = React.useRef(null);
  useBump(ref, n, BUMP_POP, 220);
  return <span ref={ref} style={style}>{n}</span>;
}

/* A flag that turns itself off (`ms`) — a copy button's check (1.2 s). → [on, set] */
function useBriefFlag(ms = 1200){
  const [on, setOn] = React.useState(false), t = React.useRef(null);
  React.useEffect(() => () => clearTimeout(t.current), []);
  return [on, () => { setOn(true); clearTimeout(t.current); t.current = setTimeout(() => setOn(false), ms); }];
}

Object.assign(window, {useBriefFlag, PopCount, PageFade, useTabLine, usePillSlide, useSmoothPick, MOTION, reduceMotion, motionAnimate, ghostOut, useExitGhost, useCloseGhost, FLASH_FRAMES, useFlashOnChange, BUMP_POP, BELL_SWING, useBump, useCountUp, Collapse, useListMotion, SlidingIndicator});
