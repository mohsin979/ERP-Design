/* ── Role dashboards: the numbers and their lists ──────────────────────────────────────────
   (2026-12-23, Mohsin: "build these dashboards with the same persona switchers … search and filter
   sorting according to our system … if you click on some case, you get some glance of that case, and
   then it will take you to your main customer page.")

   Every number on the Dashboard and My Day is the length, the sum or the average of a list, and opens
   it: `RD_LISTS` holds one definition per list — its title, its colour, its rows — so a number and its
   list can never disagree. Three steps, each a place in the address (router.jsx `sub`):
     the dashboard   → a number opens its list (RdListPage): the CRM's own search, Filters, sortable
                       columns, 20 a page; who it is spread over; what it is narrowed to, each removable;
     the list        → a row opens a glance of that record (RdGlance, a side panel): why it is here, its
                       stage and step, who has it, its money, tasks and latest activity; ↑ ↓ for the
                       one before or after it;
     the glance      → Open Customer / Deal / Lead: the record's own full page. Back returns here.
   The address: dashboard/<list>~<level>~<narrowing>.<value>…~r.<row> — a reload or Back lands on it.

   What a number counts is everything at its level (Personal, Team, Company); a list names only the
   records the person may view, and says how many more there are (as Deal Won / Deal Lost).
   Colour means one thing everywhere: blue money, violet people (leads, deals, cases), green good,
   orange watch, red wrong. The widgets that draw these lists are in roleWidgets.jsx. */
const RDB_DAY = 864e5;
const RD = {blue:'#1F47FF', bluePale:'#DFE8FF', violet:'#8A2BF2', violetPale:'#EFE3FF', green:'#12A150', greenText:'#0B7A47', greenPale:'#D3F7E0',
  orange:'#FF7A1A', orangeText:'#C24A00', orangePale:'#FFD9BD', orangeZone:'#FFF1E4', red:'#E0301E', redText:'#D0230F', redPale:'#FFCBC4', redHero:'#D42A17', lateOnColor:'#FFC27A', track:'#ECEDF3', line:'#E6E8EF'};
