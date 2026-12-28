/* hof/one ERP — Smart Teammates (2026-12-28; AI Teammates for their first day).

   Smart Teammates do jobs in the CRM for a person. Mohsin: "teammates, not agents", a colorful drawn
   character each, textless; made by talking, with no form and no schedule on screen; and kept apart from
   the chats with Spring.
     · The person's own have a navigation of their own beside Spring's list while Smart Teammates is open (TeammatesNav;
       Mohsin: another layer of navigation, not in the chats): Search, then Active — just the face and the name, a dot
       when it has news or needs an answer — and On Holiday when someone is. One clicked opens in the side panel.
     · The Smart Teammates page: the specialists, small icons to choose from, and a box at the bottom, "What should
       your new teammate do?". Choosing one puts it in the box; what is written then is its job. A job that is
       another specialist's (teammateBetter) goes to that one by itself, and it says so, with Keep <the chosen
       one> beside it.
     · Making one, on the page itself (Mohsin: not in a side panel). It takes the parameters from the words and
       asks for the ones missing, one question at a time. Then the process, line by line (TeammateProcess): it
       reads the request, looks at the records the job is about, writes the job, sets the permissions — and a
       card: picture, name, the job, what it may use, Activate: from then on it is in the list. Said after the
       card, a change makes it again. In a chat with Spring, the same.
     · A teammate, in the side panel (TeammatePanel), three tabs. Chat: beside its picture, its job and its
       permissions (TeammateAbout), what it reported, How's It Going?,
       and a box to ask it anything or tell it things (a holiday, another name, when to work); while it
       works a line says what it is doing. Job: its name, the job as it was written; Change
       Job says it anew and the process runs again. Permissions: explicit — each thing it can do is
       Allowed or not, and what changes something or reaches someone has Ask First: the chat waits for
       Approve. Its ⋯: Send on Holiday / Back to Work, and Lay Off (Mohsin: people's words, never
       pause or delete).
     · Teammate Control (Settings → CRM Settings, as Sequence Control): the teammates at work, one row
       each — a person's own; everyone's for a Super Admin, who reads and controls them but doesn't
       write in their chats. A row opens the same panel; New Teammate opens the page they are made on, in
       the list's place, without Spring's chats.
     · Its picture is chosen from its job (teammateLookOf), never by hand; a job with no clear purpose has the
       one general character.
   A teammate belongs to the person who made it, and works with that person's own view of the records.
   Something new: a dot on its row, and the bell, its face the mark.

   How it is kept is how an AI model runs it, so the live product can put one behind it as it is:
     teammate (`aiTeammates`): {id, userId, src — the ready one it was made from, or 'own' —, look, name,
       paused, createdAt, lastRun, agent:{instructions — its system prompt —, params — what the
       conversation gave —, duties — the job written out —, abilities — its tools (TEAMMATE_CAN) —, free — the ones that change
       something and needn't ask first —, start — what sets it to work: {on:'ask'} a message, {on:'time', repeat, time}, {on:'event', event}}, notify,
       chat:{updatedAt, unread, busy, messages}} — the chat is the session: the messages are its events, `busy`
       its running state with the steps, a teammateAsk block a tool call waiting for approval.
   Like the rest of Spring this is mocked: nothing is emailed and no record is changed. What it reports
   is read live from the records. It works at its time, or on its event, while the CRM is open
   (AiTeammatesHost). The sample CRM gives each person three (`teammatesSampled`). Permission: Spring →
   Smart Teammates. The characters are drawn here — original, one family: Spring's rays are their hair. */

/* The drawings: a flat ground of one color, a white figure, one black line. `art`: the picture, viewBox
   0 0 240 160. `icon`: the small square one, viewBox 0 0 100 100 — a head and one thing it works with,
   both whole and inside its edge (Mohsin: nothing cut off). */
