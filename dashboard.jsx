/* HOF Pulse ERP — CRM Dashboard.

   Levels (2026-11-17) — every KPI and widget is a figure at a level: Personal (the signed-in
   person's own records), Team (their team's) or Company (every record). Which of them a person
   may have, level by level, is a permission (Edit Permissions → Dashboard), carried by their
   Permission Preset. Each is named for its level in full words, with no tag: every record's by its
   plain name (Total Cash Invoiced, Goals), a team's ending in Team (Total Cash Invoiced Team; Team
   Goals, Team Key Indicators), the person's own starting with My (My Cash Invoiced, My Goals, My
   Tasks, My Velocity).
   Dashboard and My Day are two nav items since 2026-11-26, each its own permission (Edit Permissions
   → Dashboard, My Day): DashboardPage `part` 'day' is My Day (myDay.jsx MyDayPage — its KPI cards
   and Personal widgets drawn here). The Analytics page (2026-11-20) is gone.
   Every number opens the list it counts, a row a glance of that record, the glance its full page
   (2026-12-23): the lists and the glance are roleDashboards.jsx; the widgets that draw them and the
   layout each role starts with are roleWidgets.jsx; the page holds where the person is (`sub` in the address).
   Layout — configurable, not a fixed set: each person's own, set in their Layout Settings (which
   KPIs, which widgets, Rearrange) from what their permissions give them:
     Greeting            — the time of day and the signed-in person; under it, Ask Spring (the AI
                           prompt box).
     Controls            — the date filter; the team the Team level reads (only for someone who
                           may have the same figures for the whole company); All KPIs (every KPI
                           and its value, in a side panel, level by level), Layout Settings and the
                           KPIs / Graph switcher.
     KPIs                — one KPI pinned first (half the row, with a picture of its own) and up to four more, from the KPI
                           catalogue (DASH_KPI_DEFS) — or (Graph) a line graph of the three cash KPIs.
     Widgets             — a three-column grid (DashWidgetGrid) of the shown widgets from the widget
                           catalogue (DASH_WIDGET_DEFS), each spanning its width (1, 2 or 3 columns):
                           Key Indicator User (Revenue, Volume, Compliance, Speed — sales
                           professionals ranked — a team's or the company's, never Personal), My
                           Tasks (the person's own only), My Day (myDay.jsx — one sales professional's
                           day: To Contact, Follow-ups, Contacted; it stands in for My Tasks),
                           Business Velocity, Deal Won, Deal
                           Lost, Goals (goals.jsx: the company's with each team's and user's, a
                           team's with its members', or the person's own), Time Clock (the header's
                           own Time Clock as a Personal widget, on the same work session).
     Rearrange           — from Layout Settings: the four KPIs after the pinned one and the widgets
                           drag to reorder (live), and any of the four can be pinned as first; Done
                           saves and the dashboard returns to viewing.
   One date filter (Today / This Week / This Month / Custom range) drives the KPIs, trends and Key
   Indicators.
   The same records give each user's statistics (USER_STATS): their profile panel's figures and
   trends, and workflows' User Properties (all-time).

   Data: the CRM's own records (dashBusinessData) — deals, their contacts and customers, their
   activity, Accounting and the workflow violations; each attributed to the deal's owner. A level
   reads its users' share of it (dashLevelScope); on the dashboard every payment plan counts — a
   figure is given by its level's permission, not by what the person may open record by record.
     Cash Received    payments recorded in Accounting, by payment date.
     Cash Invoiced    payments of signed plans, by the invoice issue date their quote gives them
                      (accounting.jsx planBilled); a part-paid one counts what was received, its
                      balance the rest.
     Forecasted Cash  installments due in the period — expected, paid or not; a frozen plan's
                      aren't. A part-paid installment counts what was paid on it; its balance the rest.
                      Lost and Postponed deals' installments aren't counted (Postponed: an open
                      stage, known by its name).
     Money totals are in the default currency (Settings → Defaults), each amount converted at
     Settings' exchange rates.
     Stage Types      every record's stage has a Stage Type (board.jsx): Open, or closed — Won, Lost,
                      Undecided. Total Open: the records in an Open stage now. Total Closed and its
                      Won / Lost / Undecided: the records that reached a closed stage in the period
                      (deals: Actual Close Date; customers: when they entered the stage; contacts:
                      when the pipeline's property last changed). Contacts count by their first
                      pipeline. Win Rate = Won ÷ Closed. The KPIs are per record type.
     Volume           deals that reached a closed stage in the period; Won and Lost of them.
     Compliance       the open workflow violations, by the owner of the violation's record, when raised.
     Speed            per deal closed in the period: Contact → Deal Closed (ranks; lowest first),
                      Contact → Deal, Contact → Customer (its customer created), Qualified Client →
                      Deal Won (days; deals start in Qualified Client).
     Velocity         deals created (Contact to Deal), customers created from deals (Deal to
                      Customer: deal created → customer created), the client's replies (an email
                      received / call in, after the team's last email / call out — Client Response
                      Time), payments (Invoice to Cash: invoiced → paid). */

const DASH_PERIODS = [{id:'today', label:'Today'}, {id:'week', label:'This Week'}, {id:'month', label:'This Month'}];
const DASH_DAY = 864e5;

// The period's span: today; Monday to Sunday; the calendar month.
function dashPeriodRange(period, now = new Date()){
  const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if(period === 'today') return [d0.getTime(), d0.getTime() + DASH_DAY];
  if(period === 'week'){ const m = new Date(d0); m.setDate(d0.getDate() - ((d0.getDay() + 6) % 7)); return [m.getTime(), m.getTime() + 7 * DASH_DAY]; }
  return [new Date(now.getFullYear(), now.getMonth(), 1).getTime(), new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime()];
}
const dashIn = (t, [a, b]) => t >= a && t < b;

/* ── The CRM's records, as the dashboard reads them ── per sales professional (a deal's owner):
   invoices, installments (due), payments, closed deals, deals created, the client's replies. */
const dashTime = (v) => { if(v == null || v === '') return null; if(typeof v === 'number') return v; const t = new Date(v).getTime(); return isNaN(t) ? null : t; };
const dashDayTime = (ymd, hour) => ymd ? dashTime(`${ymd}T${String(hour).padStart(2, '0')}:00:00`) : null;
// A deal in its pipeline's Postponed stage (an open stage the forecast leaves out).
const dealPostponed = (d) => { const pl = STAGE_PIPELINES.find(p => p.id === d.pipeline), st = pl && pl.stages.find(x => x.id === d.stage); return !!st && /^postponed$/i.test(st.label || ''); };
function dashBusinessData({deals = [], customers = [], contacts = [], accounting = [], invoices = [], activities = {}, users = [], now = new Date()}){
  const people = new Map();
  const person = (ownerId) => {
    if(ownerId == null || ownerId === '') return null;
    if(!people.has(ownerId)){ const u = users.find(x => x.id === ownerId || x.name === ownerId); people.set(ownerId, {id:String(ownerId), name:u ? u.name : String(ownerId), ev:{invoices:[], installments:[], payments:[], closed:[], created:[], responses:[], converted:[]}}); }
    return people.get(ownerId);
  };
  const contactById = new Map(contacts.map(c => [String(c.id), c]));
  const customerOfDeal = new Map(); customers.forEach(c => (c.dealIds || []).forEach(id => customerOfDeal.set(id, c)));
  const ownerOf = new Map([...deals, ...customers, ...contacts].map(r => [String(r.id), r.owner]));
  deals.forEach(d => {
    const p = person(d.owner); if(!p) return;
    const dc = d.createdAt || dashTime(d.created), c = contactById.get(String(personIdOf(d))), cc = c ? dashTime(c.created) : null;
    const days = (a, b) => a != null && b != null ? Math.max(0, (a - b) / DASH_DAY) : null;
    if(dc) p.ev.created.push({at:dc, contactToDeal:days(dc, cc)});
    // The deal's stage type, when it's closed: 'won' | 'lost' | 'undecided'.
    const type = recordStageType('deals', d), outcome = CLOSED_STAGE_TYPES.includes(type) ? type : null;
    if(outcome){
      const at = dashTime(d.actualCloseDate) || d.stageEnteredAt || dc, cust = customerOfDeal.get(d.id);
      p.ev.closed.push({at, outcome, deal:{id:d.id, name:d.name}, contactToDeal:days(dc, cc), contactToClosed:days(at, cc),
        contactToCustomer: cust ? days(dashTime(cust.created), cc) : null, qualifiedToWon: outcome === 'won' ? days(at, dc) : null});
    }
    // The client's replies: an email received or a call in, after the team's last email or call out.
    let lastOut = null;
    [...((activities.deals || {})[d.id] || [])].sort((a, b) => dashTime(a.at) - dashTime(b.at)).forEach(a => {
      const t = dashTime(a.at);
      const out = (a.type === 'email' && a.direction === 'sent' && !emailInternal(a) && !emailMass(a)) || (a.type === 'call' && a.direction === 'outbound');
      const reply = emailFromClient(a) || (a.type === 'call' && a.direction === 'inbound');
      if(reply && lastOut != null && t > lastOut && t - lastOut < 14 * DASH_DAY){ p.ev.responses.push({at:t, hours:(t - lastOut) / 36e5}); lastOut = null; }
      if(out) lastOut = t;
    });
  });
  // Deal to Customer: each customer, from its (first) deal's creation to the customer's — the deal owner's.
  const dealById = new Map(deals.map(d => [d.id, d]));
  customers.forEach(c => {
    const d = (c.dealIds || []).map(id => dealById.get(id)).find(Boolean), p = d && person(d.owner); if(!p) return;
    const dc = d.createdAt || dashTime(d.created), at = dashTime(c.created);
    if(dc != null && at != null && at >= dc) p.ev.converted.push({at, hours:(at - dc) / 36e5});
  });
  // Accounting: each payment billed (accounting.jsx planBilled), due and paid — the record's owner's.
  accounting.forEach(sched => {
    const p = person(ownerOf.get(String(sched.recordId))); if(!p) return;
    // A Lost or Postponed deal's installments aren't expected cash, nor a frozen plan's, nor one whose quote isn't signed: left out of the forecast.
    const deal = sched.object === 'deals' && dealById.get(sched.recordId);
    const forecast = !sched.frozen && planOwed(sched) && ownerOf.has(String(sched.recordId)) && (   // nor a deleted record's (invoices.jsx recordStands)
      !deal || (recordStageType('deals', deal) !== 'lost' && !dealPostponed(deal)));
    // Every amount in the default currency (Settings' exchange rates), so the totals add up.
    const cur = scheduleCurrency(sched), dflt = (n) => toDefaultCurrency(n, cur);
    const billed = new Map(planBilled(sched, ymdOf(now)).map(b => { const at = dashDayTime(b.on, 10); p.ev.invoices.push({at, amount:dflt(b.amount)}); return [b.inst.id, at]; }));
    (sched.installments || []).forEach(i => {
      const due = dashDayTime(i.dueDate, 9), sent = billed.get(i.id) ?? null;
      /* Forecast: an installment whose rest moved to a balance installment counts only what was paid
         on it — the balance carries the rest, by its own date (counted once). */
      const split = (sched.installments || []).some(x => x.parentId === i.id);
      if(forecast && due != null) p.ev.installments.push({amount:dflt(split ? (i.payments || []).reduce((s, pay) => s + (Number(pay.amount) || 0), 0) : i.amount), due});
      (i.payments || []).forEach(pay => { const at = dashDayTime(pay.paidOn, 12); if(at != null) p.ev.payments.push({amount:dflt(Number(pay.amount) || 0), at, sent}); });
    });
    // A refund comes off the cash received on its own day (2026-12-23): goals and commission read the same.
    (sched.refunds || []).forEach(x => { const at = dashDayTime(x.refundedOn, 12); if(at != null) p.ev.payments.push({amount:-dflt(Number(x.amount) || 0), at, sent:null}); });
  });
  return {people:[...people.values()], now:now.getTime()};
}

