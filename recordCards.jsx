/* The record's card (2026-12-25, Mohsin, from a hundred and forty drawings and his own pictures: soft
   blurred colour with an even film grain). Loaded right before contactDetail.jsx, whose PanelHeroCard
   draws it on a lead's, deal's and customer's side panel and full page.
     · Nine cards (RECORD_CARDS): a pale ground (`bg`) and a few blurred shapes (`shapes`, drawn on
       376 × 235 and stretched to the card), the colour at the right, away from the name, email and phone;
       one of them dark (`dark`), everything on it white.
     · Which one comes from the record's name (`recordCardOf`): a person keeps theirs on their lead, deal
       and customer.
     · The grain (`RecordCardArt`) is one fine, even noise over the whole card, never specks.
     · Readable first (Mohsin): with the grain on, text keeps 6 : 1 and icons 4.5 : 1 at their darkest or
       lightest pixel — measure a card again when its shapes change. */
// x, y, half width, half height, turn, colour, opacity, blur.
const rcDrift = (deep, mid, haze) => [[300,30,150,60,24,mid,.75,26], [330,96,86,20,34,deep,.85,15], [250,120,46,80,30,mid,.7,22], [60,230,120,40,-14,mid,.55,28], [196,60,34,52,14,haze,.6,20]];
const rcGlow = (deep, mid) => [[318,36,84,56,0,mid,.75,24], [318,158,84,50,0,mid,.7,22], [328,58,30,20,0,deep,.85,12], [328,112,32,21,0,deep,.88,12]];
const rcHorizon = (ink, deep, mid, pale) => [[330,40,250,120,28,pale,.9,34], [408,46,160,104,30,mid,.78,28], [414,32,100,92,30,deep,.9,26], [420,6,70,70,30,ink,.85,24]];
/* `avatar`: the card's colour as a letter avatar — one flat colour, no gradient (Mohsin), its letter in
   the deepest tone ([ground, letter], at least 6 : 1). Read by shared.jsx avatarTint for every letter
   avatar, a record's or a colleague's, so a name's circle and its card are one colour. */
const RECORD_CARDS = [
  {id:'blue-drift', avatar:['#B9D6FC', '#123F85'], bg:'#EDF3FA', shapes:rcDrift('#3F8CF7', '#A9CFFB', '#F3E4D6')},
  {id:'lilac-drift', avatar:['#D3C6FB', '#3F2696'], bg:'#F2EFFB', shapes:rcDrift('#8A63F0', '#CDBDFB', '#F7DDE4')},
  {id:'mint-drift', avatar:['#B4E5CF', '#0E5238'], bg:'#EDF6F1', shapes:rcDrift('#3DB98A', '#AFE3CB', '#E3EFC9')},
  {id:'sky-peach', avatar:['#FFD3B6', '#7A3510'], bg:'#F1F4FA', shapes:[[300,20,160,64,16,'#B5D3FC',.9,28], [330,176,110,46,-20,'#FFC7A3',.8,26], [352,96,60,26,30,'#5B9BF8',.75,18], [70,230,130,36,-8,'#CFE0FB',.8,26]]},
  {id:'blue-glow', avatar:['#A9BBF3', '#152479'], bg:'#F2F1EC', shapes:rcGlow('#1B2F9C', '#8FAEEB')},
  {id:'violet-glow', avatar:['#D3B9F0', '#45168A'], bg:'#F4F0F4', shapes:rcGlow('#5A22A8', '#C3A4EE')},
  {id:'blue-horizon', avatar:['#C3CEE8', '#1F2A66'], bg:'#F1F4F5', shapes:rcHorizon('#151A3C', '#35479F', '#8397DE', '#CBDDF0')},
  {id:'green-horizon', avatar:['#8FCFB7', '#0B3B2E'], bg:'#F1F5F2', shapes:rcHorizon('#0B2B24', '#157A60', '#7CC9AE', '#CDE9DC')},
  {id:'midnight', avatar:['#1E2450', '#FFFFFF'], bg:'#12152B', dark:true, grain:.36, shapes:[[352,28,140,70,24,'#354CB8',.95,32], [384,120,74,60,10,'#4761CC',.6,28], [40,250,150,50,-10,'#2A3A8C',.8,30]]},
];
// The same name, the same card.
const recordCardOf = (name) => { let h = 2166136261; for(const c of String(name || '').trim().toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return RECORD_CARDS[(h >>> 0) % RECORD_CARDS.length]; };
// What stands on a card: its text, links, icons, buttons (contactDetail.jsx PanelHeroCtx).
const RC_INK = '#14151A';
const RECORD_CARD_TONES = {
  light: {text:RC_INK, muted:'rgba(20,21,26,.88)', link:RC_INK, icon:RC_INK, line:'transparent', fill:'rgba(255,255,255,.8)', fillHover:'#FFFFFF', button:RC_INK, buttonText:'#FFFFFF', tint:['#FFFFFF', RC_INK], actions:{background:'rgba(255,255,255,.86)', borderRadius:9}},
  dark: {text:'#FFFFFF', muted:'rgba(255,255,255,.92)', link:'#FFFFFF', icon:'#FFFFFF', line:'transparent', fill:'rgba(255,255,255,.12)', fillHover:'rgba(255,255,255,.28)', button:'#FFFFFF', buttonText:RC_INK, tint:['#FFFFFF', RC_INK], actions:{background:'rgba(255,255,255,.1)', borderRadius:9, filter:'brightness(0) invert(1)'}},
};
const recordCardTone = (card) => card.dark ? RECORD_CARD_TONES.dark : RECORD_CARD_TONES.light;
const RecordCardArt = React.memo(function RecordCardArt({card}){
  const id = 'rc' + React.useId().replace(/\W/g, ''), fill = {position:'absolute', inset:0, width:'100%', height:'100%', display:'block'};
  return <div aria-hidden="true" data-record-card={card.id} style={{position:'absolute', inset:0, zIndex:-1, borderRadius:16, overflow:'hidden', pointerEvents:'none'}}>
    <svg viewBox="0 0 376 235" preserveAspectRatio="none" style={fill}>
      <rect width="376" height="235" fill={card.bg}/>
      {[...new Set(card.shapes.map(s => s[7]))].map(blur => <filter key={blur} id={id + blur} filterUnits="userSpaceOnUse" x="-250" y="-250" width="900" height="760" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={blur}/></filter>)}
      {card.shapes.map(([x, y, rx, ry, turn, color, opacity, blur], i) => <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${turn} ${x} ${y})`} fill={color} fillOpacity={opacity} filter={`url(#${id + blur})`}/>)}
    </svg>
    <svg style={{...fill, mixBlendMode:'soft-light', opacity:card.grain || .44}}>
      <filter id={id + 'n'} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".82" numOctaves="2" seed="4"/>
        <feColorMatrix type="matrix" values="1.1 1.1 1.1 0 -1.15  1.1 1.1 1.1 0 -1.15  1.1 1.1 1.1 0 -1.15  0 0 0 0 1"/>
      </filter>
      <rect width="100%" height="100%" filter={`url(#${id}n)`}/>
    </svg>
  </div>;
});
Object.assign(window, {RECORD_CARDS, recordCardOf, recordCardTone, RecordCardArt});