const TEAMMATE_LOOKS = (() => {
  const K='#16171A', W='#FFFFFF';
  const ln=(d,w=4,c=K)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const arm=(d)=>ln(d,25)+ln(d,17,W);
  const dot=(x,y,r=3)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${K}"/>`;
  const hair=(t='')=>`<g ${t}>`+ln('M97 40L88 29')+ln('M107 32L102 18')+ln('M120 29V13')+ln('M133 32L138 18')+ln('M143 40L152 29')+`</g>`;
  const body=(x=0)=>`<path d="M54 170C54 128 84 113 120 113s66 15 66 57z" fill="${W}"/><path d="M107 88h26v28h-26z" fill="${W}"/>`;
  const head=()=>`<circle cx="88" cy="70" r="8" fill="${W}"/><circle cx="152" cy="70" r="8" fill="${W}"/><path d="M120 30c20 0 32 14 32 34 0 24-14 40-32 40s-32-16-32-40c0-20 12-34 32-34z" fill="${W}"/>`+ln('M108 103q12 6 24 0',3.5);
  const nose=ln('M120 64q-6 9 1 10',3.5);
  const smile=ln('M108 84q12 10 24 0',3.8);
  const eyes=dot(108,60)+dot(133,60);
  const brows=ln('M102 50q6-4 11-1',3.5)+ln('M128 49q6-3 11 1',3.5);
  const star=(x,y,r,f=W,s=K,w=4)=>{let p='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.46:r;p+=(i?'L':'M')+(x+q*Math.cos(a)).toFixed(1)+' '+(y+q*Math.sin(a)).toFixed(1)}return `<path d="${p}z" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round"/>`};
  const spark=(x,y,r)=>ln(`M${x} ${y-r}V${y+r}M${x-r} ${y}H${x+r}`,3,W);
  const looks={
   sales:{color:'#7F95FF', art:()=>
     ln('M196 28q10 8 10 20',3.5,W)+ln('M208 18q15 12 15 31',3.5,W)+
     body()+arm('M172 150C190 130 190 104 182 74')+ln('M173 67l-5-10M181 63l-1-12M190 65l4-11',5)+head()+hair()+eyes+brows+nose+smile+
     ln('M86 62C84 22 156 22 154 62',5)+`<rect x="78" y="58" width="15" height="25" rx="7" fill="${K}"/><rect x="147" y="58" width="15" height="25" rx="7" fill="${K}"/>`+ln('M85 82q2 14 16 14',4)+`<circle cx="103" cy="96" r="4" fill="${K}"/>`+
     ln('M108 117l12 12 12-12',4)+`<path d="M120 129l-7 9 7 26 7-26z" fill="${K}"/>`},
   cold:{color:'#FF6F61', art:()=>
     ln('M20 120C44 126 52 96 38 92s-14 22 8 20 34-30 40-44',3,W)+
     body()+arm('M76 152C60 138 58 112 72 84')+head()+hair()+dot(107,61)+dot(132,58)+ln('M101 51q6-5 11-2',3.5)+ln('M127 48q7-5 12 0',3.5)+nose+ln('M110 85q10 8 20-2',3.8)+
     `<g transform="rotate(-14 62 52)"><path d="M28 58L98 32 76 82 60 68z" fill="${W}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/><path d="M98 32L60 68v18l9-11" fill="${W}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/></g>`+
     `<g transform="rotate(10 196 96)"><rect x="172" y="80" width="48" height="33" rx="4" fill="${W}" stroke="${K}" stroke-width="4"/>${ln('M174 84l22 16 22-16',4)}</g>`+ln('M206 58l8-10M194 54v-12',3.5,W)},
   lost:{color:'#A68BFF', art:()=>
     ln('M18 40h30M18 54h20',4,W)+ln('M196 112l12-16 10 10 14-22',4,W)+
     body()+head()+hair()+dot(107,61)+ln('M100 50q6-3 12 1',3.5)+ln('M112 88h14',3.8)+ln('M117 66q-5 8 1 9',3.5)+
     arm('M176 152C186 132 182 116 170 100')+ln('M168 96L150 76',7)+ln('M166 101l8-5M171 107l8-5',3)+`<circle cx="138" cy="62" r="20" fill="${W}" stroke="${K}" stroke-width="5"/><circle cx="138" cy="62" r="7" fill="${K}"/><circle cx="141" cy="59" r="2.2" fill="${W}"/>`},
   finder:{color:'#1FC98D', art:()=>
     ln('M14 104q12-20 30-8 6-18 24-10',3.5,W)+ln('M196 40q6-6 12 0q6-6 12 0',3.5,W)+ln('M22 42q6-6 12 0q6-6 12 0',3.5,W)+
     body()+head()+hair()+
     arm('M66 154C56 124 72 100 86 86')+arm('M174 154C184 124 168 100 154 86')+
     `<path d="M92 52h24l3 28H87z" fill="${K}"/><path d="M124 52h24l5 28h-32z" fill="${K}"/><rect x="114" y="58" width="12" height="9" fill="${K}"/><circle cx="103" cy="80" r="15" fill="${W}" stroke="${K}" stroke-width="5"/><circle cx="137" cy="80" r="15" fill="${W}" stroke="${K}" stroke-width="5"/>`+ln('M97 78q3-6 8-6M131 78q3-6 8-6',3)+ln('M113 100q7 5 14 0',3.8)+ln('M82 82l8 3M81 89l8 3M158 82l-8 3M159 89l-8 3',3)},
   pay:{color:'#FFC533', art:()=>
     ln('M186 34l8-10M202 46l13-4M200 62l12 5',3.8,W)+
     body()+head()+hair()+ln('M102 61q6-6 12 0',3.8)+ln('M127 61q6-6 12 0',3.8)+nose+`<path d="M108 82q12 16 25 0z" fill="${K}"/>`+
     arm('M172 152C186 136 184 116 178 100')+`<circle cx="172" cy="70" r="23" fill="${W}" stroke="${K}" stroke-width="5"/>`+ln('M172 57v14l9 6',4.5)+ln('M154 50l-8-7M190 50l8-7',5)+ln('M171 101l10 0M173 108l10 0',3)},
   review:{color:'#FF8FD0', art:()=>
     star(34,54,11,'none',W,3.5)+star(206,44,13,'none',W,3.5)+star(212,104,8,'none',W,3)+
     body()+head()+hair()+ln('M101 62q6-8 13 0',4)+ln('M126 62q6-8 13 0',4)+nose+ln('M107 82q13 13 26 0',3.8)+
     star(120,132,26)+arm('M62 158C62 142 76 134 92 138')+arm('M178 158C178 142 164 134 148 138')+ln('M90 133l6 2M89 140l7 1M150 133l-6 2M151 140l-7 1',3)+ln('M96 78h-5M149 78h-5',3.5,'#FF8FD0')},
   clean:{color:'#FF9D3F', art:()=>
     spark(38,46,8)+spark(58,78,5)+spark(26,96,5)+
     body()+head()+`<path d="M86 48C90 22 150 22 154 48z" fill="${K}"/>`+ln('M92 48h70',6)+ln('M104 30L99 15M120 27V10M136 30l5-15',4)+eyes+nose+ln('M110 85q8 6 17-3',3.8)+
     ln('M190 14L182 122',6)+`<path d="M168 118h28l8 34h-46z" fill="${W}" stroke="${K}" stroke-width="4.5" stroke-linejoin="round"/>`+ln('M176 134l-2 16M184 134v16M192 134l3 16',3.5)+arm('M160 146C166 122 174 104 186 84')+ln('M181 80l9 3M178 87l9 3',3)},
   idea:{color:'#35C3D6', art:()=>
     ln('M30 62l-9-7M42 44l-6-10M62 36V25',3.8,W)+
     body()+head()+hair()+dot(107,61)+dot(132,61)+ln('M100 50q7-6 13-2',3.5)+ln('M127 48q7-4 12 2',3.5)+nose+`<path d="M110 83q10 14 21 0z" fill="${K}"/>`+
     arm('M72 152C56 138 54 122 60 108')+ln('M54 100l0 -12M66 100l0 -12',5)+`<path d="M44 66a16 16 0 1 1 32 0c0 9-7 11-8 20H52c-1-9-8-11-8-20z" fill="${W}" stroke="${K}" stroke-width="4.5" stroke-linejoin="round"/>`+ln('M54 95h12M55 68l5 5 5-5M60 73v12',3.5)+ln('M55 111l10 0M54 118l10 1',3)},
   note:{color:'#A9D14B', art:()=>
     ln('M28 50h26M28 64h16',4,W)+ln('M190 44l9 9 16-18',4.5,W)+
     body()+head()+hair()+eyes+brows+nose+smile+
     `<rect x="91" y="112" width="58" height="60" rx="6" fill="${W}" stroke="${K}" stroke-width="4.5"/><rect x="108" y="106" width="24" height="12" rx="4" fill="${K}"/>`+ln('M103 131h34M103 143h22',3.8)+arm('M58 160C62 146 72 140 86 142')+arm('M182 160C178 146 168 140 154 142')+ln('M83 137l7 1M82 145l8 0M157 137l-7 1M158 145l-8 0',3)},
   report:{color:'#56BDF2', art:()=>
     ln('M22 58l14-12 12 8 18-20',4,W)+ln('M56 34h10v10',4,W)+
     body()+head()+hair()+eyes+brows+nose+smile+
     arm('M174 154C184 142 184 132 180 122')+`<g transform="translate(8 0)"><rect x="158" y="44" width="64" height="76" rx="7" fill="${W}" stroke="${K}" stroke-width="4.5"/>`+ln('M172 104V88',8)+ln('M190 104V74',8)+ln('M208 104V60',8)+`</g>`+ln('M175 125l9 0M176 132l9 0',3)},
   meeting:{color:'#D9A8F5', art:()=>
     ln('M26 44h22M26 58h14',4,W)+
     body()+head()+hair()+dot(107,61)+dot(132,61)+brows+nose+`<path d="M110 83q10 13 21 0z" fill="${K}"/>`+
     arm('M174 154C186 144 188 134 186 124')+`<g transform="translate(9 0)"><rect x="156" y="52" width="68" height="66" rx="8" fill="${W}" stroke="${K}" stroke-width="4.5"/><path d="M158 60q0-6 6-6h52q6 0 6 6v12h-64z" fill="${K}"/>`+ln('M174 58V44M206 58V44',5)+ln('M176 94l9 9 18-18',5)+`</g>`+ln('M180 124l9 0M181 131l9 0',3)},
   letter:{color:'#FFB199', art:()=>
     ln('M24 42q8-10 16 0t16 0',4,W)+ln('M24 60q8-10 16 0',4,W)+
     body()+head()+hair()+dot(108,62)+dot(133,62)+ln('M102 51q6-4 11-1',3.5)+ln('M128 50q6-3 11 1',3.5)+nose+ln('M112 86q8 6 16-1',3.8)+
     arm('M174 154C188 140 190 118 184 100')+ln('M174 104L204 44',11)+ln('M174 104L204 44',4,W)+`<path d="M168 96l12 6-14 14z" fill="${K}"/>`+ln('M178 92l9 4M175 99l9 4',3)+ln('M146 124h18',4)},
   document:{color:'#7FD3C4', art:()=>
     ln('M24 46h26M24 60h18M24 74h22',4,W)+
     body()+head()+hair()+eyes+brows+nose+smile+
     `<path d="M88 116h20l7 8h37v46H88z" fill="${W}" stroke="${K}" stroke-width="4.5" stroke-linejoin="round"/><path d="M98 116v-10h40v18" fill="${W}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`+ln('M106 113h22',3.5)+arm('M56 160C60 148 70 144 84 146')+arm('M184 160C180 148 172 144 156 146')+ln('M81 141l7 1M80 149l8 0M159 141l-7 1M160 149l-8 0',3)},
   any:{color:'#A9B8D6', art:()=>
     spark(36,46,7)+spark(58,72,5)+
     body()+arm('M172 152C190 134 192 112 186 86')+ln('M177 78l-6-9M185 74l-1-12M193 77l5-10',5)+ln('M206 60q8 8 8 18M198 100q8 0 14-6',3.5,W)+
     head()+hair()+eyes+brows+nose+smile},
  };
  // The icons: the head where `at` puts it (its left, its top, its scale), then the thing, drawn over it.
  const face = (x, y, k, parts) => `<g transform="translate(${(x - 80 * k).toFixed(1)} ${(y - 11 * k).toFixed(1)}) scale(${k})"><circle cx="88" cy="70" r="8" fill="${W}"/><circle cx="152" cy="70" r="8" fill="${W}"/><path d="M120 30c20 0 32 14 32 34 0 24-14 40-32 40s-32-16-32-40c0-20 12-34 32-34z" fill="${W}"/>${parts}</g>`;
  const thing = (d, w=3.2) => `<path d="${d}" fill="${W}" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const icons = {
    sales:() => face(17, 11, .82, hair() + eyes + brows + nose + smile + ln('M86 62C84 22 156 22 154 62', 5) + `<rect x="79" y="57" width="15" height="26" rx="7" fill="${K}"/><rect x="146" y="57" width="15" height="26" rx="7" fill="${K}"/>` + ln('M86 82q2 14 16 14', 4) + `<circle cx="104" cy="96" r="4.5" fill="${K}"/>`),
    cold:() => face(10, 25, .7, hair() + dot(107,61) + dot(132,58) + ln('M101 51q6-5 11-2', 3.8) + ln('M127 48q7-5 12 0', 3.8) + nose + ln('M110 85q10 8 20-2', 4)) + thing('M53 23L90 12 76 43 67 32z') + thing('M90 12L67 32v11l6-5'),
    lost:() => face(12, 12, .74, hair() + dot(107,61) + ln('M100 50q6-3 12 1', 3.8) + ln('M110 88h14', 4) + ln('M117 66q-5 8 1 9', 3.8)) + ln('M68 62L83 82', 7) + `<circle cx="58" cy="49" r="15" fill="${W}" stroke="${K}" stroke-width="4"/><circle cx="57" cy="49" r="5" fill="${K}"/><circle cx="59" cy="47" r="1.6" fill="${W}"/>`,
    finder:() => face(17, 11, .82, hair() + `<path d="M92 50h24l3 28H87z" fill="${K}"/><path d="M124 50h24l5 28h-32z" fill="${K}"/><rect x="114" y="56" width="12" height="9" fill="${K}"/><circle cx="103" cy="76" r="14" fill="${W}" stroke="${K}" stroke-width="5"/><circle cx="137" cy="76" r="14" fill="${W}" stroke="${K}" stroke-width="5"/>` + ln('M97 74q3-6 8-6M131 74q3-6 8-6', 3) + ln('M112 95q8 5 16 0', 4)),
    pay:() => face(10, 10, .74, hair() + ln('M102 61q6-6 12 0', 4) + ln('M127 61q6-6 12 0', 4) + nose + `<path d="M106 81q10 13 21 0z" fill="${K}"/>`) + ln('M61 58l-3-3M83 58l3-3', 4) + `<circle cx="72" cy="72" r="16" fill="${W}" stroke="${K}" stroke-width="4"/>` + ln('M72 63v10l6 3', 3.4),
    review:() => face(10, 10, .74, hair() + ln('M101 62q6-8 13 0', 4.2) + ln('M126 62q6-8 13 0', 4.2) + nose + ln('M105 82q10 10 20 1', 4)) + star(69, 71, 20, W, K, 3.6),
    clean:() => face(10, 14, .74, `<path d="M86 48C90 18 150 18 154 48z" fill="${K}"/>` + ln('M90 48h72', 6) + dot(108,62) + dot(133,62) + nose + ln('M109 85q9 7 19-3', 4)) + ln('M83 14L77 56', 4.4) + thing('M68 55h17l4 26H61z', 3.6) + ln('M72.5 65l-1.5 10M78.5 65v10', 2.8),
    idea:() => face(10, 23, .72, hair() + dot(107,61) + dot(132,61) + ln('M100 50q7-6 13-2', 3.8) + ln('M127 48q7-4 12 2', 3.8) + nose + `<path d="M109 83q10 14 22 0z" fill="${K}"/>`) + thing('M63 26a13 13 0 1 1 26 0c0 7-5 9-6 16H69c-1-7-6-9-6-16z', 3.6) + ln('M70 48h12', 3.6) + ln('M72 27l4 4 4-4', 2.8),
    note:() => face(10, 10, .74, hair() + eyes + brows + nose + smile) + `<rect x="55" y="54" width="32" height="35" rx="4" fill="${W}" stroke="${K}" stroke-width="3.6"/><rect x="64" y="49" width="14" height="9" rx="3" fill="${K}"/>` + ln('M62 68h18M62 77h11', 3.2),
    report:() => face(10, 10, .74, hair() + eyes + brows + nose + smile) + `<rect x="53" y="51" width="37" height="38" rx="5" fill="${W}" stroke="${K}" stroke-width="3.6"/>` + ln('M62 80v-7', 5) + ln('M71.5 80V67', 5) + ln('M81 80V60', 5),
    meeting:() => face(10, 10, .74, hair() + eyes + brows + nose + `<path d="M109 82q10 12 22 0z" fill="${K}"/>`) + `<rect x="53" y="54" width="37" height="35" rx="5" fill="${W}" stroke="${K}" stroke-width="3.6"/><path d="M54 63v-4q0-4 4-4h27q4 0 4 4v4z" fill="${K}"/>` + ln('M62 56v-6M81 56v-6', 3.6) + ln('M64 75l5 5 10-10', 3.6),
    letter:() => face(10, 10, .74, hair() + dot(108,62) + dot(133,62) + brows + nose + ln('M110 85q9 6 18-1', 4)) + ln('M66 78L83 50', 9) + ln('M66 78L83 50', 3, W) + `<path d="M60.5 74l9.5 6-11 8z" fill="${K}"/>` + ln('M70 89h18', 3.6),
    document:() => face(10, 10, .74, hair() + eyes + brows + nose + smile) + `<path d="M60 58v-8h24v14" fill="${W}" stroke="${K}" stroke-width="3.2" stroke-linejoin="round"/><path d="M53 59h13l4 5h20v25H53z" fill="${W}" stroke="${K}" stroke-width="3.6" stroke-linejoin="round"/>` + ln('M61 76h20', 3.2),
    any:() => face(17, 11, .82, hair() + eyes + brows + nose + smile),
  };
  Object.keys(looks).forEach(k => { looks[k].icon = icons[k]; });
  return looks;
})();
/* Its picture comes from its job, never picked by hand (2026-12-28, Mohsin: "the system will automatically
   choose an illustration for you"): a specialist has its own; one of the person's own, the first of these its job
   is about; a job that says none of them, the one general character, 'any'. */
const TEAMMATE_LOOK_FOR = [['meeting', /meeting|calendar|appointment|consultation|\bbook(ing)?\b/], ['report', /report|summar|\bsum\b|numbers|figures|\bkpis?\b|forecast|trend|compare|analy|how many|performance/],
  ['document', /document|contract|passport|paperwork|\bfiles?\b|\bforms?\b|\bquotes?\b|quotation/], ['pay', /payment|invoice|\bcash\b/], ['note', /\btasks?\b|to-?dos?\b|\bremind|follow.?up|checklist|\bnotes?\b/], ['letter', /e-?mail|letter|messag|\bwrite|\bdraft|\brepl(y|ies)|newsletter|translat/],
  ['sales', /\bcalls?\b|phone|support|question/], ['idea', /\bideas?\b|suggest|improv|\bplan/], ['finder', /\bwatch|keep an eye|monitor|\bfind|\bsearch|\blook/]];
const teammateLookOf = (src, job) => { if(TEAMMATE_READY[src]) return src; const q = String(job || '').toLowerCase(), hit = TEAMMATE_LOOK_FOR.find(([, re]) => re.test(q)); return hit ? hit[0] : 'any'; };
const teammateSvg = (look, view, gray) => { const l = TEAMMATE_LOOKS[look] || TEAMMATE_LOOKS.any;
  return `<svg viewBox="${view}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style="display:block;width:100%;height:100%"><rect width="240" height="160" fill="${gray ? '#D5D7DD' : l.color}"/>${l.art()}</svg>`; };
const teammateIcon = (look) => { const l = TEAMMATE_LOOKS[look] || TEAMMATE_LOOKS.any;
  return `<svg viewBox="0 0 100 100" aria-hidden="true" style="display:block;width:100%;height:100%"><rect width="100" height="100" fill="${l.color}"/>${l.icon()}</svg>`; };
// The picture, filling its box; the icon, a rounded square.
const TeammateArt = React.memo(({look, gray}) => <span style={{display:'block', width:'100%', height:'100%'}} dangerouslySetInnerHTML={{__html:teammateSvg(look, '0 0 240 160', gray)}}/>);
const TeammateFace = React.memo(({look, size = 30}) => <span aria-hidden="true" style={{display:'block', width:size, height:size, borderRadius:'30%', overflow:'hidden', flexShrink:0}}
  dangerouslySetInnerHTML={{__html:teammateIcon(look)}}/>);

/* The ready ones. `line`: its card's tooltip. `job`: what it is told to do. `start`: what sets it to
   work besides a message. `first`: what a person might say to it first. `can`: its abilities. */
const TEAMMATE_READY = {
  cold:{name:'Outreach Specialist', line:'Turns your list into leads and emails them', job:'Contact the people I choose about what we offer, and tell me who replies.', start:{on:'ask'}, first:'Email the companies on my list', can:['leads', 'files', 'web', 'create', 'email', 'sequence'], steps:['Reading…', 'Writing the first email…']},
  lost:{name:'Win-Loss Analyst', line:'Tells you why deals were lost', job:'Check the deals we lost and tell me why we lost them.', start:{on:'time', repeat:'day', time:'19:00'}, first:'Why did we lose deals?', can:['deals', 'activity'], steps:['Reading the lost deals…', 'Reading their calls and emails…']},
  sales:{name:'Sales Advisor', line:'Finds your leads to contact next', job:'Look through my leads and tell me who to contact next.', start:{on:'time', repeat:'weekday', time:'09:00'}, first:'Who should I contact next?', can:['leads', 'activity'], steps:['Reading your leads…', 'Reading their activity…']},
  finder:{name:'Market Researcher', line:'Finds companies that fit your business', job:'Find companies that fit our business and add them as leads.', start:{on:'ask'}, first:'Find new companies for us', can:['web', 'create'], steps:['Reading…']},
  pay:{name:'Receivables Officer', line:'Watches the payments that are due', job:'Tell me which payments are due this week and prepare the reminders.', start:{on:'time', repeat:'day', time:'10:00'}, first:'Which payments are due?', can:['payments', 'email'], steps:['Reading the payment plans…', 'Preparing the reminders…']},
  review:{name:'Client Relations Officer', line:'Asks happy clients for a Google review', job:'Ask the clients of our won deals for a Google review.', start:{on:'event', event:'won'}, first:'Ask our clients for a review', can:['deals', 'email'], steps:['Reading the won deals…', 'Writing the email…']},
  clean:{name:'Data Steward', line:'Finds duplicate records', job:'Find duplicate records and get them ready to merge.', start:{on:'time', repeat:'5', time:'17:00'}, first:'Find duplicate records', can:['leads', 'deals', 'customers'], steps:['Reading the records…', 'Comparing them…']},
};
// Their names on the first day (Mohsin: titles as people have them, no "AI"): a teammate still called that takes the new one.
const TEAMMATE_OLD_NAMES = {'AI Cold Marketer':'cold', 'AI Deal Lost Analyst':'lost', 'AI Sales Professional':'sales', 'AI Lead Finder':'finder', 'AI Payment Reminder':'pay', 'AI Review Collector':'review', 'AI Data Cleaner':'clean'};
const teammateNewName = (name) => { const m = String(name || '').match(/^(.+?)( \d+)?$/), k = m && TEAMMATE_OLD_NAMES[m[1]]; return k ? TEAMMATE_READY[k].name + (m[2] || '') : name; };
/* What a teammate may use — the tools it is given, its Permissions. `ask`: it changes something or reaches someone, so
   each use waits for the person's Approve in the chat; the rest only read, and need no asking. */
const TEAMMATE_CAN = {
  leads:{icon:'leads', label:'Read leads'}, deals:{icon:'deals', label:'Read deals'}, customers:{icon:'customers', label:'Read customers'}, activity:{icon:'activity', label:'Read calls, emails and notes'},
  payments:{icon:'coins', label:'Read payment plans'}, tasks:{icon:'tasks', label:'Read tasks'}, files:{icon:'paperclip', label:'Read the files you attach'}, web:{icon:'search', label:'Search the public web'},
  create:{icon:'plus', label:'Create leads', ask:true}, update:{icon:'edit', label:'Change a stage, status or property', ask:true}, todo:{icon:'tasks', label:'Create tasks', ask:true},
  email:{icon:'envelope', label:'Send emails', ask:true}, sequence:{icon:'forward', label:'Run email sequences', ask:true},
};
const TEAMMATE_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TEAMMATE_EVENTS = {
  lost:{label:'a deal is lost', said:/\blost\b/, ids:(hub) => (hubSeen(hub).deals || []).filter(d => recordStageType('deals', d) === 'lost').map(d => String(d.id))},
  won:{label:'a deal is won', said:/\bwon\b|\bwin\b/, ids:(hub) => (hubSeen(hub).deals || []).filter(d => recordStageType('deals', d) === 'won').map(d => String(d.id))},
  lead:{label:'a new lead comes in', said:/\bnew lead|\blead (comes|arrives|is created)/, ids:(hub) => (hubSeen(hub).contacts || []).map(r => String(r.id))},
};
/* What sets it to work, when the words say so: a time ("every evening", "on Fridays at 5 pm") or
   something happening ("whenever a deal is lost"); null: they don't say. Kept with the teammate, never
   shown as a schedule — asked "when do you work?" it says it. */
function teammateStartSaid(text){
  const q = String(text || '').toLowerCase();
  if(/\b(when|whenever|every time|each time|as soon as)\b/.test(q)){ const e = Object.keys(TEAMMATE_EVENTS).find(k => TEAMMATE_EVENTS[k].said.test(q)); if(e) return {on:'event', event:e}; }
  const m = q.match(/\b(?:at|by)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)|\d{1,2}:\d{2})/), day = TEAMMATE_DAYS.findIndex(d => new RegExp(`\\b(every|each|on)\\s+${d.toLowerCase()}`).test(q));
  if(!m && day < 0 && !/\b(every|each)\s+(single\s+)?(day|morning|afternoon|evening|night|week|weekday|working day)\b|\bdaily\b|\bweekly\b|\bweekdays\b/.test(q)) return null;
  const t = m && parseTime(m[1].replace(/\./g, ''));
  return {on:'time', repeat: day >= 0 ? String(day) : /weekday|working day/.test(q) ? 'weekday' : /\bweek(ly)?\b/.test(q) ? '1' : 'day',
    time: t || (/evening|night/.test(q) ? '18:00' : /afternoon/.test(q) ? '14:00' : '09:00')};
}
const teammateStartText = (s) => !s || s.on === 'ask' ? 'When you ask me.' : s.on === 'event' ? `When ${TEAMMATE_EVENTS[s.event].label}.`
  : `${s.repeat === 'day' ? 'Every day' : s.repeat === 'weekday' ? 'On weekdays' : `On ${TEAMMATE_DAYS[Number(s.repeat)]}s`} at ${timeLabel(s.time)}.`;
// The last moment a teammate was due to work, at or before `now` (in the person's zone); null: no time of its own.
function teammateDueAt(s, now = Date.now()){
  if(!s || s.on !== 'time' || !s.time) return null;
  const [h, m] = s.time.split(':').map(Number);
  for(let i = 0; i <= 7; i++){ const day = now - i * 86400000, p = zonedParts(day), at = day - (day % 60000) + ((h * 60 + m) - (p.h * 60 + p.mi)) * 60000;
    const wd = new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay();
    if(at <= now && (s.repeat === 'day' || (s.repeat === 'weekday' ? wd >= 1 && wd <= 5 : String(wd) === s.repeat))) return at; }
  return null;
}

/* ── Making one, from what is said ── the words → parameters → a card to create it from. */
const teammateWanted = (text) => { const q = String(text || '').toLowerCase(); if(/workflow|automat/.test(q)) return false;
  return /\b(teammate|agent)\b/.test(q) || (/\b(every|each)\s+(single\s+)?(day|morning|afternoon|evening|night|week|weekday|time|\w+day)\b|\bdaily\b|\bweekly\b|\bwhenever\b|\bkeep (an eye|watching|checking)\b/.test(q) && q.split(/\s+/).length > 3); };
function teammateKindOf(text){
  const q = String(text || '').toLowerCase();
  if(/\blos(t|e|ing)\b/.test(q)) return 'lost';
  if(/\breview/.test(q)) return 'review';
  if(/\bcold\b|market(er|ing)|outreach|campaign|\bsell(ing|s)?\b|\bemail (them|people|compan|clinic|everyone|my|the)/.test(q)) return 'cold';
  if(/\bpayments?\b|\bunpaid\b/.test(q)) return 'pay';
  if(/duplicat|clean(er| up)?\b/.test(q)) return 'clean';
  if(/\b(find|search|look) .*(compan|business|prospect|new lead|people)/.test(q)) return 'finder';
  if(/sales (professional|person|rep)|\b(who|whom|which) .*(contact|call)\b/.test(q)) return 'sales';
  return 'own';
}
/* A job said to the specialist chosen that is another's: that one, else null (the chosen one keeps it — also
   when the words name no job of anyone's: "give me a report"). */
function teammateBetter(chosen, text){
  const k = teammateKindOf(text), q = String(text || '').toLowerCase();
  if(!TEAMMATE_READY[chosen] || k === 'own' || k === chosen) return null;
  if(k === 'cold' && TEAMMATE_READY[chosen].can.includes('email') && !/\bcold\b|market|outreach|campaign|\bsell/.test(q)) return null;   // "email them the reminders"
  if(chosen === 'cold' && k === 'finder' && /\b(email|write|contact|message)\b/.test(q)) return null;   // it finds companies too, to write to them
  return k;
}
const TEAMMATE_WHO = ['My Leads', 'My List', 'New Companies'];
// What the words answer. `asking`: the question they reply to. `params`: {who: 'leads' | 'list' | 'web', whom, file, offer}.
function teammateTake(kind, params, asking, text, files = []){
  const p = {...params}, t = String(text || '').trim(), q = t.toLowerCase();
  if(files.length){ p.file = files[0].name; if(kind === 'cold') p.who = 'list'; }
  if(kind === 'cold'){
    if(!p.who || asking === 'who'){ if(/\b(my|our|existing) leads\b/.test(q)) p.who = 'leads'; else if(/\blist\b|\bcsv\b|\bsheet\b/.test(q)) p.who = 'list'; else if(/\bnew compan|\bfind\b|\bpublic\b|\bonline\b/.test(q)) p.who = 'web'; else if(asking === 'who' && t){ p.who = 'web'; p.whom = t; } }
    const o = t.match(/\b(?:sell(?:ing)?|offer(?:ing)?|promot(?:e|ing)|about)\s+(?:them\s+)?(.{3,}?)(?:\s+to\s+|[.,;!?]|$)/i);
    if(asking === 'offer' && t) p.offer = t; else if(!p.offer && o && !/^(it|them|this|what we)/i.test(o[1])) p.offer = o[1];
  }
  if(kind === 'finder' && !p.whom && (asking === 'whom' ? t : /\bin\b|\bconsult|\bclinic|\bagenc|\bschool/.test(q))) p.whom = t;
  return p;
}
// What is still needed, one question at a time: {key, text, options?}, else null.
function teammateMissing(kind, p){
  if(kind === 'cold' && !p.who) return {key:'who', text:'Who should it contact?', mine:'Who should I contact?', options:TEAMMATE_WHO};
  if(kind === 'cold' && !p.offer) return {key:'offer', text:'What are we offering them?', mine:'What are we offering them?'};
  if(kind === 'finder' && !p.whom) return {key:'whom', text:'Which companies should it look for?', mine:'Which companies should I look for?'};
  return null;
}
const teammateNameSaid = (text) => { const m = String(text || '').match(/\b(?:call (?:it|yourself|you)|named|name it|teammate called|your name is)\s+(?:is\s+|to\s+)?["“']?([^"”'.,!?]{2,40})/i); return m ? m[1].trim().replace(/^./, c => c.toUpperCase()) : ''; };
function teammateNameFor(text){
  const q = text.toLowerCase(), noun = [['Accounts', /payment|invoice/], ['Deal', /\bdeals?\b/], ['Client', /customer|client|\bcases?\b/], ['Lead', /\bleads?\b/], ['Task', /\btasks?\b/], ['Meeting', /meeting/], ['Communications', /email/], ['Document', /document|\bfiles?\b/]].find(([, re]) => re.test(q));
  const role = /\b(write|draft|prepare)/.test(q) ? 'Writer' : /\bremind/.test(q) ? 'Coordinator' : /\b(watch|check|whenever|keep)/.test(q) ? 'Supervisor' : /\b(report|tell|show|sum|list)/.test(q) ? 'Analyst' : 'Associate';
  if(role === 'Writer' && /email|letter|messag/.test(q)) return 'Correspondence Officer';
  if(noun && noun[0] === 'Meeting' && role !== 'Analyst') return 'Meetings Coordinator';
  return noun ? `${noun[0]} ${role}` : role === 'Associate' ? 'Executive Assistant' : `Business ${role}`;
}
const teammateCanFor = (text) => { const q = text.toLowerCase(), out = [['leads', /\bleads?\b/], ['deals', /\bdeals?\b/], ['customers', /customer|client|\bcases?\b/], ['tasks', /\btasks?\b/], ['payments', /payment|invoice/], ['activity', /call|note|email|meeting|contacted/], ['web', /\bweb\b|online|public/], ['email', /\b(send|write|email (them|him|her|the|my))\b/],
  ['create', /\b(create|add|make)\b.*\bleads?\b/], ['update', /\b(update|change|move|set|put)\b.*\b(stage|status|pipeline|propert)/], ['todo', /\b(create|add|give)\b.*\btasks?\b/], ['sequence', /\bsequence/]].filter(([, re]) => re.test(q)).map(([k]) => k);
  const list = out.includes('todo') ? out.filter(k => k !== 'tasks') : out;   // giving a task isn't reading them
  return list.length ? list : ['leads', 'deals', 'customers']; };
/* The job, written out: what it does, in order (in the live product the model writes it from the request
   and the records it read). */
function teammateDuties(src, a){
  const p = a.params || {}, can = a.abilities || [], out = {
    cold:() => [p.who === 'leads' ? 'Pick your leads that have an email' : p.who === 'web' ? 'Find companies on the public web' : `Read ${p.file || 'your list'}`, p.who !== 'leads' && 'Skip who is already a lead, create the rest', p.offer ? `Write to them about ${p.offer}` : 'Write to them about what you offer', 'Tell you who replies'],
    lost:() => ['Read every lost deal', 'Read its calls, emails and notes', 'Find what they have in common', 'Tell you why they were lost'],
    sales:() => ['Read your leads and their activity', 'Find who was never contacted', 'Put the best ones first', 'Tell you who to contact next'],
    finder:() => [`Search the public web${p.whom ? ` for ${p.whom.replace(/^(find|search for|look for)\s+/i, '')}` : ''}`, 'Skip who is already a lead', 'Create the rest as leads'],
    pay:() => ['Read the payment plans', 'Find what is due and overdue', 'Write the reminders'],
    review:() => ['Watch for won deals', 'Write to the client', 'Ask for a Google review'],
    clean:() => ['Compare leads, deals and customers', 'Find the same email or phone', 'Get each set ready to merge'],
  }[src];
  if(out) return out().filter(Boolean);
  const reads = ['leads', 'deals', 'customers', 'tasks'].filter(k => can.includes(k)).concat(can.includes('payments') ? ['payment plans'] : []), s = a.start || {};
  return [s.on === 'event' && `Start when ${TEAMMATE_EVENTS[s.event].label}`, reads.length > 0 && `Read your ${reads.join(', ').replace(/, ([^,]*)$/, ' and $1')}`, can.includes('activity') && 'Read the calls, emails and notes', can.includes('web') && 'Search the public web', can.includes('create') && 'Create the leads', can.includes('update') && 'Update the records',
    can.includes('email') && 'Write the email', can.includes('todo') && 'Create the task', can.includes('sequence') && 'Start the sequence', 'Tell you when it is done'].filter(Boolean);
}
// The process, a line each: [while it does it, once done] — the records it looked at are counted from what the person may see.
function teammateThinking(src, a, hub, me){
  const seen = hubSeen(hub), p = a.params || {}, mine = (o) => (seen[o] || []).filter(springMine(me)), n = (c, one, many) => `${c.toLocaleString('en-US')} ${c === 1 ? one : many}`;
  const at = (st) => (seen.deals || []).filter(d => recordStageType('deals', d) === st).length;
  const what = src === 'cold' ? (p.who === 'leads' ? `your ${n(mine('contacts').filter(r => r.email).length, 'lead', 'leads')} with an email` : p.who === 'web' ? 'what we offer' : p.file || 'the leads you have') : src === 'lost' ? n(at('lost'), 'lost deal', 'lost deals') : src === 'sales' ? `your ${n(mine('contacts').length, 'lead', 'leads')}`
    : src === 'finder' ? n((seen.customers || []).length, 'customer', 'customers') : src === 'pay' ? n(myDayPayments(hub, me).length, 'payment due', 'payments due') : src === 'review' ? n(teammateWon(hub, me).length, 'won deal', 'won deals') : src === 'clean' ? n(['contacts', 'deals', 'customers'].reduce((t, o) => t + (seen[o] || []).length, 0), 'record', 'records')
    : [['leads', 'contacts', 'lead', 'leads'], ['deals', 'deals', 'deal', 'deals'], ['customers', 'customers', 'customer', 'customers']].filter(([k]) => a.abilities.includes(k)).map(([, o, one, many]) => n((seen[o] || []).length, one, many)).join(', ').replace(/, ([^,]*)$/, ' and $1') || 'your records';
  return [['Reading what you asked…', 'Read what you asked'], [`Looking at ${what}…`, `Looked at ${what}`], ['Writing the job…', 'Wrote the job'], ['Setting the permissions…', 'Set the permissions']];
}
/* A message in a chat with Spring that makes a teammate. `mk`: what the chat has so far ({kind, params,
   asking, job, draft}). → {text, block, patch:{making}} */
function teammateMaking(mk, text, files){
  let {kind, params = {}, asking, job = '', draft} = mk || {};
  if(draft){   // the card is there: what is said now changes it
    const name = teammateNameSaid(text), start = teammateStartSaid(text);
    if(!name && !start) job = `${job} ${text}`.trim();
    draft = {...draft, id:springNewId('td'), at: name || start ? 0 : Date.now(), ...(name ? {name} : {}), agent:{...draft.agent, instructions:job, params:teammateTake(kind, draft.agent.params, null, text, files), ...(start ? {start} : {}),
      abilities:[...new Set([...draft.agent.abilities, ...(!name && !start && kind === 'own' ? teammateCanFor(text) : [])])]}};
    draft.look = teammateLookOf(kind, job); draft.agent.duties = teammateDuties(kind, draft.agent);
    return {text:'', block:{kind:'teammateNew', draft}, patch:{making:{kind, params:draft.agent.params, job, draft}}};
  }
  if(!kind){
    const bare = String(text || '').replace(/^\s*(please\s+)?((can|could) you\s+)?(i (want|need)( to)?\s+)?(create|make|build|add|set up|hire)?\s*(me\s+)?(an?|the)?\s*(new\s+)?(ai\s+)?(teammate|agent)?\s*(that|who|which|to|for|and)?\s*/i, '').trim(), k = teammateKindOf(text);
    if(k === 'own' && bare.split(/\s+/).filter(Boolean).length < 2 && !(files || []).length) return {text:'What should it do?', patch:{making:{asking:'job'}}};
    kind = k; job = bare ? bare.replace(/^./, c => c.toUpperCase()) : TEAMMATE_READY[k].job; params = teammateTake(kind, {}, null, text, files);
  } else { params = teammateTake(kind, params, asking, text, files); }
  const start = teammateStartSaid(text) || (mk && mk.start) || teammateStartSaid(job), said = teammateNameSaid(text) || (mk && mk.name) || '';
  const need = teammateMissing(kind, params);
  if(need) return {text:need.text, ...(need.options ? {block:{kind:'teammateChoices', options:need.options}} : {}), patch:{making:{kind, params, job, asking:need.key, start, name:said}}};
  const r = TEAMMATE_READY[kind];
  draft = {id:springNewId('td'), at:Date.now(), src:kind, name:said || (r ? r.name : teammateNameFor(job)), look:teammateLookOf(kind, job),
    agent:{instructions:job, params, abilities: r ? r.can : teammateCanFor(job), start:start || (r ? r.start : {on:'ask'})}};
  draft.agent.duties = teammateDuties(kind, draft.agent);
  return {text:'', block:{kind:'teammateNew', draft}, patch:{making:{kind, params, job, draft}}};
}

const teammateMe = (hub) => (hub.data.users || []).find(u => u.name === CURRENT_USER.name) || {id:CURRENT_USER.name, name:CURRENT_USER.name};
const teammatesOf = (data, userId) => ((data && data.aiTeammates) || []).filter(t => t.userId === userId);
const teammatePlaceOf = (id) => `teammate.${id}`;
const teammateNews = (t) => (t.chat && t.chat.unread) || 0;
const teammateSave = (hub, id, fn) => hub.setData(d => ({...d, aiTeammates:(d.aiTeammates || []).map(t => t.id === id ? fn(t) : t)}));
const teammateSaveChat = (hub, id, fn) => teammateSave(hub, id, t => ({...t, chat:fn(t.chat)}));
const teammatePause = (hub, id, paused) => teammateSave(hub, id, t => ({...t, paused, ...(paused ? {} : {lastRun:Date.now()})}));
const teammateDelete = (hub, id) => hub.setData(d => ({...d, aiTeammates:(d.aiTeammates || []).filter(t => t.id !== id)}));
/* The person said yes: the teammate is saved. `first`: the message it starts with; none: it starts
   on its job. → its id. */
function teammateCreate(hub, ctx, me, draft, first){
  const now = Date.now(), mine = teammatesOf(hub.data, me.id), id = springNewId('tm'), taken = (n) => mine.some(t => t.name.toLowerCase() === n.toLowerCase());
  let name = draft.name; for(let i = 2; taken(name); i++) name = `${draft.name} ${i}`;   // a second one of the same name is numbered
  const t = {id, userId:me.id, src:draft.src, name, paused:false, createdAt:now, lastRun:now, agent:draft.agent, notify:true, chat:{updatedAt:now, messages:[]},
    look:teammateLookOf(draft.src, draft.agent.instructions)};
  hub.setData(d => ({...d, aiTeammates:[...(d.aiTeammates || []), t]}));
  teammateRun(hub, ctx, me, t, first || {});
  return id;
}

/* ── What it answers ── a stand-in for the model. → {text, block, say, patch}: `say` goes in the bell,
   `patch(teammate)` is what it now remembers. */
function teammateCommand(t, text){
  const q = String(text || '').trim().toLowerCase(); if(!q) return null;
  const name = /\b(call yourself|your name is)\b/.test(q) && teammateNameSaid(text);
  if(name) return {text:`I’m ${name}.`, name};
  if(/^(please )?(pause|stop|take (a|some) (break|holiday|time off)|(go|you are|you’re|you're) on (a )?(holiday|leave)|enjoy your holiday)\b/.test(q)) return {text:'I’m on holiday. Tell me when to come back.', patch:(x) => ({...x, paused:true})};
  if(/^(please )?(resume|start again|continue|go on|come back|back to work|welcome back)\b/.test(q)) return {text:'I’m back.', patch:(x) => ({...x, paused:false, lastRun:Date.now()})};
  if(/\bwhen (do|will) you (work|run|start|report|write)/.test(q)) return {text:teammateStartText(t.agent.start)};
  if(/\bhow('s|’s| is| are) (it|that|this|the|your|things)?.*\b(going|work|doing|coming)\b|\bprogress\b|\bstatus\b|^(please )?(go|start|run|begin|do it|check|again|show me)( ahead| now| again| it)?[.!]?$/.test(q)) return {report:true};
  if(/\bwhat (can|do) you do\b|\bwho are you\b/.test(q)) return {text:t.agent.instructions};
  const start = teammateStartSaid(text);
  if(start) return {text:'Got it.', patch:(x) => ({...x, lastRun:Date.now(), agent:{...x.agent, start}})};
  return null;
}
const TEAMMATE_NEEDS = {cold:'email', lost:'deals', sales:'leads', finder:'web', pay:'payments', review:'deals'};
const TEAMMATE_TOPIC = {lost:/los[et]|losing|why/, sales:/contact|lead|call|next/, pay:/pay|due|invoice|remind/, review:/review|client|won|ask/, clean:/duplic|clean|merge|record/};
function teammateReply(hub, me, t, text, files = []){
  const cmd = files.length ? null : teammateCommand(t, text), report = !!(cmd && cmd.report); if(cmd && !report) return cmd;
  if(report) text = '';
  const may = (k) => t.agent.abilities.includes(k), needs = TEAMMATE_NEEDS[t.src];
  if(needs && !may(needs)) return {text:`I’m not allowed to ${TEAMMATE_CAN[needs].label.toLowerCase()}. You can allow it in Permissions.`, say:'needs your permission'};
  if(report && t.agent.sent) return {text:'So far:', say:t.agent.sent.filter(x => x[1]).map(([k, n]) => `${n} ${k.toLowerCase()}`).join(', '), block:{kind:'teammateFigures', items:t.agent.sent}};
  const n = (count, one, many) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`, q = String(text || '').toLowerCase(), a = t.agent;
  if((t.src === 'cold' && !a.params.done) || (t.src === 'finder' && !a.params.done)){
    const params = teammateTake(t.src, a.params, a.asking, text, files), need = teammateMissing(t.src, params), keep = (more) => (x) => ({...x, agent:{...x.agent, params:{...params, ...more}, asking:null}});
    if(t.src === 'cold' && params.who === 'list' && !params.file) return {text:'Attach your list here.', say:'needs your list', patch:keep()};
    if(need) return {text:need.mine, say:need.mine, ...(need.options ? {block:{kind:'teammateChoices', options:need.options}} : {}), patch:(x) => ({...x, agent:{...x.agent, params, asking:need.key}})};
    if(t.src === 'finder' || params.who === 'web') return {text:'I’ll look, and show you who I find before I add or email anyone.', patch:keep({done:true})};
    const count = params.who === 'leads' ? (hubSeen(hub).contacts || []).filter(springMine(me)).filter(r => r.email).length : 0;
    const sent = [['Emailed', count || 'All'], ['Replied', 0], ['Bounced', 0]];
    return teammateAsking(t, {text:'Here’s the first email.', say:'the first email is ready for you', patch:keep({done:true}), block:{kind:'teammateAsk', sent, label:'Send', yes:'Sending. I’ll tell you when someone replies.', no:'Not sent. What should I change?',
      of:{kind:'teammateEmail', to: params.who === 'leads' ? n(count, 'lead', 'leads') : params.file, subject:params.offer.replace(/^./, c => c.toUpperCase()), body:['Hi there,', `I’m writing about ${params.offer}. Would a short call this week suit you?`]}}});
  }
  if(t.src !== 'own' && TEAMMATE_READY[t.src] && (!q || (TEAMMATE_TOPIC[t.src] || /^$/).test(q))) return teammateAsking(t, teammateWork(hub, me, t));
  const r = springReply(text || (t.src === 'own' ? a.instructions : ''));
  return r.block ? {...r, say:'has something for you'} : {text: files.length ? `I have ${files.map(f => f.name).join(', ')}.` : 'Got it.'};
}
/* What it would send: a card waiting for Approve — unless its Permissions let it send without asking (then it
   is done and said), or doesn't let it send at all (then the list alone). */
function teammateAsking(t, r){
  if(!r.block || r.block.kind !== 'teammateAsk') return r;
  if(!t.agent.abilities.includes('email')) return {...r, block:r.block.of};
  if(!(t.agent.free || []).includes('email')) return r;
  const was = r.patch || (x => x);
  return {...r, text:r.block.yes, say:'sent the emails', block:r.block.of, patch:(x) => { const y = was(x); return r.block.sent ? {...y, agent:{...y.agent, sent:r.block.sent}} : y; }};
}
// The job of a ready one, from the records.
function teammateWork(hub, me, t){
  const n = (count, one, many) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`, out = (c, one, many, none, block) => ({text: c ? `${n(c, one, many)}:` : none, block: c ? block : null, say: c ? n(c, one, many) : none.replace(/^./, x => x.toLowerCase())});
  if(t.src === 'lost') return {text:'Most lost deals were dropped early:', block:{kind:'teammateLost'}, say:'the lost deals report is ready'};
  if(t.src === 'sales') return out((hubSeen(hub).contacts || []).filter(springMine(me)).filter(r => !r.lastContacted).length, 'lead to contact', 'leads to contact', 'Every lead has been contacted', {kind:'leadsToCall'});
  if(t.src === 'pay') return out(myDayPayments(hub, me).length, 'payment due', 'payments due', 'No payments due', {kind:'teammateAsk', label:'Send Reminders', yes:'Sending the reminders.', no:'Not sent.', of:{kind:'teammatePayments'}});
  if(t.src === 'clean') return out(teammateDuplicates(hub).length, 'set of duplicates', 'sets of duplicates', 'No duplicates', {kind:'teammateDuplicates'});
  if(t.src === 'review') return out(teammateWon(hub, me).length, 'client to ask', 'clients to ask', 'No won deals yet', {kind:'teammateAsk', label:'Send', yes:'Sending. I’ll tell you when a review comes in.', no:'Not sent.', of:{kind:'teammateWon'}});
  return {text:'Got it.'};
}
const teammateDuplicates = (hub) => ['contacts', 'deals', 'customers'].flatMap(object => mergeCasesFor(hub, object).map(c => ({object, c})));
const teammateWon = (hub, me) => (hubSeen(hub).deals || []).filter(springMine(me)).filter(d => recordStageType('deals', d) === 'won');

/* ── At work ── the chat is `busy` ({id, steps, text?, files?}: what it is doing, said line by line),
   then its message arrives. A chat not on screen (TEAMMATE_OPEN) takes a count, and the bell tells. */
let TEAMMATE_OPEN = null, TEAMMATE_HUB = null;   // the chat on screen; the records as they are now, for work that ends later
const TEAMMATE_AT_WORK = new Set(), TEAMMATE_STEP_MS = 1100;
const teammateTell = (ctx, me, t, say, more) => ctx && ctx.api && ctx.api.addNotifications && ctx.api.addNotifications([{userId:me.id, kind:'teammate', object:'direct', recordId:null, dealId:null, dealName:t.name,
  by:t.name, channels:{inApp:true}, teammateId:t.id, look:t.look, text:`${t.name}: ${say}`, ...(more || {})}]);
function teammateRun(hub, ctx, me, t, {text = '', files = [], due, answer} = {}){
  const now = Date.now(), quick = answer || (!files.length && teammateCommand(t, text)), busy = {id:springNewId('tw'), steps: (quick && !quick.report) || !TEAMMATE_READY[t.src] ? ['Reading…'] : TEAMMATE_READY[t.src].steps, ...(text ? {text} : {}), ...(files.length ? {files} : {}), ...(answer ? {answer} : {})};
  if(due) teammateSave(hub, t.id, x => ({...x, lastRun:due}));
  teammateSaveChat(hub, t.id, c => ({...c, updatedAt:now, busy, messages: (text || files.length) && !answer ? [...c.messages, {id:springNewId('sm'), role:'user', text, files, at:now}] : c.messages}));
  teammateFinish(hub, ctx, me, t.id, busy);
}
function teammateFinish(hub, ctx, me, id, busy){
  if(TEAMMATE_AT_WORK.has(busy.id)) return; TEAMMATE_AT_WORK.add(busy.id);
  setTimeout(() => { TEAMMATE_AT_WORK.delete(busy.id);
    const live = TEAMMATE_HUB || hub, t = (live.data.aiTeammates || []).find(x => x.id === id); if(!t) return;
    const r = busy.answer ? {text:busy.answer} : teammateReply(live, me, t, busy.text || '', busy.files || []), here = TEAMMATE_OPEN === id && SPRING_OPEN_NOW;
    if(r.patch) teammateSave(hub, id, r.patch);
    if(r.name) teammateSave(hub, id, x => ({...x, name:r.name}));
    teammateSaveChat(hub, id, c => !c.busy || c.busy.id !== busy.id ? c : {...c, busy:null, updatedAt:Date.now(), unread: here ? 0 : (c.unread || 0) + 1, messages:[...c.messages, {id:springNewId('sm'), role:'spring', text:r.text || '', files:[], at:Date.now(), ...(r.say ? {say:r.say} : {}), ...(r.block ? {block:r.block} : {})}]});
    if(!here && t.notify !== false) teammateTell(ctx, me, t, r.say || 'has something for you');
  }, busy.steps.length * TEAMMATE_STEP_MS);
}
// Approve / Decline on what it asked to do.
function teammateDecide(hub, ctx, me, t, msg, yes){
  teammateSaveChat(hub, t.id, c => ({...c, messages:c.messages.map(m => m.id === msg.id ? {...m, block:{...m.block, state: yes ? 'approved' : 'declined'}} : m)}));
  if(!yes && t.src === 'cold') teammateSave(hub, t.id, x => ({...x, agent:{...x.agent, asking:'offer', params:{...x.agent.params, done:false, offer:''}}}));
  if(yes && msg.block.sent) teammateSave(hub, t.id, x => ({...x, agent:{...x.agent, sent:msg.block.sent}}));
  teammateRun(hub, ctx, me, t, {answer: yes ? msg.block.yes : msg.block.no});
}

/* Mounted once in the CRM (app.jsx): gives the sample CRM's people their three, and sets the person's
   teammates to work when their time comes or the thing they wait for happens — one tab per branch
   (gmail.jsx useGmailLead's lock). */
function AiTeammatesHost(){
  const hub = useRecordHub(), ctx = useWorkflowEngineCtx(), me = teammateMe(hub), can = springCan('teammates'), known = (hub.data.users || []).some(u => u.id === me.id);
  TEAMMATE_HUB = hub;
  const live = React.useRef(null); live.current = {hub, ctx, me};
  const lead = useGmailLead(can && known, 'teammates');
  const seeded = React.useRef(false);
  React.useEffect(() => { if(!lead || seeded.current || !ctx || !ctx.api) return;
    if((hub.data.aiTeammates || []).some(t => !t.agent || !t.chat || teammateNewName(t.name) !== t.name) || (hub.data.springChats || []).some(c => c.mateId)) hub.setData(withTeammateChats);
    // An Outreach Specialist made before it could run email sequences (2026-12-28): given it once, asking first.
    if(!hub.data.teammatesLook) hub.setData(d => d.teammatesLook ? d : {...d, teammatesLook:true, aiTeammates:(d.aiTeammates || []).map(t => t.agent ? {...t, look:teammateLookOf(t.src, t.agent.instructions)} : t)});
    if(!hub.data.teammatesSequence) hub.setData(d => d.teammatesSequence ? d : {...d, teammatesSequence:true, aiTeammates:(d.aiTeammates || []).map(t => t.src === 'cold' && t.agent && !t.agent.abilities.includes('sequence') ? {...t, agent:{...t.agent, abilities:[...t.agent.abilities, 'sequence']}} : t)});
    if(!ACTIVE_CRM.sample || (hub.data.teammatesSampled || []).includes(me.id)) return;
    seeded.current = true;
    const mates = sampleTeammates(hub, me);
    hub.setData(d => (d.teammatesSampled || []).includes(me.id) ? d : {...d, aiTeammates:[...(d.aiTeammates || []), ...mates], teammatesSampled:[...(d.teammatesSampled || []), me.id]});
    mates.filter(teammateNews).forEach(t => teammateTell(ctx, me, t, t.chat.messages[t.chat.messages.length - 1].say, {at:t.chat.updatedAt}));
  }, [lead, me.id]);
  React.useEffect(() => { if(!lead) return;
    const look = () => { const {hub, ctx, me} = live.current;
      teammatesOf(hub.data, me.id).forEach(t => { const chat = t.chat, s = t.agent && t.agent.start; if(!chat) return;
        if(chat.busy) return teammateFinish(hub, ctx, me, t.id, chat.busy);   // left at work by a reload: it finishes now
        if(t.paused || !s) return;
        const due = teammateDueAt(s); if(due && due > (t.lastRun || t.createdAt)) return teammateRun(hub, ctx, me, t, {due});
        if(s.on === 'event'){ const ids = TEAMMATE_EVENTS[s.event].ids(hub), fresh = t.seen && ids.some(id => !t.seen.includes(id));
          if(!t.seen || t.seen.length !== ids.length || fresh) teammateSave(hub, t.id, x => ({...x, seen:ids}));
          if(fresh) teammateRun(hub, ctx, me, t); } }); };
    const first = setTimeout(look, 3000), every = setInterval(look, 60000); return () => { clearTimeout(first); clearInterval(every); };
  }, [lead]);
  return null;
}
// Teammates saved on the first day: with a log, then with their chat among Spring's.
function withTeammateChats(d){
  const chatOf = (t) => { const c = (d.springChats || []).find(x => x.mateId === t.id); if(c) return {updatedAt:c.updatedAt, unread:c.unread || 0, messages:c.messages};
    return {updatedAt:(t.log && t.log[0] && t.log[0].at) || t.createdAt, unread:(t.log || []).filter(e => e.unread).length,
      messages:[...(t.log || [])].reverse().flatMap(e => [...(e.task ? [{id:`${e.id}-u`, role:'user', text:e.task, files:[], at:e.at}] : []), {id:`${e.id}-s`, role:'spring', text: e.recordId != null ? '' : e.text || '', files:[], at:e.at, ...(e.recordId != null ? {block:{kind:'teammateRecord', object:e.object, id:e.recordId, text:e.text}} : e.block ? {block:e.block} : {})}])}; };
  return {...d, springChats:(d.springChats || []).filter(c => !c.mateId),
    aiTeammates:(d.aiTeammates || []).map(x => ({...x, name:teammateNewName(x.name)})).map(t => { if(t.agent && t.chat) return t; const {log, job, repeat, time, perDay, ...x} = t, r = TEAMMATE_READY[t.src];
      return {...x, chat:t.chat || chatOf(t), agent:t.agent || {instructions:job || (r ? r.job : ''), params:{}, abilities: r ? r.can : teammateCanFor(job || ''), start: r ? r.start : !repeat || repeat === 'task' ? {on:'ask'} : {on:'time', repeat, time}}}; })};
}
function sampleTeammates(hub, me){
  const now = Date.now(), H = 3600000, mates = [];
  const add = (src, params, msgs, unread, more) => { const r = TEAMMATE_READY[src], id = `tm-${src}-${me.id}`, last = msgs[msgs.length - 1].at;
    mates.push({id, userId:me.id, src, look:src, name:r.name, paused:false, createdAt:now - 6 * 24 * H, lastRun:teammateDueAt(r.start, now) || now, agent:{instructions:r.job, params, abilities:r.can, start:r.start, ...(more || {})}, notify:true,
      chat:{updatedAt:last, unread, messages:msgs.map((m, i) => ({id:`${id}-${i}`, files:[], text:'', ...m}))}}); };
  // The reply it found: someone of the person's own who has written back.
  const replied = (hubSeen(hub).contacts || []).filter(springMine(me)).find(r => ((hub.activities.contacts || {})[r.id] || []).some(a => a.type === 'email' && a.direction === 'received'));
  add('cold', {who:'list', file:'clinics.csv', offer:'work visas for nurses', done:true}, [
    {role:'user', text:'Email the clinics on this list about work visas for nurses.', files:[{name:'clinics.csv', size:18400}], at:now - 27 * H},
    {role:'spring', text:'Here’s the first email.', at:now - 27 * H + 60000, block:{kind:'teammateAsk', label:'Send', state:'approved', of:{kind:'teammateEmail', to:'clinics.csv', subject:'Work visas for nurses', body:['Hi there,', 'I’m writing about work visas for nurses. Would a short call this week suit you?']}}},
    {role:'spring', text:'Sending. I’ll tell you when someone replies.', at:now - 27 * H + 120000},
    {role:'spring', text:'So far:', say:'32 emailed, 1 replied, 2 bounced', at:now - 3 * H, block:{kind:'teammateFigures', items:[['Emailed', 32], ['Replied', 1], ['Bounced', 2]]}},
    ...(replied ? [{role:'spring', at:now - 40 * 60000, block:{kind:'teammateRecord', object:'contacts', id:replied.id, text:'replied'}, say:`${replied.name} replied`}] : []),
  ], replied ? 1 : 0, {sent:[['Emailed', 32], ['Replied', 1], ['Bounced', 2]]});
  const lostAt = teammateDueAt(TEAMMATE_READY.lost.start, now) || now, salesAt = teammateDueAt(TEAMMATE_READY.sales.start, now) || now;
  add('lost', {}, [{role:'user', text:'Tell me why we lose deals.', at:lostAt - 26 * H}, {role:'spring', text:'I’ll look at every lost deal and tell you here.', at:lostAt - 26 * H + 60000}, {role:'spring', text:'Most lost deals were dropped early:', at:lostAt, block:{kind:'teammateLost'}, say:'the lost deals report is ready'}], 1);
  add('sales', {}, [{role:'user', text:'Who should I contact next?', at:salesAt - 60000}, {role:'spring', text:'Your leads not contacted yet:', at:salesAt, block:{kind:'leadsToCall'}}], 0);
  return mates;
}

/* ── In the chat ── the pieces a teammate's message, or the making of one, shows (spring.jsx SpringBlock).
   SpringTalkCtx: where they are — {handOff: the message that gave the job to another, keep(): the chosen one does it, last: the last message's id, send(text), making, mate, made(message id,
   teammate id): it was created, open(teammate id)}; `mate` only for the person whose it is. */
const SpringTalkCtx = React.createContext(null);
const TEAMMATE_FRAME = {border:`1px solid ${T.border}`, borderRadius:12, background:'#fff', maxWidth:560, overflow:'hidden'};
function TeammateBlock({b, hub, me, m}){
  const talk = React.useContext(SpringTalkCtx), ctx = useWorkflowEngineCtx();
  if(b.kind === 'teammateFigures') return <SpringFigures items={b.items || []}/>;
  if(b.kind === 'teammatePayments') return <SpringTable empty="No payments due" columns={[{key:'name', label:'Record'}, {key:'due', label:'Due Date'}, {key:'amount', label:'Amount', num:true}]}
    rows={myDayPayments(hub, me).slice(0, 6).map(x => ({name:springName(x.object, x.record), due:<span style={{color: x.overdue ? T.red : T.attioText}}>{dateLabel(x.due)}</span>, amount:moneyText(x.amount, x.currency)}))}/>;
  if(b.kind === 'teammateDuplicates') return <SpringTable empty="No duplicates" columns={[{key:'name', label:'Record'}, {key:'n', label:'Records', num:true}]}
    rows={teammateDuplicates(hub).slice(0, 6).map(({object, c}) => ({name:springName(object, c.records[0]), n:c.records.length}))}/>;
  if(b.kind === 'teammateWon') return <SpringTable empty="No won deals" columns={[{key:'name', label:'Deal'}, {key:'email', label:'Email'}]}
    rows={teammateWon(hub, me).slice(0, 6).map(d => ({name:springName('deals', d), email:d.email}))}/>;
  // Why deals were lost: how hard each was tried, then the reasons given where there are any.
  if(b.kind === 'teammateLost'){ const by = new Map(); (hubSeen(hub).deals || []).filter(d => d.lostReason && recordStageType('deals', d) === 'lost').forEach(d => by.set(d.lostReason, (by.get(d.lostReason) || 0) + 1));
    return <div style={{display:'flex', flexDirection:'column', gap:10}}><SpringBlock b={{kind:'lostPattern'}} hub={hub} me={me}/>
      {by.size > 0 && <SpringTable columns={[{key:'r', label:'Lost Reason'}, {key:'n', label:'Deals', num:true}]} rows={[...by].sort((x, y) => y[1] - x[1]).map(([r, n]) => ({r, n}))}/>}</div>; }
  if(b.kind === 'teammateRecord'){ const r = springRecord(hub, b.object, b.id); return <div style={{display:'flex', alignItems:'center', gap:6, fontSize:14, color:T.attioText}}>{r ? springName(b.object, r) : 'A lead'}<span>{b.text}.</span></div>; }
  if(b.kind === 'teammateEmail') return <div style={TEAMMATE_FRAME}>
    {[['To', b.to], ['Subject', b.subject]].map(([l, v]) => <div key={l} style={{padding:'10px 14px', borderBottom:`1px solid ${T.attioLine}`, fontSize:13, color:T.attioText, display:'flex', gap:8}}><span style={{color:T.attioMuted}}>{l}</span><span style={{minWidth:0, overflowWrap:'anywhere'}}>{v}</span></div>)}
    <div style={{padding:'12px 14px', fontSize:13.5, lineHeight:1.6, color:T.attioText, display:'flex', flexDirection:'column', gap:8}}>{(b.body || []).map((p, i) => <span key={i}>{p}</span>)}</div></div>;
  if(b.kind === 'teammateChoices') return talk && m && talk.last === m.id ? <div style={{display:'flex', flexWrap:'wrap', gap:8}}>{b.options.map(o => <StSecondary key={o} label={o} onClick={()=>talk.send(o)}/>)}</div> : null;
  if(b.kind === 'teammateAsk'){ const t = talk && talk.mate, waits = !b.state && t && m;
    return <div style={{display:'flex', flexDirection:'column', gap:10}}><TeammateBlock b={b.of} hub={hub} me={me}/>
      {waits ? <div style={{display:'flex', gap:8}}><StCta label={b.label} disabled={!!t.chat.busy} onClick={()=>teammateDecide(hub, ctx, me, t, m, true)}/><StSecondary label="Decline" disabled={!!t.chat.busy} onClick={()=>teammateDecide(hub, ctx, me, t, m, false)}/></div>
        : b.state ? <span style={{display:'inline-flex', alignItems:'center', gap:6, fontSize:13, color:T.attioMuted}}><Icon name={b.state === 'approved' ? 'check' : 'close'} size={b.state === 'approved' ? 14 : 11} color={T.gray600}/>{b.state === 'approved' ? 'Approved' : 'Declined'}</span> : null}</div>; }
  // The job went to another: its face, and the way back while it isn't active yet.
  if(b.kind === 'teammateHandOff') return talk && talk.keep && m && talk.handOff === m.id ? <div style={{display:'flex', alignItems:'center', gap:10}}><TeammateFace look={b.to} size={32}/><StSecondary label={`Keep ${TEAMMATE_READY[b.from].name}`} onClick={talk.keep}/></div> : <TeammateFace look={b.to} size={32}/>;
  if(b.kind === 'teammateNew') return <TeammateNewCard b={b} m={m} hub={hub} ctx={ctx} me={me} talk={talk}/>;
  return null;
}
const TeammateCan = ({ids, size = 16}) => <span style={{display:'flex', flexWrap:'wrap', gap:12}}>{(ids || []).filter(k => TEAMMATE_CAN[k]).map(k => { const c = TEAMMATE_CAN[k], tip = c.ask ? `${c.label} · Asks first` : c.label;
  return <span key={k} role="img" tabIndex={0} data-tip={tip} aria-label={tip} style={{display:'flex', borderRadius:4}}><Icon name={c.icon} size={size} color={T.gray600}/></span>; })}</span>;
/* The process: a line at a time, the one under way shimmering, the done ones ticked. `at`: when it began —
   one that began long ago (a chat opened again) is done. `onDone` as the last line is. */
const TEAMMATE_THINK_MS = 1000;
function TeammateProcess({steps, at, onDone}){
  const count = () => Math.min(steps.length, Math.floor((Date.now() - (at || 0)) / TEAMMATE_THINK_MS)), [i, setI] = React.useState(count), done = React.useRef(onDone); done.current = onDone;
  React.useEffect(() => { if(i >= steps.length){ if(done.current) done.current(); return; } const t = setTimeout(() => setI(x => Math.max(x + 1, count())), Math.max(60, (at || 0) + (i + 1) * TEAMMATE_THINK_MS - Date.now())); return () => clearTimeout(t); }, [i, at]);
  return <div role="status" style={{display:'flex', flexDirection:'column', gap:8}}>{steps.slice(0, i + 1).map(([doing, did], k) => k < i
    ? <span key={k} style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color:T.attioMuted}}><Icon name="check" size={14} color={T.gray600}/>{did}</span>
    : <span key={k} className="hof-fade-in" style={{display:'flex', alignItems:'center', gap:8, fontSize:13}}><Spinner size={14}/><span className="hof-text-shimmer">{doing}</span></span>)}</div>;
}
// The job, written out: a line per duty.
const TeammateDuties = ({list}) => <ol style={{margin:0, padding:0, listStyle:'none', display:'flex', flexDirection:'column', gap:8}}>{(list || []).map((d, i) => <li key={i} style={{display:'flex', gap:10, fontSize:13, lineHeight:1.45, color:T.attioText}}>
  <span style={{color:T.attioMuted, fontVariantNumeric:'tabular-nums', flexShrink:0}}>{i + 1}</span><span style={{minWidth:0, overflowWrap:'anywhere'}}>{d}</span></li>)}</ol>;
/* The teammate the conversation came to: the process, then its picture, its name, its job, what it may use
   (icons), and Activate. */
function TeammateNewCard({b, m, hub, ctx, me, talk}){
  const [busy, setBusy] = React.useState(false), d = b.draft, made = b.madeId && (hub.data.aiTeammates || []).find(t => t.id === b.madeId);
  const look = made ? made.look : teammateLookOf(d.src, d.agent.instructions);
  const live = talk && !b.madeId && talk.making && talk.making.draft && talk.making.draft.id === d.id;
  const steps = React.useMemo(() => teammateThinking(d.src, d.agent, hub, me), [d.id]), [ready, setReady] = React.useState(() => !live || Date.now() - (d.at || 0) > steps.length * TEAMMATE_THINK_MS);
  const create = () => { if(busy) return; setBusy(true); setTimeout(() => { const id = teammateCreate(TEAMMATE_HUB || hub, ctx, me, {...d, look}, null);
    talk.made(m.id, id); }, 1200); };
  // A card a later one replaced, or whose teammate is gone: one line.
  if(!live && !made && !busy) return <div style={{display:'flex', alignItems:'center', gap:8, fontSize:14, color:T.attioMuted}}><TeammateFace look={look} size={24}/>{d.name}</div>;
  return <div style={{display:'flex', flexDirection:'column', gap:16}}>
    {d.at > 0 && <TeammateProcess steps={steps} at={d.at} onDone={()=>setReady(true)}/>}
    {ready && <div className="hof-fade-in" style={{width:300, maxWidth:'100%', boxSizing:'border-box', padding:10, borderRadius:16, border:`1px solid ${T.border}`, background:'#fff', display:'flex', flexDirection:'column', gap:14}}>
      <div style={{width:'100%', aspectRatio:'3 / 2', borderRadius:10, overflow:'hidden'}}><TeammateArt look={look}/></div>
      <div style={{padding:'0 6px', display:'flex', flexDirection:'column', gap:12}}><span style={{fontSize:15, fontWeight:600, color:T.attioText}}>{made ? made.name : d.name}</span><TeammateDuties list={d.agent.duties || teammateDuties(d.src, d.agent)}/><TeammateCan ids={d.agent.abilities}/></div>
      {live ? <div style={{padding:'0 6px 6px'}}><StCta label="Activate" busy={busy} onClick={create}/></div> : made ? <div style={{padding:'0 6px 6px'}}><StSecondary label="Open" onClick={()=>talk && talk.open(made.id)}/></div> : null}
    </div>}
  </div>;
}

/* ── Where they are ── `at`: 'teammates', the page; 'teammates.pick.<specialist>', one chosen; 'teammate.<id>',
   one of the person's own open in the side panel; 'teammates.new.<specialist | own>', one being made, in the
   page's place. */
// The page's title while one is being made (spring.jsx puts a back arrow before it); null: not making one.
const teammateMakingTitle = (at) => { const m = String(at || '').match(/^teammates\.new\.(\w+)/); return m ? (TEAMMATE_READY[m[1]] || {name:'New Teammate'}).name : null; };
const isTeammatePlace = (x) => /^teammates?(\.|$)/.test(String(x || ''));
function teammatePlace(at, data, me){
  const [a, b, c] = String(at || '').split('.');
  if(a === 'teammate'){ const t = teammatesOf(data, me.id).find(x => x.id === b && x.agent && x.chat); return t ? {kind:'one', t} : {kind:'list'}; }
  return b === 'new' ? {kind:'new', src: TEAMMATE_READY[c] ? c : 'own'} : b === 'pick' && TEAMMATE_READY[c] ? {kind:'pick', src:c} : {kind:'list'};
}
/* What one is doing: at work; waiting for the person (an answer, an Approve); on holiday (`paused`); else active. */
const TEAMMATE_STATUS = {working:{label:'Working', tone:'info'}, needs:{label:'Needs You', tone:'warn'}, active:{label:'Active', tone:'success'}, paused:{label:'On Holiday', tone:'neutral'}};
function teammateStatus(t){
  if(t.chat.busy) return 'working'; if(t.paused) return 'paused';
  const m = t.chat.messages[t.chat.messages.length - 1], b = m && m.role === 'spring' && m.block;
  return (b && ((b.kind === 'teammateAsk' && !b.state) || b.kind === 'teammateChoices')) || (m && m.role === 'spring' && /\?$/.test(m.text || '')) ? 'needs' : 'active';
}
const teammateLatest = (t) => { const l = [...t.chat.messages].reverse().filter(x => x.role === 'spring'), m = l.find(x => x.say || x.block) || l[0]; return m ? String(m.say || m.text || '').replace(/[:.]$/, '').replace(/^./, c => c.toUpperCase()) : ''; };
const teammateMenu = (hub, t, onDelete) => [{label: t.paused ? 'Back to Work' : 'Send on Holiday', onClick:()=>teammatePause(hub, t.id, !t.paused)}, {label:'Lay Off', danger:true, onClick:onDelete}];
function TeammateLayOffModal({t, onCancel, onDone}){
  const hub = useRecordHub();
  return <StModal title={`Lay Off ${t.name}`} primary="Lay Off" danger onCancel={onCancel} onSubmit={()=>{ teammateDelete(hub, t.id); onDone(); }}>
    <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{t.name} stops working and leaves your team, with its chat. This can't be undone.</div></StModal>;
}
// One to choose: its face and its name; what it does is its tooltip.
function TeammatePick({name, look, tip, on, onClick}){
  return <button type="button" className="hof-press" data-tip={tip} aria-label={tip ? `${name}, ${tip}` : name} aria-pressed={!!on} onClick={onClick}
    style={{minWidth:0, padding:'12px 4px 10px', border:'none', borderRadius:12, background: on ? '#ECEDF0' : 'transparent', cursor:'pointer', fontFamily:'inherit', display:'flex', flexDirection:'column', alignItems:'center', gap:8}}>
    <TeammateFace look={look} size={64}/><span style={{fontSize:12, lineHeight:1.35, color:T.attioText, textAlign:'center', textWrap:'balance', maxWidth:92}}>{name}</span></button>;
}
/* The person's own: a column beside Spring's list (spring.jsx), there once they have one. Search, then Active and
   On Holiday, scrolling. */
function TeammatesNav({at, go}){
  const hub = useRecordHub(), me = teammateMe(hub), [leaving, setLeaving] = React.useState(null), [query, setQuery] = React.useState(''), q = query.trim().toLowerCase();
  const all = teammatesOf(hub.data, me.id).filter(t => t.agent && t.chat), mine = all.filter(t => !q || t.name.toLowerCase().includes(q)).sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name));
  if(!all.length) return null;
  const part = (label, list) => list.length > 0 && <><SpringListLabel>{label}</SpringListLabel>{list.map(t => <TeammateNavRow key={t.id} t={t} on={at === teammatePlaceOf(t.id)} onOpen={()=>go(teammatePlaceOf(t.id))} items={teammateMenu(hub, t, ()=>setLeaving(t))}/>)}</>;
  return <nav aria-label="Your teammates" style={{width:232, flexShrink:0, borderRight:`1px solid ${T.border}`, background:'#fff', display:'flex', flexDirection:'column', minHeight:0}}>
    <div style={{padding:'8px 8px 0'}}><label style={{display:'flex', alignItems:'center', gap:8, height:32, padding:'0 4px 0 10px', borderRadius:8, background:'#F4F5F7', boxSizing:'border-box', cursor:'text'}}><Icon name="search" size={15} color={T.gray600}/>
      <input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{ if(e.key === 'Escape' && query){ e.preventDefault(); e.stopPropagation(); setQuery(''); } }} placeholder="Search Teammates" aria-label="Search teammates"
        style={{flex:1, minWidth:0, border:'none', outline:'none', background:'transparent', fontFamily:'inherit', fontSize:13, color:T.attioText, padding:0}}/>
      {query && <button type="button" aria-label="Clear search" onClick={()=>setQuery('')} style={{width:24, height:24, border:'none', borderRadius:6, background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0, flexShrink:0}}><Icon name="close" size={10} color={T.gray600}/></button>}</label></div>
    <div style={{flex:1, minHeight:0, overflowY:'auto', padding:'0 8px 12px', display:'flex', flexDirection:'column', gap:1}}>
      {part('Active', mine.filter(t => !t.paused))}{part('On Holiday', mine.filter(t => t.paused))}
      {!mine.length && <div style={{fontSize:12.5, color:T.attioMuted, padding:'14px 10px'}}>No teammates match</div>}</div>
    {leaving && <TeammateLayOffModal t={leaving} onCancel={()=>setLeaving(null)} onDone={()=>{ if(at === teammatePlaceOf(leaving.id)) go('teammates'); setLeaving(null); }}/>}
  </nav>;
}
function TeammateNavRow({t, on, onOpen, items}){
  const [h, setH] = React.useState(false), status = teammateStatus(t), needs = status === 'needs', news = teammateNews(t) > 0, tip = needs ? 'Needs You' : news ? 'New' : null;
  return <div onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)} onClick={onOpen} style={{display:'flex', alignItems:'center', gap:10, minHeight:36, flexShrink:0, padding:'0 2px 0 10px', borderRadius:8, cursor:'pointer', background: on ? '#ECEDF0' : 'transparent'}}>
    <span style={{display:'flex', opacity: t.paused ? .5 : 1}}><TeammateFace look={t.look} size={24}/></span>
    <button type="button" aria-current={on ? 'page' : undefined} data-hof-nohover="" onClick={e=>{ e.stopPropagation(); onOpen(); }} style={{flex:1, minWidth:0, border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:13, color:T.attioText, textAlign:'left', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{t.name}</button>
    {status === 'working' ? <Spinner size={12}/> : tip && <span role="img" data-tip={tip} aria-label={tip} style={{width:7, height:7, borderRadius:9999, background: needs ? STATUS_MARK_COLORS.orange[0] : T.attioBlue, flexShrink:0}}/>}
    <span onClick={e=>e.stopPropagation()} style={{display:'flex', flexShrink:0, opacity: h ? 1 : 0, transition:'opacity var(--hof-fast) var(--hof-out)'}}><RowActionsMenu title="Teammate Actions" width={185} items={items}/></span>
  </div>;
}
/* The page: a conversation with its box at the bottom. Before a word is said, the specialists to choose
   from; then the making of the new one. */
function TeammatesPage({at, go, onExit}){
  const hub = useRecordHub(), me = teammateMe(hub), place = teammatePlace(at, hub.data, me), chosen = place.kind === 'pick' ? place.src : null;
  const blank = {src:null, messages:[], making:null, thinking:false}, [talk, setTalk] = React.useState(blank), timer = React.useRef(null), making = place.kind === 'new' && talk.src === place.src;
  // Left: that conversation is over. A new one with nothing said (a reload, Forward): back to choosing.
  React.useEffect(() => { if(place.kind !== 'new'){ clearTimeout(timer.current); if(talk.src) setTalk(blank); } else if(talk.src !== place.src) go(place.src === 'own' ? 'teammates' : `teammates.pick.${place.src}`); }, [place.kind, place.src]);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const said = (role, text, more) => ({id:springNewId('sm'), role, text, files:[], at:Date.now(), ...(more || {})}), begin = (src, text) => { const r = TEAMMATE_READY[src]; return r ? {kind:src, params:{}, job: teammateKindOf(text) === src ? text.replace(/^./, c => c.toUpperCase()) : r.job} : {asking:'job'}; };
  // `keep`: the one chosen does it, whatever the words are about.
  const answer = (was, text, files, keep) => { timer.current = setTimeout(() => {
    const first = !was.messages.length, to = first && !keep ? teammateBetter(was.src, text) : null, src = to || was.src, a = teammateMaking(to ? begin(to, text) : was.making, text, files), out = [];
    if(to) out.push(said('spring', `${TEAMMATE_READY[to].name} is trained for this, so I gave it the job.`, {block:{kind:'teammateHandOff', from:was.src, to}}));
    out.push(said('spring', a.text, a.block ? {block:a.block} : {}));
    setTalk(x => ({...x, src, making:a.patch.making, thinking:false, messages:[...x.messages, ...out], ...(to ? {handOff:{id:out[0].id, from:was.src, text, files}} : {})})); if(to) go(`teammates.new.${to}`); }, 900); };
  const send = (text, files) => { const was = making ? talk : {...blank, src:chosen || 'own', making:begin(chosen, text)};
    setTalk({...was, thinking:true, messages:[...was.messages, said('user', text, {files})]}); if(!making) go(`teammates.new.${was.src}`); answer(was, text, files); };
  const keep = () => { const h = talk.handOff, was = {...blank, src:h.from, making:begin(h.from, h.text)}; setTalk({...was, thinking:true, messages:[said('user', h.text, {files:h.files})]}); go(`teammates.new.${h.from}`); answer(was, h.text, h.files, true); };
  const start = <div style={{width:'100%', maxWidth:900, margin:'0 auto', display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(96px, 1fr))', gap:4}}>
    {Object.keys(TEAMMATE_READY).map(k => <TeammatePick key={k} name={TEAMMATE_READY[k].name} look={k} tip={TEAMMATE_READY[k].line} on={chosen === k} onClick={()=>go(chosen === k ? 'teammates' : `teammates.pick.${k}`)}/>)}</div>;
  return <div className="hof-fade-in" style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
    <TeammateTalk page onClose={place.kind === 'list' ? onExit || null : ()=>go('teammates')} messages={making ? talk.messages : []} thinking={making && talk.thinking} start={start} readOnly={place.kind === 'one'}
      to={chosen} onDrop={()=>go('teammates')} placeholder={chosen ? TEAMMATE_READY[chosen].first : making ? 'Reply' : 'What should your new teammate do?'} onSend={send}
      talk={{making:talk.making, handOff: talk.handOff && talk.handOff.id, keep: talk.handOff ? keep : null, made:(m, id)=>go(teammatePlaceOf(id)), open:(id)=>go(teammatePlaceOf(id))}} onRate={(id, v)=>setTalk(x => ({...x, messages:x.messages.map(m => m.id === id ? {...m, rate:v} : m)}))}/>
    {place.kind === 'one' && <TeammatePanel key={place.t.id} t={place.t} onClose={()=>go('teammates')}/>}
  </div>;
}

/* A conversation: its messages, followed down as they come, and the box (`readOnly`: none — someone else's, or
   the page's while a teammate's panel is open). `page`: across the page, not in the side panel; `to`: the
   specialist chosen, in the box, `onDrop` its ×. */
function TeammateTalk({messages, thinking, busy, mate, placeholder, onSend, onRate, talk, start, readOnly, quick, onClose, page, to, onDrop}){
  const hub = useRecordHub(), me = teammateMe(hub), [text, setText] = React.useState(''), [files, setFiles] = React.useState([]);
  const box = React.useRef(null), scroller = React.useRef(null), lines = React.useRef(null), cameAt = React.useRef(0), voice = useSpringVoice(box, (said) => setText(x => springAppend(x, said)));
  React.useEffect(() => { cameAt.current = Date.now(); const el = scroller.current; if(el) el.scrollTop = messages.length || thinking ? el.scrollHeight : 0; }, [messages.length, thinking]);
  const saying = React.useRef(false); saying.current = messages.length > 0;
  React.useEffect(() => { if(!lines.current || typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(() => { const el = scroller.current; if(el && saying.current && Date.now() - cameAt.current < 7000) el.scrollTop = el.scrollHeight; }); o.observe(lines.current); return () => o.disconnect(); }, []);
  React.useEffect(() => { if(!readOnly && box.current) box.current.focus({preventScroll:true}); }, [to, readOnly]);
  React.useEffect(() => { const el = box.current; if(el){ el.style.height = 'auto'; el.style.height = Math.min(160, el.scrollHeight) + 'px'; } }, [text]);
  const ready = (!!text.trim() || files.length > 0) && !thinking;
  const send = (words = text, list = files) => { if(thinking || (!String(words).trim() && !list.length)) return; setText(''); setFiles([]); onSend(String(words).trim(), list); };
  return <>
    <div ref={scroller} style={{flex:1, minHeight:0, overflowY:'auto', padding: page ? '0 24px' : '0 20px'}}>
      <div ref={lines} style={{display:'flex', flexDirection:'column', gap:22, padding: page ? '12px 0 32px' : '16px 0 24px', ...(page && (messages.length || thinking) ? {maxWidth:720, margin:'0 auto'} : {}), minHeight: messages.length || thinking ? 0 : '100%', boxSizing:'border-box'}}>
        {!messages.length && !thinking ? start : <SpringTalkCtx.Provider value={{...talk, last:(messages[messages.length - 1] || {}).id, send:(t)=>send(t, [])}}>
          <SpringMessages messages={messages} thinking={thinking} busy={busy} mate={mate} onRate={onRate} hub={hub} me={me}/></SpringTalkCtx.Provider>}
      </div>
    </div>
    {!readOnly && <div style={{flexShrink:0, padding: page ? '0 24px 20px' : '0 16px 16px', display:'flex', flexDirection:'column', gap:10, ...(page ? {width:'100%', maxWidth:792, margin:'0 auto', boxSizing:'border-box'} : {})}}>
      {quick && !thinking && messages.length > 0 && <div style={{display:'flex'}}><StSecondary label={quick} onClick={()=>send(quick, [])}/></div>}
      <div onClick={()=>box.current && box.current.focus()} data-no-dictation="1" className="hof-ask" style={{background:'#fff', borderRadius: page ? 20 : 16, border:`1px solid ${T.borderStrong}`, ...(page ? {boxShadow:'0 4px 20px rgba(16,24,40,.05)'} : {}), padding: page ? '14px 10px 8px' : '12px 8px 8px', cursor:'text', display:'flex', flexDirection:'column', gap:6}}>
        {to && <span className="hof-fade-in" key={to} style={{alignSelf:'flex-start', display:'flex', alignItems:'center', gap:8, height:32, margin:'0 0 4px 4px', padding:'0 4px 0 5px', borderRadius:10, background:'#F1F2F4', fontSize:13, fontWeight:500, color:T.attioText}}><TeammateFace look={to} size={22}/>{TEAMMATE_READY[to].name}
          <button type="button" aria-label={`Remove ${TEAMMATE_READY[to].name}`} onClick={onDrop} style={{width:24, height:24, border:'none', borderRadius:7, background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0}}><Icon name="close" size={10} color={T.gray600}/></button></span>}
        <textarea ref={box} rows={1} value={text} onChange={e=>setText(e.target.value)} placeholder={placeholder} aria-label={placeholder}
          onKeyDown={e=>{ if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); send(); } else if(e.key === 'Escape' && onClose && !text.trim() && !files.length){ e.preventDefault(); e.stopPropagation(); onClose(); } }}
          style={{border:'none', outline:'none', resize:'none', background:'transparent', fontFamily:'inherit', fontSize: page ? (LOOK_ON ? 16 : 15) : 14.5, lineHeight:1.5, color:T.attioText, padding:'0 8px', minHeight:24, maxHeight:160, overflowY:'auto'}}/>
        <SpringControls voice={voice} files={files} setFiles={setFiles} ready={ready} onSend={()=>send()}/>
      </div>
    </div>}
  </>;
}
const TeammateTitle = ({look, name}) => <span style={{display:'flex', alignItems:'center', gap:10, minWidth:0}}><TeammateFace look={look} size={28}/><span style={{overflow:'hidden', textOverflow:'ellipsis'}}>{name}</span></span>;
/* ── The side panel ── beside the teammates' own navigation, which stays in reach. */
const TEAMMATE_PANEL_W = 'max(min(480px, calc(100vw - 72px)), min(840px, calc(100vw - 544px)))';
function useWideScreen(px){
  const mq = React.useMemo(() => window.matchMedia(`(min-width: ${px}px)`), [px]), [on, setOn] = React.useState(mq.matches);
  React.useEffect(() => { const f = () => setOn(mq.matches); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [mq]);
  return on;
}
// Beside its chat: its picture, its job, and what it may do — what changes something first, then what it reads.
function TeammateAbout({t}){
  const a = t.agent, free = a.free || [], ids = Object.keys(TEAMMATE_CAN).filter(k => a.abilities.includes(k)), can = [...ids.filter(k => TEAMMATE_CAN[k].ask), ...ids.filter(k => !TEAMMATE_CAN[k].ask)], head = {fontSize:13, fontWeight:600, color:T.attioText, marginBottom:10};
  return <aside style={{width:272, flexShrink:0, boxSizing:'border-box', borderLeft:`1px solid ${T.border}`, overflowY:'auto', padding:16, display:'flex', flexDirection:'column', gap:22}}>
    <div style={{width:'100%', aspectRatio:'3 / 2', borderRadius:12, overflow:'hidden', flexShrink:0}}><TeammateArt look={t.look}/></div>
    <div><div style={head}>Job</div><TeammateDuties list={a.duties || teammateDuties(t.src, a)}/></div>
    <div><div style={head}>Permissions</div><div style={{display:'flex', flexDirection:'column', gap:10}}>{can.map(k => { const c = TEAMMATE_CAN[k]; return <div key={k} style={{display:'flex', alignItems:'center', gap:10, fontSize:13, lineHeight:1.35, color:T.attioText}}>
      <span style={{display:'flex', flexShrink:0}}><Icon name={c.icon} size={16} color={T.gray600}/></span><span style={{flex:1, minWidth:0}}>{c.label}</span>{c.ask && !free.includes(k) && <span style={{flexShrink:0, fontSize:12, color:T.attioMuted}}>Asks first</span>}</div>; })}</div></div>
  </aside>;
}
/* A teammate: Chat, Job and Permissions. `mine` false — someone else's, from Teammate Control: read and controlled, not written to. */
function TeammatePanel({t, onClose, mine = true}){
  const hub = useRecordHub(), ctx = useWorkflowEngineCtx(), me = teammateMe(hub), [tab, setTab] = React.useState('chat'), [deleting, setDeleting] = React.useState(false), news = teammateNews(t), chat = t.chat, wide = useWideScreen(1240);
  // On screen, what it says is read as it comes (no bell for it meanwhile).
  React.useEffect(() => { if(!mine || tab !== 'chat') return; TEAMMATE_OPEN = t.id; return () => { TEAMMATE_OPEN = null; }; }, [t.id, tab]);
  React.useEffect(() => { if(mine && tab === 'chat' && news) teammateSaveChat(hub, t.id, c => ({...c, unread:0})); }, [news, tab]);
  return <PageSidePanel title={<TeammateTitle look={t.look} name={t.name}/>} onClose={onClose} width={TEAMMATE_PANEL_W} menuItems={teammateMenu(hub, t, ()=>setDeleting(true))}>
    <div style={{display:'flex', gap:4, padding:'0 14px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
      <UtTab label="Chat" active={tab === 'chat'} onClick={()=>setTab('chat')}/><UtTab label="Job" active={tab === 'job'} onClick={()=>setTab('job')}/><UtTab label="Permissions" active={tab === 'permissions'} onClick={()=>setTab('permissions')}/></div>
    {tab === 'chat' ? <div style={{flex:1, minHeight:0, display:'flex'}}><div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column'}}><TeammateTalk onClose={onClose} messages={chat.messages} thinking={!!chat.busy} busy={chat.busy} mate={t} readOnly={!mine} quick={teammateStatus(t) === 'needs' ? null : 'How’s it going?'} placeholder={`Message ${t.name}`} onSend={(text, files)=>teammateRun(hub, ctx, me, t, {text, files})}
        talk={{mate: mine ? t : null, open:()=>{}}} onRate={mine ? (id, v)=>teammateSaveChat(hub, t.id, c => ({...c, messages:c.messages.map(m => m.id === id ? {...m, rate:v} : m)})) : null}/></div>{wide && <TeammateAbout t={t}/>}</div>
      : tab === 'job' ? <TeammateJob t={t}/> : <TeammatePermissions t={t}/>}
    {deleting && <TeammateLayOffModal t={t} onCancel={()=>setDeleting(false)} onDone={()=>{ setDeleting(false); onClose(); }}/>}
  </PageSidePanel>;
}
const TeammateFoot = ({children}) => <div style={{display:'flex', justifyContent:'flex-end', gap:8, padding:'12px 20px', borderTop:`1px solid ${T.border}`, flexShrink:0}}>{children}</div>;
/* Job: its name, and the job as it was written. Change Job: said anew, the process runs again and
   writes it, with only the permissions the new job needs (the same kind of job keeps the ones set) and the picture of the new one. Cancel / Save show once the name changed. */
function TeammateJob({t}){
  const hub = useRecordHub(), me = teammateMe(hub), a = t.agent, was = {name:t.name}, [v, setV] = React.useState(was), changed = v.name !== t.name;
  const [words, setWords] = React.useState(null), [next, setNext] = React.useState(null);   // the new words being typed; the job being written {at, src, agent}
  const write = () => { const text = words.trim(), src = teammateKindOf(text), same = src === t.src, r = TEAMMATE_READY[src], agent = {...a, instructions:text, asking:null, params:{...teammateTake(src, same ? a.params : {}, null, text, []), done:false},
      abilities: same && r ? a.abilities : r ? r.can : teammateCanFor(text), start:teammateStartSaid(text) || (same || !r ? a.start : r.start)}; if(src === 'cold') delete agent.sent;
    agent.duties = teammateDuties(src, agent); setNext({at:Date.now(), src, agent}); };
  const wrote = () => { teammateSave(hub, t.id, x => ({...x, src:next.src, look:teammateLookOf(next.src, next.agent.instructions), agent:{...next.agent, free:(x.agent.free || []).filter(k => next.agent.abilities.includes(k))}})); setNext(null); setWords(null); };
  return <>
    <div style={{flex:1, minHeight:0, overflowY:'auto', padding:'20px'}}><div style={{display:'flex', flexDirection:'column', gap:20}}>
      <div><label style={fieldLabel} htmlFor="teammate-name">Name<Req/></label><input id="teammate-name" value={v.name} onChange={e=>setV(x => ({...x, name:e.target.value}))} style={fieldInput}/></div>
      {next ? <TeammateProcess steps={teammateThinking(next.src, next.agent, hub, me)} at={next.at} onDone={wrote}/>
        : words != null ? <div><label style={fieldLabel} htmlFor="teammate-job">What should it do?<Req/></label><textarea id="teammate-job" autoFocus rows={3} value={words} onChange={e=>setWords(e.target.value)} style={{...fieldInput, height:'auto', padding:'8px 10px', lineHeight:1.5, resize:'vertical'}}/>
          <div style={{display:'flex', gap:8, marginTop:10}}><StCta label="Write Job" disabled={!words.trim() || words.trim() === a.instructions} onClick={write}/><StSecondary label="Cancel" onClick={()=>setWords(null)}/></div></div>
        : <div style={{border:`1px solid ${T.border}`, borderRadius:12, padding:16, display:'flex', flexDirection:'column', gap:14}}><span style={{fontSize:14, fontWeight:500, lineHeight:1.5, color:T.attioText, overflowWrap:'anywhere'}}>{a.instructions}</span>
          <TeammateDuties list={a.duties || teammateDuties(t.src, a)}/><div><StSecondary label="Change Job" onClick={()=>setWords(a.instructions)}/></div></div>}
    </div></div>
    {changed && !next && words == null && <TeammateFoot><StSecondary label="Cancel" onClick={()=>setV(was)}/><StCta label="Save Changes" disabled={!v.name.trim()} onClick={()=>teammateSave(hub, t.id, x => ({...x, name:v.name.trim()}))}/></TeammateFoot>}
  </>;
}
/* Permissions: every thing it can do, Allowed or not; Ask First on what changes something or reaches
   someone. In the live product each row is a tool: not given, used freely, or waiting for Approve. */
function TeammatePermissions({t}){
  const hub = useRecordHub(), was = {can:t.agent.abilities, free:t.agent.free || [], notify:t.notify !== false}, [v, setV] = React.useState(was), set = (p) => setV(x => ({...x, ...p})), flip = (list, k) => list.includes(k) ? list.filter(x => x !== k) : [...list, k];
  const key = (x) => JSON.stringify({notify:x.notify, can:[...x.can].sort(), free:x.free.filter(k => x.can.includes(k)).sort()}), changed = key(v) !== key(was);
  const save = () => teammateSave(hub, t.id, x => ({...x, notify:v.notify, agent:{...x.agent, abilities:v.can, free:v.free.filter(k => v.can.includes(k))}}));
  const tick = (name, on, onClick) => <span role="checkbox" aria-checked={on} aria-label={name} tabIndex={0} onKeyDown={e=>{ if(e.key === ' '){ e.preventDefault(); onClick(); } }} style={{display:'flex', borderRadius:4}}><RowCheckbox checked={on} onChange={onClick}/></span>;
  const cell = {width:76, flexShrink:0, display:'flex', justifyContent:'center'}, row = {display:'flex', alignItems:'center', minHeight:40, borderTop:`1px solid ${T.attioLine}`};
  const part = (title, ids, ask) => <div><div style={{display:'flex', alignItems:'center', minHeight:32, fontSize:12, color:T.attioMuted}}><span style={{flex:1, fontWeight:600, color:T.attioText, fontSize:13}}>{title}</span>{ask && <span style={cell}>Ask First</span>}<span style={cell}>Allowed</span></div>
    {ids.map(k => { const c = TEAMMATE_CAN[k], on = v.can.includes(k); return <div key={k} style={row}><span style={{flex:1, minWidth:0, display:'flex', alignItems:'center', gap:10, fontSize:13, color:T.attioText}}><Icon name={c.icon} size={16} color={T.gray600}/>{ask ? c.label : c.label.replace(/^(Read|Search) (the )?/, '').replace(/^./, x => x.toUpperCase())}</span>
      {ask && <span style={cell}>{on && tick(`${c.label}, Ask First`, !v.free.includes(k), ()=>set({free:flip(v.free, k)}))}</span>}<span style={cell}>{tick(`${c.label}, Allowed`, on, ()=>set({can:flip(v.can, k)}))}</span></div>; })}</div>;
  const ids = Object.keys(TEAMMATE_CAN);
  return <>
    <div style={{flex:1, minHeight:0, overflowY:'auto', padding:'16px 20px 20px', display:'flex', flexDirection:'column', gap:20}}>
      {part('Do', ids.filter(k => TEAMMATE_CAN[k].ask), true)}{part('Read', ids.filter(k => !TEAMMATE_CAN[k].ask))}
      <div style={{...row}}><span style={{flex:1, fontSize:13, color:T.attioText}}>Notify me</span><span style={cell}>{tick('Notify me', v.notify, ()=>set({notify:!v.notify}))}</span></div>
    </div>
    {changed && <TeammateFoot><StSecondary label="Cancel" onClick={()=>setV(was)}/><StCta label="Save Changes" onClick={save}/></TeammateFoot>}
  </>;
}

/* ── Teammate Control ── Settings → CRM Settings, as Sequence Control: every teammate at work. */
function TeammateControlSettings({data}){
  const hub = useRecordHub(), me = teammateMe(hub), all = !ACCESS_ON() || superAdminHolds(), [openId, setOpenId] = React.useState(null), [deleting, setDeleting] = React.useState(null), [making, setMaking] = React.useState(null);
  const list = (data.aiTeammates || []).filter(t => t.agent && t.chat && (all || t.userId === me.id)), open = list.find(t => t.id === openId) || null;
  const cols = [{key:'name', label:'Teammate', width:210}, {key:'status', label:'Status', width:105}, {key:'latest', label:'Latest', width:210}, {key:'owner', label:'Owner', width:120}, {key:'worked', label:'Last Worked', width:140}];
  const rows = list.map(t => ({id:t.id, name:t.name, status:TEAMMATE_STATUS[teammateStatus(t)].label, latest:teammateLatest(t), owner:userLabel(t.userId), worked:new Date(t.chat.updatedAt).toISOString(), _t:t}));
  const schema = {
    properties:cols, noun:'teammate', searchKeys:['name', 'owner'], fillWidth:true, canCreateProperty:false, boards:false, selectable:false,
    filterProps:[{key:'name', label:'Teammate', type:'text'}, {key:'status', label:'Status', type:'select'}, {key:'owner', label:'Owner', type:'select'}],
    selectValues:{status:Object.values(TEAMMATE_STATUS).map(s => s.label), owner:[...new Set(rows.map(r => r.owner))]},
    renderCell:(key, r) => key === 'name' ? <span style={{display:'flex', alignItems:'center', gap:10, minWidth:0}}><TeammateFace look={r._t.look} size={24}/><ContactName name={r.name} onOpen={()=>setOpenId(r.id)} style={{fontSize:'inherit', fontWeight:500}}/></span>
      : key === 'status' ? <StatusTag status={teammateStatus(r._t)} map={TEAMMATE_STATUS}/> : key === 'worked' ? fmtActStamp(new Date(r.worked)) : undefined,
    renderActions:(r) => <RowActionsMenu title="Teammate Actions" width={185} items={[{label:'View Teammate', onClick:()=>setOpenId(r.id)}, ...teammateMenu(hub, r._t, ()=>setDeleting(r._t))]}/>,
  };
  // New Teammate: the page Spring makes them on, without Spring's chats (2026-12-28, Mohsin); activated, it opens over the list.
  if(making) return <div style={{position:'relative', flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden', background:'#fff'}}>
    <div style={{display:'flex', alignItems:'center', gap:4, height:48, padding:'0 8px', flexShrink:0}}>
      <button type="button" data-tip={making === 'teammates' ? 'Teammate Control' : 'New Teammate'} aria-label="Back" onClick={()=>setMaking(teammateMakingTitle(making) ? 'teammates' : null)}
        style={{width:32, height:32, flexShrink:0, border:'none', borderRadius:8, background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0}}><Icon name="arrowLeft" size={17} color={T.gray600}/></button>
      <span style={{fontSize:13, fontWeight:500, color:T.attioText}}>{teammateMakingTitle(making) || 'New Teammate'}</span></div>
    <TeammatesPage at={making} onExit={()=>setMaking(null)} go={(to)=>{ const m = String(to).match(/^teammate\.(.+)$/); if(m){ setMaking(null); setOpenId(m[1]); } else setMaking(to); }}/>
  </div>;
  return <div style={{position:'relative', flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden'}}>
    <SettingsPage fill><div style={{display:'flex', flexDirection:'column', flex:1, minHeight:0}}>
      <RecordViewsModule flushTop loneTab actions={springCan('teammates') ? () => <NewButton label="New Teammate" onClick={()=>setMaking('teammates')}/> : null} schema={schema} rows={rows} columns={cols.map(c => c.key)} storeKey="views:teammate-control" defaultViews={[{id:'tmc-all', name:'All Teammates', sort:{key:'worked', dir:'desc'}}]}/></div></SettingsPage>
    {open && <TeammatePanel key={open.id} t={open} mine={open.userId === me.id} onClose={()=>setOpenId(null)}/>}
    {deleting && <TeammateLayOffModal t={deleting} onCancel={()=>setDeleting(null)} onDone={()=>setDeleting(null)}/>}
  </div>;
}
SETTINGS_PAGES['settings.teammateControl'] = TeammateControlSettings;
Object.assign(window, {TEAMMATE_LOOKS, TEAMMATE_READY, TeammateArt, TeammateFace, TeammatesPage, TeammatesNav, TeammateBlock, AiTeammatesHost, SpringTalkCtx, teammatesOf, isTeammatePlace, teammateMakingTitle, teammateMaking, teammateWanted});