/* ── Metrics ───────────────────────────────────────────────────────────────────────────── */
const dashSum = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
// The average of the values there are (a deal with no customer has no Contact → Customer).
const dashAvg = (xs, f) => { const v = xs.map(f).filter(x => x != null && !isNaN(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };

function personMetrics(p, range){
  const closed = p.ev.closed.filter(x => dashIn(x.at, range));
  return {
    invoiced: dashSum(p.ev.invoices.filter(x => dashIn(x.at, range)), x => x.amount),
    received: dashSum(p.ev.payments.filter(x => dashIn(x.at, range)), x => x.amount),
    closed: closed.length, closedDeals: closed.map(x => x.deal).filter(Boolean),
    won: closed.filter(x => x.outcome === 'won').length, wonDeals: closed.filter(x => x.outcome === 'won').map(x => x.deal).filter(Boolean),
    lost: closed.filter(x => x.outcome === 'lost').length, lostDeals: closed.filter(x => x.outcome === 'lost').map(x => x.deal).filter(Boolean),
    contactToClosed: dashAvg(closed, x => x.contactToClosed), contactToDeal: dashAvg(closed, x => x.contactToDeal),
    contactToCustomer: dashAvg(closed, x => x.contactToCustomer), qualifiedToWon: dashAvg(closed, x => x.qualifiedToWon),
  };
}
/* ── A user's statistics ── the same records and rules as the dashboard, for one person (the
   owner of the deals, customers and contacts), over any range. One source for the user profile
   panel (its figures and trends) and for workflows' User Properties (all-time). `kind`: 'money'
   (sums, in the default currency), 'count', 'days' / 'hours' (averages — empty when there's nothing to average). */
// The Deal record type as the workspace names it (HOF Partners: Lead).
const dashDeal = () => typeSingular('deals', 'Deal'), dashDeals = () => typePlural('deals', 'Deals');
/* `needs`: a statistic about a record type the workspace may not have (Contacts): shown only where it has it. */
const dashStatShown = (st) => (!st.accounting || accountingViewAny()) && (!st.needs || workspaceHasType(st.needs));
const USER_STATS = [
  {key:'invoiceCash',      label:'Total Invoice Cash',           kind:'money', accounting:true, read:(p, r) => dashSum(p.ev.invoices.filter(x => dashIn(x.at, r)), x => x.amount)},
  {key:'cashReceived',     label:'Total Cash Received',          kind:'money', accounting:true, read:(p, r) => dashSum(p.ev.payments.filter(x => dashIn(x.at, r)), x => x.amount)},
  {key:'cashForecasted',   label:'Total Cash Forecasted',        kind:'money', accounting:true, read:(p, r) => dashSum(p.ev.installments.filter(x => dashIn(x.due, r)), x => x.amount)},
  {key:'dealsCreated',     get label(){ return `Total ${dashDeals()} Created`; }, kind:'count', read:(p, r) => p.ev.created.filter(x => dashIn(x.at, r)).length},
  {key:'dealsClosed',      get label(){ return `${dashDeals()} Closed`; }, kind:'count', read:(p, r) => p.ev.closed.filter(x => dashIn(x.at, r)).length},
  {key:'dealsWon',         get label(){ return `${dashDeal()} Won`; }, kind:'count', read:(p, r) => p.ev.closed.filter(x => x.outcome === 'won' && dashIn(x.at, r)).length},
  {key:'dealsLost',        get label(){ return `${dashDeal()} Lost`; }, kind:'count', read:(p, r) => p.ev.closed.filter(x => x.outcome === 'lost' && dashIn(x.at, r)).length},
  {key:'contactToClosed',  get label(){ return `Lead to ${dashDeal()} Closed`; }, needs:'contacts', kind:'days',  read:(p, r) => dashAvg(p.ev.closed.filter(x => dashIn(x.at, r)), x => x.contactToClosed)},
  {key:'contactToDeal',    get label(){ return `Lead to ${dashDeal()}`; }, needs:'contacts', kind:'days',  read:(p, r) => dashAvg(p.ev.closed.filter(x => dashIn(x.at, r)), x => x.contactToDeal)},
  {key:'contactToCustomer',label:'Lead to Customer', needs:'contacts', kind:'days',  read:(p, r) => dashAvg(p.ev.closed.filter(x => dashIn(x.at, r)), x => x.contactToCustomer)},
  {key:'qualifiedToWon',   get label(){ return `Qualified Client to ${dashDeal()} Won`; }, kind:'days',  read:(p, r) => dashAvg(p.ev.closed.filter(x => dashIn(x.at, r)), x => x.qualifiedToWon)},
  {key:'responseTime',     label:'Client Response Time',         kind:'hours', read:(p, r) => dashAvg(p.ev.responses.filter(x => dashIn(x.at, r)), x => x.hours)},
  {key:'invoiceToCash',    label:'Invoice to Cash',              kind:'hours', accounting:true, read:(p, r) => dashAvg(p.ev.payments.filter(x => x.sent != null && dashIn(x.at, r)), x => Math.max(0, x.at - x.sent) / 36e5)},
];
const userStat = (key) => USER_STATS.find(s => s.key === key) || null;
const USER_STAT_ALL_TIME = [-Infinity, Infinity];
const NO_PERSON = {ev:{invoices:[], installments:[], payments:[], closed:[], created:[], responses:[], converted:[]}};
// The person's events (dashBusinessData) — someone who owns nothing has none.
const userStatPerson = (data, userId) => (data.people || []).find(p => p.id === String(userId)) || NO_PERSON;
const userStatValue = (person, key, range) => { const s = userStat(key); return s ? s.read(person, range) : null; };
const fmtUserStat = (key, v) => { const s = userStat(key); if(!s || v == null) return '—';
  return s.kind === 'money' ? fmtMoney(v) : s.kind === 'count' ? Number(v).toLocaleString('en-US') : s.kind === 'days' ? fmtDays(v) : fmtHours(v); };
/* The dashboard's records from the workflow engine's live view (WF_LIVE), cached while those
   records, payments and activities stay the same — workflows read User Properties often. */
let USER_STATS_CACHE = null;
function liveUserStatsData(){
  const recs = WF_LIVE.records || [], accounting = WF_LIVE.accounting || [], invoices = WF_LIVE.invoices || [], acts = WF_LIVE.acts || {};
  const c = USER_STATS_CACHE;
  if(c && c.recs === recs && c.accounting === accounting && c.invoices === invoices && c.acts === acts) return c.data;
  const of = (o) => recs.filter(r => recordObjectOf(r.id) === o);
  const data = dashBusinessData({deals:of('deals'), customers:of('customers'), contacts:of('contacts'), accounting, invoices, activities:{deals:acts}, users:WF_LIVE.users || []});
  USER_STATS_CACHE = {recs, accounting, invoices, acts, data};
  return data;
}
// A user's statistics, all-time, as numbers (workflows' User Properties).
const userStatsAllTime = (userId) => { const p = userStatPerson(liveUserStatsData(), userId);
  return Object.fromEntries(USER_STATS.map(s => [s.key, s.read(p, USER_STAT_ALL_TIME)])); };

function companyKpis(data, range){
  const all = (k) => data.people.flatMap(p => p.ev[k]);
  return {
    received: dashSum(all('payments').filter(x => dashIn(x.at, range)), x => x.amount),
    invoiced: dashSum(all('invoices').filter(x => dashIn(x.at, range)), x => x.amount),
    forecast: dashSum(all('installments').filter(x => dashIn(x.due, range)), x => x.amount),
  };
}
/* The Stage Type totals of one record type (see the header): open now; closed in the range. */
function dashClosedAt(object, r){
  if(object === 'deals') return dashTime(r.actualCloseDate) || r.stageEnteredAt || dashTime(r.created);
  if(object === 'customers') return r.stageEnteredAt || dashTime(r.created);
  const pl = STAGE_PIPELINES.find(p => p.objectId === 'contacts');
  return (pl && (r.changedAt || {})[pl.propertyKey]) || dashTime(r.created);
}
function stageTotals(records, object, range){
  const k = {open:0, won:0, lost:0, undecided:0};
  (records || []).forEach(r => {
    const t = recordStageType(object, r);
    if(t === 'open') k.open++;
    else if(CLOSED_STAGE_TYPES.includes(t)){ const at = dashClosedAt(object, r); if(at != null && dashIn(at, range)) k[t]++; }
  });
  return {...k, closed:k.won + k.lost + k.undecided};
}
function companyVelocity(data, range){
  const all = (k) => data.people.flatMap(p => p.ev[k]);
  const paid = all('payments').filter(x => x.sent != null && dashIn(x.at, range));
  return {
    contactToDeal: dashAvg(all('created').filter(x => dashIn(x.at, range)), x => x.contactToDeal == null ? null : x.contactToDeal * 24),
    dealToCustomer: dashAvg(all('converted').filter(x => dashIn(x.at, range)), x => x.hours),
    response: dashAvg(all('responses').filter(x => dashIn(x.at, range)), x => x.hours),
    invoiceToCash: dashAvg(paid, x => Math.max(0, x.at - x.sent) / 36e5),
  };
}

/* ── Formatting ─────────────────────────────────────────────────────────────────────────── */
// A duration in hours: minutes under an hour, hours under two days, else days.
const fmtHours = (h) => h == null ? '—' : h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${Math.round(h)} h` : `${(h / 24).toFixed(1)} days`;
const fmtDays = (d) => d == null ? '—' : `${d.toFixed(1)} days`;   // one duration format (as fmtHours past two days)

/* ── Pieces ─────────────────────────────────────────────────────────────────────────────── */
const dashCard = {background:'#fff', border:`1px solid ${T.attioLine}`, borderRadius:12};
const dashTitle = {fontSize:14, fontWeight:600, color:T.attioText};

const DASH_FILTERS = [...DASH_PERIODS, {id:'custom', label:'Custom'}];
// The filter's span: a period, or a custom range (from–to, both days included).
const dashRangeOf = (filter, now) => filter.id === 'custom' && fromYmd(filter.from) && fromYmd(filter.to)
  ? [fromYmd(filter.from).getTime(), fromYmd(filter.to).getTime() + DASH_DAY] : dashPeriodRange(filter.id === 'custom' ? 'month' : filter.id, now);

/* Today / This Week / This Month / Custom — the Form editor's segmented control; Custom shows a
   From – To pair of the CRM's date fields beside it. */
function DateFilter({value, onChange}){
  const seg = (o) => (
    <button key={o.id} type="button" role="radio" aria-checked={value.id === o.id} onClick={()=>onChange({...value, id:o.id})}
      style={{border:'none', cursor:'pointer', padding:'6px 14px', fontSize:12.5, fontWeight:500, fontFamily:'inherit', whiteSpace:'nowrap',
        background: value.id === o.id ? T.black : 'transparent', color: value.id === o.id ? '#fff' : T.gray600}}>{o.label}</button>
  );
  return (
    <div style={{display:'flex', alignItems:'center', gap:10, flexWrap:'wrap'}}>
      <div role="radiogroup" data-hof-seg="" aria-label="Date range" style={{display:'inline-flex', border:`1px solid ${T.borderStrong}`, borderRadius:8, overflow:'hidden', background:'#fff', flexShrink:0}}>
        {DASH_FILTERS.map(seg)}
      </div>
      {value.id === 'custom' && (
        <div style={{display:'flex', alignItems:'center', gap:6}}>
          <div style={{width:140}}><DateField compact value={value.from} ariaLabel="From" placeholder="From" onChange={v=>onChange({...value, from:v})}/></div>
          <span style={{fontSize:12.5, color:T.attioMuted}}>–</span>
          <div style={{width:140}}><DateField compact value={value.to} ariaLabel="To" placeholder="To" onChange={v=>onChange({...value, to:v})}/></div>
        </div>
      )}
    </div>
  );
}

/* ── KPIs ── a catalogue of KPI definitions (DASH_KPI_DEFS); the dashboard shows the ones its
   configuration selects (normalizeDashConfig): one KPI pinned first — the blue card, about twice as wide —
   then up to four more, light grey, all the same height. Each: an icon chip and the label at the
   top, the figure (the Time Clock's Fira Sans Extra Condensed) low in the card with its unit or
   note under it. A new KPI is one more definition: {id, group, label, icon, kind ('money' |
   'count' | 'percent' | 'hours'), read(ctx) → number | null, sub(ctx)?, accounting?}. `ctx`:
   {data, range, records}. The cash KPIs' `accent` draws their line in the Graph view. */
const DASH_KPIS = [
  {key:'invoiced', label:'Total Cash Invoiced',   icon:'quote',    accent:'#3A5BF9', hint:'Payments billed in the period, by invoice issue date'},
  {key:'received', label:'Total Cash Received',   icon:'coins',    accent:'#1C1C1F', hint:'Payments received in the period'},
  {key:'forecast', label:'Total Cash Forecasted', icon:'calendar', accent:'#A6A6AD', hint:'Installments due in the period'},
];
// Win Rate = Won ÷ Closed × 100, whole percent (— when nothing closed).
const dashWinRate = (k) => k.closed ? Math.round(k.won / k.closed * 100) : null;
const DASH_KPI_GROUPS = ['Financial', 'Conversion', 'Record Volume', 'Business Performance'];
const dashStage = (ctx, object) => stageTotals((ctx.records || {})[object], object, ctx.range);
const DASH_RECORD_NOUN = {get contacts(){ return typePlural('contacts', 'Leads'); }, get deals(){ return dashDeals(); }, get customers(){ return typePlural('customers', 'Customers'); }};
const DASH_RECORD_ONE = {contacts:'Lead', deals:'Deal', customers:'Customer'};
const DASH_KPI_DEFS = [
  ...DASH_KPIS.map(k => ({id:k.key, group:'Financial', label:k.label, icon:k.icon, kind:'money', accounting:true, hint:k.hint,
    read:(ctx) => companyKpis(ctx.data, ctx.range)[k.key]})),
  // The Cash Received target for the goal period (Settings → Goals) — the company's, the team's or the person's own, by level — with how much of it is reached.
  {id:'goalCompany', group:'Financial', label:'Company Target', labels:{personal:'My Target', team:'Team Target'}, icon:'target', kind:'money', accounting:true, hint:'The Cash Received target set in Settings → Goals, for its period',
    read:(ctx) => goalKpi(ctx).target, sub:(ctx) => goalKpi(ctx).sub},
  // Per record type, named as the workspace names it (Leads in the Accounting workspace); only types it has (`object`).
  ...['contacts', 'deals', 'customers'].map(o => ({id:`winRate:${o}`, object:o, group:'Conversion', get label(){ return `Total ${typeSingular(o, DASH_RECORD_ONE[o])} Win Rate`; }, icon:'gauge', kind:'percent',
    get hint(){ return `${DASH_RECORD_NOUN[o]} won ÷ ${DASH_RECORD_NOUN[o].toLowerCase()} closed in the period`; }, read:(ctx) => dashWinRate(dashStage(ctx, o)), sub:() => 'Won ÷ Closed'})),
  ...['contacts', 'deals', 'customers'].map(o => ({id:`open:${o}`, object:o, group:'Record Volume', get label(){ return `Total Open ${typePlural(o, DASH_RECORD_NOUN[o])}`; }, icon:o, kind:'count',
    get hint(){ return o === 'customers' ? `${DASH_RECORD_NOUN[o]} in an Open stage whose Status is Active` : `${DASH_RECORD_NOUN[o]} in an Open stage now`; }, read:(ctx) => o === 'customers' && ctx.rd ? rdRun(ctx.rd, 'open', {o}).n : dashStage(ctx, o).open,
    // An open customer is an Active one (myCases.jsx caseIsActive): the others in an open stage are named, not counted.
    sub:(ctx) => { if(o !== 'customers' || !ctx.rd) return 'In an Open stage'; const l = rdRecords(ctx.rd, o).filter(x => x.stageType === 'open' && !caseIsActive(x.rec)), hold = l.filter(x => x.rec.status === 'On Hold').length, none = l.filter(x => !x.rec.status).length;
      return [hold ? `${rdNum(hold)} on hold` : '', none ? `${rdNum(none)} no status` : ''].filter(Boolean).join(' · ') || 'Active'; }})),
  ...['contacts', 'deals', 'customers'].map(o => ({id:`closed:${o}`, object:o, group:'Record Volume', get label(){ return `Total Closed ${typePlural(o, DASH_RECORD_NOUN[o])}`; }, icon:o, kind:'count',
    get hint(){ return `${DASH_RECORD_NOUN[o]} that reached a Won, Lost or Undecided stage in the period`; }, read:(ctx) => dashStage(ctx, o).closed,
    sub:(ctx) => { const k = dashStage(ctx, o); return `W ${k.won} / L ${k.lost} / U ${k.undecided}`; }})),
  {id:'contactToDeal', object:'contacts', group:'Business Performance', get label(){ return `Lead to ${dashDeal()}`; }, icon:'contacts', kind:'hours', get hint(){ return `Business Velocity: average time from lead creation to ${dashDeal().toLowerCase()} creation`; },
    read:(ctx) => companyVelocity(ctx.data, ctx.range).contactToDeal, sub:() => 'Business Velocity'},
  {id:'dealToCustomer', group:'Business Performance', get label(){ return `${dashDeal()} to Customer`; }, icon:'customers', kind:'hours', get hint(){ return `Business Velocity: average time from ${dashDeal().toLowerCase()} creation to its customer being created`; },
    read:(ctx) => companyVelocity(ctx.data, ctx.range).dealToCustomer, sub:() => 'Business Velocity'},
  {id:'response', group:'Business Performance', label:'Client Response Time', icon:'envelope', kind:'hours', hint:'Business Velocity: average time for a client to reply to a call or email',
    read:(ctx) => companyVelocity(ctx.data, ctx.range).response, sub:() => 'Business Velocity'},
  {id:'invoiceToCash', group:'Business Performance', label:'Invoice to Cash', icon:'coins', kind:'hours', accounting:true, hint:'Average time from an installment invoiced to it paid',
    read:(ctx) => companyVelocity(ctx.data, ctx.range).invoiceToCash, sub:() => 'Invoiced to paid'},
];
/* ── Against the period before ── (2026-12-31) a KPI of a period says how it moved: this month against last
   month's same days, this week against last week's, today against yesterday, picked dates against as many
   days before them. Money due (Cash Forecasted) compares the whole of both. What is counted as it stands now
   (open, late, overdue) has no before: nothing is kept of it. */
const DASH_VS_IDS = /^(received|invoiced|forecast|winRate:|closed:|contactToDeal|dealToCustomer|response|invoiceToCash)/;
function dashPrevRange(filter, range, now = Date.now(), whole = false){
  const d0 = new Date(now); d0.setHours(0, 0, 0, 0); const day = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
  const days = Math.round((range[1] - range[0]) / DASH_DAY), gone = whole ? days : Math.max(1, Math.min(days, Math.round((day(d0.getTime(), 1) - range[0]) / DASH_DAY)));
  if(filter && filter.id === 'month'){ const a = new Date(range[0]), from = new Date(a.getFullYear(), a.getMonth() - 1, 1).getTime(); return [from, whole || gone >= days ? range[0] : Math.min(range[0], day(from, gone))]; }
  const from = day(range[0], -days); return [from, day(from, gone)];
}
const DASH_VS_NAMES = {today:'yesterday', week:'last week', month:'last month'};
// `kind`: percent moves by points, the rest by percent. Nothing on both sides: nothing said.
function DashVs({now, was, kind, prev, inline}){
  if(!prev || was == null || now == null || (!now && !was)) return null;
  const name = DASH_VS_NAMES[prev.id] || 'the days before', pts = kind === 'percent', d = pts ? now - was : was ? Math.round((now - was) / Math.abs(was) * 100) : null;
  const span = prev.range[1] - prev.range[0] > DASH_DAY * 1.5 ? `${dashDayName(prev.range[0])} to ${dashDayName(prev.range[1] - 1)}` : dashDayName(prev.range[0]);
  const shown = kind === 'money' ? `${defaultCurrency()} ${Math.round(was).toLocaleString('en-US')}` : pts ? `${was}%` : kind === 'hours' ? fmtHours(was) : Math.round(was).toLocaleString('en-US');
  return <span data-tip={`${span}: ${shown}`} data-dash-vs="" style={{fontSize:12.5, color:'inherit', opacity:.78, whiteSpace:'nowrap', fontVariantNumeric:'tabular-nums', ...(inline ? {} : {display:'block'})}}>
    {d == null ? `None ${name}` : !d ? `Same as ${name}` : `${d > 0 ? '↑' : '↓'} ${Math.abs(d).toLocaleString('en-US')}${pts ? ' points' : '%'} on ${name}`}</span>;
}
const dashDayName = (t) => new Date(t).toLocaleDateString('en-US', {month:'short', day:'numeric'});
// A KPI's own: read again over the period before.
function DashKpiVs({def, ctx, now, inline}){
  const prev = ctx.prev && DASH_VS_IDS.test(def.id) ? def.id === 'forecast' ? ctx.prev.whole : ctx.prev : null; if(!prev) return null;
  return <DashVs now={now} was={def.read({...ctx, range:prev.range, rd:prev.rd})} kind={def.kind} prev={prev} inline={inline}/>;
}
const dashKpiDef = (id) => DASH_KPI_DEFS.find(k => k.id === id) || null;
// What the viewer may see: accounting KPIs need View Payment Terms.
// The cash graph: only for someone who may have one of its lines at some level.
const dashGraphCan = () => accountingViewAny() && DASH_KPIS.some(k => DASH_LEVELS_WIDE.some(l => dashboardCan(l, k.key)));
const dashKpiVisible = (k) => !!k && (!k.accounting || accountingViewAny()) && (!k.object || !Object.keys(OBJECT_NAMES).length || k.object in OBJECT_NAMES);
const DASH_KPI_MAX_OTHERS = 4;
// The workspace has the KPI's record type (HOF Partners has no Contacts).
const dashKpiHere = (k) => !k.object || !Object.keys(OBJECT_NAMES).length || k.object in OBJECT_NAMES;
/* A KPI's or widget's name at a level, in full words (2026-11-17 — no tag beside it): every
   record's is its plain name; a team's ends in "Team"; the person's own starts with "My" (without
   "Total"). A definition's `labels` name a level otherwise (Team Goals, My Velocity). */
const dashLabel = (def, level) => (def.labels && def.labels[level]) || (level === 'team' ? `${def.label} Team` : level === 'personal' ? `My ${String(def.label).replace(/^Total /, '')}` : def.label);

/* ── Levels ── (2026-11-17) every KPI and widget is a figure at a level — whose records it reads:
     Personal   the signed-in person's own records;
     Team       their team's (someone who may have the same figures for the whole company picks the team);
     Company    every record.
   Who may have which, at which level, is a permission (Edit Permissions → Dashboard; usersTeams.jsx
   dashboardCan), carried by the Permission Presets. A dashboard's entry — a slot — is
   "<level>/<id>"; entries saved before levels are the Company's (Total Tasks was always the
   person's own: Personal). A definition's `levels` are the ones it's offered at (all three unless
   given). With no signed-in user (nothing registered) every level reads everything. */
const DASH_LEVELS = [{id:'personal', label:'Personal'}, {id:'team', label:'Team'}, {id:'company', label:'Company'}];
const DASH_LEVEL_IDS = DASH_LEVELS.map(l => l.id);
const DASH_LEVELS_WIDE = ['company', 'team', 'personal'];   // widest first
const dashLevelLabel = (id) => (DASH_LEVELS.find(l => l.id === id) || {}).label || '';
const dashSlot = (level, id) => `${level}/${id}`;
const dashSlotOf = (key) => { const k = String(key || ''), i = k.indexOf('/');
  return i > 0 && DASH_LEVEL_IDS.includes(k.slice(0, i)) ? {level:k.slice(0, i), id:k.slice(i + 1)} : {level: k === 'tasks' ? 'personal' : 'company', id:k}; };
const dashSlotKey = (key) => { const sl = dashSlotOf(key); return dashSlot(sl.level, sl.id); };
const dashLevelsOf = (def) => (def && def.levels) || DASH_LEVEL_IDS;
// A level's part of the page's context: its users' people, records and deals. `teamId`: the team picked, else the person's own.
function dashLevelScope({data, records, deals, users}, level, teamId){
  const me = accessUser(), tid = level === 'team' && me ? (teamId || me.teamId || null) : null;
  const ids = level === 'company' || !me ? null : level === 'personal' || !tid ? [me.id] : (users || []).filter(u => u.teamId === tid).map(u => u.id);
  const scope = {level, userId: me ? me.id : null, teamId:tid, ids};
  if(!ids) return {...scope, data, records, deals};
  const set = new Set(ids.map(String)), own = (owner) => set.has(String(userIdOf(owner, users) || owner));
  return {...scope, data:{...data, people:data.people.filter(p => own(p.id))}, deals:(deals || []).filter(d => own(d.owner)),
    records:Object.fromEntries(Object.entries(records || {}).map(([o, rs]) => [o, (rs || []).filter(r => own(r.owner))]))};
}
// A KPI or widget may be had at a level: it's offered there and the permission is on (`can` — the person's own, or a preset's).
const dashAllowed = (def, level, can = dashboardCan) => !!def && dashLevelsOf(def).includes(level) && can(level, def.id);
const DASH_FIGURE_FONT = "'Fira Sans Extra Condensed', 'DM Sans', sans-serif";
const DASH_BLUE = '#3A5BF9';
// The white KPI cards' icon: soft blue, the mark in a deeper one (2026-12-23; it was white on solid blue, on grey cards).
const DASH_ICON_SOFT = ['#E9F0FE', '#2E57B8'];
/* A KPI figure counting up from zero to its value — on load and whenever the range changes
   (`replay`). Quick and eased (ease-out, ~0.7s); every frame is a whole number in the figure's own
   format, so separators never jump. Reduced motion: the value at once. */
/* Motion (2026-12-04): 400 ms; a figure that changes (the date filter) counts from what it showed
   to its new value, not from 0 — from 0 only as the card first appears. */
function CountUp({value, replay, suffix = '', duration = 400}){
  const [v, setV] = React.useState(0);
  const cur = React.useRef(0);
  React.useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const to = value || 0, from = cur.current;
    if(reduce || from === to){ cur.current = to; setV(to); return; }
    // A ~60fps timer, not requestAnimationFrame — that pauses in background tabs and some frames,
    // which would leave the figure part-way; the timer always lands on the value.
    const t0 = performance.now();
    let timer;
    const step = () => { const p = Math.min(1, (performance.now() - t0) / duration), x = from + (to - from) * (1 - Math.pow(1 - p, 3)); cur.current = x; setV(x); if(p < 1) timer = setTimeout(step, 16); };
    timer = setTimeout(step, 16);
    return () => clearTimeout(timer);
  }, [value, replay]);
  return <>{formatAmount(Math.round(v))}{suffix}</>;
}

/* Live drag-to-reorder (Rearrange). While an item is dragged, the list already shows where it
   would land: the others slide aside (animated — FLIP on their layout positions) and the dragged one
   sits faded in its new place. Dropping keeps that order (onCommit(ids)); a drag that ends anywhere
   else puts it back. An item just swapped with isn't swapped back until the pointer has left it,
   so items of different sizes don't flicker. `box`: the container's ref (it's the items'
   positioned parent); `register(id)`: each item's ref; `itemProps(id)` / `containerProps`: the
   drag handlers. */
function useLiveReorder(ids, onCommit){
  const [preview, setPreview] = React.useState(null);   // the order while dragging
  const [dragging, setDragging] = React.useState(null);
  const box = React.useRef(null), nodes = React.useRef({}), last = React.useRef({});
  const swapped = React.useRef(null), dropped = React.useRef(false);
  const order = preview || ids;
  React.useLayoutEffect(() => {
    const next = {};
    Object.entries(nodes.current).forEach(([id, el]) => {
      if(!el || !el.isConnected) return;
      next[id] = {x:el.offsetLeft, y:el.offsetTop};
      const p = last.current[id];
      // Only a drag animates; anything else (a widget growing) just lands.
      if(dragging && p && (p.x !== next[id].x || p.y !== next[id].y)){
        el.style.transition = 'none';
        el.style.transform = `translate(${p.x - next[id].x}px, ${p.y - next[id].y}px)`;
        requestAnimationFrame(() => { el.style.transition = 'transform 220ms cubic-bezier(.2,.8,.2,1)'; el.style.transform = ''; });
      }
    });
    last.current = next;
  });
  const end = () => { if(dropped.current && preview) onCommit(preview); dropped.current = false; swapped.current = null; setPreview(null); setDragging(null); };
  return {
    order, dragging, box,
    register:(id) => (el) => { nodes.current[id] = el; },
    itemProps:(id) => ({
      draggable:true,
      onDragStart:(e) => {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', id); } catch(_){}
        dropped.current = false; swapped.current = null;
        // After the browser has taken the drag image, so the faded look isn't in it.
        setTimeout(() => { setDragging(id); setPreview(ids); }, 0);
      },
      onDragOver:(e) => {
        if(!dragging) return;
        e.preventDefault(); e.dataTransfer.dropEffect = 'move';
        if(id === dragging){ swapped.current = null; return; }
        if(id === swapped.current) return;
        swapped.current = id;
        setPreview(o => { const cur = o || ids; return moveItem(cur, cur.indexOf(dragging), cur.indexOf(id)); });
      },
      onDrop:(e) => { e.preventDefault(); dropped.current = true; },
      onDragEnd:end,
    }),
    containerProps:{onDragOver:(e) => { if(dragging) e.preventDefault(); }, onDrop:(e) => { e.preventDefault(); dropped.current = true; }},
  };
}

/* The KPI row (`items`: the slots shown, each with its level's context): the KPI pinned first — half the
   row, flat blue for money or violet for people, with a picture of its own (roleWidgets.jsx rdHeroParts) —,
   then the others two by two, pastel. A number opens the list it counts (roleDashboards.jsx; 2026-12-23). While rearranging
   (`arrange`), the pinned card stays as it is — it can't move and nothing changes on it — and the
   other four drag among themselves (live, useLiveReorder); each has Pin as first. */
function DashKpiRow({items, replay, arrange}){
  const pinned = items[0], others = items.slice(1);
  const live = useLiveReorder(others.map(x => x.key), (next) => arrange && arrange.onReorder(next));
  const byId = Object.fromEntries(others.map(x => [x.key, x]));
  const drill = useDrill(), [box, first] = useRdFirst();
  // `x`: a slot — {key, def, ctx (its level's)}.
  const card = (x, hero, props = {}, at = 0, span = 1) => {
    const t = x.def, ctx = x.ctx;
    const ink = hero ? '#fff' : '#111113', v = t.read(ctx), movable = arrange && !hero, dragged = live.dragging === x.key;
    // Blue for money, violet for people — flat; what the number opens (roleDashboards.jsx), and the first card's own picture (roleWidgets.jsx).
    const money = t.kind === 'money', bg = hero ? RD_HERO_BG(t.id, t.kind, ctx.rd) : money ? RD.bluePale : RD.violetPale;
    const goes = drill && !arrange ? rdKpiList(t.id) : null, open = goes ? () => drill.open(goes[0], goes[1], ctx.level) : null, parts = hero && !arrange && ctx.rd ? rdHeroParts(t.id, ctx.rd, drill) : {};
    const figure = <span style={{fontFamily:DASH_FIGURE_FONT, fontWeight:700, fontSize: LOOK_ON ? (hero ? (t.kind === 'hours' ? 42 : 48) : t.kind === 'hours' ? 28 : 34) : hero ? (t.kind === 'hours' ? 56 : 64) : t.kind === 'hours' ? 34 : 42, lineHeight:.95, color:ink, fontVariantNumeric:'tabular-nums', letterSpacing: hero ? -1.5 : -1, whiteSpace:'nowrap'}}>
      {v == null ? '—' : t.kind === 'hours' ? fmtHours(v) : <CountUp value={v || 0} replay={replay} suffix={t.kind === 'percent' ? '%' : ''}/>}</span>;
    const sub = t.sub ? t.sub(ctx) : money ? defaultCurrency() : '';
    return (
      <div key={x.key} title={drill ? undefined : t.hint} {...props} {...(!hero && open ? rdTap(open, dashLabel(t, ctx.level)) : {})} className={`rd-tile ${hero ? 'rd-hero' : open ? 'rd-lift' : ''}`}
        style={{gridColumn:`span ${span}`, minWidth:0, minHeight: LOOK_ON ? (hero ? 226 : 106) : hero ? 300 : 140, borderRadius: LOOK_ON ? 18 : 22,
        background: bg, border:'1px solid transparent', padding: hero ? '20px 24px 22px' : '18px 20px 20px',
        display:'flex', flexDirection:'column', color:ink,
        cursor: movable ? 'grab' : !hero && open ? 'pointer' : 'default', opacity: dragged ? .4 : 1,
        outline: movable ? `2px dashed ${dragged ? T.attioBlue : T.borderStrong}` : 'none', outlineOffset: movable ? -6 : 0}}>
        <span data-tip={drill ? t.hint : undefined} style={{display:'flex', alignItems:'flex-start', gap:8, fontSize: hero ? 14 : 13, fontWeight:500, color:ink, minWidth:0, lineHeight:'20px', paddingRight: !hero && open ? 18 : 0}}>
          {/* A label that doesn't fit wraps between words. */}
          <span style={{minWidth:0, overflowWrap:'normal', hyphens:'manual', flex:1}}>{dashLabel(t, ctx.level)}</span>
          {parts.right}
          {movable && <Icon name="dragHandle" size={14} color={T.gray400}/>}
        </span>
        {!hero && open && <RdArrow/>}
        {movable && (
          <button type="button" onClick={()=>arrange.onPin(x.key)}
            style={{alignSelf:'flex-start', marginTop:10, border:`1px solid ${T.borderStrong}`, background:'#fff', borderRadius:8, padding:'5px 10px', fontSize:12, fontFamily:'inherit', color:T.attioText, cursor:'pointer'}}>
            Pin as first
          </button>
        )}
        {hero ? <>
          <div style={{display:'flex', alignItems:'baseline', gap:10, flexWrap:'wrap', margin:'10px 0 16px', fontSize:14, ...(parts.body ? {} : {marginTop:'auto', marginBottom:0})}}>
            {open ? <button type="button" className="rd-text" onClick={open} aria-label={dashLabel(t, ctx.level)}>{figure}</button> : figure}
            {parts.unit !== undefined ? parts.unit : <span>{sub}</span>}
            <DashKpiVs def={t} ctx={ctx} now={v} inline/>
          </div>
          {parts.body && <div style={{marginTop:'auto', display:'flex', flexDirection:'column', minWidth:0}}>{parts.body}</div>}
        </> : <div style={{marginTop:'auto', paddingTop:16, display:'flex', alignItems:'baseline', gap:8, minWidth:0}}>
          {figure}<span style={{fontSize:12.5, color:'#4B4D58', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{sub}</span>
        </div>}
        {!hero && <div style={{color:'#4B4D58', marginTop:4}}><DashKpiVs def={t} ctx={ctx} now={v}/></div>}
      </div>
    );
  };
  // The first card half the row; the others two by two beside it (one or two of them: one column; with three, the last is wide).
  const rest = live.order.map(id => byId[id]).filter(Boolean), two = rest.length > 2;
  return (
    <div ref={(el) => { live.box.current = el; box.current = el; }} className={first} {...(arrange ? live.containerProps : {})} style={{position:'relative', display:'grid', gridTemplateColumns: rest.length ? 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))' : '1fr', gap:14}}>
      {pinned && card(pinned, true)}
      {!!rest.length && <div style={{display:'grid', gridTemplateColumns: two ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)', gap:14}}>
        {rest.map((x, i) => card(x, false, {ref:live.register(x.key), ...(arrange ? live.itemProps(x.key) : {})}, i, two && rest.length % 2 && i === rest.length - 1 ? 2 : 1))}</div>}
    </div>
  );
}

/* Ask Spring — the ERP home's prompt box, as the dashboard's entry point to Spring (the AI
   assistant): Spring's mark, a growing text area, and three controls — Attach, Voice, Send
   (spring.jsx SpringControls; Auto and / were taken off, 2026-11-24). Enter sends, Shift+Enter
   breaks the line. `onAsk(text, files)`: the dashboard and Workflows open Spring full screen with
   it (spring.jsx openSpring); Reports looks for the closest report. */
// `placeholder`: what it asks for elsewhere (Reports: "Ask Spring to generate reports").
function SpringAsk({onAsk, placeholder = SPRING_HELLO}){
  const [text, setText] = React.useState('');
  const [files, setFiles] = React.useState([]);
  const ref = React.useRef(null);
  const voice = useSpringVoice(ref, (said) => setText(t => springAppend(t, said)));
  React.useEffect(() => { const el = ref.current; if(el){ el.style.height = 'auto'; el.style.height = Math.min(160, el.scrollHeight) + 'px'; } }, [text]);
  const ready = !!text.trim() || files.length > 0;
  const send = () => { if(!ready) return; onAsk(text.trim(), files); setText(''); setFiles([]); };
  return (
    <div onClick={()=>ref.current && ref.current.focus()} data-no-dictation="1" className="hof-ask" style={{background:'#fff', borderRadius:18, border:`1px solid ${T.borderStrong}`,
      boxShadow:'0 2px 10px rgba(16,24,40,.04)', padding: LOOK_ON ? '14px 14px 10px 16px' : '18px 20px 12px', cursor:'text'}}>
      <div style={{display:'flex', alignItems:'flex-start', gap:12}}>
        <span style={{display:'flex', flexShrink:0, paddingTop:10}}><SpringMark w={22}/></span>
        <textarea ref={ref} rows={2} value={text} onChange={e=>setText(e.target.value)}
          onKeyDown={e=>{ if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); send(); } }}
          placeholder={placeholder} aria-label="Ask Spring"
          style={{flex:1, minWidth:0, border:'none', outline:'none', resize:'none', background:'transparent', fontFamily:'inherit', fontSize:15, lineHeight:1.55, color:T.attioText, padding:'4px 0', minHeight:52}}/>
      </div>
      <div style={LOOK_ON ? {marginTop:2} : {paddingTop:10, marginTop:8, borderTop:`1px solid ${T.border}`}}>
        <SpringControls blue voice={voice} files={files} setFiles={setFiles} ready={ready} onSend={send}/>
      </div>
    </div>
  );
}

SpringAsk.hofKeepSize = true;   // the compact look (look.jsx) leaves Spring's box its size

/* KPIs / Graph — the view switcher (top right): icon segments, the active one filled. */
function DashViewSwitch({value, onChange}){
  const opts = [{id:'kpis', icon:'dashboard', label:'KPIs'}, {id:'graph', icon:'analytical', label:'Graph'}];
  const row = React.useRef(null);
  usePillSlide(row, value);   // the selected segment's ground glides (motion.jsx)
  return (
    <div ref={row} role="radiogroup" data-hof-seg="" aria-label="Dashboard view" style={{display:'inline-flex', border:`1px solid ${T.borderStrong}`, borderRadius:8, overflow:'hidden', background:'#fff', flexShrink:0}}>
      {opts.map(o => {
        const on = value === o.id;
        return (
          <button key={o.id} type="button" role="radio" aria-checked={on} aria-label={o.label} title={o.label} onClick={()=>onChange(o.id)}
            style={{width:36, height:32, border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', background: on ? T.black : 'transparent'}}>
            <Icon name={o.icon} size={14} color={on ? '#fff' : T.gray600}/>
          </button>
        );
      })}
    </div>
  );
}

/* View Trends: the three KPIs over the selected range as lines — by hour for a single day, by
   day up to two months, else by week. Hover reads a point's three values. */
// The range in steps — hours for a day, days up to two months, else weeks: [{at, end}], and the step.
function dashBuckets(range){
  const [a, b] = range, span = b - a;
  const step = span <= DASH_DAY ? 36e5 : span <= 62 * DASH_DAY ? DASH_DAY : 7 * DASH_DAY;
  const n = Math.max(1, Math.ceil(span / step));
  return {step, buckets:Array.from({length:n}, (_, i) => ({at:a + i * step, end:Math.min(b, a + (i + 1) * step)}))};
}
function dashTrendSeries(data, range){
  const [a, b] = range, {step, buckets:steps} = dashBuckets(range), n = steps.length;
  const buckets = steps.map(x => ({at:x.at, received:0, invoiced:0, forecast:0}));
  const put = (t, key, amount) => { if(t >= a && t < b) buckets[Math.min(n - 1, Math.floor((t - a) / step))][key] += amount; };
  data.people.forEach(p => {
    p.ev.invoices.forEach(x => put(x.at, 'invoiced', x.amount));
    p.ev.installments.forEach(x => put(x.due, 'forecast', x.amount));
    p.ev.payments.forEach(x => put(x.at, 'received', x.amount));
  });
  return {buckets, step};
}
const dashNiceMax = (v, empty = 1000) => { if(v <= 0) return empty; const p = Math.pow(10, Math.floor(Math.log10(v))); return [1, 2, 2.5, 5, 10].map(m => m * p).find(m => m >= v); };
const dashShort = (n) => n < 0 ? `−${dashShort(-n)}` : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(Math.round(n));
/* `level`: the dashboard level drawn — only the cash lines whose KPI the person may have there
   (Edit Permissions → Dashboard) are drawn (2026-12-01, the audit: all three always were). */
function TrendChart({data, range, level}){
  const {buckets, step} = dashTrendSeries(data, range);
  const lines = level ? DASH_KPIS.filter(k => { const d = DASH_KPI_DEFS.find(x => x.id === k.key); return !d || dashAllowed(d, level, dashboardCan); }) : DASH_KPIS;
  if(!lines.length) return null;
  return (
    <div style={{...dashCard, borderRadius:22, padding:'20px 24px 16px'}}>
      <div style={{display:'flex', alignItems:'center', gap:18, flexWrap:'wrap', marginBottom:12}}>
        {lines.map(k => (
          <span key={k.key} style={{display:'flex', alignItems:'center', gap:8, fontSize:12.5, color:T.gray800}}>
            <span style={{width:10, height:10, borderRadius:3, background:k.accent}}/>{k.label}
          </span>
        ))}
      </div>
      <LineTrend buckets={buckets} step={step} lines={lines} fmt={formatAmount} ariaLabel="Cash trends"/>
    </div>
  );
}
/* The line graph itself (the dashboard's Graph view, and a user's statistic over time): `lines`
   [{key, label, accent}] read from each bucket; `fmt` formats a value in the tooltip; `axis` the
   axis labels (short amounts by default). An empty value (nothing to average) breaks the line. */
function LineTrend({buckets, step, lines, fmt, axis = dashShort, empty = 1000, height = 260, ariaLabel}){
  const ref = React.useRef(null);
  const [w, setW] = React.useState(800);
  const [hover, setHover] = React.useState(null);
  React.useEffect(() => { const el = ref.current; if(!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect(); }, []);
  const H = height, L = 48, R = 12, Tp = 12, B = 28, iw = Math.max(10, w - L - R), ih = H - Tp - B;
  const values = buckets.flatMap(x => lines.map(k => x[k.key] || 0)), max = dashNiceMax(Math.max(0, ...values), empty);
  // Below zero only where more was refunded than received.
  const lowest = Math.min(0, ...values), low = lowest < 0 ? -dashNiceMax(-lowest, empty) : 0;
  const x = (i) => L + (buckets.length === 1 ? iw / 2 : i * iw / (buckets.length - 1)), y = (v) => Tp + (max - v) / (max - low) * ih;
  const label = (t) => { const d = new Date(t); return step < DASH_DAY ? `${zonedParts(d).h}:00` : `${DATE_MONTHS[d.getMonth()]} ${d.getDate()}`; };
  const every = Math.max(1, Math.ceil(buckets.length / 8));
  const onMove = (e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round((e.clientX - r.left - L) / (iw / Math.max(1, buckets.length - 1))); setHover(Math.max(0, Math.min(buckets.length - 1, i))); };
  // Each line in runs of the buckets that have a value.
  const runs = (k) => buckets.reduce((acc, bk, i) => { if(bk[k.key] == null){ acc.push([]); return acc; } acc[acc.length - 1].push(`${x(i)},${y(bk[k.key])}`); return acc; }, [[]]).filter(r => r.length);
  return (
      <div ref={ref} style={{position:'relative'}}>
        <svg width={w} height={H} onMouseMove={onMove} onMouseLeave={()=>setHover(null)} style={{display:'block'}} role="img" aria-label={ariaLabel}>
          {[...(low < 0 ? [low] : []), ...[0, .25, .5, .75, 1].map(f => max * f)].map(v => (
            <g key={v}>
              <line x1={L} x2={L + iw} y1={y(v)} y2={y(v)} stroke={T.attioLine}/>
              <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill={T.attioMuted}>{axis(v)}</text>
            </g>
          ))}
          {buckets.map((bk, i) => i % every === 0 && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill={T.attioMuted}>{label(bk.at)}</text>)}
          {lines.map(k => runs(k).map((pts, j) => pts.length === 1
            ? <circle key={`${k.key}-${j}`} cx={pts[0].split(',')[0]} cy={pts[0].split(',')[1]} r="2.5" fill={k.accent}/>
            : <polyline key={`${k.key}-${j}`} fill="none" stroke={k.accent} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" points={pts.join(' ')}/>))}
          {hover != null && <line x1={x(hover)} x2={x(hover)} y1={Tp} y2={Tp + ih} stroke={T.borderStrong} strokeDasharray="3 3"/>}
          {hover != null && lines.filter(k => buckets[hover][k.key] != null).map(k => <circle key={k.key} cx={x(hover)} cy={y(buckets[hover][k.key])} r="3.5" fill="#fff" stroke={k.accent} strokeWidth="2"/>)}
        </svg>
        {hover != null && (
          <div style={{position:'absolute', top:4, left:Math.max(0, Math.min(x(hover) + 12, w - 220)), width:208, background:'#fff', border:`1px solid ${T.border}`, borderRadius:10,
            boxShadow:'0 4px 16px rgba(16,24,40,.12)', padding:'10px 12px', pointerEvents:'none', display:'flex', flexDirection:'column', gap:6}}>
            <span style={{fontSize:12, fontWeight:600, color:T.attioText}}>{label(buckets[hover].at)}{step === 7 * DASH_DAY ? ' (week)' : ''}</span>
            {lines.map(k => (
              <span key={k.key} style={{display:'flex', alignItems:'center', gap:8, fontSize:12}}>
                <span style={{width:8, height:8, borderRadius:2, background:k.accent}}/><span style={{flex:1, color:T.attioMuted}}>{k.label}</span>
                <span style={{color:T.attioText, fontVariantNumeric:'tabular-nums'}}>{buckets[hover][k.key] == null ? '—' : fmt(buckets[hover][k.key])}</span>
              </span>
            ))}
          </div>
        )}
      </div>
  );
}

/* Key Indicators tabs: the columns and how the ranking reads. `best`: which end is first
   ('high' = most first, 'low' = least first). Rows without a value (no closed deals) sit last. */
const FAME_TABS = [
  {id:'revenue', label:'Revenue', rankBy:'invoiced', best:'high', columns:[
    {key:'invoiced', label:'Total Cash Invoiced', fmt:fmtMoney}, {key:'received', label:'Total Cash Received', fmt:fmtMoney}]},
  // Volume: deals closed (reached an outcome), and of them Won and Lost — each count opens its deals; any column sorts.
  {id:'volume', label:'Volume', rankBy:'closed', best:'high', columns:[
    {key:'closed', get label(){ return `${dashDeals()} Closed`; }, fmt:(n)=>String(n), render:(r, ctx) => <DealCountMenu deals={r.closedDeals} count={r.closed} onOpen={ctx.openDeal}/>},
    {key:'won', get label(){ return `${dashDeal()} Won`; }, fmt:(n)=>String(n), render:(r, ctx) => <DealCountMenu deals={r.wonDeals} count={r.won} onOpen={ctx.openDeal}/>},
    {key:'lost', get label(){ return `${dashDeal()} Lost`; }, fmt:(n)=>String(n), render:(r, ctx) => <DealCountMenu deals={r.lostDeals} count={r.lost} onOpen={ctx.openDeal}/>}]},
  {id:'compliance', label:'Compliance', rankBy:'violations', best:'low', columns:[{key:'violations', label:'Violations', fmt:(n)=>String(n),
    render:(r, ctx) => <ViolationsValue list={r.violationList} onOpen={ctx.openViolation}/>}]},
  {id:'speed', label:'Speed', rankBy:'contactToClosed', best:'low', wide:true, columns:[
    {key:'contactToClosed', get label(){ return `Lead to ${dashDeal()} Closed`; }, needs:'contacts', fmt:fmtDays}, {key:'contactToDeal', get label(){ return `Lead to ${dashDeal()}`; }, needs:'contacts', fmt:fmtDays},
    {key:'contactToCustomer', label:'Lead to Customer', needs:'contacts', fmt:fmtDays}, {key:'qualifiedToWon', get label(){ return `Qualified Client to ${dashDeal()} Won`; }, fmt:fmtDays}]},
];
// The tabs as the workspace has them: no Contact column without Contacts (HOF Partners) — ranked by the first left.
const fameTabs = () => FAME_TABS.map(t => { const columns = t.columns.filter(c => !c.needs || workspaceHasType(c.needs));
  return {id:t.id, label:t.label, best:t.best, wide:t.wide, columns, rankBy: columns.some(c => c.key === t.rankBy) ? t.rankBy : (columns[0] || {}).key}; });

/* The tab's rows for the period, sorted by `sort` ({key, dir}); rows without a value in the sorted
   column (Speed: no closed deals) always sit last, unranked. # is the position in that order —
   the ranking follows whichever column is sorted. */
function fameRows(data, range, sort, violations = []){
  const rows = data.people.map(p => {
    const mine = violations.filter(v => v.owner === p.name && dashIn(v.at, range));
    return {id:p.id, name:p.name, ...personMetrics(p, range), violations:mine.length, violationList:mine};
  });
  const v = (r) => r[sort.key];
  const cmp = sort.key === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => v(a) - v(b);
  const valued = rows.filter(r => v(r) != null).sort((a, b) => (sort.dir === 'asc' ? cmp(a, b) : cmp(b, a)) || a.name.localeCompare(b.name));
  const none = rows.filter(r => v(r) == null).sort((a, b) => a.name.localeCompare(b.name));
  return [...valued.map((r, i) => ({...r, rank:i + 1})), ...none.map(r => ({...r, rank:null}))];
}
// The tab's ranking: its ranking column, best first.
const fameDefaultSort = (tab) => ({key:tab.rankBy, dir: tab.best === 'high' ? 'desc' : 'asc'});
// The person column is named as the deals' owner property (Deal Owner).
const fameColumns = (tab) => [{key:'name', label:ownerLabel('deals'), name:true}, ...tab.columns];

/* A count that opens a list — the association dropdown's menu (MenuShell / MenuItem), placed over
   the page so the table's scroll area doesn't clip it; picking an item opens it. `labelOf` / `icon`:
   each item's text and icon. */
function CountMenu({items, count, labelOf, icon, title, onOpen}){
  const [pos, setPos] = React.useState(null);   // {left, top, up}
  if(!count || !items.length) return <span>{count}</span>;
  const open = (e) => { const r = e.currentTarget.getBoundingClientRect(); const up = r.bottom + 16 + items.length * 34 > window.innerHeight;
    setPos(p => p ? null : {left:r.right, top: up ? r.top : r.bottom, up}); };
  return (<>
    <button type="button" onClick={open} aria-expanded={!!pos} title={title} className={LINK_CLASS}
      style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:13, fontWeight:'inherit', color:T.attioText,
              display:'inline-flex', alignItems:'center', gap:3, fontVariantNumeric:'tabular-nums'}}>
      {count}<Icon name="chevDown" size={T.chevronSize} color={T.attioText}/>
    </button>
    {pos && ReactDOM.createPortal(
      <div style={{position:'fixed', left:pos.left, top:pos.top, width:0, height:0, zIndex:110, textAlign:'left'}}>
        <MenuShell open onClose={()=>setPos(null)} anchorRight up={pos.up} width={300}>
          {items.map((x, i) => <MenuItem key={`${x.id}-${i}`} icon={icon} label={labelOf(x)} onClick={()=>{ setPos(null); onOpen(x); }}/>)}
        </MenuShell>
      </div>, document.body)}
  </>);
}
// Volume: the deals closed — picking one opens the deal.
const DealCountMenu = ({deals, count, onOpen}) => <CountMenu items={deals} count={count} title={`${count} ${dashDeals().toLowerCase()}`} labelOf={d => d.name}
  icon={<Icon name="deals" size={14} color={T.gray600}/>} onOpen={onOpen}/>;
/* Compliance: none — 0; one — the violation itself (workflow · record); more — the count, opening
   the list. Picking one opens it in Workflow Violations. */
const violationLabel = (v) => `${v.rule} · ${v.recordName}`;
function ViolationsValue({list, onOpen}){
  if(!list.length) return <span>0</span>;
  if(list.length === 1) return (
    <button type="button" onClick={()=>onOpen(list[0])} title={violationLabel(list[0])}
      style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:13, color:T.attioText, maxWidth:'100%',
              display:'inline-flex', alignItems:'center', gap:6, minWidth:0}}>
      <Icon name="warning" size={13} color={T.red}/>
      <span className={LINK_CLASS} style={{overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{violationLabel(list[0])}</span>
    </button>
  );
  return <CountMenu items={list} count={list.length} title={`${list.length} violations`} labelOf={violationLabel}
    icon={<Icon name="warning" size={14} color={T.red}/>} onOpen={onOpen}/>;
}

/* The Key Indicators table — the CRM table's header menu (Move column left / right, Sort ascending /
   descending) on every column, and its pagination. Ten rows a page in a fixed-height body, so
   paging never resizes the dashboard; Speed's columns scroll sideways inside the card. */
const FAME_PAGE = 10, FAME_ROW_H = 42;
// A person's figure opens the list it counts, narrowed to them (roleDashboards.jsx).
const FAME_LISTS = {invoiced:['invoiced', {}], received:['received', {}], closed:['closed', {o:'deals'}], won:['closed', {o:'deals', out:'won'}], lost:['closed', {o:'deals', out:'lost'}], violations:['violations', {in:'1'}], contactToDeal:['velocity', {k:'0'}]};
function FameTable({tab, rows, order, sort, onSort, onMove, onOpenUser, onOpenDeal, onOpenViolation, level}){
  const drill = useDrill();
  const [hover, setHover] = React.useState(null);
  const byKey = Object.fromEntries(fameColumns(tab).map(c => [c.key, c]));
  const cols = order.map(k => byKey[k]).filter(Boolean);
  const grid = `36px ${cols.map(c => c.name ? 'minmax(170px, 1.4fr)' : tab.wide ? 'minmax(160px, 1fr)' : 'minmax(130px, 1fr)').join(' ')}`;
  const right = (c) => !c.name;
  return (
    <div style={{overflowX:'auto'}}>
      <div style={{minWidth: tab.wide ? 860 : 0}}>
        <div style={{display:'grid', gridTemplateColumns:grid, gap:12, alignItems:'center', padding:'0 4px', height:34, borderBottom:`1px solid ${T.attioLine}`}}>
          <span style={{fontSize:12, color:T.attioMuted}}>#</span>
          {cols.map((c, i) => {
            const sorted = sort.key === c.key;
            return (
              <div key={c.key} onMouseEnter={()=>setHover(c.key)} onMouseLeave={()=>setHover(null)}
                style={{display:'flex', alignItems:'center', gap:4, minWidth:0, justifyContent: right(c) ? 'flex-end' : 'flex-start'}}>
                <span style={{fontSize:12, color: sorted ? T.attioText : T.attioMuted, fontWeight: sorted ? 600 : 400, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{c.label}</span>
                {sorted && <Icon name={sort.dir === 'asc' ? 'arrowUp' : 'arrowDown'} size={11} color={T.attioText}/>}
                <ThreeDotMenu visible={hover === c.key} align={i === cols.length - 1 ? 'right' : 'left'}
                  onMoveLeft={()=>onMove(c.key, -1)} onMoveRight={()=>onMove(c.key, 1)}
                  onSortAsc={()=>onSort({key:c.key, dir:'asc'})} onSortDesc={()=>onSort({key:c.key, dir:'desc'})}/>
              </div>
            );
          })}
        </div>
        <div style={{minHeight: FAME_PAGE * FAME_ROW_H}}>
          {rows.map(r => (
            <div key={r.id} style={{display:'grid', gridTemplateColumns:grid, gap:12, alignItems:'center', padding:'0 4px', height:FAME_ROW_H, borderBottom:`1px solid ${T.attioLine}`}}>
              <span style={{fontSize:12.5, fontWeight:600, color: r.rank && r.rank <= 3 ? T.attioText : T.attioMuted, fontVariantNumeric:'tabular-nums'}}>{r.rank || '—'}</span>
              {cols.map(c => c.name ? (
                <span key={c.key} style={{display:'flex', alignItems:'center', gap:8, minWidth:0}}>
                  <Avatar name={r.name} size={24}/>
                  <span style={{minWidth:0, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}><OwnerLink name={r.name} onOpen={()=>onOpenUser(r.name)}/></span>
                </span>
              ) : (
                <span key={c.key} style={{fontSize:13, fontVariantNumeric:'tabular-nums', textAlign:'right', whiteSpace:'nowrap',
                  fontWeight: sort.key === c.key ? 600 : 400, color: r[c.key] == null ? T.attioFaint : T.attioText}}>{drill && FAME_LISTS[c.key] && r[c.key] ? <button type="button" className={LINK_CLASS} onClick={()=>drill.open(FAME_LISTS[c.key][0], {...FAME_LISTS[c.key][1], who:String(r.id)}, level)} style={{border:'none', background:'transparent', padding:0, font:'inherit', color:'inherit', cursor:'pointer'}}>{c.fmt(r[c.key])}</button>
                    : c.render ? c.render(r, {openDeal:onOpenDeal, openViolation:onOpenViolation}) : c.fmt(r[c.key])}</span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* Key Indicators: the ranking tabs (Revenue / Volume / Compliance / Speed — each keeps its own sort
   and column order, opening on its ranking), then Business Velocity, Deal Won and Deal Lost — all for
   the selected range. */
/* Key Indicator User — the sales professionals' own indicators only (the ranking tabs): Revenue,
   Volume, Compliance, Speed. Business-level figures are widgets of their own. By level (`data`):
   the company's sales professionals ranked, or the team's ranked among themselves — a ranking, so
   not offered at the Personal level (one's own row alone says nothing; 2026-11-17). */
const KI_TABS = FAME_TABS.map(t => ({id:t.id, label:t.label}));
function KeyIndicators({data, range, rangeKey, violations, onOpenUser, onOpenDeal, onOpenViolation, level, title = 'Key Indicator User'}){
  // Revenue (cash) needs View Payment Terms; without it Volume leads.
  const [tabId, setTabId] = React.useState(() => rdRoleOf() === 'Compliance' ? 'compliance' : accountingViewAny() ? 'revenue' : 'volume');   // Compliance's own dashboard opens on Compliance
  const [query, setQuery] = React.useState('');
  const [sorts, setSorts] = React.useState({});
  const [orders, setOrders] = React.useState({});
  const [page, setPage] = React.useState(1);
  const tabs = fameTabs(), tab = tabs.find(t => t.id === tabId) || tabs[0];
  const sort = sorts[tabId] || fameDefaultSort(tab);
  const order = orders[tabId] || fameColumns(tab).map(c => c.key);
  // Search narrows the list; each person keeps their rank.
  const q = query.trim().toLowerCase();
  const rows = fameRows(data, range, sort, violations).filter(r => !q || r.name.toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(rows.length / FAME_PAGE));
  const at = Math.min(page, pages);
  React.useEffect(() => { setPage(1); }, [tabId, rangeKey, sort.key, sort.dir, q]);
  const move = (key, d) => setOrders(o => { const cur = o[tabId] || fameColumns(tab).map(c => c.key); const i = cur.indexOf(key);
    return i + d < 0 || i + d >= cur.length ? o : {...o, [tabId]:moveItem(cur, i, i + d)}; });
  return (
    <section style={{...dashCard, borderRadius:22, display:'flex', flexDirection:'column', minWidth:0}}>
      <div style={{padding:'20px 24px 0', display:'flex', flexDirection:'column', gap:12}}>
        <div style={{display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', minHeight:32}}>
          <span style={{...dashTitle, fontSize:15, flex:1}}>{title}</span>
          <DashSearch value={query} onChange={setQuery} placeholder="Search users" width="min(240px, 100%)"/>
        </div>
        <div style={{display:'flex', alignItems:'flex-end', gap:4, flexWrap:'wrap', borderBottom:`1px solid ${T.attioLine}`}}>
          {KI_TABS.filter(t => t.id !== 'revenue' || accountingViewAny()).map(t => <UtTab key={t.id} label={t.label} active={t.id === tabId} onClick={()=>setTabId(t.id)}/>)}
        </div>
        <FameTable tab={tab} rows={rows.slice((at - 1) * FAME_PAGE, at * FAME_PAGE)} order={order} sort={sort}
          onSort={(s)=>setSorts(x => ({...x, [tabId]:s}))} onMove={move} onOpenUser={onOpenUser} onOpenDeal={onOpenDeal} onOpenViolation={onOpenViolation} level={level}/>
        {q && !rows.length && <div style={{fontSize:13, color:T.attioMuted, padding:'0 4px 12px'}}>No users match "{query.trim()}"</div>}
      </div>
      <Pagination page={at} totalPages={pages} onChange={setPage} totalRows={rows.length} noun="user"/>
    </section>
  );
}

/* A widget's list (Goals, Deal Won, Deal Lost, My Tasks): ten at a glance. A longer list gets a
   search above it and the tables' pager beneath (Prev, the page dropdown, Next) — as Key
   Indicator User. `textOf(item)`: what the search matches; `resetKey`: back to page 1 when the list
   changes (a tab, a quick filter, the range). */
const DASH_LIST_PAGE = FAME_PAGE;
function useDashList(items, textOf, resetKey){
  const [query, setQuery] = React.useState('');
  const [page, setPage] = React.useState(1);
  const long = items.length > DASH_LIST_PAGE;
  const q = long ? query.trim().toLowerCase() : '';
  const found = q ? items.filter(it => String(textOf(it) || '').toLowerCase().includes(q)) : items;
  const pages = Math.max(1, Math.ceil(found.length / DASH_LIST_PAGE)), at = Math.min(page, pages);
  React.useEffect(() => { setPage(1); }, [resetKey, q]);
  return {long, query, setQuery, q, found, rows:found.slice((at - 1) * DASH_LIST_PAGE, at * DASH_LIST_PAGE),
    pager: long && found.length ? <div style={{margin:'-14px -22px -22px'}}><Pagination page={at} totalPages={pages} onChange={setPage} totalRows={found.length}/></div> : null};
}
function DashSearch({value, onChange, placeholder, width = '100%'}){
  return (
    <div style={{position:'relative', width}}>
      <div style={{position:'absolute', left:9, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', display:'flex'}}><Icon name="search" size={13} color={T.gray400}/></div>
      <input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        style={{width:'100%', height:32, padding:'0 10px 0 28px', fontSize:12.5, fontFamily:'inherit', color:T.attioText, border:`1px solid ${T.borderStrong}`, borderRadius:8, background:'#fff', outline:'none'}}/>
    </div>
  );
}
// No match for the search.
const dashNoMatch = (query) => <div style={{fontSize:13, color:T.attioMuted, padding:'14px 0'}}>Nothing matches "{query.trim()}"</div>;

// A one-title widget card: the title (and count / controls on its right), then its content.
// `icon` ({name, color}): the widget's mark before its title — its icon in its colour on a soft tint of it (My Day's widgets).
function DashWidgetCard({title, right, children, icon}){
  return (
    <section style={{...dashCard, borderRadius: LOOK_ON ? 18 : 22, padding:'20px 22px 22px', display:'flex', flexDirection:'column', gap:14, minWidth:0}}>
      <div style={{display:'flex', alignItems:'center', gap:10, minHeight:32, flexWrap:'wrap'}}>
        {/* The dashboard's icons are black on a quiet grey ground — no colour (Mohsin 2026-11-23; a mark's `color` isn't read). */}
        {icon && <span aria-hidden="true" style={{width:30, height:30, borderRadius:10, flexShrink:0, display:'inline-flex', alignItems:'center', justifyContent:'center',
          background:T.headerBg, boxShadow:`inset 0 0 0 1px ${T.attioLine}`}}><Icon name={icon.name} size={15} color={T.black}/></span>}
        <span style={{...dashTitle, fontSize:15, flex:1}}>{title}</span>
        {right}
      </div>
      {children}
    </section>
  );
}

// Business Velocity: company-wide average durations for the range.
function VelocityList({velocity, onOpen}){
  const rows = [
    // Contact to Deal only where the workspace has Contacts (not HOF Partners).
    ...(workspaceHasType('contacts') ? [{key:'contactToDeal', label:`Lead to ${dashDeal()}`, icon:'contacts', hint:`Average time from lead creation to ${dashDeal().toLowerCase()} creation`}] : []),
    {key:'dealToCustomer', label:`${dashDeal()} to Customer`, icon:'customers', hint:`Average time from ${dashDeal().toLowerCase()} creation to its customer being created`},
    {key:'response', label:'Client Response Time', icon:'envelope', hint:'Average time for a client to reply to a call or email'},
    // Invoice to Cash is an accounting figure: it needs View Payment Terms.
    ...(accountingViewAny() ? [{key:'invoiceToCash', label:'Invoice to Cash', icon:'coins', hint:'Average time from an installment invoiced to it paid'}] : []),
  ];
  return (
    <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap:12}}>
      {rows.map(r => (
        <div key={r.key} {...(onOpen && velocity[r.key] != null ? {...rdTap(()=>onOpen(r.key), r.label), 'data-tip':r.hint} : {title:r.hint})} style={{cursor: onOpen && velocity[r.key] != null ? 'pointer' : 'default', border:`1px solid ${T.attioLine}`, borderRadius:12, padding:'16px 18px', display:'flex', flexDirection:'column', gap:14}}>
          <span style={{display:'flex', alignItems:'center', gap:10, fontSize:13, color:T.attioMuted}}>
            <span style={{width:28, height:28, borderRadius:8, background:T.headerBg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0}}>
              <Icon name={r.icon} size={14} color={T.attioMuted}/>
            </span>{r.label}
          </span>
          <span style={{fontFamily:DASH_FIGURE_FONT, fontWeight:700, fontSize:30, lineHeight:1, color: velocity[r.key] == null ? T.attioFaint : T.attioText, fontVariantNumeric:'tabular-nums'}}>{fmtHours(velocity[r.key])}</span>
        </div>
      ))}
    </div>
  );
}

/* Deal Won / Deal Lost: the deals that reached that outcome in the range (Actual Close Date) — the
   count, then each deal by name; picking one opens it. */
function DealOutcomeList({deals, type, tone, range, now, onOpen, onAll}){
  const all = deals.filter(d => recordStageType('deals', d) === type).map(d => ({...d, at:dashTime(d.actualCloseDate) || d.stageEnteredAt})).filter(d => d.at != null && dashIn(d.at, range))
    .sort((a, b) => b.at - a.at);
  /* The count is the widget's level; the deals listed by name (and opened) only those the person may
     view (2026-12-01, decision 7) — the others are counted, not named. */
  const list = all.filter(d => recordSeen('deals', d.id)), hidden = all.length - list.length;
  const page = useDashList(list, d => d.name, `${range[0]}:${range[1]}`);
  return (<>
    <div style={{display:'flex', flexDirection:'column', paddingBottom:4}}>
      <div style={{padding:'4px 0 14px'}}><RdFigure v={all.length} color={all.length ? tone : T.attioFaint} onClick={all.length ? onAll : null} label={`${all.length} ${dashDeals().toLowerCase()} ${type}`}/></div>
      {page.long && <div style={{paddingBottom:12}}><DashSearch value={page.query} onChange={page.setQuery} placeholder={`Search ${dashDeals().toLowerCase()}`}/></div>}
      {page.rows.map(d => (
        <div key={d.id} style={{display:'flex', alignItems:'center', gap:10, minHeight:44, borderTop:`1px solid ${T.attioLine}`}}>
          <Icon name="deals" size={14} color={T.attioMuted}/>
          <span style={{minWidth:0, flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>
            <ContactName name={d.name} onOpen={()=>onOpen(d)} style={{fontSize:13, fontWeight:500}}/>
          </span>
          <span style={{fontSize:12.5, color:T.attioMuted, fontVariantNumeric:'tabular-nums'}}>{d.amount ? fmtMoney(d.amount, d.currency || LEGACY_CURRENCY) : ''}</span>
        </div>
      ))}
      {!all.length && <div style={{fontSize:13, color:T.attioMuted, borderTop:`1px solid ${T.attioLine}`, padding:'14px 0'}}>No {dashDeals().toLowerCase()} in this range.</div>}
      {hidden > 0 && <div style={{fontSize:12.5, color:T.attioMuted, borderTop:`1px solid ${T.attioLine}`, padding:'12px 0'}}>{bulkPlural(hidden, dashDeal().toLowerCase())} you can't view</div>}
      {page.q && !page.found.length && dashNoMatch(page.query)}
    </div>
    {page.pager}
  </>);
}

/* My Tasks: the signed-in person's tasks with a due date, narrowed by a quick filter — Due today
   (the default; any status), Overdue (open and past due) or This week (due Monday to Sunday). Each
   opens the task (the Tasks page's task panel). */
const DASH_TASK_FILTERS = [{id:'today', label:'Due today'}, {id:'overdue', label:'Overdue'}, {id:'week', label:'This week'}];
// A task opened from a dashboard widget (My Tasks, My Day): the Tasks page's task panel.
function DashTaskPanel({hub, actId, onClose}){
  const entry = hubActivities(hub, 'task').find(e => e.act.id === actId) || null;
  const team = (hub.data.users || []).filter(u => u.status === 'Activated').map(u => u.name);
  return (
    <PageSidePanel width={PANEL_DETAIL} title={(entry && entry.act.title) || 'Task'}
      onClose={onClose}>
      <DetailFooterCtx.Provider value={true}><DetailPanelMenuCtx.Provider value={entry ? [{label:`Open ${HUB_NOUN[entry.object]}`, glyph:'externalLink', onClick:()=>hub.openRecord(entry.object, entry.recordId, 'panel')}] : null}>
      <div style={{flex:1, minHeight:0, display:'flex', flexDirection:'column'}}>
        {entry ? <RecordAccessCtx.Provider value={{object:entry.object, record:entry.record}}>
          <ActivityDetail key={entry.act.id} a={entry.act} contact={{...entry.record, owner:userLabel(entry.record.owner) || entry.record.owner}} team={team}
            acts={(hub.activities[entry.object] || {})[entry.recordId] || []}
            onUpdate={(id, patch)=>hub.update(entry.object, entry.recordId, id, patch)} onAdd={(x)=>hub.add(entry.object, entry.recordId, x)}
            onStub={hub.toast} onReassign={()=>{}}/>
        </RecordAccessCtx.Provider> : <div style={{padding:24, fontSize:13, color:T.attioMuted}}>This task was deleted.</div>}
      </div>
      </DetailPanelMenuCtx.Provider></DetailFooterCtx.Provider>
    </PageSidePanel>
  );
}
function DueTasksWidget({hub, title = 'My Tasks'}){
  const [open, setOpen] = React.useState(null);   // {object, recordId, actId}
  const [quick, setQuick] = React.useState('today');
  const me = CURRENT_USER.name;
  const now = new Date();
  const inQuick = (a) => quick === 'overdue' ? taskState(a) === 'overdue' : dashIn(new Date(a.due).getTime(), dashPeriodRange(quick === 'week' ? 'week' : 'today', now));
  const tasks = hubActivities(hub, 'task').filter(e => e.act.assignee === me && e.act.due && inQuick(e.act))
    .sort((x, y) => new Date(x.act.due) - new Date(y.act.due));
  const quickRow = React.useRef(null); usePillSlide(quickRow, quick);
  const empty = {today:'No tasks due today', overdue:'No overdue tasks', week:'No tasks due this week'}[quick];
  const page = useDashList(tasks, e => `${e.act.title || ''} ${(e.record && e.record.name) || ''}`, quick);
  return (
    <DashWidgetCard title={<span>{title} <span style={{fontSize:12.5, fontWeight:400, color:T.attioMuted, fontVariantNumeric:'tabular-nums', marginLeft:4}}>{tasks.length}</span></span>}>
      <div ref={quickRow} role="radiogroup" aria-label="Quick filter" style={{display:'flex', gap:6, flexWrap:'wrap'}}>
        {DASH_TASK_FILTERS.map(f => {
          const on = f.id === quick;
          return <button key={f.id} type="button" role="radio" aria-checked={on} onClick={()=>setQuick(f.id)}
            style={{height:28, padding:'0 10px', borderRadius:9999, border:`1px solid ${on ? T.black : T.borderStrong}`, background: on ? T.black : '#fff', color: on ? '#fff' : T.gray800, fontSize:12, fontFamily:'inherit', cursor:'pointer'}}>{f.label}</button>;
        })}
      </div>
      {page.long && <DashSearch value={page.query} onChange={page.setQuery} placeholder="Search tasks"/>}
      {tasks.length ? (
        <div style={{display:'flex', flexDirection:'column', gap:10}}>
          {page.rows.map(e => <TaskCard key={e.act.id} e={e} onDragStart={(ev)=>ev.preventDefault()} onOpen={()=>setOpen({object:e.object, recordId:e.recordId, actId:e.act.id})}/>)}
        </div>
      ) : <div style={{fontSize:13, color:T.attioMuted}}>{empty}</div>}
      {page.q && !page.found.length && dashNoMatch(page.query)}
      {page.pager}
      {open && <DashTaskPanel hub={hub} actId={open.actId} onClose={()=>setOpen(null)}/>}
    </DashWidgetCard>
  );
}

// Time Clock as a Personal widget — the header's own Time Clock (app.jsx), on the same work session.
function DashTimeClock({hub}){
  const ws = hub && hub.workSession;
  return ws ? <section style={{...dashCard, borderRadius:22, overflow:'hidden'}}><TimeClockWidget bare session={ws.session} setSession={ws.setSession}/></section> : null;
}

/* ── Widgets ── a catalogue of widget definitions (DASH_WIDGET_DEFS): {id, label, labels? (its
   name at a level — dashLabel), width (columns it spans: 1, 2 or 3), levels? (the levels it's
   offered at — all three unless given), render(ctx), can?() (who may see it)}. The dashboard
   shows the configuration's widgets in its order. `ctx`: the page's data, range and handlers,
   narrowed to the slot's level (`level`, `userId`, `teamId`, `ids` — its users), and `title` — the
   widget's name there. Key Indicator User is a ranking: a team's (Team Key Indicators) or
   everyone's; My Tasks and the Time Clock are the person's own. */
const DASH_WIDGET_DEFS = [
  {id:'keyIndicatorUser', label:'Key Indicator User', labels:{team:'Team Key Indicators'}, width:2, levels:['team', 'company'],
    render:(c) => <KeyIndicators title={c.title} data={c.data}
      range={c.range} rangeKey={c.rangeKey} violations={c.violations} onOpenUser={c.onOpenUser} onOpenDeal={c.onOpenDeal} onOpenViolation={c.onOpenViolation} level={c.level}/>},
  {id:'tasks', label:'Total Tasks', labels:{personal:'My Tasks'}, width:1, levels:['personal'], render:(c) => <DueTasksWidget hub={c.hub} title={c.title}/>},
  // My Day (myDay.jsx): one sales professional's day — To Contact, Follow-ups, Contacted. It stands in for My Tasks (DASH_ALTERNATES).
  {id:'myDay', label:'My Day', labels:{personal:'My Day'}, width:2, levels:['personal'], render:(c) => <MyDayWidget hub={c.hub} title={c.title}/>},
  {id:'businessVelocity', label:'Business Velocity', labels:{personal:'My Velocity'}, width:1,
    render:(c) => <DashWidgetCard title={c.title}><RdDrillCtx.Consumer>{(drill) => <VelocityList velocity={companyVelocity(c.data, c.range)} onOpen={drill && ((k) => drill.open('velocity', {k:String(RD_VELOCITY.indexOf(k))}, c.level))}/>}</RdDrillCtx.Consumer></DashWidgetCard>},
  {id:'dealWon', get label(){ return `${typeSingular('deals', 'Deal')} Won`; }, width:1,
    render:(c) => <DashWidgetCard title={c.title}><DealOutcomeList deals={c.deals} type="won" tone={RD.greenText} range={c.range} now={new Date(c.data.now)} onOpen={c.onPeekDeal ? (d)=>c.onPeekDeal(d, 'won', c.level) : c.onOpenDeal} onAll={c.onDeals && (()=>c.onDeals('won', c.level))}/></DashWidgetCard>},
  {id:'dealLost', get label(){ return `${typeSingular('deals', 'Deal')} Lost`; }, width:1,
    render:(c) => <DashWidgetCard title={c.title}><DealOutcomeList deals={c.deals} type="lost" tone={RD.redText} range={c.range} now={new Date(c.data.now)} onOpen={c.onPeekDeal ? (d)=>c.onPeekDeal(d, 'lost', c.level) : c.onOpenDeal} onAll={c.onDeals && (()=>c.onDeals('lost', c.level))}/></DashWidgetCard>},
  // Goals (goals.jsx): Cash Received against the targets — needs View Payment Terms, as the cash KPIs.
  {id:'goals', label:'Goals', labels:{team:'Team Goals', personal:'My Goals'}, width:1, can:() => accountingViewAny(),
    render:(c) => <GoalsWidget title={c.title} data={c.data} settings={c.settings} rangeId={c.rangeId} onOpenUser={c.onOpenUser} level={c.level} userId={c.userId} teamId={c.teamId}/>},
  {id:'timeClock', label:'Time Clock', labels:{personal:'Time Clock'}, width:1, levels:['personal'], render:(c) => <DashTimeClock hub={c.hub}/>},
];
const dashWidgetDef = (id) => DASH_WIDGET_DEFS.find(w => w.id === id) || null;
const dashWidgetVisible = (w) => !!w && (!w.can || w.can());
const dashColumns = (n) => `${n} column${n === 1 ? '' : 's'}`;
// Edit Permissions → Dashboard (usersTeams.jsx): the KPIs and widgets offered at a level.
const dashPermissionRows = (level) => [
  // By whose card it is: Sales, Case, General (roleWidgets.jsx rdBySide).
  ...rdBySide(DASH_KPI_DEFS.filter(k => dashLevelsOf(k).includes(level) && dashKpiHere(k)).map(k => ({id:k.id, label:dashLabel(k, level)})), 'KPIs', true),
  ...rdBySide(DASH_WIDGET_DEFS.filter(w => dashLevelsOf(w).includes(level)).map(w => ({id:w.id, label:dashLabel(w, level)})), 'Widgets')];

/* ── Configuration ── what a dashboard shows and in what order: {prominent, kpis (the others, in
   order), widgets:[{id, hidden}] (in order)} — each entry a slot ("<level>/<id>"). Each person
   has their own (2026-11-17: hub.overviewSettings.userDashboards[<user ID>]), set in their View
   Settings from what their permissions give them (`offer`). Since 2026-12-08 that's their Dashboard
   Layout (layouts.jsx): their own while they hold Personal, else one published for their teams or
   them, else the layout for Everyone (hub.layouts.dashboardLayout.company), else as follows. None of their own yet: the one saved
   for their Permission Preset or (a Super Admin) the workspace's, from before everyone had their
   own; else the default for what they may have (dashDefaultConfig) — the widest level they have
   widgets at leads, with its KPIs and widgets; their own My Tasks and Time Clock with it; a Team
   dashboard keeps the person's own My Goals too; everything else is there to switch on. Unknown
   slots are dropped; ones offered later join at the end, hidden. */
const DASH_KPI_DEFAULTS = ['invoiced', 'received', 'forecast', 'closed:deals', 'winRate:deals'];
const DASH_WIDGET_ORDER = {
  company:['keyIndicatorUser', 'tasks', 'businessVelocity', 'dealWon', 'dealLost', 'goals', 'timeClock'],
  team:['goals', 'keyIndicatorUser', 'businessVelocity', 'dealWon', 'dealLost', 'tasks', 'timeClock'],
  personal:['timeClock', 'myDay', 'goals', 'keyIndicatorUser', 'businessVelocity', 'dealWon', 'dealLost'],
};
/* My Day stands in for My Tasks (2026-11-20): a dashboard shows one of the two — switching one on
   switches the other off. A Personal-only dashboard starts with My Day (its tasks are in its
   Follow-ups); one led by Team or Company keeps My Tasks, with My Day there to switch on. A layout
   saved before My Day, with only Personal widgets on offer and My Tasks shown, takes My Day instead —
   two columns wide, beside the Time Clock, which comes first (top left). */
const DASH_ALTERNATES = {'personal/myDay':'personal/tasks', 'personal/tasks':'personal/myDay'};
const DASH_OWN_WIDGETS = ['tasks', 'timeClock'];   // the person's own, whichever level leads
// Every slot on offer — {kpis, widgets}, widest level first: what `can` gives (the person's own permissions, or a preset's) of what shows here.
function dashOffer(can = dashboardCan){
  return {kpis:DASH_LEVELS_WIDE.flatMap(l => DASH_KPI_DEFS.filter(k => dashKpiVisible(k) && dashAllowed(k, l, can)).map(k => dashSlot(l, k.id))),
    widgets:DASH_LEVELS_WIDE.flatMap(l => DASH_WIDGET_DEFS.filter(w => dashWidgetVisible(w) && dashAllowed(w, l, can)).map(w => dashSlot(l, w.id)))};
}
const dashOfferLevels = (list) => DASH_LEVELS_WIDE.filter(l => list.some(sl => dashSlotOf(sl).level === l));
/* A layout's Default Date Range (2026-12-21, Mohsin: for the whole dashboard): the period the
   Dashboard opens on — Today, This Week or This Month; none saved: This Month, as before. */
const DASH_DEFAULT_PERIOD = 'month';
const dashPeriodOf = (raw) => raw && DASH_PERIODS.some(p => p.id === raw.period) ? raw.period : DASH_DEFAULT_PERIOD;
function dashDefaultConfig(offer){
  const role = rdDefaultLayout(offer);   // the role's own (roleWidgets.jsx RD_LAYOUTS)
  if(role) return role;
  const lead = dashOfferLevels(offer.widgets)[0] || dashOfferLevels(offer.kpis)[0] || 'personal';
  const first = DASH_KPI_DEFAULTS.map(id => dashSlot(lead, id)).filter(sl => offer.kpis.includes(sl)), kpis = first.length ? first : offer.kpis.slice(0, DASH_KPI_MAX_OTHERS + 1);
  const shown = [];
  DASH_WIDGET_ORDER[lead].forEach(id => { const at = dashSlot(lead, id), own = dashSlot('personal', id);
    if(offer.widgets.includes(at)) shown.push(at); else if(DASH_OWN_WIDGETS.includes(id) && offer.widgets.includes(own)) shown.push(own); });
  if(lead === 'team') ['tasks', 'goals'].map(id => dashSlot('personal', id)).forEach(sl => { if(offer.widgets.includes(sl) && !shown.includes(sl)) shown.push(sl); });
  return {prominent:kpis[0] || null, kpis:kpis.slice(1, 1 + DASH_KPI_MAX_OTHERS),
    widgets:[...shown.map(id => ({id, hidden:false})), ...offer.widgets.filter(sl => !shown.includes(sl)).map(id => ({id, hidden:true}))], period:DASH_DEFAULT_PERIOD};
}
function normalizeDashConfig(raw, offer = dashOffer()){
  if(!raw || !Object.keys(raw).length) return dashDefaultConfig(offer);
  // Saved before levels: what joined shown then (Goals) still does, and it gains the Time Clock.
  const legacy = ![raw.prominent, ...(raw.kpis || []), ...(raw.widgets || []).map(w => w.id)].some(x => String(x || '').includes('/'));
  /* The KPI pinned first — where the person isn't offered it (a layout published for them by someone
     with a wider level), the first of the layout's KPIs they are, else the default's. */
  const pinned = raw.prominent ? dashSlotKey(raw.prominent) : null;
  const prominent = offer.kpis.includes(pinned) ? pinned : ((raw.kpis || []).map(dashSlotKey).find(sl => offer.kpis.includes(sl)) || dashDefaultConfig(offer).prominent);
  const kpis = [...new Set((raw.kpis || []).map(dashSlotKey))].filter(sl => offer.kpis.includes(sl) && sl !== prominent).slice(0, DASH_KPI_MAX_OTHERS);
  let saved = (raw.widgets || []).map(w => ({id:dashSlotKey(w.id), hidden:!!w.hidden})).filter((w, i, all) => offer.widgets.includes(w.id) && all.findIndex(x => x.id === w.id) === i);
  // Saved before My Day, on a Personal-only dashboard showing My Tasks: My Day takes its place.
  const myDay = dashSlot('personal', 'myDay'), myTasks = dashSlot('personal', 'tasks');
  if(offer.widgets.includes(myDay) && !saved.some(w => w.id === myDay) && dashOfferLevels(offer.widgets).every(l => l === 'personal') && saved.some(w => w.id === myTasks && !w.hidden))
  { const clock = dashSlot('personal', 'timeClock'), tc = saved.find(w => w.id === clock);   // the Time Clock first, My Day beside it
    saved = [...(tc ? [tc] : []), {id:myDay, hidden:false}, ...saved.filter(w => w.id !== clock).map(w => w.id === myTasks ? {...w, hidden:true} : w)]; }
  const joins = legacy ? [dashSlot('company', 'goals'), dashSlot('personal', 'timeClock')] : [];
  return {prominent, kpis, widgets:[...saved, ...offer.widgets.filter(sl => !saved.some(w => w.id === sl)).map(id => ({id, hidden:!joins.includes(id)}))], period:dashPeriodOf(raw)};
}
/* A shared Dashboard Layout saved by someone who isn't offered everything in it: the KPIs and
   widgets they can't have stay in it, where they were — only what they may see is theirs to change
   (layouts.jsx useLayoutEditor `keep`; 2026-12-18). */
function dashKeepUnseen(next, stored, offer = dashOffer()){
  if(!next || !stored) return next;
  /* `next` is in the editor's own levels (dashAtOwnLevels): each item goes back to the slots it
     stood for in the stored layout, so the layout keeps the levels its publisher chose — Team Cash
     Received, edited by a Team Lead, stays Company Cash Received for those who have it. An item
     they unticked or hid is unticked or hidden at every level it stood for; one with no stored
     slot behind it is new, at their level; what they have at no level stays where it was. */
  const viewOf = (list) => (sl) => { const v = dashLevelFor(sl, list); return list.includes(v) ? v : null; };
  const kv = viewOf(offer.kpis), wv = viewOf(offer.widgets);
  const wasK = [...new Set([stored.prominent, ...(stored.kpis || [])].filter(Boolean).map(dashSlotKey))];
  const outK = [...new Set([next.prominent, ...next.kpis].filter(Boolean).flatMap(id => { const behind = wasK.filter(sl => kv(sl) === id); return behind.length ? behind : [id]; }))];
  const kpis = layoutWeave(wasK, outK, sl => kv(sl) != null);
  const wasW = (stored.widgets || []).filter(w => w && w.id).map(w => ({id:dashSlotKey(w.id), hidden:!!w.hidden}));
  const outW = next.widgets.flatMap(w => { const behind = wasW.filter(x => wv(x.id) === w.id);
    if(!behind.length) return [{id:w.id, hidden:!!w.hidden}];
    const anyShown = behind.some(x => !x.hidden);   // shown by them: as each was, and at least the first
    return behind.map((x, n) => ({id:x.id, hidden: w.hidden ? true : anyShown ? x.hidden : n > 0})); });
  const ids = layoutWeave(wasW.map(w => w.id), [...new Set(outW.map(w => w.id))], sl => wv(sl) != null);
  return {...next, prominent:kpis[0] || null, kpis:kpis.slice(1), widgets:ids.map(id => outW.find(w => w.id === id) || wasW.find(w => w.id === id))};
}
/* The Dashboard Layout the person sees (layouts.jsx, Edit Permissions → Layouts & Views): their own
   (kept as before, overviewSettings.userDashboards), else one published for them, else the Company
   Default — else the one saved for their preset or (a Super Admin) the workspace's, from before
   everyone had their own — or none. */
const dashUserKey = (user) => (user && user.id) || 'default';
/* A shared layout read by someone with other levels than its publisher's (2026-12-21, Mohsin: "Show
   own level" — such a KPI or widget was left out): a KPI or widget they aren't offered at the level
   saved shows at the closest level they are — Team Cash Received as My Cash Received, Team Goals as
   My Goals — where it stood: the narrower levels first, then the wider. One they have at no level
   stays out (the team's ranking has no Personal level). Where two of the layout's widgets come to
   the same one for them, it shows if either did, at the shown one's place. Their own layout isn't
   read this way. Layout Settings shows a shared layout the same way, and what they change there is
   written back at the levels its publisher chose (dashKeepUnseen). */
const dashLevelFor = (slot, list) => { const sl = dashSlotOf(slot), key = dashSlot(sl.level, sl.id);
  if(list.includes(key)) return key;
  const at = DASH_LEVELS_WIDE.indexOf(sl.level);
  const l = [...DASH_LEVELS_WIDE.slice(at + 1), ...DASH_LEVELS_WIDE.slice(0, at).reverse()].find(x => list.includes(dashSlot(x, sl.id)));
  return l ? dashSlot(l, sl.id) : key; };
function dashAtOwnLevels(raw, offer = dashOffer()){
  // A layout saved before levels is read as it was (normalizeDashConfig `legacy`).
  if(!raw || ![raw.prominent, ...(raw.kpis || []), ...(raw.widgets || []).map(w => w && w.id)].some(x => String(x || '').includes('/'))) return raw;
  const k = (x) => dashLevelFor(x, offer.kpis);
  const mapped = (raw.widgets || []).filter(w => w && w.id).map(w => ({...w, id:dashLevelFor(w.id, offer.widgets)}));
  const widgets = mapped.filter((w, i) => { const same = mapped.map((x, j) => x.id === w.id ? j : -1).filter(j => j >= 0), shown = same.find(j => !mapped[j].hidden);
    return i === (shown != null ? shown : same[0]); });
  return {...raw, prominent:raw.prominent ? k(raw.prominent) : raw.prominent, kpis:(raw.kpis || []).map(k), widgets};
}
const dashOwnOf = (hub, user) => ((((hub && hub.overviewSettings) || {}).userDashboards) || {})[dashUserKey(user)] || null;
const dashCompanyOf = (hub, user) => { const o = (hub && hub.overviewSettings) || {}, preset = (user && user.preset) || SUPER_ADMIN;
  return (layoutStoreOf(hub, 'dashboardLayout').company || {}).dashboard || (o.dashboards || {})[preset] || (preset === SUPER_ADMIN ? o.dashboard : null) || null; };
// What the person's dashboard is laid out from: their own as saved, a shared layout at their own levels (dashAtOwnLevels).
const dashSavedFor = (hub, user, offer) => { const r = layoutResolve(hub, 'dashboardLayout', 'dashboard', {own:dashOwnOf(hub, user), company:dashCompanyOf(hub, user)});
  return r.source === 'personal' ? r.value : dashAtOwnLevels(r.value, offer); };


/* The widget grid: three columns at every width (navigation open or collapsed, ~1,000–1,500px),
   each widget spanning its definition's width. Placement is CSS grid's dense flow on fine rows
   (4px): each widget spans as many rows as it is tall (measured, and re-measured when it grows or
   shrinks) and takes the first place, top to bottom and left to right, where it fits. So three
   one-column widgets sit side by side, a fourth starts below, a two-column widget leaves its third
   column to the next one — and the space under a widget shorter than its neighbour is taken by
   the next widget that fits there, not left empty. While rearranging (`arrange`), widgets drag
   to reorder, live (useLiveReorder): the others move aside as the dragged one passes over them. */
const DASH_GRID_ROW = 4, DASH_GRID_GAP = 20;
function DashWidgetGrid({items, ctx, arrange}){
  const ids = items.map(w => w.id);
  const live = useLiveReorder(ids, (next) => arrange && arrange.onReorder(next));
  const byId = Object.fromEntries(items.map(w => [w.id, w]));
  // Each widget's height, so it spans its rows.
  const inner = React.useRef({});
  const [heights, setHeights] = React.useState({});
  /* Measured when the widgets change, then by the ResizeObserver whenever one grows or shrinks
     (at most once a frame). Measuring after every render fed the spans back into the grid and
     could chain until React stopped the page (going back into the CRM from the ERP home). While
     the CRM is hidden (display none: no offsetParent) the last heights are kept, not zeroed. */
  const measure = React.useCallback(() => setHeights(h => {
    let n = h;
    Object.entries(inner.current).forEach(([id, el]) => { if(!el || el.offsetParent === null) return; const v = el.offsetHeight; if(h[id] !== v){ if(n === h) n = {...h}; n[id] = v; } });
    return n;
  }), []);
  React.useLayoutEffect(measure, [ids.join('|'), measure]);
  React.useEffect(() => {
    if(typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    Object.values(inner.current).forEach(el => el && ro.observe(el));
    return () => ro.disconnect();
  }, [ids.join('|'), measure]);
  return (
    <div ref={live.box} {...(arrange ? live.containerProps : {})} style={{position:'relative', display:'grid', gridTemplateColumns:'repeat(3, minmax(0, 1fr))',
      gridAutoFlow:'row dense', gridAutoRows:DASH_GRID_ROW, columnGap:DASH_GRID_GAP, rowGap:0}}>
      {live.order.map(id => byId[id]).filter(Boolean).map(w => {
        const h = heights[w.id], dragged = live.dragging === w.id;
        return (
          <div key={w.id} ref={live.register(w.id)} {...(arrange ? live.itemProps(w.id) : {})}
            style={{gridColumn:`span ${Math.min(3, Math.max(1, w.width || 1))}`, gridRowEnd:`span ${h != null ? Math.max(1, Math.ceil((h + DASH_GRID_GAP) / DASH_GRID_ROW)) : 1}`,
              alignSelf:'start', minWidth:0, position:'relative', cursor: arrange ? 'grab' : undefined}}>
            <div ref={el => { inner.current[w.id] = el; }} style={{position:'relative', borderRadius:24, opacity: dragged ? .4 : 1, transition:'opacity var(--hof-fast) var(--hof-out)',
              ...(arrange ? {outline:`2px dashed ${dragged ? T.attioBlue : T.borderStrong}`, outlineOffset:4} : {})}}>
              {arrange && (
                <div style={{position:'absolute', inset:0, zIndex:2, borderRadius:22, background:'rgba(250,251,252,.55)', display:'flex', alignItems:'flex-start', justifyContent:'flex-end', padding:12}}>
                  <span style={{display:'inline-flex', alignItems:'center', gap:6, background:'#fff', border:`1px solid ${T.borderStrong}`, borderRadius:8, padding:'5px 10px', fontSize:12, color:T.attioText}}>
                    <Icon name="dragHandle" size={13} color={T.gray600}/>{w.label} · {dashColumns(w.width)}
                  </span>
                </div>
              )}
              <div style={arrange ? {pointerEvents:'none'} : undefined}>{w.render(ctx)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* All KPIs — a side panel listing every KPI the viewer may have (`offer`; cash KPIs need View
   Payment Terms), grouped as in the catalogue: the KPI on the left, its value on the right — one
   level at a time where they have more than one (tabs). Its own date filter (starting from the
   dashboard's) sets the period. Read-only; for everyone. Opened by its own button, beside Layout Settings. */
const fmtKpiValue = (k, v) => v == null ? '—' : k.kind === 'money' ? `${defaultCurrency()} ${formatAmount(Math.round(v))}`
  : k.kind === 'percent' ? `${v}%` : k.kind === 'hours' ? fmtHours(v) : formatAmount(v);
function AllKpisButton({onClick}){
  return (
    <button onClick={onClick} style={{display:'flex', alignItems:'center', gap:6, border:`1px solid ${T.borderStrong}`, background:'#fff', borderRadius:8, padding:'7px 12px', fontSize:13, color:T.gray800, cursor:'pointer', flexShrink:0, fontFamily:'inherit'}}>
      <Icon name="listBullets" size={13} color={T.gray600}/> All KPIs
    </button>
  );
}
function AllKpisPanel({ctxOf, offer, level: start, filter: initial, onClose}){
  const [filter, setFilter] = React.useState(initial);
  const levels = dashOfferLevels(offer.kpis);
  const [picked, setPicked] = React.useState(start);
  const level = levels.includes(picked) ? picked : levels[0], ctx = ctxOf(level), drill = useDrill();
  const at = {...ctx, range:dashRangeOf(filter, new Date(ctx.data.now))};
  const cell = {padding:'10px 20px', fontSize:13, borderTop:`1px solid ${T.attioLine}`};
  return (
    <PageSidePanel width={DETAIL_SIDE_W} title="All KPIs" onClose={onClose}>
      <div style={{flexShrink:0, padding:'12px 20px'}}><DateFilter value={filter} onChange={setFilter}/></div>
      {levels.length > 1 && <div style={{flexShrink:0, display:'flex', gap:8, padding:'0 20px', borderBottom:`1px solid ${T.borderStrong}`}}>
        {levels.map(l => <UtTab key={l} label={dashLevelLabel(l)} active={l === level} onClick={()=>setPicked(l)}/>)}
      </div>}
      <div style={{flex:1, minHeight:0, overflowY:'auto', paddingBottom:16}}>
        <table style={{width:'100%', borderCollapse:'collapse'}}>
          <thead>
            <tr style={{background:T.headerBg}}>
              <th style={{textAlign:'left', fontWeight:500, color:T.attioMuted, fontSize:12.5, padding:'8px 20px'}}>KPI</th>
              <th style={{textAlign:'right', fontWeight:500, color:T.attioMuted, fontSize:12.5, padding:'8px 20px'}}>Value</th>
            </tr>
          </thead>
          {DASH_KPI_GROUPS.map(g => {
            const list = DASH_KPI_DEFS.filter(k => k.group === g && offer.kpis.includes(dashSlot(level, k.id)));
            if(!list.length) return null;
            return (
              <tbody key={g}>
                <tr><td colSpan={2} style={{...settingsSectionLabel, padding:'16px 20px 6px'}}>{g}</td></tr>
                {list.map(k => (
                  <tr key={k.id} title={k.hint}>
                    <td style={{...cell, color:T.attioText}}>{dashLabel(k, level)}</td>
                    <td style={{...cell, color:T.attioText, fontWeight:500, textAlign:'right', whiteSpace:'nowrap', fontVariantNumeric:'tabular-nums'}}>{drill && rdKpiList(k.id) ? <button type="button" className={LINK_CLASS} onClick={()=>{ onClose(); drill.open(...rdKpiList(k.id), level, filter); }} style={{border:'none', background:'transparent', padding:0, font:'inherit', color:'inherit', cursor:'pointer'}}>{fmtKpiValue(k, k.read(at))}</button> : fmtKpiValue(k, k.read(at))}</td>
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
    </PageSidePanel>
  );
}

/* Dashboard Layout Settings (SettingsModalShell) — the person's own dashboard: KPIs — pick the KPI
   pinned first and up to four more, from the catalogue by group, one level at a time (the levels
   they have: tabs); Widgets — show or hide each (its width shown), each by its name at its level,
   one level at a time under the same tabs (2026-12-18, Mohsin: widgets by Personal, Team, Company);
   Default Date Range (2026-12-21) — the period the Dashboard opens on: Today, This Week, This Month.
   Only what their permissions give is offered (`offer`). Rearrange (both
   sections' toolbar) applies the choices and turns the dashboard into its rearranging state.
   `onRearrange` absent (opened from Settings → Layout Settings): no Rearrange — it's done on the page. */
function DashViewSettingsModal({config, offer, onApply, onRearrange, onClose, layoutBar, footerLeft}){
  const [section, setSection] = React.useState('kpis');
  const [draft, setDraft] = React.useState(config);
  const kpiLevels = dashOfferLevels(offer.kpis), widgetLevels = dashOfferLevels(offer.widgets);
  const [level, setLevel] = React.useState(() => (draft.prominent && dashSlotOf(draft.prominent).level) || kpiLevels[0]);
  // Widgets by level too, as the KPIs: it opens on the widest level that shows one.
  const [widgetLevel, setWidgetLevel] = React.useState(() => widgetLevels.find(l => draft.widgets.some(w => !w.hidden && dashSlotOf(w.id).level === l)) || widgetLevels[0]);
  const tabLevels = section === 'kpis' ? kpiLevels : widgetLevels, tabLevel = section === 'kpis' ? level : widgetLevel, setTabLevel = section === 'kpis' ? setLevel : setWidgetLevel;
  const others = draft.kpis;
  const toggleKpi = (id) => setDraft(d => id === d.prominent ? d
    : d.kpis.includes(id) ? {...d, kpis:d.kpis.filter(x => x !== id)} : d.kpis.length >= DASH_KPI_MAX_OTHERS ? d : {...d, kpis:[...d.kpis, id]});
  // The KPI pinned first is one of the selection; the one it replaces joins the others, if there's room.
  const makeProminent = (id) => setDraft(d => id === d.prominent ? d : ({...d, prominent:id, kpis:[d.prominent, ...d.kpis.filter(x => x !== id)].filter(Boolean).slice(0, DASH_KPI_MAX_OTHERS)}));
  // Showing My Day hides My Tasks, and the other way round (DASH_ALTERNATES).
  const toggleWidget = (id) => setDraft(d => { const showing = (d.widgets.find(w => w.id === id) || {}).hidden, other = DASH_ALTERNATES[id];
    return {...d, widgets:d.widgets.map(w => w.id === id ? {...w, hidden:!w.hidden} : showing && w.id === other ? {...w, hidden:true} : w)}; });
  const radio = (on, onPick, label) => (
    <label style={{display:'flex', alignItems:'center', gap:6, fontSize:12.5, color: on ? T.attioText : T.attioMuted, cursor:'pointer', flexShrink:0}}>
      <input type="radio" checked={on} onChange={onPick} aria-label={label} style={{margin:0, width:14, height:14, accentColor:T.black, cursor:'pointer'}}/>Pin as first
    </label>
  );
  const toolbar = (
    <div style={{padding:'0 20px 10px', display:'flex', alignItems:'center', gap:10}}>
      {tabLevels.length > 1 && <div style={{display:'flex', gap:8}}>{tabLevels.map(l => <UtTab key={l} label={dashLevelLabel(l)} active={l === tabLevel} onClick={()=>setTabLevel(l)}/>)}</div>}
      <span style={{flex:1, fontSize:12.5, color:T.attioMuted, textAlign: tabLevels.length > 1 ? 'right' : 'left'}}>{section === 'kpis' ? `${others.length} of ${DASH_KPI_MAX_OTHERS} selected` : ''}</span>
      {onRearrange && <StSecondary label={<span style={{display:'inline-flex', alignItems:'center', gap:6}}><Icon name="dragHandle" size={12} color={T.gray800}/>Rearrange</span>} onClick={()=>onRearrange(draft)}/>}
    </div>
  );
  const pinned = draft.prominent && dashSlotOf(draft.prominent), pinnedDef = pinned && dashKpiDef(pinned.id);
  return (
    <SettingsModalShell title="Layout Settings" sections={{kpis:'KPIs', widgets:'Widgets', range:'Default Date Range'}} order={[]} onReorder={()=>{}} fixed={['kpis', 'widgets', 'range']}
      section={section} onSection={setSection} onClose={onClose} onApply={()=>onApply(draft)} toolbar={section === 'range' ? null : toolbar} layoutBar={layoutBar}
      footerLeft={footerLeft}
      footerNote={`Pinned first: ${pinnedDef ? dashLabel(pinnedDef, pinned.level) : '—'}`}>
      {section === 'kpis' ? DASH_KPI_GROUPS.map(g => {
        const list = DASH_KPI_DEFS.filter(k => k.group === g && offer.kpis.includes(dashSlot(level, k.id)));
        return !!list.length && (
          <div key={g} style={{display:'flex', flexDirection:'column', gap:2, marginTop:6}}>
            <div style={{...settingsSectionLabel, padding:'8px 6px 4px'}}>{g}</div>
            {list.map(k => {
              const id = dashSlot(level, k.id), prom = id === draft.prominent, on = prom || others.includes(id);
              return <SettingsCheckRow key={id} label={dashLabel(k, level)} checked={on} onToggle={()=>toggleKpi(id)}
                right={radio(prom, ()=>makeProminent(id), `Pin ${dashLabel(k, level)} as first`)}/>;
            })}
          </div>
        );
      }) : section === 'range' ? (
        <div style={{padding:'4px 6px', maxWidth:320}}>
          <Dropdown required value={dashPeriodOf(draft)} ariaLabel="Default date range" options={DASH_PERIODS.map(p => ({value:p.id, label:p.label}))}
            onChange={v=>setDraft(d => ({...d, period:v}))} controlStyle={fieldInput}/>
        </div>
      ) : draft.widgets.filter(w => widgetLevels.length < 2 || dashSlotOf(w.id).level === widgetLevel).map(w => {
        const sl = dashSlotOf(w.id), d = dashWidgetDef(sl.id);
        return <SettingsCheckRow key={w.id} label={dashLabel(d, sl.level)} checked={!w.hidden} onToggle={()=>toggleWidget(w.id)}
          right={<span style={{fontSize:12, color:T.attioMuted, flexShrink:0}}>{dashColumns(d.width)}</span>}/>;
      })}
    </SettingsModalShell>
  );
}

/* The page, on the Workflow canvas's dot grid: the greeting (Layout Settings and the KPIs / Graph
   switcher top right), the date filter, the KPI cards or the Graph, then Key Indicators beside
   Today's Tasks; generous side margins. */
// The controls row's dropdown (the team), as its buttons.
const dashSelect = {height:32, border:`1px solid ${T.borderStrong}`, borderRadius:8, padding:'0 12px', background:'#fff', fontSize:13, fontFamily:'inherit'};
const dashGreeting = (d = new Date()) => { const h = zonedParts(d).h; return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'; };
// The dashboard's records from the record hub (the dashboard, and a user's profile panel).
function useDashBusinessData(hub, everyPlan){
  const deals = (hub && hub.records && hub.records.deals) || [];
  const records = (hub && hub.records) || {};
  /* Only the payment plans the signed-in user may view (Payment Plans → View) count, and their
     invoices. `everyPlan` (the dashboard): every plan — there a figure is given by its level's
     permission (a Company figure is the company's, whatever the person may open record by record). */
  return React.useMemo(() => { const byId = Object.fromEntries(['contacts', 'deals', 'customers'].map(o => [o, new Map((records[o] || []).map(r => [String(r.id), r]))]));
    const accounting = ((hub && hub.accounting) || []).filter(s => { const r = (byId[s.object] || new Map()).get(String(s.recordId)); return everyPlan || !r || paymentTermsCan('view', s.object, r); });
    return dashBusinessData({deals, customers:records.customers || [], contacts:records.contacts || [], accounting, invoices:(hub && hub.invoices) || [],
    activities:(hub && hub.activities) || {}, users:(hub && hub.data.users) || []}); }, [deals, records.customers, records.contacts, hub && hub.accounting, hub && hub.invoices, hub && hub.activities]);
}

/* ── A user's statistics in their profile panel ──────────────────────────────────────────
   The dashboard's date filter drives every figure. The pinned item (Total Invoice Cash by
   default) leads, larger; its ⋯ pins another User Property or statistic in its place — one
   setting for the workspace (hub.overviewSettings.users, as Highlights are per record type).
   Every statistic has a trend (chart icon): the panel's secondary section, the statistic over
   the filter's range. */
const USER_PIN_DEFAULT = 'stat:invoiceCash';
const userPinnedOf = (hub) => ((((hub && hub.overviewSettings) || {}).users || {}).pinned || [])[0] || USER_PIN_DEFAULT;
// The pool: the User Properties, then the statistics. Ids 'prop:<key>' / 'stat:<key>'.
const userPinPool = (properties) => [
  {id:'props', label:'User Properties', items:properties.map(p => ({id:`prop:${p.key}`, label:p.label}))},
  {id:'stats', label:'Statistics', items:USER_STATS.filter(dashStatShown).map(st => ({id:`stat:${st.key}`, label:st.label}))},
];
const userPinLabel = (pool, id) => { for(const g of pool){ const it = g.items.find(x => x.id === id); if(it) return it.label; } return 'Property removed'; };
const userStatAxis = (kind) => kind === 'money' ? dashShort : (n) => String(Math.round(n * 10) / 10);
const userTrendBtn = {width:26, height:26, borderRadius:6, border:'none', background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0};
function UserTrendButton({label, onClick}){
  return <button onClick={onClick} title={`${label} trend`} aria-label={`${label} trend`} style={userTrendBtn}><Icon name="analytical" size={14} color={T.gray600}/></button>;
}

/* `values`: the user's property values as shown ({key: text}); `onTrend(key)` opens a statistic's trend. */
// `userId`: whose target (goals.jsx UserGoalRow) — with Cash Received, so with View Payment Terms.
function UserStatistics({person, userId, filter, setFilter, properties, values, onTrend}){
  const hub = useRecordHub();
  const [pinning, setPinning] = React.useState(false);
  const range = dashRangeOf(filter, new Date());
  const pool = userPinPool(properties);
  // Accounting statistics (cash, Invoice to Cash) only with View Payment Terms somewhere.
  const stats = USER_STATS.filter(dashStatShown);
  const pinnedRaw = userPinnedOf(hub), pinned = pinnedRaw.startsWith('stat:') && !stats.some(st => `stat:${st.key}` === pinnedRaw) ? `stat:${stats[0].key}` : pinnedRaw;
  const [kind, key] = pinned.split(':');
  const stat = kind === 'stat' ? userStat(key) : null;
  const lead = kind === 'stat' ? (stat ? fmtUserStat(key, userStatValue(person, key, range)) : '—') : (values[key] || '—');
  return (
    <section style={{marginTop:24, display:'flex', flexDirection:'column', gap:12}}>
      <SectionHeader title="Statistics"/>
      <DateFilter value={filter} onChange={setFilter}/>
      {/* The pinned item, slightly more prominent. */}
      <div style={{...dashCard, padding:'12px 14px 14px', display:'flex', flexDirection:'column', gap:6}}>
        <div style={{display:'flex', alignItems:'center', gap:4}}>
          <span style={{flex:1, minWidth:0, fontSize:12.5, color:T.attioMuted}}>{userPinLabel(pool, pinned)}</span>
          {stat && <UserTrendButton label={stat.label} onClick={()=>onTrend(key)}/>}
          <ActionsMenu title="Pinned Item Actions" width={250} height={50}>
            {(close) => <MenuItem label="Pin Another Property or Statistic" onClick={()=>{ close(); setPinning(true); }}/>}
          </ActionsMenu>
        </div>
        <div style={{fontFamily:DASH_FIGURE_FONT, fontSize:30, fontWeight:700, color:T.attioText, lineHeight:1.1, fontVariantNumeric:'tabular-nums', overflowWrap:'anywhere'}}>{lead}</div>
      </div>
      <div>
        {userId != null && accountingViewAny() && <UserGoalRow userId={userId}/>}
        {stats.filter(st => `stat:${st.key}` !== pinned).map(st => (
          <div key={st.key} style={{display:'flex', alignItems:'center', gap:12, padding:'4px 0', borderBottom:`1px solid ${T.attioLine}`, minHeight:34}}>
            <span style={{flex:1, minWidth:0, fontSize:12.5, color:T.attioMuted}}>{st.label}</span>
            <span style={{fontSize:13, color:T.attioText, fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'}}>{fmtUserStat(st.key, userStatValue(person, st.key, range))}</span>
            <UserTrendButton label={st.label} onClick={()=>onTrend(st.key)}/>
          </div>
        ))}
      </div>
      {pinning && <UserPinModal pool={pool} pinned={pinned} onClose={()=>setPinning(false)}
        onApply={(id)=>{ hub.setOverviewSettings(s => ({...(s || {}), users:{pinned:[id]}})); setPinning(false); }}/>}
    </section>
  );
}

// A statistic over time: back to the statistics, the date filter, the figure for the range, the line graph.
function UserStatTrend({person, statKey, filter, setFilter, onBack}){
  const st = userStat(statKey);
  if(!st) return null;
  const range = dashRangeOf(filter, new Date());
  const {buckets, step} = dashBuckets(range);
  const series = buckets.map(b => ({at:b.at, v:st.read(person, [b.at, b.end])}));
  return (
    <section style={{display:'flex', flexDirection:'column', gap:12}}>
      <div style={{display:'flex', alignItems:'center', gap:6}}>
        <button onClick={onBack} title="Back to statistics" aria-label="Back to statistics" style={userTrendBtn}><Icon name="arrowLeft" size={14} color={T.gray600}/></button>
        <span style={sectionTitle}>{st.label}</span>
      </div>
      <DateFilter value={filter} onChange={setFilter}/>
      <div style={{fontFamily:DASH_FIGURE_FONT, fontSize:30, fontWeight:700, color:T.attioText, lineHeight:1.1, fontVariantNumeric:'tabular-nums'}}>{fmtUserStat(statKey, st.read(person, range))}</div>
      <div style={{...dashCard, padding:'12px 8px 8px 0'}}>
        <LineTrend buckets={series} step={step} lines={[{key:'v', label:st.label, accent:DASH_BLUE}]} fmt={(v)=>fmtUserStat(statKey, v)}
          axis={userStatAxis(st.kind)} empty={st.kind === 'money' ? 1000 : 1} height={220} ariaLabel={`${st.label} trend`}/>
      </div>
    </section>
  );
}

/* Pin another User Property or statistic in the pinned item's place — the Highlights pinning
   modal (Layout Settings), with one place to fill. */
function UserPinModal({pool, pinned, onApply, onClose}){
  const [query, setQuery] = React.useState('');
  const [draft, setDraft] = React.useState(pinned);
  const q = query.trim().toLowerCase();
  const shown = pool.map(g => ({...g, items:g.items.filter(it => !q || it.label.toLowerCase().includes(q) || g.label.toLowerCase().includes(q))})).filter(g => g.items.length);
  return (
    <SettingsModalShell title="Pinned Item" sections={{pinned:'Pinned Item'}} order={[]} onReorder={()=>{}} fixed={['pinned']}
      section="pinned" onSection={()=>{}} onClose={onClose} onApply={()=>onApply(draft)}
      footerNote={`Pinned: ${userPinLabel(pool, draft)}`}
      toolbar={(
        <div style={{padding:'0 20px 8px'}}>
          <div style={{position:'relative'}}>
            <div style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', display:'flex'}}>
              <Icon name="search" size={13} color={T.gray400}/>
            </div>
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search properties and statistics"
              style={{width:'100%', padding:'8px 10px 8px 30px', fontSize:13, fontFamily:'inherit', border:`1px solid ${T.borderStrong}`, borderRadius:8}}/>
          </div>
        </div>
      )}>
      {shown.map(g => (
        <div key={g.id}>
          <div style={poolGroupLabel}>{g.label}</div>
          {g.items.map(it => <SettingsCheckRow key={it.id} label={it.label} checked={draft === it.id} onToggle={()=>setDraft(it.id)}/>)}
        </div>
      ))}
      {!shown.length && <div style={{fontSize:12.5, color:T.gray400, padding:'8px 6px'}}>No matches for "{query}"</div>}
    </SettingsModalShell>
  );
}

/* An employee's Analytics (2026-11-23): two tabs — All Analytics (the page as it was) and Call
   Performance, Spring AI's: a placeholder until the dev team defines it. */
/* `part` 'day': My Day (its own nav item since 2026-11-26 — Edit Permissions → My Day); else the
   Dashboard (Edit Permissions → Dashboard). The Analytics page is gone: its KPIs and widgets are in My
   Day's Layout Settings. */
/* `preview` (Settings → Layout Settings' Preview, 2026-12-21): the page drawn with that layout — the
   Dashboard's at the previewer's own levels, My Day's as saved — without its Layout Settings. */
const DASH_SCROLL = {};   // where the Dashboard and My Day were scrolled to
function DashboardPage({part, preview}){
  const mode = part === 'day' ? 'day' : 'full';
  const today = new Date();
  const hub = useRecordHub();
  // The Dashboard opens on its layout's Default Date Range (Layout Settings); My Day on This Month, as before.
  const [filter, setFilter] = React.useState(() => ({id: mode === 'day' ? DASH_DEFAULT_PERIOD : normalizeDashConfig(preview ? dashAtOwnLevels(preview) : dashSavedFor(hub, accessUser())).period,
    from:ymd(new Date(today.getFullYear(), today.getMonth(), 1)), to:ymd(today)}));
  const [view, setView] = React.useState('kpis');   // 'kpis' | 'graph'
  const [stub, setStub] = React.useState(null);
  const [allKpisOpen, setAllKpisOpen] = React.useState(false);
  const [arranging, setArranging] = React.useState(null);   // the configuration being rearranged, or null
  const [user, setUser] = React.useState(null);     // the sales professional whose profile is open
  /* The list or the glance open over the dashboard (roleDashboards.jsx), as the address has it. Opening a
     list or a glance is a step of its own (Back returns); narrowing a list or going to the next record isn't. */
  const startSub = useRouteInitial('sub'), startDrill = preview ? null : rdParse(startSub);
  const [sub, setSub] = React.useState(() => startDrill ? startSub : null), drill = rdParse(sub), steps = React.useRef([]), listed = React.useRef(null), filterSet = React.useRef(false);
  if(!filterSet.current){ filterSet.current = true; if(startDrill && startDrill.period){ const f = rdPeriodFilter(startDrill.period, filter); if(f !== filter) setFilter(f); } }
  const isStep = (a, b) => { const x = rdParse(a), y = rdParse(b); return !!y && (!x || x.q !== y.q || x.level !== y.level || (!x.row && !!y.row)); };
  useRouteParam('sub', sub, {off:!!preview, isDefault:!sub, push:isStep, apply:(v) => { const d = rdParse(v); while(steps.current.length && steps.current[steps.current.length - 1] !== (d ? v : null)) steps.current.pop(); steps.current.pop(); if(d && d.period) setFilter(f => rdPeriodFilter(d.period, f)); setSub(d ? v : null); }});
  const go = (d) => { const next = rdFormat(d); if(isStep(sub, next)) steps.current.push(sub); setSub(next); };
  // One step out: the browser's own Back where that's where it leads, so the way back never grows.
  const out = (d) => { const to = rdFormat(d), st = steps.current; if(st.length && st[st.length - 1] === to) window.history.back(); else setSub(to); };
  const drillApi = {open:(q, a, level, f) => { if(f) setFilter(f); listed.current = null; go({q, level, a:a || {}, period: RD_LISTS[q].period && !(a && a.from) ? rdPeriodText(f || filter) : null, row:null}); },
    glance:(row, level, q, a) => { listed.current = null; go({q:null, level, a:{...(a || {}), g:q}, row:row.id}); }};
  const deals = (hub && hub.records && hub.records.deals) || [];
  const data = useDashBusinessData(hub, true);
  const openDeal = (d) => hub && hub.openRecord('deals', d.id, 'panel');
  // The CRM's open workflow violations, each with its record's owner (Compliance).
  const wf = useWorkflowEngineCtx();
  const violations = wf ? openViolations(wf, () => true).map(p => {
    const object = recordObjectOf(p.dealId), rec = (((hub && hub.records) || {})[object] || []).find(r => r.id === p.dealId);
    return {id:p.id, object, recordId:p.dealId, recordName: rec ? rec.name : p.dealName, rule:violationRule(wf.data, p), owner: rec ? userLabel(rec.owner) : '', at:new Date(p.createdAt).getTime()};
  }) : [];
  const openViolation = (v) => hub && hub.openViolation(v.object, v.id);
  const range = dashRangeOf(filter, new Date(data.now));
  const firstName = String(CURRENT_USER.name || '').split(/\s+/)[0];
  // The person's own dashboard, of what their permissions give them.
  const me = accessUser(), users = (hub && hub.data.users) || [], teams = (hub && hub.data.teams) || [];
  const offer = dashOffer();
  // The dashboard's configuration (KPIs and widgets) — while rearranging, the draft being arranged.
  const saved = normalizeDashConfig(preview && mode !== 'day' ? dashAtOwnLevels(preview, offer) : dashSavedFor(hub, me, offer), offer), config = arranging || saved;
  // A changed default (Layout Settings' Apply, another layout published for them) is taken at once; a range picked on the page stays until then.
  const defaultPeriod = mode === 'day' ? DASH_DEFAULT_PERIOD : saved.period, periodWas = React.useRef(defaultPeriod);
  React.useEffect(() => { if(periodWas.current !== defaultPeriod){ periodWas.current = defaultPeriod; setFilter(f => ({...f, id:defaultPeriod})); } }, [defaultPeriod]);
  const saveOwn = (c) => hub && hub.setOverviewSettings(st => { const all = {...((st || {}).userDashboards || {})};
    if(c == null) delete all[dashUserKey(me)]; else all[dashUserKey(me)] = c; return {...(st || {}), userDashboards:all}; });
  // Layout Settings edits the layout picked in it (layouts.jsx): their own, the one for Everyone or one for Teams & People — or switches them to a shared one.
  const layoutEd = useLayoutEditor({place:'dashboardLayout', part:'dashboard', startOwn:true, keep:(next, stored) => dashKeepUnseen(next, stored, offer),
    prep:(v, as) => normalizeDashConfig(as && as.reader ? dashAtOwnLevels(v, offer) : v, offer),   // a shared layout: at their own levels, as on the page
    own:{get:() => dashOwnOf(hub, me), set:saveOwn}, company:{get:() => dashCompanyOf(hub, me), set:(c) => hub && hub.setLayouts(all => ({...(all || {}), dashboardLayout:{...((all || {}).dashboardLayout || {}), company:{...((((all || {}).dashboardLayout) || {}).company || {}), dashboard:c}}}))}});
  const [arrangeTarget, setArrangeTarget] = React.useState(null);   // the layout Rearrange → Done saves to
  const slots = [config.prominent, ...config.kpis, ...config.widgets.filter(w => !w.hidden).map(w => w.id)].filter(Boolean).map(dashSlotOf);
  /* The Team level reads the person's own team — or, for someone who may have the same figures
     for the whole company (every Team slot shown is theirs at the Company level too), the team they pick. */
  const teamSlots = slots.filter(sl => sl.level === 'team' && dashLevelsOf(dashKpiDef(sl.id) || dashWidgetDef(sl.id)).includes('company'));
  const pickTeam = !!me && teams.length > 1 && teamSlots.length > 0 && teamSlots.every(sl => dashboardCan('company', sl.id));
  const [teamPick, setTeamPick] = React.useState(null);
  const teamId = pickTeam ? (teams.some(t => t.id === teamPick) ? teamPick : (me.teamId || teams[0].id)) : null;
  const records = (hub && hub.records) || {};
  const scopes = React.useMemo(() => Object.fromEntries(DASH_LEVEL_IDS.map(l => [l, dashLevelScope({data, records, deals, users}, l, teamId)])),
    [data, records.contacts, records.deals, records.customers, users, teamId, me && me.id, me && me.teamId]);
  const pageCtx = {hub, data, range, rangeKey:range.join('-'), rangeId:filter.id, records, deals, violations, users, settings:(hub && hub.data) || {}, onOpenUser:setUser, onOpenDeal:openDeal, onOpenViolation:openViolation,
    ...(preview ? {} : {onDeals:(out, level) => drillApi.open('closed', {o:'deals', out}, level), onPeekDeal:(d, out, level) => drillApi.glance({id:`deals:${d.id}`}, level, 'closed', {o:'deals', out})})};
  // Each level's lists (roleDashboards.jsx), kept while nothing they read changes.
  const ix = hub ? rdIndex(hub) : null, seenViolations = violations.map(v => v.id).join();
  const rd = React.useMemo(() => ix ? Object.fromEntries(DASH_LEVEL_IDS.map(l => [l, rdContext({hub, settings:hub.data, users, violations, range, rangeId:filter.id, filter}, scopes[l])])) : {}, [ix, scopes, seenViolations, range.join('-'), filter.id, hub && hub.data]);
  // …and the same lists over the period before (dashPrevRange), read only where a card compares.
  const prev = React.useMemo(() => { if(!ix) return {}; const make = (whole) => { const r = dashPrevRange(filter, range, ix.now, whole), rds = {}; return (l) => ({id:filter.id, range:r, get rd(){ return rds[l] || (rds[l] = rdContext({hub, settings:hub.data, users, violations, range:r, rangeId:'', filter:{id:'custom', from:ymdOf(new Date(r[0])), to:ymdOf(new Date(r[1] - 1))}}, scopes[l])); }}); };
    const part = make(false), all = make(true); return Object.fromEntries(DASH_LEVEL_IDS.map(l => [l, Object.assign(part(l), {whole:all(l)})])); }, [ix, scopes, range.join('-'), filter.id, hub && hub.data]);
  const ctxOf = (level) => ({...pageCtx, ...scopes[level], rd:rd[level], prev:prev[level]});
  const lead = config.prominent ? dashSlotOf(config.prominent).level : dashOfferLevels(offer.widgets)[0] || 'personal';
  const kpiItems = [config.prominent, ...config.kpis].filter(Boolean).map(key => { const sl = dashSlotOf(key), def = dashKpiDef(sl.id);
    return dashKpiVisible(def) ? {key, def, ctx:ctxOf(sl.level)} : null; }).filter(Boolean);
  const shownWidgets = config.widgets.filter(w => !w.hidden).map(w => { const sl = dashSlotOf(w.id), def = dashWidgetDef(sl.id);
    const title = def && dashLabel(def, sl.level);
    return dashWidgetVisible(def) ? {id:w.id, width:def.width, label:title, render:() => def.render({...ctxOf(sl.level), title})} : null; }).filter(Boolean);
  // Rearranging: the four KPIs after the pinned one, and the shown widgets, move by drag; any of
  // the four can be pinned as first (the pinned one takes its place).
  const arrangeKpis = arranging && {
    onReorder:(ids) => setArranging(c => ({...c, kpis:[...ids, ...c.kpis.filter(x => !ids.includes(x))]})),
    onPin:(id) => setArranging(c => ({...c, prominent:id, kpis:c.kpis.map(x => x === id ? c.prominent : x)})),
  };
  /* My Day (2026-11-26): its KPI cards — Personal, read over the period picked here, cards or graph —
     and the Personal dashboard widgets it shows (myDay.jsx MyDayPage). */
  const renderMyDayKpis = (slotKeys) => { const items = slotKeys.map(key => { const def = dashKpiDef(dashSlotOf(key).id); return def && dashKpiVisible(def) ? {key, def, ctx:ctxOf('personal')} : null; }).filter(Boolean);
    if(!items.length) return null;
    return <div style={{display:'flex', flexDirection:'column', gap:16}}>
      <div style={{display:'flex', alignItems:'center', gap:10, flexWrap:'wrap'}}>
        <DateFilter value={filter} onChange={setFilter}/><div style={{flex:1}}/>
        {dashGraphCan() && <DashViewSwitch value={view} onChange={setView}/>}
      </div>
      {view === 'graph' && dashGraphCan() ? <TrendChart data={ctxOf('personal').data} range={range} level="personal"/> : <DashKpiRow items={items} replay={range.join('-')}/>}
    </div>; };
  const renderDashWidget = (id) => { const def = dashWidgetDef(id); return def && dashWidgetVisible(def) ? def.render({...ctxOf('personal'), title:dashLabel(def, 'personal')}) : null; };
  // The shown widgets take the new order; hidden ones keep their places.
  const arrangeWidgets = arranging && {onReorder:(ids) => setArranging(c => {
    const moved = new Set(ids); let k = 0;
    return {...c, widgets:c.widgets.map(w => { if(!moved.has(w.id)) return w; const id = ids[k++]; return c.widgets.find(x => x.id === id); })};
  })};
  // Back from a list, the dashboard is where it was left.
  const page = React.useRef(null), listOpen = !!(drill && drill.q), wasOpen = React.useRef(listOpen);
  React.useLayoutEffect(() => { if(wasOpen.current && !listOpen && page.current){ const to = DASH_SCROLL[mode] || 0; page.current.scrollTop = to; requestAnimationFrame(() => { if(page.current) page.current.scrollTop = to; }); } wasOpen.current = listOpen; }, [listOpen]);
  // The list or glance in the address: its rows, the record in the glance and what opens from it.
  const open = drill && rd[drill.level] ? {...drill, c:rd[drill.level]} : null, listQ = open && (open.q || open.a.g), listA = open ? (({g, ...a}) => a)(open.a) : {};
  const rows = open && listQ && RD_LISTS[listQ] ? listed.current || rdRun(open.c, listQ, listA).rows.filter(x => x.o && recordSeen(x.o, x.rid)) : [];
  const row = open && open.row ? rows.find(x => x.id === open.row) || (() => { const x = open.c.ix.byId.get(open.row); return x && recordSeen(x.o, x.rid) ? x : null; })() : null;
  const openFull = () => { LIST_WALK[row.o] = [...new Set(rows.filter(x => x.o === row.o).map(x => x.rid))]; hub.openRecord(row.o, row.rid, 'full'); };
  return (<RdDrillCtx.Provider value={preview || arranging ? null : drillApi}>
    {open && open.q && <RdListPage key={`${open.q}|${open.level}`} drill={{...open, a:listA}} c={open.c} filter={filter} backTo={mode === 'day' ? 'My Day' : 'Dashboard'} onBack={()=>out(null)}
      setFilter={(f)=>{ setFilter(f); setSub(rdFormat({...drill, period:rdPeriodText(f)})); }} onNarrow={(a)=>{ listed.current = null; setSub(rdFormat({...drill, a})); }}
      onGlance={(x, list)=>{ if(!x.o){ setUser(x.name); return; } listed.current = list; go({...drill, row:x.id}); }}/>}
    {row && <RdGlance row={row} list={rows} c={open.c} tone={listQ ? rdOf(RD_LISTS[listQ].tone, listA) : 'people'} why={listQ && RD_LISTS[listQ].why && rows.includes(row) ? RD_LISTS[listQ].why(row) : null}
      onStep={(x)=>x && setSub(rdFormat({...drill, row:x.id}))} onClose={()=>out(drill.q ? {...drill, row:null} : null)} onOpen={openFull}/>}
    <div ref={page} onScroll={(e)=>{ if(e.currentTarget.offsetParent !== null) DASH_SCROLL[mode] = e.currentTarget.scrollTop; }} style={{flex:1, minHeight:0, overflowY:'auto', ...WORKFLOW_CANVAS, ...(LOOK_ON ? {backgroundImage:'none'} : {}), ...(open && open.q ? {display:'none'} : {})}}>
      <div style={{maxWidth:1280, margin:'0 auto', padding: LOOK_ON ? '28px 44px 48px' : '36px 56px 56px', display:'flex', flexDirection:'column', gap: LOOK_ON ? 20 : 28}}>
        {<div style={{display:'flex', alignItems:'flex-end', gap:16, flexWrap:'wrap'}}>
          <div style={{flex:1, minWidth:200, ...(LOOK_ON ? {display:'flex', alignItems:'baseline', gap:7, alignSelf:'center'} : {})}}>
            <div style={LOOK_ON ? {fontSize:22, fontWeight:500, letterSpacing:-.4, color:T.gray600} : {fontSize:15, color:T.gray600}}>{dashGreeting(today)},</div>
            <div style={{fontSize: LOOK_ON ? 22 : 32, fontWeight:600, color:T.attioText, letterSpacing: LOOK_ON ? -.4 : -.5, marginTop: LOOK_ON ? 0 : 4}}>{firstName}</div>
          </div>
          {/* My Day: Call Next Lead, on the greeting's right (myDay.jsx) — it calls To Contact's next lead, so only with the My Day widget (not a case manager's). */}
          {mode === 'day' && (preview || myDayWidgetCan('myDay')) && <MyDayCallNext hub={hub}/>}
        </div>}
        {/* Ask Spring under the greeting; a separator, 30px either side, before the dashboard's controls. */}
        <div style={{display:'flex', flexDirection:'column', gap: LOOK_ON ? 20 : 30}}>
          {springCan('dashboard') && <SpringAsk onAsk={(q, files)=>openSpring(q, files)}/>}
          {mode === 'full' && !LOOK_ON && <div role="separator" style={{height:1, background:T.borderStrong}}/>}
        {mode !== 'day' && <div style={{display:'flex', flexDirection:'column', gap:16}}>
          {/* The date filter on the left; Layout Settings and the KPIs / Graph switcher on the right of the same row. */}
          <div style={{display:'flex', alignItems:'center', gap:10, flexWrap:'wrap'}}>
            <DateFilter value={filter} onChange={setFilter}/>
            {pickTeam && !arranging && <div style={{width:180}}><Dropdown required value={teamId} ariaLabel="Team" options={teams.map(t => ({value:t.id, label:t.name}))} onChange={setTeamPick} controlStyle={dashSelect}/></div>}
            <div style={{flex:1}}/>
            {/* Dashboard Layout Settings — everyone's own: KPIs, widgets and Rearrange. */}
            {/* All KPIs — every KPI and its value, for everyone. */}
            {!arranging && !!offer.kpis.length && <AllKpisButton onClick={()=>setAllKpisOpen(true)}/>}
            {!arranging && !preview && layoutEd.any && <ViewSettingsButton onClick={()=>layoutEd.open()}/>}
            {dashGraphCan() && !arranging && !!kpiItems.length && <DashViewSwitch value={view} onChange={setView}/>}
          </div>
          {/* Rearranging: a bar to finish (Done saves; Cancel leaves it as it was). */}
          {arranging && (
            <div style={{display:'flex', alignItems:'center', gap:10, padding:'10px 14px', borderRadius:12, background:'#fff', border:`1px solid ${T.borderStrong}`}}>
              <Icon name="dragHandle" size={14} color={T.gray600}/>
              <span style={{flex:1, fontSize:13, color:T.attioText}}>Rearranging</span>
              <StSecondary label="Cancel" onClick={()=>setArranging(null)}/>
              <StCta label="Done" onClick={()=>{ layoutEd.applyTo(arrangeTarget, normalizeDashConfig(arranging, offer)); setArranging(null); }}/>
            </div>
          )}
          {/* The Graph reads the level of the KPI pinned first. */}
          {view === 'graph' && dashGraphCan() && !arranging && kpiItems.length ? <TrendChart data={ctxOf(lead).data} range={range} level={lead}/>
            : <DashKpiRow items={kpiItems} replay={`${range.join('-')}|${teamId || ''}`} arrange={arrangeKpis}/>}
        </div>}
        </div>
        {/* The widgets, in the three-column grid — on My Day, the day itself (myDay.jsx). */}
        {mode === 'day' ? <MyDayPage hub={hub} renderKpis={renderMyDayKpis} renderDashWidget={renderDashWidget} preview={preview}/> : <DashWidgetGrid items={shownWidgets} ctx={pageCtx} arrange={arrangeWidgets}/>}
      </div>
      {allKpisOpen && <AllKpisPanel ctxOf={ctxOf} offer={offer} level={lead} filter={filter} onClose={()=>setAllKpisOpen(false)}/>}
      {layoutEd.isOpen && <DashViewSettingsModal key={layoutEd.target} config={layoutEd.draft} offer={offer} onClose={layoutEd.close}
        onApply={(c)=>layoutEd.apply(normalizeDashConfig(c, offer))} layoutBar={layoutEd.picker} footerLeft={layoutEd.footerLeft}
        onRearrange={(c)=>{ setArrangeTarget(layoutEd.target); layoutEd.close(); setView('kpis'); setArranging(normalizeDashConfig(c, offer)); }}/>}
      {layoutEd.modals}
      {stub && <StubPanel title={stub} onClose={()=>setStub(null)}/>}
    </div>
    {user && <OwnerProfilePanel key={user} name={user} fixed onClose={()=>setUser(null)}/>}
  </RdDrillCtx.Provider>);
}

/* Settings → Layout Settings (2026-12-21): the Dashboard's shared layouts — the one for Everyone and
   the Teams & People ones — edited there: this Layout Settings on the layout picked (`target`:
   'company', 'people:<id>', or 'new'), without Rearrange (that's on the page); a person's own isn't here. */
function DashboardLayoutEditor({target, onClose}){
  const hub = useRecordHub(), me = accessUser(), offer = dashOffer();
  const ed = useLayoutEditor({place:'dashboardLayout', part:'dashboard', sharedOnly:true, keep:(next, stored) => dashKeepUnseen(next, stored, offer),
    prep:(v, as) => normalizeDashConfig(as && as.reader ? dashAtOwnLevels(v, offer) : v, offer),
    company:{get:() => dashCompanyOf(hub, me), set:(c) => hub && hub.setLayouts(all => ({...(all || {}), dashboardLayout:{...((all || {}).dashboardLayout || {}), company:{...((((all || {}).dashboardLayout) || {}).company || {}), dashboard:c}}}))}});
  const opened = React.useRef(false);
  React.useEffect(() => { if(!opened.current){ opened.current = true; ed.open(target); } else if(!ed.isOpen) onClose(); }, [ed.isOpen]);
  return <>
    {ed.isOpen && <DashViewSettingsModal key={ed.target} config={ed.draft} offer={offer} onClose={ed.close}
      onApply={(c)=>ed.apply(normalizeDashConfig(c, offer))} layoutBar={ed.picker} footerLeft={ed.footerLeft}/>}
    {ed.modals}
  </>;
}

Object.assign(window, {DashboardLayoutEditor, dashAtOwnLevels, dashLevelFor, useDashList, DashSearch, dashNoMatch, dashPermissionRows, DashboardPage, dashBusinessData, dashPeriodRange, USER_STATS, userStat, userStatsAllTime, userStatPerson, useDashBusinessData, UserStatistics, UserStatTrend, DASH_FILTERS});
