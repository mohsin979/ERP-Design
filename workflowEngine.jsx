/* HOF Pulse ERP — Workflow engine (pipelines first).

   Leads (2026-11-27): a lead in one of Leads' manual pipelines is seen in it, as a deal is in its
   own (stage triggers, Move to Stage / Specific Pipeline) — and still in Type of Lead (`alsoIn`,
   `typeEnteredAt`): each workflow sees the lead in its own pipeline (recordSeenIn / seenRecords), a
   Type of Lead change is a stage change there (events, timers, blocks, violations, history), and a
   move in one pipeline leaves the other's alone (onStageChange `stillThere`). A lead in none: Type of Lead.

   Workflow Violation card (2026-12-15, Mohsin — the dev build's card was missing these): the record's
   name opens its side panel (EventRecordLink `panel`); Owner — the record owner, whom the violation
   follows (it was "Responsible"); Violated By — what set it off, kept on every run (`by`) and violation (`causedBy`): the person
   whose change started it (`actorName`, so Act As reads "Ali Noor (Compliance)"), a workflow's change its
   workflow, a form submission or a received email, a timer its time rule, "already true when the
   workflow was turned on" for a run started then (causeOfChain, timeCause, activityCause); View
   Evaluation opens the run's journey. A person's name (Owner, Violated By) opens their user side panel
   (OwnerProfilePanel); a workflow's name, its builder. The sample CRM gets two sample workflows on Type of Lead (New
   Records only) and three violations of Mustafa's leads once (`sampleViolations`, flag `mockViolations`).

   Precedence (2026-12-01): Company-wide workflows outrank Team ones, Team ones Personal ones
   (`workflowLevelRank`, by Applies To). For one event, higher levels run first; a lower one's change
   to the same owner, stage, pipeline or property of the same record is skipped (`claimsRef`).

   Four separate, connected concepts:
     Triggers   — the workflow's WHEN (workflows.jsx). Stage triggers run in this build: Stage
                  Entry, Stage Exit, Stage Movement Forward / Backward, Stay at Stage.
     Conditions — secondary rules checked when the trigger fires (Stage Entry, Stage Exit and
                  Stay at Stage only): record properties, pipeline state, the deal's activity
                  counts and activity attributes. {match:'all'|'any', rules:[rule | group]} —
                  groups can nest later.
     Actions    — the workflow's THEN; each step runs Automatically or Prompts the record owner
                  (the same action, one setting).
     Events     — structured records of what happened: {id, type, at, objectId, recordId,
                  pipelineId, attrs, chain}. Stage changes from the board, the Edit deal form and
                  workflow actions all produce them; an action's event can trigger another
                  workflow (chain depth ≤ 5, a workflow never runs twice for the same deal in one
                  chain — "Loop prevented").

   Record events also come from outside a record's own changes: Customer Profile, Accounting and
   the owner's User Properties (emitScoped), the days passing (overdue payments —
   checkOverduePayments) and the duplicate check (Record Is Duplicated — the merge watch). The
   action Merge Record merges the record's merge case by its rules (App's merge, merge.jsx).

   Deal pipelines only. Forward / Backward compare the pipeline's ordered stages; closed stages
   (Stage Type Won, Lost or Undecided — board.jsx) are outside that order. Every deal keeps when it entered its
   stage (stageEnteredAt), whether or not any workflow uses it.

   Runs are execution instances, separate from the workflow they came from (which can change):
   {id, workflowId, version, trigger, dealId, chain, status, steps:[{actionId, status, dueAt,
   result}]}. Delayed steps (an action's wait) and Stay at Stage checks are scheduled and run when
   due; "Run now" brings one forward. Either way the deal is re-checked first (still in the stage,
   conditions still true). A failed step is logged and the others continue; nothing retries on its
   own (Retry is manual). Turning a workflow off cancels its scheduled steps — and its emails still
   scheduled; editing keeps them, and they run against the new version. A workflow's scheduled email
   is sent only while it still applies (the workflow on, the record still in the stage / context).
   The run history keeps the latest 400 finished runs; live ones are never dropped.

   Prompts go to the record owner — the owner now (they move with a reassignment): shown on the
   deal's board card and in their notification bell; each opens a small modal (complete or dismiss).
   A deleted record's open prompts end, Not applicable. A record created straight into a stage Block
   Stage Entry guards is created there, with a violation for its owner. Everything here — workflows,
   pipelines, deals, their activities, events, runs, prompts, notifications — is saved in this
   browser.

   First Owner Status (2026-11-27): an Owner Property — the account status of the owner of the
   record's oldest duplicate (its own owner's without one); changes as that user's status or that
   record's owner changes (emitScoped), and, as a state, holds with Record Is Duplicated under All.
   Assign Record Owner (2026-12-21: three methods — workflows.jsx assignConfigOf) goes in turn through
   teams' members (the unticked left out) and people (assignRotation), by its Assignment Volume:
   one at a time, or batches of 25 / 100 / 200 per user (nextInTurn).

   IF / ELSE IF (2026-11-27; workflows.jsx workflowIfBranches): each branch is evaluated as a one-IF
   workflow (its view carries `ifBranchId` / `ifBranchIndex`). An event's branches are matched,
   then checked left to right: the first whose triggers hold runs (fire → true) and the rest don't.
   A branch's own timer (Stay at Stage, not changed for…) runs only while no branch before it holds
   as the record is (earlierBranchHolds). All progress is per branch ("<wf>~<branch>:<record>"), and
   a branch running clears the others' for that record. Block Stage Entry, the All Records backfill
   and Company-wide users: the first branch that holds decides. Runs, prompts and their events keep
   `ifBranchId` and name it (`ifBranch`: "IF", "ELSE IF 1" …) — Runs tab, the automation line, the
   notification, the violation's rule, the revert's activity; executing, reverting and explaining
   read that branch. Notify's `teams`: each team's activated members (workflows.jsx notifyTeamMembers).

   Log Call (2026-11-20): the prompt asks a Not Qualified Reason under the outcome Connected, not
   qualified — kept on the call and set on the lead (the record, or its person): logCallOn.
    A person's change can be undone from its message for 8 seconds: withUndo (2026-12-23). */

const WF_DAY = 86400000;
const WF_UNIT_MS = {Hours:WF_DAY / 24, Days:WF_DAY, Weeks:7 * WF_DAY, Months:30 * WF_DAY, Years:365 * WF_DAY};
const wfDurationMs = (d) => (Number(d && d.amount) || 0) * (WF_UNIT_MS[d && d.unit] || WF_DAY);
/* A sequence's emails go one after another: each one's delay counts from the email before it, so
   its schedule from enrolment is the sum of the delays so far (in hours when any step is in hours,
   else days; a month is 30 days); a step's time of day stays its own. An email on a Specific Date
   (`when:'date'`, 2026-11-16) goes that day, and the emails after it count from that day: their
   schedule carries the `date` it counts from. */
const sequenceSchedules = (seq) => {
  const steps = (seq && seq.emails) || [], inHours = steps.some(e => e.when !== 'date' && (e.delay || {}).unit === 'Hours');
  const per = {Hours:1, Days:24, Weeks:168, Months:720};
  let total = 0, date = '';
  return steps.map(e => { const d = e.delay || {};
    if(e.when === 'date' && e.date){ date = e.date; total = 0; }
    else total += (Number(d.amount) || 0) * (per[d.unit] || 24);
    return {amount: inHours ? total : total / 24, unit: inHours ? 'Hours' : 'Days', time:d.time || '', ...(date ? {date} : {}), ...(e.window && e.window.from ? {window:e.window} : {})}; });
};
/* A sequence's sending rules (templates.jsx, 2026-11-17), applied as its emails are scheduled, one
   after another (sequenceSendTimes): an email's time window — it goes at a time within it, that
   day (the next day once the window has passed); Skip Weekends — an email due on a Saturday or
   Sunday goes on the Monday instead, and the emails after it count from there. Skip Weekends
   doesn't apply to a sequence with a Specific Date email. */
const SEQ_WEEKEND = [0, 6];
const sequenceSkipsWeekends = (seq) => !!(seq && seq.skipWeekends && !(seq.emails || []).some(e => e.when === 'date'));
function sequenceSendTimes(emails, skipWeekends, now = Date.now()){
  let shift = 0;
  return emails.map(e => {
    let immediate = !!e.immediate;
    const s = e.schedule || {}, w = s.window;
    if(immediate && !w && !(skipWeekends && SEQ_WEEKEND.includes(new Date(now).getDay()))) return {immediate:true, at:new Date(now)};
    const at = immediate ? new Date(now) : scheduledSendAt(s, false);
    at.setTime(at.getTime() + shift);
    if(w && w.from){
      const [h, m] = w.from.split(':').map(Number), span = (Number(w.hours) || 1) * 60;
      const place = () => at.setHours(h, m + Math.floor(Math.random() * span), 0, 0);
      place();
      if(at.getTime() <= now){ at.setDate(at.getDate() + 1); place(); }
    }
    if(skipWeekends && SEQ_WEEKEND.includes(at.getDay())){
      const days = at.getDay() === 6 ? 2 : 1;
      at.setDate(at.getDate() + days); shift += days * WF_DAY;
    }
    return {immediate:false, at};
  });
}
// When a scheduled email goes: its delay from now — or from its schedule's date (that day at 9:00 AM, else its own time of day).
const scheduledSendAt = (schedule, immediate) => {
  const s = schedule || {}, at = new Date(s.date && !immediate ? new Date(`${s.date}T09:00:00`).getTime() + wfDurationMs(s) : Date.now() + (immediate ? 0 : wfDurationMs(s)));
  if(!immediate && s.time){ const [h, m] = s.time.split(':').map(Number); at.setHours(h, m, 0, 0); }
  return at;
};
const wfNewId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const WF_MAX_DEPTH = 5;
const WF_STAGE_EVENTS = ['stageEntry', 'stageExit', 'stageForward', 'stageBackward'];
const WF_PROPERTY_EVENTS = ['propertyCreated', 'propertyUpdated', 'propertyCleared'];

/* ── Pipelines: ordered stages and moves ── */
const pipelineById2 = (data, id) => (data.pipelines || []).find(p => p.id === id);
const orderedStages = (pipeline) => ((pipeline && pipeline.stages) || []).filter(s => !isClosedStage(s));
const stageLabelOf = (data, pipelineId, stageId) => (((pipelineById2(data, pipelineId) || {}).stages || []).find(s => s.id === stageId) || {}).label || '';
// 'forward' | 'backward' | null (same stage, or either end outside the ordered stages). Entering a
// closed stage (Won, Lost, Undecided — e.g. Deal Won, Deal Lost) from any other stage moves forward.
const stageMoveDirection = (pipeline, from, to) => {
  if(from && to && from !== to && ((pipeline && pipeline.stages) || []).some(s => s.id === to && isClosedStage(s))) return 'forward';
  const ids = orderedStages(pipeline).map(s => s.id);
  const a = ids.indexOf(from), b = ids.indexOf(to);
  if(a < 0 || b < 0 || a === b) return null;
  return b > a ? 'forward' : 'backward';
};
const adjacentStage = (pipeline, stageId, dir) => {
  const ids = orderedStages(pipeline).map(s => s.id);
  const i = ids.indexOf(stageId);
  if(i < 0) return null;
  return ids[dir === 'forward' ? i + 1 : i - 1] || null;
};
const workflowTitle = (data, w) => {
  // A whole workflow: its trigger's title, or its triggers' names when it has several.
  if(!w.trigger && w.triggers){
    const views = workflowTriggerViews(w);
    if(views.length === 1) return workflowTitle(data, views[0]);
    return views.map(v => (workflowTrigger(v.trigger) || {}).label).filter(Boolean).join(' + ') || 'Workflow';
  }
  const t = workflowTrigger(w.trigger);
  // Property triggers are named by their property, stage triggers by their stage.
  const what = !w.context ? '' : t && t.group === 'stage' ? stageLabelOf(data, workflowPipeline(w), workflowStage(w)) : triggerDetail(data, w);
  return [t ? t.label : 'Workflow', what].filter(Boolean).join(' · ');
};

/* ── People ── */
const userName = (data, id) => ((data.users || []).find(u => u.id === id) || {}).name || '';
const teamLeadOf = (data, userId) => {
  const u = (data.users || []).find(x => x.id === userId);
  const t = u && (data.teams || []).find(x => x.id === u.teamId);
  return t ? t.leadId : null;
};
// 'recordOwner' / 'ownerTeamLead' / a user id → a user id (or null).
const resolvePerson = (data, deal, v) => v === 'recordOwner' ? deal.owner : v === 'ownerTeamLead' ? teamLeadOf(data, deal.owner) : v || null;
const currentUserId = (data) => ((data.users || []).find(u => u.name === CURRENT_USER.name) || {}).id || null;

/* ── Conditions ── a reusable registry of fields. Each field has a kind (its operators) and reads
   its value from the evaluation env {data, deal, acts, previousStage, change}: `get(env)` → the
   value, or `has(env, v)` → whether any matching activity exists. Fields come from the workflow's
   object and context, and from its trigger (a property trigger adds Previous / New value).
   New fields are added here; the editor and the engine read the same list. */
const CONDITION_OPERATORS = {
  text:   [{id:'equals', label:'Is'}, {id:'notEquals', label:'Is not'}, {id:'contains', label:'Contains'}, {id:'notContains', label:'Does not contain'},
           {id:'isEmpty', label:'Is empty', noValue:true}, {id:'isNotEmpty', label:'Is not empty', noValue:true}],
  number: [{id:'equals', label:'Equals'}, {id:'notEquals', label:'Does not equal'}, {id:'gt', label:'Greater than'}, {id:'lt', label:'Less than'},
           {id:'isEmpty', label:'Is empty', noValue:true}, {id:'isNotEmpty', label:'Is not empty', noValue:true}],
  date:   [{id:'gt', label:'Is after'}, {id:'lt', label:'Is before'}, {id:'equals', label:'Is on'}, {id:'notEquals', label:'Is not on'},
           {id:'isEmpty', label:'Is empty', noValue:true}, {id:'isNotEmpty', label:'Is not empty', noValue:true}],
  select: [{id:'equals', label:'Is'}, {id:'notEquals', label:'Is not'}, {id:'isEmpty', label:'Is empty', noValue:true}, {id:'isNotEmpty', label:'Is not empty', noValue:true}],
  choice: [{id:'equals', label:'Is'}, {id:'notEquals', label:'Is not'}],
  count:  [{id:'gte', label:'Is at least'}, {id:'gt', label:'Is more than'}, {id:'equals', label:'Equals'}, {id:'lt', label:'Is less than'}],
  find:   [{id:'contains', label:'Contains'}, {id:'notContains', label:'Does not contain'}],
};
const CALL_OUTCOME_VALUES = [...new Set([...SYSTEM_CALL_OUTCOMES, ...LOG_CALL_OUTCOMES])];
// A property's kind for the condition's shape (its operators, matching and value come from its type — propertyTypes.jsx).
const conditionKind = (propType) => ({number:'number', amount:'number', date:'date', choice:'select', multi:'select'})[propertyCompare(propType)] || 'text';
/* A condition field as a property: the record's own carry theirs (`prop`); Customer Profile,
   Accounting and User metrics by their kind. Activity counts and template checks aren't
   properties — they keep their own operators (CONDITION_OPERATORS). */
const KIND_PROPERTY_TYPE = {number:'Number', text:'Single-Line Text', select:'Single Selection', date:'Date'};
const fieldProperty = (f) => !f ? null : f.prop ? f.prop : KIND_PROPERTY_TYPE[f.kind] ? {type:KIND_PROPERTY_TYPE[f.kind], label:f.label, options:f.options} : null;
const fieldOperators = (f, opts) => { const p = fieldProperty(f); return p ? propertyOperators(p, opts) : (f ? CONDITION_OPERATORS[f.kind] || [] : []); };
// A field's operator by id — its type's (no Changed here: those are the trigger's), else one saved before.
const fieldOperatorOf = (f, id) => f && (fieldOperators(f, {withChange:false}).find(o => o.id === id) || (CONDITION_OPERATORS[f.kind] || []).find(o => o.id === id)) || null;
const latest = (acts, test) => acts.find(test) || {};   // activities are newest first
const isSentEmail = (a) => a.type === 'email' && a.direction === 'sent' && a.status !== 'scheduled' && !emailInternal(a);
const opts = (list) => list.map(v => typeof v === 'string' ? {value:v, label:v} : v);
const countField = (key, group, label, test) => ({key:`count:${key}`, group, label, kind:'count', get:(env) => env.acts.filter(test).length});
/* Activity fields — on the record's own activities. */
const activityConditionFields = (data) => [
  // Emails
  countField('emailsSent', 'Emails', 'Emails Sent', isSentEmail),
  countField('emailsScheduled', 'Emails', 'Scheduled Emails', (a) => a.type === 'email' && a.status === 'scheduled'),
  {key:'emailTemplateSent', group:'Emails', label:'Email Template Sent', kind:'choice', options:emailTemplatesOf(data).map(t => ({value:t.id, label:t.name})),
   has:(env, v) => env.acts.some(a => isSentEmail(a) && a.templateId === v)},
  {key:'lastEmailTemplate', group:'Emails', label:'Last Email Template', kind:'choice', options:emailTemplatesOf(data).map(t => ({value:t.id, label:t.name})),
   get:(env) => latest(env.acts, isSentEmail).templateId || ''},
  // Calls
  countField('calls', 'Calls', 'Calls', (a) => a.type === 'call'),
  countField('callsNoAnswer', 'Calls', 'Calls · No answer', (a) => a.type === 'call' && a.outcome === 'No answer'),
  countField('callsConnected', 'Calls', 'Calls · Connected', (a) => a.type === 'call' && a.outcome === 'Connected'),
  {key:'lastCallOutcome', group:'Calls', label:'Last Call Outcome', kind:'choice', options:opts(CALL_OUTCOME_VALUES), get:(env) => latest(env.acts, a => a.type === 'call').outcome || ''},
  {key:'lastCallDirection', group:'Calls', label:'Last Call Direction', kind:'choice', options:[{value:'outbound', label:'Outbound'}, {value:'inbound', label:'Inbound'}],
   get:(env) => latest(env.acts, a => a.type === 'call').direction || ''},
  {key:'lastCallDuration', group:'Calls', label:'Last Call Duration (min)', kind:'number', get:(env) => { const c = latest(env.acts, a => a.type === 'call'); return c.type ? (c.durationMin || 0) : ''; }},
  // Meetings
  countField('meetings', 'Meetings', 'Meetings', (a) => a.type === 'meeting'),
  countField('meetingsUpcoming', 'Meetings', 'Upcoming Meetings', (a) => a.type === 'meeting' && new Date(a.scheduledFor || a.at).getTime() > Date.now()),
  {key:'lastMeetingPlatform', group:'Meetings', label:'Last Meeting Platform', kind:'choice', options:opts([...new Set([...MEETING_PROVIDERS.map(p => p.label), ...MEETING_PLATFORMS])]),
   get:(env) => latest(env.acts, a => a.type === 'meeting').platform || ''},
  // Tasks
  countField('tasksOpen', 'Tasks', 'Open Tasks', (a) => a.type === 'task' && isTaskOpen(a)),
  countField('tasksOverdue', 'Tasks', 'Overdue Tasks', (a) => isOverdue(a)),
  countField('tasksCompleted', 'Tasks', 'Completed Tasks', (a) => a.type === 'task' && !isTaskOpen(a)),
  {key:'openTaskType', group:'Tasks', label:'Open Task Type', kind:'choice', options:opts(TASK_TYPES), has:(env, v) => env.acts.some(a => a.type === 'task' && isTaskOpen(a) && a.taskType === v)},
  {key:'lastTaskStatus', group:'Tasks', label:'Last Task Status', kind:'choice', options:TASK_STATUSES.map(s => ({value:s.key, label:s.label})),
   get:(env) => latest(env.acts, a => a.type === 'task').status || ''},
  // Notes
  countField('notesAdded', 'Notes', 'Notes Added', (a) => a.type === 'note'),
  {key:'lastNote', group:'Notes', label:'Last Note', kind:'find', get:(env) => richTextPlain(latest(env.acts, a => a.type === 'note').body || '')},
];
/* Records the engine runs on — Contacts, Deals and Customers — are told apart by their id ('cust-…'
   is a customer, 'deal-…' a deal, a number a contact; store.jsx), so a run, violation or event names
   its record by id alone (a contact's as a string, '12'). An activity carries its record's key
   (`contactId` / `dealId` / `customerId`). */
const recordObjectOf = (id) => { const s = String(id ?? ''); return s.startsWith('cust-') ? 'customers' : /^\d+$/.test(s) ? 'contacts' : 'deals'; };
const recordKey = (id) => { const o = recordObjectOf(id); return o === 'customers' ? {customerId:id} : o === 'contacts' ? {contactId:Number(id)} : {dealId:id}; };
// A record's noun as the workspace names its type (HOF Partners: "lead").
const recordNoun = (id) => { const o = recordObjectOf(id); return typeNoun(o, ({customers:'customer', contacts:'lead', deals:'deal'})[o]); };
// Objects whose records have activity (the activity conditions apply to them).
const ACTIVITY_RECORD_OBJECTS = ['contacts', 'deals', 'customers'];
/* ── Data scopes (property triggers) ── a property trigger reads one of four sets of properties:
     record     — the record's own properties;
     profile    — its Customer Profile (child data of the person: a contact's own; a deal's or a
                  customer's contact's) — each profile field, and each profile template's score;
     accounting — its Accounting (child data: every installment of its payment terms; a trigger
                  holds when ANY installment, or set of payment terms, matches);
     owner      — its owner's Owner Properties ("User Property" until 2026-11-27: the sales professional's
                  profile — mock values until HRMS provides them — and First Owner Status). Company-wide, an
                  Owner Property trigger reads each user's.
   One property-trigger mechanism for all four; the scope says where the property belongs. The
   engine keeps the live profile and accounting data here (WF_LIVE). */
let WF_LIVE = {profiles:{}, facts:{}, accounting:[], users:[], forms:[]};
/* A form submission as workflows see it — the one that created the record. The form's saved list
   (WF_LIVE.forms), else the submission just made (before its list is saved): `WF_FORM_SUBS` once
   its record exists, `WF_FORM_PENDING` while the record is being created. */
const WF_FORM_SUBS = new Map();   // "<object>:<id>" → {form, submission}
let WF_FORM_PENDING = null;        // {form, submission} while its record is created
function recordFormSubmission(rec){
  if(!rec) return null;
  const object = recordObjectOf(rec.id), key = `${object}:${object === 'contacts' ? Number(rec.id) : rec.id}`;
  if(WF_FORM_SUBS.has(key)) return WF_FORM_SUBS.get(key);
  // A merged record carries several: the earliest created it (formSubmissionIndex).
  const hits = (WF_LIVE.forms || []).flatMap(f => (f.submissions || []).filter(x => x.object === object && String(x.recordId) === String(rec.id)).map(s => ({form:f, submission:s})));
  if(hits.length) return hits.reduce((a, b) => (new Date(b.submission.at).getTime() || 0) < (new Date(a.submission.at).getTime() || 0) ? b : a);
  return WF_FORM_PENDING && WF_FORM_PENDING.submission.object === object ? WF_FORM_PENDING : null;
}
/* The Form properties (Property Events → Form Property, and conditions): Form Name, Form
   Submission Date, Submission Source and each form's answers ("<Form> · <field>") — read from the
   submission that created the record. A record no form created has none (empty). */
const FORM_TRIGGER_FIELDS = () => {
  const sub = (env) => recordFormSubmission(env.deal);
  const answer = (f, fd) => (env) => { const s = sub(env); return s && s.form.id === f.id ? ((s.submission.answers || {})[fd.id] ?? '') : ''; };
  return [
    {key:'formName', label:'Form Name', kind:'select', options:(WF_LIVE.forms || []).map(f => ({value:f.name, label:f.name})), get:(env) => { const s = sub(env); return s ? s.form.name : ''; }},
    {key:'formSubmittedAt', label:'Form Submission Date', kind:'date', get:(env) => { const s = sub(env); return s ? s.submission.at : ''; }},
    {key:'formSource', label:'Submission Source', kind:'select', options:FORM_SUBMISSION_SOURCES.map(x => ({value:x.value, label:x.value})), get:(env) => { const s = sub(env); return s ? formSubmissionSource(s.submission) : ''; }},
    ...(WF_LIVE.forms || []).filter(f => !f.deleted).flatMap(f => (f.fields || []).map(fd => { const p = formFieldProperty(fd);
      return {key:`ans~${f.id}~${fd.id}`, label:`${f.name} · ${fd.label || 'Untitled field'}`, kind:conditionKind(p), prop:{...p, key:`ans~${f.id}~${fd.id}`}, options:(p.options || []).map(o => ({value:o, label:o})), get:answer(f, fd)}; })),
  ];
};
// A record's Form Name / Form Submission Date (derived record properties; undefined for any other).
const formRecordValue = (key, rec) => {
  if(key !== 'formName' && key !== 'formSubmittedAt') return undefined;
  const s = recordFormSubmission(rec);
  return !s ? '' : key === 'formName' ? s.form.name : storePropertyValue({type:'Timestamp'}, new Date(s.submission.at));
};
/* Property history (2026-11-16): a changed property is kept on its record as a Property change —
   what it was and what it is now, by a person or a workflow (named). Not a merge's own changes
   (Records merged keeps those): it writes inside withoutPropertyHistory. */
/* Owner handover (2026-11-23). A record that has an owner isn't given to someone else at once: the
   change a person makes is held (setDealsTracked) — the record stays with its owner — and a handover
   is kept for the new owner to accept (engine state `handovers`, their bell; notifications.jsx
   HandoverPanel). Not held: a record with no owner yet, a person making themself the owner, a
   workflow's change, a merge, and a change allowed straight through for one record and owner
   (`allowDirectOwner` — accepting a handover, a leaving user's hand-over, an Undo). The Handover
   Note written on Edit Owner waits here for the handover it belongs to (`stageHandoverNote`). */
const WF_OWNER_DIRECT = new Map(), WF_HANDOVER_NOTES = new Map();   // '<record id>|<new owner id>' → until / {note, until}
const allowDirectOwner = (recordId, to) => WF_OWNER_DIRECT.set(`${recordId}|${to || ''}`, Date.now() + 5000);
const stageHandoverNote = (recordId, to, note) => { if(String(note || '').trim()) WF_HANDOVER_NOTES.set(`${recordId}|${to}`, {note:String(note).trim(), until:Date.now() + 5000}); };
const pendingHandover = (ctx, object, id) => (((ctx && ctx.state.handovers) || []).find(h => h.status === 'pending' && h.object === object && String(h.recordId) === String(id))) || null;
/* Undo right away (2026-12-23, Mohsin): a change a person makes to a record says so in the message at
   the bottom, with Undo — `withUndo(hub, run, say)` runs the change and shows it. While it runs, each
   change that comes through the engine's one write path (setDealsTracked, not a workflow's: those
   have a `chain`) is noted here; Undo puts back only what is still as the person left it, straight
   through (no handover, no Block Stage Entry), and both changes stay in the record's history. What a
   workflow did meanwhile — an email it sent — stays done. A change held or blocked says nothing.
   `say`: the message — text, or (changes, result) => text; none, it's named by what changed. */
let WF_UNDO_SINK = null, WF_UNDO = null, WF_UNDO_PUTTING = false;
function withUndo(hub, run, say){
  if(WF_UNDO_SINK || !WF_UNDO || !hub || !hub.toast) return run();
  const sink = WF_UNDO_SINK = [], engine = WF_UNDO; let res;
  try { res = run(); } finally { WF_UNDO_SINK = null; }
  const changes = engine.changes(sink), text = typeof say === 'function' ? say(changes, res) : say || engine.say(changes);
  if(!text) return res;
  if(!changes.length){ if(say) hub.toast(text); return res; }
  hub.toast(text, {label:'Undo', onClick:() => hub.toast(WF_UNDO.put(changes) ? 'Undone' : 'Changed since')});
  return res;
}
let WF_HANDOVER_BY = null;   // an accepted handover's owner change is kept as made by whoever handed it over
let WF_QUIET_HISTORY = false;
const withoutPropertyHistory = (fn) => { const was = WF_QUIET_HISTORY; WF_QUIET_HISTORY = true; try { return fn(); } finally { WF_QUIET_HISTORY = was; } };
// A property's value as the record shows it: an amount with its currency, a user by name; '' when blank.
const propertyValueText = (p, rec, raw) => { const ck = amountCurrencyKey(p), type = propertyTypeId(p.type);
  if(isBlank(raw)) return '';
  return ck ? moneyText(raw, rec[ck]) : type === 'User' ? userLabel(raw) : ['Date', 'Timestamp'].includes(type) ? String(raw) : String(formatPropertyValueOf(p, raw) ?? ''); };
// A record's Owner Assigned By (a derived record property, from its owner history; undefined for any other).
const ownerRecordValue = (key, rec) => key !== 'ownerAssignedBy' ? undefined : !rec ? '' : ownerDates(rec, (WF_LIVE.acts || {})[rec.id] || []).assignedBy;
/* The general worked-out properties (2026-11-27), on every record type, as their side panels show
   them: Owner Assignment Date, Next Activity Date, and Last Contacted on a deal or customer (a lead
   keeps its own). Undefined for any other property. */
const generalRecordValue = (key, rec) => {
  if(!rec || !['ownerAssigned', 'nextActivity', 'lastContacted'].includes(key)) return undefined;
  const acts = (WF_LIVE.acts || {})[rec.id] || [];
  if(key === 'ownerAssigned') return ownerDates(rec, acts).assigned;
  if(key === 'nextActivity') return nextActivityDate(acts);
  if(recordObjectOf(rec.id) === 'contacts') return undefined;
  const t = latestTouch(acts); return t ? fmtInfoDate(new Date(t.at)) : '';
};
/* A user's User Properties: their own properties (Settings → Properties → Users — Country,
   Language, Designation and any added), each with its type; then the system-generated metrics. */
const userPropertyFields = (data) => [
  ...(((data && data.properties) || WF_LIVE.properties || []).filter(p => p.objectId === 'users' && !p.archived).map(p => ({key:p.key, label:p.label, kind:conditionKind(p.type), prop:p}))),
  ...USER_METRIC_FIELDS.filter(f => !f.needs || workspaceHasType(f.needs))];
/* The statistics — the user's profile panel's (USER_STATS, dashboard.jsx), all-time, from the
   CRM's records. Averages in days or hours, as labelled. Deals by the workspace's name for them
   (HOF Partners: Leads); the Contact ones only where it has Contacts (`needs`). */
const wfDeal = () => typeSingular('deals', 'Deal'), wfDeals = () => typePlural('deals', 'Deals');
const USER_METRIC_FIELDS = [
  {key:'invoiceCash', label:'Total Invoice Cash'}, {key:'cashReceived', label:'Total Cash Received'}, {key:'cashForecasted', label:'Total Cash Forecasted'},
  {key:'dealsCreated', get label(){ return `Total ${wfDeals()} Created`; }}, {key:'dealsClosed', get label(){ return `${wfDeals()} Closed`; }},
  {key:'dealsWon', get label(){ return `${wfDeal()} Won`; }}, {key:'dealsLost', get label(){ return `${wfDeal()} Lost`; }},
  {key:'contactToClosed', get label(){ return `Lead to ${wfDeal()} Closed (days)`; }, needs:'contacts'}, {key:'contactToDeal', get label(){ return `Lead to ${wfDeal()} (days)`; }, needs:'contacts'},
  {key:'contactToCustomer', label:'Lead to Customer (days)', needs:'contacts'}, {key:'qualifiedToWon', get label(){ return `Qualified Client to ${wfDeal()} Won (days)`; }},
  {key:'responseTime', label:'Client Response Time (hours)'}, {key:'invoiceToCash', label:'Invoice to Cash (hours)'},
];
/* Total Leads / Deals / Customers Assigned (2026-12-21, Mohsin: "if the total lead assigned to that
   user is less than 50"): how many records of the type they own now — handed over or reassigned
   away, a record stops counting. */
USER_METRIC_FIELDS.push(
  {key:'leadsAssigned', get label(){ return `Total ${typePlural('contacts', 'Leads')} Assigned`; }, needs:'contacts'},
  {key:'dealsAssigned', get label(){ return `Total ${wfDeals()} Assigned`; }, needs:'deals'},
  {key:'customersAssigned', get label(){ return `Total ${typePlural('customers', 'Customers')} Assigned`; }, needs:'customers'});
USER_METRIC_FIELDS.forEach(f => { f.kind = 'number'; });
let OWNED_COUNTS_CACHE = null;
const ownedCountsOf = (u) => { const recs = WF_LIVE.records || [];
  if(!OWNED_COUNTS_CACHE || OWNED_COUNTS_CACHE.recs !== recs){ const by = {};
    recs.forEach(r => { if(!r.owner) return; const o = recordObjectOf(r.id), k = String(r.owner); by[k] = by[k] || {contacts:0, deals:0, customers:0}; if(o in by[k]) by[k][o]++; });
    OWNED_COUNTS_CACHE = {recs, by}; }
  const by = OWNED_COUNTS_CACHE.by, a = by[u.id] || {}, b = (u.name && u.name !== u.id && by[u.name]) || {};   // older records may hold the name
  const n = (o) => (a[o] || 0) + (b[o] || 0);
  return {leadsAssigned:n('contacts'), dealsAssigned:n('deals'), customersAssigned:n('customers')}; };
const USER_PROPERTY_FIELDS = USER_METRIC_FIELDS;   // the metrics (properties: userPropertyFields)
/* A user's User Properties (by id or name): what's set on the user (`profile`, else the value fixed
   per user), and their statistics — empty where there's nothing to average. */
const userPropertiesOf = (data, who) => { const u = (data.users || []).find(x => x.id === who || x.name === who);
  if(!u) return null;
  const stats = Object.fromEntries(Object.entries(userStatsAllTime(u.id)).map(([k, v]) => [k, v == null ? '' : Math.round(v * 100) / 100]));
  return {...(u.profile || {}), ...ownerProfileMock(u.name, u).raw, ...stats, ...ownedCountsOf(u)}; };
// The person whose Customer Profile a record has: a contact itself; a deal's or customer's contact (board.jsx profileHolderId).
const profileContactId = (rec) => !rec ? null : recordObjectOf(rec.id) === 'contacts' ? Number(rec.id) : profileHolderId(recordObjectOf(rec.id), rec);
const PROFILE_TRIGGER_FIELDS = () => [
  // Each Customer Profile form field: the person's current answer (WF_LIVE.profiles: their filled forms).
  ...PROFILE_FORM_TRIGGER_FIELDS(),
];
/* Accounting properties (decided 2026-11-13: the full set, named by payment — a One-Time and a
   Recurring plan have payments too) — each read across the record's Payment Plans (Accounting),
   oldest first: amounts summed (in their currency; plans in different currencies, in the default
   one); a frozen plan, or one whose quote isn't signed, counts what was received on it, not what's left. Payments in schedule order,
   frozen plans' left out. A payment whose rest moved to a balance payment counts through that
   balance (it carries what's left). Overdue: not fully paid, its due date before today. A record
   with no plan reads Unpaid where a payment status is asked (decided 2026-11-12), no plans as 0 and
   everything else empty. `money`: an amount (shown with its currency); `timed`: its value changes
   as days pass, so the scheduler checks it (checkOverduePayments); `all`: the condition holds when
   every payment's value meets it. The keys saved before keep their name (…Installment…). */
const PAYMENT_STATUS_OPTIONS = ['Unpaid', 'Partially Paid', 'Paid'].map(v => ({value:v, label:v}));
const PLAN_STATUS_OPTIONS = ['Active', 'Paid', 'Frozen'].map(v => ({value:v, label:v}));   // accounting.jsx PLAN_STATES
const termsInOrder = (terms) => [...terms].sort((a, b) => (toTime(a.createdAt) || 0) - (toTime(b.createdAt) || 0));
const termsCurrency = (terms) => { const cs = [...new Set(terms.map(scheduleCurrency))]; return cs.length === 1 ? cs[0] : defaultCurrency(); };
// An amount of plan `s` in the currency the record's totals read in.
const termsMoney = (terms) => { const cur = termsCurrency(terms); return (n, s) => scheduleCurrency(s) === cur ? n : toDefaultCurrency(n, scheduleCurrency(s)); };
const termsTotals = (terms) => { const money = termsMoney(terms);
  return terms.reduce((t, s) => { const x = scheduleTotals(s), held = s.frozen || !planOwed(s), out = held ? 0 : x.outstanding;
    return {total:r2(t.total + money(held ? x.received + x.refunded : x.total, s)), received:r2(t.received + money(x.received, s)), refunded:r2(t.refunded + money(x.refunded, s)), outstanding:r2(t.outstanding + money(out, s))}; }, {total:0, received:0, refunded:0, outstanding:0}); };
const liveInstallments = (terms) => termsInOrder(terms.filter(s => !s.frozen && planOwed(s))).flatMap(s => (s.installments || []).filter(i => !(s.installments || []).some(x => x.parentId === i.id)).map(i => ({s, i})));
const installmentStatusLabel = (s, i) => (PAYMENT_STATUS[installmentState(s, i).status] || {}).label || '';
const paymentPaid = ({s, i}) => installmentState(s, i).status === 'paid';
const nextInstallment = (terms) => liveInstallments(terms).find(x => !paymentPaid(x)) || null;
const overduePayments = (terms) => { const today = ymdOf(new Date()); return liveInstallments(terms).filter(x => !paymentPaid(x) && /^\d{4}-\d{2}-\d{2}$/.test(x.i.dueDate || '') && x.i.dueDate < today); };
// The payment that carries what's left of `i`: the last of its balance payments (itself without one).
const balanceEndOf = (s, i) => { let cur = i, next; while((next = (s.installments || []).find(x => x.parentId === cur.id))) cur = next; return cur; };
/* The first payment's status, through its balance: Paid once the balance is paid, Partially Paid
   while part of it is still owed. */
const firstInstallmentLabel = (s, i) => { const end = balanceEndOf(s, i);
  return end === i ? installmentStatusLabel(s, i) : installmentState(s, end).status === 'paid' ? PAYMENT_STATUS.paid.label : PAYMENT_STATUS.partial.label; };
const withPlans = (read) => (terms) => terms.length ? read(terms) : '';
const ACCOUNTING_TRIGGER_FIELDS = [
  // Amounts.
  {key:'totalAmount',       label:'Total Amount',        kind:'number', money:true, level:'record', readRecord:withPlans(terms => termsTotals(terms).total)},
  {key:'totalReceived',     label:'Total Received',      kind:'number', money:true, level:'record', readRecord:withPlans(terms => termsTotals(terms).received)},   // less what was refunded
  {key:'totalRefunded',     label:'Total Refunded',      kind:'number', money:true, level:'record', readRecord:withPlans(terms => termsTotals(terms).refunded)},
  {key:'outstanding',       label:'Total Outstanding',   kind:'number', money:true, level:'record', readRecord:withPlans(terms => termsTotals(terms).outstanding)},
  {key:'overdueAmount',     label:'Overdue Amount',      kind:'number', money:true, timed:true, level:'record',
   readRecord:withPlans(terms => { const money = termsMoney(terms); return r2(overduePayments(terms).reduce((n, {s, i}) => n + money(installmentState(s, i).outstanding, s), 0)); })},
  {key:'nextPaymentAmount', label:'Next Payment Amount', kind:'number', money:true, level:'record',
   readRecord:(terms) => { const n = nextInstallment(terms); return n ? installmentState(n.s, n.i).outstanding : ''; }},
  // Counts.
  {key:'paymentPlans',    label:'Number of Payment Plans',    kind:'number', level:'record', readRecord:(terms) => terms.length},
  {key:'payments',        label:'Number of Payments',         kind:'number', level:'record', readRecord:withPlans(terms => liveInstallments(terms).length)},
  {key:'paidPayments',    label:'Number of Paid Payments',    kind:'number', level:'record', readRecord:withPlans(terms => liveInstallments(terms).filter(paymentPaid).length)},
  {key:'unpaidPayments',  label:'Number of Unpaid Payments',  kind:'number', level:'record', readRecord:withPlans(terms => liveInstallments(terms).filter(x => !paymentPaid(x)).length)},
  {key:'overduePayments', label:'Number of Overdue Payments', kind:'number', timed:true, level:'record', readRecord:withPlans(terms => overduePayments(terms).length)},
  // Dates: the next payment still to be paid (in schedule order), the schedule's final payment, the latest payment received.
  {key:'nextInstallmentDueDate', label:'Next Payment Due Date', kind:'date', level:'record',
   readRecord:(terms) => { const n = nextInstallment(terms); return n ? n.i.dueDate || '' : ''; }},
  {key:'lastInstallmentDueDate', label:'Last Payment Due Date', kind:'date', level:'record',
   readRecord:(terms) => { const l = liveInstallments(terms).slice(-1)[0]; return l ? l.i.dueDate || '' : ''; }},
  {key:'lastPaymentDate', label:'Last Payment Received Date', kind:'date', level:'record',
   readRecord:(terms) => terms.flatMap(s => (s.installments || []).flatMap(i => (i.payments || []).map(p => p.paidOn || ''))).filter(Boolean).sort().slice(-1)[0] || ''},
  // Statuses: each plan's (any may match); the first payment — the first one of the earliest plan (the payment that starts the sale); the next; all.
  {key:'planStatus', label:'Payment Plan Status', kind:'select', level:'installments', options:PLAN_STATUS_OPTIONS,
   readAll:(terms) => termsInOrder(terms).map(s => (PLAN_STATES.find(st => st.id === planState(s)) || {}).name || '')},
  {key:'firstInstallmentStatus', label:'First Payment Status', kind:'select', level:'record', options:PAYMENT_STATUS_OPTIONS,
   readRecord:(terms) => { if(!terms.length) return PAYMENT_STATUS.unpaid.label;
     const s = termsInOrder(terms.filter(x => !x.frozen))[0], i = s && (s.installments || []).find(x => !x.parentId);
     return i ? firstInstallmentLabel(s, i) : ''; }},
  {key:'nextInstallmentStatus', label:'Next Payment Status', kind:'select', level:'record', options:PAYMENT_STATUS_OPTIONS,
   readRecord:(terms) => { if(!terms.length) return PAYMENT_STATUS.unpaid.label; const n = nextInstallment(terms); return n ? installmentStatusLabel(n.s, n.i) : ''; }},
  {key:'allInstallmentStatuses', label:'All Payment Statuses', kind:'select', level:'installments', all:true, options:PAYMENT_STATUS_OPTIONS,
   readAll:(terms) => !terms.length ? [PAYMENT_STATUS.unpaid.label] : liveInstallments(terms).map(({s, i}) => installmentStatusLabel(s, i))},
];
// A record's Payment Plans (Accounting), and one property's values across them (any may match).
// A record's own plans and those shared with it — the records above and below it (accounting.jsx planScopeOf).
const recordPaymentTerms = (rec) => rec ? recordPlansOf(WF_LIVE.accounting, recordObjectOf(rec.id), rec) : [];
const accountingValues = (rec, f) => f.level === 'installments' ? f.readAll(recordPaymentTerms(rec))
  : [f.readRecord(recordPaymentTerms(rec))];
/* First Owner Status (an Owner Property, 2026-11-27): the account status (Users & Teams — Activated,
   Deactivated, Pending) of whoever owns the oldest of the record's duplicates — the record a merge
   keeps (merge.jsx: the same email or phone, with Merge Cases Reporting on; oldest first). A record
   with no duplicates reads its own owner's; no owner, empty. Is any of is offered (`anyOf`). */
const FIRST_OWNER_STATUS = 'firstOwnerStatus';
const USER_ACCOUNT_STATUSES = ['Activated', 'Deactivated', 'Pending'];
const firstOwnerRecordOf = (rec) => {
  if(!rec) return null;
  const object = recordObjectOf(rec.id), idx = WF_LIVE.merge && WF_LIVE.merge[object];
  const kase = idx && (idx.cases || []).find(c => c.ids.some(id => String(id) === String(rec.id)));
  if(!kase || !kase.records.length) return rec;
  const first = kase.records[0];
  return (WF_LIVE.records || []).find(r => recordObjectOf(r.id) === object && String(r.id) === String(first.id)) || first;
};
const userStatusOf = (data, id) => { const u = id && ((data && data.users) || WF_LIVE.users || []).find(x => x.id === id); return u ? (u.status || 'Activated') : ''; };
// The records whose First Owner Status follows `rec`'s owner: all its duplicates when it's the oldest; itself when it has none.
const firstOwnerFollowers = (rec) => {
  const object = recordObjectOf(rec.id), idx = WF_LIVE.merge && WF_LIVE.merge[object];
  const kase = idx && (idx.cases || []).find(c => c.ids.some(id => String(id) === String(rec.id)));
  if(!kase) return [rec.id];
  return String(kase.ids[0]) === String(rec.id) ? kase.ids.map(id => object === 'contacts' ? String(id) : id) : [];
};
const firstOwnerStatusOf = (data, rec) => { const r = firstOwnerRecordOf(rec); return r && r.owner ? userStatusOf(data, r.owner) : ''; };
/* The fields a property trigger can watch in a scope (`prop:<key>`, as the record's own are). */
const scopeFields = (data, scope) => {
  if(scope === 'profile') return PROFILE_TRIGGER_FIELDS().map(f => ({key:`prop:${f.key}`, group:'Customer Profile', label:f.label, kind:f.kind, options:f.options, get:(env) => f.read(profileContactId(env.deal))}));
  if(scope === 'accounting') return ACCOUNTING_TRIGGER_FIELDS.map(f => ({key:`prop:${f.key}`, group:'Accounting', label:f.label, kind:f.kind, options:f.options, many:(env) => accountingValues(env.deal, f), all:!!f.all}));
  if(scope === 'form') return FORM_TRIGGER_FIELDS().map(f => ({...f, key:`prop:${f.key}`, group:'Form'}));
  if(scope === 'owner') return [
    // First Owner Status: on a record, its first owner's (firstOwnerStatusOf); Company-wide, the user's own.
    {key:`prop:${FIRST_OWNER_STATUS}`, group:'Owner Properties', label:'First Owner Status', kind:'select', options:opts(USER_ACCOUNT_STATUSES),
      prop:{key:FIRST_OWNER_STATUS, label:'First Owner Status', type:'Single Selection', options:USER_ACCOUNT_STATUSES, anyOf:true},
      get:(env) => env.deal ? firstOwnerStatusOf(env.data || data, env.deal) : userStatusOf(env.data || data, env.user)},
    ...userPropertyFields(data).map(f => ({key:`prop:${f.key}`, group:'Owner Properties', label:f.label, kind:f.kind, prop:f.prop,
      get:(env) => { const r = userPropertiesOf(env.data || data, env.user || (env.deal && env.deal.owner)); return r ? r[f.key] : ''; }}))];
  return null;
};
/* A contact's stage is its Types of Contact property (a property-based pipeline): the engine sees
   it as {pipeline, stage} like a deal's, and a move writes the property back. */
const contactEnginePipeline = (data) => objectPipelines(data, 'contacts').find(p => p.source === 'property') || null;
const contactStageFor = (pl, c) => pl ? stageIdOf(pl, c) : null;
const contactValueFor = (pl, stageId) => { const st = pl && pl.stages.find(x => x.id === stageId); return st ? st.value : undefined; };
/* The associated records a record's association property names (Associated Customer on a deal,
   Associated Deal on a customer or contact…): their names, as its side panel shows them — empty
   with none. Undefined for any other property. */
const associatedNames = (objectId, key, rec) => {
  if(!rec) return undefined;
  const recs = WF_LIVE.records || [], of = (o) => recs.filter(r => recordObjectOf(r.id) === o), names = (list) => list.map(r => r.name).join(', ');
  if(objectId === 'deals' && key === 'customers') return names(of('customers').filter(c => (c.dealIds || []).includes(rec.id)));
  if(objectId === 'customers' && key === 'deals') return names(of('deals').filter(d => (rec.dealIds || []).includes(d.id)));
  if((objectId === 'deals' || objectId === 'customers') && key === 'contact') return names(of('contacts').filter(c => contactIdsOf(rec).some(id => sameId(id, c.id))));
  if(objectId === 'contacts' && key === 'deals') return names(of('deals').filter(d => contactIdsOf(d).some(id => sameId(id, rec.id))));
  if(objectId === 'contacts' && key === 'customers') return names(of('customers').filter(c => contactIdsOf(c).some(id => sameId(id, rec.id))));
  return undefined;
};
/* The fields a workflow's conditions can read: `w` = {context, trigger, triggerConfig}. */
function conditionFields(data, w){
  const ctx = (w && w.context) || {}, cfg = (w && w.triggerConfig) || {};
  // A property trigger on Customer Profile, Accounting or User Properties reads that scope.
  if(w && w.trigger === 'propertyUpdate' && scopeOf(cfg) !== 'record') return scopeFields(data, scopeOf(cfg));
  const objectId = ctx.object || 'deals';
  const t = w && workflowTrigger(w.trigger);
  const pipelineId = w ? workflowPipeline(w) : null;
  const pipeline = pipelineById2(data, pipelineId);
  const stages = ((pipeline && pipeline.stages) || []).map(s => ({value:s.id, label:s.label}));
  const users = (data.users || []).map(u => ({value:u.id, label:u.name}));
  const propOptions = (p) => p.type === 'User' ? users : p.type === 'Pipeline' ? recordPipelines(data, objectId).map(x => ({value:x.id, label:x.label}))
    : p.type === 'Pipeline stage' ? stages : (p.options || []).length ? p.options.map(o => ({value:o, label:o})) : (propertyTypeDef(p.type).options ? propertyTypeDef(p.type).options(p) : []);
  const props = objectProperties(data, objectId);
  const record = props.map(p => ({key:`prop:${p.key}`, group:`${objectName(data, objectId).replace(/s$/, '')} Properties`, label:p.label, kind:conditionKind(p),
    prop:{...p, options:propOptions(p)}, options:propOptions(p), get:(env) => { const a = associatedNames(objectId, p.key, env.deal) ?? formRecordValue(p.key, env.deal) ?? mergeRecordValue(p.key, env.deal) ?? ownerRecordValue(p.key, env.deal) ?? generalRecordValue(p.key, env.deal); return a !== undefined ? a : env.deal[p.key]; }}));
  const pipelineFields = objectPipelines(data, objectId).length ? [
    {key:'currentStage', group:'Pipeline', label:'Current Stage', kind:'choice', options:stages, get:(env) => env.deal.stage},
    ...(t && t.group === 'stage' && t.key !== 'stayAtStage' ? [{key:'previousStage', group:'Pipeline', label:'Previous Stage', kind:'choice', options:stages, get:(env) => env.previousStage || ''}] : []),
    {key:'daysInStage', group:'Pipeline', label:'Days in Current Stage', kind:'number', get:(env) => env.deal.stageEnteredAt ? Math.floor((Date.now() - env.deal.stageEnteredAt) / WF_DAY) : ''},
  ] : [];
  /* Form properties under every trigger (2026-11-17): Submission Source and each form's answers —
     Form Name and Form Submission Date are already among the record's own where it has them. */
  const formFields = (scopeFields(data, 'form') || []).filter(f => !record.some(r => r.key === f.key));
  return [...record, ...pipelineFields, ...formFields, ...(ACTIVITY_RECORD_OBJECTS.includes(objectId) ? activityConditionFields(data) : [])];
}
// Blank in any shape (a list with nothing in it, a group with no part filled in).
const isBlank = (v) => v === undefined || v === null || (Array.isArray(v) ? !v.length : typeof v === 'object' ? Object.values(v).every(x => isBlank(x)) : String(v).trim() === '');
// An operator by kind (activity counts and the rest that aren't properties).
const conditionOperatorOf = (kind, id) => (CONDITION_OPERATORS[kind] || []).find(o => o.id === id) || null;
const toTime = (v) => { if(isBlank(v)) return null; const t = new Date(v).getTime(); return isNaN(t) ? null : t; };
/* A rule that isn't complete yet is ignored. */
function evalConditionRule(rule, env, fields){
  const f = fields.find(x => x.key === rule.field);
  if(!f) return null;
  // A property: its type's operator and matching (propertyTypes.jsx) — the same as the filters'.
  const p = !f.has && fieldProperty(f), pop = p && propertyOperators(p, {withChange:false}).find(o => o.id === rule.op);
  if(pop){
    if(!pop.noValue && isBlank(rule.value)) return null;
    const ptest = (actual) => propertyValueMatches(p, rule.op, actual, rule.value);
    if(f.many){ const vals = f.many(env); return vals.length ? (f.all ? vals.every(ptest) : vals.some(ptest)) : rule.op === 'isEmpty'; }
    return ptest(f.get(env));
  }
  const op = fieldOperatorOf(f, rule.op);
  if(!op || (!op.noValue && isBlank(rule.value))) return null;
  const v = rule.value;
  if(f.has){ const r = f.has(env, v); return op.id === 'notEquals' ? !r : r; }
  const test = (actual) => {
    switch(op.id){
      case 'isEmpty':    return isBlank(actual);
      case 'isNotEmpty': return !isBlank(actual);
      case 'contains':   return String(actual || '').toLowerCase().includes(String(v).toLowerCase());
      case 'notContains':return !String(actual || '').toLowerCase().includes(String(v).toLowerCase());
    }
    if(f.kind === 'date'){
      const a = toTime(actual), b = toTime(v);
      if(a === null || b === null) return false;
      const day = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
      return {gt:day(a) > day(b), lt:day(a) < day(b), equals:day(a) === day(b), notEquals:day(a) !== day(b)}[op.id];
    }
    if(f.kind === 'number' || f.kind === 'count'){
      const a = Number(actual), b = Number(v);
      if(isBlank(actual) || isNaN(a)) return false;
      return {equals:a === b, notEquals:a !== b, gt:a > b, lt:a < b, gte:a >= b, lte:a <= b}[op.id];
    }
    const same = String(actual ?? '').toLowerCase() === String(v).toLowerCase();
    return op.id === 'equals' ? same : !same;
  };
  // Several values: the condition holds when any one matches (`all`: every one); none at all is empty.
  if(f.many){ const vals = f.many(env); return vals.length ? (f.all ? vals.every(test) : vals.some(test)) : op.id === 'isEmpty'; }
  return test(f.get(env));
}
/* A rule is complete when it has a known field, an operator for it and (where the operator takes
   one) a value. Groups count their rules. */
const conditionRules = (cond) => ((cond && cond.rules) || []).flatMap(r => r.rules ? conditionRules(r) : [r]);
const ruleComplete = (r, fields) => {
  const f = fields.find(x => x.key === r.field);
  const op = fieldOperatorOf(f, r.op);
  return !!op && (op.noValue || !isBlank(r.value));
};
// Additional conditions: none, or every one complete.
const conditionsComplete = (data, w) => { const fields = conditionFields(data, w); return conditionRules(w.conditions).every(r => ruleComplete(r, fields)); };
/* Property Update's own condition — on the chosen property, with its type's operators — as a rule
   on that property's field (`prop:<key>`), read on the record after the change. */
/* Property Update also offers Is changed / Is not changed — about the property changing over time,
   not its value: for a duration (Days / Weeks / Months) or, when the context has a stage, In this
   stage. Is changed: the property changes within that time of the record entering the context
   (or while it's in the stage). Is not changed: the time passes since its last change (or since
   the record entered the context) with no change — or the record leaves the stage without it
   having changed there. Stored as op 'changed' | 'notChanged', changeAmount, changeUnit, inStage. */
const PROPERTY_CHANGE_OPERATORS = [{id:'changed', label:'Is changed', change:true}, {id:'notChanged', label:'Is not changed', change:true}];
const PROPERTY_CHANGE_UNITS = ['Days', 'Weeks', 'Months'];
/* When a condition over time is evaluated (a property's Is changed / Is not changed, an associated
   record's Is not created / Is not changed): In this stage — records already in it and records
   entering it; Within a time period — counted from when the record enters the context (its stage,
   if there is one); Throughout the record's lifecycle — at any point in its life, a violation staying
   open (across stages) until it's met. */
const CONDITION_WHEN = [{value:'stage', label:'In this stage'}, {value:'period', label:'Within a time period'}, {value:'lifecycle', label:'Throughout the record’s lifecycle'}];
const conditionWhen = (c) => (c && c.when) || (c && c.inStage ? 'stage' : c && Number(c.changeAmount) > 0 ? 'period' : '');
const conditionWhenReady = (c, ctx) => { const w = conditionWhen(c);
  return w === 'stage' ? !!(ctx && ctx.stage) : w === 'lifecycle' ? true : w === 'period' ? Number(c.changeAmount) > 0 : false; };
// "in this stage", "within 5 days" / "for 5 days", "during its lifecycle".
const whenPhrase = (c, ctx, periodWord = 'within') => {
  const w = conditionWhen(c), n = Number(c.changeAmount), unit = String(c.changeUnit || 'Days').toLowerCase().replace(/s$/, '');
  if(w === 'stage') return ctx && ctx.stage ? 'in this stage' : '';
  if(w === 'lifecycle') return 'during its lifecycle';
  return w === 'period' && n > 0 ? `${periodWord} ${n} ${unit}${n === 1 ? '' : 's'}` : '';
};
// The When control: In this stage (with a Stage in the context), Within a time period (its number and unit), Throughout the lifecycle.
function WhenField({config, context, onChange}){
  const c = config || {}, ctx = context || {}, hasStage = !!(ctx.pipeline && ctx.stage), when = conditionWhen(c);
  const options = CONDITION_WHEN.filter(o => o.value !== 'stage' || hasStage || when === 'stage');
  return (
    <div style={{display:'flex', flexDirection:'column', gap:10}}>
      {cfgField('When', <FormSelect value={when} placeholder="Select when" options={options}
        onChange={(v)=>onChange({when:v, inStage:v === 'stage', ...(v === 'period' ? {changeUnit:c.changeUnit || 'Days'} : {})})}/>, true)}
      {when === 'period' && <DurationInput units={PROPERTY_CHANGE_UNITS} value={{amount:c.changeAmount || '', unit:c.changeUnit || 'Days'}} onChange={(d)=>onChange({changeAmount:d.amount, changeUnit:d.unit})}/>}
    </div>
  );
}
const triggerPropertyOperators = (kind) => [...(CONDITION_OPERATORS[kind] || []), ...PROPERTY_CHANGE_OPERATORS];
const isChangeOp = (op) => op === 'changed' || op === 'notChanged';
const changeDuration = (c) => ({amount:c.changeAmount, unit:c.changeUnit || 'Days'});
const triggerConditionRule = (w) => { const c = (w && w.triggerConfig) || {}; return {field:`prop:${c.property}`, op:c.op || '', value:c.value ?? ''}; };
const triggerConditionComplete = (data, w) => {
  const c = (w && w.triggerConfig) || {};
  if(!c.property) return false;
  if(isChangeOp(c.op)) return conditionWhenReady(c, w.context);
  return ruleComplete(triggerConditionRule(w), conditionFields(data, w));
};
const triggerConditionHolds = (data, w, deal) => evalConditionRule(triggerConditionRule(w), {data, deal, acts:[]}, conditionFields(data, w)) === true;
/* What Save needs from the conditions: the trigger's own condition when it requires one, and any
   additional conditions complete. */
const conditionsValid = (data, w) => (!(workflowTrigger(w.trigger) || {}).requiresCondition || triggerConditionComplete(data, w)) && conditionsComplete(data, w);
function evalConditions(cond, env, fields){
  const results = ((cond && cond.rules) || []).map(r => r.rules ? evalConditions(r, env, fields) : evalConditionRule(r, env, fields)).filter(x => x !== null);
  if(!results.length) return true;
  return cond.match === 'any' ? results.some(Boolean) : results.every(Boolean);
}
const hasConditions = (w) => !!(w.conditions && (w.conditions.rules || []).length);

/* ── Trigger matching ── how each trigger matches an event (the builder's registry declares the
   triggers and their settings). A Stage in the context scopes every trigger to records currently
   in that stage; stage triggers point at their own stage (the context's, else their setting). */
/* Leads in both pipelines (2026-11-27): a lead in one of Leads' manual pipelines is also still in
   Type of Lead. Its view keeps the other pipeline in `alsoIn` ({[pipeline]: {stage, enteredAt}});
   a workflow on that pipeline sees the record as it sits there (recordSeenIn) — its stage, when it
   entered it — so the comparisons below read one pipeline at a time. A seen view is never written back. */
const recordSeenIn = (deal, pid) => {
  if(!deal || !pid || deal.pipeline === pid || !deal.alsoIn || !deal.alsoIn[pid]) return deal;
  const a = deal.alsoIn[pid], {[pid]:_self, ...others} = deal.alsoIn;
  return {...deal, pipeline:pid, stage:a.stage, stageEnteredAt:a.enteredAt || 0, pipelineEnteredAt:a.enteredAt || 0,
    alsoIn:{...others, ...(deal.pipeline ? {[deal.pipeline]:{stage:deal.stage, enteredAt:deal.stageEnteredAt || 0}} : {})}};
};
const recordSeenFor = (w, deal) => recordSeenIn(deal, w && w.context && w.context.pipeline);
const inContext = (w, deal0) => { const deal = recordSeenFor(w, deal0); return !!deal && (!w.context.pipeline || deal.pipeline === w.context.pipeline) && (!w.context.stage || deal.stage === w.context.stage); };
const atStage = (key) => (w, ev) => ev.type === key && ev.pipelineId === workflowPipeline(w) && (key === 'stageEntry' ? ev.attrs.toStage : ev.attrs.fromStage) === workflowStage(w);
// Stage Entry Moving Forward / Backward: the record enters the stage from an earlier / a later stage.
const entersMoving = (dir) => (w, ev) => ev.type === dir && ev.pipelineId === workflowPipeline(w) && ev.attrs.toStage === workflowStage(w);
// Property Update: any change to the chosen property (its value set, changed or cleared).
// The trigger fires only when its own condition holds on the record after the change.
// When the record entered the workflow's context: its stage entry, else its creation.
// When the record entered the context: its stage, its pipeline, else its creation.
const contextEnteredAt = (w, deal0) => { const deal = recordSeenFor(w, deal0); return (w.context || {}).stage ? (deal.stageEnteredAt || 0) : (w.context || {}).pipeline ? (deal.pipelineEnteredAt || toTime(deal.created) || 0) : (toTime(deal.created) || 0); };
/* Trigger Scope (workflows.jsx): New Records — the triggers apply only to records new to the
   context since the workflow was configured (`scopeSince`): ones that entered its stage (a Stage
   context — entering a stage, not necessarily a new record), entered its pipeline (a Pipeline
   context) or were created (an Object or Property context, or Company-wide). A Stage Exit counts
   the entry it ends. All Records — every record. */
const createdTime = (deal) => deal.createdAt || toTime(deal.created) || 0;
const scopeEnteredAt = (w, deal0, ev) => {
  const ctx = w.context || {}, deal = recordSeenFor(w, deal0);
  if(ctx.stage) return ev && ev.type === 'stageExit' ? (ev.attrs.enteredAt || 0) : (deal.stageEnteredAt || 0);
  if(ctx.pipeline) return (ev && ev.type === 'stageExit' && ev.attrs.pipelineEnteredAt) || deal.pipelineEnteredAt || createdTime(deal);
  return createdTime(deal);
};
/* Applies To: the records of these owners — people, or members of teams (`appliesTo`: 'user:<id>' /
   'team:<id>'); none chosen: everyone's. `excludedUsers`: people another identical workflow applies
   to instead (chosen when the two overlapped) — never this one's. */
const appliesToOwner = (w, ownerId) => excludedFor(w, ownerId) ? false : appliesToList(w, ownerId);
/* Excluded: the owner follows an identical workflow instead — only while one is on, still identical
   and applies to them; otherwise the exclusion lapses and this workflow applies to them again. */
const excludedFor = (w, ownerId) => !!ownerId && ((w && w.excludedUsers) || []).includes(ownerId) && (!WF_LIVE.workflows
  || WF_LIVE.workflows.some(o => o.id !== w.id && o.active !== false && !((o.excludedUsers || []).includes(ownerId)) && appliesToList(o, ownerId) && workflowSignature(o) === workflowSignature(w)));
const appliesToList = (w, ownerId) => {
  const list = (w && w.appliesTo) || [];
  if(!list.length) return true;
  if(!ownerId) return false;
  const team = ((WF_LIVE.users || []).find(u => u.id === ownerId) || {}).teamId;
  return list.includes(`user:${ownerId}`) || (!!team && list.includes(`team:${team}`));
};
/* Precedence (2026-12-01, Mohsin): Company-wide workflows outrank Team ones, Team ones outrank
   Personal ones — the level is the Applies To (everyone or several: Company-wide; one team: Team;
   one person: Personal). When workflows of different levels change the same thing on the same
   record for the same event — its owner, stage, pipeline or the same property —, only the highest
   level's change is made; the lower one's action is skipped for that record and says why. Emails,
   tasks, notes and every other action of each of them still run. */
const workflowLevelRank = (w) => { const l = (w && w.appliesTo) || []; return l.length !== 1 ? 0 : String(l[0]).startsWith('team:') ? 1 : 2; };
const WORKFLOW_LEVEL_NAMES = ['Company-wide', 'Team', 'Personal'];
// What an automatic action changes on the record, for precedence (none: it isn't ranked).
const actionClaims = (action) => { const c = (action && action.config) || {};
  switch(action && action.type){
    case 'setPropertyValue': case 'clearProperty': return (c.properties || []).filter(e => e.property).map(e => `prop:${e.property}`);
    case 'moveStageForward': case 'moveStageBackward': case 'moveToStage': return ['stage'];
    case 'moveToPipeline': return ['pipeline', 'stage'];
    case 'assignOwner': return ['owner'];
    default: return [];
  } };
const inTriggerScope = (w, deal, ev) => (!deal || appliesToOwner(w, deal.owner))
  && (w.triggerScope !== 'new' || !w.scopeSince || (!!deal && scopeEnteredAt(w, deal, ev) >= w.scopeSince));
const onPropertyUpdate = (w, ev, deal, data) => {
  const c = w.triggerConfig || {};
  // Is not changed: In this stage holds as the record enters the stage (entryStateHolds) and ends
  // when the property changes there; a duration is checked by the scheduler (checkQuietProperties).
  if(c.op === 'notChanged') return false;
  if(!WF_PROPERTY_EVENTS.includes(ev.type) || ev.attrs.property !== scopedPropertyKey(c) || !inContext(w, deal)) return false;
  // Is changed: any change in the stage, or within the time of entering the context.
  if(c.op === 'changed') return c.inStage || c.when === 'lifecycle' ? true : Date.now() - contextEnteredAt(w, deal) <= wfDurationMs(changeDuration(c));
  return triggerConditionHolds(data, w, deal);
};
/* Activity Events (ACTIVITY_TRIGGER_TYPES): a specific email — the chosen template sent or
   scheduled; or a count — on an event that adds to it (a call: only one with the chosen outcome),
   compare the record's count. Repeat: every increase. Otherwise once — when the count first meets
   the condition (or on the first counted activity when it already does, e.g. Is less than 3). */
const onActivityProperty = (w, ev, deal, data, acts) => {
  const c = w.triggerConfig || {}, p = activityTriggerProperty(w.trigger, c.activityProperty);
  if(!p || ev.type !== p.event || !inContext(w, deal)) return false;
  if(p.match && !p.match(ev)) return false;            // this event doesn't change it (e.g. a logged call for dialer calls)
  if(p.ago) return false;                               // Email Sent Ago: the scheduler fires it
  if(p.template) return !c.template || ev.attrs.templateId === c.template;   // any email, or the chosen template's
  if(p.each) return !c.outcome || ev.attrs.outcome === c.outcome;            // every event (Call Made: any outcome, or one)
  if(p.outcome && ev.attrs.outcome !== p.outcome) return false;   // this call didn't change the count
  /* Repeat · Is more than: every increment above the number — each event that adds to the count
     while it's over it (Is less than: every decrement — checkRepeatDecrements). Saved before
     Repeat took the condition: every increase. */
  if(c.repeat){
    if(!p.outcome && ev.attrs.added === false) return false;   // an existing activity changed: the count didn't go up
    if(!countConditionComplete(c)) return c.op !== 'lt' && c.op !== 'equals';
    return c.op === 'gt' && countedOf(p, deal, acts).length > Number(c.value);
  }
  // An existing activity changed (a call's outcome edited): the count didn't go up, so it isn't reached again.
  if(!p.outcome && ev.attrs.added === false) return false;
  const after = countedOf(p, deal, acts).length, before = Math.max(0, after - 1);
  const meets = (x) => countMeets(c, x);
  return meets(after) && (!meets(before) || before === 0);
};
const countMeets = (c, x) => { const n = Number(c.value); return c.op === 'gt' ? x > n : c.op === 'lt' ? x < n : x === n; };
/* What a count counts, for a record: its own activity — and, for `withContact` (Number of Calls ·
   All), a deal's or customer's contact's too (calls with the person); `quotes` (Number of Signed
   Quotes): the record's quotations in Quotes. */
const countedOf = (p, deal, acts) => {
  if(p.quotes) return deal ? (WF_LIVE.quotes || []).filter(q => q.object === recordObjectOf(deal.id) && String(q.recordId) === String(deal.id)).filter(p.counts) : [];
  if(!p.counts) return [];   // not a count (each Meeting Scheduled, Task Created, Note Added)
  const own = acts || [];
  // The record's person's (its first contact's) activity too.
  const withContact = p.withContact && deal && recordObjectOf(deal.id) !== 'contacts' && personIdOf(deal) != null ? ((WF_LIVE.acts || {})[String(personIdOf(deal))] || []) : [];
  return [...own, ...withContact].filter(p.counts);
};
/* A Stage context, as a record enters the stage: triggers about the record's state hold if they're
   already true — a property condition (Total Amount > 5,000), a count (Number of No Answer calls < 4),
   Is not changed · In this stage. Triggers that need something to happen (Is changed, Repeat, an
   email sent) wait for it. While the record stays in the stage, they fire on changes as usual. */
const entersContextStage = (w, ev, deal) => ev.type === 'stageEntry' && !!w.context.stage && ev.pipelineId === w.context.pipeline && ev.attrs.toStage === w.context.stage && inContext(w, deal);
/* The record entering the workflow's context: its stage (Stage context), its pipeline (Pipeline
   context — created in it or moved into it), else its creation. A state trigger already true then
   counts, as on a stage entry (a new deal created with Amount over 5,000). */
const entersContext = (w, ev, deal) => { const c = w.context || {};
  if(c.stage) return entersContextStage(w, ev, deal);
  if(c.pipeline) return ev.type === 'pipelineEntry' && ev.pipelineId === c.pipeline && inContext(w, deal);
  return ev.type === 'recordCreated' && inContext(w, deal); };
const entryStateHolds = (w, deal, data, acts) => {
  const c = w.triggerConfig || {};
  if(w.trigger === 'propertyUpdate') return c.op === 'notChanged' ? !!c.inStage : !isChangeOp(c.op) && triggerConditionHolds(data, w, deal);
  const p = activityTriggerProperty(w.trigger, c.activityProperty);
  return !!p && !!p.counts && !p.each && !c.repeat && countMeets(c, countedOf(p, deal, acts).length);
};
// A record's Merge Status now (merge.jsx), for Record Is Duplicated.
const duplicateStatusOf = (rec) => !rec ? '' : mergeStatusIn(WF_LIVE.merge && WF_LIVE.merge[recordObjectOf(rec.id)], rec.id);
const isStageQuietTrigger = (v) => v.trigger === 'propertyUpdate' && v.triggerConfig.op === 'notChanged' && !!v.triggerConfig.inStage && !!v.context.stage;
/* Records associated with each other: a deal's or customer's contacts (`contactIds`), a customer's
   deals (`dealIds`). */
const recordsLinked = (a, b) => {
  const oa = recordObjectOf(a.id), ob = recordObjectOf(b.id);
  if(oa === ob) return false;
  const [x, y] = [a, b].sort((p, q) => recordObjectOf(p.id) < recordObjectOf(q.id) ? -1 : 1);   // contacts < customers < deals
  const ox = recordObjectOf(x.id), oy = recordObjectOf(y.id);
  if(ox === 'contacts') return contactIdsOf(y).some(id => sameId(id, x.id));
  return ox === 'customers' && oy === 'deals' && (x.dealIds || []).some(id => String(id) === String(y.id));
};
const associatedRecordsOf = (rec, object, list) => list.filter(r => recordObjectOf(r.id) === object && recordsLinked(rec, r));
// The engine's one list of records, by record type (for the links' limits, dataModel.jsx canLink).
const linkRecordsOf = (list) => ({contacts:list.filter(r => recordObjectOf(r.id) === 'contacts'),
  deals:list.filter(r => recordObjectOf(r.id) === 'deals'), customers:list.filter(r => recordObjectOf(r.id) === 'customers')});
/* Existing records that can be associated with `rec` (Associate existing …): only ones the links'
   types allow — each side still under its limit (by default a deal has one contact, a customer one deal). */
const linkableRecords = (rec, object, list) => {
  const from = recordObjectOf(rec.id), recs = linkRecordsOf(list);
  return (recs[object] || []).filter(r => canLink(recs, from, rec, object, r));
};
/* Whether a trigger keeps a record out of a stage as it tries to enter (Block Stage Entry): as the
   record would be — an associated record that isn't there (In this stage / Throughout the lifecycle);
   a property not updated (or confirmed the same) since the record entered the stage it's in now
   (In this stage), or ever (Throughout the lifecycle); else as the trigger holds on entry.
   `lastChanged(rec, config)`: when the watched property last changed (or was confirmed). */
const blockStateHolds = (v, rec, data, acts, list, lastChanged) => {
  const c = v.triggerConfig || {};
  if(v.trigger === 'associatedRecord') return c.assocParam === 'notCreated' && ['stage', 'lifecycle'].includes(conditionWhen(c)) && !!c.associatedObject
    && !associatedRecordsOf(rec, c.associatedObject, list).length;
  if(v.trigger === 'propertyUpdate' && c.op === 'notChanged' && ['stage', 'lifecycle'].includes(conditionWhen(c))){
    const at = lastChanged(rec, c) || 0;
    return conditionWhen(c) === 'lifecycle' ? !at : !(at && at >= (rec.stageEnteredAt || 0));
  }
  return entryStateHolds(v, rec, data, acts);
};
const TRIGGER_MATCHERS = {
  stageEntryForward:entersMoving('stageForward'), stageEntryBackward:entersMoving('stageBackward'), stageExit:atStage('stageExit'),
  stayAtStage:(w, ev) => atStage('stageEntry')(w, ev) && 'stay',
  propertyUpdate:onPropertyUpdate,
  recordCreated:(w, ev, deal) => ev.type === 'recordCreated' && inContext(w, deal),
  // Associated Record · Is created / Is changed (Is not created / Is not changed: the scheduler's — checkAssociatedQuiet).
  associatedRecord:(w, ev, deal) => { const c = w.triggerConfig || {};
    return ev.attrs && ev.attrs.object === c.associatedObject && inContext(w, deal)
      && ((c.assocParam === 'created' && ev.type === 'associatedRecordCreated') || (c.assocParam === 'changed' && ev.type === 'associatedRecordChanged')); },
  recordUpdated:(w, ev, deal) => ev.type === 'recordUpdated' && inContext(w, deal),
  recordNotChanged:() => false,   // the scheduler's (checkQuietRecords)
  // Record Is Duplicated: the duplicate check marked the record as the chosen type (the engine's merge watch emits it).
  recordDuplicated:(w, ev, deal) => ev.type === 'recordDuplicated' && duplicateTypesOf(w.triggerConfig).includes(ev.attrs.status) && inContext(w, deal),
  formSubmitted:(w, ev, deal) => ev.type === 'formSubmitted' && (!(w.triggerConfig || {}).form || ev.attrs.formId === w.triggerConfig.form) && inContext(w, deal),
  // Pipeline Entry / Exit: into or out of the context's pipeline (or the trigger's own; else any).
  pipelineEntry:(w, ev) => ev.type === 'pipelineEntry' && (!workflowPipeline(w) || ev.pipelineId === workflowPipeline(w)),
  pipelineExit:(w, ev) => ev.type === 'pipelineExit' && (!workflowPipeline(w) || ev.pipelineId === workflowPipeline(w)),
  emailEvents:onActivityProperty, callEvents:onActivityProperty, meetingEvents:onActivityProperty, taskEvents:onActivityProperty, noteEvents:onActivityProperty,
  quoteEvents:onActivityProperty, fileEvents:onActivityProperty,
};

/* ── Saved state (this browser) ── */
const WF_STORE_KEY = 'hof-erp-workflow-engine-v1';
// The workflow-only store from before everything was saved together (store.jsx): read once, to start from.
// The store saved before v2 belongs to Migration (the only CRM then).
const WF_SAVED = APP_SAVED || !ACTIVE_CRM.sample ? null : (() => { try { const raw = DB.getItem(WF_STORE_KEY); return raw ? JSON.parse(raw) : null; } catch(e){ return null; } })();
const reviveActivities = (map) => Object.fromEntries(Object.entries(map || {}).map(([k, list]) => [k, (list || []).map(a => ({...a,
  at: a.at ? new Date(a.at) : a.at, due: a.due ? new Date(a.due) : a.due, scheduledFor: a.scheduledFor ? new Date(a.scheduledFor) : a.scheduledFor}))]));
/* Sample records added after this browser saved its own (new pipelines, deals): the saved list
   plus each default not added before (by id) — deleted ones stay deleted (`seeded`). */
const withSeeded = (saved, defaults, seeded) => !saved ? defaults
  : [...saved, ...defaults.filter(x => !(seeded || []).includes(x.id) && !saved.some(s => s.id === x.id))];
// Deals start out "entered" their stage when they were created.
/* System-generated values, set on the one path records change (setDealsTracked): a deal's Actual
   Close Date — when it reaches a closed stage (Stage Type Won, Lost or Undecided), cleared if it
   moves back to an Open one — and its Deal Source; a customer's Customer Source and Customer Since. */
// A stage's name, as the pipeline names it now (kept on the record's history when it moves).
const pipelineLabelIn = (data, pipelineId) => { const pl = (data.pipelines || []).find(x => x.id === pipelineId); return pl ? (pl.label || pl.name || '') : ''; };
const stageLabelIn = (data, pipelineId, stageId) => { const pl = (data.pipelines || []).find(x => x.id === pipelineId), st = pl && pl.stages.find(s => s.id === stageId); return st ? st.label : ''; };
const isClosedStageIn = (data, pipelineId, stageId) => {
  const pl = (data.pipelines || []).find(x => x.id === pipelineId), st = pl && pl.stages.find(s => s.id === stageId);
  return !!(st && isClosedStage(st));
};
function recordSystemValues(data, p, d0, now){
  const obj = recordObjectOf(d0.id);
  /* Source (2026-11-27 — the same rule for Leads, Deals and Customers): a record created without one
     is Manual — a customer made from a deal or a lead, Deal or Lead. */
  const d = !p && !d0.source && RECORD_OBJECTS.includes(obj)
    ? {...d0, source: obj === 'customers' && (d0.dealIds || []).length ? 'Deal' : obj === 'customers' && contactIdsOf(d0).length ? 'Lead' : 'Manual'} : d0;
  if(obj === 'deals'){
    let n = d;
    /* Only on the deal's own move (or its creation), never because another record changed: set on
       entering a closed stage, cleared on moving to an open one. */
    const moved = !p || p.stage !== n.stage || p.pipeline !== n.pipeline, closed = isClosedStageIn(data, n.pipeline, n.stage);
    if(moved && closed) n = {...n, actualCloseDate:dealStamp(new Date(now))};
    else if(moved && n.actualCloseDate) n = {...n, actualCloseDate:''};
    return n;
  }
  if(obj === 'customers' && !p) return {...d, customerSince:d.customerSince || dateOnly(d.created) || todayLabel()};
  return d;
}
const withStageEntry = (deals) => deals.map(d => d.stageEnteredAt ? d : {...d, stageEnteredAt: toTime(d.created) || Date.now()});
/* `triggerProgress`: for All workflows, which triggers have fired per record ("<workflow>:<deal>"
   → trigger ids), until every one has and the run starts. */
const EMPTY_ENGINE = () => ({events:[], runs:[], prompts:[], notifications:[], triggerProgress:{}});
// The bell keeps each person's latest 100 notifications (it was the latest 300 of everyone's).
const capNotifications = (list) => { const n = {}; return list.filter(x => (n[x.userId] = (n[x.userId] || 0) + 1) <= 100); };
/* Suggestive is no longer a Behavior: Suggestive Actions still open from before are closed —
   Dismissed, kept in run history — and steps waiting only on them settle the same way. */
const SUGGESTIVE_REMOVED = 'Dismissed — Suggestive mode removed';
function withoutSuggestive(es){
  const closing = (es.prompts || []).filter(p => p.status === 'pending' && !p.required).map(p => p.id);
  if(!closing.length) return es;
  const prompts = es.prompts.map(p => closing.includes(p.id) ? {...p, status:'dismissed', resolvedAt:Date.now(), outcome:SUGGESTIVE_REMOVED} : p);
  const open = (id) => prompts.some(p => p.id === id && p.status === 'pending');
  const runs = (es.runs || []).map(r => {
    if(!(r.steps || []).some(st => (st.promptIds || []).some(id => closing.includes(id)))) return r;
    const steps = r.steps.map(st => st.status === 'prompted' && (st.promptIds || []).some(id => closing.includes(id)) && !(st.promptIds || []).some(open)
      ? {...st, status:'dismissed', result:'Suggestive mode removed'} : st);
    const sts = steps.map(st => st.status);
    return {...r, steps, status:runStatusOf(steps)};
  });
  return {...es, prompts, runs};
}
/* Violations are stage-specific: one left open when its record left the stage was kept as a
   violation before. It's no longer applicable — Not applicable (which isn't Completed) — and its
   step and run follow. */
function withoutLegacyViolationStatus(es){
  const ids = (es.prompts || []).filter(p => p.status === 'violation').map(p => p.id);
  const steps = (es.runs || []).some(r => (r.steps || []).some(st => st.status === 'violated'));
  if(!ids.length && !steps) return es;
  const prompts = es.prompts.map(p => ids.includes(p.id) ? {...p, status:'notApplicable', resolvedAt:p.violatedAt || Date.now(), resolvedBy:null,
    outcome:`No longer applicable · moved to ${p.movedTo || 'another stage'}`} : p);
  const runs = (es.runs || []).map(r => {
    if(!(r.steps || []).some(st => st.status === 'violated')) return r;
    const steps = r.steps.map(st => st.status === 'violated' ? {...st, status:'notApplicable'} : st);
    return {...r, steps, status: r.status === 'violated' ? runStatusOf(steps) : r.status};
  });
  return {...es, prompts, runs};
}
// A run's status from its steps' (settleRun).
const runStatusOf = (steps) => {
  const st = steps.map(s => s.status);
  return st.includes('scheduled') ? 'running' : st.includes('prompted') ? 'awaiting' : st.includes('failed') ? 'failed'
    : st.every(s => s === 'cancelled') && st.length ? 'cancelled' : st.includes('reverted') && !st.includes('done') ? 'reverted'
    : st.includes('notApplicable') && !st.includes('done') ? 'notApplicable' : 'completed';
};
const htmlText = (html) => { const el = document.createElement('div'); el.innerHTML = html || ''; return (el.textContent || '').replace(/\s+/g, ' ').trim(); };

const WorkflowEngineCtx = React.createContext(null);
const useWorkflowEngineCtx = () => React.useContext(WorkflowEngineCtx);

/* ── The engine ── App owns the records; the engine reads them through refs (so chained runs in
   one call see each other's changes) and writes through the same setters. */
/* `contacts` / `deals` / `customers` and their activity: the records workflows run on (App keeps
   them); the engine works over them as one list, and writes each back to its own store. Contacts
   are seen with a string id and their Types of Contact stage ({pipeline, stage}); written back as
   they're stored (number id, the stage as contactType). */
function useWorkflowEngine({data, setData, deals, setDealsRaw, dealActivities, setDealActivities, setContacts,
                            customers = [], setCustomersRaw, customerActivities = {}, setCustomerActivities,
                            contacts = [], contactActivities = {}, setContactActivities,
                            profiles = {}, profileFacts = {}, accounting = [], invoices = [], quotes = [], forms = [], merge = null, mergeRecordsRef = null}){
  WF_LIVE = {profiles, facts:profileFacts, accounting, invoices, users:data.users || [], properties:data.properties || [], forms, workflows:data.workflows || [], merge};
  const [es, setEs] = React.useState(() => withoutLegacyViolationStatus(withoutSuggestive(savedSlice('engine') || (WF_SAVED && WF_SAVED.engine) || EMPTY_ENGINE())));
  const esRef = React.useRef(es);
  const dataRef = React.useRef(data); dataRef.current = data;
  const contactPipe = contactEnginePipeline(data);
  /* Leads' manual pipelines (2026-11-27): a lead in one is seen in it ({pipeline, stage}, as a deal
     is) — its stage moves, Move to Specific Pipeline and the pipeline's workflows are that
     pipeline's, and its Type of Lead is an ordinary property; a lead in none is seen in Type of Lead. */
  const leadPipelineIds = recordPipelines(data, 'contacts').map(p => p.id).join('|');
  const isLeadManual = (id) => !!id && recordPipelines(dataRef.current, 'contacts').some(p => p.id === id);
  // A contact as the engine sees it (and back); each view remembers its stored contact.
  const viewRaw = React.useRef(new WeakMap());
  /* …and still in Type of Lead (2026-11-27): `alsoIn` carries its Type of Lead stage and when it
     entered it (`typeEnteredAt` on the stored lead) — recordSeenIn. */
  const tolAlso = (c) => contactPipe ? {[contactPipe.id]:{stage:contactStageFor(contactPipe, c), enteredAt:c.typeEnteredAt || toTime(c.created) || 0}} : undefined;
  // A manual lead (a view, before or after a change) as seen in Type of Lead, its stage read from its value.
  const tolSeen = (x) => { const tol = contactPipe.id, was = (x.alsoIn || {})[tol] || {}, st = contactStageFor(contactPipe, x);
    return recordSeenIn({...x, alsoIn:{...(x.alsoIn || {}), [tol]:{stage:st, enteredAt:was.stage === st ? was.enteredAt : (x.typeEnteredAt || 0)}}}, tol); };
  const contactView = (c) => { const manual = isLeadManual(c.pipeline);
    const v = {...c, id:String(c.id), pipeline:manual ? c.pipeline : contactPipe ? contactPipe.id : null, stage:manual ? c.stage : contactStageFor(contactPipe, c), ...(manual && contactPipe ? {alsoIn:tolAlso(c)} : {})}; viewRaw.current.set(v, c); return v; };
  const contactStored = (v) => {
    const raw = viewRaw.current.get(v);
    if(raw) return raw;
    if(isLeadManual(v.pipeline)){ const {alsoIn, ...rest} = v; return {...rest, id:Number(rest.id)}; }
    const {pipeline, stage, alsoIn, ...rest} = v, value = contactValueFor(contactPipe, stage);
    return {...rest, id:Number(v.id), ...(value !== undefined ? {contactType:value} : {})};
  };
  const contactViews = React.useMemo(() => contacts.map(contactView), [contacts, contactPipe && contactPipe.id, leadPipelineIds]);
  const records = React.useMemo(() => [...deals, ...customers, ...contactViews], [deals, customers, contactViews]);
  WF_LIVE.records = records; WF_LIVE.quotes = quotes;
  const recordActs = React.useMemo(() => ({...dealActivities, ...customerActivities, ...contactActivities}), [dealActivities, customerActivities, contactActivities]);
  const dealsRef = React.useRef(records); dealsRef.current = records;
  const actsRef = React.useRef(recordActs); actsRef.current = recordActs; WF_LIVE.acts = recordActs;
  const contactsRef = React.useRef(contacts); contactsRef.current = contacts;
  // Writes the records back to their stores — only a store whose records changed.
  const writeRecords = (prev, next) => {
    const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
    const split = (list, object) => list.filter(r => recordObjectOf(r.id) === object);
    if(!same(split(prev, 'deals'), split(next, 'deals'))) setDealsRaw(split(next, 'deals'));
    if(setCustomersRaw && !same(split(prev, 'customers'), split(next, 'customers'))) setCustomersRaw(split(next, 'customers'));
    if(setContacts && !same(split(prev, 'contacts'), split(next, 'contacts'))){
      // Each view keeps its stored contact, and the engine's own list follows — so a change made right after (a merge, a person's edit) starts from this one.
      const stored = split(next, 'contacts').map(v => { const c = contactStored(v); viewRaw.current.set(v, c); return c; });
      contactsRef.current = stored;
      setContacts(stored);
    }
  };
  // One Object's records changed by `upd` (a list or list → list): the engine's one change path.
  // Contacts' own changes come as stored contacts (number ids); they're seen as views here.
  const setRecordsOf = (object) => (upd, chain) => setDealsTracked(all => {
    if(object === 'contacts'){
      const mine = contactsRef.current, next = typeof upd === 'function' ? upd(mine) : upd;
      // Changes in a row (a bulk edit, a chain of workflow actions) each start from the last one's result.
      contactsRef.current = next;
      const views = all.filter(r => recordObjectOf(r.id) === 'contacts');
      return [...all.filter(r => recordObjectOf(r.id) !== 'contacts'), ...next.map(c => {
        const prevRaw = mine.find(x => x === c);
        if(prevRaw){ const v = views.find(x => viewRaw.current.get(x) === prevRaw); if(v) return v; }
        return contactView(c);
      })];
    }
    const mine = all.filter(r => recordObjectOf(r.id) === object);
    return [...all.filter(r => recordObjectOf(r.id) !== object), ...(typeof upd === 'function' ? upd(mine) : upd)];
  }, chain);
  // The records as stored, by record type, as they are right now (contacts with their own ids).
  const liveRecords = () => ({contacts:contactsRef.current, deals:dealsRef.current.filter(r => recordObjectOf(r.id) === 'deals'), customers:dealsRef.current.filter(r => recordObjectOf(r.id) === 'customers')});
  const [openPromptId, setOpenPromptId] = React.useState(null);
  // Opened from the Violations panel's card (`direct`): a violation that needs a form opens the form itself.
  const [promptDirect, setPromptDirect] = React.useState(false);
  const openPrompt = (id, opts) => { setPromptDirect(!!(opts && opts.direct)); setOpenPromptId(id); };
  /* What a workflow did that the user should know now: a move it blocked (a modal) or an action it
     ran on its own (a toast; the bell keeps it). Not saved. */
  const [notices, setNotices] = React.useState([]);
  const [violationMode, setViolationMode] = React.useState(false);   // Deals / Customers → Violations: the Object whose violations list is open
  const [violationFocus, setViolationFocus] = React.useState(null);  // {id, nonce}: a violation opened from elsewhere (Dashboard) — selected in the list
  const [recordFocus, setRecordFocus] = React.useState(null);        // {id, nonce}: the record a violation card points to — highlighted where it's shown

  const commit = (fn) => { esRef.current = fn(esRef.current); setEs(esRef.current); };
  const getRun = (id) => esRef.current.runs.find(r => r.id === id);
  const getDeal = (id) => dealsRef.current.find(d => d.id === id);
  // Every record as a workflow on `w`'s pipeline sees it (a lead in two pipelines — recordSeenIn, 2026-11-27).
  const seenRecords = (w) => { const pid = w && w.context && w.context.pipeline; return pid ? dealsRef.current.map(d => recordSeenIn(d, pid)) : dealsRef.current; };
  // `ifBranchId`: that branch's view (IF / ELSE IF — workflows.jsx workflowIfBranches); without it, the workflow (its IF).
  const getWorkflow = (id, ifBranchId) => { const w = normalizeWorkflow((dataRef.current.workflows || []).find(x => x.id === id));
    return w && ifBranchId ? workflowIfBranch(w, ifBranchId) : w; };
  // The active workflows (normalized) and their branches, each as a one-IF workflow, in order.
  const activeBranches = (w) => workflowIfBranches(w).filter(b => b.triggers.length);
  /* All-trigger progress is kept per branch: the IF's as before ("<workflow>:<record>"), an ELSE IF's
     as "<workflow>~<branch>:<record>". */
  const progressKey = (w, dealId) => w.ifBranchIndex ? `${w.id}~${w.ifBranchId}:${dealId}` : `${w.id}:${dealId}`;
  const progressWorkflowId = (key) => key.split(':')[0].split('~')[0];
  const actsOf = (dealId) => actsRef.current[dealId] || [];
  // A record is in a sequence while emails of it are still scheduled for it.
  const enrolledIn = (dealId, seqId) => !!seqId && actsOf(dealId).some(a => a.type === 'email' && a.status === 'scheduled' && a.sequenceId === seqId);
  const patchRun = (id, fn) => commit(s => ({...s, runs:s.runs.map(r => r.id === id ? fn(r) : r)}));
  /* The run history keeps the latest 400 finished runs; a run still waiting, running or with a step
     scheduled is never dropped (its delayed steps and checks must still happen). */
  const runLive = (r) => r.status === 'waiting' || r.status === 'running' || (r.steps || []).some(st => st.status === 'scheduled');
  const addRun = (r) => commit(s => { let done = 0; return {...s, runs:[r, ...s.runs].filter(x => runLive(x) || ++done <= 400)}; });
  const patchStep = (runId, stepId, patch) => { patchRun(runId, r => ({...r, steps:r.steps.map(s => s.id === stepId ? {...s, ...patch} : s)})); settleRun(runId); };

  const pickActs = (m, object) => Object.fromEntries(Object.entries(m).filter(([k]) => recordObjectOf(k) === object));
  const editActivities = (fn) => {
    actsRef.current = fn(actsRef.current);
    contactActsSeen.current = pickActs(actsRef.current, 'contacts');   // the engine's own — not a person's
    setDealActivities(m => pickActs(fn(m), 'deals'));
    if(setCustomerActivities) setCustomerActivities(m => pickActs(fn(m), 'customers'));
    if(setContactActivities) setContactActivities(m => pickActs(fn(m), 'contacts'));
  };
  /* Contacts' activity is written by the Contacts page itself: what a person adds or changes there
     is noticed here and evaluated like any record's (the engine's own changes are already seen). */
  const contactActsSeen = React.useRef(contactActivities);
  /* Effects: what each workflow step changed — property / stage values (from → to), activities and
     records it created, notifications it sent — kept on the step (`effects`). Recorded while a step,
     or the prompt it raised, runs. They're what Revert works from (revertRun — a record's
     automation line). */
  const effectStep = React.useRef(null);   // {runId, stepId}
  const recordEffect = (e) => {
    const t = effectStep.current;
    if(!t) return;
    patchRun(t.runId, r => ({...r, steps:r.steps.map(st => st.id === t.stepId ? {...st, effects:[...(st.effects || []), {...e, at:Date.now()}]} : st)}));
  };
  const withEffects = (runId, stepId, fn) => { const prev = effectStep.current; effectStep.current = {runId, stepId}; try { return fn(); } finally { effectStep.current = prev; } };
  const addActivity = (dealId, act) => {
    editActivities(m => ({...m, [dealId]:[act, ...(m[dealId] || [])]}));
    recordEffect({kind:'activity', recordId:dealId, activityId:act.id, type:act.type, ...(act.status ? {status:act.status} : {})});
  };
  // A deleted record's activity isn't brought back by a late patch (its run's log).
  const patchActivity = (dealId, id, patch) => editActivities(m => m[dealId] ? {...m, [dealId]:m[dealId].map(a => a.id === id ? {...a, ...patch} : a)} : m);

  /* Every change to deals goes through here: a deal entering a stage (moved, or created in it)
     gets its entry time, and its stage events are emitted. `chain` comes from a workflow action. */
  /* Block Entry: the workflows keeping `next` (the deal as it would be) out of the stage it's
     moving into from `prev` — active, that stage is their context's, they have a Block Entry
     action and their triggers hold at this moment (All: every trigger; Any: one): Stage Entry
     Moving Forward / Backward by the move's direction, the others as the record is (entryStateHolds).
     An Enforce Rules block can't be overridden or bypassed: the record enters once the triggers no
     longer hold. */
  function entryBlockers(prev, next, chain){
    const data = dataRef.current, acts = actsOf(next.id);
    const dir = prev.pipeline === next.pipeline ? stageMoveDirection(pipelineById2(data, next.pipeline), prev.stage, next.stage) : null;
    /* IF / ELSE IF: the first branch whose triggers hold decides — it blocks when it has Block
       Stage Entry (`w` is then that branch's view). */
    return (data.workflows || []).map(normalizeWorkflow)
      .filter(w => w.active !== false && w.context.stage === next.stage && w.context.pipeline === next.pipeline
        && workflowAllActions(w).some(a => a.type === 'blockEntry') && appliesToOwner(w, next.owner))
      .map(w0 => {
        for(const w of activeBranches(w0)){
          const views = workflowTriggerViews(w);
          const held = views.filter(v => ['stageEntryForward', 'stageEntryBackward'].includes(v.trigger)
            ? workflowStage(v) === next.stage && dir === (v.trigger === 'stageEntryForward' ? 'forward' : 'backward')
            : blockStateHolds(v, next, data, acts, dealsRef.current, lastChangedAt));
          if(triggersMatchAll(w) ? held.length === views.length : held.length > 0) return (w.actions || []).some(a => a.type === 'blockEntry') ? {w, held} : null;
        }
        return null;
      }).filter(Boolean);
  }
  /* A blocked entry runs the workflow (its triggers held): Block Entry explains the block; the
     workflow's other actions run as usual. */
  function startBlockRun(b, w, held, chain){
    const deal = getDeal(b.dealId);
    if(!deal) return;
    const run = {...baseRun(held[held.length - 1], deal, {chain: chain || {id:wfNewId('ch'), depth:0, visited:[]}, previousStage:b.attempt.fromStage, change:null, entryAttempt:b.attempt, by:causeOfChain(chain)}),
      reasons:runReasons(w, held, deal),
      trace:evaluationTrace(dataRef.current, w, deal, actsOf(deal.id), held.map(v => v.triggerId),
        {from:b.attempt.fromStage, to:b.attempt.toStage, pipeline:b.attempt.toPipeline, attempt:true})};
    if(!guardLoop(run, w, deal)) return;
    begin(w, run, deal, held[held.length - 1]);
  }

  /* Every change to deals goes through here: a deal entering a stage (moved, or created in it)
     gets its entry time (and, entering a pipeline, that time too), and its stage events are
     emitted — unless a Block Entry workflow keeps it out of that stage: then it stays where it
     was (its other changes are kept). Returns {blocked:[{dealId, attempt, workflows}]}. */
  /* Associated Record Created: a new record linked to another — as it's created, or in the same
     action (a contact created from a deal, then linked to it) — is the other record's event. Linking
     a record that already existed isn't a creation. Links: a deal's or customer's contacts
     (`contactIds`), a customer's deals (`dealIds`). `freshIds`: records created in this action. */
  const freshIds = React.useRef(new Set());
  const markFresh = (ids) => {
    if(!ids.length) return;
    if(!freshIds.current.size) setTimeout(() => freshIds.current.clear(), 0);
    ids.forEach(id => freshIds.current.add(String(id)));
  };
  const associationPairs = (list) => {
    const out = new Set();
    list.forEach(r => {
      const o = recordObjectOf(r.id);
      if(o === 'deals' || o === 'customers') contactIdsOf(r).forEach(c => out.add(`${r.id}|${c}`));
      if(o === 'customers') (r.dealIds || []).forEach(d => out.add(`${r.id}|${d}`));
    });
    return out;
  };
  function emitAssociatedCreated(prev, next, created, chain){
    markFresh(created.map(d => d.id));
    const before = associationPairs(prev), fresh = freshIds.current, byId = (id) => next.find(r => String(r.id) === id);
    const fire = (onId, newId) => { const on = byId(onId), made = byId(newId);
      if(on && made) emit({type:'associatedRecordCreated', recordId:on.id, pipelineId:on.pipeline, attrs:{object:recordObjectOf(made.id), associatedId:made.id}}, chain); };
    associationPairs(next).forEach(k => {
      if(before.has(k)) return;
      const [a, b] = k.split('|');
      if(fresh.has(b)) fire(a, b);
      if(fresh.has(a)) fire(b, a);
    });
  }
  const setDealsTracked = (upd, chain) => {
    const prev = dealsRef.current;
    const blocks = [], holds = [];
    const raw = (typeof upd === 'function' ? upd(prev) : upd).map(dIn => {
      const p = prev.find(x => x.id === dIn.id);
      /* A contact: its stage and its Types of Contact value are one — a move sets the value; a
         change of the value moves it. */
      let d0 = dIn;
      // (A lead in a manual pipeline isn't: its stage is that pipeline's, its Type of Lead a property.)
      if(recordObjectOf(dIn.id) === 'contacts' && contactPipe && !isLeadManual(dIn.pipeline)){
        if(p && dIn.stage !== p.stage){ const v = contactValueFor(contactPipe, dIn.stage); if(v !== undefined && v !== dIn.contactType) d0 = {...dIn, contactType:v}; }
        else { const st = contactStageFor(contactPipe, dIn); if(st !== dIn.stage) d0 = {...dIn, stage:st, pipeline:contactPipe.id}; }
      }
      /* A lead in a manual pipeline is also in Type of Lead (2026-11-27): a move to a Type of Lead stage
         made on it (a Type of Lead workflow's Move Stage, seeing it there) is its Type of Lead value;
         its manual stage stays. A Type of Lead move a Block Stage Entry workflow keeps out is undone. */
      const tolLead = p && recordObjectOf(dIn.id) === 'contacts' && contactPipe && isLeadManual(p.pipeline) && isLeadManual(d0.pipeline);
      if(tolLead && d0.stage !== p.stage && d0.pipeline === p.pipeline && !(pipelineById2(dataRef.current, p.pipeline) || {stages:[]}).stages.some(s => s.id === d0.stage)){
        const v = contactValueFor(contactPipe, d0.stage);
        d0 = {...d0, stage:p.stage, ...(v !== undefined ? {contactType:v} : {})};
      }
      if(tolLead){
        const fromT = contactStageFor(contactPipe, p), toT = contactStageFor(contactPipe, d0);
        const by = toT && fromT !== toT && !(chain && chain.revert) && !WF_UNDO_PUTTING ? entryBlockers(tolSeen(p), tolSeen(d0), chain) : [];
        if(by.length){
          blocks.push({dealId:d0.id, by, attempt:{fromStage:fromT, fromPipeline:contactPipe.id, toStage:toT, toPipeline:contactPipe.id, byPerson: !chain || !chain.depth || !!chain.byPerson}});
          d0 = {...d0, contactType:p.contactType};
        }
      }
      /* Owner handover: an owned record given by a person to someone else stays with its owner
         until the new owner accepts (see WF_OWNER_DIRECT, above). */
      if(p && p.owner !== d0.owner && !WF_QUIET_HISTORY && !(chain && (chain.workflowId || chain.revert))){
        const us = dataRef.current.users || [], from = userIdOf(p.owner, us), to = userIdOf(d0.owner, us), key = `${d0.id}|${to}`;
        if((WF_OWNER_DIRECT.get(key) || 0) > Date.now()) WF_OWNER_DIRECT.delete(key);
        else if(from && to && from !== to && to !== currentUserId(dataRef.current) && !WF_UNDO_PUTTING){ holds.push({record:p, from, to}); d0 = {...d0, owner:p.owner}; }
      }
      if(!p || !d0.stage || (p.stage === d0.stage && p.pipeline === d0.pipeline)) return d0;
      const by = (chain && chain.revert) || WF_UNDO_PUTTING ? [] : entryBlockers(p, d0, chain);   // a revert puts a record back where it was
      if(!by.length) return d0;
      blocks.push({dealId:d0.id, by, attempt:{fromStage:p.stage, fromPipeline:p.pipeline, toStage:d0.stage, toPipeline:d0.pipeline,
        byPerson: !chain || !chain.depth || !!chain.byPerson}});
      // Blocked: it stays where it was — a contact keeps its Types of Contact value too.
      return {...d0, stage:p.stage, pipeline:p.pipeline, ...(recordObjectOf(d0.id) === 'contacts' && !isLeadManual(p.pipeline) ? {contactType:p.contactType} : {})};
    });
    const now = Date.now(), changes = [], propChanges = [], tolChanges = [];   // tolChanges: manual leads' Type of Lead moves (seen there)
    // Who made this change, for its history: the workflow (named) or the person signed in.
    const changedBy = () => { const wf = chain && chain.workflowId && getWorkflow(chain.workflowId);
      return wf ? {source:'team', by:`${wf.name || workflowTitle(dataRef.current, wf)} (workflow)`, viaWorkflow:wf.id} : WF_HANDOVER_BY ? {source:'team', by:WF_HANDOVER_BY, handover:true} : {source:'you', by:CURRENT_USER.name}; };
    // Each record's own Object's properties.
    const propsCache = {}, allPropsOf = (d) => propsCache[recordObjectOf(d.id)] || (propsCache[recordObjectOf(d.id)] = objectProperties(dataRef.current, recordObjectOf(d.id)));
    const created = [], updated = [];
    const same = (a, b) => (isBlank(a) && isBlank(b)) || samePropertyValue(a, b);
    const next = raw.map(dRaw => {
      const p = prev.find(x => x.id === dRaw.id), d1 = recordSystemValues(dataRef.current, p, dRaw, now);
      const allProps = allPropsOf(d1), props = allProps.filter(pr => !['stage', 'pipeline'].includes(pr.key));
      // A new deal keeps its exact creation time (`created` is shown to the minute) — Trigger Scope counts from it.
      const d0c = p || d1.createdAt ? d1 : {...d1, createdAt:now};
      // A new record keeps who gave it its owner (Owner Assigned By).
      const d0 = !p && d0c.owner && !d0c.ownerSetBy && !WF_QUIET_HISTORY ? {...d0c, ownerSetBy:changedBy().by} : d0c;
      // Property changes on an existing deal (a new deal isn't a property change); each property's
      // last change time is kept on the deal (`changedAt`) for Is changed / Is not changed.
      const changedKeys = p ? props.filter(pr => !same(p[pr.key], d0[pr.key])).map(pr => pr.key) : [];
      // Each property keeps its latest stamp (a record written from an older copy can't take one back).
      const latest = (a = {}, b = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, Math.max(Number(a[k]) || 0, Number(b[k]) || 0)]));
      const d = p && (changedKeys.length || (p.changedAt && !d0.changedAt) || (d0.changedAt && d0.changedAt !== p.changedAt))
        ? {...d0, changedAt:{...latest(p.changedAt, d0.changedAt), ...Object.fromEntries(changedKeys.map(k => [k, now]))}} : d0;
      changedKeys.forEach(k => propChanges.push({deal:d, property:k, from:p[k], to:d[k]}));
      // Record events: a new deal; any change to an existing one (stage moves too) — one per save.
      if(!p) created.push(d); else if(allProps.some(pr => !same(p[pr.key], d[pr.key]))) updated.push(d);
      /* A lead in a manual pipeline (2026-11-27): its Type of Lead stage follows its value — entered
         now when that changes (a stage change in Type of Lead of its own), else kept from before. */
      let dT = d;
      if(contactPipe && d !== p && recordObjectOf(d.id) === 'contacts' && isLeadManual(d.pipeline)){
        const tol = contactPipe.id, toT = contactStageFor(contactPipe, d), pManual = !!p && isLeadManual(p.pipeline);
        const fromT = !p ? null : pManual ? contactStageFor(contactPipe, p) : p.stage, kept = !!p && fromT === toT;
        const enteredAt = kept ? (pManual ? (((p.alsoIn || {})[tol] || {}).enteredAt || p.typeEnteredAt || 0) : (p.stageEnteredAt || 0)) : now;
        const cur = (d.alsoIn || {})[tol] || {};
        if(cur.stage !== toT || cur.enteredAt !== enteredAt || d.typeEnteredAt !== enteredAt) dT = {...d, typeEnteredAt:enteredAt, alsoIn:{...(d.alsoIn || {}), [tol]:{stage:toT, enteredAt}}};
        if(!kept && toT) tolChanges.push({prev: p ? (pManual ? tolSeen(p) : p) : null, next:recordSeenIn(dT, tol)});
      }
      if(dT.stage && (!p || p.stage !== dT.stage || p.pipeline !== dT.pipeline)){
        const n = {...dT, stageEnteredAt:now, ...(!p || p.pipeline !== dT.pipeline ? {pipelineEnteredAt:now} : {})};
        changes.push({prev:p || null, next:n});
        return n;
      }
      return dT;
    });
    dealsRef.current = next;
    writeRecords(prev, next);
    if(WF_UNDO_SINK && !chain){ const was = new Map(prev.map(r => [r.id, r])); next.forEach(n => { const p = was.get(n.id); if(p && p !== n) WF_UNDO_SINK.push([p, n]); }); }
    /* The handovers this change started: one per record, for its new owner — in their bell until
       they accept or decline. Another one for the same record takes the place of one still pending.
       The Handover Note is kept on the record as a note. */
    if(holds.length){
      const made = holds.map(h => { const k = `${h.record.id}|${h.to}`, staged = WF_HANDOVER_NOTES.get(k); WF_HANDOVER_NOTES.delete(k);
        return {id:wfNewId('ho'), recordId:h.record.id, object:recordObjectOf(h.record.id), recordName:h.record.name || '', from:h.from, to:h.to, by:CURRENT_USER.name, byId:currentUserId(dataRef.current) || '',
          note: staged && staged.until > now ? staged.note : '', at:now, status:'pending'}; });
      commit(st => ({...st,
        handovers:[...made, ...(st.handovers || []).map(x => x.status === 'pending' && made.some(m => m.recordId === x.recordId) ? {...x, status:'cancelled', decidedAt:now} : x)].slice(0, 400),
        notifications:capNotifications([...made.map(m => ({id:wfNewId('nt'), userId:m.to, kind:'handover', object:'direct', handoverId:m.id, recordId:m.recordId, dealName:m.recordName, by:m.by,
          text:`${m.by} is handing ${m.recordName || 'a record'} over to you.`, at:now, read:false, channels:{inApp:true}})), ...st.notifications])}));
      made.filter(m => m.note).forEach(m => addActivity(m.recordId, {id:wfNewId('hon'), ...recordKey(m.recordId), type:'note', at:new Date(now), body:m.note, handoverNote:true, source:'you', by:CURRENT_USER.name}));
    }
    // Every event from this one change carries its batch (so a workflow starts once per change).
    const outerBatch = batchRef.current;
    batchRef.current = wfNewId('b');
    changes.forEach(c => onStageChange(c.prev, c.next, chain));
    tolChanges.forEach(c => onStageChange(c.prev, c.next, chain));
    // A record that moved (the pending move completed, or moved elsewhere) has no pending move left.
    const movedPending = changes.filter(c => c.prev && (esRef.current.pendingMoves || {})[c.next.id]).map(c => c.next.id);
    if(movedPending.length) commit(s => ({...s, pendingMoves:Object.fromEntries(Object.entries(s.pendingMoves || {}).filter(([id]) => !movedPending.includes(id)))}));
    // Created / Updated / Cleared never overlap.
    propChanges.forEach(c => emit({type: isBlank(c.from) ? 'propertyCreated' : isBlank(c.to) ? 'propertyCleared' : 'propertyUpdated',
      recordId:c.deal.id, pipelineId:c.deal.pipeline, attrs:{property:c.property, from:c.from ?? '', to:c.to ?? ''}}, chain));
    /* Owner history, on every path that changes a deal's owner (a person, or a workflow — named). */
    propChanges.filter(c => c.property === 'owner').forEach(c => {
      // A new owner: the record's User Properties (its owner's) change with it.
      const before = userPropertiesOf(dataRef.current, c.from) || {}, after = userPropertiesOf(dataRef.current, c.to) || {};
      userPropertyFields(dataRef.current).filter(f => !samePropertyValue(before[f.key], after[f.key])).forEach(f => emitScoped(c.deal.id, 'owner', f.key, before[f.key], after[f.key], chain));
      // First Owner Status: the records whose first owner this record's is (itself, or its newer duplicates when it's the oldest).
      const fa = userStatusOf(dataRef.current, c.from), fb = userStatusOf(dataRef.current, c.to);
      if(fa !== fb) firstOwnerFollowers(c.deal).forEach(id => emitScoped(id, 'owner', FIRST_OWNER_STATUS, fa, fb, chain));
      addActivity(c.deal.id, {id:wfNewId('own'), ...recordKey(c.deal.id), type:'ownerChange', at:new Date(now), from:c.from || null, to:c.to || null, ...changedBy()});
      // Its open violations go to the new owner (they're the record owner's to resolve).
      if(esRef.current.prompts.some(p => p.status === 'pending' && p.dealId === c.deal.id && p.userId === c.from))
        commit(st => ({...st, prompts:st.prompts.map(p => p.status === 'pending' && p.dealId === c.deal.id && p.userId === c.from ? {...p, userId:c.to || null} : p)}));
    });
    /* Property history: each value a person or a workflow changed, as it read before and after. The
       owner and the stage have their own history (a contact's Contact Type is its stage); values
       the system sets itself aren't kept. A revert leaves none: it takes the workflow's own away
       (its effects), and the record reads as before. */
    if(!WF_QUIET_HISTORY && !(chain && chain.revert)) propChanges.filter(c => c.property !== 'owner' && !(c.property === 'contactType' && recordObjectOf(c.deal.id) === 'contacts' && contactPipe)).forEach(c => {   // Type of Lead is a stage — in a manual pipeline too (2026-11-27)
      const pr = allPropsOf(c.deal).find(x => x.key === c.property);
      if(!pr || pr.auto || pr.derived) return;
      const before = prev.find(x => x.id === c.deal.id) || c.deal;
      addActivity(c.deal.id, {id:wfNewId('prp'), ...recordKey(c.deal.id), type:'propertyChange', at:new Date(now), property:pr.key, label:pr.label,
        from:propertyValueText(pr, before, c.from), to:propertyValueText(pr, c.deal, c.to), raw:{from:c.from ?? null, to:c.to ?? null}, ...changedBy()});   // `raw`: the values themselves — what a notification's Undo puts back (notifications.jsx)
    });
    /* Stage history: every move of an existing record (a person's, or a workflow's — named), with
       the stages' names as they were. Only a move from a stage into a stage the pipeline has: a record
       seen in no stage before, or into a stage the pipeline doesn't hold, logs nothing (2026-12-01 —
       leads got rows reading "— → —" while their branch's stages were being set up). */
    [...changes, ...tolChanges].filter(c => c.prev && c.prev.stage && stageLabelIn(dataRef.current, c.next.pipeline, c.next.stage)).forEach(c => addActivity(c.next.id, {id:wfNewId('stg'), ...recordKey(c.next.id), type:'stageChange', at:new Date(now),
      from:{pipeline:c.prev.pipeline, stage:c.prev.stage, label:stageLabelIn(dataRef.current, c.prev.pipeline, c.prev.stage), pipelineLabel:pipelineLabelIn(dataRef.current, c.prev.pipeline)},
      to:{pipeline:c.next.pipeline, stage:c.next.stage, label:stageLabelIn(dataRef.current, c.next.pipeline, c.next.stage), pipelineLabel:pipelineLabelIn(dataRef.current, c.next.pipeline)}, ...changedBy()}));
    /* The record's own story (2026-11-18): "<Record> created" on a new record — by whom,
       through which form (a form submission marks itself, WF_FORM_PENDING) — and its first owner as
       "Owner assigned"; a new deal is noted on its contacts ("Deal created"), as a new customer is.
       Not while records are merged, split or reverted back. */
    if(!WF_QUIET_HISTORY && !(chain && chain.revert)) created.forEach(d => {
      const obj = recordObjectOf(d.id), noun = typeSingular(obj, {contacts:'Lead', deals:'Deal', customers:'Customer'}[obj]);
      const form = WF_FORM_PENDING && WF_FORM_PENDING.submission && WF_FORM_PENDING.submission.object === obj ? WF_FORM_PENDING.form : null;
      const who = form ? {source:'client', by:''} : changedBy();
      addActivity(d.id, {id:wfNewId('new'), ...recordKey(d.id), type:'recordCreated', at:new Date(now), noun, name:d.name || '', ...(form ? {formName:form.name || ''} : {}), ...who});
      if(d.owner) addActivity(d.id, {id:wfNewId('own'), ...recordKey(d.id), type:'ownerChange', at:new Date(now + 1), from:null, to:d.owner, ...changedBy()});
      if(obj === 'deals') contactIdsOf(d).map(String).filter(id => next.some(r => String(r.id) === id)).forEach(id =>
        addActivity(id, {id:wfNewId('dcr'), ...recordKey(id), type:'dealCreated', at:new Date(now), dealId:d.id, dealName:d.name || '', ...changedBy()}));
    });
    // A new customer: noted on its deals and its contacts ("Customer created").
    created.filter(d => recordObjectOf(d.id) === 'customers').forEach(d =>
      [...(d.dealIds || []), ...contactIdsOf(d).map(String)].filter(id => next.some(r => r.id === id)).forEach(id =>
        addActivity(id, {id:wfNewId('cus'), ...recordKey(id), type:'customerCreated', at:new Date(now), customerId:d.id, customerName:d.name || '', ...changedBy()})));
    created.forEach(d => emit({type:'recordCreated', recordId:d.id, pipelineId:d.pipeline, attrs:{}}, chain));
    /* A record created straight into a stage a Block Stage Entry workflow guards: it's created there,
       and the workflow raises a violation for its owner to change the values (it isn't moved). */
    created.filter(d => d.stage).forEach(d => entryBlockers({pipeline:d.pipeline, stage:null}, d, chain).forEach(({w, held}) =>
      fire(w, held, d, () => ({...baseRun(held[held.length - 1], d, {chain: chain || {id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, by:causeOfChain(chain)}), existingRecord:true, createdInStage:true}), null, {ordered:true})));
    updated.forEach(d => emit({type:'recordUpdated', recordId:d.id, pipelineId:d.pipeline, attrs:{}}, chain));
    emitAssociatedCreated(prev, next, created, chain);
    // Associated Record · Is changed: each record associated with one that changed.
    updated.forEach(d => next.filter(r => recordsLinked(d, r)).forEach(r =>
      emit({type:'associatedRecordChanged', recordId:r.id, pipelineId:r.pipeline, attrs:{object:recordObjectOf(d.id), associatedId:d.id}}, chain)));
    batchRef.current = outerBatch;
    blocks.forEach(b => b.by.forEach(({w, held}) => startBlockRun(b, w, held, chain)));
    return {blocked:blocks.map(b => ({dealId:b.dealId, attempt:b.attempt, workflows:b.by.map(x => x.w.name || workflowTitle(dataRef.current, x.w))}))};
  };

  /* Undo right away (withUndo, above). A change: {id, object, from, to} — only the values a person can
     set: the record type's own properties, its stage and pipeline (a lead in Type of Lead: that
     value), its links, photo and Lost Reason; never what the system keeps beside them. */
  const undoSame = (a, b) => (isBlank(a) && isBlank(b)) || samePropertyValue(a, b) || JSON.stringify(a) === JSON.stringify(b);
  const undoKeys = (object, p, n) => [...new Set([...objectProperties(dataRef.current, object).filter(x => !x.auto && !x.derived && !['stage', 'pipeline'].includes(x.key)).flatMap(x => [x.key, amountCurrencyKey(x)]),
    'photo', 'lostReason', 'contactIds', 'dealIds', ...(object !== 'contacts' || isLeadManual(p.pipeline) || isLeadManual(n.pipeline) ? ['pipeline', 'stage'] : [])])].filter(Boolean);
  WF_UNDO = {
    changes:(sink) => { const first = new Map(), last = new Map();
      sink.forEach(([p, n]) => { if(!first.has(p.id)) first.set(p.id, p); last.set(n.id, n); });
      return [...first].map(([id, p]) => { const n = last.get(id), object = recordObjectOf(id), keys = undoKeys(object, p, n).filter(k => !undoSame(p[k], n[k]));
        return keys.length ? {id, object, from:Object.fromEntries(keys.map(k => [k, p[k]])), to:Object.fromEntries(keys.map(k => [k, n[k]])), pipeline:n.pipeline, stage:n.stage} : null; }).filter(Boolean); },
    say:(changes) => { const c = changes[0]; if(!c) return '';
      const tol = c.object === 'contacts' && contactPipe && contactPipe.propertyKey, all = Object.keys(c.to), keys = all.length > 1 ? all.filter(k => k !== 'lostReason') : all, moved = keys.length > 0 && keys.every(k => ['stage', 'pipeline'].includes(k) || (k === tol && !isLeadManual(c.pipeline)));
      const props = objectProperties(dataRef.current, c.object), noun = typeSingular(c.object, {contacts:'Lead', deals:'Deal', customers:'Customer'}[c.object]);
      const named = props.filter(x => keys.includes(x.key));
      const one = moved ? `Moved to ${stageLabelIn(dataRef.current, c.pipeline, c.stage)}` : keys.length === 1 && keys[0] === 'owner' ? (isBlank(c.to.owner) ? 'Owner removed' : 'Owner changed')
        : named.length === 1 ? `${named[0].label} changed` : `${noun} saved`;
      return changes.length === 1 ? one : `${changes.length.toLocaleString('en-US')} ${typePlural(c.object, noun).toLowerCase()} updated`; },
    // → how many records had something put back.
    put:(changes) => { const by = new Map();
      changes.forEach(c => { const r = getDeal(c.id); if(!r) return;
        const keys = Object.keys(c.from).filter(k => undoSame(r[k], c.to[k])); if(keys.length) by.set(c.id, Object.fromEntries(keys.map(k => [k, c.from[k]]))); });
      if(!by.size) return 0;
      notifUndoing(); WF_UNDO_PUTTING = true;   // what an Undo causes carries no Undo in the bell (notifications.jsx)
      try { setDealsTracked(all => all.map(r => by.has(r.id) ? {...r, ...by.get(r.id)} : r)); } finally { WF_UNDO_PUTTING = false; }
      return by.size; },
  };

  /* A change in a record's Customer Profile, Accounting or owner's User Properties: its time is kept
     (Is changed / Is not changed) and it's evaluated like a change to the record's own property. */
  function emitScoped(recordId, scope, key, from, to, chain){
    const k = `${scope}:${key}`, rec = getDeal(recordId);
    commit(s => ({...s, scopeChangedAt:{...(s.scopeChangedAt || {}), [`${recordId}|${k}`]:Date.now()}}));
    emit({type: isBlank(from) ? 'propertyCreated' : isBlank(to) ? 'propertyCleared' : 'propertyUpdated', recordId, pipelineId:rec && rec.pipeline, attrs:{property:k, from:from ?? '', to:to ?? ''}}, chain);
  }
  // When a property last changed: a record's own (its changedAt), else its scope's.
  const lastChangedAt = (d, c) => scopeOf(c) === 'record' ? (d.changedAt || {})[c.property] || 0 : ((esRef.current.scopeChangedAt || {})[`${d.id}|${scopedPropertyKey(c)}`] || 0);
  const batchRef = React.useRef(null);
  /* Who set a workflow off (2026-12-15, Mohsin — a violation's Violated By): the person who made the
     change, a workflow (its own change), time (a timer — Stay at Stage, not updated within …), a
     form the client submitted or an email they sent, or a record already there when the workflow
     was turned on. Kept on the event, then on its run and the violation (`causedBy`). */
  const personCause = () => ({userId:currentUserId(dataRef.current), name:actorName()});
  const workflowCause = (id) => { const w = getWorkflow(id); return {workflowId:id, name: w ? (w.name || workflowTitle(dataRef.current, w)) : ''}; };
  const causeOfChain = (chain) => {
    if(WF_FORM_PENDING) return {via:'form', formName:(WF_FORM_PENDING.form || {}).name || ''};
    if(!chain || chain.byPerson) return personCause();
    if(chain.workflowId || chain.byWorkflow) return workflowCause(chain.workflowId || chain.byWorkflow);
    return chain.depth ? null : personCause();
  };
  const timeCause = (v) => ({time:true, text:triggerSummary(dataRef.current, v) || ''});
  const activityCause = (a) => a.viaWorkflow ? workflowCause(a.viaWorkflow) : a.direction === 'received' ? {via:'email', name:a.sender || a.from || ''}
    : a.by ? {userId:((dataRef.current.users || []).find(u => u.name === a.by) || {}).id || null, name:a.by} : personCause();
  const emit = (partial, chain) => {
    const ev = {id:wfNewId('ev'), at:Date.now(), objectId:recordObjectOf(partial.recordId), ...partial, batch:batchRef.current, chain: chain || {id:wfNewId('ch'), depth:0, visited:[]}};
    if(ev.by === undefined) ev.by = causeOfChain(chain);
    commit(s => ({...s, events:[ev, ...s.events].slice(0, 300)}));
    if(WF_PROPERTY_EVENTS.includes(ev.type)) endRequiredValueViolations(ev.recordId);
    if(WF_PROPERTY_EVENTS.includes(ev.type)) endOutdatedViolations(ev);
    // A proposed owner (Assign Record Owner · Track Violations) ends once the record's owner is set any other way.
    if(WF_PROPERTY_EVENTS.includes(ev.type) && ev.attrs.property === 'owner') endViolations(p => p.kind === 'assignOwner' && p.dealId === ev.recordId, () => ['done', 'Owner assigned']);
    if(ev.type === 'associatedRecordCreated' || ev.type === 'associatedRecordChanged') endAssociatedViolations(ev);
    if(ev.type === 'callMade') endViolations(p => p.kind === 'initiateCall' && p.dealId === ev.recordId, () => ['done', `Call made${ev.attrs && ev.attrs.outcome ? ` · ${ev.attrs.outcome}` : ''}`]);
    exitSequencesOn(ev);
    dispatch(ev);
    return ev;
  };

  function onStageChange(prev, next, chain){
    const data = dataRef.current;
    const pipeline = pipelineById2(data, next.pipeline);
    /* A lead in two pipelines (2026-11-27): a move in one leaves it where it is in the other — what
       belongs to a pipeline and stage it's still in is untouched. */
    const stillThere = (pid, st) => { const x = recordSeenIn(next, pid); return !!x && !!pid && x.pipeline === pid && (st == null || x.stage === st); };
    const stays = !!prev && !!prev.stage && prev.pipeline !== next.pipeline && stillThere(prev.pipeline, prev.stage);
    if(prev && prev.stage && !stays){
      // Leaving a stage ends its Stay at Stage timers.
      cancelWaiting(r => r.dealId === next.id && r.stage === prev.stage && r.pipeline === prev.pipeline, 'Left the stage before the time passed');
      /* Leaving a stage: its stage-based rules stop applying to the record —
           · Stay at Stage checks end (above) and delayed steps skip (executeStep);
           · All-trigger progress starts over on the next entry (below);
           · violations are stage-specific: an open one raised in a stage the record is no longer in
             (its workflow's stage — for Block Entry, the stage it kept the record out of), or in a
             pipeline it left, is resolved as Not applicable. That isn't Completed: the requirement
             simply no longer applies. A Move Stage violation whose stage the record moved to is
             Completed. The destination stage's workflows are evaluated on entry (the stage events
             below) and raise its own violations. */
      const toLabel = stageLabelOf(data, next.pipeline, next.stage);
      esRef.current.prompts.filter(p => p.status === 'pending' && p.required && p.dealId === next.id).forEach(p => {
        if(p.kind === 'moveStage' && p.payload.stage === next.stage && next.pipeline === (p.payload.pipeline || p.pipeline || prev.pipeline)) return resolvePrompt(p.id, 'done', `Moved to ${toLabel}`);
        // Throughout the lifecycle: it stays open across stages until it's met.
        const leftPipeline = !p.lifecycle && !!p.pipeline && p.pipeline !== next.pipeline && !stillThere(p.pipeline);
        const leftStage = !p.lifecycle && !!p.stage && (p.pipeline && p.pipeline !== next.pipeline ? !stillThere(p.pipeline, p.stage) : p.stage !== next.stage);
        const moving = !p.pipeline || p.pipeline === prev.pipeline || p.pipeline === next.pipeline;
        if((p.kind === 'blockEntry' && moving) || leftPipeline || leftStage) resolvePrompt(p.id, 'notApplicable', `No longer applicable · moved to ${toLabel}`);
      });
      commit(s => ({...s, triggerProgress:Object.fromEntries(Object.entries(s.triggerProgress || {}).filter(([k]) => {
        const did = k.split(':')[1], w = did === next.id && getWorkflow(progressWorkflowId(k));
        return !(w && w.context.stage === prev.stage && w.context.pipeline === prev.pipeline);
      }))}));
      const samePipeline = prev.pipeline === next.pipeline;
      emit({type:'stageExit', recordId:next.id, pipelineId:prev.pipeline, attrs:{fromStage:prev.stage, toStage: samePipeline ? next.stage : null, enteredAt:prev.stageEnteredAt || 0,
        pipelineEnteredAt:prev.pipelineEnteredAt || createdTime(prev)}}, chain);
      const dir = samePipeline && stageMoveDirection(pipeline, prev.stage, next.stage);
      if(dir) emit({type: dir === 'forward' ? 'stageForward' : 'stageBackward', recordId:next.id, pipelineId:next.pipeline, attrs:{fromStage:prev.stage, toStage:next.stage}}, chain);
      if(!samePipeline && prev.pipeline) emit({type:'pipelineExit', recordId:next.id, pipelineId:prev.pipeline, attrs:{toPipeline:next.pipeline}}, chain);
    }
    // Pipeline Entry: a record new in a pipeline (created in it, or moved into it).
    if(!prev || !prev.stage || prev.pipeline !== next.pipeline) emit({type:'pipelineEntry', recordId:next.id, pipelineId:next.pipeline, attrs:{fromPipeline: prev ? prev.pipeline || null : null}}, chain);
    emit({type:'stageEntry', recordId:next.id, pipelineId:next.pipeline, attrs:{fromStage: prev && prev.pipeline === next.pipeline ? prev.stage : null, toStage:next.stage}}, chain);
  }

  /* Which active workflows an event fires — in the workflow's object, or any (Company-wide): each trigger is matched on
     its own (TRIGGER_MATCHERS, on the trigger's view of the workflow). Any: one run per event,
     however many triggers it matches. All: the matched triggers are marked as fired. Stay at
     Stage schedules its check instead (it fires when the time has passed). */
  const firedBatches = React.useRef(new Set());
  // Precedence: what each workflow changed on a record during the event being dispatched (null outside one).
  const claimsRef = React.useRef(null);
  function dispatch(ev){
    if(ev.chain && ev.chain.revert) return;   // a revert undoes — it starts no workflow
    const rec = getDeal(ev.recordId);
    // Precedence: the claims last for this event, and for the events its changes start meanwhile.
    const outer = !claimsRef.current; if(outer) claimsRef.current = new Map();
    try {
    // Record events reach the record's workflows (Company-wide ones run per user — checkCompanyUsers).
    /* IF / ELSE IF: every branch's triggers are matched (their timers and ended violations are
       their own); then the branches are checked left to right and the first whose triggers hold
       runs — the ones after it don't, for this event. */
    // Company-wide first, then Team, then Personal (precedence); within a level, as listed.
    (dataRef.current.workflows || []).map(normalizeWorkflow).filter(w => w.active !== false && !!w.context.object && w.context.object === ev.objectId)
      .sort((a, b) => workflowLevelRank(a) - workflowLevelRank(b)).forEach(w0 => {
     const deal = recordSeenFor(w0, rec);   // a lead in two pipelines: as it sits in this workflow's (2026-11-27)
     activeBranches(w0).map(w => {
      const fired = [];
      workflowTriggerViews(w).forEach(v => {
        if(deal && !inTriggerScope(v, deal, ev)) return;   // outside the Trigger Scope (New Records)
        const match = TRIGGER_MATCHERS[v.trigger];
        const r = match && match(v, ev, deal, dataRef.current, deal ? actsOf(deal.id) : []);
        if(r === 'stay'){ if(deal) scheduleStay(v, deal, ev.chain); }
        else if(r || (deal && entersContext(v, ev, deal) && entryStateHolds(v, deal, dataRef.current, actsOf(deal.id)))){
          fired.push(v);
          if(isStageQuietTrigger(v)) markStateFired(v, deal);
        }
        // Is not changed · In this stage: the property changed in the stage, so its violation ends.
        if(deal && WF_PROPERTY_EVENTS.includes(ev.type) && v.trigger === 'propertyUpdate' && v.triggerConfig.op === 'notChanged' && scopedPropertyKey(v.triggerConfig) === ev.attrs.property && (inContext(v, deal) || v.triggerConfig.when === 'lifecycle'))
          endViolations(p => p.dealId === deal.id && p.workflowId === w.id, () => ['cleared', `${(recordProps(deal).find(x => x.key === ev.attrs.property) || {}).label || 'Property'} changed`]);
      });
      return {w, fired};
     }).some(({w, fired}) => {
      if(!fired.length || !deal) return false;
      const change = WF_PROPERTY_EVENTS.includes(ev.type) ? {property:ev.attrs.property, from:ev.attrs.from, to:ev.attrs.to} : null;
      // A stage move the user made (not a workflow): an automatic move straight back out of it is a block.
      const userMove = !ev.chain.depth && WF_STAGE_EVENTS.includes(ev.type) && ev.attrs.toStage ? {from:ev.attrs.fromStage || null, to:ev.attrs.toStage} : null;
      return fire(w, fired, deal, () => baseRun(fired[fired.length - 1], deal, {eventId:ev.id, chain:ev.chain, previousStage:ev.attrs.fromStage || null, change, userMove, by:ev.by || null}), ev.batch, {ordered:true});
     });
    });
    } finally { if(outer) claimsRef.current = null; }
  }
  /* An ELSE IF's own timer or check (Stay at Stage, not changed for…, a count going down): the
     branches before it are checked first, as they are now — one whose triggers hold (a moment can't:
     only states and where the record sits — heldByExisting) keeps it from running. */
  function earlierBranchHolds(w, deal){
    if(!w.ifBranchIndex) return false;
    const acts = actsOf(deal.id);
    return activeBranches(getWorkflow(w.id) || w).filter(b => b.ifBranchIndex < w.ifBranchIndex).some(b => {
      const views = workflowTriggerViews(b), held = heldByExisting(b, deal, dataRef.current, acts);
      return triggersMatchAll(b) ? held.length === views.length : held.length > 0;
    });
  }
  /* Triggers fired for a deal: Any — the run starts; All — they're marked, and the run starts once
     every trigger has fired (then the marks clear, so all are needed again). Either way, at most
     one run per workflow and deal for one change (`batch`). `w`: the branch's view (IF / ELSE IF);
     → true when its triggers held (a run started, or was stopped as a loop): the branches after it
     aren't checked. `opts.ordered`: the caller checks the branches in order itself. */
  function fire(w, fired, deal, makeRun, batch, opts){
    const batchKey = batch && `${w.id}:${deal.id}:${batch}`;
    if(batchKey && firedBatches.current.has(batchKey)) return true;   // this change already started it
    if(!(opts && opts.ordered) && earlierBranchHolds(w, deal)) return false;
    if(triggersMatchAll(w)){
      const key = progressKey(w, deal.id);
      /* A state trigger (a count, a property's value) that's true as another one fires counts too —
         e.g. Stay at Stage firing on a deal that already had its calls. */
      const acts = actsOf(deal.id);
      const holding = workflowTriggerViews(w).filter(v => !fired.some(f => f.triggerId === v.triggerId) && !(v.trigger === 'propertyUpdate' && isChangeOp((v.triggerConfig || {}).op))
        && entryStateHolds(v, deal, dataRef.current, acts)).map(v => v.triggerId);
      /* A state trigger marked earlier counts only while it still holds — Amount > 20,000 and
         Amount < 30,000 is a range: 45,000 doesn't meet it because 5,000 once did. */
      const views = workflowTriggerViews(w), lapsed = (id) => { const v = views.find(x => x.triggerId === id);
        return !!v && isStateTrigger(v) && !fired.some(f => f.triggerId === id) && !entryStateHolds(v, deal, dataRef.current, acts); };
      const ids = [...new Set([...(((esRef.current.triggerProgress || {})[key]) || []).filter(id => !lapsed(id)), ...fired.map(v => v.triggerId), ...holding])];
      const done = w.triggers.every(t => ids.includes(t.id));
      commit(s => { const tp = {...(s.triggerProgress || {})}; if(done) delete tp[key]; else tp[key] = ids; return {...s, triggerProgress:tp}; });
      if(!done) return false;
    }
    // One change (e.g. a deal saved with several properties edited) starts a workflow once.
    if(batchKey) firedBatches.current.add(batchKey);
    // A branch runs: the other branches' All progress for this record starts over (the event is decided).
    if(hasElseIfs(w)) commit(s => ({...s, triggerProgress:Object.fromEntries(Object.entries(s.triggerProgress || {}).filter(([k]) => !(progressWorkflowId(k) === w.id && k.split(':')[1] === String(deal.id))))}));
    /* The evaluation as it happened (kept on the run): each trigger's value and result, how they
       combine, and the stage move that started it — what the event cards show later. */
    const made = makeRun();
    const counted = triggersMatchAll(w) ? w.triggers.map(t => t.id) : fired.map(v => v.triggerId);
    const move = made.previousStage || made.userMove ? {from:made.previousStage || null, to:deal.stage, pipeline:deal.pipeline} : null;
    const run = {...made, reasons:runReasons(w, fired, deal), trace:evaluationTrace(dataRef.current, w, deal, actsOf(deal.id), counted, move)};
    if(!guardLoop(run, w, deal)) return true;
    begin(w, run, deal, fired[fired.length - 1]);
    return true;
  }
  /* Why a run started, for violations and blocks: each trigger that counted (All: every
     trigger) as its summary, with the record's actual value where there is one. */
  function runReasons(w, fired, deal){
    const data = dataRef.current, acts = actsOf(deal.id);
    return (triggersMatchAll(w) ? workflowTriggerViews(w) : fired).map(v => {
      const c = v.triggerConfig || {};
      const prop = v.trigger === 'propertyUpdate' && !isChangeOp(c.op) && scopeOf(c) === 'record' && recordProps(deal).find(x => x.key === c.property);
      const sf = v.trigger === 'propertyUpdate' && !isChangeOp(c.op) && scopeOf(c) !== 'record' && (scopeFields(data, scopeOf(c)) || []).find(x => x.key === `prop:${c.property}`);
      const p = activityTriggerProperty(v.trigger, c.activityProperty);
      const actual = prop ? showValue(deal, prop, deal[prop.key])
        : sf ? (sf.many ? sf.many({data, deal}).join(', ') : String(sf.get({data, deal}) ?? '')) || 'empty'
        : p && p.counts ? String(countedOf(p, deal, acts).length)
        : v.trigger === 'stayAtStage' && deal.stageEnteredAt ? plural(Math.floor((Date.now() - deal.stageEnteredAt) / WF_DAY), 'day') : null;
      return {text:triggerSummary(data, v), actual};
    }).filter(x => x.text);
  }
  // Is not changed · In this stage fires once per stage entry (on entry, or for a deal already there).
  const stateKey = (v, deal) => `${v.id}:${v.triggerId}:${deal.id}:${deal.stageEnteredAt || 0}`;
  const markStateFired = (v, deal) => commit(s => ({...s, quietFired:{...(s.quietFired || {}), [stateKey(v, deal)]:true}}));
  function checkStageStates(){
    (dataRef.current.workflows || []).map(normalizeWorkflow).flatMap(activeBranches).filter(w => w.active !== false && w.context.stage).forEach(w => {
      workflowTriggerViews(w).filter(isStageQuietTrigger).forEach(v => {
        seenRecords(v).filter(d => inContext(v, d) && inTriggerScope(v, d)).forEach(d => {
          if(lastChangedAt(d, v.triggerConfig) >= (d.stageEnteredAt || 0)) return;   // changed in this stage
          if((esRef.current.quietFired || {})[stateKey(v, d)]) return;
          markStateFired(v, d);
          fire(w, [v], d, () => baseRun(v, d, {chain:{id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, by:timeCause(v)}));
        });
      });
    });
  }
  // `w`: the trigger's view of the workflow (the run records which trigger started it).
  // A workflow with ELSE IFs: the run keeps its branch (`ifBranchId`) and names it (`ifBranch`: "IF", "ELSE IF 1" …).
  const baseRun = (w, deal, extra) => ({id:wfNewId('run'), workflowId:w.id, version:w.version || 1, trigger:w.trigger, triggerId:w.triggerId, pipeline:workflowPipeline(w), stage:workflowStage(w),
    dealId:deal.id, dealName:deal.name, createdAt:Date.now(), steps:[], ...(w.ifBranchId && hasElseIfs(w) ? {ifBranchId:w.ifBranchId, ifBranch:ifBranchLabel(w.ifBranchIndex)} : {}), ...extra});

  function guardLoop(run, w, deal){
    const key = `${w.id}:${deal.id}`;
    if(run.chain.depth >= WF_MAX_DEPTH || run.chain.visited.includes(key)){
      addRun({...run, status:'loopPrevented', reason: run.chain.depth >= WF_MAX_DEPTH ? `Chain limit (${WF_MAX_DEPTH}) reached` : `Already ran for this ${recordNoun(deal.id)} in this chain`});
      return false;
    }
    run.chain = {...run.chain, visited:[...run.chain.visited, key]};
    return true;
  }
  function begin(w, run, deal, view){
    const now = Date.now();
    // Each step keeps its action's one-line summary as configured when it ran (actionSummary).
    const steps = (w.actions || []).map(a => ({id:wfNewId('st'), actionId:a.id, type:a.type, label:(workflowAction(a.type) || {}).label || a.type, summary:actionSummary(dataRef.current, a, w.context),
      status:'scheduled', dueAt: now + wfDurationMs(a.wait), delayed: wfDurationMs(a.wait) > 0}));
    const r = {...run, status:'running', startedAt:now, steps, activityId:`wfa-${run.id}`};
    addRun(r);
    addActivity(deal.id, {id:r.activityId, ...recordKey(deal.id), type:'workflow', at:new Date(now), title:`${workflowTitle(dataRef.current, view || w)}${r.ifBranch ? ` · ${r.ifBranch}` : ''}`, body:'', by:null, source:'system', runId:r.id});
    steps.filter(s => !s.delayed).forEach(s => executeStep(r.id, s.id, false));
    settleRun(r.id);
  }

  /* Stay at Stage: one waiting run per trigger, deal and stage entry, checked at entry + duration.
     `v`: the Stay at Stage trigger's view of its workflow. */
  const triggerIdOf = (run) => run.triggerId || LEGACY_TRIGGER_ID;   // runs from before multiple triggers
  function scheduleStay(v, deal, chain){
    const entryAt = deal.stageEnteredAt || Date.now();
    const checkAt = entryAt + wfDurationMs(v.triggerConfig);
    const same = (r) => r.workflowId === v.id && triggerIdOf(r) === v.triggerId && r.dealId === deal.id && r.entryAt === entryAt;
    // Already fired for this stage entry — remembered apart from the run history, which drops old runs.
    if((esRef.current.stayFired || {})[`${v.id}:${v.triggerId}:${deal.id}:${entryAt}`] || esRef.current.runs.some(r => same(r) && r.status !== 'waiting' && !r.checkAt)) return;
    const existing = esRef.current.runs.find(r => same(r) && r.status === 'waiting');
    if(existing){ patchRun(existing.id, r => ({...r, checkAt, version:v.version || 1})); return; }
    addRun(baseRun(v, deal, {status:'waiting', entryAt, checkAt, chain: chain || {id:wfNewId('ch'), depth:0, visited:[]}, by:timeCause(v)}));
  }
  function syncStay(raw){
    const w = normalizeWorkflow(raw);
    if(w.active === false) return;
    const stays = workflowAllTriggerViews(w).filter(v => v.trigger === 'stayAtStage' && wfDurationMs(v.triggerConfig));   // every branch's
    // Checks whose trigger was removed (or no longer waits), or now points at another stage, end.
    cancelWaiting(r => r.workflowId === w.id && !stays.some(v => v.triggerId === triggerIdOf(r)), 'Trigger changed');
    stays.forEach(v => {
      const pipeline = workflowPipeline(v), stage = workflowStage(v);
      cancelWaiting(r => r.workflowId === w.id && triggerIdOf(r) === v.triggerId && (r.stage !== stage || r.pipeline !== pipeline), 'Workflow changed to another stage');
      // Changed to New Records: checks for deals outside the scope end.
      cancelWaiting(r => r.workflowId === w.id && triggerIdOf(r) === v.triggerId && !inTriggerScope(v, getDeal(r.dealId)), 'Outside the trigger scope');
      seenRecords(v).filter(d => d.pipeline === pipeline && d.stage === stage && inTriggerScope(v, d)).forEach(d => scheduleStay(v, d));
    });
  }
  // The time has passed with the deal still in the stage: the Stay at Stage trigger fires.
  function checkStay(runId){
    const run = getRun(runId);
    const w = getWorkflow(run.workflowId), deal = recordSeenIn(getDeal(run.dealId), run.pipeline);   // where the record sits in the run's pipeline
    if(!w || w.active === false){ patchRun(runId, r => ({...r, status:'cancelled', reason:'Workflow turned off'})); return; }
    const v = workflowAllTriggerViews(w).find(x => x.triggerId === triggerIdOf(run) && x.trigger === 'stayAtStage');   // in whichever branch it is
    if(!v){ patchRun(runId, r => ({...r, status:'notRun', reason:'Trigger changed'})); return; }
    const wb = workflowIfBranch(w, v.ifBranchId), branch = hasElseIfs(w) ? {ifBranchId:wb.ifBranchId, ifBranch:ifBranchLabel(wb.ifBranchIndex)} : {};
    if(!deal || deal.stage !== run.stage || deal.stageEnteredAt !== run.entryAt){ patchRun(runId, r => ({...r, status:'notRun', reason:'Left the stage before the time passed'})); return; }
    if(!inTriggerScope(v, deal)){ patchRun(runId, r => ({...r, status:'notRun', reason:'Outside the trigger scope'})); return; }
    // The waiting run is replaced by the run that starts (or doesn't); it fires once per stage entry.
    commit(s => ({...s, runs:s.runs.filter(x => x.id !== runId), stayFired:{...(s.stayFired || {}), [`${w.id}:${v.triggerId}:${deal.id}:${run.entryAt}`]:true}}));
    // A timer starts its own chain: what ran when the deal entered the stage isn't a loop days later.
    fire(wb, [v], deal, () => ({...run, ...branch, triggerId:v.triggerId, checkAt:null, version:w.version || 1, chain:{id:wfNewId('ch'), depth:0, visited:[]}}));
  }
  function cancelWaiting(match, reason){
    commit(s => ({...s, runs:s.runs.map(r => r.status === 'waiting' && match(r) ? {...r, status:'notRun', reason} : r)}));
  }

  /* One step. Delayed steps (and Run now) re-check the deal first. */
  function executeStep(runId, stepId, delayed){
    const run = getRun(runId);
    const step = run && run.steps.find(s => s.id === stepId);
    if(!step || step.status !== 'scheduled') return;
    const w = getWorkflow(run.workflowId, run.ifBranchId);   // the branch that ran (IF / ELSE IF)
    if(!w) return patchStep(runId, stepId, {status:'skipped', result:'Workflow deleted'});
    if(w.active === false) return patchStep(runId, stepId, {status:'cancelled', result:'Workflow turned off'});
    const action = (w.actions || []).find(a => a.id === step.actionId);
    if(!action) return patchStep(runId, stepId, {status:'skipped', result:'Removed from the workflow'});
    const deal = recordSeenFor(w, getDeal(run.dealId));   // as the workflow's pipeline sees it (a lead in two — 2026-11-27)
    if(!deal) return patchStep(runId, stepId, {status:'failed', result:`The ${recordNoun(run.dealId)} no longer exists`});
    // An identical workflow applies to the record's owner now (they were excluded from this one): what's left is cancelled.
    if(excludedFor(w, deal.owner)) return patchStep(runId, stepId, {status:'cancelled', result:`Another workflow applies to ${userName(dataRef.current, deal.owner) || 'the owner'}`});
    if(delayed){
      if(['stageEntryForward', 'stageEntryBackward', 'stayAtStage'].includes(run.trigger) && (deal.pipeline !== run.pipeline || deal.stage !== run.stage)) return patchStep(runId, stepId, {status:'skipped', result:'The deal left the stage'});
      // Other triggers stay within the workflow's context (a stage context: the deal is still in it).
      if((workflowTrigger(run.trigger) || {}).group !== 'stage' && !inContext(w, deal)) return patchStep(runId, stepId, {status:'skipped', result:`The ${recordNoun(deal.id)} left the workflow's context`});
    }
    let res;
    try { res = withEffects(runId, stepId, () => performAction(action, deal, run, step, w)); }
    catch(e){ res = {status:'failed', result: e.message || 'Something went wrong'}; }
    const {blocked, ...stepRes} = res;
    patchStep(runId, stepId, {...stepRes, ranAt:Date.now()});
    if(res.status === 'done' && actionBehavior(action) === 'automatic') noticeAutomation(w, run, deal, {...res, actionType:action.type, summary:step.summary || actionSummary(dataRef.current, action, w.context)}, blocked);
  }
  /* An automatic action: a move straight back out of the stage the user just moved the deal to is
     a block (explained in a modal); anything else is a toast and a notification for the user. */
  /* The Automatic Action card's event, as it was when the action ran: the record, workflow,
     context, expected / current (the deal as the workflow found it) and what was done. */
  function noticeAutomation(w, run, deal, res, blocked){
    // The branch that ran is named with it ("… · ELSE IF 1").
    const data = dataRef.current, rule = `${w.name || workflowTitle(data, w)}${run.ifBranch ? ` · ${run.ifBranch}` : ''}`;
    const event = {id:wfNewId('ev'), kind:'automatic', rule, dealId:deal.id, name:deal.name, context:workflowContextPath(data, w), workflowId:w.id, runId:run.id,
      actionType:res.actionType || null, summary:res.summary || null, message:res.message || null, blocked:blocked || null, toStage:(recordSeenIn(getDeal(deal.id), deal.pipeline) || deal).stage, trace:run.trace || null, move:run.entryAttempt || (run.userMove ? {from:run.userMove.from, to:run.userMove.to} : null),
      exp:workflowExpectations(data, w, deal, actsOf(deal.id), !!run.entryAttempt) || {expected:[], current:(run.reasons || []).map(r => r.text), join:'And'}, result:res.result, at:Date.now()};
    // A move straight back out of the stage the user moved the deal to: shown now.
    if(blocked){
      /* A person's move kept out by Block Stage Entry: the move stays pending on the record — the
         block card guides what's needed, then completes it (resumeMove). */
      const mv = run.entryAttempt;
      if(res.actionType === 'blockEntry' && mv && mv.byPerson)
        commit(s => ({...s, pendingMoves:{...(s.pendingMoves || {}), [deal.id]:{toStage:mv.toStage, toPipeline:mv.toPipeline, fromStage:mv.fromStage, at:Date.now(), event}}}));
      return setOpenEvent(event);
    }
    const me = currentUserId(data);
    const text = `${rule} · ${res.result}`;
    if(me) commit(s => ({...s, notifications:capNotifications([{id:wfNewId('nt'), userId:me, dealId:deal.id, dealName:deal.name, text, at:Date.now(), read:false, event}, ...s.notifications])}));
    setNotices(ns => [...ns.filter(n => n.kind !== 'auto'), {id:wfNewId('no'), kind:'auto', rule, dealName:deal.name, result:res.result, event}]);
  }
  const childChain = (run) => ({...run.chain, depth:run.chain.depth + 1, byWorkflow:run.workflowId});

  /* ── Actions ── each returns {status, result}. */
  // The record's Object's properties (a deal's, a customer's).
  const recordProps = (r) => objectProperties(dataRef.current, recordObjectOf(r && r.id));
  const toDealValue = (deal, prop, v) => {
    if(prop.type === 'User') return resolvePerson(dataRef.current, deal, v) || '';
    if(prop.type === 'Number') return isBlank(v) ? '' : Number(v);
    return storePropertyValue(prop, v);
  };
  const showValue = (deal, prop, v) => prop.type === 'Pipeline stage' ? stageLabelOf(dataRef.current, deal.pipeline, v)
    : prop.type === 'Pipeline' ? ((pipelineById2(dataRef.current, v) || {}).label || v) : prop.type === 'User' ? userName(dataRef.current, v)
    : (isBlank(v) ? 'empty' : String(formatPropertyValueOf(prop, v)));
  // `extra`: more on the chain — byPerson (a person completing a prompt).
  function applyPatch(deal, patch, run, extra){
    const before = getDeal(deal.id) || deal;
    // Its stage and property events (and any workflows they start) come from setDealsTracked; the
    // chain names the workflow (owner history is attributed to it).
    const res = setDealsTracked(ds => ds.map(d => d.id === deal.id ? {...d, ...patch} : d), {...childChain(run), workflowId:run.workflowId, ...(extra || {})});
    const after = getDeal(deal.id) || deal;
    // Only what changed is an effect (a blocked stage move isn't).
    Object.keys(patch).filter(k => String(after[k] ?? '') === String(patch[k] ?? ''))
      .forEach(k => recordEffect({kind:'property', recordId:deal.id, key:k, from:before[k] ?? '', to:after[k] ?? ''}));
    return res;
  }
  // "“Workflow A”, “Workflow B”" — the workflows that blocked a deal's move.
  const blockedBy = (res, dealId) => { const b = res && res.blocked.find(x => x.dealId === dealId); return b ? b.workflows.map(n => `\u201c${n}\u201d`).join(', ') : ''; };
  function moveTarget(action, deal){
    const pipeline = pipelineById2(dataRef.current, deal.pipeline);
    if(action.type === 'moveToStage'){
      const target = (action.config || {}).stage;
      if(!target) return {error:'No stage chosen'};
      if(!(pipeline.stages || []).some(s => s.id === target)) return {error:'That stage is in another pipeline'};
      if(target === deal.stage) return {error:'Already in that stage'};
      return {stage:target};
    }
    const dir = action.type === 'moveStageForward' ? 'forward' : 'backward';
    if((pipeline.stages || []).find(s => s.id === deal.stage && isClosedStage(s))) return {error:'The deal is in a closed stage'};
    const next = adjacentStage(pipeline, deal.stage, dir);
    return next ? {stage:next} : {error: dir === 'forward' ? 'Already at the last stage' : 'Already at the first stage'};
  }
  /* A prompt comes from a Required action: a violation (it can't be dismissed — it's resolved, or ends
     with what raised it). It carries the workflow's name and why. */
  function createPrompt(run, step, deal, kind, title, payload){
    const w = getWorkflow(run.workflowId);
    const p = {id:wfNewId('pr'), runId:run.id, stepId:step.id, actionId:step.actionId, dealId:deal.id, dealName:deal.name, userId:deal.owner, kind, title, payload, status:'pending', createdAt:Date.now(),
      required:true, workflowId:run.workflowId, ...(run.ifBranchId ? {ifBranchId:run.ifBranchId, ifBranch:run.ifBranch} : {}), rule: w ? (w.name || workflowTitle(dataRef.current, w)) : '',
      reasons:run.reasons || [], pipeline:run.pipeline, stage:run.stage, ...(run.lifecycle ? {lifecycle:true} : {}), causedBy:run.by || null};
    commit(s => ({...s, prompts:[p, ...s.prompts]}));
    return p.id;
  }
  const prompted = (ids, who) => ({status:'prompted', promptIds:ids, result:`Waiting for ${who || 'the record owner'}`});

  /* Shared by an action that runs Automatically and the prompt the owner completes. */
  const taskDueAt = (t) => {
    const due = new Date(Date.now() + wfDurationMs(t.due));
    if(t.due && t.due.time){ const [h, m] = t.due.time.split(':').map(Number); due.setHours(h, m, 0, 0); }
    return due;
  };
  function createTasks(deal, tasks, run, workflowId){
    const owner = userName(dataRef.current, deal.owner);
    tasks.forEach(t => {
      const act = {id:wfNewId('wt'), ...recordKey(deal.id), type:'task', at:new Date(), title:t.name.trim(), description:t.description || '', taskType:t.taskType || 'To-do',
        status:'notStarted', assignee:t.assigneeName || owner, due:new Date(t.dueAt), dueTime:!!(t.due && t.due.time), source:'team', by:owner, viaWorkflow:workflowId};
      addActivity(deal.id, act);
      emit({type:'taskCreated', recordId:deal.id, pipelineId:deal.pipeline, attrs:{activityId:act.id, taskType:act.taskType, assignee:act.assignee}}, childChain(run));
    });
  }
  function addNoteTo(deal, body, run, workflowId){
    const act = {id:wfNewId('wn'), ...recordKey(deal.id), type:'note', at:new Date(), body, source:'team', by:userName(dataRef.current, deal.owner), viaWorkflow:workflowId};
    addActivity(deal.id, act);
    emit({type:'noteAdded', recordId:deal.id, pipelineId:deal.pipeline, attrs:{activityId:act.id}}, childChain(run));
  }
  function bookMeeting(deal, m, at, run){
    const data = dataRef.current, owner = userName(data, deal.owner);
    const mins = {'15 minutes':15, '30 minutes':30, '45 minutes':45, '1 hour':60, '1 hour 30 minutes':90, '2 hours':120}[m.duration] || 30;
    const act = {id:wfNewId('wm'), ...recordKey(deal.id), type:'meeting', at, scheduledFor:at, title:`Meeting${m.platform ? ` · ${m.platform}` : ''}`, durationMin:mins, platform:m.platform || 'Other',
      description:m.description || '', organizer:userName(data, resolvePerson(data, deal, m.organizer)) || owner, logged:false, status:'scheduled', source:'team', by:owner};
    addActivity(deal.id, act);
    emit({type:'meetingScheduled', recordId:deal.id, pipelineId:deal.pipeline, attrs:{activityId:act.id, at:at.getTime(), platform:act.platform}}, childChain(run));
    return act;
  }

  // Sends (or schedules) a workflow's emails on the deal; returns what happened.
  /* An email goes only to someone: the record's email address (when it has one) and the people
     chosen; with no one to send to it isn't sent or logged ("skipped"). {{first_name}} is the
     record's person's first name and a fetched property the record's value, as in the composer
     (emails.jsx); the signature is the sender's — the record's owner. A sequence's emails share
     their enrollment (`enrollId`): how far it has got is read from them (templates.jsx) — and the
     day they were enrolled (`instance`): the records enrolled in a sequence on one day are one
     running instance of it (Settings → Sequence Control). */
  function sendEmails(deal, emails, run, workflowId){
    const data = dataRef.current, owner = userName(data, deal.owner);
    let sent = 0, scheduled = 0, skipped = 0, passed = 0;
    const person = {name:deal.name || ''}, enrollId = wfNewId('en');
    const byObject = (o) => dealsRef.current.filter(r => recordObjectOf(r.id) === o);
    const tokens = {object:recordObjectOf(deal.id), record:deal, records:{contacts:byObject('contacts'), deals:byObject('deals'), customers:byObject('customers')}, data};
    // A sequence's emails: its time windows and Skip Weekends (sequenceSendTimes), and its Unsubscribe link.
    const seqOf = (id) => id ? emailSequencesOf(data).find(q => q.id === id) || null : null;
    const firstSeq = seqOf((emails.find(e => e.sequenceId) || {}).sequenceId);
    const times = sequenceSendTimes(emails, sequenceSkipsWeekends(firstSeq));
    emails.forEach((e, i) => {
      const tpl = emailTemplatesOf(data).find(t => t.id === e.templateId) || {};
      const sendAt = times[i].at;
      e = {...e, immediate:times[i].immediate};
      const seq = seqOf(e.sequenceId);
      // An email set for a Specific Date (or counted from one) that has already passed isn't sent (decided 2026-11-16); the rest carry on.
      if(!e.immediate && e.schedule && e.schedule.date && sendAt.getTime() <= Date.now()){ passed++; return; }
      const now = !!e.immediate || sendAt.getTime() <= Date.now();
      const to = (e.recipients || []).map(r => r === 'recordEmail' ? String(deal.email || '').trim() : userName(data, resolvePerson(data, deal, r))).filter(Boolean);
      if(!to.length){ skipped++; return; }
      const subject = fillSubjectTokens(fillFirstName((e.email && e.email.subject) || tpl.subject || tpl.name, person), tokens);
      /* The HTML is kept as written (shown in its frame); `body` is its text (lists, search). A
         template (and so a sequence's email) goes as the template is — its format, content and
         signature (emails.jsx emailHtmlOf), with a Simple Text Body's attachments. A sequence
         email's own copy (templates.jsx Edit Email: `email` with a format) goes in its place; a
         workflow's own copy is its HTML as edited. */
      const own = e.email && e.email.format ? templateContentOf(e.email) : null;
      const content = own || (tpl.id ? templateContentOf(tpl) : null);
      const filled = fillEmailTokens(fillFirstName(!own && e.email && e.email.html ? withSenderSignature(e.email.html, owner) : content ? emailHtmlOf(content, undefined, owner) : '', person), tokens);
      const html = seq && seq.unsubscribe ? withUnsubscribeLink(filled, {object:recordObjectOf(deal.id), id:deal.id}) : filled;
      const attachments = content && content.format === 'simple' ? content.attachments : [];
      const act = {id:wfNewId('we'), ...recordKey(deal.id), type:'email', at: now ? new Date() : sendAt, direction:'sent', title:subject, body:htmlText(html),
        html:html || null, ...(attachments.length ? {attachments} : {}),
        // Cc / Bcc: typed on the workflow's email (its action) or when enrolling by hand — kept as lists, only when filled.
        templateId:e.templateId, sequenceId:e.sequenceId || null, ...(e.sequenceId ? {enrollId, instance:ymdOf(new Date())} : {}), to, ...emailCopiesOf(e.cc, e.bcc),
        status: now ? 'sent' : 'scheduled', scheduledFor:sendAt, source:'team', by:owner, viaWorkflow:workflowId, ...(workflowId && run && run.id ? {runId:run.id} : {})};
      addActivity(deal.id, act);
      if(now){ sent++; emit({type:'emailSent', recordId:deal.id, pipelineId:deal.pipeline, attrs:{activityId:act.id, templateId:e.templateId}}, childChain(run)); }
      else { scheduled++; emit({type:'emailScheduled', recordId:deal.id, pipelineId:deal.pipeline, attrs:{activityId:act.id, templateId:e.templateId}}, childChain(run)); }
    });
    // Enrolled in a sequence: on the record's trail, by the workflow or the person who enrolled it.
    if(firstSeq && sent + scheduled > 0) logSequence(deal.id, 'enrolled', firstSeq, {emails:sent + scheduled,
      ...(workflowId ? {source:'team', by:`${(getWorkflow(workflowId) || {}).name || 'Workflow'} (workflow)`, viaWorkflow:workflowId} : {source:'you', by:CURRENT_USER.name})});
    return [sent && `${plural(sent, 'email')} sent`, scheduled && `${plural(scheduled, 'email')} scheduled`, skipped && `${plural(skipped, 'email')} skipped (no recipient)`,
      passed && `${plural(passed, 'email')} skipped (date passed)`].filter(Boolean).join(', ');
  }
  // Nothing went out (no one to send to): the step is skipped, not done.
  const emailsResult = (text) => /^\d+ emails? skipped/.test(text) ? {status:'skipped', result:text} : {status:'done', result:text};

  /* A sequence's Exit Criteria (templates.jsx, 2026-11-17): a record enrolled in it leaves it — its
     emails still scheduled aren't sent, as Exit Sequence — once one of the chosen things happens on
     it: a call (made or logged), an email received, a meeting booked. Without Exit Criteria a
     sequence never stops. */
  const SEQ_EXIT_EVENTS = {call:(ev) => ev.type === 'callMade' || (ev.type === 'callLogged' && ev.attrs && ev.attrs.added && ev.attrs.logged),
    emailReceived:(ev) => ev.type === 'emailReceived', meeting:(ev) => ev.type === 'meetingScheduled'};
  /* A sequence on the record's trail (2026-11-18): enrolled, exited (by hand, by its Exit
     Criteria, by a workflow) — logged as it happens, since the scheduled emails it removes leave no trace. */
  function logSequence(recordId, action, seq, extra){
    addActivity(recordId, {id:wfNewId('seq'), ...recordKey(recordId), type:'sequence', at:new Date(), action, sequenceId:seq.id, sequenceName:seq.name || 'Sequence', source:'team', by:'', ...(extra || {})});
  }
  const SEQ_EXIT_REASON = {call:'Call happened', emailReceived:'Email received', meeting:'Meeting booked'};
  function exitSequencesOn(ev){
    if(!ev.recordId || !Object.values(SEQ_EXIT_EVENTS).some(f => f(ev))) return;
    const pending = actsOf(ev.recordId).filter(a => a.type === 'email' && a.status === 'scheduled' && a.sequenceId);
    if(!pending.length) return;
    const seqs = emailSequencesOf(dataRef.current);
    const leaving = pending.filter(a => { const q = seqs.find(x => x.id === a.sequenceId), x = q && q.exit;
      return !!(x && x.on && (x.events || []).some(k => SEQ_EXIT_EVENTS[k] && SEQ_EXIT_EVENTS[k](ev))); });
    if(leaving.length) editActivities(m => ({...m, [ev.recordId]:(m[ev.recordId] || []).filter(a => !leaving.some(x => x.id === a.id))}));
    [...new Set(leaving.map(a => a.sequenceId))].forEach(id => { const q = seqs.find(x => x.id === id); if(!q) return;
      const why = (q.exit.events || []).find(k => SEQ_EXIT_EVENTS[k] && SEQ_EXIT_EVENTS[k](ev));
      logSequence(ev.recordId, 'exited', q, {reason:`Exit Criteria · ${SEQ_EXIT_REASON[why] || 'met'}`}); });
  }

  /* Log Meeting / Log Call by a workflow (Create Meeting, Add Call Log): what happened, recorded as a
     person logging it would — a comment is a note linked to it. */
  function logMeetingOn(rec, m, run, workflowId){
    const data = dataRef.current, owner = userName(data, rec.owner), at = new Date();
    const mins = {'15 minutes':15, '30 minutes':30, '45 minutes':45, '1 hour':60, '1 hour 30 minutes':90, '2 hours':120}[m.duration] || 30;
    const act = {id:wfNewId('wm'), ...recordKey(rec.id), type:'meeting', at, title:m.title || 'Meeting', platform:m.platform || 'Other', durationMin:mins, logged:true, source:'team', by:owner, viaWorkflow:workflowId};
    addActivity(rec.id, act);
    if((m.notes || '').trim()) addActivity(rec.id, {id:wfNewId('wn'), ...recordKey(rec.id), type:'note', at, body:m.notes.trim(), source:'team', by:owner, meetingId:act.id, viaWorkflow:workflowId});
    emit({type:'meetingScheduled', recordId:rec.id, pipelineId:rec.pipeline, attrs:{activityId:act.id, at:at.getTime(), platform:act.platform}}, childChain(run));
    return act;
  }
  function logCallOn(rec, call, run, workflowId){
    const data = dataRef.current, owner = userName(data, rec.owner), at = new Date();
    const inbound = call.callType === 'Inbound';
    const act = {id:wfNewId('wc'), ...recordKey(rec.id), type:'call', at, logged:true, outcome:call.outcome, durationMin:0, body:'', direction: inbound ? 'inbound' : 'outbound',
      source: inbound ? 'client' : 'team', by: inbound ? null : owner, pointOfContact:owner, viaWorkflow:workflowId,
      // Connected, not qualified with its reason (given on the prompt): kept on the call.
      ...(call.outcome === CALL_NOT_QUALIFIED_OUTCOME && call.notQualifiedReason ? {notQualifiedReason:call.notQualifiedReason} : {})};
    addActivity(rec.id, act);
    if((call.comment || '').trim()) addActivity(rec.id, {id:wfNewId('wn'), ...recordKey(rec.id), type:'note', at, body:call.comment.trim(), source:'team', by:owner, callId:act.id, viaWorkflow:workflowId});
    // A Call back request with its date and time (given on the prompt): its task (activities.jsx callBackTask).
    if(call.outcome === CALL_BACK_OUTCOME && callBackReady(call.callBack)) addActivity(rec.id, {id:wfNewId('wt'), ...recordKey(rec.id), at, source:'team', by:owner, viaWorkflow:workflowId,
      ...callBackTask(rec.name, owner, call.callBack, act.id)});
    /* …and its Not Qualified Reason goes on the lead: the record itself, or a deal's or customer's
       person (its first lead); none: nothing. */
    if(act.notQualifiedReason){
      const leadId = recordObjectOf(rec.id) === 'contacts' ? rec.id : personIdOf(rec);
      const lead = leadId == null ? null : dealsRef.current.find(r => recordObjectOf(r.id) === 'contacts' && String(r.id) === String(leadId));
      if(lead && lead.notQualifiedReason !== act.notQualifiedReason) applyPatch(lead, {notQualifiedReason:act.notQualifiedReason}, run);
    }
    emit({type:'callLogged', recordId:rec.id, pipelineId:rec.pipeline, attrs:{activityId:act.id, outcome:act.outcome, logged:true}}, childChain(run));
    return act;
  }
  /* A record's associated records of an Object: a contact's deals and customers; a deal's contacts and
     customers; a customer's contacts and deals. */
  function associatedOf(rec, object){
    const all = dealsRef.current, from = recordObjectOf(rec.id);
    const contactsOf = (r) => contactIdsOf(r).map(id => all.find(x => recordObjectOf(x.id) === 'contacts' && sameId(x.id, id))).filter(Boolean);
    if(from === 'contacts') return all.filter(x => recordObjectOf(x.id) === object && object !== 'contacts' && contactIdsOf(x).some(id => sameId(id, rec.id)));
    if(object === 'contacts') return contactsOf(rec);
    if(from === 'deals' && object === 'customers') return all.filter(x => recordObjectOf(x.id) === 'customers' && (x.dealIds || []).includes(rec.id));
    if(from === 'customers' && object === 'deals') return all.filter(x => (rec.dealIds || []).includes(x.id));
    return [];
  }
  /* A record created through another (Create Associated Record — the form's values, or, run
     Automatically, named after it with its owner): linked to it, and to its contact. */
  // The customer a deal has (Deals → Customers), if any.
  /* The stage a record came from into `stage`: its last recorded entry (the engine's events), else
     the nearest earlier stage of the pipeline that isn't closed (Won / Lost / Undecided). */
  const previousStageOf = (rec, pipelineId, stage) => {
    const ev = esRef.current.events.find(e => e.type === 'stageEntry' && e.recordId === rec.id && e.attrs && e.attrs.toStage === stage && e.attrs.fromStage);
    if(ev) return ev.attrs.fromStage;
    const pl = pipelineById2(dataRef.current, pipelineId), stages = (pl && pl.stages) || [], i = stages.findIndex(st => st.id === stage);
    for(let j = i - 1; j >= 0; j--) if(!isClosedStage(stages[j])) return stages[j].id;
    return null;
  };
  const dealCustomer = (dealId) => dealsRef.current.find(r => recordObjectOf(r.id) === 'customers' && (r.dealIds || []).includes(dealId)) || null;
  function createLinkedRecord(rec, object, values0, run){
    const data = dataRef.current, from = recordObjectOf(rec.id), fromNoun = recordNoun(rec.id);
    /* It takes the email and phone of the record it's created from — its own, else its person's
       (dataModel.jsx withReachFrom, 2026-11-27: every record type alike). */
    const personRec = from === 'contacts' ? null : dealsRef.current.find(x => recordObjectOf(x.id) === 'contacts' && sameId(x.id, personIdOf(rec)));
    const values = withCarried(data, object, withReachFrom(values0, rec, personRec), [{object:from, record:rec}, {object:'contacts', record:personRec}]);
    if(object === 'contacts'){
      const newContactId = newRecordId('contacts');   // never reused (store.jsx)
      /* Linked to the record when the link allows another (by default a deal or customer has one
         contact, so one that already has one keeps it). Created and linked in one change through
         the engine, so New Record and Associated Record · Is created see it (as any other record created). */
      const linked = canLink(linkRecordsOf(dealsRef.current), from, rec, 'contacts', {id:newContactId});
      // In Leads' first manual pipeline, where they have one (dataModel.jsx recordEntryStage).
      setDealsTracked(ds => [...ds.map(d => linked && d.id === rec.id ? withLinkId(d, 'contactIds', newContactId) : d), contactView(newContactRecord(newContactId, {...recordEntryStage(data, 'contacts'), ...values}))], childChain(run));
      recordEffect({kind:'record', object:'contacts', recordId:newContactId});
      return `Lead created: ${values.name || ''}${linked ? ` · linked to this ${fromNoun}` : ` · not linked (the ${fromNoun} already has a lead)`}`;
    }
    if(!['customers', 'deals'].includes(object) || from === object) return `${objectName(data, object)}: not defined yet`;
    const pipes = recordPipelines(data, object), pl = pipes.find(x => x.id === values.pipeline) || pipes[0];
    const stage = values.stage || (pl ? ((pl.stages.find(st => !isClosedStage(st)) || pl.stages[0] || {}).id || '') : '');
    /* Its contact: the contact it's made from, else the record's person (its first contact) — each
       when the link allows another. */
    const recs = linkRecordsOf(dealsRef.current), personId = from === 'contacts' ? Number(rec.id) : personIdOf(rec);
    const person = personId == null ? null : recs.contacts.find(c => sameId(c.id, personId)) || {id:personId};
    const contactIds = person && canLink(recs, 'contacts', person, object, NEW_RECORD) ? [personId] : [];
    const created = storePropertyValue('Date & time', new Date());
    if(object === 'customers'){
      // A deal can have several customers (as Create Customer by hand): each run makes one.
      /* Linked to the deal it came from (Deals ↔ Customers) and to the contact (Contacts → Customers),
         in the service pipeline for the deal's pipeline (CUSTOMER_PIPELINE_FOR_DEAL), with its details. */
      const forDeal = from === 'deals' && !values.pipeline ? pipes.find(x => x.id === CUSTOMER_PIPELINE_FOR_DEAL[rec.pipeline]) : null;
      const cpl = forDeal || pl, cstage = forDeal ? ((forDeal.stages.find(st => !isClosedStage(st)) || forDeal.stages[0] || {}).id || '') : stage;
      const fill = from === 'deals' ? {status:'Active'} : {};
      const toDeal = from === 'deals' && canLink(recs, 'deals', rec, 'customers', NEW_RECORD), linked = from === 'deals' ? toDeal : contactIds.length > 0;
      const cust = {id:newRecordId('customers'), ...fill, ...values, pipeline:values.pipeline || (cpl || {}).id || '', ...(cstage ? {stage:cstage} : {}), contactIds, dealIds: toDeal ? [rec.id] : [], created};
      editActivities(m => ({...m, [cust.id]:[]}));
      setDealsTracked(rs => [...rs, cust], childChain(run));
      recordEffect({kind:'record', object:'customers', recordId:cust.id});
      return `Customer created: ${cust.name || ''}${linked ? ` · linked to this ${fromNoun}` : ' · not linked'}`;
    }
    /* A deal: the contact's deal, and — from a customer — the customer's deal, when the link allows
       another (by default a customer has one deal). */
    const amount = values.amount === '' || values.amount == null ? '' : Number(values.amount);
    const nd = {id:newRecordId('deals'), contactIds, ...values, pipeline:values.pipeline || (pl || {}).id || '', ...(stage ? {stage} : {}), amount, currency:values.currency || defaultCurrency(), created};
    const linked = from === 'customers' ? canLink(recs, 'customers', rec, 'deals', NEW_RECORD) : contactIds.length > 0;
    editActivities(m => ({...m, [nd.id]:[]}));
    setDealsTracked(rs => [...rs.map(r => from === 'customers' && linked && r.id === rec.id ? withLinkId(r, 'dealIds', nd.id) : r), nd], childChain(run));
    recordEffect({kind:'record', object:'deals', recordId:nd.id});
    return `${typeSingular('deals', 'Deal')} created: ${nd.name || ''}${linked ? ` · linked to this ${fromNoun}` : ' · not linked'}`;
  }
  /* Delete Record: what deleting it on its page does — its activity goes with it; the records
     associated with it stay, no longer linked to it; its other open violations no longer apply. */
  function removeRecord(rec, run){
    const object = recordObjectOf(rec.id);
    keepDeleted(object, [rec.id], {records:liveRecords(), activities:actsRef.current});   // Recently Deleted (recentlyDeleted.jsx)
    setDealsTracked(rs => rs.filter(r => r.id !== rec.id).map(r => object === 'contacts' && contactIdsOf(r).some(id => sameId(id, rec.id)) ? withoutLinkId(r, 'contactIds', rec.id)
      : object === 'deals' && (r.dealIds || []).includes(rec.id) ? {...r, dealIds:r.dealIds.filter(x => x !== rec.id)} : r), childChain(run));
    editActivities(m => { const n = {...m}; delete n[rec.id]; return n; });
    recordEffect({kind:'recordDeleted', object, recordId:rec.id, name:rec.name});
    esRef.current.prompts.filter(x => x.status === 'pending' && x.dealId === rec.id).forEach(x => resolvePrompt(x.id, 'notApplicable', `No longer applicable · the ${recordNoun(rec.id)} was deleted`));
  }
  /* Assign Record Owner: the next person in turn — after the last one this action assigned
     (`es.rotation`, per workflow action), so a changing list carries on from where it was. */
  /* `owner`: the record's owner now — when the turn falls on them, they keep the record and their
     turn isn't used up (the next record is theirs). A last pick who has left the pool: the turn goes
     on from where they stood in it (`order`, the pool as it was), not back to the first. */
  /* `volume` (Assignment Volume, 2026-12-21): batches — the last one keeps the turn until they've
     been given that many in a row (`<key>:n`), then it's the next person's; 1: one at a time. */
  function nextInTurn(key, pool, owner, volume = 1){
    const rot = esRef.current.rotation || {}, last = rot[key], prevOrder = rot[`${key}:order`] || [], given = rot[`${key}:n`] || 0;
    if(volume > 1 && last != null && pool.includes(last) && given < volume){
      if(last !== owner) commit(s => ({...s, rotation:{...(s.rotation || {}), [`${key}:n`]:given + 1, [`${key}:order`]:pool}}));
      return last;
    }
    let i = pool.indexOf(last);
    if(i < 0 && last != null){ const at = prevOrder.indexOf(last); i = at < 0 ? -1 : pool.filter(id => prevOrder.indexOf(id) > -1 && prevOrder.indexOf(id) < at).length - 1; }
    const pick = pool[(i + 1) % pool.length];
    if(pick !== owner) commit(s => ({...s, rotation:{...(s.rotation || {}), [key]:pick, [`${key}:order`]:pool, [`${key}:n`]:1}}));
    return pick;
  }
  const ownerRuleHolds = (data, userId, r) => {
    const f = userPropertyFields(data).find(x => x.key === r.property), v = (userPropertiesOf(data, userId) || {})[r.property];
    if(f && fieldProperty(f) && propertyOperators(fieldProperty(f), {withChange:false}).some(o => o.id === r.op)) return propertyValueMatches(fieldProperty(f), r.op, v, r.value);
    if(!f) return false;
    if(f.kind === 'number'){ const a = Number(v), b = Number(r.value); return !isNaN(a) && (r.op === 'gt' ? a > b : r.op === 'lt' ? a < b : a === b); }
    const same = String(v ?? '').trim().toLowerCase() === String(r.value ?? '').trim().toLowerCase();
    return r.op === 'notEquals' ? !same : same;
  };
  // Classify Record (AI) — mocked: a stable pick from the property's options, from the record's data.
  const mockClassify = (rec, options) => options[[...`${rec.id}|${rec.name || ''}`].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % options.length];

  // Set Property Value (Track Violations): its violation is resolved when the record has the required values.
  function endRequiredValueViolations(recordId){
    const rec = getDeal(recordId);
    if(!rec) return;
    const props = recordProps(rec);
    endViolations(p => p.dealId === recordId && p.kind === 'setProperty' && p.payload.required && (p.payload.entries || []).length > 0
      && p.payload.entries.every(e => { const pr = props.find(x => x.key === e.property); return pr && String(rec[pr.key] ?? '') === String(toDealValue(rec, pr, e.value) ?? ''); }),
      (p) => ['done', `${(p.payload.entries || []).map(e => (props.find(x => x.key === e.property) || {}).label).join(', ')} updated to the required value`]);
    // Prompt to Update Property Value: resolved once a property it asks about changes from what it was.
    endViolations(p => p.dealId === recordId && p.kind === 'setProperty' && !p.payload.required && (p.payload.entries || []).length > 0
      && p.payload.entries.some(e => { const pr = props.find(x => x.key === e.property); return pr && String(inputPropertyValue(pr, rec[pr.key]) ?? '') !== String(e.value ?? ''); }),
      (p) => ['done', `${(p.payload.entries || []).map(e => (props.find(x => x.key === e.property) || {}).label).join(', ')} updated`]);
  }

  /* Precedence: during an event, a change a higher-level workflow already made to the same thing on
     this record wins — this one's is skipped; a change made is claimed for this workflow's level. */
  function performAction(action, deal, run, step, w){
    const claims = claimsRef.current, keys = claims && w && actionBehavior(action) === 'automatic' ? actionClaims(action) : [];
    if(keys.length){
      const rank = workflowLevelRank(w);
      const held = keys.map(k => claims.get(`${deal.id}:${k}`)).find(x => x && x.workflowId !== w.id && x.rank < rank);
      if(held) return {status:'skipped', result:`Skipped · \u201c${held.name}\u201d (${WORKFLOW_LEVEL_NAMES[held.rank]}) takes precedence`};
      const res = performActionNow(action, deal, run, step, w);
      if(res && res.status === 'done'){ const name = w.name || workflowTitle(dataRef.current, w) || 'Workflow';
        keys.forEach(k => { const at = claims.get(`${deal.id}:${k}`); if(!at || at.rank >= rank) claims.set(`${deal.id}:${k}`, {workflowId:w.id, rank, name}); }); }
      return res;
    }
    return performActionNow(action, deal, run, step, w);
  }
  function performActionNow(action, deal, run, step, w){
    const data = dataRef.current, c = action.config || {};
    /* The action's Behavior: Automatic runs it; Required raises a violation the record owner must
       resolve. */
    const prompt = actionBehavior(action) !== 'automatic';
    const owner = userName(data, deal.owner);
    /* A Personal or Team workflow (it applies to one person or one team) acts automatically only on
       records its author could change themselves (2026-12-01, decision 13); a Company-wide one, on any.
       A Required action is done by a person, under their own permissions (decision 4). */
    if(!prompt && w && (w.appliesTo || []).length === 1){
      const author = authorOfWorkflow(data, w);
      if(author && !accessAs(author, () => authorMay(action, deal, c, data))) return {status:'skipped', result:`Skipped · ${author.name} can't change this ${recordNoun(deal.id)}`};
    }
    switch(action.type){
      case 'setPropertyValue':
      case 'clearProperty': {
        const props = recordProps(deal);
        // Only properties that still exist (an archived or deleted one is left out, and said).
        const chosen = (c.properties || []).filter(e => e.property), entries = chosen.filter(e => props.some(p => p.key === e.property));
        if(!chosen.length) return {status:'skipped', result:'No properties chosen'};
        if(!entries.length) return {status:'skipped', result:'The chosen properties no longer exist'};
        if(action.type === 'clearProperty'){
          const blocked = entries.filter(e => (props.find(p => p.key === e.property) || {}).mandatory);
          const keys = entries.filter(e => !blocked.includes(e)).map(e => e.property);
          const note = blocked.length ? ` · ${blocked.map(e => (props.find(p => p.key === e.property) || {}).label).join(', ')} required, not cleared` : '';
          if(!keys.length) return {status:'failed', result:`Required properties can't be cleared${note}`};
          if(prompt) return prompted([createPrompt(run, step, deal, 'clearProperty', 'Clear properties', {keys})], owner);
          applyPatch(deal, Object.fromEntries(keys.map(k => [k, ''])), run);
          return {status:'done', result:`Cleared ${keys.map(k => (props.find(p => p.key === k) || {}).label).join(', ')}${note}`};
        }
        if(prompt){
          const named = entries.map(e => (props.find(p => p.key === e.property) || {}).label).filter(Boolean);
          // Already at the required values: nothing to resolve.
          if(entries.every(e => { const pr = props.find(x => x.key === e.property); return pr && String(deal[pr.key] ?? '') === String(toDealValue(deal, pr, e.value) ?? ''); }))
            return {status:'done', result:`${named.join(', ')} already at the required value`};
          return prompted([createPrompt(run, step, deal, 'setProperty', named.length === 1 ? `Update ${named[0]} value` : 'Update property values', {entries, required:true})], owner);
        }
        const patch = {};
        entries.forEach(e => { const p = props.find(x => x.key === e.property); if(p) patch[p.key] = toDealValue(deal, p, e.value); });
        applyPatch(deal, patch, run);
        return {status:'done', result: Object.keys(patch).map(k => `${(props.find(p => p.key === k) || {}).label} → ${showValue(deal, props.find(p => p.key === k), patch[k])}`).join(', ')};
      }
      case 'moveStageForward':
      case 'moveStageBackward':
      case 'moveToStage': {
        const t = moveTarget(action, deal);
        if(t.error) return {status:'skipped', result:t.error};
        const label = stageLabelOf(data, deal.pipeline, t.stage);
        if(prompt) return prompted([createPrompt(run, step, deal, 'moveStage', `Move to ${label}`, {stage:t.stage})], owner);
        const blocked = run.userMove && run.userMove.to === deal.stage ? {attempted:deal.stage} : null;
        const by = blockedBy(applyPatch(deal, {stage:t.stage}, run), deal.id);
        if(by) return {status:'skipped', result:`Entry to ${label} blocked by ${by}`};
        return {status:'done', result:`Moved to ${label}`, blocked};
      }
      /* Block Stage Entry (Enforce Rules): as a deal tries to enter the context's stage with the
         triggers holding (the run carries the attempt), it's kept out — the person who moved it sees
         at once what's blocking it and what to do (the triggers, as actions). No override. */
      case 'blockEntry': {
        const ctx = w.context || {}, label = stageLabelOf(data, ctx.pipeline, ctx.stage);
        /* A record already in the stage (All Records · Enforce Rules): moved back, automatically, to
           the stage it came from (its last recorded entry into this stage, else the nearest earlier
           working stage of the pipeline). If that move is blocked too, it stays, with a violation to
           change its values. */
        if(run.existingRecord && deal.stage === ctx.stage && deal.pipeline === ctx.pipeline){
          // Created straight into the stage: it stays there, with a violation to change its values.
          const back = run.createdInStage ? null : previousStageOf(deal, ctx.pipeline, ctx.stage);
          if(back){
            const backLabel = stageLabelOf(data, ctx.pipeline, back);
            const by = blockedBy(applyPatch(deal, {stage:back}, run), deal.id);
            if(!by) return {status:'done', result:`Already in ${label} · moved back to ${backLabel}`};
          }
          const open = esRef.current.prompts.find(p => p.status === 'pending' && p.kind === 'blockEntry' && p.workflowId === w.id && p.dealId === deal.id);
          if(open) return {status:'skipped', result:`Already in ${label} · its values still need changing`};
          return {status:'prompted', promptIds:[createPrompt(run, step, deal, 'blockEntry', 'Change values', {existing:true})], result:`Already in ${label} · waiting for ${owner || 'the record owner'} to change values`};
        }
        if(!run.entryAttempt) return {status:'skipped', result:`Applies as a ${recordNoun(deal.id)} tries to enter ${label}`};
        const stays = stageLabelOf(data, deal.pipeline, deal.stage);
        return {status:'done', result:`Entry to ${label} blocked · stays in ${stays}`, message:(c.message || '').trim() || null, blocked: run.entryAttempt.byPerson ? {attempted:ctx.stage} : null};
      }
      // Create Task: Automatic creates the tasks; Required asks the owner to confirm them.
      case 'createTask': {
        // Assign To with several people: a task each (workflows.jsx assigneeListOf); none, the owner's.
        const tasks = (c.tasks || []).filter(t => (t.name || '').trim()).flatMap(t => {
          const names = [...new Set(assigneeListOf(t.assignee).map(v => userName(data, resolvePerson(data, deal, v))).filter(Boolean))];
          return (names.length ? names : [owner]).map(n => ({...t, dueAt:taskDueAt(t).getTime(), assigneeName:n || owner}));
        });
        if(!tasks.length) return {status:'skipped', result:'No task named'};
        if(prompt) return prompted([createPrompt(run, step, deal, 'createTask', tasks.length > 1 ? 'Create tasks' : 'Create a task', {tasks})], owner);
        createTasks(deal, tasks, run, w.id);
        return {status:'done', result:`Created ${plural(tasks.length, 'task')}`};
      }
      /* Add Note: a predefined note is added straight away (Automatic) or shown to the owner,
         filled in; without one, the owner is asked to write it. */
      case 'addNote': {
        const body = c.specific ? (c.body || '').trim() : '';
        if(!prompt && body){ addNoteTo(deal, body, run, w.id); return {status:'done', result:'Note added'}; }
        return {status:'prompted', promptIds:[createPrompt(run, step, deal, 'addNote', 'Add a note', {body})], result:`Waiting for ${owner || 'the record owner'} to add a note`};
      }
      /* Enroll in Email Sequence: Automatic sends / schedules the emails; Required asks the owner
         to ("Enroll in Consultation Nurture", "Send Consultation Follow-up email now"). */
      case 'scheduleEmail': {
        const emails = (c.emails || []).filter(e => e.templateId);
        if(!emails.length) return {status:'skipped', result:'No email template chosen'};
        // Already in the sequence (its emails still scheduled): not enrolled again.
        if(c.sequenceId && emails.some(e => e.sequenceId === c.sequenceId) && enrolledIn(deal.id, c.sequenceId)) return {status:'skipped', result:'Already enrolled in the sequence'};
        if(prompt){
          const e = emails[0], tpl = emailTemplatesOf(data).find(t => t.id === e.templateId) || {};
          const seq = c.sequenceId && emails.some(x => x.sequenceId === c.sequenceId) && emailSequencesOf(data).find(q => q.id === c.sequenceId);
          const title = seq ? `Enroll in ${seq.name}` : emails.length > 1 ? 'Send emails' : `${e.immediate ? 'Send' : 'Schedule'} ${tpl.name || 'the'} email${e.immediate ? ' now' : ''}`;
          return prompted([createPrompt(run, step, deal, 'sendEmail', title, {emails})], owner);
        }
        return emailsResult(sendEmails(deal, emails, run, w.id));
      }
      /* Schedule Meeting: Automatic books each meeting at its When (After N units, at a time);
         Required asks the record owner for the date and time. */
      case 'scheduleMeeting': {
        const meetings = c.meetings || [];
        if(!meetings.length) return {status:'skipped', result:'No meeting set up'};
        if(!prompt){
          const acts = meetings.map(m => bookMeeting(deal, m, taskDueAt({due:m.when}), run));
          return {status:'done', result:`Scheduled ${plural(acts.length, 'meeting')}`};
        }
        const ids = meetings.map((m, i) => createPrompt(run, step, deal, 'scheduleMeeting', meetings.length > 1 ? `Schedule meeting ${i + 1}` : 'Schedule a meeting', {meeting:m}));
        return prompted(ids, owner);
      }
      case 'notify': {
        // A team: each of its activated members (workflows.jsx notifyTeamMembers); everyone once.
        const ids = [...new Set([...(c.recipients || []).map(r => resolvePerson(data, deal, r)), ...notifyTeamMembers(data, c), ...(c.users || [])].filter(Boolean))];
        if(!ids.length) return {status:'skipped', result:'No recipients'};
        const text = (c.message || '').trim() || workflowTitle(data, w);
        const notes = ids.map(u => ({id:wfNewId('nt'), userId:u, dealId:deal.id, dealName:deal.name, text, at:Date.now(), read:false}));
        commit(s => ({...s, notifications:capNotifications([...notes, ...s.notifications])}));
        recordEffect({kind:'notification', ids:notes.map(n => n.id), users:ids});
        return {status:'done', result:`Notified ${ids.map(u => userName(data, u)).join(', ')}`};
      }
      case 'createAssociatedObject': {
        // Objects whose records can be created today (a saved config may name others).
        const objects = associatedToCreate(c).filter(o => RECORD_OBJECTS.includes(o));
        if(!objects.length) return {status:'skipped', result: associatedToCreate(c).length ? 'Creating that record isn’t available yet' : 'No record to create'};
        // Enforce Rules: created at once, named after the record, with its owner; Track: the owner is asked to.
        if(!prompt) return {status:'done', result:objects.map(o => createLinkedRecord(deal, o, {name:deal.name || '', owner:deal.owner || ''}, run)).join(' · ')};
        // A deal can have several customers, so one that has a customer is still asked (as by hand).
        const ids = objects.map(o => createPrompt(run, step, deal, 'createRecord', `Create ${objectName(data, o).replace(/s$/, '')}`, {object:o, values:{}}));
        return prompted(ids, owner);
      }
      // Prompt to Clear Property Value (Track Violations): the owner is asked to clear them.
      case 'promptClearProperty': {
        const props = recordProps(deal);
        const keys = (c.properties || []).map(e => e.property).filter(k => k && props.some(p => p.key === k) && !(props.find(p => p.key === k) || {}).mandatory);
        if(!keys.length) return {status:'skipped', result:'No properties to clear'};
        return prompted([createPrompt(run, step, deal, 'clearProperty', 'Clear properties', {keys})], owner);
      }
      /* Move to Specific Pipeline: into the chosen stage of the pipeline, else its first stage. */
      case 'moveToPipeline': {
        // Into one of the record type's manual pipelines — a lead's too (2026-11-27).
        const pl = pipelineById2(data, c.pipeline);
        if(pl && pl.source === 'property') return {status:'skipped', result:`${pl.label} follows its property`};
        if(!pl) return {status:'skipped', result:'No pipeline chosen'};
        const stage = c.stage && pl.stages.some(st => st.id === c.stage) ? c.stage : ((pl.stages.find(st => !isClosedStage(st)) || pl.stages[0] || {}).id);
        if(!stage) return {status:'skipped', result:`${pl.label} has no stages`};
        if(deal.pipeline === pl.id && deal.stage === stage) return {status:'skipped', result:`Already in ${pl.label}`};
        const label = `${pl.label} · ${stageLabelOf(data, pl.id, stage)}`;
        if(prompt) return prompted([createPrompt(run, step, deal, 'moveStage', `Move to ${pl.label}`, {pipeline:pl.id, stage})], owner);
        const by = blockedBy(applyPatch(deal, {pipeline:pl.id, stage}, run), deal.id);
        if(by) return {status:'skipped', result:`Entry to ${label} blocked by ${by}`};
        return {status:'done', result:`Moved to ${label}`};
      }
      // Create Email Activity: one email, sent now (Track: the owner is asked to send it).
      case 'createEmailActivity': {
        const e = c.email || {};
        if(!e.templateId) return {status:'skipped', result:'No email template chosen'};
        const emails = [{...e, immediate:true}], tpl = emailTemplatesOf(data).find(t => t.id === e.templateId) || {};
        if(prompt) return prompted([createPrompt(run, step, deal, 'sendEmail', `Send ${tpl.name || 'the'} email now`, {emails})], owner);
        return emailsResult(sendEmails(deal, emails, run, w.id));
      }
      /* Exit Email Sequence: the record's emails still scheduled from the sequence aren't sent — they
         leave its activity (the step's effects keep them). */
      case 'exitEmailSequence': {
        const seq = emailSequencesOf(data).find(q => q.id === c.sequenceId);
        if(!seq) return {status:'skipped', result:'No sequence chosen'};
        const pending = actsOf(deal.id).filter(a => a.type === 'email' && a.status === 'scheduled' && a.sequenceId === seq.id);
        if(!pending.length) return {status:'done', result:`No emails scheduled from \u201c${seq.name}\u201d`};
        editActivities(m => ({...m, [deal.id]:(m[deal.id] || []).filter(a => !pending.some(x => x.id === a.id))}));
        pending.forEach(a => recordEffect({kind:'activityRemoved', recordId:deal.id, activityId:a.id, type:'email', title:a.title, scheduledFor:a.scheduledFor, activity:a}));
        logSequence(deal.id, 'exited', seq, {reason:'Workflow', by:`${w.name || 'Workflow'} (workflow)`, viaWorkflow:w.id});
        return {status:'done', result:`Exited \u201c${seq.name}\u201d · ${plural(pending.length, 'scheduled email')} cancelled`};
      }
      // Create Meeting: a meeting that happened, logged (Track: the owner is asked to log it).
      case 'createMeeting': {
        const m = {title:(c.title || '').trim() || 'Meeting', platform:c.platform || '', duration:c.duration || '30 minutes', notes:c.notes || ''};
        if(prompt) return prompted([createPrompt(run, step, deal, 'logMeeting', 'Log a meeting', {meeting:m})], owner);
        logMeetingOn(deal, m, run, w.id);
        return {status:'done', result:`Meeting logged: ${m.title}`};
      }
      // Add Call Log: a call made elsewhere, logged (Track: the owner is asked to log it).
      case 'addCallLog': {
        const call = {outcome:c.outcome || '', callType:c.callType || 'Outbound', comment:c.comment || ''};
        if(prompt) return prompted([createPrompt(run, step, deal, 'logCall', 'Log a call', {call})], owner);
        if(!call.outcome) return {status:'skipped', result:'No call outcome chosen'};
        logCallOn(deal, call, run, w.id);
        return {status:'done', result:`Call logged · ${call.outcome}`};
      }
      // Initiate Call (Track Violations): the owner calls the record — resolved by a call through the dialer.
      case 'initiateCall': return prompted([createPrompt(run, step, deal, 'initiateCall', `Call ${deal.name || 'the record'}`, {})], owner);
      /* Delete Record (Track Violations): the owner is asked to delete it — confirmed, with their delete
         permission. A record with payments recorded can't be deleted: skipped. */
      case 'deleteRecord': if(recordHasPayments(recordObjectOf(deal.id), deal.id)) return {status:'skipped', result:'Has payments recorded'};
        return prompted([createPrompt(run, step, deal, 'deleteRecord', `Delete ${objectName(data, recordObjectOf(deal.id)).replace(/s$/, '')}`, {})], owner);
      /* Update Associated Record: each associated record of the chosen Object, set to the values. */
      case 'updateAssociatedRecord': {
        const tProps = objectProperties(data, c.object || ''), entries = (c.properties || []).filter(e => e.property && tProps.some(p => p.key === e.property));
        if(!c.object || !entries.length) return {status:'skipped', result:'Nothing to update'};
        const on = objectName(data, c.object).replace(/s$/, '').toLowerCase(), targets = associatedOf(deal, c.object);
        if(!targets.length) return {status:'skipped', result:`No associated ${on}`};
        targets.forEach(r => applyPatch(r, Object.fromEntries(entries.map(e => { const p = tProps.find(x => x.key === e.property); return [p.key, toDealValue(r, p, e.value)]; })), run));
        return {status:'done', result:`Updated ${plural(targets.length, on)}: ${entries.map(e => { const p = tProps.find(x => x.key === e.property); return `${p.label} → ${showValue(targets[0], p, toDealValue(targets[0], p, e.value))}`; }).join(', ')}`};
      }
      /* Classify Record (AI): the property set to the value that fits the record — mocked until an AI
         is connected, and marked as AI. */
      case 'classifyRecord': {
        const p = recordProps(deal).find(x => x.key === c.property);
        const options = ((p && p.options) || []).map(o => typeof o === 'string' ? o : o.value).filter(Boolean);
        if(!options.length) return {status:'skipped', result:'No property to classify'};
        const v = mockClassify(deal, options);
        if(String(deal[p.key] ?? '') === v) return {status:'done', result:`AI (mock) · ${p.label} stays ${v}`};
        applyPatch(deal, {[p.key]:v}, run);
        return {status:'done', result:`AI (mock) · ${p.label} → ${v}`};
      }
      /* Assign Record Owner (2026-12-21, three methods — workflows.jsx assignConfigOf): a person; in
         turn within teams (the unticked left out) and people; or users meeting every User Property
         condition — among those teams and people, or everyone when none are picked (none match:
         the owner stays — noted). In turn by the Assignment Volume: one at a time, or batches. */
      /* Merge Record (with Record Is Duplicated): the record's merge case — every record it matches,
         oldest first — merged by the action's rules (merge.jsx mergeByRules): each property takes
         the chosen record's value (First — the oldest — or Latest — the newest), else the nearest one's that has one;
         the first is kept. The run goes on with the kept record. */
      case 'mergeRecord': {
        const object = recordObjectOf(deal.id), idx = WF_LIVE.merge && WF_LIVE.merge[object];
        const mc = idx && idx.cases.find(x => x.ids.some(id => String(id) === String(deal.id)));
        const live = liveRecords(), recs = mc ? mc.ids.map(id => live[object].find(r => String(r.id) === String(id))).filter(Boolean) : [];
        if(recs.length < 2 || !mergeRecordsRef || !mergeRecordsRef.current) return {status:'skipped', result:'No matching record to merge'};
        const plan = mergeByRules(data, object, recs, live, c.rules || {});
        const mergeId = mergeRecordsRef.current(object, recs.map(r => r.id), plan.values, plan.changes, plan.links, {by:`${w.name || workflowTitle(data, w)} (workflow)`, workflowId:w.id});
        if(mergeId) recordEffect({kind:'merge', object, historyId:mergeId});
        const keptId = object === 'contacts' ? String(recs[0].id) : recs[0].id, name = plan.values.name ?? recs[0].name ?? '';
        if(keptId !== deal.id) patchRun(run.id, r => ({...r, dealId:keptId, dealName:name}));
        return {status:'done', result:`Merged ${recs.length} ${typePlural(object, 'Records').toLowerCase()} into ${name || 'the first'}`};
      }
      case 'assignOwner': {
        const active = (data.users || []).filter(u => u.status === 'Activated').map(u => u.id), key = `${w.id}:${action.id}`;
        const a = assignConfigOf(c), per = a.volume > 1 ? ` · ${a.volume} per user` : '';
        const teams = a.teams.map(id => (data.teams || []).find(t => t.id === id)).filter(Boolean);
        const within = [teams.map(t => t.name).join(', '), a.users.length && peopleCount(a.users.length)].filter(Boolean).join(' + ');
        let to = null, how = '';
        if(a.method === 'person') to = active.includes(a.user) ? a.user : null;
        else if(a.method === 'team'){
          // The picked teams' members (the unticked left out), then the picked people — each once, activated only.
          const pool = assignRotation(data, a).filter(id => active.includes(id));
          if(!pool.length) return {status:'skipped', result:'No active users in the teams or people picked'};
          to = nextInTurn(key, pool, deal.owner, a.volume); how = ` · in turn within ${within}${per}`;
        } else if(a.method === 'properties'){
          // Those meeting every condition — among the teams and people picked, else everyone — in turn.
          const among = a.teams.length || a.users.length ? assignRotation(data, a) : active;
          const pool = among.filter(id => active.includes(id) && a.rules.every(r => ownerRuleHolds(data, id, r)));
          if(!pool.length) return {status:'done', result:`No user matches the owner conditions · ${owner || 'the owner'} stays the owner`};
          to = nextInTurn(key, pool, deal.owner, a.volume); how = (pool.length > 1 ? ` · in turn among ${pool.length} matching users` : ' · the matching user') + per;
        }
        if(!to) return {status:'skipped', result:'No owner chosen'};
        if(to === deal.owner) return {status:'done', result:`${userName(data, to)} is already the owner${how}`};
        // Track Violations: the owner is proposed (their turn is taken now), and assigned once it's approved.
        if(prompt) return prompted([createPrompt(run, step, deal, 'assignOwner', `Assign to ${userName(data, to)}`, {to, how})], 'approval');
        applyPatch(deal, {owner:to}, run);
        return {status:'done', result:`Owner → ${userName(data, to)}${how}`};
      }
      // Prompt Update Property: its toggle on always asks; off, the Workflow Type decides.
      case 'promptUpdateProperty': {
        const props = recordProps(deal);
        const entries = (c.properties || []).filter(e => e.property && props.some(p => p.key === e.property))
          .map(e => { const p = props.find(x => x.key === e.property); return {property:e.property, value: p.type === 'User' ? '' : inputPropertyValue(p, deal[e.property])}; });
        if(!entries.length) return {status:'skipped', result:'No properties chosen'};
        return prompted([createPrompt(run, step, deal, 'setProperty', 'Update properties', {entries})], owner);
      }
    }
    return {status:'skipped', result:'Not defined yet'};
  }

  /* Revert (a record's automation line; the Workflows · Revert permission): what a run's automatic
     steps did is undone, last first — as far as it still stands (decided 2026-11-15: a value a
     person changed since keeps its newer value):
       a property / stage / owner → back to what it was, if it's still what the workflow set;
       an activity it added → removed (an email already sent, or a task since completed, stays);
       an email it cancelled (Exit Email Sequence) → scheduled again;
       a record it created → deleted (one with payments recorded stays);
       a notification → withdrawn; a merge → split.
     A revert starts no workflow and no Block Stage Entry holds it; the record's owner and stage
     history name the person. What couldn't be undone is kept on the run (`reverted.kept`). */
  const effectUndoable = (e) => effectRevertible(e, actsRef.current);
  function revertRun(runId){
    const run = getRun(runId);
    if(!run || run.reverted) return null;
    const chain = {id:wfNewId('ch'), depth:0, visited:[], revert:true, byPerson:true}, kept = [];
    const same = (a, b) => (isBlank(a) && isBlank(b)) || samePropertyValue(a, b) || String(a ?? '') === String(b ?? '');
    [...run.steps].reverse().filter(st => !st.promptIds).forEach(st => {
      const effects = [...(st.effects || [])].reverse();
      // Properties, one record at a time (a stage goes back with its pipeline).
      [...new Set(effects.filter(e => e.kind === 'property').map(e => e.recordId))].forEach(rid => {
        const rec = getDeal(rid), mine = effects.filter(e => e.kind === 'property' && e.recordId === rid);
        if(!rec) return;
        const still = mine.filter(e => same(rec[e.key], e.to)), label = (k) => (recordProps(rec).find(p => p.key === k) || {}).label || k;
        mine.filter(e => !still.includes(e)).forEach(e => kept.push(`${label(e.key)} changed since`));
        // The first value of each (the same property set twice in a step: back to where it started).
        const patch = {}; still.forEach(e => { patch[e.key] = e.from; });
        if(Object.keys(patch).length) setDealsTracked(rs => rs.map(r => r.id === rid ? {...r, ...patch} : r), chain);
      });
      effects.filter(e => e.kind !== 'property').forEach(e => {
        if(e.kind === 'activity'){
          const act = (actsRef.current[e.recordId] || []).find(a => a.id === e.activityId);
          if(!act) return;
          if(act.type === 'email' && act.status !== 'scheduled') return void kept.push('Email already sent');
          if(act.type === 'task' && act.status === 'completed') return void kept.push('Task already completed');
          editActivities(m => m[e.recordId] ? {...m, [e.recordId]:m[e.recordId].filter(a => a.id !== e.activityId)} : m);
        } else if(e.kind === 'activityRemoved'){
          if(e.activity && getDeal(e.recordId) && !(actsRef.current[e.recordId] || []).some(a => a.id === e.activityId)) editActivities(m => ({...m, [e.recordId]:[e.activity, ...(m[e.recordId] || [])]}));
        } else if(e.kind === 'record'){
          const rid = e.object === 'contacts' ? String(e.recordId) : e.recordId, rec = getDeal(rid);
          if(!rec) return;
          if(recordHasPayments(e.object, e.recordId)) return void kept.push(`${rec.name || 'Record'} has payments recorded`);
          removeRecord(rec, {chain});
        } else if(e.kind === 'notification'){
          commit(s => ({...s, notifications:s.notifications.filter(n => !(e.ids || []).includes(n.id))}));
        } else if(e.kind === 'merge'){
          if(mergeRecordsRef && mergeRecordsRef.split) mergeRecordsRef.split(e.historyId, {});
        }
      });
    });
    // Its steps still scheduled never run (2026-12-22): a reverted run does nothing more.
    patchRun(runId, r => { const later = r.steps.some(st => st.status === 'scheduled');
      const steps = !later ? r.steps : r.steps.map(st => st.status === 'scheduled' ? {...st, status:'cancelled', result:'Reverted'} : st);
      return {...r, steps, ...(later ? {status:runStatusOf(steps)} : {}), reverted:{at:Date.now(), by:CURRENT_USER.name, kept}}; });
    // The branch that ran is named, as the run's own activity is ("… · ELSE IF 1 · reverted").
    const w = getWorkflow(run.workflowId), rule = `${w ? (w.name || workflowTitle(dataRef.current, w)) : 'Workflow'}${run.ifBranch ? ` · ${run.ifBranch}` : ''}`;
    if(getDeal(run.dealId)) addActivity(run.dealId, {id:wfNewId('rv'), ...recordKey(run.dealId), type:'workflow', at:new Date(), title:`${rule} · reverted`, body:kept.join('\n'), by:CURRENT_USER.name, source:'you'});
    return {kept};
  }
  /* A violation reverted (2026-12-22, Mohsin): closed as Reverted — it leaves the record's pills and
     the Workflow Violations panel, its step and run read Reverted; the workflow can raise it again
     on a later event. A Block Stage Entry's held move goes with it (the record stays where it is).
     Logged on the record as a run's revert is. */
  function revertViolation(id){
    const p = esRef.current.prompts.find(x => x.id === id);
    if(!p || !p.required || p.status !== 'pending') return false;
    resolvePrompt(id, 'reverted', `Reverted by ${CURRENT_USER.name}`);
    if(p.kind === 'blockEntry' && !esRef.current.prompts.some(x => x.id !== id && x.status === 'pending' && x.kind === 'blockEntry' && String(x.dealId) === String(p.dealId)))
      commit(s => ({...s, pendingMoves:Object.fromEntries(Object.entries(s.pendingMoves || {}).filter(([rid]) => rid !== String(p.dealId)))}));
    const w = getWorkflow(p.workflowId), rule = `${w ? (w.name || workflowTitle(dataRef.current, w)) : (p.rule || 'Workflow')}${p.ifBranch ? ` · ${p.ifBranch}` : ''}`;
    if(getDeal(p.dealId)) addActivity(p.dealId, {id:wfNewId('rv'), ...recordKey(p.dealId), type:'workflow', at:new Date(), title:`${rule} · violation reverted`, body:p.title || '', by:CURRENT_USER.name, source:'you'});
    return true;
  }
  /* Revert Workflow (its ⋯) and a version's Revert (Versions): every run of it that still has
     something to undo, and every open violation — of that version only, when given. The workflow
     stays as it is: on, it goes on running. */
  function revertWorkflow(workflowId, version){
    const ofIt = (r) => !!r && r.workflowId === workflowId && (version == null || Number(r.version || 1) === Number(version));
    const runs = esRef.current.runs.filter(r => ofIt(r) && runRevertible(r, actsRef.current));
    const viols = esRef.current.prompts.filter(p => p.required && p.status === 'pending' && p.workflowId === workflowId && (version == null || ofIt(getRun(p.runId))));
    runs.forEach(r => revertRun(r.id));
    viols.forEach(p => revertViolation(p.id));
    return {runs:runs.length, violations:viols.length};
  }

  /* A run's status follows its steps; its deal activity lists the results. */
  function settleRun(runId){
    const r = getRun(runId);
    if(!r || !r.steps.length && r.status !== 'running') return;
    const status = runStatusOf(r.steps);
    if(status !== r.status) patchRun(runId, x => ({...x, status}));
    if(r.activityId) patchActivity(r.dealId, r.activityId, {body:r.steps.map(s => `${s.label}: ${STEP_STATUS[s.status].label}${s.result ? ` — ${s.result}` : ''}`).join('\n')});
  }

  /* ── Prompts ── */
  function resolvePrompt(id, status, outcome){
    const p = esRef.current.prompts.find(x => x.id === id);
    if(!p || p.status !== 'pending') return;
    // Not applicable is the system's (the record left the stage); the rest, a person's.
    commit(s => ({...s, prompts:s.prompts.map(x => x.id === id ? {...x, status, resolvedAt:Date.now(), resolvedBy: status === 'notApplicable' ? null : CURRENT_USER.name, outcome} : x)}));
    const run = getRun(p.runId);
    const step = run && run.steps.find(s => s.id === p.stepId);
    if(!step) return;
    const all = esRef.current.prompts.filter(x => (step.promptIds || []).includes(x.id));
    if(all.every(x => x.status !== 'pending')){
      const anyDone = all.some(x => x.status === 'done');
      const lapsed = all.some(x => x.status === 'notApplicable');
      const reverted = all.every(x => x.status === 'reverted');
      patchStep(run.id, step.id, {status: anyDone ? 'done' : lapsed ? 'notApplicable' : reverted ? 'reverted' : 'dismissed',
        result: all.map(x => x.outcome || (x.status === 'done' ? 'Completed' : x.status === 'notApplicable' ? 'No longer applicable' : x.status === 'reverted' ? 'Reverted' : 'Dismissed')).join(' · ')});
    }
  }
  /* Only Required actions are violations, so an open violation lasts only while its action still is
     one: its workflow deleted or turned off, its action removed or now Automatic — the violation is
     Not applicable (an Automatic action is only ever shown when it runs). Checked whenever the
     workflows change, and on load. */
  function violationLapse(p){
    const raw = (dataRef.current.workflows || []).find(x => x.id === p.workflowId);
    if(!raw) return 'its workflow was deleted';
    const w = normalizeWorkflow(raw);
    if(w.active === false) return 'its workflow is turned off';
    const run = getRun(p.runId), step = run && run.steps.find(st => st.id === p.stepId);
    const actionId = p.actionId || (step && step.actionId);
    if(!actionId) return null;   // a violation from before actions were recorded on it, whose run is gone: kept
    const a = workflowAllActions(w).find(x => x.id === actionId);   // in any branch
    if(!a) return 'its action was removed';
    return actionBehavior(a) === 'automatic' && a.type !== 'blockEntry' ? 'its workflow now enforces rules' : null;
  }
  function reconcileViolations(){
    esRef.current.prompts.filter(p => p.status === 'pending' && p.required).forEach(p => {
      const why = violationLapse(p);
      if(why) resolvePrompt(p.id, 'notApplicable', `No longer applicable · ${why}`);
    });
  }
  // Pending violations that end on their own: `outcomeFor(p)` → [status, outcome].
  function endViolations(match, outcomeFor){
    esRef.current.prompts.filter(p => p.status === 'pending' && p.required && match(p)).forEach(p => resolvePrompt(p.id, ...outcomeFor(p)));
  }
  /* A violation whose reason is gone (2026-12-23): its workflow started because a property had a
     value ("Lead Outcome is Qualified") and that value has changed since, so what it asks for no
     longer applies — Not applicable, naming the property. All: every property condition still has to
     hold; Any: the one that started it, or another that holds now. Is changed / Is not changed are
     moments, not values: they never lapse here. A change the workflow itself made (its own step, or a
     person completing its violation — the event's chain) doesn't end its other violations; Block Stage
     Entry has its own rule (settleEntryViolations). */
  function endOutdatedViolations(ev){
    const chain = ev.chain || {}, visited = chain.visited || [], data = dataRef.current;
    esRef.current.prompts.filter(p => p.status === 'pending' && p.required && p.kind !== 'blockEntry' && String(p.dealId) === String(ev.recordId)).forEach(p => {
      if(visited.includes(`${p.workflowId}:${p.dealId}`)) return;
      const w = getWorkflow(p.workflowId, p.ifBranchId), deal = w && recordSeenFor(w, getDeal(p.dealId)), run = getRun(p.runId);
      if(!w || !deal) return;
      const views = workflowTriggerViews(w);
      const byValue = (v) => v.trigger === 'propertyUpdate' && !isChangeOp((v.triggerConfig || {}).op);
      const watches = (v) => byValue(v) && scopedPropertyKey(v.triggerConfig) === ev.attrs.property;
      const holds = (v) => triggerConditionHolds(data, v, deal);
      const gone = triggersMatchAll(w) ? views.some(v => watches(v) && !holds(v))
        : views.some(v => watches(v) && run && triggerIdOf(run) === v.triggerId && !holds(v)) && !views.some(v => byValue(v) && holds(v));
      if(!gone) return;
      const v = views.find(x => watches(x)), c = (v && v.triggerConfig) || {};
      const field = scopeOf(c) === 'record' ? recordProps(deal).find(x => x.key === c.property) : (scopeFields(data, scopeOf(c)) || []).find(x => x.key === `prop:${c.property}`);
      resolvePrompt(p.id, 'notApplicable', `No longer applicable · ${(field && field.label) || 'its property'} changed`);
    });
  }
  // A prompt's effects belong to the step that raised it.
  function completePrompt(id, input){
    const p = esRef.current.prompts.find(x => x.id === id);
    if(!p) return;
    return withEffects(p.runId, p.stepId, () => completePromptNow(id, input));
  }
  function completePromptNow(id, input){
    const p = esRef.current.prompts.find(x => x.id === id);
    const deal = p && getDeal(p.dealId);
    if(!p || !deal) return;
    // Only with the person's own permission for that change (decision 4).
    if(promptBlockReason(p, deal, dataRef.current)) return;
    const run = getRun(p.runId) || {chain:{id:wfNewId('ch'), depth:0, visited:[]}};
    const data = dataRef.current, props = recordProps(deal), owner = userName(data, deal.owner);
    let outcome = 'Completed', confirmSame = [];
    switch(p.kind){
      case 'setProperty': {
        /* A violation confirmed with the client's value unchanged: the values stay as they are and
           the confirmation is the outcome (the deal's Workflow activity and the Runs tab show it). */
        if(input.sameValue){
          const labels = (p.payload.entries || []).map(e => (props.find(x => x.key === e.property) || {}).label).filter(Boolean).join(', ');
          outcome = `${labels} confirmed unchanged by client · ${CURRENT_USER.name}`;
          // As confirming from the property itself: an update with the value unchanged — the clock restarts.
          confirmSame = (p.payload.entries || []).map(e => e.property).filter(k => props.some(x => x.key === k));
          break;
        }
        const patch = {};
        Object.entries(input.values || {}).forEach(([k, v]) => { const pr = props.find(x => x.key === k); if(pr) patch[k] = toDealValue(deal, pr, v); });
        // Resolved first: the change would otherwise end it as a cleared violation (Is not changed).
        resolvePrompt(id, 'done', Object.keys(patch).map(k => `${(props.find(x => x.key === k) || {}).label} → ${showValue(deal, props.find(x => x.key === k), patch[k])}`).join(', ') || 'Nothing changed');
        applyPatch(deal, patch, run);
        return;
      }
      case 'clearProperty': applyPatch(deal, Object.fromEntries(p.payload.keys.map(k => [k, ''])), run); outcome = 'Cleared'; break;
      // A proposed owner approved (resolved first: the owner change would otherwise end it).
      case 'assignOwner': {
        resolvePrompt(id, 'done', `Owner → ${userName(data, p.payload.to)}${p.payload.how || ''} · approved by ${CURRENT_USER.name}`);
        if(p.payload.to !== deal.owner) applyPatch(deal, {owner:p.payload.to}, run, {byPerson:true});
        return;
      }
      case 'moveStage': {
        // Move to Specific Pipeline carries its pipeline; the others stay in the record's.
        const pipe = p.payload.pipeline || deal.pipeline, patch = pipe !== deal.pipeline ? {pipeline:pipe, stage:p.payload.stage} : {stage:p.payload.stage};
        if(deal.stage === p.payload.stage && deal.pipeline === pipe){ outcome = 'Already in that stage'; break; }
        // A Block Entry workflow keeps the deal out: the attempt is explained, the prompt stays open.
        if(entryBlockers(deal, {...deal, ...patch}, run.chain).length){ applyPatch(deal, patch, run, {byPerson:true}); return; }
        // Resolved first: leaving the stage would otherwise end it as a cleared violation.
        const pl = pipelineById2(data, pipe);
        resolvePrompt(id, 'done', `Moved to ${pipe !== deal.pipeline && pl ? `${pl.label} · ` : ''}${stageLabelOf(data, pipe, p.payload.stage)}`);
        applyPatch(deal, patch, run);
        return;
      }
      // Block Entry is never overridden (Enforce Rules); an old Required one lapses on load.
      case 'blockEntry': return;
      case 'sendEmail': outcome = sendEmails(deal, p.payload.emails || [], run, run.workflowId); break;
      case 'addNote': {
        addNoteTo(deal, input.body.trim(), run, run.workflowId);
        outcome = 'Note added'; break;
      }
      case 'createTask': {
        createTasks(deal, p.payload.tasks || [], run, run.workflowId);
        outcome = `Created ${plural((p.payload.tasks || []).length, 'task')}`; break;
      }
      case 'scheduleMeeting': {
        const at = new Date(`${input.date}T${input.time || '09:00'}`);
        bookMeeting(deal, p.payload.meeting || {}, at, run);
        outcome = `Meeting scheduled for ${at.toLocaleString('en-US', {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'})}`; break;
      }
      case 'logMeeting': {
        logMeetingOn(deal, {...(p.payload.meeting || {}), notes:input.notes ?? (p.payload.meeting || {}).notes}, run, run.workflowId);
        outcome = `Meeting logged: ${(p.payload.meeting || {}).title || 'Meeting'}`; break;
      }
      case 'logCall': {
        logCallOn(deal, {...(p.payload.call || {}), outcome:input.outcome || (p.payload.call || {}).outcome, comment:input.comment ?? (p.payload.call || {}).comment, callBack:input.callBack || null, notQualifiedReason:input.notQualifiedReason || null}, run, run.workflowId);
        outcome = `Call logged · ${input.outcome || (p.payload.call || {}).outcome}`; break;
      }
      // Initiate Call ends with a call through the dialer (emit), not here.
      case 'initiateCall': return;
      // Delete Record: only with the person's own permission to delete it.
      case 'deleteRecord': {
        if(!canDeleteRecord(deal) || recordHasPayments(recordObjectOf(deal.id), deal.id)) return;   // payments recorded: kept
        resolvePrompt(id, 'done', `${deal.name || 'Record'} deleted · ${CURRENT_USER.name}`);
        removeRecord(deal, run);
        return;
      }
      case 'createRecord': {
        if(['contacts', 'customers', 'deals'].includes(p.payload.object)){ outcome = createLinkedRecord(deal, p.payload.object, input.values || {}, run); break; }
        if(p.payload.object === 'contacts'){
          const newContactId = newRecordId('contacts');   // never reused (store.jsx)
          setContacts(cs => [...cs, newContactRecord(newContactId, input.values)]);
          recordEffect({kind:'record', object:'contacts', recordId:newContactId});
          /* Created through this deal: linked to it — a deal has one contact (Contacts → Deals is
             One-to-many), so a deal that already has one keeps it. */
          const linked = deal.contactId == null;
          if(linked) setDealsTracked(ds => ds.map(d => d.id === deal.id ? {...d, contactId:newContactId} : d), childChain(run));
          outcome = `Lead created: ${input.values.name || ''}${linked ? ' · linked to this deal' : ' · not linked (the deal already has a lead)'}`;
        } else if(p.payload.object === 'customers' && recordObjectOf(deal.id) === 'deals'){
          /* A customer created through this deal: linked to it (Deals ↔ Customers) and to the deal's
             contact (Contacts → Customers). */
          const pipes = recordPipelines(data, 'customers');
          const cust = {id:newRecordId('customers'), ...input.values, pipeline:input.values.pipeline || (pipes[0] || {}).id || '',
            contactId:deal.contactId ?? null, dealIds:[deal.id], created:storePropertyValue('Date & time', new Date())};
          editActivities(m => ({...m, [cust.id]:[]}));
          setDealsTracked(rs => [...rs, cust], childChain(run));
          recordEffect({kind:'record', object:'customers', recordId:cust.id});
          outcome = `${typeSingular('customers', 'Customer')} created: ${cust.name || ''} · linked to this ${typeNoun('deals', 'deal')}`;
        } else if(p.payload.object === 'deals' && recordObjectOf(deal.id) === 'customers'){
          /* A deal created through this customer: the customer's contact's deal, and the customer's
             deal — a customer has one (Deals → Customers is One-to-many), so one that has a deal keeps it. */
          const amount = input.values.amount === '' || input.values.amount == null ? '' : Number(input.values.amount);
          const nd = {id:newRecordId('deals'), contactId:deal.contactId ?? null, ...input.values, amount, currency:input.values.currency || defaultCurrency(), created:storePropertyValue('Date & time', new Date())};
          const linked = !(deal.dealIds || []).length;
          editActivities(m => ({...m, [nd.id]:[]}));
          setDealsTracked(rs => [...rs.map(r => linked && r.id === deal.id ? {...r, dealIds:[nd.id]} : r), nd], childChain(run));
          recordEffect({kind:'record', object:'deals', recordId:nd.id});
          outcome = `${typeSingular('deals', 'Deal')} created: ${nd.name || ''}${linked ? ` · linked to this ${typeNoun('customers', 'customer')}` : ` · not linked (the ${typeNoun('customers', 'customer')} already has a ${typeNoun('deals', 'deal')})`}`;
        } else outcome = `${objectName(data, p.payload.object)}: not defined yet`;
        break;
      }
    }
    resolvePrompt(id, 'done', outcome);
    confirmSame.forEach(k => api.confirmPropertySame(deal.id, k));
  }

  /* ── Scheduler: due Stay at Stage checks, delayed steps, scheduled emails, and booked meetings
     whose time has passed (Meeting Completed — each once). ── */
  /* Is not changed for a duration: due once the time has passed since the property's last change
     (or the record entering the context, if later), with the record still in the context. Fires
     once per quiet period — `quietFired` remembers it until the property changes again. */
  function checkQuietProperties(now){
    (dataRef.current.workflows || []).map(normalizeWorkflow).flatMap(activeBranches).filter(w => w.active !== false && w.context && ACTIVITY_RECORD_OBJECTS.includes(w.context.object)).forEach(w => {
      // Throughout the lifecycle: never changed — once per record, open until it changes.
      workflowTriggerViews(w).filter(v => v.trigger === 'propertyUpdate' && v.triggerConfig.op === 'notChanged' && v.triggerConfig.when === 'lifecycle').forEach(v => {
        // Only the workflow's own Object's records (an Object-wide context matches every pipeline).
        seenRecords(v).filter(d => recordObjectOf(d.id) === w.context.object && inContext(v, d) && inTriggerScope(v, d) && !lastChangedAt(d, v.triggerConfig)).forEach(d => {
          const key = `${w.id}:${v.triggerId}:${d.id}:life`;
          if((esRef.current.quietFired || {})[key]) return;
          commit(s => ({...s, quietFired:{...(s.quietFired || {}), [key]:true}}));
          fire(w, [v], d, () => baseRun(v, d, {chain:{id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, lifecycle:true, by:timeCause(v)}));
        });
      });
      workflowTriggerViews(w).filter(v => v.trigger === 'propertyUpdate' && v.triggerConfig.op === 'notChanged' && !v.triggerConfig.inStage && v.triggerConfig.when !== 'lifecycle' && Number(v.triggerConfig.changeAmount) > 0).forEach(v => {
        const c = v.triggerConfig, ms = wfDurationMs(changeDuration(c));
        seenRecords(v).filter(d => recordObjectOf(d.id) === w.context.object && inContext(v, d) && inTriggerScope(v, d)).forEach(d => {
          const since = Math.max(lastChangedAt(d, c), contextEnteredAt(v, d));
          const key = `${w.id}:${v.triggerId}:${d.id}:${since}`;
          if(now < since + ms || (esRef.current.quietFired || {})[key]) return;
          commit(s => ({...s, quietFired:{...(s.quietFired || {}), [key]:true}}));
          fire(w, [v], d, () => baseRun(v, d, {chain:{id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, by:timeCause(v)}));
        });
      });
    });
  }
  /* Record Is Not Changed: due once the duration has passed since the record last changed (any
     property, its stage too — or since it was created / entered the context), with it still in the
     context. Once per quiet period: a change starts a new one. */
  const lastRecordChange = (d) => Math.max(createdTime(d), d.stageEnteredAt || 0, ...Object.values(d.changedAt || {}).map(Number).filter(Boolean));
  function checkQuietRecords(now){
    (dataRef.current.workflows || []).map(normalizeWorkflow).flatMap(activeBranches).filter(w => w.active !== false && w.context && w.context.object).forEach(w => {
      workflowTriggerViews(w).filter(v => v.trigger === 'recordNotChanged' && wfDurationMs(v.triggerConfig)).forEach(v => {
        const ms = wfDurationMs(v.triggerConfig);
        seenRecords(v).filter(d => recordObjectOf(d.id) === w.context.object && inContext(v, d) && inTriggerScope(v, d)).forEach(d => {
          const since = Math.max(lastRecordChange(d), contextEnteredAt(v, d)), key = `${w.id}:${v.triggerId}:${d.id}:${since}`;
          if(!since || now < since + ms || (esRef.current.quietFired || {})[key]) return;
          commit(s => ({...s, quietFired:{...(s.quietFired || {}), [key]:true}}));
          fire(w, [v], d, () => baseRun(v, d, {chain:{id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, by:timeCause(v)}));
        });
      });
    });
  }
  /* Associated Record · Is not created / Is not changed — after a duration since the record entered
     the context (Is not changed: since an associated record last changed, if later), once per
     period; or In this stage: once per stage entry, as it's in the stage without one / with none of
     them changed since it entered (its violation ends when one is created / changes —
     endAssociatedViolations). Is not changed needs at least one associated record. */
  const associatedQuiet = (v) => v.trigger === 'associatedRecord' && associatedParamTimed((v.triggerConfig || {}).assocParam) && !!(v.triggerConfig || {}).associatedObject;
  function checkAssociatedQuiet(now){
    (dataRef.current.workflows || []).map(normalizeWorkflow).flatMap(activeBranches).filter(w => w.active !== false && w.context && w.context.object).forEach(w => {
      workflowTriggerViews(w).filter(associatedQuiet).forEach(v => {
        const c = v.triggerConfig, life = c.when === 'lifecycle', inStage = !life && !!c.inStage && !!v.context.stage, ms = inStage || life ? 0 : wfDurationMs(changeDuration(c));
        if(!inStage && !life && !ms) return;
        seenRecords(v).filter(d => recordObjectOf(d.id) === w.context.object && inContext(v, d) && inTriggerScope(v, d)).forEach(d => {
          const linked = associatedRecordsOf(d, c.associatedObject, dealsRef.current), entered = inStage ? (d.stageEnteredAt || 0) : life ? createdTime(d) : contextEnteredAt(v, d);
          if(c.assocParam === 'notCreated' ? linked.length : !linked.length) return;
          const lastChange = c.assocParam === 'notChanged' ? Math.max(0, ...linked.map(lastRecordChange)) : 0;
          if(inStage && lastChange >= entered) return;   // one changed in this stage
          if(life && lastChange > entered) return;   // one changed during its life
          const since = inStage ? entered : Math.max(entered, lastChange), key = life ? `${w.id}:${v.triggerId}:${d.id}:life` : `${w.id}:${v.triggerId}:${d.id}:${since}`;
          if((!since && !life) || now < since + ms || (esRef.current.quietFired || {})[key]) return;
          commit(s => ({...s, quietFired:{...(s.quietFired || {}), [key]:true}}));
          fire(w, [v], d, () => baseRun(v, d, {chain:{id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, ...(life ? {lifecycle:true} : {}), by:timeCause(v)}));
        });
      });
    });
  }
  /* Its violation ends once the condition is met — an associated record created (or an existing one
     linked: settleAssociatedViolations) / one changing. */
  function endAssociatedViolations(ev){
    const param = ev.type === 'associatedRecordCreated' ? 'notCreated' : 'notChanged';
    const watching = (p) => { const w = getWorkflow(p.workflowId, p.ifBranchId);
      return !!w && workflowTriggerViews(w).some(v => associatedQuiet(v) && v.triggerConfig.assocParam === param && v.triggerConfig.associatedObject === ev.attrs.object); };
    const noun = objectName(dataRef.current, ev.attrs.object).replace(/s$/, '');
    endViolations(p => p.dealId === ev.recordId && watching(p), () => ['cleared', `Associated ${noun} ${param === 'notCreated' ? 'created' : 'changed'}`]);
  }
  function settleAssociatedViolations(){
    esRef.current.prompts.filter(p => p.status === 'pending' && p.required).forEach(p => {
      const w = getWorkflow(p.workflowId, p.ifBranchId), d = getDeal(p.dealId);
      if(!w || !d) return;
      const v = workflowTriggerViews(w).find(x => associatedQuiet(x) && x.triggerConfig.assocParam === 'notCreated');
      if(v && associatedRecordsOf(d, v.triggerConfig.associatedObject, dealsRef.current).length)
        resolvePrompt(p.id, 'cleared', `Associated ${objectName(dataRef.current, v.triggerConfig.associatedObject).replace(/s$/, '')} linked`);
    });
  }
  /* Stay in Pipeline: a record in the pipeline for the duration since it entered it (created in it,
     or moved into it) — once per entry. */
  function checkPipelineStays(now){
    (dataRef.current.workflows || []).map(normalizeWorkflow).flatMap(activeBranches).filter(w => w.active !== false && w.context && w.context.object).forEach(w => {
      workflowTriggerViews(w).filter(v => v.trigger === 'stayInPipeline' && wfDurationMs(v.triggerConfig)).forEach(v => {
        const pipe = workflowPipeline(v), ms = wfDurationMs(v.triggerConfig);
        seenRecords(v).filter(d => recordObjectOf(d.id) === w.context.object && d.pipeline && (!pipe || d.pipeline === pipe) && inTriggerScope(v, d)).forEach(d => {
          const since = d.pipelineEnteredAt || createdTime(d), key = `${w.id}:${v.triggerId}:${d.id}:${since}`;
          if(!since || now < since + ms || (esRef.current.quietFired || {})[key]) return;
          commit(s => ({...s, quietFired:{...(s.quietFired || {}), [key]:true}}));
          fire(w, [v], d, () => baseRun(v, d, {chain:{id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, by:timeCause(v)}));
        });
      });
    });
  }
  /* Email Sent Ago: an email (any, or of the chosen template) sent the set time ago — once per email. */
  function checkEmailsAgo(now){
    (dataRef.current.workflows || []).map(normalizeWorkflow).flatMap(activeBranches).filter(w => w.active !== false && w.context && w.context.object).forEach(w => {
      workflowTriggerViews(w).filter(v => v.trigger === 'emailEvents' && v.triggerConfig.activityProperty === 'emailSentAgo').forEach(v => {
        const c = v.triggerConfig, ms = wfDurationMs({amount:c.agoAmount, unit:c.agoUnit || 'Days'});
        if(!ms) return;
        seenRecords(v).filter(d => recordObjectOf(d.id) === w.context.object && inContext(v, d) && inTriggerScope(v, d)).forEach(d => {
          actsOf(d.id).filter(a => isSentEmail(a) && (!c.template || a.templateId === c.template)).forEach(a => {
            const key = `${w.id}:${v.triggerId}:${a.id}`, at = new Date(a.at).getTime();
            if(now < at + ms || (esRef.current.quietFired || {})[key]) return;
            commit(s => ({...s, quietFired:{...(s.quietFired || {}), [key]:true}}));
            fire(w, [v], d, () => baseRun(v, d, {chain:{id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, by:timeCause(v)}));
          });
        });
      });
    });
  }
  /* Company-wide workflows (User Property triggers only): each activated user is checked — when
     the triggers hold for them (All / Any), the workflow runs once for that user (again only after
     they stop holding); its actions are Notify ("the user" is the person it's about). */
  /* Overdue Amount and Number of Overdue Payments change as days pass (a due date goes by) as well as
     with the plans: each record's values are kept (`accTimed`) and a change is evaluated like any
     Accounting change. The first reading of a record is its starting point. */
  // The records that show any of these plans: each plan's own record and the ones it's shared with.
  const planShownOn = (plans) => { const recs = dealsRef.current, own = [...new Set(plans.map(t => `${t.object}|${t.recordId}`))];
    return [...new Set(own.flatMap(k => { const [object, rid] = k.split('|'), rec = recs.find(r => recordObjectOf(r.id) === object && String(r.id) === rid);
      return rec ? planScopeOf(object, rec, recs) : [k]; }))]; };
  function checkOverduePayments(){
    const timed = ACCOUNTING_TRIGGER_FIELDS.filter(f => f.timed), seen = esRef.current.accTimed || {}, changed = [];
    planShownOn(WF_LIVE.accounting || []).forEach(k => {
      const [object, rid] = k.split('|'), rec = dealsRef.current.find(r => recordObjectOf(r.id) === object && String(r.id) === rid);
      if(rec) timed.forEach(f => { const key = `${k}|${f.key}`, v = accountingValues(rec, f).join(', '); if(seen[key] !== v) changed.push({rec, f, key, from:seen[key], to:v}); });
    });
    if(!changed.length) return;
    commit(s => ({...s, accTimed:{...(s.accTimed || {}), ...Object.fromEntries(changed.map(x => [x.key, x.to]))}}));
    changed.filter(x => x.from !== undefined).forEach(x => emitScoped(x.rec.id, 'accounting', x.f.key, x.from, x.to));
  }
  function checkCompanyUsers(){
    const data = dataRef.current;
    /* IF / ELSE IF: for each user the first branch whose triggers hold runs (every branch's
       triggers must be the owner's User Properties). */
    (data.workflows || []).map(normalizeWorkflow).filter(w => w.active !== false && !(w.context || {}).object).forEach(w0 => {
      const bs = activeBranches(w0);
      if(!bs.length || !bs.every(b => workflowTriggerViews(b).every(v => v.trigger === 'propertyUpdate' && scopeOf(v.triggerConfig) === 'owner'))) return;
      (data.users || []).filter(u => u.status === 'Activated' && appliesToOwner(w0, u.id)).forEach(u => {
        const heldOf = (b) => workflowTriggerViews(b).filter(v => !isChangeOp(v.triggerConfig.op) && evalConditionRule(triggerConditionRule(v), {data, user:u.id, deal:null, acts:[]}, scopeFields(data, 'owner')) === true);
        const w = bs.find(b => { const h = heldOf(b), n = workflowTriggerViews(b).length; return triggersMatchAll(b) ? h.length === n : h.length > 0; });
        const ok = !!w, views = w ? workflowTriggerViews(w) : [], held = w ? heldOf(w) : [];
        const key = `company:${w0.id}:${u.id}`, fired = !!(esRef.current.quietFired || {})[key];
        if(!ok){ if(fired) commit(s => { const q = {...(s.quietFired || {})}; delete q[key]; return {...s, quietFired:q}; }); return; }
        if(fired) return;
        commit(s => ({...s, quietFired:{...(s.quietFired || {}), [key]:true}}));
        const subject = {id:null, owner:u.id, name:u.name};
        const steps = (w.actions || []).map(a => {
          const base = {id:wfNewId('st'), actionId:a.id, type:a.type, label:(workflowAction(a.type) || {}).label || a.type, summary:actionSummary(data, a, w.context), ranAt:Date.now()};
          if(a.type !== 'notify') return {...base, status:'skipped', result:'Needs a record — Company-wide workflows can only notify'};
          const c = a.config || {}, ids = [...new Set([...(c.recipients || []).map(r => resolvePerson(data, subject, r)), ...notifyTeamMembers(data, c), ...(c.users || [])].filter(Boolean))];
          if(!ids.length) return {...base, status:'skipped', result:'No recipients'};
          const text = `${(c.message || '').trim() || (w.name || workflowTitle(data, w))} · ${u.name}`;
          commit(s => ({...s, notifications:capNotifications([...ids.map(uid => ({id:wfNewId('nt'), userId:uid, dealId:null, dealName:u.name, text, at:Date.now(), read:false})), ...s.notifications])}));
          return {...base, status:'done', result:`Notified ${ids.map(x => userName(data, x)).join(', ')}`};
        });
        addRun({id:wfNewId('run'), workflowId:w.id, version:w.version || 1, trigger:views[0].trigger, triggerId:views[0].triggerId, dealId:null, dealName:u.name, subject:'user',
          ...(hasElseIfs(w) ? {ifBranchId:w.ifBranchId, ifBranch:ifBranchLabel(w.ifBranchIndex)} : {}),
          createdAt:Date.now(), startedAt:Date.now(), steps, status:runStatusOf(steps), reasons:held.map(v => ({text:triggerSummary(data, v), actual:null}))});
      });
    });
  }
  function tick(){
    const now = Date.now();
    checkStageStates();
    checkQuietProperties(now);
    checkPipelineStays(now);
    checkQuietRecords(now);
    checkAssociatedQuiet(now);
    checkEmailsAgo(now);
    checkOverduePayments();
    checkCompanyUsers();
    settleEntryViolations();
    esRef.current.runs.filter(r => r.status === 'waiting' && r.checkAt && r.checkAt <= now).forEach(r => checkStay(r.id));
    esRef.current.runs.filter(r => r.status === 'running').forEach(r => r.steps.filter(s => s.status === 'scheduled' && s.dueAt <= now).forEach(s => executeStep(r.id, s.id, true)));
    /* A workflow's scheduled email goes out only while it still applies — as its delayed steps: the
       workflow is on, and the record is still in the stage (stage triggers) or the workflow's context;
       otherwise it's cancelled (it leaves the activity). Emails enrolled by hand always go. A held one
       (a failed email before it — activities.jsx holdAfterFailure) waits until that one is resent. */
    const emailStillDue = (dealId, a) => { if(!a.viaWorkflow) return true;
      const w = getWorkflow(a.viaWorkflow), deal = recordSeenFor(w, getDeal(dealId)); if(!w || w.active === false || !deal) return false;
      const run = a.runId && getRun(a.runId);
      if(run && ['stageEntryForward', 'stageEntryBackward', 'stayAtStage'].includes(run.trigger)) return deal.pipeline === run.pipeline && deal.stage === run.stage;
      return inContext(w, deal); };
    Object.entries(actsRef.current).forEach(([dealId, list]) => list.filter(a => a.type === 'email' && a.status === 'scheduled' && !a.held && a.scheduledFor && new Date(a.scheduledFor).getTime() <= now).forEach(a => {
      if(!emailStillDue(dealId, a)){ editActivities(m => ({...m, [dealId]:(m[dealId] || []).filter(x => x.id !== a.id)})); return; }
      patchActivity(dealId, a.id, {status:'sent', at:new Date()});
      const deal = getDeal(dealId);
      emit({type:'emailSent', recordId:dealId, pipelineId:deal && deal.pipeline, attrs:{activityId:a.id, templateId:a.templateId}, by:{time:true, text:'A scheduled email went out'}});
    }));
    // Tasks that have become overdue (Number of Overdue Tasks) — each once.
    Object.entries(actsRef.current).forEach(([dealId, list]) => list.filter(a => isOverdueTask(a) && !a.overdueNotified).forEach(a => {
      patchActivity(dealId, a.id, {overdueNotified:true});
      const deal = getDeal(dealId);
      emit({type:'taskOverdue', recordId:dealId, pipelineId:deal && deal.pipeline, attrs:{activityId:a.id}, by:{time:true, text:'A task became overdue'}});
    }));
    Object.entries(actsRef.current).forEach(([dealId, list]) => list.filter(a => a.type === 'meeting' && a.status === 'scheduled' && !a.completedNotified && meetingTime(a) <= now).forEach(a => {
      patchActivity(dealId, a.id, {completedNotified:true});
      const deal = getDeal(dealId);
      emit({type:'meetingCompleted', recordId:dealId, pipelineId:deal && deal.pipeline, attrs:{activityId:a.id}, by:{time:true, text:'A meeting’s time passed'}});
    }));
  }
  const tickRef = React.useRef(tick); tickRef.current = tick;
  React.useEffect(() => { tickRef.current(); const t = setInterval(() => tickRef.current(), 15000); return () => clearInterval(t); }, []);

  /* Workflow lifecycle: turning off (or deleting) cancels what's scheduled; turning on or editing
     a Stay at Stage workflow (re)schedules its checks for the deals already in the stage. */
  const prevWorkflows = React.useRef(null);
  React.useEffect(() => {
    const prev = prevWorkflows.current, now = data.workflows || [];
    prevWorkflows.current = now;
    // Checks that are already due (e.g. deals long in the stage) run straight away.
    if(prev === null){
      // Workflows removed while the app was closed (e.g. cleared): what they still had scheduled ends.
      [...new Set(esRef.current.runs.map(r => r.workflowId))].filter(id => !now.some(w => w.id === id)
        && esRef.current.runs.some(r => r.workflowId === id && (r.status === 'waiting' || (r.steps || []).some(st => st.status === 'scheduled'))))
        .forEach(id => cancelWorkflow(id, 'Workflow deleted'));
      now.forEach(syncStay); now.forEach(n => backfillAllRecords(n)); reconcileViolations(); tickRef.current(); return;
    }
    prev.forEach(p => {
      const n = now.find(x => x.id === p.id);
      // Turned off: turning it on again checks the existing records again (All Records).
      if(n && p.active !== false && n.active === false) commit(s => { const b = {...(s.backfilled || {})}; delete b[n.id]; return {...s, backfilled:b}; });
      if(!n || (p.active !== false && n.active === false)) cancelWorkflow(p.id, n ? 'Workflow turned off' : 'Workflow deleted');
      else if(n !== p){
        const shape = (x) => { const w = normalizeWorkflow(x); return JSON.stringify([w.triggers, w.triggerMatch, ...w.elseIfs.map(b => [b.id, b.triggers, b.triggerMatch])]); };
        if(shape(n) !== shape(p)) clearProgress(n.id);
      }
    });
    now.forEach(n => { const p = prev.find(x => x.id === n.id); if(!p || p !== n){ syncStay(n); backfillAllRecords(n); } });
    reconcileViolations();
    tickRef.current();
  }, [data.workflows]);
  /* Trigger Scope · All Records: when a workflow is saved (each version) or turned on, the records
     already in its context are checked, once each — those that already meet its state triggers (a
     property's value, a count of activity) run now, as they would the moment those became true; so
     do those already sitting where an entry trigger leads: in the stage (Stage Entry Moving Forward
     or Backward — how they got there isn't known, so both), in the pipeline (Pipeline Entry), or
     marked by the duplicate check (Record Is Duplicated). Moments (a record created — New Record
     never replays on the records already there —, a stage or pipeline exit, a change, a form
     submitted, a particular email sent, Repeat) apply from their next occurrence; time-based ones (Stay at
     Stage, not changed for…) are checked by the scheduler for every record. Block Stage Entry:
     records already in the stage it blocks aren't moved — each gets a violation to change the
     values that keep it out (resolved once they no longer hold, or as it leaves the stage).
     Once per version (`backfilled`). New Records: nothing already there is checked. */
  const isStateTrigger = (v) => { const c = v.triggerConfig || {};
    if(v.trigger === 'propertyUpdate') return !!c.property && !isChangeOp(c.op);
    const p = activityTriggerProperty(v.trigger, c.activityProperty);
    return !!p && !!p.counts && !p.each && !p.template && !c.repeat; };
  const ENTRY_TRIGGERS = ['stageEntryForward', 'stageEntryBackward', 'pipelineEntry', 'recordDuplicated'];
  const appliesToExisting = (v) => ENTRY_TRIGGERS.includes(v.trigger) || isStateTrigger(v);
  // The triggers that already hold for a record sitting in the workflow's context.
  const heldByExisting = (w, d, data, acts) => workflowTriggerViews(w).filter(v => {
    if(v.trigger === 'stageEntryForward' || v.trigger === 'stageEntryBackward') return d.pipeline === workflowPipeline(v) && d.stage === workflowStage(v);
    if(v.trigger === 'pipelineEntry') return !!d.pipeline && (!workflowPipeline(v) || d.pipeline === workflowPipeline(v));
    if(v.trigger === 'recordDuplicated') return inContext(v, d) && duplicateTypesOf(v.triggerConfig).includes(duplicateStatusOf(d));
    return isStateTrigger(v) && entryStateHolds(v, d, data, acts);
  });
  function backfillAllRecords(raw){
    const w0 = normalizeWorkflow(raw), data = dataRef.current, bs = activeBranches(w0);
    if(w0.active === false || w0.triggerScope !== 'all' || !w0.context.object || !bs.length) return;
    const mark = String(w0.version || 1);
    if((esRef.current.backfilled || {})[w0.id] === mark) return;
    commit(s => ({...s, backfilled:{...(s.backfilled || {}), [w0.id]:mark}}));
    /* Each branch as a one-IF workflow (IF / ELSE IF): for each record, the first branch whose
       triggers already hold runs. */
    const isEntry = (v) => v.trigger === 'stageEntryForward' || v.trigger === 'stageEntryBackward';
    const checks = bs.map(w => {
      /* Block Stage Entry: a record already in the stage is checked as it would be on entering (its
         Stage Entry triggers hold — it's there), then moved back (the action). */
      const blocks = (w.actions || []).some(a => a.type === 'blockEntry');
      const views = workflowTriggerViews(w), applicable = blocks ? views : views.filter(appliesToExisting), all = triggersMatchAll(w);
      // All: a moment still has to happen — this branch can't hold for a record already there.
      const possible = applicable.length > 0 && !(all && applicable.length !== views.length);
      const heldFor = (d) => !blocks ? heldByExisting(w, d, data, actsOf(d.id))
        : views.filter(v => isEntry(v) ? d.pipeline === workflowPipeline(v) && d.stage === workflowStage(v) : blockStateHolds(v, d, data, actsOf(d.id), dealsRef.current, lastChangedAt));
      return {w, views, all, possible, heldFor};
    });
    if(!checks.some(c => c.possible)) return;
    seenRecords(w0).filter(d => recordObjectOf(d.id) === w0.context.object && inContext(w0, d) && inTriggerScope(w0, d)).forEach(d => {
      if(!getDeal(d.id)) return;   // gone meanwhile (merged by this workflow's run on another record)
      checks.some(({w, views, all, possible, heldFor}) => {
        const holding = heldFor(d);
        if(!holding.length || (all && holding.length !== views.length)) return false;
        // A branch that holds but can't run for a record already there still decides it (the ones after it don't run).
        if(!possible) return true;
        return fire(w, holding, d, () => ({...baseRun(holding[holding.length - 1], d, {chain:{id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, by:{existing:true}}), existingRecord:true}), null, {ordered:true});
      });
    });
  }
  /* A record that was already in a blocked stage (All Records): its violation is resolved once the
     values that keep it out no longer hold (leaving the stage resolves it as Not applicable). */
  function settleEntryViolations(){
    const data = dataRef.current;
    esRef.current.prompts.filter(p => p.status === 'pending' && p.kind === 'blockEntry' && (p.payload || {}).existing).forEach(p => {
      const w = getWorkflow(p.workflowId, p.ifBranchId), d = recordSeenFor(w, getDeal(p.dealId));
      if(!d || !w || !inContext(w, d)) return;
      const views = workflowTriggerViews(w), held = heldByExisting(w, d, data, actsOf(d.id));   // its branch's
      if(!(triggersMatchAll(w) ? held.length === views.length : held.length > 0)) resolvePrompt(p.id, 'done', 'Values changed · the block no longer applies');
    });
  }
  /* A record deleted from its page (or in bulk) takes its open violations with it, as the workflow's
     own Delete Record does: Not applicable. */
  function settleDeletedRecords(){
    if(!dealsRef.current.length) return;   // records not there yet: nothing to judge
    const ids = new Set(dealsRef.current.map(r => String(r.id)));
    esRef.current.prompts.filter(p => p.status === 'pending' && !ids.has(String(p.dealId)))
      .forEach(p => resolvePrompt(p.id, 'notApplicable', `No longer applicable · the ${recordNoun(p.dealId)} was deleted`));
  }
  React.useEffect(() => { settleEntryViolations(); settleAssociatedViolations(); settleDeletedRecords(); }, [deals, customers, contactViews]);
  function cancelWorkflow(workflowId, reason){
    commit(s => ({...s, runs:s.runs.map(r => r.workflowId !== workflowId ? r
      : r.status === 'waiting' ? {...r, status:'cancelled', reason}
      : {...r, steps:r.steps.map(st => st.status === 'scheduled' ? {...st, status:'cancelled', result:reason} : st)})}));
    // Its emails still scheduled are cancelled too (they leave the records' activity).
    if(Object.values(actsRef.current).some(list => (list || []).some(a => a.type === 'email' && a.status === 'scheduled' && a.viaWorkflow === workflowId)))
      editActivities(m => Object.fromEntries(Object.entries(m).map(([id, list]) => [id, (list || []).filter(a => !(a.type === 'email' && a.status === 'scheduled' && a.viaWorkflow === workflowId))])));
    esRef.current.runs.filter(r => r.workflowId === workflowId).forEach(r => settleRun(r.id));
    clearProgress(workflowId);
  }
  // All: triggers fired before the workflow was turned off, or before its triggers changed, don't count.
  function clearProgress(workflowId){
    commit(s => ({...s, triggerProgress:Object.fromEntries(Object.entries(s.triggerProgress || {}).filter(([k]) => progressWorkflowId(k) !== workflowId))}));
  }

  React.useEffect(() => {
    const prev = contactActsSeen.current;
    contactActsSeen.current = contactActivities;
    if(!prev || prev === contactActivities) return;
    Object.entries(contactActivities).forEach(([cid, list]) => {
      const before = prev[cid] || [];
      (list || []).forEach(a => { const was = before.find(x => x.id === a.id); if(was !== a) emitActivity(cid, a, was || null); });
    });
  }, [contactActivities]);

  /* Customer Profile and Accounting change outside the engine (the profile wizard, the Accounting
     tab): each changed value is evaluated on its records — a person's profile on the contact and
     on that contact's deals and customers; a payment plan on every record that shows it (its own,
     and the records above and below it). */
  const liveSeen = React.useRef({profiles, facts:profileFacts, accounting});
  React.useEffect(() => {
    const prev = liveSeen.current;
    liveSeen.current = {profiles, facts:profileFacts, accounting};
    if(prev.profiles !== profiles || prev.facts !== profileFacts){
      const ids = [...new Set([...Object.keys(profiles || {}), ...Object.keys(profileFacts || {}), ...Object.keys(prev.profiles || {}), ...Object.keys(prev.facts || {})])]
        .filter(cid => (profiles || {})[cid] !== (prev.profiles || {})[cid] || (profileFacts || {})[cid] !== (prev.facts || {})[cid]);
      ids.forEach(cid => {
        const was = {profiles:prev.profiles, facts:prev.facts, accounting:prev.accounting};
        const read = (f, live) => { const keep = WF_LIVE; WF_LIVE = live; try { return f.read(Number(cid)); } finally { WF_LIVE = keep; } };
        const changed = PROFILE_TRIGGER_FIELDS().map(f => ({f, from:read(f, was), to:read(f, {profiles, facts:profileFacts, accounting})})).filter(x => String(x.from ?? '') !== String(x.to ?? ''));
        if(!changed.length) return;
        const recs = dealsRef.current.filter(r => String(profileContactId(r)) === String(cid));
        recs.forEach(r => changed.forEach(x => emitScoped(r.id, 'profile', x.f.key, x.from, x.to)));
      });
    }
    if(prev.accounting !== accounting){
      // The plans that changed (added, edited, gone), then every record that shows one of them.
      const was = new Map((prev.accounting || []).map(t => [t.id, t])), ids = new Set((accounting || []).map(t => t.id));
      const touched = [...(accounting || []).filter(t => was.get(t.id) !== t), ...(prev.accounting || []).filter(t => !ids.has(t.id))];
      const now = accounting || [], before = prev.accounting || [];
      planShownOn(touched).forEach(k => {
        const [object, rid] = k.split('|'), rec = dealsRef.current.find(r => recordObjectOf(r.id) === object && String(r.id) === String(rid));
        if(!rec) return;
        const vals = (list, f) => { const keep = WF_LIVE; WF_LIVE = {...WF_LIVE, accounting:list}; try { return accountingValues(rec, f).join(', '); } finally { WF_LIVE = keep; } };
        // (Overdue values also change as days pass: checkOverduePayments owns them.)
        ACCOUNTING_TRIGGER_FIELDS.filter(f => !f.timed).forEach(f => { const a = vals(before, f), b = vals(now, f); if(a !== b) emitScoped(rec.id, 'accounting', f.key, a, b); });
      });
      checkOverduePayments();
    }
  }, [profiles, profileFacts, accounting]);
  /* Record Is Duplicated: the duplicate check (merge.jsx — App works it out from the records) marks a
     record Form Refill or Duplicate — as it's created, or as its email or phone comes to match
     another's. Each record once per status; a record type just switched to reporting starts from
     what's there (All Records checks those when a workflow is saved). */
  const mergeSeen = React.useRef(null);
  React.useEffect(() => {
    const prev = mergeSeen.current;
    mergeSeen.current = merge;
    if(!merge || !prev || prev === merge) return;
    Object.entries(merge).forEach(([object, idx]) => {
      const was = prev[object];
      if(!was || !idx || !idx.status) return;
      idx.status.forEach((status, id) => {
        if(!DUPLICATE_TYPES.includes(status) || was.status.get(id) === status) return;
        const rec = dealsRef.current.find(r => recordObjectOf(r.id) === object && String(r.id) === String(id));
        if(!rec) return;
        // On its trail: "Duplicate found" / "Form refill", with the records it matches and on what.
        const kase = (idx.cases || []).find(c => c.ids.some(x => String(x) === String(id)));
        addActivity(rec.id, {id:wfNewId('dup'), ...recordKey(rec.id), type:'duplicateFound', at:new Date(), status, source:'team', by:'',
          matches:kase ? kase.records.filter(r => String(r.id) !== String(id)).map(r => ({id:r.id, name:r.name || ''})) : [],
          on:kase ? Object.keys(kase.on || {}).map(k => k === 'email' ? 'Email' : 'Phone') : []});
        emit({type:'recordDuplicated', recordId:rec.id, pipelineId:rec.pipeline, attrs:{status}});
      });
    });
  }, [merge]);
  /* Create Customer (a violation on a deal): done once a customer is created for the deal after it
     was raised — from the violation, from the deal's menu or anywhere else (a deal can have several,
     so one it already had doesn't count) — checked whenever records change. */
  const customerSince = (dealId, since) => dealsRef.current.find(r => recordObjectOf(r.id) === 'customers' && (r.dealIds || []).includes(dealId)
    && (toTime(r.createdAt) || toTime(r.created) || 0) >= (toTime(since) || 0)) || null;
  React.useEffect(() => {
    esRef.current.prompts.filter(p => p.status === 'pending' && p.kind === 'createRecord' && (p.payload || {}).object === 'customers' && recordObjectOf(p.dealId) === 'deals')
      .forEach(p => { const c = customerSince(p.dealId, p.createdAt); if(c) resolvePrompt(p.id, 'done', `Customer created · ${c.name || ''} linked to the deal`); });
  }, [records]);
  /* A user's own properties changed (Settings → Users: Country, Language, Designation): the
     records they own see their User Properties change — evaluated like any owner-scope change. */
  const usersSeen = React.useRef(data.users);
  React.useEffect(() => {
    const prev = usersSeen.current;
    usersSeen.current = data.users;
    if(!prev || prev === data.users) return;
    (data.users || []).forEach(u => {
      const was = prev.find(x => x.id === u.id);
      if(!was || was === u) return;
      const before = userPropertiesOf({users:prev}, u.id) || {}, after = userPropertiesOf({users:data.users}, u.id) || {};
      const changed = userPropertyFields(data).filter(f => !samePropertyValue(before[f.key], after[f.key]));
      // Their account status (Activated, Deactivated, Pending): First Owner Status of the records they're the first owner of.
      const sa = userStatusOf({users:prev}, u.id), sb = userStatusOf({users:data.users}, u.id);
      if(sa !== sb) dealsRef.current.filter(r => r.owner === u.id).forEach(r => firstOwnerFollowers(r).forEach(id => emitScoped(id, 'owner', FIRST_OWNER_STATUS, sa, sb)));
      if(!changed.length) return;
      dealsRef.current.filter(r => r.owner === u.id).forEach(r => changed.forEach(f => emitScoped(r.id, 'owner', f.key, before[f.key], after[f.key])));
    });
  }, [data.users]);
  /* Repeat · Is less than: every decrement below the number (5, 4, 3… for < 6). A count goes down
     when an activity is deleted or changes (a call's outcome, a scheduled email sent, a task done)
     or a quote's status changes — read from each record's activity and quotes before and after the
     change. Counts can't go below zero, so this can't loop. */
  const countAt = (p, deal, snap) => { const keep = WF_LIVE; WF_LIVE = {...WF_LIVE, acts:snap.acts, quotes:snap.quotes};
    try { return countedOf(p, deal, (snap.acts || {})[deal.id] || []).length; } finally { WF_LIVE = keep; } };
  function checkRepeatDecrements(ids, before, after){
    const views = (dataRef.current.workflows || []).map(normalizeWorkflow).flatMap(activeBranches).filter(w => w.active !== false && w.context && w.context.object)
      .flatMap(w => workflowTriggerViews(w).map(v => ({w, v, c:v.triggerConfig || {}, p:activityTriggerProperty(v.trigger, (v.triggerConfig || {}).activityProperty)})))
      .filter(x => x.p && x.p.counts && !x.p.each && !x.p.template && x.c.repeat && x.c.op === 'lt' && countConditionComplete(x.c));
    if(!views.length) return;
    ids.forEach(id => {
      const deal = getDeal(id);
      if(!deal) return;
      views.forEach(({w, v, c, p}) => {
        if(recordObjectOf(deal.id) !== w.context.object || !inContext(v, deal) || !inTriggerScope(v, deal)) return;
        const n0 = countAt(p, deal, before), n1 = countAt(p, deal, after);
        if(n1 < n0 && n1 < Number(c.value)) fire(w, [v], deal, () => baseRun(v, deal, {chain:{id:wfNewId('ch'), depth:0, visited:[]}, previousStage:null, change:null, by:personCause()}));
      });
    });
  }
  const repeatSeen = React.useRef({acts:recordActs, quotes});
  React.useEffect(() => {
    const prev = repeatSeen.current, next = {acts:recordActs, quotes};
    repeatSeen.current = next;
    if(prev.acts === next.acts && prev.quotes === next.quotes) return;
    const ids = new Set();
    if(prev.acts !== next.acts) new Set([...Object.keys(prev.acts || {}), ...Object.keys(next.acts || {})]).forEach(k => { if((prev.acts || {})[k] !== (next.acts || {})[k]) ids.add(k); });
    if(prev.quotes !== next.quotes){
      const was = new Map((prev.quotes || []).map(q => [q.id, q])), now = new Map((next.quotes || []).map(q => [q.id, q]));
      new Set([...was.keys(), ...now.keys()]).forEach(qid => { if(was.get(qid) !== now.get(qid)) ids.add(String((now.get(qid) || was.get(qid)).recordId)); });
    }
    // A contact's calls count on its deals and customers too (Number of Total Calls).
    if(ids.size) dealsRef.current.forEach(d => { if(contactIdsOf(d).some(id => ids.has(String(id)))) ids.add(d.id); });
    if(ids.size) checkRepeatDecrements([...ids], prev, next);
  }, [recordActs, quotes]);
  /* Quote events (Quote Sent / Signed): from the quotes list. */
  const quotesSeen = React.useRef(quotes);
  React.useEffect(() => {
    const prev = quotesSeen.current;
    quotesSeen.current = quotes;
    if(!prev || prev === quotes) return;
    (quotes || []).forEach(q => {
      const was = prev.find(x => x.id === q.id);
      if(was === q) return;
      const rid = q.object === 'contacts' ? String(q.recordId) : q.recordId, rec = getDeal(rid);
      if(!rec) return;
      const fireQ = (type) => emit({type, recordId:rec.id, pipelineId:rec.pipeline, attrs:{quoteId:q.id}});
      // Sent: once it's sent (or signed without being sent first); Signed: once it's signed.
      const sentNow = (x) => !!x && (x.status === 'sent' || x.status === 'signed');
      if(sentNow(q) && !sentNow(was)) fireQ('quoteSent');
      if(q.status === 'signed' && (!was || was.status !== 'signed')) fireQ('quoteSigned');
    });
  }, [quotes]);

  // Saved with everything else (store.jsx). Workflows, pipelines and templates are Settings (App saves them).
  React.useEffect(() => { persistSlice('deals', deals); }, [deals]);
  React.useEffect(() => { persistSlice('dealActivities', dealActivities); }, [dealActivities]);
  React.useEffect(() => { persistSlice('engine', es); }, [es]);

  /* Activity a person adds or changes on a deal goes through here: saved, then evaluated by
     workflows exactly like the engine's own activity — the same events, per type. A deal workflow
     counts the deal's activity only (not its contact's). */
  const activityEvents = (a, prev) => {
    const ev = [];
    if(a.type === 'note' && !prev) ev.push({type:'noteAdded'});
    if(a.type === 'call' && (!prev || prev.outcome !== a.outcome)) ev.push({type:'callLogged', attrs:{outcome:a.outcome, logged:!!a.logged, added:!prev}});
    // Call Made: a call through the dialer (not a log of one made elsewhere).
    if(a.type === 'call' && !prev && !a.logged) ev.push({type:'callMade', attrs:{outcome:a.outcome}});
    if(a.type === 'file' && !prev) ev.push({type:'fileAdded', attrs:{direction: a.origin === 'received' ? 'received' : 'sent'}});
    if(a.type === 'task'){
      if(!prev) ev.push({type:'taskCreated', attrs:{taskType:a.taskType, assignee:a.assignee}});
      if(a.status === 'completed' && (!prev || prev.status !== 'completed')) ev.push({type:'taskCompleted'});
    }
    // An office meeting request is booked once it's approved (requested → scheduled).
    if(a.type === 'meeting' && a.status !== 'requested' && (!prev || prev.status === 'requested')) ev.push({type:'meetingScheduled', attrs:{at:meetingTime(a), platform:a.platform}});
    if(a.type === 'email' && !prev) ev.push({type: a.direction === 'received' ? 'emailReceived' : a.status === 'scheduled' ? 'emailScheduled' : 'emailSent', attrs:{templateId:a.templateId || null}});
    return ev;
  };
  const emitActivity = (dealId, a, prev) => {
    const deal = getDeal(dealId);
    activityEvents(a, prev).forEach(e => emit({type:e.type, recordId:dealId, pipelineId:deal && deal.pipeline, attrs:{activityId:a.id, ...(e.attrs || {})}, by:activityCause(a)}));
  };
  function addDealActivity(dealId, act){
    // Added by a person in the app: who added it (the signed-in person).
    const a = {id:`${act.type}-${dealId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...recordKey(dealId), at:new Date(), ...act, ...(act.source === 'you' && !act.by ? {by:CURRENT_USER.name} : {})};
    editActivities(m => ({...m, [dealId]:[a, ...(m[dealId] || [])]}));
    emitActivity(dealId, a, null);
    return a;
  }
  function updateDealActivity(actId, patch){
    const entry = Object.entries(actsRef.current).find(([, list]) => (list || []).some(a => a.id === actId));
    if(!entry) return;
    const [dealId, list] = entry, prev = list.find(a => a.id === actId);
    patchActivity(dealId, actId, patch);
    emitActivity(dealId, {...prev, ...patch}, prev);
  }

  // Deleting a record's activity (Tools pages, a record's Files and Notes): it's gone from its record.
  function deleteRecordActivity(actId){
    const entry = Object.entries(actsRef.current).find(([, list]) => (list || []).some(a => a.id === actId));
    if(!entry) return;
    editActivities(m => ({...m, [entry[0]]:(m[entry[0]] || []).filter(a => a.id !== actId)}));
  }

  const api = {
    addDealActivity, updateDealActivity, deleteRecordActivity,
    // A person deletes a record from outside its page (a failed email's ⋯ Delete <Record> — 2026-12-08): as Delete Record does; one with payments stays.
    deleteRecord: (id) => { const rec = getDeal(id); if(!rec || recordHasPayments(recordObjectOf(rec.id), rec.id)) return false;
      removeRecord(rec, {chain:{id:wfNewId('ch'), depth:0, visited:[]}}); return true; },
    // A record's automation line: undo what a run did (revertRun); hide its line.
    revertRun,
    // The workflow's Runs and Violations tabs, its ⋯ and a version's Revert (2026-12-22): how many were undone.
    // Newest first, so a value two of them changed in turn goes back all the way.
    revertRuns: (ids) => esRef.current.runs.map(r => r.id).filter(id => ids.includes(id)).filter(id => { const r = getRun(id); return r && runRevertible(r, actsRef.current) && revertRun(id); }).length,
    revertViolations: (ids) => ids.filter(id => revertViolation(id)).length,
    revertWorkflow,
    hideAutomation: (runId) => patchRun(runId, r => ({...r, noticeHidden:true})),
    // The records (stored shape) and every record's activity as they are right now — a merge, or a split, reads them (App's closures may be a change behind).
    live: () => ({...liveRecords(), activities:actsRef.current}),
    /* Records merged (App's mergeRecords): their activity moves in one change — the same activity
       objects in every store, so nothing is seen as new and no workflow runs on it. */
    editActivities,
    /* Remedies (a workflow's guide): a new associated record, linked to the record — as Create
       Associated Record does, by a person; an existing one linked (a deal's or customer's contact, a
       customer's deal). The workflows then check their conditions again. */
    createAssociated: (recordId, object, values) => { const rec = getDeal(recordId); return rec ? createLinkedRecord(rec, object, values, {chain:{id:wfNewId('ch'), depth:0, visited:[], byPerson:true}}) : null; },
    associateExisting: (recordId, otherId) => {
      const a = getDeal(recordId), b = dealsRef.current.find(r => String(r.id) === String(otherId));
      if(!a || !b || !canLink(linkRecordsOf(dealsRef.current), recordObjectOf(a.id), a, recordObjectOf(b.id), b)) return;
      // Written on the record that holds the link (a deal's or customer's contacts, a customer's deals).
      const lp = linkPatch(recordObjectOf(a.id), recordObjectOf(a.id) === 'contacts' ? {...a, id:Number(a.id)} : a, recordObjectOf(b.id), recordObjectOf(b.id) === 'contacts' ? {...b, id:Number(b.id)} : b);
      if(lp) setDealsTracked(rs => rs.map(r => String(r.id) === String(lp.id) ? lp.apply(r) : r));
    },
    /* A blocked move kept pending on the record: what still keeps it out (each workflow and its
       triggers that hold), completing it, or dropping it. */
    blockersFor: (recordId) => {
      const pm = (esRef.current.pendingMoves || {})[recordId], d = pm && recordSeenIn(getDeal(recordId), pm.toPipeline);   // a lead's Type of Lead move: as it sits there
      if(!pm || !d) return null;
      return entryBlockers(d, {...d, stage:pm.toStage, pipeline:pm.toPipeline || d.pipeline}).map(b => ({workflowId:b.w.id, name:b.w.name || workflowTitle(dataRef.current, b.w), held:b.held.map(v => v.triggerId)}));
    },
    resumeMove: (recordId) => {
      const pm = (esRef.current.pendingMoves || {})[recordId];
      if(!pm) return null;
      // A lead's move in the other pipeline it's in (Type of Lead): its stage there, not its own pipeline (setDealsTracked).
      return setDealsTracked(rs => rs.map(r => r.id === recordId ? {...r, stage:pm.toStage, ...(pm.toPipeline && !(r.alsoIn || {})[pm.toPipeline] ? {pipeline:pm.toPipeline} : {})} : r));
    },
    dismissMove: (recordId) => commit(s => ({...s, pendingMoves:Object.fromEntries(Object.entries(s.pendingMoves || {}).filter(([id]) => id !== String(recordId)))})),
    // A form submission that created (or matched) a record: Form Submitted.
    /* Enroll in Email Sequence outside a workflow (a table's Bulk Actions): the sequence's emails
       scheduled for the record from now — as the workflow action does (same emails, same sequence,
       so Exit Email Sequence ends them). `copies` {cc, bcc}: addresses copied on every email of it
       (typed when enrolling). False without the record, the sequence or an email address. */
    // → 'enrolled'; 'already' (emails of this sequence still scheduled for the record: skipped); false.
    enrollInSequence: (recordId, sequenceId, copies) => {
      const deal = getDeal(recordId), seq = emailSequencesOf(dataRef.current).find(q => q.id === sequenceId);
      if(!deal || !seq || !String(deal.email || '').trim()) return false;
      if(enrolledIn(deal.id, seq.id)) return 'already';
      const when = sequenceSchedules(seq);
      const emails = seq.emails.map((e, i) => ({id:`se-${i}`, immediate:!(when[i].amount > 0) && !when[i].time && !when[i].date && !when[i].window, recipients:['recordEmail'], templateId:e.templateId, email:e.email || null,
        cc:(copies || {}).cc, bcc:(copies || {}).bcc, sequenceId:seq.id, schedule:when[i]}));
      sendEmails(deal, emails, {chain:{id:wfNewId('ch'), depth:0, visited:[]}}, null);
      return 'enrolled';
    },
    /* Exit an email sequence by hand (Settings → Templates → Email Sequences → Enrolled): the
       record's emails still scheduled from it aren't sent — they leave its activity, as the
       workflow action does. → how many were cancelled. */
    // A bell notification to these users, from outside a workflow (e.g. a large export — importExport.jsx).
    // `recordId` / `tab`: clicking it opens that record (on that tab).
    /* `event` (2026-11-23): a Direct notification (notifications.jsx NOTIF_DIRECT — tagged, office
       meeting, report shared, large export): each person's Notification Preset and own settings
       decide whether it goes to them and on which channels; one about a record they may not view
       isn't sent. Without `event` it goes to everyone named, in the bell. */
    // `extra` (2026-11-30): more to keep on the notification (an office host request's `meetingId`).
    notifyUsers: (userIds, title, text, recordId, tab, event, extra) => {
      const rec = recordId != null ? dealsRef.current.find(r => String(r.id) === String(recordId)) : null;
      const to = event ? notifDirectRecipients(dataRef.current, userIds || [], event, rec) : (userIds || []).map(userId => ({userId}));
      commit(s => ({...s, notifications:capNotifications([...to.map(r => ({id:wfNewId('nt'), userId:r.userId, dealId:null, dealName:title, text, at:Date.now(), read:false,
        ...(event ? {kind:event, object:'direct', channels:r.channels, by:CURRENT_USER.name} : {}),
        ...(recordId != null ? {recordId, tab:tab || null} : {}), ...(extra || {})})), ...s.notifications])}));
    },
    // Notifications made by the Notification Presets (notifications.jsx NotificationHost): complete, as they're kept.
    addNotifications: (list) => commit(s => ({...s, notifications:capNotifications([...(list || []).map(n => ({id:wfNewId('nt'), at:Date.now(), read:false, ...n})), ...s.notifications])})),
    patchNotification: (id, patch) => commit(s => ({...s, notifications:s.notifications.map(n => n.id === id ? {...n, ...patch} : n)})),
    removeNotifications: (ids) => commit(s => ({...s, notifications:s.notifications.filter(n => !(ids || []).includes(n.id))})),
    exitSequence: (recordId, sequenceId) => {
      const pending = actsOf(recordId).filter(a => a.type === 'email' && a.status === 'scheduled' && a.sequenceId === sequenceId);
      if(pending.length) editActivities(m => ({...m, [recordId]:(m[recordId] || []).filter(a => !pending.some(x => x.id === a.id))}));
      const seq = emailSequencesOf(dataRef.current).find(q => q.id === sequenceId);
      if(pending.length && seq) logSequence(recordId, 'exited', seq, {reason:'Exited by hand', source:'you', by:CURRENT_USER.name});
      return pending.length;
    },
    // A form submission about to create its record (forms.jsx submitFormValues): seen by workflows as the record is created.
    beginFormSubmission: (form, submission) => { WF_FORM_PENDING = {form, submission}; },
    formSubmitted: (object, recordId, formId, submission) => {
      const pending = WF_FORM_PENDING; WF_FORM_PENDING = null;
      if(pending && submission) WF_FORM_SUBS.set(`${object}:${recordId}`, {form:pending.form, submission});
      const rid = object === 'contacts' ? String(recordId) : recordId, rec = getDeal(rid);
      if(rec) emit({type:'formSubmitted', recordId:rec.id, pipelineId:rec.pipeline, attrs:{formId, via:(submission || {}).via || null, submissionId:(submission || {}).id || null}, by:{via:'form', formName:((pending || {}).form || {}).name || ''}});
    },
    runNow: (runId, stepId) => {
      const r = getRun(runId);
      if(!r) return;
      if(r.status === 'waiting') return checkStay(runId);
      patchRun(runId, x => ({...x, steps:x.steps.map(s => s.id === stepId ? {...s, dueAt:Date.now()} : s)}));
      executeStep(runId, stepId, true);
    },
    retry: (runId, stepId) => { patchRun(runId, x => ({...x, steps:x.steps.map(s => s.id === stepId ? {...s, status:'scheduled', result:null, dueAt:Date.now()} : s)})); executeStep(runId, stepId, true); },
    cancelRun: (runId) => {
      const r = getRun(runId);
      if(r && r.status === 'waiting') return patchRun(runId, x => ({...x, status:'cancelled', reason:'Cancelled by you'}));
      patchRun(runId, x => ({...x, steps:x.steps.map(s => s.status === 'scheduled' ? {...s, status:'cancelled', result:'Cancelled by you'} : s)}));
      settleRun(runId);
    },
    // A violation can't be dismissed: it's resolved, or ends when its record leaves its stage.
    completePrompt,
    /* A violation's watched property confirmed unchanged by the client: the value stays, and the
       violation is cleared — as changing the property would — with the confirmation recorded. */
    confirmUnchanged: (id, key) => {
      const p = esRef.current.prompts.find(x => x.id === id), deal = p && getDeal(p.dealId);
      if(!p || !deal) return;
      const label = (recordProps(deal).find(x => x.key === key) || {}).label || 'Value';
      withEffects(p.runId, p.stepId, () => resolvePrompt(id, 'cleared', `${label} confirmed unchanged by client · ${CURRENT_USER.name}`));
      api.confirmPropertySame(deal.id, key);
    },
    /* The client communicated the same value: an update of the property with its value unchanged —
       every workflow watching it sees it as changed (its last change is now; Property Update events),
       recorded on the record's activity. */
    confirmPropertySame: (recordId, key) => {
      const d = getDeal(recordId);
      if(!d) return;
      const now = Date.now(), label = (recordProps(d).find(x => x.key === key) || {}).label || 'Value';
      setDealsTracked(rs => rs.map(r => r.id === recordId ? {...r, changedAt:{...(r.changedAt || {}), [key]:now}} : r));
      const outer = batchRef.current; batchRef.current = wfNewId('b');
      emit({type: isBlank(d[key]) ? 'propertyCreated' : 'propertyUpdated', recordId, pipelineId:d.pipeline, attrs:{property:key, from:d[key] ?? '', to:d[key] ?? '', confirmed:true}});
      batchRef.current = outer;
      addActivity(recordId, {id:wfNewId('cf'), ...recordKey(recordId), type:'workflow', at:new Date(now), title:`${label} confirmed unchanged by client · ${CURRENT_USER.name}`, body:'', by:CURRENT_USER.name, source:'you'});
    },
    /* A handover's answer (2026-11-23). Accept: the record is theirs — if it's still with the owner
       it was handed over by (else the handover is gone); kept in its history as an owner change made
       by whoever handed it over. Decline (with a reason) and Cancel leave the record where it is.
       Whoever handed it over, and the owner it was with, hear the answer in their bell. */
    answerHandover: (id, answer, reason) => {
      const h = (esRef.current.handovers || []).find(x => x.id === id && x.status === 'pending');
      if(!h) return false;
      const rec = getDeal(h.recordId), us = dataRef.current.users || [], me = CURRENT_USER.name;
      const close = (status) => commit(st => ({...st, handovers:(st.handovers || []).map(x => x.id === id ? {...x, status, decidedAt:Date.now(), ...(reason ? {reason} : {})} : x)}));
      const tell = (ids, text) => { const to = [...new Set(ids)].filter(u => u && u !== currentUserId(dataRef.current));
        if(to.length) commit(st => ({...st, notifications:capNotifications([...to.map(userId => ({id:wfNewId('nt'), userId, kind:'handoverAnswer', object:'direct', handoverId:id, recordId:h.recordId, dealName:h.recordName,
          by:me, text, at:Date.now(), read:false, channels:{inApp:true}})), ...st.notifications])})); };
      /* Who may answer (2026-12-01, the audit): accept or decline — the person it's offered to; cancel —
         whoever handed it over, the owner it's with, or someone who may assign the record's owner. */
      const meId = currentUserId(dataRef.current);
      if(meId && ACCESS.user){
        if((answer === 'accept' || answer === 'decline') && meId !== h.to) return false;
        if(answer === 'cancel' && meId !== h.byId && meId !== h.from && !(rec && ownerChangeCan(recordObjectOf(rec.id), recordObjectOf(rec.id) === 'contacts' ? {...rec, id:Number(rec.id)} : rec))) return false;
      }
      if(answer === 'cancel'){ close('cancelled'); tell([h.to], `${me} cancelled the handover of ${h.recordName}.`); return true; }
      if(answer === 'decline'){ close('declined'); tell([h.byId, h.from], `${me} declined the handover of ${h.recordName}${reason ? `: ${reason}` : '.'}`); return true; }
      if(!rec || userIdOf(rec.owner, us) !== h.from){ close('cancelled'); return false; }
      allowDirectOwner(h.recordId, h.to);
      WF_HANDOVER_BY = h.by;
      try { setDealsTracked(all => all.map(r => r.id === h.recordId ? {...r, owner:h.to} : r)); } finally { WF_HANDOVER_BY = null; }
      close('accepted');
      tell([h.byId, h.from], `${me} accepted the handover of ${h.recordName}.`);
      return true;
    },
    // Handovers kept as given, each in its new owner's bell (the sample CRM's sample handovers — notifications.jsx).
    addHandovers: (list) => commit(st => ({...st, handovers:[...list, ...(st.handovers || [])].slice(0, 400),
      notifications:capNotifications([...list.map(m => ({id:wfNewId('nt'), userId:m.to, kind:'handover', object:'direct', handoverId:m.id, recordId:m.recordId, dealName:m.recordName, by:m.by,
        text:`${m.by} is handing ${m.recordName || 'a record'} over to you.`, at:m.at, read:false, channels:{inApp:true}})), ...st.notifications])})),
    // Violations (and their runs) kept as given (the sample CRM's sample violations — sampleViolations).
    addPrompts: (list, runs) => commit(st => ({...st, prompts:[...list.filter(p => !st.prompts.some(x => x.id === p.id)), ...st.prompts],
      runs:[...(runs || []).filter(r => !st.runs.some(x => x.id === r.id)), ...st.runs]})),
    // One notification (`id`), or all of the person's (Mark All as Read).
    markRead: (userId, id) => commit(s => ({...s, notifications:s.notifications.map(n => n.userId === userId && (id == null || n.id === id) && !n.read ? {...n, read:true} : n)})),
  };
  // `openEvent`: an Automatic Action card to show (a blocked move, or one opened from its toast / the bell).
  const [openEvent, setOpenEvent] = React.useState(null);
  // `deals`: every record workflows run on (contacts, deals and customers), by id.
  const value = {state:es, data, deals:records, activities:recordActs, api, openPrompt, openEvent:setOpenEvent, currentUserId:currentUserId(data), setDeals:setDealsTracked, violationMode, setViolationMode,
    violationFocus, openViolation:(object, id) => { setViolationMode(object); setViolationFocus({id, nonce:Date.now()}); },
    recordFocus, focusRecord:(id) => setRecordFocus(id == null ? null : {id:String(id), nonce:Date.now()})};
  return {value, setDeals:setRecordsOf('deals'), setCustomers:setRecordsOf('customers'), setContacts:setRecordsOf('contacts'), openPromptId, promptDirect, closePrompt:() => setOpenPromptId(null), notices, dismissNotice:(id) => setNotices(ns => ns.filter(n => n.id !== id)),
    event:openEvent, closeEvent:() => setOpenEvent(null)};
}

/* ── Status vocabulary ── */
const WF_TONES = {
  success:{color:'#027A48', bg:'#ECFDF3'}, danger:{color:T.red, bg:'#FEF3F2'}, info:{color:T.blue, bg:T.blueLight},
  warn:{color:'#B54708', bg:'#FFFAEB'}, neutral:{color:T.gray600, bg:T.headerBg},
};
// Statuses shown as pills across Settings and records (StatusPill), one tone per meaning.
const STATUS_PILLS = {
  Activated:{label:'Activated', tone:'success'}, Pending:{label:'Pending', tone:'warn'}, Deactivated:{label:'Deactivated', tone:'neutral'},
  Assigned:{label:'Assigned', tone:'success'}, Unassigned:{label:'Unassigned', tone:'neutral'},
  Connected:{label:'Connected', tone:'info'},
  Active:{label:'Active', tone:'success'}, 'On Hold':{label:'On Hold', tone:'warn'}, Closed:{label:'Closed', tone:'neutral'},
  // Leads' Status (2026-11-27 — the record types' Status pill): New, Contacted, Qualified.
  New:{label:'New', tone:'info'}, Contacted:{label:'Contacted', tone:'info'}, Qualified:{label:'Qualified', tone:'success'},
};
const RUN_STATUS = {
  waiting:{label:'Waiting', tone:'info'}, running:{label:'Scheduled', tone:'info'}, awaiting:{label:'Awaiting user', tone:'warn'},
  completed:{label:'Completed', tone:'success'}, failed:{label:'Failed', tone:'danger'}, notRun:{label:'Not run', tone:'neutral'}, notApplicable:{label:'Not applicable', tone:'neutral'},
  loopPrevented:{label:'Loop prevented', tone:'warn'}, cancelled:{label:'Cancelled', tone:'neutral'}, reverted:{label:'Reverted', tone:'neutral'},
};
const STEP_STATUS = {
  scheduled:{label:'Scheduled', tone:'info'}, done:{label:'Done', tone:'success'}, prompted:{label:'Prompted', tone:'warn'}, dismissed:{label:'Dismissed', tone:'neutral'},
  skipped:{label:'Skipped', tone:'neutral'}, failed:{label:'Failed', tone:'danger'}, cancelled:{label:'Cancelled', tone:'neutral'}, notApplicable:{label:'Not applicable', tone:'neutral'},
  reverted:{label:'Reverted', tone:'neutral'},
};
function StatusPill({status, map}){
  const s = map[status] || {label:status, tone:'neutral'}, t = WF_TONES[s.tone];
  return <span style={{display:'inline-flex', alignItems:'center', height:20, padding:'0 8px', borderRadius:9999, fontSize:11.5, fontWeight:500, whiteSpace:'nowrap', color:t.color, background:t.bg}}>{s.label}</span>;
}
const fmtWhen = (t) => new Date(t).toLocaleString('en-US', {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});

/* ── Conditions editor (trigger side panel) ── Filters-style rows — [field] then [operator]
   [value] — with one All / Any switch for the whole list. */
/* The value control for a field and operator (none when the operator takes no value). */
function conditionValueControl(f, op, value, onChange){
  if(!f || !op || op.noValue) return null;
  // A property: the value its type and the operator call for (propertyTypes.jsx).
  const p = !f.has && fieldProperty(f);
  if(p && propertyOperators(p).some(o => o.id === op.id)) return <ConditionValueInput compact prop={p} op={op} value={value} onChange={onChange} options={f.options}/>;
  const smallInput = {...fieldInput, padding:'7px 10px'};
  if(f.kind === 'select' || f.kind === 'choice') return <FormSelect value={value || ''} placeholder="Select value" options={f.options} onChange={onChange}/>;
  if(f.kind === 'date') return <DateField value={value || ''} onChange={onChange} inputStyle={smallInput}/>;
  return <input type={['text', 'find'].includes(f.kind) ? 'text' : 'number'} value={value || ''} onChange={e=>onChange(e.target.value)} placeholder="Value" style={smallInput}/>;
}
/* Property Update's mandatory condition: the operators of the chosen property's type, then its value. */
/* Is changed / Is not changed take a duration instead of a value — For (not changed) / Within
   (changed) N Days, Weeks or Months — and, when the context has a stage, In this stage, which
   replaces the duration (it's disabled while ticked). */
/* `property` ({label, control}): the property's own field, in one row with the condition (the
   value, where the condition takes one, below them); before a property is chosen the condition
   shows, empty and unavailable. Without it (a Property context), the condition and value share the row. */
function TriggerPropertyCondition({data, workflow, onChange, property}){
  const c = workflow.triggerConfig || {};
  const f = conditionFields(data, workflow).find(x => x.key === `prop:${c.property}`);
  const pairRow = (condition) => (
    <div style={{display:'flex', gap:8}}>
      <div style={{flex:'1 1 0', minWidth:0}}>{cfgField(property.label, property.control)}</div>
      <div style={{flex:'1 1 0', minWidth:0}}>{cfgField('Condition', condition)}</div>
    </div>
  );
  if(!f) return property ? pairRow(
    <div aria-disabled="true" inert="" style={{opacity:.5, pointerEvents:'none'}}><FormSelect value="" placeholder="Select operator" options={[]} onChange={()=>{}}/></div>) : null;
  const kindOps = fieldOperators(f);
  const legacy = !kindOps.some(o => o.id === c.op) && triggerPropertyOperators(f.kind).find(o => o.id === c.op);
  const ops = legacy ? [...kindOps, legacy] : kindOps;
  const op = ops.find(o => o.id === c.op);
  const hasStage = !!((workflow.context || {}).pipeline && (workflow.context || {}).stage);
  const inStage = hasStage && !!c.inStage;
  const operator = <FormSelect value={c.op || ''} placeholder="Select operator" options={ops.map(o => ({value:o.id, label:o.label}))}
    onChange={(v)=>onChange({op:v, value: kindOps.some(o => o.id === v && !o.noValue && !o.change) && op && !op.noValue && !op.change ? c.value ?? '' : ''})}/>;
  const valueControl = op && !op.change && conditionValueControl(f, op, c.value, (v)=>onChange({value:v}));
  return (<>
    {property ? (<>
      {pairRow(operator)}
      {valueControl && cfgField('Value', valueControl)}
    </>) : cfgField('Condition', (
      <div style={{display:'flex', gap:8}}>
        <div style={{flex:'1 1 0', minWidth:0}}>{operator}</div>
        <div style={{flex:'1 1 0', minWidth:0}}>{valueControl}</div>
      </div>
    ))}
    {op && op.change && <WhenField config={c} context={workflow.context} onChange={onChange}/>}
  </>);
}
/* `embedded`: additional conditions inside the trigger section (Property Update) — no heading or helper. */
function ConditionsEditor({value, onChange, data, workflow, embedded}){
  const cond = {match:'all', rules:[], ...value};
  const fields = conditionFields(data, workflow);
  const groups = [...new Set(fields.map(f => f.group))].map(g => ({group:g, options:fields.filter(f => f.group === g).map(f => ({value:f.key, label:f.label}))}));
  const set = (patch) => onChange({...cond, ...patch});
  const setRule = (id, patch) => set({rules:cond.rules.map(r => r.id === id ? {...r, ...patch} : r)});
  const join = cond.match === 'any' ? 'OR' : 'AND';
  return (
    <div style={{display:'flex', flexDirection:'column', gap:10}}>
      <div style={{display:'flex', alignItems:'center', gap:8}}>
        <span style={{flex:1, fontSize:12.5, fontWeight: embedded ? 400 : 600, color: embedded ? T.gray600 : T.gray800}}>{embedded ? (cond.rules.length ? 'Additional conditions' : '') : 'Conditions'}</span>
        {cond.rules.length > 1 && (
          <div style={{display:'inline-flex', border:`1px solid ${T.borderStrong}`, borderRadius:8, overflow:'hidden', background:'#fff'}} role="radiogroup" aria-label="Match">
            {[['all', 'All'], ['any', 'Any']].map(([k, l]) => (
              <button key={k} role="radio" aria-checked={cond.match === k} onClick={()=>set({match:k})} style={{border:'none', cursor:'pointer', padding:'4px 12px', fontSize:12, fontWeight:600,
                fontFamily:'inherit', background: cond.match === k ? T.attioBlue : 'transparent', color: cond.match === k ? '#fff' : T.gray600}}>{l}</button>
            ))}
          </div>
        )}
      </div>
      {/* Property Update already has its own condition, so its Conditions are additional. */}
      {!cond.rules.length && !embedded && ((workflowTrigger(workflow && workflow.trigger) || {}).requiresCondition
        ? <div style={stTextB}>Add additional conditions to run this workflow only when those conditions are met.</div>
        : <div style={stTextB}>Additional conditions to run this workflow only when specific criteria are met.</div>)}
      {cond.rules.map((r, i) => {
        const f = fields.find(x => x.key === r.field);
        const ops = f ? fieldOperators(f, {withChange:false}) : [];
        const op = ops.find(o => o.id === r.op);
        const valueField = conditionValueControl(f, op, r.value, (v)=>setRule(r.id, {value:v}));
        return (
          <React.Fragment key={r.id}>
            {i > 0 && <span style={{fontSize:11.5, fontWeight:600, letterSpacing:.3, color:T.gray400}}>{join}</span>}
            <div style={{display:'flex', flexDirection:'column', gap:8}}>
              <div style={{display:'flex', alignItems:'center', gap:6}}>
                <div style={{flex:1, minWidth:0}}><FormSelect value={r.field || ''} placeholder="Select field" options={groups}
                  onChange={(v)=>setRule(r.id, {field:v, op:(fieldOperators(fields.find(x => x.key === v), {withChange:false})[0] || {}).id || '', value:''})}/></div>
                <button title="Remove condition" onClick={()=>set({rules:cond.rules.filter(x => x.id !== r.id)})}
                  style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4, flexShrink:0}}><Icon name="close" size={13} color={T.gray600}/></button>
              </div>
              {f && (
                <div style={{display:'flex', gap:8, paddingRight:26}}>
                  <div style={{flex:'1 1 0', minWidth:0}}><FormSelect value={r.op || ''} placeholder="Select operator" options={ops.map(o => ({value:o.id, label:o.label}))} onChange={(v)=>setRule(r.id, {op:v, value:''})}/></div>
                  <div style={{flex:'1 1 0', minWidth:0}}>{valueField}</div>
                </div>
              )}
            </div>
          </React.Fragment>
        );
      })}
      <div>
        <button className="hof-press" onClick={()=>set({rules:[...cond.rules, {id:wfNewId('cr'), field:'', op:'', value:''}]})} style={toolbarButton}>
          <Icon name="plus" size={13} color={T.gray600}/> Add Condition
        </button>
      </div>
    </div>
  );
}

/* ── Runs (workflow panel → Runs tab) ── */
/* ── Reverting a workflow (2026-12-22, Mohsin) ── Runs and Violations list what a workflow did, each
   with a search, Filters (Version, Status, Branch, Date), a tick on what can still be reverted,
   Select All and Bulk Actions → Revert. Revert Workflow (its ⋯, in the builder and the list) and a
   version's Revert (Versions) start with all of it. Each opens the Revert side panel (RevertPanel, 2026-12-29). None of them stops the workflow:
   on, it goes on running. All need Revert on the workflow (workflowCan). */
const wfPlural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const VIOLATION_STATUS = {pending:{label:'Open', tone:'danger'}, done:{label:'Completed', tone:'success'}, reverted:{label:'Reverted', tone:'neutral'},
  notApplicable:{label:'Not applicable', tone:'neutral'}, dismissed:{label:'Dismissed', tone:'neutral'}};
const WF_LIST_OPS = ['is', 'isNot', 'isAnyOf'];
const workflowViolationsOf = (ctx, workflowId) => ctx ? ctx.state.prompts.filter(p => p.required && p.workflowId === workflowId) : [];
// What Revert Workflow / a version's Revert would undo.
const workflowToRevert = (ctx, workflowId, version) => {
  if(!ctx) return {runs:0, violations:0};
  const ofIt = (r) => !!r && r.workflowId === workflowId && (version == null || Number(r.version || 1) === Number(version));
  const byId = new Map(ctx.state.runs.map(r => [r.id, r]));
  return {runs:ctx.state.runs.filter(r => ofIt(r) && runRevertible(r, ctx.activities)).length,
    violations:workflowViolationsOf(ctx, workflowId).filter(p => p.status === 'pending' && (version == null || ofIt(byId.get(p.runId)))).length};
};
/* What reverting a run would put back, and what stays (the rules of revertRun), in words for the
   Revert panel. `over`: values already put back by the newer runs ticked with it, so a value two
   workflows changed in turn goes back one after the other; a ticked run writes its own there. */
function revertPreview(ctx, run, over, ticked, recordOf){
  const back = [], stays = [], acts = ctx.activities || {}, same = (a, b) => (isBlank(a) && isBlank(b)) || samePropertyValue(a, b) || String(a ?? '') === String(b ?? '');
  const other = (rid) => { const r = String(rid) !== String(run.dealId) && recordOf(rid); return r && r.name ? ` · ${r.name}` : ''; };
  const effects = (run.steps || []).filter(st => !st.promptIds).flatMap(st => st.effects || []);
  const props = new Map();   // one line a property: its first value and the last the run set
  effects.filter(e => e.kind === 'property').forEach(e => { const k = `${e.recordId}:${e.key}`, was = props.get(k); props.set(k, was ? {...was, to:e.to} : {...e}); });
  props.forEach((e, k) => {
    const rec = recordOf(e.recordId);
    if(!rec) return;
    const p = objectProperties(ctx.data, recordObjectOf(e.recordId)).find(x => x.key === e.key);
    if(!p) return;
    const now = over.has(k) ? over.get(k) : rec[e.key];
    if(!same(now, e.to)) return void stays.push(`${p.label} changed since`);
    if(ticked) over.set(k, e.from);
    const pl = (side) => { const m = props.get(`${e.recordId}:pipeline`); return m ? m[side] : rec.pipeline; };
    const text = (v, side) => (isBlank(v) ? '' : p.type === 'Pipeline stage' ? stageLabelOf(ctx.data, pl(side), v) : p.type === 'Pipeline' ? (pipelineById2(ctx.data, v) || {}).label : propertyValueText(p, rec, v)) || (isBlank(v) ? 'Empty' : String(v));
    back.push(`${p.label}: ${text(e.to, 'to')} → ${text(e.from, 'from')}${other(e.recordId)}`);
  });
  effects.forEach(e => {
    if(e.kind === 'activity'){
      const a = (acts[e.recordId] || []).find(x => x.id === e.activityId);
      if(!a) return;
      const kind = ((ACTIVITY_TYPES[a.type] || {}).label || 'Activity').toLowerCase(), name = a.title ? ` “${a.title}”` : '';
      if(!effectRevertible(e, acts)) return void stays.push(a.type === 'email' ? 'Email already sent' : 'Task already completed');
      back.push(`${a.type === 'email' ? 'Cancels' : 'Removes'} the ${kind}${name}${other(e.recordId)}`);
    } else if(e.kind === 'activityRemoved') back.push(`Schedules the email${e.title ? ` “${e.title}”` : ''} again`);
    else if(e.kind === 'record'){
      const rec = recordOf(e.recordId);
      if(!rec) return;
      const what = `${typeNoun(e.object, 'record')} ${rec.name || ''}`.trim();
      recordHasPayments(e.object, e.recordId) ? stays.push(`The ${what} has payments recorded`) : back.push(`Deletes the ${what}`);
    } else if(e.kind === 'notification') back.push('Withdraws the notification');
    else if(e.kind === 'merge') back.push('Splits the merged records');
  });
  const later = (run.steps || []).filter(st => st.status === 'scheduled').length;
  if(later) back.push(`Cancels ${wfPlural(later, 'step')} still to come`);
  return {back:[...new Set(back)], stays:[...new Set(stays)]};
}
/* The Revert panel (2026-12-29, Mohsin: "a proper modal … choose multiples and revert all at once …
   in a side panel") — every Revert opens it, none acts on its own click any more. A line saying what
   it does, Select All, then a row each: a tick, whose it is, when, what goes back and what stays;
   Revert does all the ticked ones at once, newest first. What it lists:
     `recordId`: what workflows did on that record (its automation line, its trail);
     `workflows`: what these did — `version` of it alone, `kind` 'run' or 'violation' alone.
   `start`: the ids ticked as it opens (what was clicked), or 'all'. Only what the person may revert. */
const REVERT_PAGE = 100;
function RevertPanel({recordId, workflows, version, kind, start = 'all', onClose}){
  const ctx = useWorkflowEngineCtx(), hub = useRecordHub();
  const [search, setSearch] = React.useState(''), [shownN, setShownN] = React.useState(REVERT_PAGE);
  const onRecord = recordId != null, state = ctx.state, ids = onRecord ? null : workflows.map(w => w.id);
  const nameOf = (id) => { const raw = workflowById(id), w = raw && normalizeWorkflow(raw); return (w && (w.name || workflowTitle(ctx.data, w))) || 'Workflow'; };
  const items = React.useMemo(() => {
    const may = new Map(), can = (id) => { if(!may.has(id)) may.set(id, workflowCan('revert', workflowById(id))); return may.get(id); };
    const byId = new Map(state.runs.map(r => [r.id, r])), ofVersion = (r) => version == null || (!!r && Number(r.version || 1) === Number(version));
    const mine = (x) => onRecord ? String(x.dealId) === String(recordId) : ids.includes(x.workflowId);
    return [
      ...(kind === 'violation' ? [] : state.runs.filter(r => mine(r) && ofVersion(r) && runRevertible(r, ctx.activities) && can(r.workflowId))
        .map(r => ({id:r.id, kind:'run', x:r, workflowId:r.workflowId, at:r.startedAt || r.createdAt}))),
      ...(kind === 'run' || onRecord ? [] : state.prompts.filter(p => p.required && p.status === 'pending' && mine(p) && (version == null || ofVersion(byId.get(p.runId))) && can(p.workflowId))
        .sort((a, b) => b.createdAt - a.createdAt).map(p => ({id:p.id, kind:'violation', x:p, workflowId:p.workflowId, at:p.createdAt}))),
    ].map(it => ({...it, title:onRecord ? `${nameOf(it.workflowId)}${it.x.ifBranch ? ` · ${it.x.ifBranch}` : ''}` : `${it.x.dealName || 'Record'}${it.x.ifBranch ? ` · ${it.x.ifBranch}` : ''}`}));
  }, [state.runs, state.prompts, ctx.activities, recordId, version, kind, ids && ids.join('|')]);
  const [picked, setPicked] = React.useState(() => new Set(start === 'all' ? items.map(i => i.id) : start));
  const on = items.filter(i => picked.has(i.id));
  const previews = React.useMemo(() => {
    const over = new Map(), recs = new Map(ctx.deals.map(d => [String(d.id), d])), recordOf = (id) => recs.get(String(id));
    return new Map(items.map(i => [i.id, i.kind === 'run' ? revertPreview(ctx, i.x, over, picked.has(i.id), recordOf)
      : {back:[i.x.title, ...(i.x.kind === 'blockEntry' ? ['Cancels the move it held'] : [])].filter(Boolean), stays:[]}]));
  }, [items, picked, ctx.deals]);
  // A row to look for first: the one clicked, when it's further down.
  const firstRow = React.useRef(null);
  React.useEffect(() => { if(start !== 'all' && firstRow.current) firstRow.current.scrollIntoView({block:'nearest'}); }, []);
  const q = search.trim().toLowerCase(), match = q ? items.filter(i => `${i.title} ${nameOf(i.workflowId)}`.toLowerCase().includes(q)) : items;
  const shown = match.slice(0, Math.max(shownN, start !== 'all' && !q ? items.findIndex(i => i.id === start[0]) + 1 : 0));
  const toggle = (list) => setPicked(s => { const n = new Set(s), all = list.every(i => n.has(i.id)); list.forEach(i => all ? n.delete(i.id) : n.add(i.id)); return n; });
  // Several workflows: a group each. One workflow with both: its runs, then its open violations.
  const many = !onRecord && ids.length > 1, both = !many && new Set(items.map(i => i.kind)).size > 1;
  const groupOf = (i) => many ? i.workflowId : both ? i.kind : '', groups = [...new Set(match.map(groupOf))].map(g => ({id:g, label: many ? nameOf(g) : g === 'violation' ? 'Open Violations' : 'Runs', all:match.filter(i => groupOf(i) === g), rows:shown.filter(i => groupOf(i) === g)}));
  const nRuns = on.filter(i => i.kind === 'run').length, nViols = on.length - nRuns;
  const noun = onRecord ? 'workflow' : nRuns && nViols ? 'item' : nViols ? 'violation' : 'run', cap = (s) => s[0].toUpperCase() + s.slice(1);
  const onlyViols = items.every(i => i.kind === 'violation');
  const live = !onRecord && !onlyViols && workflows.some(w => { const s = workflowById(w.id); return s && s.active !== false; });
  const submit = () => {
    const runs = nRuns ? ctx.api.revertRuns(on.filter(i => i.kind === 'run').map(i => i.id)) : 0, viols = nViols ? ctx.api.revertViolations(on.filter(i => i.kind === 'violation').map(i => i.id)) : 0;
    if(hub) hub.toast(onRecord && runs === 1 ? 'Workflow reverted' : `${[runs && wfPlural(runs, onRecord ? 'workflow' : 'run'), viols && wfPlural(viols, 'violation')].filter(Boolean).join(' and ') || 'Nothing'} reverted`);
    onClose();
  };
  const row = (i) => { const p = previews.get(i.id) || {back:[], stays:[]}, ticked = picked.has(i.id); return (
    <div key={i.id} ref={start !== 'all' && i.id === start[0] ? firstRow : undefined} onClick={()=>toggle([i])} style={{display:'flex', gap:12, padding:'12px 20px', borderTop:`1px solid ${T.attioLine}`, cursor:'pointer'}}>
      <span onClick={e=>e.stopPropagation()} style={{flexShrink:0, height:20, display:'inline-flex', alignItems:'center'}}><RowCheckbox checked={ticked} onChange={()=>toggle([i])}/></span>
      <div style={{flex:1, minWidth:0}}>
        <div style={{display:'flex', alignItems:'baseline', gap:12}}>
          <span title={i.title} style={{flex:1, minWidth:0, fontSize:13.5, fontWeight:500, lineHeight:'20px', color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{i.title}</span>
          <span style={{flexShrink:0, fontSize:12, color:T.attioMuted}}>{fmtWhen(i.at)}</span>
        </div>
        {p.back.map(t => <div key={t} title={t} style={{fontSize:12.5, lineHeight:'18px', marginTop:2, color:T.gray600, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{t}</div>)}
        {p.stays.length > 0 && <div style={{fontSize:12.5, lineHeight:'18px', marginTop:2, color:T.attioMuted}}>Stays: {p.stays.join(' · ')}</div>}
      </div>
    </div>); };
  return (
    <CreatePanelFrame width={PANEL_FORM} zIndex={110} onClose={onClose}
      title={version != null ? `Revert v${version}` : kind === 'violation' ? 'Revert Violations' : onRecord || many ? 'Revert Workflows' : 'Revert Workflow'}
      actions={<><StSecondary label="Cancel" onClick={onClose}/>
        <StCta label={on.length ? `Revert ${on.length} ${cap(noun)}${on.length === 1 ? '' : 's'}` : 'Revert'} disabled={!on.length} onClick={submit}/></>}>
      {!items.length ? <EmptyState compact title="Nothing to revert"/> : (
        <div data-revert-panel="" style={{margin:'-20px'}}>
          <div style={{padding:'16px 20px 8px', fontSize:13, lineHeight:1.5, color:T.attioMuted}}>
            {onlyViols ? 'Choose the violations to close. The workflow can raise them again.'
              : `Choose what to revert. Changes go back to how they were; sent emails and completed tasks stay.${live ? ` New runs still happen until the workflow${many ? 's are' : ' is'} turned off.` : ''}`}
          </div>
          {items.length > 10 && <div style={{padding:'4px 20px 4px'}}><ToolbarSearch width="100%" search={search} onSearch={(v)=>{ setSearch(v); setShownN(REVERT_PAGE); }} placeholder={`Search ${onRecord ? 'Workflows' : onlyViols ? 'Violations' : 'Runs'}`}/></div>}
          <div style={{paddingBottom:8}}><NoteSelectBar total={match.length} count={match.filter(i => picked.has(i.id)).length} onToggleAll={()=>toggle(match)}/></div>
          {!match.length && <EmptyState compact title="No matches"/>}
          {groups.map(g => <React.Fragment key={g.id || 'all'}>
            {groups.length > 1 && (() => { const n = g.all.filter(i => picked.has(i.id)).length; return (
              <div onClick={()=>toggle(g.all)} style={{display:'flex', alignItems:'center', gap:12, padding:'10px 20px', borderTop:`1px solid ${T.attioLine}`, background:T.headerBg, cursor:'pointer'}}>
                <span onClick={e=>e.stopPropagation()} style={{display:'inline-flex', flexShrink:0}}><RowCheckbox checked={n === g.all.length} indeterminate={n > 0 && n < g.all.length} onChange={()=>toggle(g.all)}/></span>
                <span title={g.label} style={{flex:1, minWidth:0, fontSize:13, fontWeight:600, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{g.label}</span>
                <span style={{fontSize:12, color:T.attioMuted, fontVariantNumeric:'tabular-nums'}}>{g.all.length}</span>
              </div>); })()}
            {g.rows.map(row)}
          </React.Fragment>)}
          {match.length > shown.length && <div style={{padding:'12px 20px', borderTop:`1px solid ${T.attioLine}`}}><StTextAction label={`Show ${Math.min(REVERT_PAGE, match.length - shown.length)} More`} onClick={()=>setShownN(shown.length + REVERT_PAGE)}/></div>}
        </div>
      )}
    </CreatePanelFrame>
  );
}
/* The list both tabs share. `rowOf(x)` → {id, text (searched), version, status, date}; `canPick(x)`:
   it can still be reverted; `onRevert(ids)` opens the Revert panel with those ticked; `line(x, {tick, revert})` draws it. */
function WorkflowHistoryList({noun, items, rowOf, canPick, mayRevert, onRevert, hasBranches, empty, line}){
  const [search, setSearch] = React.useState('');
  const [filters, setFilters] = React.useState(EMPTY_FILTERS());
  const [picked, setPicked] = React.useState([]);
  const rows = items.map(x => ({...rowOf(x), _x:x})), values = (k) => [...new Set(rows.map(r => r[k]).filter(Boolean))];
  const schema = {properties:[], noun, searchKeys:['text'], boards:false, selectable:false, cardSettings:false, associated:false,
    filterProps:[{key:'version', label:'Version', type:'select', ops:WF_LIST_OPS}, {key:'status', label:'Status', type:'select', ops:WF_LIST_OPS},
      ...(hasBranches ? [{key:'branch', label:'Branch', type:'select', ops:WF_LIST_OPS}] : []), {key:'date', label:'Date', type:'date', ops:ACTIVITY_DATE_OPS}],
    selectValues:{version:values('version').sort((a, b) => Number(b.slice(1)) - Number(a.slice(1))), status:values('status'), branch:values('branch').sort()}};
  if(!items.length) return <EmptyState compact title={empty}/>;
  const q = search.trim().toLowerCase();
  const shown = applyFilters(rows.filter(r => !q || r.text.toLowerCase().includes(q)), filters, schema.filterProps);
  const pickable = mayRevert ? shown.filter(r => canPick(r._x)).map(r => r.id) : [], on = picked.filter(id => pickable.includes(id));
  return (
    <RecordSchema.Provider value={schema}>
      <RecordToolbar inset="settings" views={[]} oneRow searchInRow searchPlaceholder={`Search ${noun[0].toUpperCase()}${noun.slice(1)}s`} search={search} onSearch={setSearch}
        filters={filters} setFilters={setFilters} appliedFilterCount={countAppliedFilters(filters, schema.filterProps)}/>
      <div style={{padding:'8px 24px 24px', maxWidth:880, margin:'0 auto'}}>
        {/* The bar's own side padding is taken back, so its tick stands over the rows'. */}
        <div style={{margin:'0 -16px'}}>
          <NoteSelectBar total={pickable.length} count={on.length} onToggleAll={()=>setPicked(on.length === pickable.length ? [] : pickable)}
            right={<BulkActionsMenu items={[{label:'Revert', onClick:()=>onRevert(on)}]} width={180} down/>}/>
        </div>
        {!shown.length && <EmptyState compact title={`No ${noun}s match`}/>}
        {shown.map((r, i) => {
          const can = pickable.includes(r.id);
          return (
            <div key={r.id} style={{borderTop: i ? `1px solid ${T.border}` : 'none'}}>
              {line(r._x, {
                tick: pickable.length ? <span style={{width:16, flexShrink:0, display:'inline-flex'}}>{can && <RowCheckbox checked={on.includes(r.id)} onChange={(v)=>setPicked(v ? [...on, r.id] : on.filter(x => x !== r.id))}/>}</span> : null,
                revert: pickable.length ? <span onClick={(e)=>e.stopPropagation()} style={{width:44, flexShrink:0, textAlign:'right'}}>{can && <StTextAction label="Revert" onClick={()=>onRevert([r.id])}/>}</span> : null,
              })}
            </div>
          );
        })}
      </div>
    </RecordSchema.Provider>
  );
}
const wfRowName = {flex:1, minWidth:0, fontSize:13.5, fontWeight:500, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'};
const wfBranchTag = {fontSize:11, fontWeight:600, letterSpacing:.4, color:T.gray600, background:T.headerBg, border:`1px solid ${T.border}`, borderRadius:6, padding:'1px 6px', whiteSpace:'nowrap'};
function WorkflowViolationsTab({workflowId}){
  const ctx = useWorkflowEngineCtx(), [reverting, setReverting] = React.useState(null);   // ids: the Revert panel
  if(!ctx) return null;
  const list = workflowViolationsOf(ctx, workflowId).sort((a, b) => b.createdAt - a.createdAt), runs = new Map(ctx.state.runs.map(r => [r.id, r]));
  const version = (p) => { const r = runs.get(p.runId); return r ? `v${r.version || 1}` : ''; };
  return <><WorkflowHistoryList noun="violation" items={list} empty="No violations yet" mayRevert={workflowCan('revert', workflowById(workflowId))} onRevert={setReverting}
    hasBranches={list.some(p => p.ifBranch)} canPick={(p) => p.status === 'pending'}
    rowOf={(p) => ({id:p.id, text:`${p.dealName || ''} ${p.title || ''}`, version:version(p), status:(VIOLATION_STATUS[p.status] || {}).label || p.status, branch:p.ifBranch || '', date:activityDateValue(p.createdAt)})}
    line={(p, {tick, revert:rv}) => (
      <div style={{display:'flex', alignItems:'center', gap:12, padding:'12px 4px'}}>
        {tick}
        <div style={{flex:1, minWidth:0}}>
          <div style={wfRowName} title={p.dealName}>{p.dealName}</div>
          <div style={{fontSize:12, color:T.gray600, marginTop:2, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}} title={p.title}>{p.title}</div>
        </div>
        {p.ifBranch && <span style={wfBranchTag}>{p.ifBranch}</span>}
        <span style={{fontSize:12, color:T.gray600, whiteSpace:'nowrap'}}>{fmtWhen(p.createdAt)}</span>
        <span style={{fontSize:12, color:T.gray400, whiteSpace:'nowrap'}}>{version(p)}</span>
        <StatusPill status={p.status} map={VIOLATION_STATUS}/>
        {rv}
      </div>
    )}/>
    {reverting && <RevertPanel workflows={[{id:workflowId}]} kind="violation" start={reverting} onClose={()=>setReverting(null)}/>}</>;
}

function WorkflowRuns({workflowId}){
  const ctx = useWorkflowEngineCtx(), [reverting, setReverting] = React.useState(null);   // ids: the Revert panel
  const [open, setOpen] = React.useState(null);
  if(!ctx) return null;
  const runs = ctx.state.runs.filter(r => r.workflowId === workflowId);
  // Run now, Retry, Cancel change the workflow's runs: Edit on that workflow (2026-12-01, the audit); viewing shows them only.
  const mayRun = workflowCan('edit', workflowById(workflowId));
  const btn = (label, onClick) => mayRun ? <StTextAction label={label} onClick={onClick}/> : null;
  const statusOf = (r) => r.reverted ? 'reverted' : r.status;
  return <><WorkflowHistoryList noun="run" items={runs} empty="No runs yet" mayRevert={workflowCan('revert', workflowById(workflowId))} onRevert={setReverting}
    hasBranches={runs.some(r => r.ifBranch)} canPick={(r) => runRevertible(r, ctx.activities)}
    rowOf={(r) => ({id:r.id, text:r.dealName || '', version:`v${r.version || 1}`, status:(RUN_STATUS[statusOf(r)] || {}).label || r.status, branch:r.ifBranch || '', date:activityDateValue(r.startedAt || r.createdAt)})}
    line={(r, {tick, revert:rv}) => { const on = open === r.id; return (
          <div>
            <div onClick={()=>setOpen(on ? null : r.id)} style={{display:'flex', alignItems:'center', gap:12, padding:'12px 4px', cursor:'pointer'}}>
              {tick}
              <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{transform: on ? 'none' : 'rotate(-90deg)', transition:'transform var(--hof-fast) var(--hof-out)'}}/>
              <span style={{flex:1, minWidth:0, fontSize:13.5, fontWeight:500, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{r.dealName}</span>
              {/* The branch that ran (a workflow with ELSE IFs). */}
              {r.ifBranch && <span style={{fontSize:11, fontWeight:600, letterSpacing:.4, color:T.gray600, background:T.headerBg, border:`1px solid ${T.border}`, borderRadius:6, padding:'1px 6px', whiteSpace:'nowrap'}}>{r.ifBranch}</span>}
              <span style={{fontSize:12, color:T.gray600, whiteSpace:'nowrap'}}>{r.status === 'waiting' ? `Checks ${fmtWhen(r.checkAt)}` : fmtWhen(r.startedAt || r.createdAt)}</span>
              <span style={{fontSize:12, color:T.gray400, whiteSpace:'nowrap'}}>v{r.version}</span>
              <StatusPill status={r.reverted ? 'reverted' : r.status} map={RUN_STATUS}/>
              {rv}
            </div>
            {on && (
              <div style={{padding:'0 4px 14px 28px', display:'flex', flexDirection:'column', gap:8}}>
                {r.reverted && <div style={stTextB}>{[`Reverted by ${r.reverted.by} · ${fmtWhen(r.reverted.at)}`, ...(r.reverted.kept || [])].join(' · ')}</div>}
                {r.reason && <div style={stTextB}>{r.reason}</div>}
                {r.status === 'waiting' && <div style={{display:'flex', gap:16}}>{btn('Run now', ()=>ctx.api.runNow(r.id))}{btn('Cancel', ()=>ctx.api.cancelRun(r.id))}</div>}
                {r.steps.map(s => (
                  <div key={s.id} style={{display:'flex', alignItems:'flex-start', gap:10, padding:'8px 10px', border:`1px solid ${T.border}`, borderRadius:8}}>
                    <div style={{flex:1, minWidth:0}}>
                      <div style={{fontSize:13, fontWeight:500, color:T.attioText, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}} title={s.summary || s.label}>{s.summary || s.label}</div>
                      <div style={{fontSize:12, color:T.gray600, marginTop:2}}>{s.status === 'scheduled' ? `Due ${fmtWhen(s.dueAt)}` : s.result || ''}</div>
                    </div>
                    {s.status === 'scheduled' && btn('Run now', ()=>ctx.api.runNow(r.id, s.id))}
                    {s.status === 'failed' && btn('Retry', ()=>ctx.api.retry(r.id, s.id))}
                    <StatusPill status={s.status} map={STEP_STATUS}/>
                  </div>
                ))}
                {r.steps.some(s => s.status === 'scheduled') && <div>{btn('Cancel scheduled steps', ()=>ctx.api.cancelRun(r.id))}</div>}
              </div>
            )}
          </div>
    ); }}/>
    {reverting && <RevertPanel workflows={[{id:workflowId}]} kind="run" start={reverting} onClose={()=>setReverting(null)}/>}</>;
}

/* ── Workflow events: what a card shows (Violation, Automatic Action) ──
   For any workflow, from its definition — so workflows added later get the same cards:
     context  — where it applies: Object / Property / Pipeline / Stage ("Deals / US NIW / Expected Sale");
     expected — what keeps the workflow from triggering: each trigger's condition turned around
                (Close Date is not changed → "Change close date in this stage"; Stay at Stage 20 days
                → "Stay at stage < 20 days"). With All, any one of them is enough ("Or"); with Any,
                every one is needed ("And");
     current  — each trigger's state on the record now ("Stay at stage = 42 days"). */
const sentence = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : '';
const workflowContextPath = (data, w) => {
  const ctx = (w && w.context) || {};
  const parts = WORKFLOW_CONTEXT_LEVELS.filter(k => ctx[k]).map(k => workflowContextLabel(data, k, ctx)).filter(Boolean);
  return parts.length ? parts.join(' / ') : 'Company-wide';
};
// A stored value as it reads on the record (stage and pipeline names, user names, numbers with separators).
const recordValueText = (data, deal, prop, v) => {
  if(v === undefined || v === null || String(v).trim() === '') return '';
  if(prop.type === 'Pipeline stage') return stageLabelOf(data, deal.pipeline, v);
  if(prop.type === 'Pipeline') return ((pipelineById2(data, v) || {}).label) || v;
  if(prop.type === 'User') return userName(data, v) || userLabel(v);
  if(prop.type === 'Number') return Number(v).toLocaleString('en-US');
  return String(v);
};
// A condition's turned-around operator: Greater than → ≤, Is → is not, Is after → is on or before, …
const NEGATED_OPS = {
  number:{equals:'≠', notEquals:'=', gt:'≤', lt:'≥', isEmpty:'is not empty', isNotEmpty:'is empty'},
  count:{equals:'≠', gt:'≤', lt:'≥', gte:'<'},
  date:{gt:'is on or before', lt:'is on or after', isEmpty:'is not empty', isNotEmpty:'is empty'},
  text:{equals:'is not', notEquals:'is', contains:'doesn’t contain', notContains:'contains', isEmpty:'is not empty', isNotEmpty:'is empty'},
  select:{equals:'is not', notEquals:'is', isEmpty:'is not empty', isNotEmpty:'is empty'},
  choice:{equals:'is not', notEquals:'is'},
};
const unitWord = (n, unit) => `${n} ${String(unit || 'Days').toLowerCase().replace(/s$/, '')}${Number(n) === 1 ? '' : 's'}`;
// `attempt`: the deal tried to enter the stage and was kept out (Block Entry).
function triggerExpectation(data, v, deal, acts, attempt){
  const c = v.triggerConfig || {}, now = Date.now();
  const stage = workflowStage(v), stageName = stage ? stageLabelOf(data, workflowPipeline(v), stage) : '';
  if(v.trigger === 'propertyUpdate'){
    const f = conditionFields(data, v).find(x => x.key === `prop:${c.property}`);
    const prop = objectProperties(data, recordObjectOf(deal.id)).find(x => x.key === c.property);
    if(!f || !prop) return null;
    const L = sentence(f.label), l = f.label.toLowerCase();
    const changedAt = (deal.changedAt || {})[c.property] || 0;
    const days = (since) => Math.max(0, Math.floor((now - since) / WF_DAY));
    if(c.when === 'lifecycle') return c.op === 'notChanged' ? {expected:`Change ${l} at some point`, current:`${L} has never been changed`} : {expected:'—', current:`${L} is changed`};
    if(c.op === 'notChanged') return c.inStage
      ? {expected:`Change ${l} in this stage`, current:`${L} is not changed yet`}
      : {expected:`Change ${l} within ${unitWord(c.changeAmount, c.changeUnit)}`, current:`${L} not changed for ${unitWord(days(Math.max(changedAt, contextEnteredAt(v, deal))), 'Days')}`};
    if(c.op === 'changed') return c.inStage
      ? {expected:`${L} stays unchanged in this stage`, current:`${L} is changed`}
      : {expected:`${L} not changed within ${unitWord(c.changeAmount, c.changeUnit)}`, current:`${L} is changed`};
    const op = (NEGATED_OPS[f.kind] || {})[c.op];
    const actual = recordValueText(data, deal, prop, deal[c.property]);
    const shown = f.options && f.options.length ? ((f.options.find(o => o.value === c.value) || {}).label || c.value)
      : f.kind === 'number' && c.value !== '' ? Number(c.value).toLocaleString('en-US')
      : f.kind === 'date' && c.value ? new Date(`${c.value}T00:00`).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:LOCAL_TZ}) : c.value;
    const opDef = fieldOperatorOf(f, c.op) || {};
    return {expected: op ? `${L} ${op}${opDef.noValue ? '' : ` ${shown}`}` : '',
      current: actual ? `${L} ${['number', 'count'].includes(f.kind) ? '=' : 'is'} ${actual}` : `${L} is empty`};
  }
  if(v.trigger === 'stayAtStage'){
    const unitMs = WF_UNIT_MS[c.unit] || WF_DAY;
    const inStage = deal.stage === stage && deal.stageEnteredAt ? Math.floor((now - deal.stageEnteredAt) / unitMs) : 0;
    return {expected:`Stay at stage < ${unitWord(c.amount, c.unit)}`, current:`Stay at stage = ${unitWord(inStage, c.unit)}`};
  }
  if(v.trigger === 'stageEntryForward' || v.trigger === 'stageEntryBackward'){
    const dir = v.trigger === 'stageEntryForward' ? 'forward' : 'backward';
    return {expected:`Not entering “${stageName}” moving ${dir}`, current:`${attempt ? 'Tried to enter' : 'Entered'} “${stageName}” moving ${dir}`};
  }
  if(v.trigger === 'stageExit') return {expected:`Stay in “${stageName}”`, current:`Left “${stageName}”`};
  if(v.trigger === 'recordCreated') return {expected:'—', current:'Record created'};
  if(v.trigger === 'recordDuplicated') return {expected:'—', current:`Record is a ${duplicateStatusOf(deal) || duplicateTypesOf(c).join(' or ') || 'duplicate'}`};
  if(v.trigger === 'associatedRecord'){
    const x = objectName(data, c.associatedObject || '').replace(/s$/, ''), when = whenPhrase(c, v.context) || '';
    if(c.assocParam === 'notCreated') return {expected:`Associated ${x} created ${when}`, current:`No associated ${x}`};
    if(c.assocParam === 'notChanged') return {expected:`Associated ${x} changed ${when}`, current:`Associated ${x} not changed`};
    return {expected:'—', current:`Associated ${x} ${c.assocParam === 'changed' ? 'changed' : 'created'}`};
  }
  if(v.trigger === 'recordUpdated') return {expected:'—', current:'Record updated'};
  const p = activityTriggerProperty(v.trigger, c.activityProperty);
  if(p){
    if(p.template){
      const tpl = emailTemplatesOf(data).find(t => t.id === c.template) || {};
      return {expected:`Email “${tpl.name || 'template'}” not ${p.template}`, current:`Email “${tpl.name || 'template'}” ${p.template}`};
    }
    // Each one (Meeting Scheduled, Task Created, Note Added): the event itself, not a count.
    if(!p.counts) return {expected:'—', current:p.label};
    const n = countedOf(p, deal, acts).length, noun = `Number of ${p.noun}`.toLowerCase();
    const N = sentence(noun);
    if(c.repeat && !countConditionComplete(c)) return {expected:`No new ${p.noun.toLowerCase()}`, current:`${N} = ${n}`};
    const op = NEGATED_OPS.count[c.op];
    return {expected: op ? `${N} ${op} ${Number(c.value)}` : '', current:`${N} = ${n}`};
  }
  return null;
}
/* ── Evaluation trace ── how a workflow evaluated a record when it ran, kept on the run (and its
   events) so a card explains what happened then, not what's true now: the context; each trigger
   with the value it was checked against (`param`), its result (`status`: 'true' | 'false' |
   'earlier' — All: counted when it fired, not true any more) and what a person could change about
   it (`remedies`); how they combine (`match`: 'all' AND / 'any' OR); the stage move involved.
   Trigger kinds that are events (a stage entry, an email sent) are true when they fired. */
const ACTIVITY_REMEDIES = {
  callEvents:{'*':['call', 'callTask', 'email']},
  emailEvents:{sentEmails:['email', 'emailTask']},
  meetingEvents:{scheduledMeetings:['meeting'], completedMeetings:['meeting']},
  taskEvents:{createdTasks:['task'], completedTasks:['completeTask']},
  noteEvents:{notes:['note']},
};
function traceCondition(data, v, deal, acts, counted, move){
  const t = workflowTrigger(v.trigger) || {label:v.trigger, icon:'workflows'};
  const c = v.triggerConfig || {}, now = Date.now();
  const stageName = (id) => stageLabelOf(data, (move && move.pipeline) || workflowPipeline(v) || deal.pipeline, id);
  let param = null, holds = null, remedies = [];
  if(v.trigger === 'propertyUpdate' && scopeOf(c) !== 'record'){
    const sf = (scopeFields(data, scopeOf(c)) || []).find(x => x.key === `prop:${c.property}`);
    if(sf){
      if(isChangeOp(c.op)){
        param = {key:`changed:${scopedPropertyKey(c)}`, label:`${sf.label} last changed`, value:'—'};
      } else {
        const val = sf.many ? sf.many({data, deal}).join(', ') : String(sf.get({data, deal}) ?? '');
        param = {key:`prop:${scopedPropertyKey(c)}`, label:sf.label, value:val || 'Empty'};
        holds = triggerConditionHolds(data, v, deal);
      }
    }
  } else if(v.trigger === 'propertyUpdate'){
    const prop = objectProperties(data, recordObjectOf(deal.id)).find(x => x.key === c.property);
    if(prop){
      if(isChangeOp(c.op)){
        const at = (deal.changedAt || {})[c.property] || 0;
        param = {key:`changed:${prop.key}`, label:`${prop.label} last changed`, value: at ? fmtWhen(at) : 'never'};
        const since = deal.stageEnteredAt || 0, ms = wfDurationMs(changeDuration(c)), life = c.when === 'lifecycle';
        holds = c.op === 'notChanged' ? (life ? !at : c.inStage ? at < since : now - Math.max(at, contextEnteredAt(v, deal)) >= ms)
          : (life ? at > 0 : c.inStage ? at >= since && at > 0 : at > 0 && now - at <= ms);
      } else {
        param = {key:`prop:${prop.key}`, label:prop.label, value:recordValueText(data, deal, prop, deal[prop.key]) || 'Empty'};
        holds = triggerConditionHolds(data, v, deal);
      }
      if(!prop.auto && !['Pipeline', 'Pipeline stage'].includes(prop.type)) remedies = [{kind:'property', property:prop.key, label:prop.label, confirmable:isChangeOp(c.op)}];
    }
  } else if(v.trigger === 'stayAtStage'){
    const stage = workflowStage(v), inIt = deal.stage === stage && !!deal.stageEnteredAt;
    const n = inIt ? Math.floor((now - deal.stageEnteredAt) / (WF_UNIT_MS[c.unit] || WF_DAY)) : 0;
    param = {key:`stay:${stage}`, label:`Time in \u201c${stageName(stage)}\u201d`, value: inIt ? unitWord(n, c.unit) : 'Not in this stage'};
    holds = inIt && now - deal.stageEnteredAt >= wfDurationMs(c);
    remedies = [{kind:'stage'}];
  } else if(v.trigger === 'associatedRecord' && c.associatedObject){
    const x = objectName(data, c.associatedObject).replace(/s$/, ''), linked = associatedRecordsOf(deal, c.associatedObject, WF_LIVE.records || []);
    param = {key:`assoc:${c.associatedObject}`, label:`Associated ${x}`, value: linked.length ? linked.map(r => r.name).filter(Boolean).join(', ') || String(linked.length) : 'None'};
    if(c.assocParam === 'notCreated'){
      holds = !linked.length;
      remedies = [{kind:'createAssociated', object:c.associatedObject, label:x}, {kind:'associateExisting', object:c.associatedObject, label:x}];
    } else if(c.assocParam === 'notChanged' && linked.length) remedies = [{kind:'openAssociated', object:c.associatedObject, label:x, recordId:linked[0].id}];
  } else if(['stageEntryForward', 'stageEntryBackward', 'stageExit'].includes(v.trigger)){
    if(move && move.to) param = {key:'move', label: move.attempt ? 'Tried to move' : 'Stage move', value: move.from ? `${stageName(move.from)} \u2192 ${stageName(move.to)}` : stageName(move.to)};
  } else {
    const p = activityTriggerProperty(v.trigger, c.activityProperty);
    if(p && p.template){
      const tpl = emailTemplatesOf(data).find(x => x.id === c.template) || {};
      const done = (acts || []).some(a => a.type === 'email' && a.templateId === c.template && (p.template === 'sent' ? a.status !== 'scheduled' : a.status === 'scheduled'));
      param = {key:`email:${c.template}:${p.template}`, label:`Email \u201c${tpl.name || 'template'}\u201d`, value: done ? sentence(p.template) : `Not ${p.template}`};
    } else if(p && p.counts){
      const n = countedOf(p, deal, acts).length;
      param = {key:`count:${v.trigger}:${c.activityProperty}`, label:`Number of ${p.noun}`, value:String(n)};
      if(!c.repeat){
        holds = countMeets(c, n);
        // Adding an activity changes a count that's below (or equal to) its threshold; one above it can't be undone.
        if(c.op !== 'gt'){ const r = ACTIVITY_REMEDIES[v.trigger] || {}; remedies = (r[c.activityProperty] || r['*'] || []).map(kind => ({kind})); }
      }
    }
  }
  const fired = counted.includes(v.triggerId);
  const status = holds === null ? (fired ? 'true' : 'false') : holds ? 'true' : fired ? 'earlier' : 'false';
  return {id:v.triggerId, trigger:v.trigger, title:triggerLabelOf(v), icon:t.icon, summary:triggerSummary(data, v), param, status, evaluated:holds !== null, remedies};
}
function evaluationTrace(data, w, deal, acts, counted, move){
  if(!w || !deal) return null;
  const conditions = workflowTriggerViews(w).map(v => traceCondition(data, v, deal, acts, counted || [], move));
  const params = [];
  conditions.forEach(c => { if(c.param && !params.some(x => x.key === c.param.key)) params.push(c.param); });
  const met = (c) => c.status !== 'false';
  return {at:Date.now(), match: triggersMatchAll(w) ? 'all' : 'any', context:contextPathOf(data, w.context), conditions, params, move:move || null,
    result: triggersMatchAll(w) ? conditions.every(met) : conditions.some(met)};
}
function workflowExpectations(data, w, deal, acts, attempt){
  if(!w || !deal) return null;
  const rows = workflowTriggerViews(w).map(v => triggerExpectation(data, v, deal, acts, attempt)).filter(Boolean);
  if(!rows.length) return null;
  return {expected:rows.map(r => r.expected).filter(Boolean), current:rows.map(r => r.current).filter(Boolean), join: triggersMatchAll(w) ? 'Or' : 'And'};
}
/* Who made a workflow (its `createdBy`: a name or an id), as a user; none known — no limit. */
const authorOfWorkflow = (data, w) => { const by = w && w.createdBy; if(!by || by === 'System') return null;
  return ((data && data.users) || []).find(u => u.id === by || u.name === by) || null; };
/* May the acting user (accessAs: the workflow's author) do this automatic action on the record themselves? */
const authorMay = (action, deal, c, data) => {
  const object = recordObjectOf(deal.id), rec = object === 'contacts' ? {...deal, id:Number(deal.id)} : deal;
  const propOf = (k) => (objectProperties(data || {}, object) || []).find(x => x.key === k) || {key:k};
  switch(action.type){
    case 'setPropertyValue': case 'clearProperty': return ((c.properties || []).filter(e => e.property)).every(e => fieldEditCan(object, rec, propOf(e.property)));
    case 'moveStageForward': case 'moveStageBackward': case 'moveToStage': return stageMoveCan(object, rec, c.pipeline || deal.pipeline);
    case 'moveToPipeline': return pipelineMoveCan(object, rec);
    case 'assignOwner': return ownerChangeCan(object, rec);
    case 'deleteRecord': return canDeleteRecord(deal);
    case 'mergeRecord': return recordCan(object, rec, 'merge');
    case 'createAssociatedObject': return associatedCreateCan(object, rec);
    case 'updateAssociatedRecord': case 'promptClearProperty': case 'promptUpdateProperty': case 'exitEmailSequence': return recordEditable(object, rec);
    case 'createTask': return canAdd(object, rec, 'task');
    case 'addNote': return canAdd(object, rec, 'note');
    case 'scheduleEmail': case 'createEmailActivity': return canAdd(object, rec, 'email');
    case 'scheduleMeeting': case 'createMeeting': return canAdd(object, rec, 'Schedule Meeting');
    case 'addCallLog': return canAdd(object, rec, 'Log Call');
    default: return true;   // Notify, Block Entry, Classify …: no change of the record by its author
  }
};
/* Deleting a record: the signed-in user's Delete permission on its Object, as its page checks it. */
const canDeleteRecord = (rec) => {
  if(!rec || !ACCESS.user || !ACCESS.perms) return true;
  const object = recordObjectOf(rec.id), p = ACCESS.perms[object];
  return !!(p && p.enabled && permissionCovers(p.delete, object, object === 'contacts' ? {...rec, id:Number(rec.id)} : rec));
};
/* A workflow's prompt (a violation's required action, a proposed owner, Edit <property>, Move to
   <stage> …) is done only by someone whose OWN permissions allow that change (2026-12-01, decision 4 —
   as Delete Record always was). → '' when they may, else why not. `data`: the branch's settings. */
const promptBlockReason = (p, deal, data) => {
  if(!p || !deal || !ACCESS.user || !ACCESS.perms) return '';
  const object = recordObjectOf(deal.id), rec = object === 'contacts' ? {...deal, id:Number(deal.id)} : deal;
  const propOf = (k) => (objectProperties(data || ACCESS.data || {}, object) || []).find(x => x.key === k) || {key:k};
  const no = "You don't have permission to do this";
  switch(p.kind){
    case 'setProperty': case 'promptUpdateProperty': return (((p.payload || {}).entries) || []).every(e => fieldEditCan(object, rec, propOf(e.property))) ? '' : no;
    case 'clearProperty': return (((p.payload || {}).keys) || []).every(k => fieldEditCan(object, rec, propOf(k))) ? '' : no;
    case 'assignOwner': return ownerChangeCan(object, rec) ? '' : no;
    case 'moveStage': { const pipe = (p.payload || {}).pipeline || deal.pipeline;
      return stageMoveCan(object, rec, pipe) && (pipe === deal.pipeline || pipelineMoveCan(object, rec)) ? '' : no; }
    case 'sendEmail': return canAdd(object, rec, 'email') ? '' : no;
    case 'addNote': return canAdd(object, rec, 'note') ? '' : no;
    case 'createTask': return canAdd(object, rec, 'task') ? '' : no;
    case 'scheduleMeeting': case 'logMeeting': return canAdd(object, rec, 'Schedule Meeting') ? '' : no;
    case 'logCall': return canAdd(object, rec, 'Log Call') ? '' : no;
    case 'initiateCall': return canAdd(object, rec, 'call') ? '' : no;
    case 'deleteRecord': return canDeleteRecord(deal) ? '' : no;
    case 'createRecord': { const o = (p.payload || {}).object;
      return ['contacts', 'deals', 'customers'].includes(o) ? (associatedCreateCan(object, rec) ? '' : no) : recordCreateCan(o) ? '' : no; }
    default: return '';
  }
};
/* ── Prompts ── */
const pendingPrompts = (ctx, match) => ctx ? ctx.state.prompts.filter(p => p.status === 'pending' && match(p)) : [];
const PROMPT_ICON = {blockEntry:'lock', setProperty:'edit', clearProperty:'close', moveStage:'forward', addNote:'notepad', scheduleMeeting:'calendar', createRecord:'cube', createTask:'tasks', sendEmail:'envelope',
  logMeeting:'calendar', logCall:'call', initiateCall:'call', deleteRecord:'trash', assignOwner:'userSwitch'};

/* Violations (Required actions) are red. */
const VIOLATION_TONE = {color:T.red, bg:'#FEF3F2', border:'#FDA29B'};
// Violations in Violation Mode: the deals' pending Required prompts.
// Open violations: Required prompts still pending (one whose stage the record left is Not applicable).
const openViolations = (ctx, match) => ctx ? ctx.state.prompts.filter(p => p.required && p.status === 'pending' && match(p)) : [];
/* An Object's violations — on its records in `pipelines` when given (the pipelines in view). */
const dealViolations = (ctx, object = 'deals', pipelines) => openViolations(ctx, p => recordObjectOf(p.dealId) === object && recordSeen(object, p.dealId)   // only on records the person may view (2026-12-25)
  && ctx.deals.some(d => d.id === p.dealId && (!pipelines || pipelines.includes(d.pipeline))));
/* The enabled workflows that apply to an Object's records in `pipelines` (the pipelines in view):
   in that Object (or company-wide), with a trigger, and in one of those pipelines — or in none
   (then every pipeline of the Object). Objects workflows don't run on have none. */
const applicableWorkflows = (data, object, pipelines) => !WORKFLOW_OBJECTS.includes(object) ? []
  : (data.workflows || []).map(normalizeWorkflow).filter(w => w.active !== false && workflowAllTriggerViews(w).length
    && (!w.context.object || w.context.object === object) && (!w.context.pipeline || (pipelines || []).includes(w.context.pipeline)));
/* A Workflow Violation names its workflow as it's called now (it keeps the name it had when raised
   if the workflow is gone), and the requirement it violates: its conditions as they held then
   (the run's reasons — e.g. "Close Date is not changed in this stage"). */
/* The branch (IF / ELSE IF) a violation, prompt or run came from — its own triggers and actions
   (`ifBranchId` on it, else the branch holding its action, else the IF). */
const wfBranchOf = (data, x) => { const raw = x && ((data && data.workflows) || []).find(w => w.id === x.workflowId);
  if(!raw) return null;
  const id = x.ifBranchId || (x.actionId && (workflowBranchOfAction(raw, x.actionId) || {}).ifBranchId);
  return workflowIfBranch(raw, id); };
const violationRule = (data, p) => { const raw = data && (data.workflows || []).find(x => x.id === p.workflowId), w = raw && normalizeWorkflow(raw); const base = (w && (w.name || workflowTitle(data, w))) || p.rule; return base && p.ifBranch ? `${base} · ${p.ifBranch}` : base; };
/* A violation in one line, from its workflow: the condition that was violated (a property's value,
   a property not updated, a count), else what's required and where — "Expected Close Date was not
   updated at this stage.", "A customer must be created at the Payment Made stage." */
function violationExplanation(data, p){
  const w = wfBranchOf(data, p);
  const object = recordObjectOf(p.dealId), single = (o) => objectName(data, o).replace(/s$/, '');
  const stage = p.stage ? stageLabelOf(data, p.pipeline, p.stage) : '', at = stage ? ` at the ${stage} stage` : '';
  const sentence = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.') : '';
  const propLabel = (scope, key) => scope === 'record' ? ((objectProperties(data, object).find(x => x.key === key) || {}).label || key)
    : (((scopeFields(data, scope) || []).find(x => x.key === `prop:${key}`)) || {}).label || key;
  if(w){
    const views = workflowTriggerViews(w), texts = (p.reasons || []).map(r => r.text);
    const fired = views.filter(v => texts.includes(triggerSummary(data, v)));
    const isCondition = (v) => (v.trigger === 'propertyUpdate' && !!(v.triggerConfig || {}).property)
      || !!(activityTriggerProperty(v.trigger, (v.triggerConfig || {}).activityProperty) || {}).counts;
    const assoc = (fired.length ? fired : views).find(v => v.trigger === 'associatedRecord' && ['notCreated', 'notChanged'].includes((v.triggerConfig || {}).assocParam));
    if(assoc){
      const c = assoc.triggerConfig, x = single(c.associatedObject || 'records').toLowerCase(), w = conditionWhen(c);
      if(w === 'lifecycle') return sentence(c.assocParam === 'notCreated' ? `No ${x} has been created yet` : `The associated ${x} has never been updated`);
      const when = w === 'stage' ? 'at this stage' : `within ${unitWord(c.changeAmount, c.changeUnit)}`;
      return sentence(c.assocParam === 'notCreated' ? `No ${x} was created ${when}` : `The associated ${x} was not updated ${when}`);
    }
    const cond = (fired.length ? fired : views).find(isCondition);
    if(cond){
      const c = cond.triggerConfig || {};
      if(cond.trigger === 'propertyUpdate' && (c.op === 'notChanged' || c.op === 'changed')){
        const label = propLabel(scopeOf(c), c.property);
        if(conditionWhen(c) === 'lifecycle') return sentence(c.op === 'notChanged' ? `${label} has never been updated` : `${label} was changed`);
        const when = conditionWhen(c) === 'stage' ? 'at this stage' : `within ${unitWord(c.changeAmount, c.changeUnit)}`;
        return sentence(`${label} was ${c.op === 'notChanged' ? 'not updated' : 'changed'} ${when}`);
      }
      const t = triggerSummary(data, cond);
      if(t) return sentence(t);
    }
  }
  const pay = p.payload || {}, labels = (keys) => keys.map(k => propLabel('record', k)).join(', ');
  const required = {
    createRecord: () => `A ${single(pay.object || 'records').toLowerCase()} must be created${at}`,
    setProperty: () => `${labels((pay.entries || []).map(e => e.property)) || 'Properties'} must be updated${at}`,
    clearProperty: () => `${labels(pay.keys || []) || 'Properties'} must be cleared${at}`,
    moveStage: () => `The ${single(object).toLowerCase()} must be moved to ${stageLabelOf(data, pay.pipeline || p.pipeline, pay.stage) || 'the next stage'}`,
    createTask: () => `${(pay.tasks || []).length > 1 ? 'Tasks' : 'A task'} must be created${at}`,
    addNote: () => `A note must be added${at}`,
    sendEmail: () => `${(pay.emails || []).length > 1 ? 'Emails' : 'An email'} must be sent${at}`,
    scheduleMeeting: () => `A meeting must be scheduled${at}`,
    logMeeting: () => `A meeting must be logged${at}`,
    logCall: () => `A call must be logged${at}`,
    initiateCall: () => `A call must be made${at}`,
    deleteRecord: () => `The ${single(object).toLowerCase()} must be deleted`,
    assignOwner: () => `The ${single(object).toLowerCase()} must be assigned to ${userName(data, pay.to) || 'its owner'}`,
    blockEntry: () => `Its values must change to stay${at.replace(' at the', ' in the')}`,
  }[p.kind];
  return sentence(required ? required() : p.title);
}
/* ── Violations on the record ── a record's open violations stay in sight on the record itself
   (its side panel and full page), not only in the Violations panel:
     its required actions at the top of the record (ViolationNotice) — each open violation as a
       red pill that does it, the rest under "+N"; under them the record's automations, one line
       with Revert (AutomationNotice);
     a red mark (ViolationMark) beside each place it asks for: the property to update (its row in
       the record's properties), the tab where it's resolved (Tasks, Calls, Email, Meetings, Notes,
       Customer Profile, an associated record's tab, Accounting) and, for accounting, the
       installment it's about — beside its status (e.g. Unpaid).
   Where (violationTargets): what's required — properties to set or clear, the stage, an activity,
   a record — or, for a violation of a condition, the condition that fired (a property, an
   accounting field, an activity count, an associated record). */
const VIOLATION_TABS = {createTask:'tasks', addNote:'notes', sendEmail:'email', scheduleMeeting:'meetings', logMeeting:'meetings', logCall:'calls', initiateCall:'calls'};
const VIOLATION_OWN_TARGET = ['setProperty', 'clearProperty', 'moveStage', 'createRecord', ...Object.keys(VIOLATION_TABS)];
const activityTabOf = (key) => /email/i.test(key) ? 'email' : /call/i.test(key) ? 'calls' : /meeting/i.test(key) ? 'meetings' : /task/i.test(key) ? 'tasks' : /note/i.test(key) ? 'notes' : null;
function violationTargets(data, p){
  const props = new Set(), tabs = new Set(), accounting = new Set();
  const pay = p.payload || {};
  if(p.kind === 'setProperty') (pay.entries || []).forEach(e => e.property && props.add(e.property));
  if(p.kind === 'clearProperty') (pay.keys || []).forEach(k => props.add(k));
  if(p.kind === 'moveStage') props.add('stage');
  if(p.kind === 'createRecord' && pay.object) tabs.add(pay.object);
  if(VIOLATION_TABS[p.kind]) tabs.add(VIOLATION_TABS[p.kind]);
  // Nothing required of its own (a condition violated, a blocked entry): the condition that fired.
  const w = !VIOLATION_OWN_TARGET.includes(p.kind) ? wfBranchOf(data, p) : null;
  if(w){
    const views = workflowTriggerViews(w), texts = (p.reasons || []).map(r => r.text);
    const fired = views.filter(v => texts.includes(triggerSummary(data, v)));
    (fired.length ? fired : views).forEach(v => {
      const c = v.triggerConfig || {};
      if(v.trigger === 'propertyUpdate' && c.property){
        const scope = scopeOf(c);
        if(scope === 'record') props.add(c.property);
        else if(scope === 'accounting'){ accounting.add(c.property); props.add(`acc:${c.property}`); tabs.add('accounting'); }
        else if(scope === 'profile') tabs.add('profile');
      } else if(v.trigger === 'associatedRecord' && c.associatedObject) tabs.add(c.associatedObject);
      else if(ACTIVITY_TRIGGER_TYPES[v.trigger]){ const t = activityTabOf(v.trigger); if(t) tabs.add(t); }
    });
  }
  return {props:[...props], tabs:[...tabs], accounting:[...accounting]};
}
// The installments an accounting field points at, across the record's Payment Plans (frozen ones left out).
function violationInstallments(list, key){
  if(!list || !list.length) return [];
  const live = liveInstallments(list);
  // The first installment, or the balance that still carries part of it.
  if(key === 'firstInstallmentStatus'){ const terms = termsInOrder(list.filter(x => !x.frozen))[0], i = terms && (terms.installments || []).find(x => !x.parentId); return i ? [balanceEndOf(terms, i).id] : []; }
  if(key === 'nextInstallmentStatus' || key === 'nextInstallmentDueDate'){ const n = nextInstallment(list); return n ? [n.i.id] : []; }
  if(key === 'lastInstallmentDueDate'){ const l = live.slice(-1)[0]; return l ? [l.i.id] : []; }
  if(key === 'allInstallmentStatuses') return live.filter(({s, i}) => installmentState(s, i).status !== 'paid').map(({i}) => i.id);
  return [];
}
const RecordViolationsCtx = React.createContext(null);
const EMPTY_RECORD_VIOLATIONS = {list:[], props:{}, tabs:{}, installments:{}};
// The open violations of one record, and where each points (props / tabs / installments → their lines).
function RecordViolationsProvider({record, children}){
  const ctx = useWorkflowEngineCtx(), hub = useRecordHub();
  const id = record && record.id;
  const list = ctx && id != null ? openViolations(ctx, p => String(p.dealId) === String(id)) : [];
  const value = React.useMemo(() => {
    if(!list.length) return EMPTY_RECORD_VIOLATIONS;
    const object = recordObjectOf(id);
    const terms = hub ? recordPlansOf(hub.accounting, object, record, hub.records) : [];   // its own and those shared with it
    const out = {list, object, props:{}, tabs:{}, installments:{}};
    const add = (map, k, line) => { (map[k] = map[k] || []).includes(line) || map[k].push(line); };
    list.forEach(p => {
      const line = violationExplanation(ctx.data, p), t = violationTargets(ctx.data, p);
      t.props.forEach(k => add(out.props, k, line));
      t.tabs.forEach(k => add(out.tabs, k, line));
      t.accounting.forEach(k => violationInstallments(terms, k).forEach(i => add(out.installments, i, line)));
    });
    return out;
  }, [list.map(p => p.id).join('|'), id, hub && hub.accounting, ctx && ctx.data]);
  return <RecordViolationsCtx.Provider value={value}>{children}</RecordViolationsCtx.Provider>;
}
const useRecordViolations = () => React.useContext(RecordViolationsCtx) || EMPTY_RECORD_VIOLATIONS;
const VIOLATION_RED = '#D92D20';
/* The red mark beside what needs attention: a property (`prop`), a tab (`tab`) or an installment
   (`inst`); its violations on hover. Nothing when there's none. */
function ViolationMark({prop, tab, inst}){
  const v = useRecordViolations();
  const lines = prop != null ? v.props[prop] : tab != null ? v.tabs[tab] : v.installments[inst];
  if(!lines || !lines.length) return null;
  return <span title={lines.join('\n')} aria-label={`Needs attention: ${lines.join(' ')}`}
    style={{width:7, height:7, borderRadius:9999, background:VIOLATION_RED, flexShrink:0, display:'inline-block', boxShadow:'0 0 0 2px #FEE4E2'}}/>;
}
/* The record's required actions (Track Violations), a card of its own under the record's card, on its
   side panel and full page (2026-12-25, Mohsin: "much cleaner, proper card"; they were red pills above
   it): "Action Required" and how many, then a row each — the action's own name (Update Deal Type value,
   Create a task, Move to CCL Sent, Assign to …) and why; the row does it. Three show; the rest under
   "Show <n> More". A record kept in a blocked stage: Edit <the property that blocks it>, else its card
   in the panel. */
function ViolationNotice(){
  const v = useRecordViolations(), ctx = useWorkflowEngineCtx();
  const [more, setMore] = React.useState(false);
  const [editing, setEditing] = React.useState(null);   // {deal, prop, violation}: Edit <property>
  if(!v.list.length || !ctx) return null;
  const items = v.list.map(p => {
    const deal = ctx.deals.find(d => d.id === p.dealId), editProp = p.kind === 'blockEntry' && deal ? violationEditProperty(ctx.data, p) : null;
    const run = p.kind === 'blockEntry' ? (editProp ? () => setEditing({deal, prop:editProp, violation:p}) : () => ctx.openViolation(v.object, p.id))
      : p.kind === 'initiateCall' ? () => startViolationCall(ctx, p) : PROMPT_NEEDS_INPUT.includes(p.kind) ? () => ctx.openPrompt(p.id, {direct:true}) : () => ctx.api.completePrompt(p.id, {});
    // Not theirs to do (decision 4): shown, but it does nothing and says why.
    const blocked = p.kind === 'blockEntry' ? (editProp && deal && !fieldEditCan(recordObjectOf(deal.id), recordObjectOf(deal.id) === 'contacts' ? {...deal, id:Number(deal.id)} : deal, editProp) ? "You don't have permission to do this" : '') : promptBlockReason(p, deal, ctx.data);
    return {p, run: blocked ? () => {} : run, blocked, label: p.kind !== 'blockEntry' ? p.title : editProp ? `Edit ${editProp.label}` : 'Change Values',
      why: violationExplanation(ctx.data, p)};
  });
  const shown = more ? items : items.slice(0, 3), rest = items.length - shown.length;
  return (
    <section role="alert" aria-label="Action Required" style={{border:`1px solid ${T.attioLine}`, borderRadius:14, background:'#fff', overflow:'hidden', marginTop:-8}}>
      <div style={{display:'flex', alignItems:'center', gap:8, padding:'12px 14px 6px'}}>
        <span style={{fontSize:13, fontWeight:600, color:T.attioText}}>Action Required</span>
        <span style={{minWidth:18, height:18, padding:'0 5px', borderRadius:9999, background:'#FEF3F2', color:VIOLATION_RED, fontSize:11.5, fontWeight:600, display:'inline-flex', alignItems:'center', justifyContent:'center', fontVariantNumeric:'tabular-nums'}}>{items.length}</span>
      </div>
      <div style={{padding:'0 6px 6px'}}>
        {shown.map(it => (
          <button key={it.p.id} type="button" data-tip={it.blocked || undefined} onClick={it.run} aria-disabled={it.blocked ? 'true' : undefined}
            style={{display:'flex', alignItems:'center', gap:10, width:'100%', padding:'8px 8px', border:'none', borderRadius:10, background:'transparent', textAlign:'left', fontFamily:'inherit', cursor: it.blocked ? 'not-allowed' : 'pointer', opacity: it.blocked ? .55 : 1}}>
            <span style={{width:32, height:32, borderRadius:10, background:'#FEF3F2', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center'}}><Icon name={PROMPT_ICON[it.p.kind] || 'warningCircle'} size={15} color={VIOLATION_RED}/></span>
            <span style={{flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:2}}>
              <span style={{fontSize:13, fontWeight:500, color:T.attioText, lineHeight:'18px', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{it.label}</span>
              <span style={{fontSize:12, color:T.attioMuted, lineHeight:'16px', display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden'}}>{it.why}</span>
            </span>
            <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{transform:'rotate(-90deg)', flexShrink:0}}/>
          </button>
        ))}
        {rest > 0 && <button type="button" className={LINK_CLASS} onClick={()=>setMore(true)} style={{border:'none', background:'transparent', padding:0, margin:'4px 8px 8px', fontSize:12.5, fontWeight:500, color:T.attioText, fontFamily:'inherit', cursor:'pointer'}}>Show {rest} More</button>}
      </div>
      {editing && <EditPropertyModal deal={editing.deal} prop={editing.prop} violation={editing.violation} onClose={()=>setEditing(null)}/>}
    </section>
  );
}
/* The record's automations, under its required actions: one line — the workflow and what it did —
   with Revert (the Workflows · Revert permission; only where something can still be undone) and a
   close button; it stays until it's reverted or hidden (decided 2026-11-15). The latest shows; the
   others under +N, each with its own Revert. Only what a workflow did on its own: a step a person
   completed (a violation) isn't one. */
const automationSteps = (r) => (r.steps || []).filter(st => st.status === 'done' && !st.promptIds && (st.effects || []).length);
const recordAutomations = (ctx, recordId) => !ctx || recordId == null ? [] : ctx.state.runs.filter(r => String(r.dealId) === String(recordId) && !r.reverted && !r.noticeHidden && automationSteps(r).length)
  .sort((a, b) => (b.startedAt || b.createdAt || 0) - (a.startedAt || a.createdAt || 0));
/* Whether a run still has something Revert can undo (2026-12-14, ERP-862 — a workflow's sent email
   showed Revert). `acts` (the engine's activities by record): an activity the workflow added counts
   only while it's there as it was added — an email still scheduled (one sent since, even one the
   workflow scheduled, can't be taken back), a task not completed (revertRun keeps both); without
   `acts`, as it was recorded. A run whose only doing is a sent email has no Revert. */
const effectRevertible = (e, acts) => {
  if(['property', 'record', 'notification', 'activityRemoved', 'merge'].includes(e.kind)) return true;
  if(e.kind !== 'activity') return false;
  if(!acts) return !(e.type === 'email' && e.status !== 'scheduled');
  const a = (acts[e.recordId] || []).find(x => x.id === e.activityId);
  return !!a && (a.type === 'email' ? a.status === 'scheduled' : !(a.type === 'task' && a.status === 'completed'));
};
const automationRevertible = (r, acts) => automationSteps(r).some(st => st.effects.some(e => effectRevertible(e, acts)));
// On the workflow itself (Runs, Versions, Revert Workflow — 2026-12-22): something to undo, or steps still to come.
const runRevertible = (r, acts) => !r.reverted && (automationRevertible(r, acts) || (r.steps || []).some(st => st.status === 'scheduled'));
const automationLine = (data, r) => { const raw = (data.workflows || []).find(x => x.id === r.workflowId), w = raw && normalizeWorkflow(raw);
  return `${(w && (w.name || workflowTitle(data, w))) || 'Workflow'}${r.ifBranch ? ` · ${r.ifBranch}` : ''} · ${automationSteps(r).map(st => st.result).filter(Boolean).join(' · ')}`; };
function AutomationNotice(){
  const ctx = useWorkflowEngineCtx(), open = useRecordAccess(), recordId = open && open.record ? open.record.id : null;
  const [more, setMore] = React.useState(false), [reverting, setReverting] = React.useState(null);   // the run the Revert panel opens on
  const list = recordAutomations(ctx, recordId);
  if(!list.length) return null;
  // Revert, by the workflow's section (Edit Permissions → Workflows, 2026-11-26).
  const may = (r) => workflowCan('revert', workflowById(r.workflowId));
  const revertBtn = (r) => may(r) && automationRevertible(r, ctx.activities) && (
    <button type="button" onClick={(e)=>{ e.stopPropagation(); setMore(false); setReverting(r.id); }} className={LINK_CLASS} style={{flexShrink:0, border:'none', background:'transparent', padding:0, fontSize:12.5, fontWeight:600, color:T.attioText, cursor:'pointer',
      fontFamily:'inherit'}}>Revert</button>
  );
  // Hide takes the line away for everyone: with Revert on that workflow, as Revert (2026-12-01, the audit).
  const hideBtn = (r) => may(r) && (
    <button type="button" title="Hide" aria-label="Hide" onClick={(e)=>{ e.stopPropagation(); ctx.api.hideAutomation(r.id); }}
      style={{flexShrink:0, width:20, height:20, borderRadius:6, border:'none', background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', padding:0}}>
      <Icon name="close" size={11} color={T.gray600}/>
    </button>
  );
  const [first, ...rest] = list, text = (r) => automationLine(ctx.data, r);
  return (
    <div data-automation-notice="" style={{display:'flex', alignItems:'center', gap:8, padding:'10px 10px 10px 14px', marginTop:-8, borderRadius:14, background:'#fff', border:`1px solid ${T.attioLine}`,
      color:T.attioText, fontSize:12.5, minWidth:0}}>
      <Icon name="workflows" size={13} color={T.gray600} style={{flexShrink:0}}/>
      <span title={text(first)} style={{flex:1, minWidth:0, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{text(first)}</span>
      {rest.length > 0 && (
        <span style={{position:'relative', display:'inline-flex', flexShrink:0}} onMouseDown={e=>e.stopPropagation()}>
          <button type="button" aria-expanded={more} aria-haspopup="menu" onClick={()=>setMore(o => !o)}
            style={{border:'none', background:'transparent', padding:0, fontSize:12.5, fontWeight:600, color:T.attioMuted, cursor:'pointer', fontFamily:'inherit'}}>+{rest.length}</button>
          <MenuShell open={more} onClose={()=>setMore(false)} anchorRight width={360}>
            {rest.map(r => (
              <div key={r.id} style={{display:'flex', alignItems:'center', gap:8, padding:'7px 10px', fontSize:12.5, color:T.attioText, minWidth:0}}>
                <span title={text(r)} style={{flex:1, minWidth:0, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{text(r)}</span>
                {revertBtn(r)}{hideBtn(r)}
              </div>
            ))}
          </MenuShell>
        </span>
      )}
      {revertBtn(first)}{hideBtn(first)}
      {reverting && <RevertPanel recordId={recordId} start={[reverting]} onClose={()=>setReverting(null)}/>}
    </div>
  );
}

const ViolationExplanation = ({p}) => {
  const ctx = useWorkflowEngineCtx();
  return ctx ? <div style={{fontSize:13, color:T.attioText, lineHeight:1.45}}>{violationExplanation(ctx.data, p)}</div> : null;
};
/* A record a violation card points to (the Violations panel): highlighted where the page shows it
   — its Board card or table row — and brought into view beside the panel. */
function revealBesidePanel(el){
  el.scrollIntoView({block:'nearest', inline:'nearest'});
  const panel = document.querySelector('[data-violation-panel]');
  if(!panel) return;
  let sc = el.parentElement;
  while(sc && !(sc.scrollWidth > sc.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(sc).overflowX))) sc = sc.parentElement;
  if(!sc) return;
  const r = el.getBoundingClientRect(), edge = panel.getBoundingClientRect().left - 24, start = sc.getBoundingClientRect().left + 24;
  if(r.right > edge) sc.scrollLeft += Math.min(r.right - edge, r.left - start);
}
function useRecordFocus(recordId){
  const ctx = useWorkflowEngineCtx(), f = ctx && ctx.recordFocus;
  const on = !!f && recordId != null && f.id === String(recordId);
  const ref = React.useRef(null);
  React.useEffect(() => { if(on && ref.current) revealBesidePanel(ref.current); }, [on, f && f.nonce]);
  return [on, ref];
}
const RECORD_FOCUS_RING = {border:`1px solid ${VIOLATION_TONE.color}`, boxShadow:`0 0 0 3px ${VIOLATION_TONE.bg}`};
// Resolving one that needs input (a value, a note, a date) opens its modal; the others run as they are.
const PROMPT_NEEDS_INPUT = ['setProperty', 'addNote', 'scheduleMeeting', 'createRecord', 'logMeeting', 'logCall', 'deleteRecord'];
/* Initiate Call: the record's call window opens (the violation ends once the call is made). */
const startViolationCall = (ctx, p) => ctx && ctx.openRecord && ctx.openRecord(p.dealId, {id:'calls', adding:'Call'}, true);

/* ── Workflow event cards (Figma) ── one structure for every workflow-triggered event, now and
   for workflows added later: the record's name; "Workflow Triggered" with the workflow (a left
   line in the event's tone — red: Violation / Automatic Action); its Context; Expected | Current;
   then the event's section — Action Required (Violation) or Resolved (Automatic Action). `ev`: {name, rule, context, exp:{expected, current, join}}. */
const EVENT_TONES = {violation:VIOLATION_TONE, automatic:VIOLATION_TONE};
const eventBtn = (primary) => ({alignSelf:'flex-start', display:'inline-flex', alignItems:'center', gap:8, height:32, padding:'0 14px', borderRadius:8, fontSize:13, fontWeight:500,
  fontFamily:'inherit', cursor:'pointer', whiteSpace:'nowrap', ...(primary ? {border:'none', background:T.black, color:'#fff'} : {border:`1px solid ${T.borderStrong}`, background:'#fff', color:T.attioText})});
// A move a workflow still keeps out (Enforce Rules): locked, not just dimmed.
const eventBtnLocked = {background:'#F5F5F5', color:T.gray400, border:`1px solid ${T.borderStrong}`, cursor:'not-allowed'};
/* A violation's actions (Action Required): Edit <property> as the primary when the workflow watches
   one a person can edit, then the required action (its icon and name); alone, the required action
   is the primary. */
/* A violation whose workflow wants an associated record that isn't there (Is not created): its
   remedies sit beside the workflow's own action — Create … / Associate an existing …; the violation
   resolves once one is linked. */
const violationAssociatedRemedy = (ctx, p) => {
  const w = ctx && wfBranchOf(ctx.data, p), d = ctx && ctx.deals.find(x => x.id === p.dealId);
  const v = w && d && workflowTriggerViews(w).find(x => x.trigger === 'associatedRecord' && x.triggerConfig.assocParam === 'notCreated' && x.triggerConfig.associatedObject);
  return v && !associatedRecordsOf(d, v.triggerConfig.associatedObject, ctx.deals).length ? {deal:d, object:v.triggerConfig.associatedObject} : null;
};
const getWorkflowFrom = (data, id) => { const raw = ((data && data.workflows) || []).find(w => w.id === id); return raw ? normalizeWorkflow(raw) : null; };
/* One required action as a row on a Violation Card's gray action area (2026-12-25): its icon, its
   name and a chevron, white on the gray; the first in black. */
const ViolationActionRow = ({icon, label, onClick, primary}) => (
  <button type="button" className="hof-press" onClick={onClick} style={{display:'flex', alignItems:'center', gap:10, width:'100%', minHeight:36, padding:'0 12px', borderRadius:9, fontSize:13, fontWeight:500, textAlign:'left', fontFamily:'inherit', cursor:'pointer',
    border:`1px solid ${primary ? T.black : T.borderStrong}`, background: primary ? T.black : '#fff', color: primary ? '#fff' : T.attioText}}>
    {icon && <Icon name={icon} size={15} color={primary ? '#fff' : T.attioText} style={{flexShrink:0}}/>}
    <span style={{flex:1, minWidth:0, padding:'8px 0', lineHeight:'18px'}}>{label}</span>
    <Icon name="chevDown" size={T.chevronSize} color={primary ? '#fff' : T.gray600} style={{transform:'rotate(-90deg)', flexShrink:0}}/>
  </button>
);
function AssociatedRemedyButtons({remedy, primary}){
  const ctx = useWorkflowEngineCtx();
  const [linking, setLinking] = React.useState(null);
  const noun = objectName(ctx.data, remedy.object).replace(/s$/, '');
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const form = linking && <span onClick={e=>e.stopPropagation()}><AssociatedRecordForm deal={remedy.deal} object={remedy.object} link={linking === 'link'} onClose={()=>setLinking(null)}/></span>;
  return (<>
    <ViolationActionRow icon="plus" label={`Create ${noun.toLowerCase()}`} primary={primary} onClick={stop(()=>setLinking('create'))}/>
    <ViolationActionRow icon="openRecord" label={`Associate an existing ${noun.toLowerCase()}`} onClick={stop(()=>setLinking('link'))}/>
    {form}
  </>);
}
// As full-width rows: the Violations panel's cards and a violation's modal.
function ViolationActions({p, editProp, onEdit, onResolve}){
  const ctx = useWorkflowEngineCtx();
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const assoc = violationAssociatedRemedy(ctx, p);
  const action = (primary) => <ViolationActionRow icon={PROMPT_ICON[p.kind] || 'forward'} label={p.title} primary={primary} onClick={stop(onResolve)}/>;
  // Change values (a record already in a blocked stage): the edit is the action; it resolves once the block no longer applies.
  const edit = () => <ViolationActionRow icon="edit" label={`Edit ${editProp.label}`} primary onClick={stop(()=>onEdit(editProp))}/>;
  if(p.kind === 'blockEntry' && assoc) return <AssociatedRemedyButtons remedy={assoc} primary/>;
  if(p.kind === 'blockEntry') return editProp ? edit() : <div style={{fontSize:12.5, color:T.attioMuted, lineHeight:1.45}}>Change the values in this workflow’s triggers. It resolves once the block no longer applies, or when the record leaves the stage.</div>;
  if(assoc) return (<><AssociatedRemedyButtons remedy={assoc} primary/>{action(false)}</>);
  return editProp ? (<>
    {edit()}
    {action(false)}
  </>) : action(true);
}
// The card in a modal (Violations, Automatic Actions; cleaned up 2026-12-25, Mohsin: "a bit clutter …
// make sure that we have clean interface") — two columns. Left, what to do: the record (a link — the
// event waits, and comes back when the panel closes), the workflow in the event's tone and what it asks;
// the event's section (Automation, Action Required), its button full width at the bottom (`footer`).
// Right, on a quiet ground, why: how the workflow evaluated the record (WorkflowTrace), an icon that
// replays it (View workflow journey), then the Explain This Workflow button. Each thing is said once.
const EVENT_LEFT_W = 400;
const EventLeftSection = ({title, children}) => (
  <div style={{padding:'0 24px 20px', display:'flex', flexDirection:'column', gap:14}}>
    {title && <div style={{fontSize:13, fontWeight:600, color:T.attioText}}>{title}</div>}
    {children}
  </div>
);
const WorkflowTriggeredLine = ({tone, rule}) => (
  <div data-tip="Workflow Triggered" style={{display:'flex', alignItems:'center', gap:6, fontSize:12.5, color:tone.color, minWidth:0}}>
    <Icon name="workflows" size={13} color={tone.color} style={{flexShrink:0}}/><span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{rule}</span>
  </div>
);
// The record's name as a link to its side panel. `keepEvent`: the modal waits while it's open. `style`: placement in its row.
// `panel`: opens the record's side panel (a Workflow Violation card — Mohsin 2026-12-15), else its full page.
function EventRecordLink({dealId, name, keepEvent, panel, style}){
  const ctx = useWorkflowEngineCtx();
  const [h, setH] = React.useState(false);
  const open = ctx && ctx.openRecord;
  return (
    <button onClick={open ? ()=>open(dealId, null, keepEvent, panel) : undefined} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)} title="Open record" className={LINK_CLASS}
      style={{alignSelf:'flex-start', border:'none', background:'transparent', padding:0, fontFamily:'inherit', fontSize:15, fontWeight:600, textAlign:'left',
        color: h ? T.black : T.attioText, cursor: open ? 'pointer' : 'default', ...style}}>{name}</button>
  );
}
const journeyButton = (onClick) => (
  <button className="hof-press" onClick={onClick} data-tip="View workflow journey" aria-label="View workflow journey" style={{...TOOL_ICON_BUTTON, flexShrink:0}}><Icon name="workflows" size={15} color={T.attioText}/></button>
);
// The action that settles an event, across the bottom of its left column.
const eventFooterBtn = (on) => ({height:36, width:'100%', borderRadius:9, border:'none', fontSize:13, fontWeight:500, fontFamily:'inherit',
  background: on ? T.black : T.headerBg, color: on ? '#fff' : T.gray400, boxShadow: on ? 'none' : `inset 0 0 0 1px ${T.border}`, cursor: on ? 'pointer' : 'default'});
// `sections`: more left-column sections after the event's own, each {key, title, body} (the Automatic Action card's).
// `lead`: under the workflow's name (what a Workflow Violation asks). `footer`: the left column's button. `explain`: under the diagram.
function WorkflowEventModal({title, tone, facts, name, rule, sectionTitle, children, sections, restriction, hidden, onClose, overlays, lead, footer, explain}){
  const [replay, setReplay] = React.useState(0);
  return ReactDOM.createPortal(
    <div style={{position:'fixed', inset:0, zIndex:100, display: hidden ? 'none' : 'flex', alignItems:'center', justifyContent:'center'}} onMouseDown={onClose}>
      <div style={{position:'absolute', inset:0, background:'rgba(16,24,40,.35)'}}/>
      <div onMouseDown={e=>e.stopPropagation()} style={{position:'relative', width:960, maxWidth:'calc(100vw - 32px)', height:580, maxHeight:'calc(100vh - 48px)', display:'flex', flexDirection:'column',
        background:'#fff', borderRadius:12, boxShadow:'0 16px 40px rgba(16,24,40,.2)', overflow:'hidden'}}>
        <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 20px 16px 24px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
          <span style={{fontSize:15, fontWeight:600, color:T.attioText}}>{title}</span>
          <button onClick={onClose} title="Close" style={{border:'none', background:'transparent', cursor:'pointer', display:'flex'}}><Icon name="close" size={14} color={T.gray600}/></button>
        </div>
        <div style={{flex:1, minHeight:0, display:'flex'}}>
          <div style={{width:EVENT_LEFT_W, flexShrink:0, display:'flex', flexDirection:'column', borderRight:`1px solid ${T.border}`}}>
            <div style={{flex:1, minHeight:0, overflowY:'auto'}}>
              <div style={{padding:'20px 24px', display:'flex', flexDirection:'column', gap:14}}>
                <div style={{display:'flex', alignItems:'center', gap:12, minWidth:0}}>
                  <RecordAvatar name={name} photo={facts.deal && facts.deal.photo} size={36}/>
                  <div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:3}}>
                    <EventRecordLink dealId={facts.deal ? facts.deal.id : null} name={name} keepEvent/>
                    <WorkflowTriggeredLine tone={tone} rule={rule}/>
                  </div>
                </div>
                {lead}
              </div>
              <div style={{height:1, background:T.border, margin:'0 24px 20px'}}/>
              <EventLeftSection title={sectionTitle}>{children}</EventLeftSection>
              {(sections || []).map(x => <EventLeftSection key={x.key} title={x.title}>{x.body}</EventLeftSection>)}
            </div>
            {footer && <div style={{padding:'12px 24px 20px', flexShrink:0}}>{footer}</div>}
          </div>
          <div style={{flex:1, minWidth:0, position:'relative', background:T.headerBg}}>
            <div style={{position:'absolute', inset:0, overflow:'auto', paddingTop:20}}>
              <WorkflowTrace trace={facts.trace} now={facts.now} actions={facts.actions} restriction={restriction} replay={replay} after={explain}/>
            </div>
            <div style={{position:'absolute', top:14, right:14}}>{journeyButton(()=>setReplay(n => n + 1))}</div>
          </div>
        </div>
      </div>
      {/* Over the modal (a form, an edit): clicks there never close the modal. */}
      {overlays && <div onMouseDown={e=>e.stopPropagation()}>{overlays}</div>}
    </div>, document.body);
}

/* What an event card reads: the run it came from (its kept evaluation and step results), the
   workflow, the record, and the record's values now — to tell what has changed since. A run from
   before evaluations were kept shows today's values, saying so; triggers that are events then
   can't be told ('unknown'). */
function eventFacts(ctx, {dealId, workflowId, runId, trace, stepId, actionId}){
  const run = runId ? ctx.state.runs.find(r => r.id === runId) : null;
  // The branch that ran (IF / ELSE IF), else the one holding the action.
  const w = wfBranchOf(ctx.data, {workflowId:workflowId || (run && run.workflowId), ifBranchId:run && run.ifBranchId, actionId});
  const deal = ctx.deals.find(d => d.id === dealId) || null;
  const acts = deal ? ((ctx.activities || {})[deal.id] || []) : [];
  let shown = trace || (run && run.trace) || null;
  if(!shown && w && deal){
    const t = evaluationTrace(ctx.data, w, deal, acts, [], null);
    shown = {...t, now:true, conditions:t.conditions.map(c => c.evaluated ? c : {...c, status:'unknown'})};
  }
  const nowTrace = w && deal && shown && !shown.now ? evaluationTrace(ctx.data, w, deal, acts, [], shown.move) : null;
  const now = nowTrace ? Object.fromEntries(nowTrace.params.map(p => [p.key, p.value])) : {};
  /* The actions in one line each (actionSummary — the builder's): as they ran (kept on the step), else
     from the workflow (steps from before summaries were kept). */
  const iconOf = (type) => (workflowAction(type) || {}).icon || 'sparkle';
  const configured = (st) => { const a = w && (w.actions || []).find(x => x.id === st.actionId); return a ? actionSummary(ctx.data, a, w.context) : st.label; };
  // `conflict`: the action a violation is waiting on (its step) — outlined in red in the diagram.
  const actions = run && run.steps.length ? run.steps.map(st => ({icon:iconOf(st.type), summary:st.summary || configured(st), result:st.result, status:st.status, conflict:!!stepId && st.id === stepId}))
    : ((w && w.actions) || []).map(a => ({icon:iconOf(a.type), summary:actionSummary(ctx.data, a, w.context), conflict:!!actionId && a.id === actionId}));
  return {run, w, deal, trace:shown, now, actions};
}

/* ── The visualization ── Context → Current Parameters → Trigger → Action, from the kept
   evaluation. Four quiet cards (2026-12-25: no boxes inside boxes, no tabs) and one line down their
   middle, only between them. It runs in blue as the modal opens, as far as the evaluation went — to
   the action only when the combined result held —; each condition says whether it held (True, False …). */
const TRACE_W = 380, TRACE_MS = 900, TRACE_GAP = 24;
const TRACE_STATUS = {
  true:{label:'True', color:T.blue, bg:T.blueLight},
  false:{label:'False', color:T.gray600, bg:T.headerBg},
  earlier:{label:'Was true', color:T.gray600, bg:T.headerBg},
  unknown:{label:'Not recorded', color:T.gray600, bg:T.headerBg},
};
const traceStatusPill = (status) => { const s = TRACE_STATUS[status] || TRACE_STATUS.unknown; return (
  <span style={{flexShrink:0, height:20, padding:'0 8px', borderRadius:9999, background:s.bg, color:s.color, fontSize:11.5, fontWeight:600, display:'inline-flex', alignItems:'center'}}>{s.label}</span>
); };
// A run's context as the canvas shows it: the branch ("Migration | CRM") as the sidebar's head names it, then the levels.
const traceContextOf = (text) => { const [head, ...rest] = String(text || '').split(' → '), m = head.match(/^(.*) \| (.*)$/);
  return m ? <><span style={{fontWeight:600}}>{branchLabel(m[1], m[2])}</span>{rest.length ? ` → ${rest.join(' → ')}` : ''}</> : text; };
/* One step: its name, what goes with it at the right (when, how the conditions combine), its content. */
const TraceCard = ({title, meta, conflict, children}) => (
  <div style={{width:TRACE_W, maxWidth:'100%', boxSizing:'border-box', background:'#fff', border:`1px solid ${conflict ? VIOLATION_TONE.color : T.border}`, borderRadius:12, padding:'12px 16px 14px', display:'flex', flexDirection:'column', gap:8}}>
    <div style={{display:'flex', alignItems:'baseline', gap:12}}>
      <span style={{flex:1, minWidth:0, fontSize:12, color:T.attioMuted}}>{title}</span>
      {meta && <span style={{flexShrink:0, fontSize:12, color:T.attioMuted}}>{meta}</span>}
    </div>
    {children}
  </div>
);
// The line between two steps: gray, then blue as the evaluation passes it.
const TraceLink = ({on, k}) => (
  <div aria-hidden="true" style={{position:'relative', width:2, height:TRACE_GAP, background:T.borderStrong, flexShrink:0}}>
    <div style={{position:'absolute', inset:0, background:T.blue, transformOrigin:'top', transform:`scaleY(${on >= k ? 1 : 0})`, transition: on ? `transform ${TRACE_MS / 3}ms linear` : 'none'}}/>
  </div>
);
// `after`: under the action (Explain This Workflow).
function WorkflowTrace({trace, now, actions, restriction, replay, after}){
  const [step, setStep] = React.useState(0);   // how far the line has run: 1 to the parameters, 2 to the trigger, 3 to the action
  const last = trace && trace.result ? 3 : 2;
  React.useEffect(() => {
    if(!trace) return;
    setStep(0);
    const timers = Array.from({length:last}, (_, i) => setTimeout(() => setStep(i + 1), 80 + i * TRACE_MS / 3));
    return () => timers.forEach(clearTimeout);
  }, [!!trace, last, replay]);
  if(!trace) return <div style={{padding:24, ...stTextB}}>How this workflow evaluated the record wasn’t recorded.</div>;
  const list = actions || [], line = {borderTop:`1px solid ${T.border}`, paddingTop:10, marginTop:2};
  return (
    <div style={{display:'flex', flexDirection:'column', alignItems:'center', padding:'0 24px 24px'}}>
      <TraceCard title="Context">
        <span style={{fontSize:12.5, lineHeight:1.45, color:T.attioText}}>{traceContextOf(trace.context)}</span>
      </TraceCard>
      <TraceLink on={step} k={1}/>
      {/* Values as the workflow saw them; one that has changed since shows its value now too. */}
      <TraceCard title="Current Parameters" meta={trace.now ? 'Values now' : `At execution · ${fmtWhen(trace.at)}`}>
        {trace.params.length ? trace.params.map(p => (
          <div key={p.key} style={{display:'flex', alignItems:'baseline', gap:16, fontSize:13, color:T.attioText, lineHeight:1.45}}>
            <span style={{flex:'1 1 0', minWidth:0}}>{p.label}</span>
            <span style={{maxWidth:'60%', textAlign:'right', overflowWrap:'anywhere'}}>{p.value}{now && now[p.key] !== undefined && now[p.key] !== p.value && <span style={{color:T.attioMuted}}> · now {now[p.key]}</span>}</span>
          </div>
        )) : <span style={{fontSize:13, color:T.attioMuted}}>These triggers don’t check any record values.</span>}
      </TraceCard>
      <TraceLink on={step} k={2}/>
      <TraceCard title="Trigger" meta={trace.conditions.length > 1 ? trace.match === 'all' ? 'All conditions (AND)' : 'Any condition (OR)' : null}>
        {trace.conditions.map((c, i) => <div key={c.id} style={i ? line : undefined}>{blockLine(c.icon, c.title, c.summary, traceStatusPill(c.status))}</div>)}
      </TraceCard>
      <TraceLink on={step} k={3}/>
      <TraceCard title="Action" conflict={list.some(a => a.conflict)}>
        {restriction && (
          <div style={{display:'flex', alignItems:'flex-start', gap:8, fontSize:13, color:T.attioText, lineHeight:1.45}}>
            <Icon name="lock" size={13} color={T.gray600} style={{marginTop:3, flexShrink:0}}/>{restriction}
          </div>
        )}
        {/* Each action in one line — the builder's summary. */}
        {list.map((a, i) => (
          <div key={i} title={a.result ? `${a.summary} · ${a.result}` : a.summary} style={i || restriction ? line : undefined}>
            {blockLine(a.icon, a.summary)}
            {a.conflict && <div style={{fontSize:12, fontWeight:500, color:VIOLATION_TONE.color, padding:'2px 0 0 32px'}}>Action Required · not done yet</div>}
          </div>
        ))}
      </TraceCard>
      {after && <div style={{width:TRACE_W, maxWidth:'100%', paddingTop:20}}>{after}</div>}
    </div>
  );
}

/* What a person can do about a restriction: for each condition that made it apply, the change that
   would make it false — recommendations, not workflow actions. Each opens the existing way of doing
   it; the workflow then checks its conditions again on the record's new values and activity. A
   task is a reminder — it isn't the call (or email) itself, and doesn't count as one. */
// `include`: conditions keeping a pending move out now (live), shown even if they weren't recorded as true.
function eventRemedies(trace, include){
  const out = [];
  (trace ? trace.conditions : []).filter(c => c.status === 'true' || (include || []).includes(c.id)).forEach(c => (c.remedies || []).forEach(rm => {
    const key = `${rm.kind}:${rm.property || rm.object || ''}`;
    if(!out.some(x => x.key === key)) out.push({...rm, key, cond:c});
  }));
  return out;
}
function remedyLabel(rm, name){
  switch(rm.kind){
    case 'property': return `Edit ${rm.label}`;
    case 'stage': return `Move ${name} to another stage`;
    case 'call': return `Call ${name}`;
    case 'callTask': return `Create Call task for ${name}`;
    case 'email': return `Email ${name}`;
    case 'emailTask': return `Create Email task for ${name}`;
    case 'meeting': return `Schedule a meeting with ${name}`;
    case 'note': return 'Add a note';
    case 'task': return 'Create a task';
    case 'completeTask': return 'Complete an open task';
    case 'createAssociated': return `Create ${rm.label.toLowerCase()}`;
    case 'associateExisting': return `Associate an existing ${rm.label.toLowerCase()}`;
    case 'openAssociated': return `Update the associated ${rm.label.toLowerCase()}`;
  }
  return rm.kind;
}
/* Create … / Associate an existing … — the remedy for a missing associated record: a new one in its
   own form (linked to the record, as Create Associated Record does), or an existing one free to link. */
function AssociatedRecordForm({deal, object, link, onClose}){
  const ctx = useWorkflowEngineCtx(), hub = useRecordHub();
  const [pick, setPick] = React.useState('');
  /* The person's own permission (decision 4): a new associated record — Create Associated Record on this
     record (decision 1); an existing one linked — Edit on this record (decision 2). */
  const recObj = recordObjectOf(deal.id), rec = recObj === 'contacts' ? {...deal, id:Number(deal.id)} : deal;
  const denied = link ? !recordEditable(recObj, rec) : !associatedCreateCan(recObj, rec);
  React.useEffect(() => { if(denied){ if(hub) hub.toast("You don't have permission to do this"); onClose(); } }, [denied]);
  if(!ctx || denied) return null;
  const data = ctx.data, noun = objectName(data, object).replace(/s$/, '');
  /* These forms (and the prompt's Create <Object> form below) sit at 110: over the workflow windows (100)
     and under the floating layers (125 and up — shared.jsx useFloatZ), so their dropdowns open in front. */
  if(!link) return ReactDOM.createPortal(
    // A customer's owner starts empty, as Create Customer's (app.jsx startCustomer, 2026-12-23).
    <ContactFormModal mode="add" initial={{...carriedValues(data, object, [{object:recObj, record:rec}]), name:deal.name || '', owner:object === 'customers' ? '' : deal.owner || ''}} properties={objectFormProperties(data, object)} owners={ownerUserOptions(data.users)}
      stages={CONTACT_TYPE_STAGES.map(s => s.value)} optionsFor={RECORD_OBJECTS.includes(object) ? pipelineFormOptions(data, object) : undefined}
      adjust={RECORD_OBJECTS.includes(object) ? pipelineFormAdjust(data, object) : undefined}
      noun={noun.toLowerCase()} zIndex={110} onCancel={onClose} onSave={(vals)=>{ ctx.api.createAssociated(deal.id, object, vals); onClose(); }}/>, document.body);
  const options = linkableRecords(deal, object, ctx.deals).filter(r => recordSeen(object, r.id)).map(r => recordOption(r, {value:String(r.id), label:r.name || String(r.id)}));   // only records they may see
  return ReactDOM.createPortal(
    <div style={{position:'relative', zIndex:110}}>
      <StModal title={`Associate ${noun.toLowerCase()}`} primary="Associate" canSubmit={!!pick} onCancel={onClose} onSubmit={()=>{ ctx.api.associateExisting(deal.id, pick); onClose(); }}>
        {promptDealName(deal.name)}
        <div><label style={fieldLabel}>{noun}<Req/></label>
          <SearchableSelect value={pick} options={options} onChange={setPick} placeholder={`Select ${noun.toLowerCase()}`} searchPlaceholder={`Search ${objectName(data, object).toLowerCase()}`}/></div>
        {!options.length && <div style={{fontSize:12.5, color:T.attioMuted}}>No {objectName(data, object).toLowerCase()} are free to associate — each already has its own.</div>}
      </StModal>
    </div>, document.body);
}
/* The recommendations' actions: a property in its edit modal (over the event); a call, an email, a
   meeting, a task or a note in the record's side panel, on its tab with that form open (the call
   window, the email composer, Schedule Meeting… — the event waits). */
function useRemedies(ctx, deal, name){
  const [stub, setStub] = React.useState(null);
  const [editing, setEditing] = React.useState(null);
  const open = (tab) => ctx && ctx.openRecord && deal && ctx.openRecord(deal.id, tab, true);
  const pick = (rm) => {
    const props = objectProperties(ctx.data, recordObjectOf(deal && deal.id));
    switch(rm.kind){
      case 'property': { const prop = props.find(p => p.key === rm.property); return setEditing(prop ? {prop, confirmable:!!rm.confirmable} : null); }
      case 'stage': { const prop = props.find(p => p.key === 'stage'); return setEditing(prop ? {prop} : null); }
      case 'call': return open({id:'calls', adding:'Call'});
      case 'email': return open({id:'email', adding:'Email'});
      case 'meeting': return open({id:'meetings', adding:'Schedule Meeting'});
      case 'callTask': return open({id:'tasks', adding:'Task', prefill:{title:`Call ${name}`, taskType:'Call'}});
      case 'emailTask': return open({id:'tasks', adding:'Task', prefill:{title:`Email ${name}`, taskType:'Email'}});
      case 'note': return open({id:'notes', adding:'Note'});
      case 'task': return open({id:'tasks', adding:'Task'});
      case 'completeTask': return open({id:'tasks'});
      case 'createAssociated': case 'associateExisting': return setLinking({kind:rm.kind, object:rm.object});
      case 'openAssociated': return ctx.openRecord && ctx.openRecord(rm.recordId, null, true);
    }
  };
  const [linking, setLinking] = React.useState(null);   // {kind, object}: Create … / Associate an existing …
  const overlays = <>
    {stub && <StubPanel title={stub} zIndex={130} onClose={()=>setStub(null)}/>}
    {editing && deal && <EditPropertyModal deal={deal} prop={editing.prop} confirmable={editing.confirmable} onClose={()=>setEditing(null)}/>}
    {linking && deal && <AssociatedRecordForm deal={deal} object={linking.object} link={linking.kind === 'associateExisting'} onClose={()=>setLinking(null)}/>}
  </>;
  return {pick, overlays};
}
// An underlined action, at the left column's text size (the reference's links).
function EventLink({label, onClick}){
  const [h, setH] = React.useState(false);
  return (
    <button onClick={onClick} onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)} className={LINK_CLASS} style={{alignSelf:'flex-start', border:'none', background:'transparent', padding:0, cursor:'pointer',
      fontFamily:'inherit', fontSize:13, textAlign:'left', color: h ? T.black : T.attioText, transition:'color var(--hof-fast) var(--hof-out)'}}>{label}</button>
  );
}
/* Enforce Rules — the triggers as actions: each condition that's blocking (as the trigger says it),
   then what the person can do about it, one link per line. */
// `met`: trigger ids no longer keeping the record out (a pending move's guide) — ticked off, no remedies.
function EventRemedies({trace, name, onPick, met, include}){
  const list = eventRemedies(trace, include);
  if(!list.length) return null;
  const groups = [];
  list.forEach(rm => { const g = groups.find(x => x.cond.id === rm.cond.id); if(g) g.items.push(rm); else groups.push({cond:rm.cond, items:[rm]}); });
  return (
    <div style={{display:'flex', flexDirection:'column', gap:18}}>
      {groups.map(g => (
        <div key={g.cond.id} style={{display:'flex', flexDirection:'column', gap:10}}>
          {met && met.includes(g.cond.id) ? (
            <div style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText, lineHeight:1.45}}>
              <Icon name="check" size={14} color={T.green || '#039855'}/><span style={{textDecoration:'line-through', color:T.attioMuted}}>{g.cond.summary || g.cond.title}</span> Done
            </div>
          ) : (<>
            <div style={{fontSize:12.5, color:T.attioMuted, lineHeight:1.45}}>{g.cond.summary || g.cond.title}</div>
            {g.items.map(rm => <EventLink key={rm.key} label={remedyLabel(rm, name)} onClick={()=>onPick(rm)}/>)}
          </>)}
        </div>
      ))}
    </div>
  );
}

/* Explain This Workflow (a button under the diagram, 2026-12-25): opens what the workflow is about,
   in one sentence — "When a lead stays in stage “Contacted” for 3 days, log a call." `note`: what it
   did (Enforce Rules). How each condition was evaluated is the diagram's. */
const workflowInWords = (trace, actions, noun) => {
  const small = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const when = ((trace && trace.conditions) || []).map(c => String(c.summary || c.title || '').replace(/^Record /, `a ${noun} `)).filter(Boolean).join(trace && trace.match === 'all' ? ' and ' : ' or ');
  const then = (actions || []).map(a => small(String(a.summary || ''))).filter(Boolean).join(', then ');
  return `When ${when}${then ? `, ${then}` : ''}.`;
};
function ExplainWorkflow({facts, noun, note}){
  const [open, setOpen] = React.useState(false);
  const body = React.useRef(null);
  React.useEffect(() => { if(open && body.current) body.current.scrollIntoView({block:'nearest'}); }, [open]);
  if(!facts.trace) return null;
  return (
    <div style={{display:'flex', flexDirection:'column', alignItems:'center', gap:12}}>
      <button className="hof-press" aria-expanded={open} onClick={()=>setOpen(o => !o)} style={{display:'inline-flex', alignItems:'center', gap:8, height:32, padding:'0 14px', borderRadius:8, border:`1px solid ${T.borderStrong}`, background:'#fff',
        cursor:'pointer', fontFamily:'inherit', fontSize:13, fontWeight:500, color:T.attioText}}>Explain This Workflow
        <Icon name="chevDown" size={T.chevronSize} color={T.gray600} style={{transform: open ? 'rotate(180deg)' : 'none', transition:'transform var(--hof-fast) var(--hof-out)'}}/></button>
      {open && <div ref={body} className="hof-fade-in" style={{width:'100%', boxSizing:'border-box', background:'#fff', border:`1px solid ${T.border}`, borderRadius:12, padding:'12px 16px 14px', display:'flex', flexDirection:'column', gap:6, fontSize:13, lineHeight:1.5, color:T.attioText}}>
        <div>{workflowInWords(facts.trace, facts.actions, noun)}</div>
        {note && <div style={{color:T.attioMuted}}>{note}</div>}
        {facts.trace.now && <div style={{color:T.attioMuted}}>This run’s values weren’t recorded, so these are the record’s values now.</div>}
      </div>}
    </div>
  );
}
/* An Automatic Action (the reference): the record and workflow; Automation — the action it ran, in
   one line; Is this workflow blocking you? — the suggested actions as underlined links; then
   Explain This Workflow, collapsed. A block's own message (why the move stopped) stands out in the
   block's red on its tint; while the record is still kept out, "Move to <stage>" is locked — a lock
   icon, greyed, a not-allowed pointer (2026-11-24). */
function AutomaticActionModal({event, onClose, hidden}){
  const ctx = useWorkflowEngineCtx();
  const facts = ctx ? eventFacts(ctx, event) : {trace:event.trace, now:{}, actions:[], deal:null};
  const data = ctx && ctx.data;
  const name = facts.deal ? facts.deal.name : event.name;
  const remedies = useRemedies(ctx, facts.deal, name);
  const mv = event.move, pipe = (mv && (mv.toPipeline || mv.pipeline)) || (facts.deal && facts.deal.pipeline);
  const stage = (id) => `\u201c${(data && stageLabelOf(data, pipe, id)) || id}\u201d`;
  // A block: Block Entry keeping the deal out of a stage, or an automatic move straight back out of the stage a person moved it to.
  const isBlock = !!event.blocked && !!mv;
  const entry = event.actionType === 'blockEntry';
  const from = mv && (mv.fromStage || mv.from), to = mv && (mv.toStage || mv.to);
  const restriction = !isBlock ? null : entry ? `Kept out of ${stage(to)} · stays in ${stage(from)}` : `Prevented staying in ${stage(to)}`;
  /* A person's move this block kept out, still pending: what's done now (live), and the move itself
     once nothing keeps the record out. */
  const pending = isBlock && entry && ctx && facts.deal ? (ctx.state.pendingMoves || {})[facts.deal.id] : null;
  const blockers = pending ? (ctx.api.blockersFor(facts.deal.id) || []) : null;
  const mine = blockers && blockers.find(b => b.workflowId === event.workflowId);
  const met = blockers ? (facts.trace ? facts.trace.conditions.map(c => c.id) : []).filter(id => !(mine && mine.held.includes(id))) : null;
  const others = blockers ? blockers.filter(b => b.workflowId !== event.workflowId) : [];
  const toLabel = pending ? stage(pending.toStage) : '';
  const resume = () => { onClose(); ctx.api.resumeMove(facts.deal.id); };
  const did = !isBlock ? `This workflow ran on its own because its conditions are met: ${event.result}.`
    : entry ? `This workflow kept ${name} out of ${stage(to)} because its conditions are met.`
    : `This workflow moved ${name} out of ${stage(to)}${event.toStage ? ` to ${stage(event.toStage)}` : ''} because its conditions apply there.`;
  return (
    <WorkflowEventModal title="Enforce Rules" tone={EVENT_TONES.automatic} facts={facts} name={name} rule={event.rule} sectionTitle="Automation"
      restriction={restriction} hidden={hidden} onClose={onClose} overlays={remedies.overlays}
      sections={[
        {key:'blocking', title:'Is this workflow blocking you?', body: isBlock
          ? <div style={{display:'flex', flexDirection:'column', gap:10}}>
              {/* What's missing, as the workflow's Block Entry says it. */}
              {/* In the block's red, on its tint, with the left line "Workflow Triggered" has: this is why the move stopped. */}
              {event.message && <div style={{fontSize:13.5, fontWeight:500, color:VIOLATION_TONE.color, lineHeight:1.5, background:VIOLATION_TONE.bg, borderLeft:`2px solid ${VIOLATION_TONE.color}`, borderRadius:'0 8px 8px 0', padding:'10px 12px'}}>{event.message}</div>}
              <EventRemedies trace={facts.trace} name={name} onPick={remedies.pick} met={met} include={mine ? mine.held : []}/>
              {pending && (
                <div style={{display:'flex', flexDirection:'column', gap:8, marginTop:6, paddingTop:14, borderTop:`1px solid ${T.border}`}}>
                  <div style={{fontSize:12.5, color:T.attioMuted, lineHeight:1.45}}>
                    {!blockers.length ? `All set — ${name} can move to ${toLabel} now.`
                      : !mine && others.length ? `Also kept out by ${others.map(b => `“${b.name}”`).join(', ')}.`
                      : `Once these are done, you can move ${name} to ${toLabel}.`}
                  </div>
                  <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
                    {/* Still kept out: the move reads as locked — a lock, greyed, no pointer. */}
                    <button onClick={blockers.length ? undefined : resume} disabled={!!blockers.length} title={blockers.length ? 'Blocked by this workflow' : undefined} style={{...eventBtn(true), ...(blockers.length ? eventBtnLocked : {})}}>
                      <Icon name={blockers.length ? 'lock' : 'forward'} size={14} color={blockers.length ? T.gray400 : '#fff'}/>Move to {toLabel}</button>
                    <button onClick={()=>{ ctx.api.dismissMove(facts.deal.id); onClose(); }} style={eventBtn(false)}>Don’t move</button>
                  </div>
                </div>
              )}
            </div>
          : <span style={{fontSize:13, color:T.attioText}}>No</span>},
      ]}
      explain={<ExplainWorkflow facts={facts} noun={recordNoun(facts.deal ? facts.deal.id : event.dealId)} note={did}/>}>
      {/* The action that ran, as the builder and the trace's Action box say it. */}
      <div style={{display:'flex', alignItems:'center', gap:10, fontSize:13, color:T.attioText}}>
        <Icon name="check" size={14} color={T.attioText}/>{event.summary || event.result}
      </div>
    </WorkflowEventModal>
  );
}
const promptDealName = (name) => <div style={{fontSize:15, fontWeight:600, color:T.attioText}}>{name}</div>;
/* A violation can also be settled by editing what its workflow watches (Close Date for "Close Date is
   not changed in this stage"): the watched property of its Property Update trigger, if a person can
   edit it here. */
const violationEditProperty = (data, p) => {
  const w = wfBranchOf(data, p);
  const v = w && workflowTriggerViews(w).find(x => x.trigger === 'propertyUpdate' && x.triggerConfig.property);
  const prop = v && objectProperties(data, recordObjectOf(p.dealId)).find(x => x.key === v.triggerConfig.property);
  return prop && !prop.auto && !['Pipeline', 'Pipeline stage'].includes(prop.type) ? prop : null;
};
// Edit one deal property (a violation's "Edit <property>"): saved as a person's change.
/* `violation`: the violation this edit settles (its workflow watches the property). As on a property
   violation, the client's value can be the same as now: ticked, the row is disabled, the value stays
   and the violation is cleared with the confirmation recorded. */
/* `confirmable`: the condition is about the property being updated (Is changed / Is not changed) —
   "the same" can be confirmed (a violation's: from its workflow). */
const watchesPropertyChange = (data, p, key) => { const raw = wfBranchOf(data, p);
  return !!raw && workflowTriggerViews(raw).some(v => v.trigger === 'propertyUpdate' && v.triggerConfig.property === key && isChangeOp(v.triggerConfig.op)); };
function EditPropertyModal({deal, prop, violation, onClose, confirmable: confirmableProp}){
  const ctx = useWorkflowEngineCtx();
  const confirmable = confirmableProp != null ? confirmableProp : !!violation && watchesPropertyChange(ctx.data, violation, prop.key);
  const current = prop.type === 'User' ? (deal[prop.key] || '') : inputPropertyValue(prop, deal[prop.key]);
  const [value, setValue] = React.useState(current);
  const [sameValue, setSameValue] = React.useState(false);
  const save = () => {
    // The person's own permission for this value (decision 4): a stage through Pipelines, the owner through Assign Owner, a value through Edit.
    { const object = recordObjectOf(deal.id); if(!fieldEditCan(object, object === 'contacts' ? {...deal, id:Number(deal.id)} : deal, prop)){ onClose(); return; } }
    if(sameValue){ if(violation) ctx.api.confirmUnchanged(violation.id, prop.key); else ctx.api.confirmPropertySame(deal.id, prop.key); onClose(); return; }
    const err = validatePropertyValue(prop, value);
    if(err) return;
    const v = prop.type === 'User' ? value : storePropertyValue(prop, value);
    ctx.setDeals(ds => ds.map(d => d.id === deal.id ? {...d, [prop.key]:v} : d));
    onClose();
  };
  return ReactDOM.createPortal(
    <StModal title={`Edit ${prop.label}`} primary="Save" onCancel={onClose} onSubmit={save}>
      {promptDealName(deal.name)}
      <div aria-disabled={sameValue || undefined} {...(sameValue ? {inert:''} : {})} style={{opacity: sameValue ? .5 : 1, pointerEvents: sameValue ? 'none' : 'auto'}}>
        <label style={fieldLabel}>{prop.label}</label>
        <PropertyInput prop={prop} value={sameValue ? current : value} onChange={setValue} options={propertyOptions(ctx.data, recordObjectOf(deal.id), prop, {pipeline:deal.pipeline})}/></div>
      {confirmable && (
        <label onClick={()=>setSameValue(v => !v)} style={{display:'flex', alignItems:'center', gap:10, fontSize:13, color:T.attioText, cursor:'pointer'}}>
          <RowCheckbox checked={sameValue} onChange={()=>setSameValue(v => !v)}/>The new value received from the client is the same.
        </label>
      )}
    </StModal>, document.body);
}
/* A record's marker (Leads, Deals, Customers alike), on its board card and beside its name in the table: its violations (red), with
   their count. One opens its modal; several list first. The list floats (fixed, portalled — like ActionsMenu) so the board column can't clip it. */
function DealPromptMarker({dealId}){
  const ctx = useWorkflowEngineCtx();
  const [menu, setMenu] = React.useState(null);   // {top, left}
  const violationBtn = React.useRef(null), menuRef = React.useRef(null);
  const violations = openViolations(ctx, p => sameId(p.dealId, dealId));   // a lead's id is a number, kept as written
  const list = menu ? violations : [];
  React.useEffect(() => {
    if(!menu) return;
    const close = () => setMenu(null);
    const onDown = (e) => { if(!(menuRef.current && menuRef.current.contains(e.target))) close(); };
    document.addEventListener('mousedown', onDown); window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [menu]);
  React.useEffect(() => { if(menu && !list.length) setMenu(null); }, [list.length]);
  const pending = ctx && (ctx.state.pendingMoves || {})[String(dealId)];
  if(!violations.length && !pending) return null;
  const W = 300, t = VIOLATION_TONE;
  /* View: the violation's workflow diagram, its conflict highlighted (the Violations panel's diagram,
     the panel opening with it). Several: a list first — each by its workflow and one line. */
  const view = (p) => { setMenu(null); ctx.openViolation(recordObjectOf(p.dealId), p.id); };
  const open = (e) => {
    e.stopPropagation();
    if(violations.length === 1) return view(violations[0]);
    if(menu) return setMenu(null);
    const r = violationBtn.current.getBoundingClientRect();
    setMenu({top:r.bottom + 4, left:Math.max(8, Math.min(r.left, window.innerWidth - W - 8))});
  };
  return (
    <div onMouseDown={e=>e.stopPropagation()} style={{display:'flex', gap:4, flexShrink:0}}>
      {pending && <PendingMoveChip dealId={dealId} pending={pending}/>}
      {violations.length > 0 && <button ref={violationBtn} data-tip={violations.length === 1 ? `View ${violationRule(ctx.data, violations[0])}` : `View ${plural(violations.length, 'workflow violation')}`} onClick={open} aria-label={plural(violations.length, 'workflow violation')}
        aria-haspopup={violations.length > 1 ? 'menu' : undefined} aria-expanded={violations.length > 1 ? !!menu : undefined}
        style={{display:'inline-flex', alignItems:'center', gap:4, height:22, padding:'0 7px', borderRadius:9999, border:'none', cursor:'pointer',
          background:t.bg, color:t.color, fontSize:11.5, fontWeight:600, fontFamily:'inherit', flexShrink:0}}>
        <Icon name="warning" size={12} color={t.color}/>{violations.length}
      </button>}
      {menu && ReactDOM.createPortal(
        <div ref={menuRef} role="menu" onMouseDown={e=>e.stopPropagation()} style={{position:'fixed', top:menu.top, left:menu.left, width:W, zIndex:110, background:'#fff',
          border:`1px solid ${T.border}`, borderRadius:10, padding:6, boxShadow:'0 4px 16px rgba(16,24,40,.12)', fontWeight:400}}>
          <div style={{padding:'4px 10px 6px', fontSize:11.5, color:T.gray400}}>Workflow Violations</div>
          {list.map(p => (
            <button key={p.id} role="menuitem" onClick={(e)=>{ e.stopPropagation(); view(p); }}
              style={{display:'flex', alignItems:'flex-start', gap:8, width:'100%', padding:'8px 10px', border:'none', borderRadius:8, background:'transparent', cursor:'pointer', textAlign:'left', fontFamily:'inherit'}}>
              <Icon name="workflows" size={13} color={t.color} style={{marginTop:2, flexShrink:0}}/>
              <span style={{display:'flex', flexDirection:'column', gap:2, minWidth:0}}>
                <span style={{fontSize:13, fontWeight:500, color:T.attioText, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{violationRule(ctx.data, p)}</span>
                <span style={{fontSize:12, color:T.attioMuted, lineHeight:1.4}}>{violationExplanation(ctx.data, p)}</span>
              </span>
            </button>
          ))}
        </div>, document.body)}
    </div>
  );
}

/* A move a workflow kept out, still pending (Guide + kept on the record): reopens the block card
   (what's needed, then Move to …); × drops it. */
function PendingMoveChip({dealId, pending}){
  const ctx = useWorkflowEngineCtx();
  const label = stageLabelOf(ctx.data, pending.toPipeline, pending.toStage) || pending.toStage;
  return (
    <span style={{display:'inline-flex', alignItems:'center', height:22, borderRadius:9999, border:`1px solid ${T.borderStrong}`, background:'#fff', flexShrink:0, overflow:'hidden'}}>
      <button title={`Pending move to ${label} — see what's needed`} onClick={(e)=>{ e.stopPropagation(); ctx.openEvent(pending.event); }}
        style={{display:'inline-flex', alignItems:'center', gap:4, height:'100%', padding:'0 4px 0 7px', border:'none', background:'transparent', cursor:'pointer', fontFamily:'inherit', fontSize:11.5, fontWeight:600, color:T.attioText}}>
        <Icon name="forward" size={12} color={T.attioText}/>{label}
      </button>
      <button title="Don’t move" aria-label="Drop the pending move" onClick={(e)=>{ e.stopPropagation(); ctx.api.dismissMove(dealId); }}
        style={{display:'inline-flex', alignItems:'center', height:'100%', padding:'0 6px 0 2px', border:'none', background:'transparent', cursor:'pointer'}}>
        <Icon name="close" size={10} color={T.gray600}/>
      </button>
    </span>
  );
}
/* Sample violations, once, in the sample CRM (`mockViolations`, 2026-12-15 — Mohsin: "mock a workflow
   violation in the design"): two Track Violations workflows on Leads (Type of Lead; New Records only,
   so they don't run over the leads already there) and three violations on Mustafa's leads — two set
   off by a person who moved the lead to Not Responded (Ali Noor, Waleed bin Zaman), one by time (in
   Contacted for 3 days). Owner: Mustafa. */
function sampleViolations(hub){
  const users = hub.data.users || [], has = (id) => users.some(u => u.id === id && u.status === 'Activated');
  if(!has('mustafa') || !has('ali-noor') || !has('waleed-bin-zaman')) return null;
  const pipe = objectPipelines(hub.data, 'contacts').find(p => p.id === 'typesOfContact');
  const stageOf = (value) => ((pipe && pipe.stages) || []).find(st => st.value === value);
  const nr = stageOf('Not Responded'), contacted = stageOf('Contacted');
  if(!nr || !contacted) return null;
  const acts = hub.activities.contacts || {};
  const mine = (value) => (hub.records.contacts || []).filter(c => userIdOf(c.owner, users) === 'mustafa' && c.contactType === value)
    .sort((x, y) => (acts[y.id] || []).length - (acts[x.id] || []).length);
  const [a, b] = mine('Not Responded'), [c] = mine('Contacted');
  if(!a || !b || !c) return null;
  const now = Date.now(), H = 3600000, by = userLabel('waleed-bin-zaman');
  const base = {type:'track', triggerMatch:'any', triggerScope:'new', scopeSince:now, appliesTo:[], active:true, version:1, origin:{type:'workflows'},
    createdBy:by, savedBy:by, savedAt:now, history:[]};
  const callAgain = {...base, id:'wf-sample-not-responded', name:'Not Responded: call again', context:{object:'contacts', pipeline:pipe.id, stage:nr.id},
    triggers:[{id:'tr-sample-not-responded', trigger:'stageEntryForward', triggerConfig:{}}], actions:[{id:'wa-sample-not-responded', type:'initiateCall', config:{behavior:'required'}}]};
  const logCall = {...base, id:'wf-sample-contacted', name:'Contacted: log a call within 3 days', context:{object:'contacts', pipeline:pipe.id, stage:contacted.id},
    triggers:[{id:'tr-sample-contacted', trigger:'stayAtStage', triggerConfig:{amount:3, unit:'Days'}}],
    actions:[{id:'wa-sample-contacted', type:'addCallLog', config:{behavior:'required', outcome:'', callType:'Outbound', comment:''}}]};
  const reason = (w) => { const v = workflowTriggerViews(normalizeWorkflow(w))[0]; return v ? triggerSummary(hub.data, v) : ''; };
  /* Each violation with its run, as the engine keeps one — the evaluation as it happened (the trigger
     True), so View Evaluation shows the journey. */
  const violation = (n, w, lead, stage, kind, title, payload, hoursAgo, causedBy, from) => {
    const at = now - hoursAgo * H, b = workflowIfBranches(normalizeWorkflow(w))[0], v = workflowTriggerViews(b)[0], act = w.actions[0];
    const enteredAt = from ? at : at - 3 * 24 * H;   // moved in then; in Contacted 3 days
    const view = {...lead, id:String(lead.id), pipeline:pipe.id, stage:stage.id, stageEnteredAt:enteredAt};
    const trace = {...evaluationTrace(hub.data, b, view, acts[lead.id] || [], [v.triggerId], from ? {from, to:stage.id, pipeline:pipe.id} : null), at};
    const run = {id:`run-sample-${n}`, workflowId:w.id, version:1, trigger:v.trigger, triggerId:v.triggerId, pipeline:pipe.id, stage:stage.id, dealId:String(lead.id), dealName:lead.name || '',
      createdAt:at, startedAt:at, status:'awaiting', previousStage:from || null, reasons:[{text:reason(w)}], trace, by:causedBy, chain:{id:`ch-sample-${n}`, depth:0, visited:[]},
      steps:[{id:`st-sample-${n}`, actionId:act.id, type:act.type, label:(workflowAction(act.type) || {}).label || act.type, summary:actionSummary(hub.data, act, w.context),
        status:'prompted', promptIds:[`pr-sample-${n}`], result:`Waiting for ${userLabel('mustafa')}`}]};
    return {run, lead:{id:lead.id, enteredAt}, prompt:{id:`pr-sample-${n}`, runId:run.id, stepId:`st-sample-${n}`, actionId:act.id, dealId:String(lead.id), dealName:lead.name || '', userId:'mustafa', kind, title, payload,
      status:'pending', createdAt:at, required:true, workflowId:w.id, rule:w.name, reasons:[{text:reason(w)}], pipeline:pipe.id, stage:stage.id, causedBy}};
  };
  const list = [
    violation(1, callAgain, a, nr, 'initiateCall', `Call ${a.name || 'the record'}`, {}, 2, {userId:'ali-noor', name:userLabel('ali-noor')}, contacted.id),
    violation(2, logCall, c, contacted, 'logCall', 'Log a call', {call:{outcome:'', callType:'Outbound', comment:''}}, 5, {time:true, text:reason(logCall)}, null),
    violation(3, callAgain, b, nr, 'initiateCall', `Call ${b.name || 'the record'}`, {}, 26, {userId:'waleed-bin-zaman', name:by}, contacted.id),
  ];
  return {workflows:[callAgain, logCall], runs:list.map(x => x.run), prompts:list.map(x => x.prompt), leads:list.map(x => x.lead)};
}
/* ── Violation Mode (Contacts, Deals, Customers) ── the red Violations button (far right of the
   filters) opens a compact list over the right side: each violation's record, workflow and required
   action, with Resolve. Violations can't be dismissed; closing the list dismisses nothing.
   The button, for the pipelines in view (`pipelines`): hidden when no enabled workflow applies;
   disabled when one does but there are no violations; otherwise enabled, with the count. Icon-only since
   2026-12-10 (the warning and the count; "Workflow Violations" the tooltip). */
const violationsAvailable = (ctx, object, pipelines) => !!ctx && applicableWorkflows(ctx.data, object, pipelines).length > 0;
function ViolationsButton({active, onClick, object = 'deals', pipelines}){
  const ctx = useWorkflowEngineCtx();
  if(!violationsAvailable(ctx, object, pipelines)) return null;
  const n = dealViolations(ctx, object, pipelines).length;
  if(!n) return (
    <button className="hof-press" disabled aria-disabled="true" data-tip="No workflow violations" aria-label="No workflow violations" style={{...TOOL_ICON_BUTTON, border:`1px solid ${T.border}`, cursor:'default'}}>
      <Icon name="warning" size={15} color={T.gray400}/>
    </button>
  );
  return (
    <button className="hof-press" onClick={onClick} aria-pressed={active} data-tip="Workflow Violations" aria-label={`Workflow Violations (${n})`} style={{...TOOL_ICON_BUTTON, width:'auto', padding:'0 8px', border:`1px solid ${VIOLATION_TONE.border}`, background: active ? VIOLATION_TONE.bg : '#fff'}}>
      <Icon name="warning" size={15} color={T.red}/>
      {n > 0 && <PopCount n={n} style={{minWidth:18, height:18, padding:'0 5px', boxSizing:'border-box', borderRadius:9999, background:T.red, color:'#fff', fontSize:11, fontWeight:700,
        display:'inline-flex', alignItems:'center', justifyContent:'center'}}/>}
    </button>
  );
}
/* Violation Mode: the Violations panel on the right — one compact card per violation (the record, the
   workflow, Action Required); every proposed owner together in one Owner Assignments card, which
   opens their table (OwnerAssignmentsPanel). Selecting a card shows how its workflow evaluated the record on the
   left, over the page (ViolationTracePane); selecting it again, or closing, returns to the page. */
function ViolationPanel({onClose, object = 'deals', pipelines}){
  const ctx = useWorkflowEngineCtx(), hub = useRecordHub();
  const focus = ctx && ctx.violationFocus;
  /* `selected`: the card chosen — its record is highlighted where the page shows it (Board card or
     table row). `viewing`: the violation whose workflow diagram is open (View on the record's
     violations, or Dashboard → Compliance). */
  const [selected, setSelected] = React.useState(focus ? focus.id : null);
  const [viewing, setViewing] = React.useState(focus ? focus.id : null);
  React.useEffect(() => {
    if(!focus) return;
    setSelected(focus.id); setViewing(focus.id);
    // Its card is brought into view in the list.
    setTimeout(() => { const el = document.querySelector(`[data-violation-id="${focus.id}"]`); if(el) el.scrollIntoView({block:'nearest'}); }, 0);
  }, [focus && focus.nonce]);
  const focusRecord = ctx && ctx.focusRecord;
  React.useEffect(() => { const p = ctx && ctx.state.prompts.find(x => x.id === selected); if(focusRecord) focusRecord(p ? p.dealId : null); }, [selected]);
  React.useEffect(() => () => { if(focusRecord) focusRecord(null); }, []);
  const [editing, setEditing] = React.useState(null);   // {deal, prop}: a violation's Edit <property>
  const [assigning, setAssigning] = React.useState(false);   // the Owner Assignments table is open
  /* Search and Filters (2026-12-25, Mohsin): by the workflow, the record or what's required; Filters
     — the shared ones — by Workflow, Owner and Violated By, their values the ones the panel holds.
     Held while the panel is open; a violation opened from elsewhere clears them, so its card shows. */
  const [search, setSearch] = React.useState('');
  const [filters, setFilters] = React.useState(EMPTY_FILTERS());
  const [showFilters, setShowFilters] = React.useState(false);
  React.useEffect(() => { if(focus){ setSearch(''); setFilters(EMPTY_FILTERS()); } }, [focus && focus.nonce]);
  if(!ctx) return null;
  if(!violationsAvailable(ctx, object, pipelines)) return null;
  const all = dealViolations(ctx, object, pipelines).sort((a, b) => b.createdAt - a.createdAt).map(p => {
    const f = violationFacts(ctx, p), workflow = violationRule(ctx.data, p) || '';
    return {p, workflow, owner:f.owner || 'No owner', violatedBy:f.by, text:[f.record, workflow, violationExplanation(ctx.data, p), p.title].filter(Boolean).join('\n').toLowerCase()};
  });
  const valuesOf = (k) => [...new Set(all.map(r => r[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const notPeople = (k) => valuesOf(k).filter(v => !(ctx.data.users || []).some(u => u.name === v));
  const schema = {properties:[], noun:'violation', boards:false, associated:false, filterProps:[['workflow', 'Workflow'], ['owner', 'Owner'], ['violatedBy', 'Violated By']].map(([key, label]) => ({key, label, type:'select', ops:WF_LIST_OPS, ...(key === 'workflow' ? {} : {others:notPeople(key)})})),
    selectValues:{workflow:valuesOf('workflow'), owner:valuesOf('owner'), violatedBy:valuesOf('violatedBy')}};
  const q = search.trim().toLowerCase(), nFilters = countAppliedFilters(filters, schema.filterProps);
  const every = applyFilters(all.filter(r => !q || r.text.includes(q)), filters, schema.filterProps).map(r => r.p);
  // Proposed owners (Assign Record Owner · Track Violations) are one card — Owner Assignments — not one each.
  const owners = every.filter(p => p.kind === 'assignOwner'), list = every.filter(p => p.kind !== 'assignOwner');
  const resolve = (p) => { const why = promptBlockReason(p, ctx.deals.find(d => d.id === p.dealId), ctx.data); if(why) return hub && hub.toast && hub.toast(why);
    return p.kind === 'initiateCall' ? startViolationCall(ctx, p) : PROMPT_NEEDS_INPUT.includes(p.kind) ? ctx.openPrompt(p.id, {direct:true}) : ctx.api.completePrompt(p.id, {}); };
  const current = list.find(p => p.id === viewing) || null;
  // Choosing a card: its record is pointed out on the page (the diagram, if open, closes so the page shows).
  const select = (id) => { setViewing(null); setSelected(s => s === id ? null : id); };
  // View Evaluation: the card chosen and its workflow's journey open on the left.
  const evaluate = (id) => { setSelected(id); setViewing(id); };
  return (<>
    {current && <ViolationTracePane p={current} onClose={()=>setViewing(null)}/>}
    {assigning && owners.length > 0 && <OwnerAssignmentsPanel violations={owners} object={object} onClose={()=>setAssigning(false)}/>}
    <div data-violation-panel="" onMouseDown={e=>e.stopPropagation()} style={{position:'absolute', top:0, right:0, bottom:0, width:VIOLATION_PANEL_W, zIndex:30, background:'#fff',
      borderLeft:`1px solid ${T.border}`, boxShadow:'-8px 0 24px rgba(16,24,40,.08)', display:'flex', flexDirection:'column'}}>
      <div style={{display:'flex', alignItems:'center', gap:8, height:52, padding:'0 12px 0 16px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
        <Icon name="warning" size={15} color={T.red}/>
        <span style={{fontSize:15, fontWeight:600, color:T.attioText}}>Workflow Violations</span>
        <div style={{flex:1}}/>
        <button title="Close" onClick={onClose} style={{width:28, height:28, borderRadius:8, border:'none', background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
          <Icon name="close" size={14} color={T.gray600}/>
        </button>
      </div>
      {editing && <EditPropertyModal deal={editing.deal} prop={editing.prop} violation={editing.violation} onClose={()=>setEditing(null)}/>}
      {all.length > 0 && <RecordSchema.Provider value={schema}>
        <div style={{display:'flex', alignItems:'center', gap:8, padding:'10px 12px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
          <div style={{flex:1, minWidth:0}}><ToolbarSearch width="100%" search={search} onSearch={setSearch} placeholder="Search Violations"/></div>
          <div style={{position:'relative', flexShrink:0}}>
            <button className="hof-press" onClick={()=>setShowFilters(o => !o)} style={{...toolbarButton, border:`1px solid ${nFilters ? T.attioBlue : T.borderStrong}`, background: nFilters ? T.blueLight : '#fff', color: nFilters ? T.attioBlue : T.gray800}}>
              <Icon name="filter" size={13} color={nFilters ? T.attioBlue : T.gray600}/>{nFilters ? `Filter ${nFilters}` : 'Filters'}
            </button>
            {showFilters && <FilterModal filters={filters} setFilters={setFilters} onClose={()=>setShowFilters(false)}/>}
          </div>
          {nFilters > 0 && <button onClick={()=>setFilters(EMPTY_FILTERS())} className={LINK_CLASS} style={{border:'none', background:'transparent', color:T.gray600, fontSize:12.5, flexShrink:0, cursor:'pointer', padding:0, fontFamily:'inherit'}}>Clear All</button>}
        </div>
      </RecordSchema.Provider>}
      <div style={{flex:1, minHeight:0, overflowY:'auto', padding:12, display:'flex', flexDirection:'column', gap:12}}>
        {!every.length && <div style={{padding:'32px 8px', textAlign:'center', fontSize:13, color:T.gray400}}>{all.length ? 'No violations match' : 'No workflow violations'}</div>}
        {owners.length > 0 && (
          <button data-owner-assignments="" onClick={()=>setAssigning(true)} style={{display:'flex', alignItems:'center', gap:10, width:'100%', padding:16, border:`1px solid ${T.border}`, borderRadius:12, background:'#fff',
            cursor:'pointer', textAlign:'left', fontFamily:'inherit', flexShrink:0}}>
            <Icon name="userSwitch" size={15} color={T.red}/>
            <span style={{flex:1, minWidth:0, fontSize:14, fontWeight:600, color:T.attioText}}>Owner Assignments</span>
            <span style={{minWidth:18, height:18, padding:'0 5px', boxSizing:'border-box', borderRadius:9999, background:T.red, color:'#fff', fontSize:11, fontWeight:700,
              display:'inline-flex', alignItems:'center', justifyContent:'center'}}>{owners.length}</span>
          </button>
        )}
        {list.map(p => {
          const deal = ctx.deals.find(d => d.id === p.dealId);
          return (
            <ViolationCard key={p.id} p={p} ev={{name: deal ? deal.name : p.dealName, rule:violationRule(ctx.data, p)}} on={selected === p.id} onSelect={()=>select(p.id)}
              onResolve={()=>resolve(p)} onEvaluate={()=>evaluate(p.id)}
              editProp={deal && violationEditProperty(ctx.data, p)} onEdit={(prop)=>setEditing({deal, prop, violation:p})}/>
          );
        })}
      </div>
    </div>
  </>);
}
const VIOLATION_PANEL_W = 400;
/* Owner Assignments (the Violations panel's one card for every proposed owner): the records and the
   owner each would get, by the workflow's own logic; filtered by owner; Approve assigns the ones
   shown. No copy — the table is the whole of it. */
function OwnerAssignmentsPanel({violations, object, onClose}){
  const ctx = useWorkflowEngineCtx(), hub = useRecordHub();
  const [user, setUser] = React.useState('');
  const nameOf = (id) => userName(ctx.data, id) || 'Unknown';
  const users = [...new Set(violations.map(p => p.payload.to))].map(id => ({value:id, label:nameOf(id)})).sort((a, b) => a.label.localeCompare(b.label));
  const rows = violations.filter(p => !user || p.payload.to === user);
  const noun = typeSingular(object, 'Record'), plural = typePlural(object, 'Records');
  // Approve assigns only the records whose owner the person may assign (Assign <Record> Owner — decision 4); the others are left as proposed.
  const approve = () => { const may = rows.filter(p => !promptBlockReason(p, ctx.deals.find(d => d.id === p.dealId), ctx.data)), n = may.length, skipped = rows.length - n;
    may.forEach(p => ctx.api.completePrompt(p.id, {}));
    if(hub) hub.toast(`Owners assigned · ${n} ${(n === 1 ? noun : plural).toLowerCase()}${skipped ? ` · ${skipped} skipped (no permission)` : ''}`);
    if(n === violations.length) onClose(); else setUser(''); };
  const cell = {padding:'10px 12px', borderBottom:`1px solid ${T.border}`, minWidth:0, display:'flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText};
  const head = {...cell, background:T.headerBg, fontSize:12, fontWeight:600, color:T.attioMuted};
  return (
    <CreatePanelFrame width={PANEL_DETAIL} title="Owner Assignments" onClose={onClose} placement="fixed" zIndex={95}
      actions={<StCta label="Approve" disabled={!rows.length} onClick={approve}/>}>
      <div style={{display:'flex', flexDirection:'column', gap:12}}>
        <div style={{width:240}}><FormSelect value={user || 'all'} options={[{value:'all', label:'All Users'}, ...users]} ariaLabel="Filter by owner" onChange={(v)=>setUser(!v || v === 'all' ? '' : v)}/></div>
        <div style={{display:'grid', gridTemplateColumns:'minmax(0, 1fr) minmax(0, 1fr)', border:`1px solid ${T.border}`, borderRadius:10, overflow:'hidden'}}>
          <div style={head}>{noun}</div>
          <div style={head}>Owner</div>
          {rows.map((p, i) => { const rec = ctx.deals.find(d => d.id === p.dealId), last = i === rows.length - 1 ? {borderBottom:'none'} : null; return (
            <React.Fragment key={p.id}>
              <div style={{...cell, ...last}}><span style={{overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{(rec && rec.name) || p.dealName || `Unnamed ${noun}`}</span></div>
              <div style={{...cell, ...last}}><Avatar name={nameOf(p.payload.to)} size={20}/><span style={{overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{nameOf(p.payload.to)}</span></div>
            </React.Fragment>
          ); })}
        </div>
      </div>
    </CreatePanelFrame>
  );
}
/* The Violation Card (Violations panel; rearranged 2026-12-25, Mohsin: "a little bit more … well
   arranged … where we have action … a distinct … gray color"). Two parts. What happened, on white: the
   record — its name a link to its side panel —, the violation in one line, then one grid of facts:
   Workflow Triggered (the workflow, in red), Owner (the record owner, whose violation it is) and
   Violated By (whoever set the workflow off — `causedBy`), each person's name opening their side
   panel. What to do, on gray: Action Required with View Evaluation at its right — how the workflow
   evaluated the record (the journey, on the left) —, then each action as a full-width row. Clicking
   the card points its record out in the table or on the board (2026-12-15, Mohsin). */
function ViolationCard({p, ev, on, onSelect, onResolve, editProp, onEdit, onEvaluate}){
  return (
    // Selected: the red border only — the fill stays as it is, for contrast inside the card.
    <div data-violation-id={p.id} onClick={onSelect} style={{border:`1px solid ${on ? T.red : T.border}`, background:'#fff', borderRadius:14, cursor:'pointer', flexShrink:0, overflow:'hidden'}}>
      <div style={{padding:'14px 16px 16px', display:'flex', flexDirection:'column', gap:14}}>
        <div style={{display:'flex', flexDirection:'column', gap:4}}>
          <span onClick={e=>e.stopPropagation()} style={{alignSelf:'flex-start', display:'flex', maxWidth:'100%'}}><EventRecordLink dealId={p.dealId} name={ev.name} panel/></span>
          <ViolationExplanation p={p}/>
        </div>
        <ViolationPeople p={p} rule={ev.rule}/>
      </div>
      <div style={{padding:'12px 16px 14px', background:T.headerBg, borderTop:`1px solid ${T.border}`, display:'flex', flexDirection:'column', gap:10}}>
        <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:12}}>
          <span style={{fontSize:13, fontWeight:600, color:T.attioText}}>Action Required</span>
          {onEvaluate && <button className={LINK_CLASS} onClick={(e)=>{ e.stopPropagation(); onEvaluate(); }}
            style={{border:'none', background:'transparent', padding:0, fontFamily:'inherit', fontSize:12.5, color:T.attioText, cursor:'pointer', flexShrink:0}}>View Evaluation</button>}
        </div>
        <ViolationActions p={p} editProp={editProp} onEdit={onEdit} onResolve={onResolve}/>
      </div>
    </div>
  );
}
/* Who a violation is with and who set it off, in words: the card's Owner and Violated By, and what
   the panel's search and Filters read. */
function violationFacts(ctx, p){
  const deal = ctx.deals.find(d => d.id === p.dealId), record = (deal && deal.name) || p.dealName || '', ownerId = p.userId || (deal && deal.owner) || '', c = p.causedBy;
  return {record, ownerId, owner: ownerId ? userName(ctx.data, ownerId) || ownerId : '',
    by: !c ? '' : c.time ? c.text || 'Time' : c.workflowId ? c.name || 'A workflow' : c.via === 'form' ? `${c.formName || 'Form'} submitted`
      : c.via === 'email' ? 'Email received' : c.existing ? 'Already true when the workflow was turned on' : c.name || ''};
}
/* Owner and Violated By, on a Violation Card. Owner: the person the violation waits on — the record
   owner (it follows the record to a new owner; it was "Responsible" until Mohsin named it Owner,
   2026-12-15). Violated By: the person whose change set the workflow off; a workflow's change names
   the workflow; a timer names no one — its rule instead (Stay at Stage, not updated within …); a
   form or an email from the client names them. Violations raised before it was kept show Owner only.
   A person's name — the owner, or whoever violated it — opens their profile, the user side panel
   (contactDetail.jsx OwnerProfilePanel, as a name on the dashboard opens it); a workflow's name opens
   that workflow in the builder (Workflows → its address, so Back returns here) for someone who may
   view it. */
function ViolationPeople({p, rule}){
  const ctx = useWorkflowEngineCtx();
  const [profile, setProfile] = React.useState(null);   // the user whose side panel is open
  if(!ctx) return null;
  const {record:recName, ownerId, owner:ownerName} = violationFacts(ctx, p);
  // A user of this CRM, by id or name — only they have a side panel.
  const userOf = (id, name) => (ctx.data.users || []).find(u => (id && u.id === id) || (name && u.name === name)) || null;
  const row = (label, value) => (
    <div style={{display:'grid', gridTemplateColumns:'118px minmax(0, 1fr)', alignItems:'start', columnGap:12, minHeight:20}}>
      <span style={{fontSize:12.5, lineHeight:'20px', color:T.attioMuted, whiteSpace:'nowrap'}}>{label}</span>
      <span style={{display:'flex', alignItems:'flex-start', gap:8, minWidth:0, fontSize:13, color:T.attioText, lineHeight:'20px'}}>{value}</span>
    </div>
  );
  const person = (name, u) => (<><Avatar name={name} size={20}/>{u
    ? <button className={LINK_CLASS} onClick={(e)=>{ e.stopPropagation(); setProfile(u.id); }}
        style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', border:'none', background:'transparent', padding:0, fontFamily:'inherit', fontSize:13, color:T.attioText, textAlign:'left', cursor:'pointer'}}>{name}</button>
    : <span style={{minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{name}</span>}</>);
  const mark = (icon, text, onOpen) => (<>
    <span aria-hidden="true" style={{width:20, height:20, borderRadius:9999, background:T.headerBg, display:'inline-flex', alignItems:'center', justifyContent:'center', flexShrink:0}}><Icon name={icon} size={11} color={T.gray600}/></span>
    {onOpen
      ? <button className={LINK_CLASS} onClick={(e)=>{ e.stopPropagation(); onOpen(); }}
          style={{minWidth:0, border:'none', background:'transparent', padding:0, fontFamily:'inherit', fontSize:13, color:T.attioText, textAlign:'left', cursor:'pointer'}}>{text}</button>
      : <span style={{minWidth:0}}>{text}</span>}
  </>);
  // A workflow still there that the person may view: its builder, through the address (router.jsx).
  const workflowOpener = (id) => {
    const w = (ctx.data.workflows || []).find(x => x.id === id), r = routeNow();
    if(!w || !workflowCan('view', w) || !r || r.area !== 'crm') return null;
    return () => { window.location.hash = formatRoute({area:'crm', branch:r.branch, page:'workflows', sub:id}); };
  };
  const c = p.causedBy;
  const cause = !c ? null : c.time ? mark('clock', c.text || 'Time')
    : c.workflowId ? mark('workflows', c.name || 'A workflow', workflowOpener(c.workflowId))
    : c.via === 'form' ? mark('forms', `${recName || 'The client'} · ${c.formName || 'Form'} submitted`)
    : c.via === 'email' ? mark('envelope', `${c.name || recName || 'The client'} · Email received`)
    : c.existing ? mark('workflows', 'Already true when the workflow was turned on')
    : c.name ? person(c.name, userOf(c.userId, c.name)) : null;
  return (
    <div style={{display:'flex', flexDirection:'column', gap:8}}>
      {rule && row('Workflow Triggered', <>
        <span aria-hidden="true" style={{width:20, height:20, borderRadius:9999, background:VIOLATION_TONE.bg, display:'inline-flex', alignItems:'center', justifyContent:'center', flexShrink:0}}><Icon name="workflows" size={11} color={VIOLATION_TONE.color}/></span>
        <span style={{minWidth:0, color:VIOLATION_TONE.color}}>{rule}</span></>)}
      {row('Owner', ownerName ? person(ownerName, userOf(ownerId, ownerName)) : <span style={{color:T.gray400}}>No owner</span>)}
      {cause && row('Violated By', cause)}
      {/* Over the page (not inside the card, which moves and selects on click). */}
      {profile && ReactDOM.createPortal(<div onClick={e=>e.stopPropagation()}>
        <OwnerProfilePanel key={profile} name={profile} fixed onClose={()=>setProfile(null)}/>
      </div>, document.body)}
    </div>
  );
}
// The selected violation's evaluation, on the left of the Violations panel.
function ViolationTracePane({p, onClose}){
  const ctx = useWorkflowEngineCtx();
  const [replay, setReplay] = React.useState(0);
  const facts = eventFacts(ctx, {dealId:p.dealId, workflowId:p.workflowId, runId:p.runId, stepId:p.stepId, actionId:p.actionId});
  return (
    <div onMouseDown={e=>e.stopPropagation()} style={{position:'absolute', top:0, left:0, bottom:0, right:VIOLATION_PANEL_W, zIndex:29, background:'#fff', display:'flex', flexDirection:'column'}}>
      <div style={{display:'flex', alignItems:'center', gap:12, minHeight:52, padding:'8px 12px 8px 20px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
        {/* Centred with the workflow name beside it (the modal stacks it, top-aligned). */}
        <EventRecordLink dealId={p.dealId} name={facts.deal ? facts.deal.name : p.dealName} style={{alignSelf:'center', flexShrink:0}}/>
        <span style={{display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.red, minWidth:0}}>
          <Icon name="workflows" size={13} color={T.red}/><span style={{overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{violationRule(ctx.data, p)}</span>
        </span>
        <div style={{flex:1}}/>
        {journeyButton(()=>setReplay(n => n + 1))}
        <button title="Close" onClick={onClose} style={{width:28, height:28, borderRadius:8, border:'none', background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
          <Icon name="close" size={14} color={T.gray600}/>
        </button>
      </div>
      <div style={{flex:1, minHeight:0, overflow:'auto', paddingTop:16}}>
        <WorkflowTrace trace={facts.trace} now={facts.now} actions={facts.actions} replay={replay}/>
      </div>
    </div>
  );
}

/* A workflow's notices (App): an automatic action it ran, as a toast — View opens its Automatic
   Actions card (the bell keeps it too). A blocked move opens its card straight away (engine.event). */
function WorkflowNotices({notices, onDismiss, onView}){
  const auto = notices.find(n => n.kind === 'auto');
  React.useEffect(() => { if(!auto) return; const t = setTimeout(()=>onDismiss(auto.id), 6000); return () => clearTimeout(t); }, [auto && auto.id]);
  return auto ? <CopyToast message={`Workflow ${auto.rule}: ${auto.result} · ${auto.dealName}`}
    action={auto.event ? {label:'View', onClick:()=>{ onView(auto.event); onDismiss(auto.id); }} : undefined}/> : null;
}

/* One prompt, as its card in a modal: a Violation (Violations — Action Required). Inputs an action needs (a value, a note, a
   date) sit in the section above its button. */
/* `direct` (opened from a Violations panel card): a violation that needs a form (Create <Object>)
   opens the form itself — the card already shows the violation. Otherwise every violation opens in
   the shared modal (WorkflowEventModal), its form over it. */
function WorkflowPromptModal({promptId, onClose, hidden, direct}){
  const ctx = useWorkflowEngineCtx();
  const p = ctx && ctx.state.prompts.find(x => x.id === promptId);
  const deal = p && ctx.deals.find(d => d.id === p.dealId);
  const data = ctx && ctx.data;
  const [values, setValues] = React.useState(() => p && p.kind === 'setProperty' ? Object.fromEntries(p.payload.entries.map(e => [e.property, e.value ?? ''])) : {});
  const [sameValue, setSameValue] = React.useState(false);   // a property violation: the client's value is unchanged
  const [body, setBody] = React.useState(() => (p && p.kind === 'addNote' && p.payload.body) || '');   // a predefined note, filled in
  const [date, setDate] = React.useState(() => { const d = new Date(Date.now() + WF_DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const [time, setTime] = React.useState('');
  const [editingProp, setEditingProp] = React.useState(null);   // a violation's Edit <property>
  const [creating, setCreating] = React.useState(false);   // Create <Object>: its form, over the modal
  const [notes, setNotes] = React.useState(() => (p && p.kind === 'logMeeting' && (p.payload.meeting || {}).notes) || (p && p.kind === 'logCall' && (p.payload.call || {}).comment) || '');
  const [callOutcome, setCallOutcome] = React.useState(() => (p && p.kind === 'logCall' && (p.payload.call || {}).outcome) || '');
  const [callBack, setCallBack] = React.useState({date:'', time:''});   // Call back request: when
  const [notQualifiedReason, setNotQualifiedReason] = React.useState(null);   // Connected, not qualified: why
  const [deleting, setDeleting] = React.useState(false);   // Delete <record>: its confirmation, over the modal
  if(!p || !deal || p.status !== 'pending') return null;
  if(editingProp) return <EditPropertyModal deal={deal} prop={editingProp} violation={p} onClose={onClose}/>;
  const done = (input) => { ctx.api.completePrompt(p.id, input); onClose(); };
  const props = objectProperties(data, recordObjectOf(deal.id));
  const recordForm = () => {
    const objectId = p.payload.object;
    const owners = ownerUserOptions(data.users);   // owners are user IDs
    const initial = Object.fromEntries(Object.entries(p.payload.values || {}).map(([k, v]) => [k, ['recordOwner', 'ownerTeamLead'].includes(v) ? resolvePerson(data, deal, v) || '' : v]));
    return ReactDOM.createPortal(
      <ContactFormModal mode="add" initial={initial} properties={objectFormProperties(data, objectId)} owners={owners} stages={CONTACT_TYPE_STAGES.map(s => s.value)}
        optionsFor={RECORD_OBJECTS.includes(objectId) ? pipelineFormOptions(data, objectId) : undefined}
        adjust={RECORD_OBJECTS.includes(objectId) ? pipelineFormAdjust(data, objectId) : undefined}
        noun={objectName(data, objectId).replace(/s$/, '').toLowerCase()} zIndex={110} onCancel={direct ? onClose : ()=>setCreating(false)} onSave={(vals)=>done({values:vals})}/>, document.body);
  };
  if(p.kind === 'createRecord' && direct) return recordForm();
  const paid = p.kind === 'deleteRecord' && recordHasPayments(recordObjectOf(deal.id), deal.id);
  const deletable = p.kind === 'deleteRecord' && canDeleteRecord(deal) && !paid;
  const deleteConfirm = () => ReactDOM.createPortal(
    <div style={{position:'relative', zIndex:200}}>
      <DeleteConfirmModal contactName={deal.name} noun={objectName(data, recordObjectOf(deal.id)).replace(/s$/, '')} plans={{object:recordObjectOf(deal.id), ids:[deal.id]}} onCancel={direct ? onClose : ()=>setDeleting(false)} onConfirm={()=>done({})}/>
    </div>, document.body);
  if(p.kind === 'deleteRecord' && direct && deletable) return deleteConfirm();
  // The action's label and the inputs it needs.
  let primary = 'Save', can = true, content = null;
  if(p.kind === 'setProperty'){
    /* A violation resolves with a new value, or — ticked — with the client's value the same as now
       (the current values stay, and the confirmation is recorded). */
    const entryProps = p.payload.entries.map(e => props.find(x => x.key === e.property)).filter(Boolean);
    const current = (pr) => pr.type === 'User' ? (deal[pr.key] || '') : inputPropertyValue(pr, deal[pr.key]);
    const changed = entryProps.some(pr => String(values[pr.key] ?? '') !== String(current(pr) ?? ''));
    // Set Property Value (Track Violations): resolved at the required values — no "unchanged" confirmation.
    const requiredValue = !!p.payload.required;
    if(requiredValue) can = (p.payload.entries || []).every(e => String(values[e.property] ?? '') === String(e.value ?? ''));
    else if(p.required) can = sameValue || changed;
    const fields = entryProps.map(pr => (
      <div key={pr.key}><label style={fieldLabel}>{pr.label}</label>
        <PropertyInput prop={pr} value={sameValue ? current(pr) : (values[pr.key] ?? '')} onChange={(v)=>setValues(m => ({...m, [pr.key]:v, ...(pr.key === 'pipeline' && 'stage' in m ? {stage:''} : {})}))}
          options={propertyOptions(data, recordObjectOf(deal.id), pr, {pipeline:values.pipeline || deal.pipeline})}/></div>));   // a Deal Stage follows the Pipeline chosen here
    content = (<>
      <div aria-disabled={sameValue || undefined} {...(sameValue ? {inert:''} : {})} style={{display:'flex', flexDirection:'column', gap:14, opacity: sameValue ? .5 : 1, pointerEvents: sameValue ? 'none' : 'auto'}}>{fields}</div>
      {p.required && !requiredValue && (
        <label onClick={()=>setSameValue(v => !v)} style={{display:'flex', alignItems:'center', gap:10, fontSize:13, color:T.attioText, cursor:'pointer'}}>
          <RowCheckbox checked={sameValue} onChange={()=>setSameValue(v => !v)}/>The new value received from the client is the same.
        </label>
      )}
    </>);
  } else if(p.kind === 'clearProperty'){
    primary = `Clear ${p.payload.keys.map(k => (props.find(x => x.key === k) || {}).label).join(', ')}`;
  } else if(p.kind === 'moveStage'){
    primary = p.title;   // "Move to CCL Sent"
  } else if(p.kind === 'addNote'){
    primary = 'Add Note'; can = !!body.trim();
    content = <textarea autoFocus rows={5} value={body} onChange={e=>setBody(e.target.value)} placeholder="Write a note" aria-label="Note" style={{...fieldInput, resize:'none', lineHeight:1.5}}/>;
  } else if(p.kind === 'createTask'){
    primary = (p.payload.tasks || []).length > 1 ? 'Create tasks' : 'Create task';
    const due = (t) => new Date(t.dueAt).toLocaleString('en-US', {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
    content = (p.payload.tasks || []).map((t, i) => (
      <div key={t.id || i} style={{border:`1px solid ${T.attioLine}`, borderRadius:8, padding:'10px 12px', display:'flex', flexDirection:'column', gap:4}}>
        <div style={{fontSize:13.5, fontWeight:500, color:T.attioText}}>{t.name}</div>
        {t.description && <div style={{fontSize:12.5, color:T.attioText, lineHeight:1.45}}>{t.description}</div>}
        <div style={stTextB}>{[t.taskType || 'To-do', t.assigneeName && `Assigned to ${t.assigneeName}`, `Due ${due(t)}`].filter(Boolean).join(' · ')}</div>
      </div>
    ));
  } else if(p.kind === 'sendEmail'){
    primary = (p.payload.emails || []).some(e => !e.immediate) ? 'Schedule' : 'Send now';
  } else if(p.kind === 'scheduleMeeting'){
    const m = p.payload.meeting || {};
    primary = 'Schedule'; can = !!date && !!time;
    content = (<>
      <div style={stTextB}>{[m.title || 'Meeting', m.platform, m.duration, m.organizer && `Organizer: ${userName(data, resolvePerson(data, deal, m.organizer)) || assigneeLabel(data, m.organizer)}`].filter(Boolean).join(' · ')}</div>
      <div style={{display:'flex', gap:8}}>
        <div style={{flex:'1 1 0', minWidth:0}}><label style={fieldLabel}>Date<Req/></label><DateField required value={date} onChange={setDate}/></div>
        <div style={{flex:'1 1 0', minWidth:0}}><label style={fieldLabel}>Time<Req/></label><TimeField value={time} onChange={setTime}/></div>
      </div>
    </>);
  }
  else if(p.kind === 'logMeeting'){
    const m = p.payload.meeting || {};
    primary = 'Log Meeting';
    content = (<>
      <div style={stTextB}>{[m.title, m.platform, m.duration].filter(Boolean).join(' · ')}</div>
      <div><label style={fieldLabel}>Notes</label><textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)} style={{...fieldInput, resize:'none', lineHeight:1.5}}/></div>
    </>);
  } else if(p.kind === 'logCall'){
    const asksReason = callOutcome === CALL_NOT_QUALIFIED_OUTCOME && notQualifiedAsked(data);   // Not Qualified Reason switched on (2026-11-27)
    primary = 'Log Call'; can = !!callOutcome && (callOutcome !== CALL_BACK_OUTCOME || callBackReady(callBack)) && (!asksReason || !!notQualifiedReason);
    content = (<>
      <div><label style={fieldLabel}>Call Outcome<Req/></label><FormSelect value={callOutcome} placeholder="Select outcome" options={LOG_CALL_OUTCOMES} onChange={setCallOutcome}/></div>
      {callOutcome === CALL_BACK_OUTCOME && <CallBackFields stacked value={callBack} onChange={setCallBack}/>}
      {asksReason && <NotQualifiedReasonField stacked value={notQualifiedReason} onChange={setNotQualifiedReason} data={data}/>}
      <div><label style={fieldLabel}>Note</label><textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)} style={{...fieldInput, resize:'none', lineHeight:1.5}}/></div>
    </>);
  } else if(p.kind === 'deleteRecord' && !deletable){
    can = false;
    content = <div style={{fontSize:13, color:T.attioMuted, lineHeight:1.5}}>{paid ? `This ${recordNoun(deal.id)} has payments recorded, so it can't be deleted.` : `You don’t have permission to delete this ${recordNoun(deal.id)}. Ask someone who can delete it.`}</div>;
  }
  const submit = () => done(p.kind === 'setProperty' ? (sameValue ? {sameValue:true} : {values}) : p.kind === 'addNote' ? {body} : p.kind === 'scheduleMeeting' ? {date, time}
    : p.kind === 'logMeeting' ? {notes} : p.kind === 'logCall' ? {outcome:callOutcome, comment:notes, ...(callOutcome === CALL_BACK_OUTCOME ? {callBack} : {}), ...(callOutcome === CALL_NOT_QUALIFIED_OUTCOME ? {notQualifiedReason} : {})} : {});
  /* A Violation: Action Required — the Violation Card's actions; one that needs input shows its inputs
     and Resolve. */
  // Create <Object> has no inputs here: its button opens the form.
  const needsInput = PROMPT_NEEDS_INPUT.includes(p.kind) && !['createRecord', 'deleteRecord'].includes(p.kind);
  const facts = eventFacts(ctx, {dealId:p.dealId, workflowId:p.workflowId, runId:p.runId});
  /* Action Required: its inputs, and Resolve across the bottom (what it asks is said above); an action
     without inputs is its own row (as on the Violation Card). */
  return (
    <WorkflowEventModal title="Workflow Violation" tone={EVENT_TONES.violation} facts={facts} name={deal.name} rule={violationRule(data, p)} lead={<ViolationExplanation p={p}/>}
      sectionTitle="Action Required" hidden={hidden} onClose={onClose} overlays={(creating && recordForm()) || (deleting && deleteConfirm())}
      restriction={null} explain={<ExplainWorkflow facts={facts} noun={recordNoun(deal.id)}/>}
      footer={needsInput && <button className="hof-press" onClick={can ? submit : undefined} disabled={!can} style={eventFooterBtn(can)}>Resolve</button>}>
      {needsInput ? content : p.kind === 'deleteRecord' && !deletable ? content : (
        <div style={{display:'flex', flexDirection:'column', gap:8}}>
          <ViolationActions p={p} editProp={violationEditProperty(data, p)} onEdit={setEditingProp}
            onResolve={p.kind === 'createRecord' ? ()=>setCreating(true) : p.kind === 'deleteRecord' ? ()=>setDeleting(true) : p.kind === 'initiateCall' ? ()=>{ onClose(); startViolationCall(ctx, p); } : submit}/>
        </div>
      )}
    </WorkflowEventModal>
  );
}

/* The header bell — the notification centre: the signed-in user's violations and notifications.
   Since 2026-11-23 (notifications.jsx) each notification is unread until it's clicked (a blue dot),
   Mark All as Read reads them all, and Notification Settings opens Settings → Notifications; a
   notification's row, its actions (Open, Undo) and the panel it opens are NotificationRow and
   NotificationPanel. One a preset sent on push or email only isn't listed here. */
function WorkflowBell(){
  const ctx = useWorkflowEngineCtx(), hub = useRecordHub();
  const [open, setOpen] = React.useState(false);
  const [detail, setDetail] = React.useState(null);   // the notification open in its panel (id)
  const me = ctx && ctx.currentUserId;
  const prompts = pendingPrompts(ctx, p => p.userId === me);
  const notes = ctx ? ctx.state.notifications.filter(n => n.userId === me && (!n.channels || n.channels.inApp)) : [];
  const unread = prompts.length + notes.filter(n => !n.read).length;
  // Motion (2026-12-04): a new notification swings the bell once (600 ms).
  const bellIcon = React.useRef(null);
  useBump(bellIcon, unread, BELL_SWING, 600, (was, now) => now > was);
  const items = [...prompts.map(p => ({kind:'prompt', at:p.createdAt, p})), ...notes.map(n => ({kind:'note', at:n.at, n}))].sort((a, b) => b.at - a.at).slice(0, 30);
  /* A sale (2026-11-23 — notifications.jsx, "<name> made a sale"): the bell sits on an orange ground,
     the Time Clock's on-break orange, until the panel is opened. */
  const saleNew = notes.filter(n => n.kind === 'sale' && !n.saleSeen);
  const toggle = () => { if(!open) saleNew.forEach(n => ctx.api.patchNotification(n.id, {saleSeen:true})); setOpen(o => !o); };
  return (
    <div style={{position:'relative', display:'flex'}}>
      {/* As every header icon (app.jsx HEADER_ICON); something unread is a red dot, how many is in its tooltip (2026-12-23). */}
      <button data-tip={unread ? `Notifications · ${unread} new` : 'Notifications'} aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} onMouseDown={e=>e.stopPropagation()} onClick={toggle}
        style={{position:'relative', width:30, height:28, borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center', border:'none', background: saleNew.length ? '#FFE8D4' : 'transparent', padding:0, cursor:'pointer'}}>
        <span ref={bellIcon} style={{position:'relative', display:'flex', transformOrigin:'50% 1px'}}><Icon name="notification" size={17} color={T.attioText}/></span>
        {unread > 0 && <span aria-hidden="true" style={{position:'absolute', top:4, right:6, width:7, height:7, borderRadius:9999, background:T.red, boxShadow:'0 0 0 1.5px #fff'}}/>}
      </button>
      <MenuShell open={open} onClose={()=>setOpen(false)} anchorRight width={380}>
        <div style={{display:'flex', alignItems:'center', gap:12, padding:'6px 10px 8px'}}>
          <span style={{flex:1, fontSize:13, fontWeight:600, color:T.attioText}}>Notifications</span>
          {notes.some(n => !n.read) && <button className={LINK_CLASS} onClick={()=>ctx.api.markRead(me)} style={{border:'none', background:'transparent', padding:0, fontSize:12.5, fontFamily:'inherit', cursor:'pointer'}}>Mark All as Read</button>}
        </div>
        {!items.length && <div style={{padding:'14px 10px 16px', fontSize:12.5, color:T.gray400}}>No notifications yet</div>}
        <div style={{maxHeight:440, overflowY:'auto', display:'flex', flexDirection:'column', gap:2}}>
          {items.map(it => it.kind === 'prompt' ? (
            <div key={it.p.id} onClick={()=>{ setOpen(false); ctx.openPrompt(it.p.id); }} style={{display:'flex', alignItems:'flex-start', gap:12, padding:'12px 10px', borderRadius:10, cursor:'pointer'}}>
              <span aria-hidden="true" style={{width:30, height:30, borderRadius:10, flexShrink:0, display:'inline-flex', alignItems:'center', justifyContent:'center', background:'linear-gradient(140deg, #E5484D26, #E5484D12)', boxShadow:'inset 0 0 0 1px #E5484D1F'}}><Icon name="warning" size={15} color="#E5484D"/></span>
              <div style={{minWidth:0, flex:1, display:'flex', flexDirection:'column', gap:6}}>
                <div style={{fontSize:13, lineHeight:1.45, color:T.attioText, fontWeight:500}}>Workflow violation on {it.p.dealName}: {it.p.title}</div>
                <div style={{fontSize:12.5, color:T.gray600}}>{fmtWhen(it.at)}</div>
              </div>
            </div>
          ) : <NotificationRow key={it.n.id} n={it.n} close={()=>setOpen(false)} onDetail={()=>{ setOpen(false); setDetail(it.n.id); }}/>)}
        </div>
        {hub && hub.openPage && <div style={{borderTop:`1px solid ${T.border}`, margin:'4px 2px 0', padding:'8px 8px 4px'}}>
          <button className={LINK_CLASS} onClick={()=>{ setOpen(false); openSettingsPage('settings.notifications'); }} style={{border:'none', background:'transparent', padding:0, fontSize:12.5, fontFamily:'inherit', cursor:'pointer'}}>Notification Settings</button>
        </div>}
      </MenuShell>
      {detail && <NotificationPanel id={detail} onClose={()=>setDetail(null)}/>}
    </div>
  );
}

Object.assign(window, {withUndo, RevertPanel, WorkflowViolationsTab, workflowViolationsOf, workflowToRevert, sampleViolations, allowDirectOwner, stageHandoverNote, pendingHandover, sequenceSendTimes, sequenceSkipsWeekends, withoutPropertyHistory, STATUS_PILLS, sequenceSchedules, violationTargets, RecordViolationsProvider, useRecordViolations, ViolationMark, ViolationNotice, AutomationNotice, recordAutomations, recordObjectOf, recordKey, recordNoun, ACTIVITY_RECORD_OBJECTS, withSeeded, PROPERTY_CHANGE_OPERATORS, PROPERTY_CHANGE_UNITS, triggerPropertyOperators, isChangeOp, conditionsValid, triggerConditionComplete, TriggerPropertyCondition, CONDITION_OPERATORS, conditionKind, useWorkflowEngine, WorkflowEngineCtx, useWorkflowEngineCtx, WF_SAVED, reviveActivities, withStageEntry, ConditionsEditor, WorkflowRuns,
  DealPromptMarker, WorkflowPromptModal, WorkflowBell, ViolationsButton, ViolationPanel, WorkflowNotices, AutomaticActionModal, workflowExpectations, workflowContextPath, orderedStages, stageMoveDirection, workflowTitle, conditionFields, evalConditions});