// A list's colour: its big number, and the shades of its "who" bar.
const RD_TONES = {
  money:{text:RD.blue, shades:['#1F47FF', '#5A7BFF', '#8CA4FF', '#B5C5FF', '#D3DDFF', '#E6ECFF']},
  people:{text:RD.violet, shades:['#8A2BF2', '#A65CF6', '#BF8BF9', '#D5B2FB', '#E4CDFD', '#EFE3FF']},
  good:{text:RD.greenText, shades:['#12A150', '#4DBD7C', '#82D3A3', '#ACE3C2', '#CBEFD9', '#E0F6E8']},
  watch:{text:RD.orangeText, shades:['#F25C00', '#FF7A1A', '#FF9340', '#FFA660', '#FFB87F', '#FFC79A']},
  wrong:{text:RD.redText, shades:['#E0301E', '#EC5B4B', '#F38478', '#F8A99F', '#FBC4BD', '#FFDAD5']},
};
// A customer still being worked on is a case here, as on My Cases; the record is a Customer (or as the CRM calls it).
const RD_CASE = {one:'Case', many:'Cases'}, rdTypeName = (o) => typeSingular(o, DASH_RECORD_ONE[o]);
// "2026-12-18" as the CRM writes dates: Dec 18, with the year when it isn't this one.
const rdDate = (v) => /^\d{4}-\d\d-\d\d$/.test(v || '') ? dateShown(new Date(`${v}T12:00:00`).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'})) : v;
const rdNum = (n) => Number(n || 0).toLocaleString('en-US', {maximumFractionDigits:0});
const rdPlural = (n, one, many) => `${rdNum(n)} ${n === 1 ? one : many || `${one}s`}`;
const rdDays = (n) => rdPlural(n, 'day');
const rdDayStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const rdAt = (a) => dashTime(a && a.at) || 0;

/* ── The index ── the CRM's records and activity, read once for as long as they don't change. */
let RD_IX = null;
function rdIndex(hub){
  const R = hub.records || {}, keys = [R.contacts, R.deals, R.customers, hub.activities, hub.accounting, hub.invoices, hub.quotes, hub.data.users, hub.data.teams, hub.data.pipelines, STAGE_PIPELINES];
  if(RD_IX && RD_IX.keys.every((k, i) => k === keys[i]) && Date.now() - RD_IX.now < 6e5) return RD_IX;
  const now = Date.now(), users = hub.data.users || [], teams = hub.data.teams || [], today = rdDayStart(now), byId = new Map();
  const userOf = new Map(users.map(u => [u.id, u])), teamOf = new Map(teams.map(t => [t.id, t.name])), days = workingDaysOf(hub.data.defaults);
  const stageOf = (o, r) => { const pl = STAGE_PIPELINES.find(p => p.id === r.pipeline); const st = pl && pl.stages.find(s => s.id === r.stage); return st ? st.label : o === 'contacts' ? r.contactType || '' : ''; };
  const base = (o, r) => { const owner = String(userIdOf(r.owner, users) || r.owner || ''), u = userOf.get(owner), at = r.createdAt && typeof r.createdAt === 'number' ? r.createdAt : dashTime(r.created) || dashTime(r.customerSince);
    const type = recordStageType(o, r) || 'open', stage = o === 'contacts' ? r.contactType || stageOf(o, r) : stageOf(o, r);
    return {id:`${o}:${r.id}`, o, rid:r.id, rec:r, name:r.name || 'Unnamed', owner, ownerName: u ? u.name : r.owner ? String(r.owner) : 'No owner', ownerOff: !u || u.status === 'Deactivated', teamId:(u && u.teamId) || '', teamName:(u && teamOf.get(u.teamId)) || 'No team',
      typeName:rdTypeName(o), stage, stageType:type, stageAt:r.stageEnteredAt ? new Date(r.stageEnteredAt).getTime() : at, source:r.source || '', country:r.country || '', company:r.company || '', at, created: at ? ymdOf(new Date(at)) : ''}; };
  const list = {}; ['contacts', 'deals', 'customers'].forEach(o => { list[o] = (R[o] || []).map(r => { const x = base(o, r); byId.set(x.id, x); return x; }); });
  // Any record by its id alone (payment plans, invoices), and its activity up to now, oldest first.
  const anyRec = (o, id) => byId.get(`${o}:${id}`), acts = new Map();
  const actsOf = (x) => { if(!acts.has(x.id)) acts.set(x.id, (((hub.activities || {})[x.o] || {})[x.rid] || []).filter(a => { const t = rdAt(a); return t && t <= now; }).sort((a, b) => rdAt(a) - rdAt(b))); return acts.get(x.id); };
  const lazy = {}, once = (k, fn) => () => k in lazy ? lazy[k] : (lazy[k] = fn());
  // Hours between two moments, days off left out (Settings → General → Working Days).
  const off = new Set(WEEK_DAYS.filter(d => !days.includes(d.id)).map(d => d.n));
  const workHours = (a, b) => { let h = 0, t = a, i = 0; while(t < b && i++ < 1000){ const d = new Date(t), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(), e = Math.min(b, next); if(!off.has(d.getDay())) h += (e - t) / 36e5; t = e; } return h; };
  const ix = {keys, now, today, users, teams, userOf, teamOf, byId, list, anyRec, actsOf, workHours, days, hub};
  // When someone was last in touch with them (`touch`: the team reached or wrote to them), or they with us (`heard`).
  ix.touch = (x) => { if(x._t === undefined){ const t = latestTouch(actsOf(x), now); x._t = t ? rdAt(t) : 0; } return x._t; };
  ix.heard = (x) => { if(x._h === undefined) x._h = Math.max(ix.touch(x), ...actsOf(x).filter(a => emailFromClient(a) || (a.type === 'call' && a.direction === 'inbound')).map(rdAt), 0); return x._h; };
  const lost = (x) => x.o === 'deals' && (x.stageType === 'lost' || dealPostponed(x.rec));
  /* Money, record by record — the same rules as the dashboard's totals (dashBusinessData): in the
     default currency; a split payment's rest is its balance's; a refund comes off on its own day. */
  ix.money = once('money', () => { const pays = [], invoiced = [], forecast = [], owed = [], issued = new Map();
    (hub.invoices || []).forEach(v => { if(v.status === 'paid') issued.set(`${v.planId}|${v.instId}`, v.number); });
    (hub.accounting || []).forEach(s => { const x = anyRec(s.object, s.recordId); if(!x) return; const cur = scheduleCurrency(s), dflt = (n) => toDefaultCurrency(n, cur), counts = !s.frozen && planOwed(s) && !lost(x), billed = new Map(planBilled(s).map(b => [b.inst.id, b]));
      (s.installments || []).forEach(i => { const bill = billed.get(i.id), split = (s.installments || []).some(z => z.parentId === i.id), paid = (i.payments || []).reduce((n, p) => n + (Number(p.amount) || 0), 0), due = dashDayTime(i.dueDate, 9);
        const row = {...x, plan:s, inst:i, item:i.description || '', due:i.dueDate || '', number:issued.get(`${s.id}|${i.id}`) || s.number || ''};
        if(x.owner && bill) invoiced.push({...row, id:`inv_${s.id}_${i.id}`, at:dashDayTime(bill.on, 10), on:bill.on, amt:dflt(bill.amount)});
        if(x.owner && counts && due != null) forecast.push({...row, id:`due_${s.id}_${i.id}`, at:due, amt:dflt(split ? paid : i.amount), paid:dflt(paid)});
        const rest = installmentState(s, i).outstanding;
        if(counts && due != null && rest > 0.5) owed.push({...row, id:`owe_${s.id}_${i.id}`, at:due, amt:dflt(rest), late:Math.round((today - rdDayStart(due)) / RDB_DAY)});
        if(x.owner) (i.payments || []).forEach((p, k) => { const at = dashDayTime(p.paidOn, 12); if(at != null) pays.push({...row, id:`pay_${s.id}_${i.id}_${k}`, at, on:p.paidOn, amt:dflt(Number(p.amount) || 0), sent:bill ? dashDayTime(bill.on, 10) : null}); }); });
      if(x.owner) (s.refunds || []).forEach((f, k) => { const at = dashDayTime(f.refundedOn, 12); if(at != null) pays.push({...x, plan:s, id:`ref_${s.id}_${k}`, at, on:f.refundedOn, amt:-dflt(Number(f.amount) || 0), item:'Refund', number:s.number || '', sent:null}); }); });
    return {pays, invoiced, forecast, owed}; });
  // Each active case (myCases.jsx caseIsActive) and its days in its stage against the stage's Time Limit; no limit: neither on time nor late.
  ix.cases = once('cases', () => list.customers.filter(x => caseIsActive(x.rec)).map(x => { const inStage = Math.max(0, Math.floor((now - x.stageAt) / RDB_DAY)), limit = caseLimit(hub, x.rec), at = myCasesStage(hub, x.rec) || {}, pl = STAGE_PIPELINES.find(p => p.id === x.rec.pipeline);
    const late = limit == null ? 'few' : inStage > limit ? 'late' : 'ok', t = ix.touch(x);
    return {...x, inStage, limit, over: limit == null ? null : Math.max(0, inStage - limit), late, step:at.at || null, steps:at.of || null, pipe:x.rec.pipeline, pipeName:pl ? pl.name || pl.label || '' : '', quiet: t ? Math.floor((now - t) / RDB_DAY) : null, lastOn: t ? ymdOf(new Date(t)) : ''}; }));
  /* Dates coming up on active cases: every Date property of a customer ticked Expiration Date (Settings →
     Properties) with a value already past or within 90 days. */
  ix.dates = once('dates', () => { const props = objectProperties(hub.data, 'customers').filter(p => p.expires && p.type === 'Date'); return !props.length ? [] : ix.cases().flatMap(x => props.map(p => { const t = dashDayTime(String(x.rec[p.key] || '').slice(0, 10), 12); if(t == null) return null; const left = Math.round((rdDayStart(t) - today) / RDB_DAY);
    return left > 90 ? null : {...x, id:`date_${x.rid}_${p.key}`, item:p.label, due:ymdOf(new Date(t)), left, when:RD_DATE_GROUPS[left < 0 ? 0 : left <= 30 ? 1 : 2]}; }).filter(Boolean)); });
  // A lead's own activity and that of its deals: a call to the person may be logged on either.
  const dealsOfLead = once('dealsOfLead', () => { const m = new Map(); list.deals.forEach(d => (d.rec.contactIds || []).forEach(id => { const k = String(id); (m.get(k) || m.set(k, []).get(k)).push(d); })); return m; });
  const leadActs = (x) => { const ds = dealsOfLead().get(String(x.rid)); return ds ? [x, ...ds].flatMap(actsOf).sort((a, b) => rdAt(a) - rdAt(b)) : actsOf(x); };
  /* A new lead's first call: the hours from the lead created to the first call made to them, days off left out.
     A lead still inside its first hour isn't counted yet. */
  ix.firstCalls = once('firstCalls', () => list.contacts.filter(x => x.at).map(x => { const call = leadActs(x).find(a => a.type === 'call' && a.direction !== 'inbound' && rdAt(a) >= x.at), hours = workHours(x.at, call ? rdAt(call) : now);
    return !call && hours <= 1 ? null : {...x, called:!!call, hours, ok:!!call && hours <= 1, firstOn: call ? ymdOf(new Date(rdAt(call))) : ''}; }).filter(Boolean));
  // A lead is qualified on the day of its first call "Connected, qualified" — on the lead or on one of its deals.
  ix.qualified = once('qualified', () => list.contacts.map(x => { const a = leadActs(x).find(k => k.type === 'call' && k.outcome === CALL_QUALIFIED_OUTCOME); return a ? {...x, at:rdAt(a), on:ymdOf(new Date(rdAt(a))), by:a.pointOfContact || a.by || ''} : null; }).filter(Boolean));
  // A client's email and what answered it: the team's next email, a call that reached them, a meeting.
  ix.answers = once('answers', () => ['contacts', 'deals', 'customers'].flatMap(o => list[o].flatMap(x => { const l = actsOf(x), out = []; let open = null;
    l.forEach(a => { if(emailFromClient(a)){ if(!open) open = a; }
      else if(open && isRealTouch(a, now)){ out.push({...x, id:`ans_${o}_${x.rid}_${open.id}`, act:open, at:rdAt(open), on:ymdOf(new Date(rdAt(open))), item:open.title || 'Email', answered:rdAt(a), hours:workHours(rdAt(open), rdAt(a))}); open = null; } });
    if(open) out.push({...x, id:`ans_${o}_${x.rid}_${open.id}`, act:open, at:rdAt(open), on:ymdOf(new Date(rdAt(open))), item:open.title || 'Email', answered:null, hours:workHours(rdAt(open), now)});
    return out; })));
  ix.tasks = once('tasks', () => ['contacts', 'deals', 'customers'].flatMap(o => list[o].flatMap(x => (((hub.activities || {})[o] || {})[x.rid] || []).filter(a => a.type === 'task' && isTaskOpen(a)).map(a => { const due = dashTime(a.due), w = users.find(u => u.name === a.assignee);
    return {...x, id:`task_${o}_${x.rid}_${a.id}`, act:a, item:a.title || 'Task', due: due ? ymdOf(new Date(due)) : '', dueAt:due, past:isPastDue(a), late: due ? Math.round((today - rdDayStart(due)) / RDB_DAY) : 0, who:w ? w.id : '', whoName:a.assignee || 'No one', taskType:taskTypeOf(a)}; }))));
  ix.calls = once('calls', () => ['contacts', 'deals', 'customers'].flatMap(o => list[o].flatMap(x => actsOf(x).filter(a => a.type === 'call').map(a => ({...x, inbound:a.direction === 'inbound', id:`call_${o}_${x.rid}_${a.id}`, act:a, at:rdAt(a), on:ymdOf(new Date(rdAt(a))), hour:zonedParts(new Date(rdAt(a))).h, reached:callReached(a), outcome:a.outcome || '—', by:a.pointOfContact || a.by || ''})))));
  // How far a lead got in its own first 30 days: 0 a lead, 1 called, 2 reached, 3 with a deal, 4 a quote sent.
  ix.funnel = once('funnel', () => { const dealsOf = new Map(); list.deals.forEach(d => (d.rec.contactIds || []).forEach(id => { const k = String(id); (dealsOf.get(k) || dealsOf.set(k, []).get(k)).push(d); }));
    const sent = new Map(); (hub.quotes || []).forEach(q => { const t = dashTime(q.sentAt); if(q.object === 'deals' && t){ const k = String(q.recordId); sent.set(k, Math.min(sent.get(k) || Infinity, t)); } });
    return list.contacts.filter(x => x.at && now - x.at >= 30 * RDB_DAY && now - x.at < 90 * RDB_DAY).map(x => { const end = x.at + 30 * RDB_DAY, ds = (dealsOf.get(String(x.rid)) || []).filter(d => d.at && d.at <= end), l = [x, ...ds].flatMap(actsOf).filter(a => rdAt(a) <= end);
      const got = ds.some(d => (sent.get(String(d.rid)) || Infinity) <= end) ? 4 : ds.length ? 3 : l.some(a => (a.type === 'call' && callReached(a)) || a.type === 'meeting' || emailFromClient(a)) ? 2 : l.some(a => a.type === 'call') ? 1 : 0;
      return {...x, got, reachedStep:RD_FUNNEL[got]}; }); });
  RD_IX = ix; return ix;
}
const RD_DATE_GROUPS = ['Expired', 'Next 30 Days', '31 to 90 Days'];
const RD_FUNNEL = ['Lead', 'Called', 'Reached', 'Deal', 'Quote Sent'];
const RD_AGES = [[1, 30], [31, 60], [61, 90], [91, Infinity]], RD_AGE_LABELS = ['1 to 30 days', '31 to 60 days', '61 to 90 days', 'Over 90 days'];
const RD_VELOCITY = ['contactToDeal', 'dealToCustomer', 'response', 'invoiceToCash'];

/* ── Columns ── one definition per column, shared by every list. `kind`: how it reads and filters. */
const RD_COLS = {
  name:{width:230}, typeName:{label:'Record Type', kind:'select', width:130}, ownerName:{label:'Owner', kind:'select', width:180}, teamName:{label:'Team', kind:'select', width:160, filterOnly:true},
  stage:{label:'Stage', kind:'select', width:190}, source:{label:'Source', kind:'select', width:150}, country:{label:'Country', kind:'select', width:150}, created:{label:'Created Date', kind:'date', width:140},
  wait:{label:'Waiting', kind:'days', width:120}, quiet:{label:'Last Contact', kind:'ago', width:140}, inStage:{label:'In This Stage', kind:'days', width:145}, limit:{label:'Time Limit', kind:'days', width:120}, over:{label:'Over', kind:'days', width:100}, when:{label:'When', kind:'select', width:140}, called:{label:'Called', kind:'select', width:120}, late:{label:'Late', kind:'days', width:110},
  amt:{label:'Amount', kind:'money', width:140}, item:{label:'For', kind:'text', width:230}, number:{label:'Number', kind:'text', width:150}, on:{label:'Date', kind:'date', width:130}, due:{label:'Due Date', kind:'date', width:130},
  whoName:{label:'Assigned To', kind:'select', width:180}, taskType:{label:'Task Type', kind:'select', width:160}, outcomeType:{label:'Outcome', kind:'select', width:120}, outcome:{label:'Outcome', kind:'select', width:200}, by:{label:'Called By', kind:'select', width:180},
  hours:{label:'Took', kind:'hours', width:110}, reachedStep:{label:'Got To', kind:'select', width:130}, reason:{label:'Reason', kind:'select', width:180}, rule:{label:'Rule', kind:'select', width:320}, lateText:{label:'Pace', kind:'select', width:140}, target:{label:'Target', kind:'money', width:140}, pct:{label:'Reached', kind:'percent', width:120},
};
const rdOutcome = (t) => t === 'won' ? 'Won' : t === 'lost' ? 'Lost' : 'Undecided';
const rdRecords = (c, o) => c.ix.list[o].filter(x => c.inn(x.owner));
const rdIn = (c, a) => a.from ? [dashDayTime(a.from, 0), dashDayTime(a.to || a.from, 0) + RDB_DAY] : c.range;

/* ── The lists ── {title(a, c), tone, unit, noun, cols, sum | avg, period (it follows the date range),
   rows(c, a), why(row) — the glance's first line —, chips(a) — what it is narrowed to, each {label,
   without: the narrowing's keys} —, sort, empty}. A list of what needs doing opens with the worst first
   (the longest wait, the most days over, the oldest); a list of results (paid, won, called) with the newest. */
const RD_LISTS = {
  received:{title:() => 'Cash Received', tone:'money', sum:true, period:true, noun:'payment', cols:'name item amt on ownerName number', sort:'-on', dateLabel:'Paid On', money:true, rows:(c, a) => c.ix.money().pays.filter(x => c.inn(x.owner) && dashIn(x.at, rdIn(c, a))), why:(x) => x.amt < 0 ? `Refunded AED ${rdNum(-x.amt)}` : `Paid ${rdMoney(x.amt)}`, empty:'No payments in this period'},
  invoiced:{title:() => 'Cash Invoiced', tone:'money', sum:true, period:true, noun:'payment', cols:'name item amt on due ownerName number', sort:'-on', dateLabel:'Invoice Issue Date', money:true, rows:(c, a) => c.ix.money().invoiced.filter(x => c.inn(x.owner) && dashIn(x.at, rdIn(c, a))), why:(x) => `Invoiced ${rdMoney(x.amt)}`, empty:'Nothing invoiced in this period'},
  forecast:{title:() => 'Cash Forecasted', tone:'money', sum:true, period:true, noun:'payment', cols:'name item amt due ownerName number', sort:'due', money:true, rows:(c, a) => c.ix.money().forecast.filter(x => c.inn(x.owner) && dashIn(x.at, rdIn(c, a))), why:(x) => `${rdMoney(x.amt)} due ${rdDate(x.due)}`, empty:'Nothing due in this period'},
  ahead:{title:() => 'Cash Ahead', tone:'money', sum:true, noun:'payment', cols:'name item amt due ownerName number', sort:'due', money:true, chips:(a, c) => a.wk != null ? [{label:`Week of ${rdShortDay(c.ix.today + a.wk * 7 * RDB_DAY)}`, without:['wk']}] : [{label:'Next 8 Weeks'}],
    rows:(c, a) => c.ix.money().owed.filter(x => { const d = -x.late; return c.inn(x.owner) && d >= 0 && d < 56 && (a.wk == null || Math.floor(d / 7) === Number(a.wk)); }), why:(x) => `${rdMoney(x.amt)} due ${rdDate(x.due)}`, empty:'Nothing due in the next 8 weeks'},
  overdue:{title:() => 'Payments Overdue', tone:'wrong', sum:true, noun:'payment', cols:'name item amt late due ownerName number', sort:'-late', money:true, chips:(a) => a.age != null ? [{label:RD_AGE_LABELS[a.age], without:['age']}] : [],
    rows:(c, a) => c.ix.money().owed.filter(x => c.inn(x.owner) && x.late > 0 && (a.age == null || (x.late >= RD_AGES[a.age][0] && x.late <= RD_AGES[a.age][1]))), why:(x) => `${rdMoney(x.amt)} is ${rdDays(x.late)} late`, empty:'Every payment is on time'},
  open:{title:(a) => `Open ${DASH_RECORD_NOUN[a.o]}`, tone:'people', noun:(a) => DASH_RECORD_NOUN[a.o].toLowerCase(), cols:(a) => a.o === 'contacts' ? 'name stage ownerName source country created' : a.o === 'deals' ? 'name stage amt quiet ownerName source created' : 'name stage inStage over ownerName quiet created', sort:(a) => a.o === 'contacts' ? 'created' : a.o === 'deals' ? '-quiet' : '-over',
    rows:(c, a) => a.o === 'customers' ? c.ix.cases().filter(x => c.inn(x.owner)) : rdRecords(c, a.o).filter(x => x.stageType === 'open').map(x => a.o === 'deals' ? rdDealRow(c, x) : x), why:(x) => x.stage, empty:'None open'},
  closed:{title:(a) => a.rate ? `${DASH_RECORD_ONE[a.o]} Win Rate` : a.out ? `${DASH_RECORD_NOUN[a.o]} ${rdOutcome(a.out)}` : `Closed ${DASH_RECORD_NOUN[a.o]}`, tone:(a) => a.out === 'won' ? 'good' : a.out === 'lost' ? 'wrong' : 'people', period:true, noun:(a) => DASH_RECORD_NOUN[a.o].toLowerCase(), dateLabel:'Closed On',
    cols:(a) => `name ${a.out ? '' : 'outcomeType '}${a.o === 'deals' ? 'amt ' : ''}on ownerName ${a.out === 'won' ? '' : 'reason '}source created`, sort:'-on', chips:(a) => a.out ? [{label:rdOutcome(a.out), without:['out']}] : [],
    rows:(c, a) => rdRecords(c, a.o).filter(x => CLOSED_STAGE_TYPES.includes(x.stageType) && (!a.out || x.stageType === a.out)).map(x => { const at = dashClosedAt(a.o, x.rec); return {...x, at, on: at ? ymdOf(new Date(at)) : '', amt:rdAmount(x.rec), outcomeType:rdOutcome(x.stageType), reason:x.rec.lostReason || ''}; }).filter(x => x.at != null && dashIn(x.at, rdIn(c, a))),
    why:(x) => `${x.outcomeType} on ${rdDate(x.on)}${x.reason ? ` · ${x.reason}` : ''}`, empty:(a) => `None ${a.out ? rdOutcome(a.out).toLowerCase() : 'closed'} in this period`},
  leads:{title:() => 'Leads Waiting', tone:'watch', noun:'lead', cols:'name wait stage ownerName source country created', sort:'-wait', rows:(c) => rdRecords(c, 'contacts').filter(x => ['Assigned', 'Not Assigned'].includes(x.rec.contactType)).map(x => ({...x, wait:Math.max(0, Math.floor((c.ix.now - (x.at || c.ix.now)) / RDB_DAY))})), why:(x) => `Nobody has reached them in ${rdDays(x.wait)}`, empty:'Every lead has been reached'},
  quiet:{title:() => 'Deals Quiet', tone:'watch', noun:'deal', cols:'name stage quiet amt ownerName source created', sort:'-quiet', rows:(c) => rdRecords(c, 'deals').filter(x => x.stageType === 'open' && !dealPostponed(x.rec)).map(x => rdDealRow(c, x)).filter(x => x.quiet >= RD_QUIET), why:(x) => `Nobody in touch for ${rdDays(x.quiet)}`, empty:'Every open deal is in touch'},
  openDeals:{title:() => 'Open Deals', tone:'people', noun:'deal', cols:'name stage amt quiet ownerName source created', sort:(a) => a.money ? '-amt' : '-quiet', chips:(a, c) => a.stage ? [{label:a.stage, without:['stage']}] : [], sum:(a) => !!a.money, money:false,
    rows:(c, a) => rdRecords(c, 'deals').filter(x => x.stageType === 'open' && !dealPostponed(x.rec)).map(x => rdDealRow(c, x)).filter(x => !a.stage || x.stage === a.stage), why:(x) => `${x.stage}${x.quiet >= RD_QUIET ? ` · nobody in touch for ${rdDays(x.quiet)}` : ''}`, empty:'No open deals'},
  cases:{title:(a) => a.late === 'late' ? `${RD_CASE.many} Late` : a.late === 'ok' ? `${RD_CASE.many} On Time` : `Open ${RD_CASE.many}`, tone:(a) => a.late === 'late' ? 'watch' : 'people', noun:() => RD_CASE.one.toLowerCase(), cols:'name stage inStage limit over lateText ownerName quiet', sort:(a) => a.late === 'few' ? '-inStage' : '-over',
    chips:(a) => [...(a.late === 'few' ? [{label:'No Time Limit', without:['late']}] : a.late ? [{label:a.late === 'late' ? 'Late' : 'On Time', without:['late']}] : []), ...(a.stage ? [{label:a.stage, without:['stage']}] : [])],
    rows:(c, a) => c.ix.cases().filter(x => c.inn(x.owner) && (!a.late || x.late === a.late) && (!a.stage || x.stage === a.stage) && (!a.pipe || x.pipe === a.pipe)).map(x => ({...x, lateText:x.late === 'late' ? 'Late' : x.late === 'ok' ? 'On time' : 'No time limit'})),
    why:(x) => x.late === 'late' ? `${rdDays(x.inStage)} in this stage, ${rdDays(x.over)} over its limit` : x.limit ? `On time: ${rdDays(x.inStage)} of ${rdDays(x.limit)}` : `${rdDays(x.inStage)} in this stage`, empty:(a) => a.late === 'late' ? 'Every case is on time' : 'None here'},
  notUpdated:{title:() => 'Not Updated', tone:'watch', noun:() => RD_CASE.one.toLowerCase(), cols:'name stage quiet inStage ownerName', sort:'-quiet', rows:(c) => c.ix.cases().filter(x => c.inn(x.owner) && (x.quiet == null || x.quiet >= MY_CASES_QUIET_DAYS)), why:(x) => x.quiet == null ? 'Never contacted' : `No update for ${rdDays(x.quiet)}`, empty:'Every client heard from us in the last 14 days'},
  dates:{title:() => 'Dates Coming Up', tone:(a) => a.g === '0' ? 'wrong' : 'watch', noun:'date', cols:'name item due when stage ownerName', labels:{item:'Date', due:'Expires On'}, sort:'due', chips:(a) => a.g != null ? [{label:RD_DATE_GROUPS[a.g], without:['g']}] : [],
    rows:(c, a) => c.ix.dates().filter(x => c.inn(x.owner) && (a.g == null || x.when === RD_DATE_GROUPS[a.g])), why:(x) => `${x.item} ${x.left < 0 ? `was ${rdDays(-x.left)} ago` : x.left ? `is in ${rdDays(x.left)}` : 'is today'}`, empty:'Nothing expires in the next 90 days'},
  qualified:{title:() => 'Qualified Leads', tone:'good', period:true, noun:'lead', cols:'name on by stage ownerName source created', labels:{by:'Qualified By'}, dateLabel:'Qualified On', sort:'-on', rows:(c, a) => c.ix.qualified().filter(x => c.inn(x.owner) && dashIn(x.at, rdIn(c, a))), why:(x) => `Qualified on ${rdDate(x.on)}`, empty:'No lead qualified in this period'},
  firstCall:{title:(a) => a.ok === '1' ? 'Called in 1 Hour' : a.ok === '0' ? 'Later or Not Yet' : 'First Call', tone:(a) => a.ok === '1' ? 'good' : a.ok === '0' ? 'watch' : 'people', period:true, noun:'lead', cols:'name hours called ownerName source stage created', labels:{hours:'Took'}, sort:'-hours', chips:(a) => a.ok != null ? [{label:a.ok === '1' ? 'In 1 Hour' : 'Later or Not Yet', without:['ok']}] : [],
    rows:(c, a) => c.ix.firstCalls().filter(x => c.inn(x.owner) && dashIn(x.at, rdIn(c, a)) && (a.ok == null || x.ok === (a.ok === '1'))).map(x => ({...x, called:x.called ? 'Called' : 'Not yet'})), why:(x) => x.called === 'Called' ? `First called after ${fmtHours(x.hours)}` : `Not called for ${fmtHours(x.hours)}`, empty:'No new leads in this period'},
  waiting:{title:(a) => a.over ? 'Waiting Over 24 Hours' : 'Clients Waiting', tone:'watch', noun:'client', cols:'name item hours on typeName ownerName stage', labels:{item:'Email', hours:'Waiting', on:'Received'}, sort:'-hours', chips:(a) => a.over ? [{label:'Over 24 Working Hours', without:['over']}] : [],
    rows:(c, a) => c.ix.answers().filter(x => c.inn(x.owner) && x.answered == null && x.stageType === 'open' && (!a.o || x.o === a.o) && (!a.over || x.hours > 24)), why:(x) => `Their email has waited ${fmtHours(x.hours)}`, empty:'Every client has an answer'},
  answered:{title:(a) => a.ok === '1' ? 'Answered in 24 Hours' : a.ok === '0' ? 'Later or Not Yet' : 'Client Emails', tone:(a) => a.ok === '0' ? 'watch' : a.ok === '1' ? 'good' : 'people', noun:'email', cols:'name item on hours typeName ownerName', labels:{item:'Email', hours:'Answered In', on:'Received'}, sort:'-hours',
    chips:(a, c) => [...(a.wk != null ? [{label:Number(a.wk) === 0 ? 'Last 7 Days' : `${rdShortDay(c.ix.today - (Number(a.wk) * 7 + 6) * RDB_DAY)} to ${rdShortDay(c.ix.today - Number(a.wk) * 7 * RDB_DAY)}`, without:['wk']}] : [{label:'Last 12 Weeks'}]), ...(a.ok != null ? [{label:a.ok === '1' ? 'In 24 Hours' : 'Later or Not Yet', without:['ok']}] : [])],
    rows:(c, a) => c.ix.answers().filter(x => { const wk = Math.floor((c.ix.today + RDB_DAY - 1 - x.at) / (7 * RDB_DAY)), ok = x.answered != null && x.hours <= 24; return c.inn(x.owner) && wk >= 0 && wk < 12 && (a.wk == null || wk === Number(a.wk)) && (a.ok == null || ok === (a.ok === '1')) && (x.answered != null || x.stageType === 'open'); }), why:(x) => x.answered != null ? `Answered in ${fmtHours(x.hours)}` : `Not answered for ${fmtHours(x.hours)}`, empty:'No client emails'},
  tasks:{title:(a) => a.all ? 'Open Tasks' : 'Tasks Overdue', tone:(a) => a.all ? 'people' : 'wrong', noun:'task', by:'who', cols:(a) => `item name due ${a.all ? '' : 'late '}whoName taskType typeName`, labels:{item:'Task', name:'Client'}, first:'item', sort:'due', chips:(a) => [...(a.day ? [{label:a.day === 'late' ? 'Late' : rdDate(a.day), without:['day']}] : []), ...(a.o ? [{label:DASH_RECORD_NOUN[a.o], without:['o']}] : [])],
    rows:(c, a) => c.ix.tasks().filter(x => c.inn(x.who) && (a.all || x.past) && (!a.o || x.o === a.o) && (!a.day || (a.day === 'late' ? x.past && x.due !== ymdOf(new Date(c.ix.now)) : x.due === a.day))), why:(x) => `${x.item} · ${x.past ? x.late > 0 ? `${rdDays(x.late)} late` : 'late today' : x.due ? `due ${rdDate(x.due)}` : 'no due date'}`, empty:(a) => a.all ? 'All done' : 'Nothing overdue'},
  noOwner:{title:() => 'No Active Owner', tone:'watch', noun:'record', cols:'name typeName stage ownerName created', sort:'created', chips:(a) => a.o ? [{label:DASH_RECORD_NOUN[a.o], without:['o']}] : [], rows:(c, a) => ['contacts', 'deals', 'customers'].filter(o => !a.o || a.o === o).flatMap(o => rdRecords(c, o)).filter(x => (x.o === 'customers' ? caseIsActive(x.rec) : x.stageType === 'open') && x.ownerOff && !(x.o === 'contacts' && x.rec.contactType === 'Others')), why:(x) => x.rec.owner ? `${x.ownerName} is deactivated` : 'Nobody owns it', empty:'Every open record has an active owner'},
  violations:{title:() => 'Violations Open', tone:'wrong', noun:'violation', cols:'name rule typeName ownerName on', dateLabel:'Since', sort:'on', chips:(a, c) => a.in ? [{label:rdRangeName(c.filter), without:['in']}] : [], rows:(c, a) => c.violations.map(v => { const x = c.ix.anyRec(v.object, v.recordId); return x && {...x, id:`vio_${v.id}`, rule:v.rule, at:v.at, on:ymdOf(new Date(v.at)), violation:v}; }).filter(x => x && c.inn(x.owner) && (!a.in || dashIn(x.at, c.range))), why:(x) => x.rule, empty:'Every rule is met'},
  funnel:{title:(a) => a.stop != null ? ['Never Called', 'Called, Not Reached', 'Reached, No Deal', 'Deal, No Quote'][a.stop] : ['New Leads', 'Leads Called', 'Leads Reached', 'Leads With a Deal', 'Leads With a Quote'][a.step || 0], tone:(a) => a.stop != null ? 'watch' : 'people', noun:'lead', cols:'name reachedStep stage ownerName source country created', sort:'created',
    chips:(a) => [{label:'Created 30 to 90 Days Ago'}, ...(a.stop != null ? [{label:`Stopped at ${RD_FUNNEL[a.stop]}`, without:['stop']}] : a.step > 0 ? [{label:`Got to ${RD_FUNNEL[a.step]}`, without:['step']}] : [])], rows:(c, a) => c.ix.funnel().filter(x => c.inn(x.owner) && (a.stop != null ? x.got === Number(a.stop) : x.got >= Number(a.step || 0))), why:(x) => `Got to ${x.reachedStep} in its first 30 days`, empty:'No leads here'},
  calls:{title:(a) => a.ok ? 'Calls Answered' : 'Calls Made', tone:'people', noun:'call', by:'by', isBy:(x, names) => callIsBy(x.act, names), cols:'name outcome on by ownerName typeName', dateLabel:'Called On', sort:'-on', chips:(a, c) => [...(a.hr != null ? [{label:`At ${rdHour(Number(a.hr))}`, without:['hr']}] : []), ...(a.from ? [] : [{label:a.period ? rdRangeName(c.filter) : 'Last 180 Days'}])],
    rows:(c, a) => { const names = c.ids ? c.ix.users.filter(u => c.ids.has(String(u.id))).map(u => u.name) : null; return c.ix.calls().filter(x => (!names || callIsBy(x.act, names)) && (a.period || a.from ? dashIn(x.at, rdIn(c, a)) : !x.inbound && c.ix.now - x.at < 180 * RDB_DAY) && (a.hr == null || x.hour === Number(a.hr)) && (!a.ok || x.reached)); }, why:(x) => `${x.outcome} · ${rdDate(x.on)}`, empty:'No calls'},
  velocity:{title:(a) => [`Lead to ${dashDeal()}`, `${dashDeal()} to ${rdTypeName('customers')}`, 'Client Response Time', 'Invoice to Cash'][a.k], tone:'people', avg:true, period:true, noun:(a) => ['deal', 'customer', 'reply', 'payment'][a.k], many:(a) => Number(a.k) === 2 ? 'replies' : undefined, cols:'name hours on ownerName stage', labels:{hours:'Took'}, sort:'-hours', rows:(c, a) => rdVelocityRows(c, Number(a.k)).filter(x => c.inn(x.owner) && dashIn(x.at, rdIn(c, a))), why:(x) => `Took ${fmtHours(x.hours)}`, empty:'Nothing to average in this period'},
  goals:{title:() => 'Cash Target', tone:'money', people:true, period:true, noun:'person', many:() => 'people', cols:'name amt target pct teamName', labels:{name:'Name', amt:'Received'}, sort:'pct', money:true, showTeam:true, rows:(c) => { const t = goalTargets(c.settings, GOAL_PERIOD_OF_RANGE[c.rangeId]), range = goalPeriodRange(t.period, new Date(c.ix.now)); return c.ix.users.filter(u => c.inn(u.id) && u.status !== 'Deactivated').map(u => { const v = goalReceived(c.data, range, [String(u.id)]), g = t.userTarget(u.id).value; return {id:`user:${u.id}`, user:u, o:null, name:u.name, owner:u.id, teamName:c.ix.teamOf.get(u.teamId) || 'No team', amt:v, target:g, pct: g ? Math.round(v / g * 100) : null}; }).filter(x => x.target || x.amt); }, empty:'No target set and nothing received'},
  trail:{title:(a) => ['Calls Today', 'Connected Today', 'Qualified Today', 'Quotes Sent Today', 'Deals Won Today'][a.k], tone:(a) => a.k > 3 ? 'good' : 'people', noun:'record', cols:'name item stage ownerName', labels:{item:'What'}, sort:'name', rows:(c, a) => { const me = c.ix.userOf.get([...(c.ids || [])][0]), k = Number(a.k); if(!me) return [];
    if(k < 3) return c.ix.calls().filter(x => x.at >= c.ix.today && callIsBy(x.act, [me.name]) && (k === 0 || (k === 1 ? x.reached : x.outcome === CALL_QUALIFIED_OUTCOME))).map(x => ({...x, item:x.outcome}));
    if(k === 3) return (c.hub.quotes || []).filter(q => (dashTime(q.sentAt) || 0) >= c.ix.today && q.createdBy === me.name).map(q => { const x = c.ix.anyRec(q.object, q.recordId); return x && {...x, id:`quote_${q.id}`, item:`${q.number} · ${q.title || ''}`}; }).filter(Boolean);
    return c.ix.list.deals.filter(x => x.owner === me.id && x.stageType === 'won' && (dashClosedAt('deals', x.rec) || 0) >= c.ix.today).map(x => ({...x, item:rdMoney(rdAmount(x.rec))})); }, why:(x) => x.item, empty:'None yet today'},
};
const RD_QUIET = 7;   // days with nobody in touch before an open deal counts as quiet
const rdAmount = (r) => r.amount == null || r.amount === '' ? 0 : toDefaultCurrency(Number(r.amount) || 0, r.currency || LEGACY_CURRENCY);
const rdMoney = (n) => `${defaultCurrency()} ${rdNum(n)}`;
const rdShortDay = (t) => new Date(t).toLocaleDateString('en-US', {month:'short', day:'numeric'});
const rdHour = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const rdDealRow = (c, x) => { const h = c.ix.heard(x) || x.at || c.ix.now; return {...x, amt:rdAmount(x.rec), quiet:Math.max(0, Math.floor((c.ix.now - h) / RDB_DAY))}; };
// Business Velocity's figures, one row each (companyVelocity's own rules).
function rdVelocityRows(c, k){ const ix = c.ix;
  if(k === 3) return ix.money().pays.filter(x => x.sent != null).map(x => ({...x, hours:Math.max(0, x.at - x.sent) / 36e5}));
  if(k === 1){ const seen = new Map(ix.list.deals.map(d => [String(d.rid), d])); return ix.list.customers.map(x => { const d = (x.rec.dealIds || []).map(id => seen.get(String(id))).find(Boolean), at = dashTime(x.rec.created); return d && d.owner && d.at && at && at >= d.at ? {...x, owner:d.owner, ownerName:d.ownerName, teamId:d.teamId, teamName:d.teamName, at, on:ymdOf(new Date(at)), hours:(at - d.at) / 36e5} : null; }).filter(Boolean); }
  if(k === 0) return ix.list.deals.filter(d => d.owner && d.at).map(d => { const l = ix.anyRec('contacts', personIdOf(d.rec)), t = l && dashTime(l.rec.created); return t == null ? null : {...d, on:d.created, hours:Math.max(0, d.at - t) / 36e5}; }).filter(Boolean);
  return ix.list.deals.filter(d => d.owner).flatMap(d => { let out = null; const rows = []; ix.actsOf(d).forEach(a => { const t = rdAt(a);
    if((emailFromClient(a) || (a.type === 'call' && a.direction === 'inbound')) && out != null && t > out && t - out < 14 * RDB_DAY){ rows.push({...d, id:`rep_${d.rid}_${a.id}`, at:t, on:ymdOf(new Date(t)), hours:(t - out) / 36e5}); out = null; }
    if((a.type === 'email' && a.direction === 'sent' && !emailInternal(a) && !emailMass(a)) || (a.type === 'call' && a.direction === 'outbound')) out = t; }); return rows; }); }

/* A list as a widget or its page reads it: {def, rows, n, v (the number: a count, a sum or an average)}.
   `c`: the level's context (rdContext); `a`: what it's narrowed to, `who` a user's ID, "team:<id>" or
   "none". Kept for as long as the context is. */
const rdOf = (v, ...args) => typeof v === 'function' ? v(...args) : v;
function rdRun(c, q, a = {}){
  const key = q + JSON.stringify(a); if(c.memo.has(key)) return c.memo.get(key);
  const def = RD_LISTS[q]; let rows = def.rows(c, a);
  if(a.who && def.isBy){ const names = c.ix.users.filter(u => a.who.startsWith('team:') ? (u.teamId || '') === a.who.slice(5) : u.id === a.who).map(u => u.name); rows = rows.filter(x => def.isBy(x, names)); }
  else if(a.who) rows = rows.filter(x => { const w = def.by === 'who' ? x.who : def.by === 'by' ? (c.ix.users.find(u => u.name === x.by) || {}).id : x.owner; return a.who === 'none' ? !w : a.who.startsWith('team:') ? ((c.ix.userOf.get(w) || {}).teamId || '') === a.who.slice(5) : String(w) === a.who; });
  const sum = rdOf(def.sum, a), v = sum ? rows.reduce((s, x) => s + (x.amt || 0), 0) : def.avg ? (rows.length ? rows.reduce((s, x) => s + x.hours, 0) / rows.length : null) : def.people ? rows.reduce((s, x) => s + (x.amt || 0), 0) : rows.length;
  const out = {def, rows, n:rows.length, v, sum:!!sum || !!def.people}; c.memo.set(key, out); return out;
}
const rdContext = (base, scope) => { const ids = scope.ids ? new Set(scope.ids.map(String)) : null; return {...base, ...scope, ids, inn:(owner) => !ids || ids.has(String(owner)), memo:new Map(), ix:rdIndex(base.hub)}; };

/* ── The address ── "<list>~<level>~k.v~…" and "~r.<row>" for a glance; "-~<level>~r.<row>" is a
   glance straight from the dashboard. Values are kept as they are, "~" never in one. */
const rdEnc = (v) => String(v).replace(/~/g, '-');
function rdParse(sub){
  if(!sub) return null;
  const [q, level, ...rest] = String(sub).split('~'), a = {}; let row = null, period = null;
  if(q !== '-' && !RD_LISTS[q]) return null;
  if(!DASH_LEVEL_IDS.includes(level)) return null;
  rest.forEach(p => { const i = p.indexOf('.'); if(i < 0) return; const k = p.slice(0, i), v = p.slice(i + 1); if(k === 'r') row = v; else if(k === 'in') period = v; else a[k] = v; });
  return {q: q === '-' ? null : q, level, a, period, row};
}
const rdFormat = (d) => d ? [d.q || '-', d.level, ...(d.period ? [`in.${d.period}`] : []), ...Object.entries(d.a || {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}.${rdEnc(v)}`), ...(d.row ? [`r.${rdEnc(d.row)}`] : [])].join('~') : null;
// The date range in it: a period's name, or two days.
const rdPeriodText = (f) => f.id === 'custom' ? `${f.from}_${f.to}` : f.id;
const rdPeriodFilter = (p, f) => !p ? f : p.includes('_') ? {id:'custom', from:p.split('_')[0], to:p.split('_')[1]} : DASH_PERIODS.some(x => x.id === p) ? {...f, id:p} : f;
const rdRangeName = (f) => f.id === 'custom' ? `${rdDate(f.from)} to ${rdDate(f.to)}` : (DASH_PERIODS.find(p => p.id === f.id) || {}).label || '';

/* What opens a list or a glance, from anywhere on the dashboard (null elsewhere: a widget drawn on
   another page isn't clickable). {open(q, a, level), glance(row, level)} */
const RdDrillCtx = React.createContext(null);
const useDrill = () => React.useContext(RdDrillCtx);
// A clickable thing that isn't a button (a mark in a chart): mouse and keyboard.
const rdTap = (fn, label, tab = true) => fn ? {role:'button', 'aria-label':label, ...(tab ? {tabIndex:0} : {}), onClick:(e) => { e.stopPropagation(); fn(e); }, onKeyDown:(e) => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); e.stopPropagation(); fn(e); } }} : {};

/* ── A list's page ─────────────────────────────────────────────────────────────────────── */
// Each list's search, filters, sort and columns, for as long as the page isn't reloaded — so Back from a record finds it as it was.
const RD_KEPT = {};
function RdWho({run, a, c, byTeam, tone, onPick}){
  const parts = React.useMemo(() => { const m = new Map(), def = run.def;
    run.rows.forEach(x => { const id = def.by === 'who' ? x.who : def.by === 'by' ? (c.ix.users.find(u => u.name === x.by) || {}).id || '' : x.owner, u = c.ix.userOf.get(id), k = byTeam ? (u && u.teamId ? `team:${u.teamId}` : 'none') : id || 'none'; m.set(k, (m.get(k) || 0) + (run.sum ? x.amt || 0 : 1)); });
    return [...m].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]); }, [run, byTeam]);
  if(parts.length < 2) return null;
  const nameOf = (k) => k === 'none' ? (byTeam ? 'No team' : 'No owner') : k.startsWith('team:') ? c.ix.teamOf.get(k.slice(5)) || 'Team' : (c.ix.userOf.get(k) || {}).name || k;
  const shown = parts.slice(0, 8), max = parts[0][1];
  return <div style={{display:'flex', gap:2, padding:'0 24px', overflow:'hidden'}}>
    {shown.map(([k, v], i) => { const on = a.who === k; return (
      <button key={k} type="button" aria-pressed={on} onClick={()=>onPick(on ? null : k)} data-tip={`${nameOf(k)} · ${rdNum(v)}`} className="rd-who"
        style={{flex:`${Math.max(.18, v / max)} 1 0`, minWidth:52, textAlign:'left', padding:'10px 10px 9px', border:'none', borderTop:`6px solid ${tone.shades[Math.min(i, 5)]}`, borderRadius:4, background: on ? T.headerBg : '#fff', opacity: a.who && !on ? .45 : 1, cursor:'pointer', fontFamily:'inherit', overflow:'hidden', whiteSpace:'nowrap'}}>
        <span style={{display:'block', fontFamily:DASH_FIGURE_FONT, fontWeight:700, fontSize:20, lineHeight:1.1, color:T.attioText, fontVariantNumeric:'tabular-nums'}}>{run.sum ? dashShort(v) : rdNum(v)}</span>
        <span style={{display:'block', fontSize:12.5, color:T.attioMuted, overflow:'hidden', textOverflow:'ellipsis'}}>{nameOf(k)}</span>
      </button>); })}
  </div>;
}
const RD_DATE_OPS = ['is', 'isNot', 'isBefore', 'isAfter', 'isBetween'], RD_SELECT_OPS = ['is', 'isNot', 'isAnyOf'];
function RdListPage({drill, c, filter, setFilter, onNarrow, onBack, onGlance, backTo}){
  const {q, a} = drill, def = RD_LISTS[q], whole = rdRun(c, q, {...a, who:undefined}), run = a.who ? rdRun(c, q, a) : whole, tone = RD_TONES[rdOf(def.tone, a)] || RD_TONES.people;
  const keep = `${q}|${a.o || ''}|${drill.level}`, was = RD_KEPT[keep] || {}, keys = rdOf(def.cols, a).split(' ').filter(Boolean);
  const [search, setSearch] = React.useState(was.search || ''), [filters, setFilters] = React.useState(() => was.filters || EMPTY_FILTERS());
  const sort0 = rdOf(def.sort, a), [sort, setSort] = React.useState(() => was.sort || {key:sort0.replace('-', ''), dir:sort0[0] === '-' ? 'desc' : 'asc'});
  const [order, setOrder] = React.useState(was.order || null), [widths, setWidths] = React.useState(was.widths || {});
  RD_KEPT[keep] = {search, filters, sort, order, widths};
  const single = c.ids && c.ids.size === 1, showOwner = !single, one = rdOf(def.noun, a), nounOne = one.replace(/s$/, '') || one, nounMany = rdOf(def.many, a) || `${nounOne}s`;
  const cols = keys.filter(k => k !== 'ownerName' || showOwner).map(k => { const d = RD_COLS[k], label = k === 'name' ? (def.labels || {}).name || (q === 'tasks' ? 'Client' : ['closed', 'open'].includes(q) ? DASH_RECORD_ONE[a.o] : 'Name') : (def.labels || {})[k] || (k === 'on' && def.dateLabel) || d.label;
    return {key:k, label: k === 'amt' || k === 'target' ? `${label} (${defaultCurrency()})` : label, width:d.width, money:['money', 'days', 'hours', 'percent', 'ago'].includes(d.kind), kind:d.kind}; });
  const filterProps = [...cols.filter(x => x.kind && !['percent', 'hours', 'text'].includes(x.kind)).map(x => x.kind === 'date' ? {key:x.key, label:x.label, type:'date', ops:RD_DATE_OPS} : x.kind === 'select' ? {key:x.key, label:x.label, type:'select', ops:RD_SELECT_OPS} : {key:x.key, label:x.label, type:'number'}), ...(showOwner && !def.people && c.ix.teams.length > 1 ? [{key:'teamName', label:'Team', type:'select', ops:RD_SELECT_OPS}] : [])];
  // Only the records the person may view are named; the rest are counted.
  const seen = React.useMemo(() => run.rows.filter(x => !x.o || recordSeen(x.o, x.rid)), [run]), hidden = run.n - seen.length;
  const selectValues = React.useMemo(() => Object.fromEntries(filterProps.filter(p => p.type === 'select').map(p => [p.key, [...new Set(seen.map(x => x[p.key]).filter(Boolean))].sort((x, y) => String(x).localeCompare(String(y)))])), [seen, q]);
  const rows = React.useMemo(() => applyFilters(seen, filters, filterProps), [seen, filters]);
  const colKeys = cols.map(x => x.key), columnOrder = order && order.length === colKeys.length && order.every(k => colKeys.includes(k)) ? order : colKeys;
  const searchKeys = ['name', 'ownerName', 'stage', 'item', 'number', 'whoName', 'rule', 'by', 'outcome'];
  const shown = React.useMemo(() => gridRowsOf(rows, {columnOrder, search, sort, searchKeys, mergedColumns:[]}), [rows, search, sort, columnOrder.join()]);
  const cell = (key, x) => { const v = x[key], k = (RD_COLS[key] || {}).kind;
    if(key === (def.first || 'name')) return <ContactName name={x[key]} onOpen={()=>onGlance(x, shown)} style={{fontSize:'inherit', fontWeight:500}}/>;
    if(key === 'name') return <span>{x.name}</span>;
    if(key === 'stage' && v) return <StageName type={x.stageType}>{v}</StageName>;
    if(key === 'outcomeType' && v) return <StageName type={x.stageType}>{v}</StageName>;
    if(key === 'lateText') return <span style={{color: v === 'Late' ? RD.orangeText : v === 'On time' ? T.attioText : T.attioMuted, fontWeight: v === 'Late' ? 600 : 400}}>{v}</span>;
    if(key === 'ownerName' && x.ownerOff) return <span>{v}{x.rec && x.rec.owner ? <span style={{color:RD.redText, fontSize:12, marginLeft:6}}>Deactivated</span> : null}</span>;
    if(k === 'date') return <span>{v ? rdDate(v) : '—'}</span>;
    if(k === 'money') return <span style={{fontVariantNumeric:'tabular-nums'}}>{v == null ? '—' : rdNum(v)}</span>;
    if(k === 'days') return <span style={{fontVariantNumeric:'tabular-nums'}}>{v == null ? '—' : rdDays(v)}</span>;
    if(k === 'ago') return <span style={{fontVariantNumeric:'tabular-nums'}}>{v == null ? 'Never' : v === 0 ? 'Today' : `${rdDays(v)} ago`}</span>;
    if(k === 'hours') return <span style={{fontVariantNumeric:'tabular-nums'}}>{fmtHours(v)}</span>;
    if(k === 'percent') return <span style={{fontVariantNumeric:'tabular-nums'}}>{v == null ? 'No target' : `${v}%`}</span>;
    return undefined; };
  const schema = {properties:cols, filterProps, selectValues, noun:nounOne, nounPlural:nounMany, searchKeys, selectable:false, boards:false, associated:false, canCreateProperty:false, noActions:true, fillWidth:true, paginate:true, renderCell:cell, emptyTitle:search || countAppliedFilters(filters, filterProps) ? 'Nothing matches' : rdOf(def.empty, a)};
  const rate = a.rate && run.n ? Math.round(run.rows.filter(x => x.stageType === 'won').length / run.n * 100) : null, clients = run.sum && !def.people ? new Set(run.rows.map(x => `${x.o}${x.rid}`)).size : 0;
  const big = a.rate ? (rate == null ? '—' : <CountUp value={rate} suffix="%"/>) : def.avg ? fmtHours(run.v) : <CountUp value={run.v}/>;
  const count = rdPlural(run.n, nounOne, nounMany), sub = [run.sum ? defaultCurrency() : '', a.rate ? `${run.rows.filter(x => x.stageType === 'won').length} won of ${run.n}` : def.avg ? `Average of ${count}` : run.sum ? count : '', clients && clients !== run.n ? rdPlural(clients, 'client') : '', def.period && !a.from ? rdRangeName(filter) : '', c.level === 'personal' ? 'My records' : c.level === 'team' ? c.ix.teamOf.get(c.teamId) || '' : ''].filter(Boolean).join(' · ');
  const chips = [...(def.chips ? def.chips(a, c) : []), ...(a.from ? [{label:a.lab || (a.to && a.to !== a.from ? `${rdDate(a.from)} to ${rdDate(a.to)}` : rdDate(a.from)), without:['from', 'to', 'lab']}] : []), ...(a.who ? [{label:a.who === 'none' ? 'No owner' : a.who.startsWith('team:') ? c.ix.teamOf.get(a.who.slice(5)) : (c.ix.userOf.get(a.who) || {}).name || a.who, without:['who']}] : [])];
  const less = (ks) => onNarrow(Object.fromEntries(Object.entries(a).filter(([k]) => !ks.includes(k))));
  // A row opens its glance wherever it's clicked.
  const rowClick = (e) => { const tr = e.target.closest && e.target.closest('tbody tr'); if(!tr || e.target.closest('button, a, input')) return; const l = tr.querySelector(`.${LINK_CLASS}`); if(l && !l.contains(e.target)) l.click(); };
  return (
    <div className="hof-fade-in" style={{flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', background:'#fff'}}>
      <RecordSchema.Provider value={schema}>
        <div style={{padding:'16px 24px 14px', display:'flex', alignItems:'center', gap:10}}>
          <button type="button" onClick={onBack} data-tip={`Back to ${backTo}`} aria-label={`Back to ${backTo}`} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4, flexShrink:0}}><Icon name="arrowLeft" size={15} color={T.gray600}/></button>
          <span style={{fontFamily:DASH_FIGURE_FONT, fontWeight:700, fontSize:44, lineHeight:1, color: run.n ? tone.text : T.attioFaint, fontVariantNumeric:'tabular-nums', letterSpacing:-1, whiteSpace:'nowrap', marginRight:6}}>{big}</span>
          <div style={{minWidth:0}}>
            <div style={{fontSize:18, fontWeight:600, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{rdOf(def.title, a, c)}</div>
            {sub && <div style={{fontSize:12.5, color:T.attioMuted, marginTop:2}}>{sub}</div>}
          </div>
          <div style={{flex:1}}/>
          <div style={{display:'flex', gap:8, flexWrap:'wrap', justifyContent:'flex-end'}}>
            {chips.map(x => <span key={x.label} style={{display:'inline-flex', alignItems:'center', gap:6, height:28, padding: x.without ? '0 6px 0 10px' : '0 10px', borderRadius:8, background:T.headerBg, fontSize:12.5, fontWeight:500, color:T.gray800, whiteSpace:'nowrap'}}>{x.label}
              {x.without && <button type="button" aria-label={`Remove ${x.label}`} onClick={()=>less(x.without)} style={{border:'none', background:'transparent', padding:3, cursor:'pointer', display:'flex'}}><Icon name="close" size={9} color={T.gray600}/></button>}</span>)}
          </div>
        </div>
        {!def.people && !!whole.n && <RdWho run={whole} a={a} c={c} byTeam={c.level === 'company' && !(a.who && !a.who.startsWith('team:') && a.who !== 'none') && c.ix.teams.length > 1 && !['tasks', 'cases', 'notUpdated', 'waiting', 'answered', 'noOwner', 'violations'].includes(q)} tone={tone} onPick={(k)=>onNarrow({...a, who:k || undefined})}/>}
        <RecordToolbar inset="page" views={[]} oneRow searchInRow searchPlaceholder={`Search ${nounMany.replace(/^./, x => x.toUpperCase())}`} search={search} onSearch={setSearch} filters={filters} setFilters={(f)=>setFilters(typeof f === 'function' ? f(filters) : f)}
          appliedFilterCount={countAppliedFilters(filters, filterProps)} controls={def.period && !a.from ? <DateFilter value={filter} onChange={setFilter}/> : null}/>
      </RecordSchema.Provider>
      <RecordSchema.Provider value={schema}>
        <div className="rd-list" onClick={rowClick} style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
          {seen.length ? <ContactsDataGrid rows={rows} columnOrder={columnOrder} setColumnOrder={(f)=>setOrder(typeof f === 'function' ? f(columnOrder) : f)} columnWidths={widths} setColumnWidths={setWidths} sort={sort} setSort={setSort} search={search}
            frozenLeft={0} frozenRight={0} actionsFrozen={false} rowsPerPage={20} resetKey={JSON.stringify(a) + JSON.stringify(filters)} onOpenContact={(x)=>onGlance(x, shown)}/>
            : <div style={{flex:1, display:'flex', alignItems:'center', justifyContent:'center'}}><EmptyState title={hidden ? 'None you can view' : rdOf(def.empty, a)}/></div>}
        </div>
      </RecordSchema.Provider>
      {hidden > 0 && <div style={{padding:'10px 24px', borderTop:`1px solid ${T.border}`, fontSize:12.5, color:T.attioMuted, display:'flex', alignItems:'center', gap:6}}><Icon name="lock" size={12} color={T.attioMuted}/>{rdNum(hidden)} more you can’t view</div>}
    </div>
  );
}

/* ── The glance ── one record in a side panel, enough to know what it is and why it is here; its
   filled button opens the record's own full page. */
function RdGlance({row, list, c, tone, why, onStep, onClose, onOpen}){
  const hub = useRecordHub(), ix = c.ix, x = ix.byId.get(`${row.o}:${row.rid}`) || row, r = x.rec, o = row.o, at = list.findIndex(z => z.id === row.id), T2 = RD_TONES[tone] || RD_TONES.people;
  const acts = visibleActivities(o, r, ix.actsOf(x)).slice().reverse(), kase = o === 'customers' ? ix.cases().find(z => z.id === x.id) : null, touch = ix.touch(x);
  const tasks = ix.tasks().filter(t => t.o === o && String(t.rid) === String(x.rid) && activityVisible(o, r, t.act)).sort((p, z) => (p.dueAt || Infinity) - (z.dueAt || Infinity));
  // Its plans' money, where the person may see it: paid, owed, late.
  const plans = o && typeof recordPlansOf === 'function' ? recordPlansOf(hub.accounting, o, r, hub.records).filter(s => { const p = ix.anyRec(s.object, s.recordId); return p && paymentTermsCan('view', s.object, p.rec); }) : [], ids = new Set(plans.map(s => s.id));
  const money = plans.length ? plans.reduce((m, s) => { planOwed(s) && livePayments(s).forEach(i => { m.owed += toDefaultCurrency(installmentState(s, i).outstanding, scheduleCurrency(s)); }); (s.installments || []).forEach(i => { m.paid += toDefaultCurrency(installmentState(s, i).received, scheduleCurrency(s)); }); m.paid -= toDefaultCurrency(refundedOf(s), scheduleCurrency(s)); return m; }, {paid:0, owed:0}) : null;
  const late = money ? ix.money().owed.filter(z => ids.has(z.plan.id) && z.late > 0).reduce((s, z) => s + z.amt, 0) : 0;
  const pl = STAGE_PIPELINES.find(p => p.id === r.pipeline), step = myCasesStage(hub, r), chain = ['contacts', 'deals', 'customers'].map(t => ({t, list: t === o ? [r] : seenLinkedOf(o, r, t)}));
  React.useEffect(() => { const key = (e) => { if((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.metaKey || e.ctrlKey || e.altKey) return; const el = e.target; if(el && el.closest && el.closest('input, textarea, select, [contenteditable="true"], [role="menu"], [role="listbox"]')) return;
    const n = list[at + (e.key === 'ArrowDown' ? 1 : -1)]; if(at < 0 || !n) return; e.preventDefault(); onStep(n); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [at, list]);
  const h3 = {fontSize:13, fontWeight:600, color:T.attioText, margin:'20px 0 6px'}, noun = rdTypeName(o), reach = (icon, v, label, fn) => v ? <button type="button" className={LINK_CLASS} onClick={fn} title={label} style={{border:'none', background:'transparent', padding:0, font:'inherit', fontSize:12.5, color:T.attioText, cursor:'pointer', maxWidth:'100%', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', textAlign:'left'}}>{v}</button> : null;
  const seg = kase && kase.steps ? {at:kase.step, of:kase.steps} : step, contact = o === 'contacts' ? r : (ix.anyRec('contacts', personIdOf(r)) || {}).rec || r;
  const stepBtn = (d, label) => { const n = at < 0 ? null : list[at + d]; return <button type="button" aria-label={label} data-tip={n ? label : undefined} disabled={!n} onClick={()=>onStep(n)} style={{border:'none', background:'transparent', width:26, height:26, borderRadius:6, display:'inline-flex', alignItems:'center', justifyContent:'center', cursor: n ? 'pointer' : 'default', opacity: n ? 1 : .35}}><Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={d < 0 ? {transform:'rotate(180deg)'} : undefined}/></button>; };
  return (
    <PageSidePanel title={noun} onClose={onClose} width={PANEL_XS} divided>
      <div key={row.id} className="hof-fade-in" style={{flex:1, minHeight:0, overflowY:'auto', padding:'16px 20px 24px'}}>
        {list.length > 1 && at >= 0 && <div style={{display:'flex', alignItems:'center', gap:4, margin:'-6px 0 10px'}}><span style={{fontSize:12.5, color:T.attioMuted, fontVariantNumeric:'tabular-nums', flex:1}}>{rdNum(at + 1)} of {rdNum(list.length)}</span>{stepBtn(-1, 'Previous')}{stepBtn(1, 'Next')}</div>}
        <div style={{display:'flex', alignItems:'center', gap:12}}>
          <RecordAvatar name={x.name} photo={r.photo} size={44}/>
          <div style={{minWidth:0, flex:1}}>
            <div style={{fontSize:17, fontWeight:600, color:T.attioText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{x.name}</div>
            <div style={{display:'flex', gap:12, minWidth:0, marginTop:2}}>{reach('envelope', r.email, 'Email', ()=>hub.composeEmail({object:o, id:x.rid}))}{reach('call', r.phone, 'Call', ()=>hub.startCall({object:o, id:x.rid}))}</div>
          </div>
        </div>
        {why && <div style={{marginTop:14, padding:'10px 12px', borderRadius:10, fontSize:13, fontWeight:500, background: tone === 'wrong' ? '#FFF0EE' : tone === 'watch' ? RD.orangeZone : tone === 'good' ? '#E9FAF0' : tone === 'money' ? '#EEF3FF' : '#F6F0FE', color: tone === 'people' ? '#5B14AE' : tone === 'money' ? '#1A3AC9' : tone === 'watch' ? '#9A4600' : T2.text}}>{why}{row.item && !String(why).includes(row.item) ? <div style={{fontWeight:400, marginTop:2}}>{row.item}{row.number ? ` · ${row.number}` : ''}</div> : null}</div>}
        {/* Lead → Deal → Customer: the same person's other records, each a glance of its own. */}
        <div style={{display:'flex', gap:6, marginTop:12}}>
          {chain.map(({t, list:l}) => { const me = t === o, y = l[0], name = rdTypeName(t), box = {flex:1, minWidth:0, textAlign:'left', padding:'8px 10px', borderRadius:10, border:`1px solid ${me ? T.black : T.attioLine}`, background: me ? '#fff' : y ? '#fff' : T.headerBg, fontFamily:'inherit'};
            const inner = <><span style={{display:'block', fontSize:12.5, fontWeight:600, color: y ? T.attioText : T.attioFaint}}>{name}{l.length > 1 ? ` (${l.length})` : ''}</span><span style={{display:'block', fontSize:12, color: y ? T.attioMuted : T.attioFaint, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{y ? (ix.anyRec(t, y.id) || {}).stage || '—' : 'Not yet'}</span></>;
            return me || !y ? <div key={t} style={box}>{inner}</div> : <button key={t} type="button" onClick={()=>onStep(ix.anyRec(t, y.id))} style={{...box, cursor:'pointer'}}>{inner}</button>; })}
        </div>
        {seg && seg.of > 1 && <div style={{marginTop:16}}>
          <div style={{display:'flex', justifyContent:'space-between', gap:10, fontSize:12.5, color:T.attioMuted, marginBottom:6}}><span>Step {seg.at} of {seg.of}</span>{kase && <span style={{color: kase.late === 'late' ? RD.orangeText : T.attioMuted, fontWeight: kase.late === 'late' ? 600 : 400}}>{rdDays(kase.inStage)}{kase.limit ? ` of ${kase.limit}` : ''}</span>}</div>
          <div style={{display:'flex', gap:2, height:8}}>{Array.from({length:seg.of}, (_, i) => <span key={i} style={{flex:1, borderRadius:3, background: i < seg.at - 1 ? '#CFA9FB' : i === seg.at - 1 ? (kase && kase.late === 'late' ? RD.orange : RD.violet) : RD.track}}/>)}</div>
        </div>}
        <div style={{marginTop:12}}><PanelFields rows={[['Stage', <StageName type={x.stageType}>{x.stage || '—'}</StageName>], pl && o !== 'contacts' && ['Pipeline', pl.name || pl.label], ['Owner', x.ownerName], ['Last Contact', touch ? `${rdDate(ymdOf(new Date(touch)))}` : 'Never'],
          o === 'deals' && ['Amount', x.rec.amount ? fmtMoney(x.rec.amount, x.rec.currency || LEGACY_CURRENCY) : ''], money && ['Paid', rdMoney(money.paid)], money && ['Outstanding', <span>{rdMoney(money.owed)}{late > 0 && <span style={{color:RD.redText, marginLeft:8}}>{rdMoney(late)} overdue</span>}</span>], ['Source', x.source], ['Created Date', rdDate(x.created)]]}/></div>
        {!!tasks.length && <><div style={h3}>Open Tasks</div>{tasks.slice(0, 3).map(t => <div key={t.id} style={{display:'flex', gap:10, padding:'7px 0', borderBottom:`1px solid ${T.attioLine}`, fontSize:13}}><span style={{flex:1, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', color:T.attioText}}>{t.item}</span><span style={{color: t.past ? T.red : T.attioMuted, whiteSpace:'nowrap'}}>{t.due ? rdDate(t.due) : 'No due date'}</span></div>)}</>}
        {!!acts.length && <><div style={h3}>Latest Activity</div>{acts.slice(0, 5).map(a => <div key={a.id} style={{display:'flex', alignItems:'center', gap:10, padding:'7px 0', borderBottom:`1px solid ${T.attioLine}`, fontSize:12.5}}><span aria-hidden="true" style={{width:7, height:7, borderRadius:9, background:trailDot(a), flexShrink:0}}/><ActivityLead a={a} lead={activityLines(a, contact, 'all').lead} style={{fontSize:12.5, color:T.attioText}}/><span style={{color:T.attioMuted, whiteSpace:'nowrap'}}>{rdShortDay(rdAt(a))}</span></div>)}</>}
      </div>
      <div style={{display:'flex', justifyContent:'flex-end', gap:8, padding:'12px 20px', borderTop:`1px solid ${T.border}`, background:'#fff'}}>
        {row.violation && <StSecondary label="View Violation" onClick={()=>hub.openViolation(row.violation.object, row.violation.id)}/>}
        <StCta label={`Open ${noun}`} onClick={onOpen}/>
      </div>
    </PageSidePanel>
  );
}

Object.assign(window, {RD, RD_TONES, RD_LISTS, RD_FUNNEL, RD_AGES, RD_AGE_LABELS, RD_CASE, rdDate, rdTypeName, rdIndex, rdRun, rdContext, rdParse, rdFormat, rdPeriodText, rdPeriodFilter, rdRangeName, rdNum, rdPlural, rdDays, rdMoney, rdHour, rdShortDay, RdDrillCtx, useDrill, rdTap, RdListPage, RdGlance});
