/* HOF Pulse ERP — Data Management: Objects, Associations, Properties (initial infrastructure).

   Object      — a CRM business entity (a table with its own CRUD): Contacts, Deals and Customers
                 for now (Forms and Services were removed; the `contacts` Object is named Leads in the UI
                 since 2026-11-19 — withLeadNames). Settings / system entities (Users, Seats, Teams, Permission
                 Presets) are not Objects. Each Object belongs to a navigation GROUP (Marketing,
                 Pre-Sales, Sales, Tools, Administrative), which decides where it appears in the main CRM
                 navigation (navWithObjects, nav.jsx).
   Association — a relationship between two Objects, typed One-to-many / Many-to-one /
                 Many-to-many. Stored once ({a, b, type}, the type read from a's side); b sees the
                 inverse. Any Object can be associated with any other, and every type can be
                 changed (2026-11-13) — the records follow it (linkRule, canLink); a stricter type
                 is blocked while existing links would break it.
   Property    — a field with a type that decides its input control, belonging to exactly ONE
                 Object: each Object has its own property instances (Contact Status and Deal Status
                 are separate properties with their own values / configuration). A property carries
                 its Object's settings: AVAILABLE DURING CREATION (shown on the creation form) and
                 MANDATORY (required there). A property can exist without being available during
                 creation — for values that come from forms, enrichment, integrations or automation
                 (sources not defined yet). Name and Contact Owner on Contacts are locked on.

   Pipeline    — a configurable lifecycle belonging to ONE Object, with ordered stages. Leads
                 (since 2026-11-27), Deals and Customers reference a manual pipeline and a stage of
                 it (Pipeline → Stages → Record); a property-based pipeline (Leads' Type of Lead)
                 follows a property's values. A record type's Pipeline / Stage properties show only
                 while it has a manual pipeline (propertyShown).

   General properties (2026-11-27): Leads, Deals and Customers have the same built-in Status,
   Company, Created Date (date and time), Owner Assignment Date, Last Contacted, Next Activity Date
   and Lost Reason (SHARED_PROPERTY_KEYS; added once to saved settings — `sharedPropertiesV2`).

   Contacts and Deals have properties; each Object's creation form is built from them
   (ContactFormModal, contactActions.jsx). Not defined yet: what the Associated Objects count
   opens, editing an Object, group management, and the enrichment / integration sources.

   Not Qualified Reason (2026-11-20): a built-in Lead property (NOT_QUALIFIED_REASONS), added once
   to settings saved before it (`notQualifiedReasonProperty`) — as Lost Reason was on Deals.

   Referred By (2026-11-23): a built-in, system-generated property on Leads and Deals (key
   `referrer`) — the name of the record a referral was created from, read from the record's
   `referredBy` {object, id} (referrerOf / referralsOf); added once to settings saved before it
   (`referredByProperty`).

   Enabled (2026-11-27): Settings → Properties has an Enabled switch on each built-in Lead, Deal and
   Customer property (`disabled:true` when off — not `archived`); off, objectProperties leaves it out,
   so every form, table, filter, card, panel, Highlight and workflow drops it, and it isn't asked for
   (propertyOn: Lost Reason, Not Qualified Reason). Name, owner, pipeline and stage stay on
   (ALWAYS_ENABLED_KEYS). withReachFrom: a record created from another takes its email and phone;
   carriedValues (2026-12-23): and the values of the properties both types keep under the same name. */

/* The property types (propertyTypes.jsx — each type's input, value, display, validation and
   operators): the ones a property can be created with, the ones with options to configure, and
   the system-only ones (a record's pipeline and its stage). */
const PROPERTY_TYPES = CREATABLE_PROPERTY_TYPES;
const CHOICE_TYPES = ['Single Selection', 'Multi-Selection'];
const SYSTEM_PROPERTY_TYPES = ['Pipeline', 'Pipeline stage'];
const RELATIONSHIP_TYPES = ['One-to-many', 'Many-to-one', 'Many-to-many'];
const inverseRelationship = (t) => t === 'One-to-many' ? 'Many-to-one' : t === 'Many-to-one' ? 'One-to-many' : t;
const OBJECT_GROUPS = ['Marketing', 'Pre-Sales', 'Sales', 'Tools', 'Administrative'];

const DEFAULT_OBJECTS = [
  {id:'contacts',  name:'Leads',     group:'Pre-Sales', mergeReporting:true},
  {id:'deals',     name:'Deals',     group:'Pre-Sales'},
  {id:'customers', name:'Customers', group:'Sales'},
];
// Objects that were defaults before and are removed from saved settings (they never had records).
const REMOVED_DEFAULT_OBJECTS = ['forms', 'service'];
/* Every link is optional — each record exists on its own. The defaults (each type can be changed):
     Contacts → Deals      One-to-many: a contact has many deals, a deal at most one contact (deal.contactIds).
     Contacts → Customers  One-to-many: a contact has many customers, a customer at most one contact (customer.contactIds).
     Deals → Customers     One-to-many: a deal has many customers, a customer at most one deal (customer.dealIds). */
const DEFAULT_ASSOCIATIONS = [
  {id:'as-contacts-deals',     a:'contacts',  b:'deals',     type:'One-to-many'},
  {id:'as-contacts-customers', a:'contacts',  b:'customers', type:'One-to-many'},
  {id:'as-deals-customers',    a:'deals',     b:'customers', type:'One-to-many'},
];

/* The defined properties of Contacts, Deals and Customers. Some are entered by people (available
   during creation where marked); the rest are system-generated (`auto`): set by the system, never
   on a form, not editable. `derived`: a system-generated value worked out from other records or
   the record's history each time it's shown (Associated Deal, Last Activity Date…) — not stored.
   `archived`: a property that isn't one of the defined ones any more — hidden everywhere, its
   values kept (Settings → Properties can restore it).

   Contacts. Full Name and Contact Owner are mandatory and locked. Contact Owner is a User (stored
   as the user's ID). Contact Type drives the Types of Contact pipeline (its options are that
   pipeline's stages). Lead Source is set when the contact comes in (Manual, Meta Form).
   Not Qualified Reason (2026-11-20): why a lead doesn't qualify — asked when a call's outcome is
   Connected, not qualified (activityCards.jsx NotQualifiedReasonField) and set on the lead from
   it; its options are editable like any other property's. */
const NOT_QUALIFIED_REASONS = ['Age', 'Budget', 'Education', 'Nationality', 'Not Interested', 'Already Applied Elsewhere'];
/* Lost Reason (2026-11-20; on every record type since 2026-11-27): why a record was lost — asked when
   a person moves it into a Lost stage (board.jsx withLostReason); kept when it moves out again. Its
   options are editable per record type like any other property's. */
const LOST_REASONS = ['Not Eligible', 'Too Expensive', 'Chose Another Consultant', 'Not Responding', 'Changed Plans', 'Other'];
// Status — Customers' options, and Deals' too (2026-11-27); Leads keep LEAD_STATUSES.
const CUSTOMER_STATUSES = ['Active', 'On Hold', 'Closed'];
/* The general built-in properties every record type has (2026-11-27, Mohsin: Leads, Deals and
   Customers are the same kind of record): Status, Company, Created Date (date and time), Owner
   Assignment Date, Last Contacted, Next Activity Date and Lost Reason — and, while the record type
   has a manual pipeline, its Pipeline and Stage (propertyShown). The keys stay as stored
   (`leadStatus` on Leads, `status` on Deals and Customers). Saved settings take them once
   (`sharedPropertiesV2`, migrateDataModel). */
const SHARED_PROPERTY_KEYS = ['pipeline', 'stage', 'status', 'leadStatus', 'company', 'created', 'ownerAssigned', 'lastContacted', 'nextActivity', 'lostReason'];
const CONTACT_PROPERTY_SETUP = {
  name:          {type:'Avatar',           onCreate:true, mandatory:true, locked:true, formLabel:'Full Name', placeholder:'Full name'},
  email:         {type:'Email',            onCreate:true, half:true, placeholder:'name@company.com'},
  phone:         {type:'Phone Number',     onCreate:true, half:true},
  country:       {type:'Country'},
  city:          {type:'Single-Line Text'},
  contactType:   {type:'Single Selection', onCreate:true, placeholder:'Select lead type', options:CONTACT_TYPE_STAGES.map(s => s.value)},
  // A lead's manual pipeline and its stage there (2026-11-27) — shown while Leads have a manual pipeline.
  pipeline:      {type:'Pipeline',         onCreate:true, mandatory:true, locked:true, half:true},
  stage:         {type:'Pipeline stage',   onCreate:true, mandatory:true, locked:true, half:true},
  jobTitle:      {type:'Single-Line Text'},
  company:       {type:'Single-Line Text'},
  industry:      {type:'Single Selection', options:CONTACT_INDUSTRIES},
  source:        {type:'Single Selection', options:CONTACT_SOURCES, locked:true, auto:true},
  leadStatus:    {type:'Single Selection', options:LEAD_STATUSES},
  notQualifiedReason: {type:'Single Selection', options:NOT_QUALIFIED_REASONS},
  lostReason:    {type:'Single Selection', options:LOST_REASONS},
  owner:         {type:'User',             onCreate:true, mandatory:true, locked:true, placeholder:'Select owner'},
  ownerAssigned: {type:'Date', locked:true, auto:true, derived:true},
  deals:         {type:'Single-Line Text', locked:true, auto:true, derived:true},
  customers:     {type:'Single-Line Text', locked:true, auto:true, derived:true},
  created:       {type:'Timestamp', locked:true, auto:true},
  lastActivity:  {type:'Date', locked:true, auto:true},
  lastContacted: {type:'Date', locked:true, auto:true},
  nextActivity:  {type:'Date', locked:true, auto:true, derived:true},
  lifecycle:     {type:'Single Selection', options:[...new Set(SAMPLE_CONTACTS.map(c => c.lifecycle).filter(Boolean))], archived:true},
};
/* Deals. Deal Name, Deal Pipeline, Deal Stage and Deal Owner are mandatory and locked. Deal
   Pipeline is the deal's one manual pipeline; Deal Stage, its stage there. Actual Close Date is set
   when the deal reaches Deal Won or Deal Lost and cleared if it moves back out. Currency is
   archived: it's entered with Deal Amount (amountCurrencyKey, propertyTypes.jsx), starting at
   the default currency. */
const DEAL_TYPES = ['New Business', 'Existing Business'];
const DEAL_PROPERTY_SETUP = [
  {key:'name',      label:'Deal Name',     type:'Avatar',           onCreate:true, mandatory:true, locked:true, placeholder:'e.g. Ali Khan', width:220},
  // Email and Phone Number: filled in from the contact a deal is created from (editable).
  {key:'email',     label:'Email',         type:'Email',            onCreate:true, placeholder:'name@company.com', width:240},
  {key:'phone',     label:'Phone Number',  type:'Phone Number',     onCreate:true, width:170},
  {key:'pipeline',  label:'Deal Pipeline', type:'Pipeline',         onCreate:true, mandatory:true, locked:true, half:true, width:170},
  {key:'stage',     label:'Deal Stage',    type:'Pipeline stage',   onCreate:true, mandatory:true, locked:true, half:true, width:190},
  {key:'dealType',  label:'Deal Type',     type:'Single Selection', options:DEAL_TYPES, width:160},
  {key:'status',    label:'Status',        type:'Single Selection', options:CUSTOMER_STATUSES, width:160},
  {key:'company',   label:'Company',       type:'Single-Line Text', width:200},
  {key:'owner',     label:'Deal Owner',    type:'User',             onCreate:true, mandatory:true, locked:true, width:190},
  {key:'source',    label:'Deal Source',   type:'Single Selection', options:CONTACT_SOURCES, locked:true, auto:true, width:150},
  {key:'closeDate', label:'Expected Close Date', type:'Date',       onCreate:true, half:true, width:200},
  {key:'actualCloseDate', label:'Actual Close Date', type:'Timestamp', locked:true, auto:true, width:200},
  {key:'lostReason', label:'Lost Reason',  type:'Single Selection', options:LOST_REASONS, width:200},
  {key:'created',   label:'Created Date',  type:'Timestamp',        locked:true, auto:true, width:200},
  {key:'lastActivity', label:'Last Activity Date', type:'Date',     locked:true, auto:true, derived:true, width:170},
  {key:'ownerAssigned', label:'Owner Assignment Date', type:'Date',  locked:true, auto:true, derived:true, width:230},
  {key:'lastContacted', label:'Last Contacted', type:'Date',         locked:true, auto:true, derived:true, width:170},
  {key:'nextActivity', label:'Next Activity Date', type:'Date',     locked:true, auto:true, derived:true, width:170},
  {key:'amount',    label:'Deal Amount',   type:'Number',           onCreate:true, half:true, width:150},
  {key:'contact',   label:'Associated Lead',     type:'Single-Line Text', locked:true, auto:true, derived:true, width:190},
  {key:'customers', label:'Associated Customer', type:'Single-Line Text', locked:true, auto:true, derived:true, width:200},
  // Currency on its own beside Deal Amount (a Number): a currency-only Currency property.
  {key:'currency',  label:'Currency',      type:'Currency', currencyOnly:true, locked:true, auto:true, archived:true, width:120},
];
/* Customers. Customer Name, Customer Pipeline, Customer Stage and Customer Owner are mandatory and
   locked. Customer Pipeline is the customer's one manual pipeline (Settings → Pipelines); Customer
   Stage, its stage there. Customer Source (how it came in: a Deal, a Contact, Manual, Meta Form)
   and Customer Since (the day it became a customer) are set when the customer is created. */
const CUSTOMER_SOURCES = ['Deal', 'Lead', 'Manual', 'Meta Form', 'Website Form'];
/* Form Name and Form Submission Date: the form submission that created the record (Marketing →
   Forms; each submission creates its record) — worked out from that submission, on Contacts,
   Deals and Customers alike. */
const FORM_RECORD_PROPERTIES = [
  {key:'formName',        label:'Form Name',            type:'Single-Line Text', locked:true, auto:true, derived:true, width:200},
  {key:'formSubmittedAt', label:'Form Submission Date', type:'Timestamp',        locked:true, auto:true, derived:true, width:200},
];
const formRecordProperties = (objectId) => FORM_RECORD_PROPERTIES.map(p => ({...p, system:true, objectId, onCreate:false, mandatory:false}));
/* Owner Assigned By (2026-11-16): who gave the record its current owner — a person, or a workflow
   by name — on Contacts, Deals and Customers alike. Worked out from the owner history
   (contactDetail.jsx ownerDates), never edited. */
const ownerRecordProperty = (objectId) => ({key:'ownerAssignedBy', label:'Owner Assigned By', type:'Single-Line Text', system:true, objectId,
  onCreate:false, mandatory:false, locked:true, auto:true, derived:true, width:200});
/* Merge Status: the system's duplicate check (merge.jsx) — records of the same type sharing an email
   or phone. The newest of them is Form Refill (a form submission created it) or Duplicate (added
   any other way); the oldest, and every record with no match, Unique — or Merged, once other
   records were merged into it (2026-11-13; until it's split again). Worked out, never edited. */
/* Split (2026-11-27): the records a split brought back read Split — until they're merged again or
   kept separate — with a Merge action beside the value (merge.jsx MergeStatusValue). */
const MERGE_STATUSES = ['Unique', 'Duplicate', 'Form Refill', 'Merged', 'Split'];
const mergeRecordProperty = (objectId) => ({key:'mergeStatus', label:'Merge Status', type:'Single Selection', options:MERGE_STATUSES, system:true, objectId,
  onCreate:false, mandatory:false, locked:true, auto:true, derived:true, width:150});
/* Referred By (2026-11-23), on Leads and Deals: the record a referral lead or deal was created from
   (Create Referral Lead / Deal) — its name, worked out from the record's link (`referredBy`
   {object, id}; referrerOf below), never edited. The property's key is `referrer`: the name shown,
   as Associated Lead (`contact`) is to `contactIds`. */
const REFERRAL_OBJECTS = ['contacts', 'deals'];
const referrerRecordProperty = (objectId) => ({key:'referrer', label:'Referred By', type:'Single-Line Text', system:true, objectId,
  onCreate:false, mandatory:false, locked:true, auto:true, derived:true, width:200});
const CUSTOMER_PROPERTY_SETUP = [
  {key:'name',    label:'Customer Name',  type:'Avatar',           onCreate:true, mandatory:true, locked:true, formLabel:'Customer Name', placeholder:'Full name', width:220},
  {key:'pipeline', label:'Customer Pipeline', type:'Pipeline',     onCreate:true, mandatory:true, locked:true, half:true, width:190},
  {key:'stage',   label:'Customer Stage', type:'Pipeline stage',   onCreate:true, mandatory:true, locked:true, half:true, width:190},
  {key:'status',  label:'Status',         type:'Single Selection', options:CUSTOMER_STATUSES, width:160},
  {key:'owner',   label:'Customer Owner', type:'User',             onCreate:true, mandatory:true, locked:true, placeholder:'Select owner', width:190},
  {key:'source',  label:'Customer Source', type:'Single Selection', options:CUSTOMER_SOURCES, locked:true, auto:true, width:160},
  {key:'customerSince', label:'Customer Since', type:'Date',       locked:true, auto:true, width:160},
  {key:'contact', label:'Associated Lead', type:'Single-Line Text', locked:true, auto:true, derived:true, width:190},
  {key:'deals',   label:'Associated Deal', type:'Single-Line Text', locked:true, auto:true, derived:true, width:200},
  {key:'company', label:'Company',        type:'Single-Line Text', width:200},
  {key:'created', label:'Created Date',   type:'Timestamp',        locked:true, auto:true, width:200},
  {key:'lastActivity', label:'Last Activity Date', type:'Date',    locked:true, auto:true, derived:true, width:170},
  {key:'ownerAssigned', label:'Owner Assignment Date', type:'Date', locked:true, auto:true, derived:true, width:230},
  {key:'lastContacted', label:'Last Contacted', type:'Date',        locked:true, auto:true, derived:true, width:170},
  {key:'nextActivity', label:'Next Activity Date', type:'Date',    locked:true, auto:true, derived:true, width:170},
  {key:'lostReason', label:'Lost Reason',  type:'Single Selection', options:LOST_REASONS, width:200},
  // Email and Phone Number: carried over from the contact or deal a customer is created from.
  {key:'email',   label:'Email',          type:'Email',            onCreate:true, placeholder:'name@company.com', width:240},
  {key:'phone',   label:'Phone Number',   type:'Phone Number',     onCreate:true, width:170},
];
/* Users: the user-managed properties every user has (Settings → Users & Teams → a user) — more
   can be added in Settings → Properties. The metrics beside them are system-generated.
   The user profile (2026-12-10, Mohsin): Full Name is one (the user's `name` — one name across the
   Organization; required, can't be removed), and Designation a Single Selection — its options start
   as the branch's Permission Presets' names (migrateDataModel). Who may edit which: Settings &
   Administration → Users → Edit User and Edit Own Profile (usersTeams.jsx userPropEditCan). */
const USER_PROPERTY_SETUP = [
  {key:'name',        label:'Full Name',   type:'Single-Line Text', locked:true, mandatory:true},
  {key:'country',     label:'Country',     type:'Country'},
  {key:'language',    label:'Language',    type:'Language'},
  {key:'designation', label:'Designation', type:'Single Selection', options:[]},
];
const userDefaultProperties = () => USER_PROPERTY_SETUP.map(({locked = false, mandatory = false, ...p}) => ({...p, system:true, objectId:'users', onCreate:false, mandatory, locked}));
const customerDefaultProperties = () => CUSTOMER_PROPERTY_SETUP.map(({onCreate = false, mandatory = false, locked = false, ...p}) => ({...p, system:true, objectId:'customers', onCreate, mandatory, locked}));
const DEFAULT_PROPERTIES = () => [
  ...CONTACT_PROPERTIES.map(p => {
    const {type, onCreate = false, mandatory = false, locked = false, ...display} = CONTACT_PROPERTY_SETUP[p.key] || {type:'Single-Line Text'};
    return {key:p.key, label:p.label, type, system:true, ...display, objectId:'contacts', onCreate, mandatory, locked};
  }),
  ...DEAL_PROPERTY_SETUP.map(({onCreate = false, mandatory = false, locked = false, ...p}) => ({...p, system:true, objectId:'deals', onCreate, mandatory, locked})),
  ...customerDefaultProperties(),
  ...['contacts', 'deals', 'customers'].flatMap(formRecordProperties),
  ...['contacts', 'deals', 'customers'].map(ownerRecordProperty),
  ...['contacts', 'deals', 'customers'].map(mergeRecordProperty),
  ...REFERRAL_OBJECTS.map(referrerRecordProperty),
  ...userDefaultProperties(),
];
/* Settings saved before: Forms and Services go (with anything of theirs); the Customers–Deals
   association is Deals → Customers (One-to-many); Customers
   gets its properties; the Lead stages and Lead Status go; Customer Lifecycle gives way to the
   two service pipelines (added as new sample pipelines). Nothing
   that still exists is removed, and an Object deleted since isn't brought back. */
// The version of the defined Contact, Deal and Customer properties (migrateDataModel applies it once).
const PROPERTY_SET_VERSION = 2;
/* The `contacts` object is called Lead / Leads (2026-11-19). Once (`leadNames`), settings saved
   before take the new names wherever they still read as the old defaults: the object's name
   (Contacts → Leads), the built-in labels below, the Type of Lead pipeline, the Customer Source
   option and the Fetch Property chips in email templates and sequences ("Contact · Full Name").
   A name changed in Settings since stays as it is, and a later rename sticks. Code ids stay
   `contacts`, `contactType`, `typesOfContact`. HOF Partners (no `contacts` object; its Deals are
   Leads) is left as it is. */
const LEAD_LABELS = {'Contact Owner':'Lead Owner', 'Contact Type':'Type of Lead', 'Type of Contact':'Type of Lead', 'Types of Contact':'Type of Lead',
  'Associated Contact':'Associated Lead', 'Contact Temperature':'Lead Temperature'};
const LEAD_PROPERTY_LABELS = {'contacts:owner':['Contact Owner'], 'contacts:contactType':['Contact Type', 'Type of Contact', 'Types of Contact'],
  'deals:contact':['Associated Contact'], 'customers:contact':['Associated Contact']};
// A Fetch Property label as it read before ("Contact · Contact Owner") → as it reads now ("Lead · Lead Owner").
const leadTokenLabel = (label) => String(label).replace(/^Contact · /, 'Lead · ').replace(/ · ([^·]+)$/, (m, l) => ` · ${LEAD_LABELS[l.trim()] || l}`);
// The chips in an email's HTML (data-token spans) and the {{…}} labels in a subject or text.
const withLeadTokens = (s) => String(s).replace(/(<span[^>]*\sdata-token="[^"]*"[^>]*>)([^<]*)(<\/span>)/g, (m, a, label, b) => a + leadTokenLabel(label) + b)
  .replace(/\{\{(\s*)([^{}]+?)(\s*)\}\}/g, (m, a, label, b) => `{{${a}${leadTokenLabel(label)}${b}}}`);
const deepLeadTokens = (v) => typeof v === 'string' ? (/Contact · /.test(v) ? withLeadTokens(v) : v) : Array.isArray(v) ? v.map(deepLeadTokens)
  : v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepLeadTokens(x)])) : v;
const withLeadNames = (d) => {
  if(d.leadNames) return d;
  const old = (p) => (LEAD_PROPERTY_LABELS[`${p.objectId}:${p.key}`] || []).includes(p.label);
  return {...d, leadNames:true,
    objects:(d.objects || []).map(o => o.id === 'contacts' && o.name === 'Contacts' ? {...o, name:'Leads'} : o),
    properties:(d.properties || []).map(p => {
      let q = old(p) ? {...p, label:LEAD_LABELS[p.label]} : p;
      if(q.objectId === 'contacts' && q.key === 'contactType' && q.placeholder === 'Select contact type') q = {...q, placeholder:'Select lead type'};
      if(q.objectId === 'customers' && q.key === 'source' && (q.options || []).includes('Contact')) q = {...q, options:q.options.map(x => x === 'Contact' ? 'Lead' : x)};
      return q;
    }),
    pipelines:(d.pipelines || []).map(p => p.id === 'typesOfContact' && p.label === 'Types of Contact' ? {...p, label:'Type of Lead'} : p),
    ...(d.emailTemplates ? {emailTemplates:deepLeadTokens(d.emailTemplates)} : {}),
    ...(d.emailSequences ? {emailSequences:deepLeadTokens(d.emailSequences)} : {})};
};
const migrateDataModel = (d0) => {
  // Lead / Leads, once (withLeadNames above).
  const d1 = withLeadNames(d0);
  /* Leads is always Leads (Mohsin 2026-11-27): a `contacts` object still named Contact / Contacts
     (renamed back after 2026-11-19, or never migrated) takes the name once more. */
  const d = d1.leadNamesV2 ? d1 : {...d1, leadNamesV2:true,
    objects:(d1.objects || []).map(o => o.id === 'contacts' && ['Contact', 'Contacts'].includes(String(o.name).trim()) ? {...o, name:'Leads'} : o)};
  // The Automation navigation group is Administrative.
  const objects = (d.objects || []).filter(o => !REMOVED_DEFAULT_OBJECTS.includes(o.id)).map(o => o.group === 'Automation' ? {...o, group:'Administrative'} : o)
    // Contacts start with Merge Cases Reporting on (2026-11-13); one switch (an earlier build had a second, `merge`).
    .map(({merge:_, ...o}) => o.id === 'contacts' && o.mergeReporting === undefined ? {...o, mergeReporting:true} : o);
  const has = (id) => objects.some(o => o.id === id);
  const associations = (d.associations || [])
    .map(a => a.id === 'as-customers-deals' ? {id:'as-deals-customers', a:'deals', b:'customers', type:'One-to-many'} : a)
    .filter(a => has(a.a) && has(a.b));
  /* The Types of Contact pipeline and property lose the Lead stages (Lead isn't part of the object
     model). Lead Status is a defined Contact property again (contacts kept their values). */
  /* Properties saved without a key were damaged by an earlier build (its default properties lost
     their keys): they're dropped, and that Object's default properties come back. */
  const damaged = new Set((d.properties || []).filter(p => !p.key).map(p => p.objectId));
  const restored = DEFAULT_PROPERTIES().filter(dp => damaged.has(dp.objectId) && !(d.properties || []).some(p => p.key && p.objectId === dp.objectId && p.key === dp.key));
  let properties = [...(d.properties || []).filter(p => p.key), ...restored].filter(p => has(p.objectId) || p.objectId === 'users')
    .map(p => p.objectId === 'contacts' && p.key === 'contactType' && p.options ? {...p, options:p.options.filter(o => !REMOVED_CONTACT_STAGES.includes(o))} : p)
    // Placeholders read "Select <thing>" (Types of Contact's was "No stage").
    .map(p => p.placeholder === 'No stage' ? {...p, placeholder:'Select lead type'} : p)
    // Owner Assignment Date is one name across Contacts, Deals and Customers (was Contact Owner / Deal / Customer Assignment Date).
    .map(p => p.key === 'ownerAssigned' && ['Contact Owner Assignment Date', 'Deal Assignment Date', 'Customer Assignment Date'].includes(p.label) ? {...p, label:'Owner Assignment Date'} : p)
    // Expected Close Date is a date, no time (2026-11-11), once: saved as Date & Time it becomes a Date.
    .map(p => d.closeDateDay || p.objectId !== 'deals' || p.key !== 'closeDate' || propertyTypeId(p.type) !== 'Timestamp' ? p : {...p, type:'Date'})
    // A Contact's, Deal's and Customer's name is an Avatar property (2026-11-19): the name and its photo.
    .map(p => p.key === 'name' && ['contacts', 'deals', 'customers'].includes(p.objectId) && p.type !== 'Avatar' ? {...p, type:'Avatar'} : p);
  /* Once, for settings saved before the defined Contact, Deal and Customer properties: each record
     type's defined properties in their order — a saved one keeps its values and settings but takes
     its defined name, and becomes system-generated or archived where defined — then any custom
     ones. Later renames, restores and changes are kept. */
  if((d.propertySet || 0) < PROPERTY_SET_VERSION){
    const defs = DEFAULT_PROPERTIES();
    ['contacts', 'deals', 'customers'].filter(has).forEach(obj => {
      const saved = properties.filter(p => p.objectId === obj), mine = defs.filter(p => p.objectId === obj);
      const merged = [...mine.map(dp => {
        const s = saved.find(x => x.key === dp.key);
        if(!s) return dp;
        return {...s, label:dp.label, ...(dp.formLabel ? {formLabel:dp.formLabel} : {}), locked:dp.locked || s.locked, ...(dp.auto ? {auto:true, onCreate:false, mandatory:false} : {}),
          ...(dp.derived ? {derived:true} : {}), ...(dp.archived ? {archived:true} : {}), ...(dp.options && !(s.options || []).length ? {options:dp.options} : {})};
      }), ...saved.filter(x => !mine.some(dp => dp.key === x.key))];
      properties = [...properties.filter(p => p.objectId !== obj), ...merged];
    });
  }
  // Users' properties: the defined ones (saved ones as saved), then any added.
  properties = [...properties, ...userDefaultProperties().filter(up => !properties.some(p => p.objectId === 'users' && p.key === up.key))];
  /* The user profile (2026-12-10, Mohsin), once (`userProfileV1`): Full Name first among the users'
     properties; Designation a Single Selection whose options are the branch's Permission Presets'
     names and any designation already given. */
  if(d.userProfileV1 !== 1){
    const given = (d.users || []).map(u => (u.profile || {}).designation).filter(v => typeof v === 'string' && v.trim());
    const options = [...new Set([...(d.presets || []).map(x => x.name).filter(Boolean), ...given])];
    properties = properties.map(p => p.objectId === 'users' && p.key === 'designation' && propertyTypeId(p.type) !== 'Single Selection' ? {...p, type:'Single Selection', options} : p);
    const nameProp = properties.find(p => p.objectId === 'users' && p.key === 'name'), first = properties.findIndex(p => p.objectId === 'users');
    if(nameProp && first >= 0){ const rest = properties.filter(p => p !== nameProp), at = rest.findIndex(p => p.objectId === 'users'); rest.splice(at < 0 ? rest.length : at, 0, nameProp); properties = rest; }
  }
  /* Every user has a designation of their own: one with none yet starts with their Permission
     Preset's name — set once; a later preset change doesn't touch it (Mohsin 2026-12-10). */
  const users = d.users && d.users.map(u => (u.profile || {}).designation != null || !u.preset ? u : {...u, profile:{...(u.profile || {}), designation:u.preset}});
  // Form Name and Form Submission Date, on each record type that doesn't have them yet.
  // (Not in a workspace whose template leaves them out — `noFormProperties`.)
  if(!d.noFormProperties) properties = [...properties, ...['contacts', 'deals', 'customers'].filter(has).flatMap(formRecordProperties).filter(fp => !properties.some(p => p.objectId === fp.objectId && p.key === fp.key))];
  // Owner Assigned By (2026-11-16), on each record type that doesn't have it yet.
  properties = [...properties, ...['contacts', 'deals', 'customers'].filter(has).map(ownerRecordProperty).filter(op => !properties.some(p => p.objectId === op.objectId && p.key === op.key))];
  /* Lost Reason (2026-11-20), once (`lostReasonProperty`), on the Deals (HOF Partners' Leads too)
     of a branch saved before it — after the deals' other properties. Deleted since: not brought back. */
  if(!d.lostReasonProperty && has('deals') && !properties.some(p => p.objectId === 'deals' && p.key === 'lostReason')){
    const lr = DEFAULT_PROPERTIES().find(p => p.objectId === 'deals' && p.key === 'lostReason');
    const at = properties.reduce((last, p, i) => p.objectId === 'deals' ? i : last, -1);
    properties = at < 0 ? [...properties, lr] : [...properties.slice(0, at + 1), lr, ...properties.slice(at + 1)];
  }
  /* Not Qualified Reason (2026-11-20), once (`notQualifiedReasonProperty`), on the Leads of a
     branch saved before it — after the leads' other properties. Deleted since: not brought back. */
  if(!d.notQualifiedReasonProperty && has('contacts') && !properties.some(p => p.objectId === 'contacts' && p.key === 'notQualifiedReason')){
    const nq = DEFAULT_PROPERTIES().find(p => p.objectId === 'contacts' && p.key === 'notQualifiedReason');
    const at = properties.reduce((last, p, i) => p.objectId === 'contacts' ? i : last, -1);
    properties = at < 0 ? [...properties, nq] : [...properties.slice(0, at + 1), nq, ...properties.slice(at + 1)];
  }
  /* Referred By (2026-11-23), once (`referredByProperty`), on the Leads and the Deals of a branch
     saved before it — after each one's other properties. Deleted since: not brought back. */
  if(!d.referredByProperty) REFERRAL_OBJECTS.filter(has).forEach(obj => {
    if(properties.some(p => p.objectId === obj && p.key === 'referrer')) return;
    const at = properties.reduce((last, p, i) => p.objectId === obj ? i : last, -1), rp = referrerRecordProperty(obj);
    properties = at < 0 ? [...properties, rp] : [...properties.slice(0, at + 1), rp, ...properties.slice(at + 1)];
  });
  /* The general built-in properties on every record type (2026-11-27 — SHARED_PROPERTY_KEYS), once
     (`sharedPropertiesV2`): each one a record type doesn't have yet joins after its other properties
     (Leads' Lead Pipeline / Lead Stage, Lost Reason, Next Activity Date; Deals' Status, Company, Owner
     Assignment Date, Last Contacted, Next Activity Date; Customers' Owner Assignment Date, Last
     Contacted, Lost Reason); Lead Status and Customer Status read Status, Company Name and Associated
     Company read Company (where still named so); Leads' Created Date is a date and time. */
  if(!d.sharedPropertiesV2){
    const defs = DEFAULT_PROPERTIES(), RENAMED = {'contacts:leadStatus':['Lead Status'], 'contacts:company':['Company Name'], 'customers:status':['Customer Status'], 'customers:company':['Associated Company']};
    properties = properties.map(p => {
      const dp = defs.find(x => x.objectId === p.objectId && x.key === p.key);
      if(!dp) return p;
      let q = (RENAMED[`${p.objectId}:${p.key}`] || []).includes(p.label) ? {...p, label:dp.label} : p;
      if(p.objectId === 'contacts' && p.key === 'created' && propertyTypeId(p.type) === 'Date') q = {...q, type:'Timestamp'};
      return q;
    });
    ['contacts', 'deals', 'customers'].filter(has).forEach(obj => {
      defs.filter(dp => dp.objectId === obj && SHARED_PROPERTY_KEYS.includes(dp.key) && !properties.some(p => p.objectId === obj && p.key === dp.key)).forEach(dp => {
        const at = properties.reduce((last, p, i) => p.objectId === obj ? i : last, -1);
        properties = at < 0 ? [...properties, dp] : [...properties.slice(0, at + 1), dp, ...properties.slice(at + 1)];
      });
    });
  }
  // Merge Status (2026-11-12), on each record type that doesn't have it yet.
  properties = [...properties, ...['contacts', 'deals', 'customers'].filter(has).map(mergeRecordProperty).filter(mp => !properties.some(p => p.objectId === mp.objectId && p.key === mp.key))];
  // Merge Status gained Merged (2026-11-13).
  properties = properties.map(p => p.key === 'mergeStatus' && !(p.options || []).includes('Merged') ? {...p, options:MERGE_STATUSES} : p);
  // …and Split (2026-11-27): the records a split brought back, until they're merged again.
  properties = properties.map(p => p.key === 'mergeStatus' && !(p.options || []).includes('Split') ? {...p, options:[...(p.options || []), 'Split']} : p);
  // The sources gained Website Form (a Website RFQ or public-link submission).
  properties = properties.map(p => p.key === 'source' && ['contacts', 'deals', 'customers'].includes(p.objectId) && (p.options || []).length && !p.options.includes('Website Form') ? {...p, options:[...p.options, 'Website Form']} : p);
  /* Property types saved before are their new types (propertyTypes.jsx); the system properties
     take their defined type (Email, Phone Number, Country, Timestamp, a currency-only Currency). */
  const defined = DEFAULT_PROPERTIES();
  properties = properties.map(p => {
    // Only a type saved before the new types takes its defined one (a type changed since is kept).
    const legacy = p.type in LEGACY_PROPERTY_TYPES || p.inputType;
    const def = legacy && p.system && defined.find(x => x.objectId === p.objectId && x.key === p.key);
    const type = def ? def.type : propertyTypeId(p.type === 'Single-line text' && p.inputType === 'email' ? 'Email' : p.type);
    const {inputType, ...rest} = p;
    const currencyOnly = p.currencyOnly || (p.system && p.objectId === 'deals' && p.key === 'currency' && propertyTypeId(type) === 'Currency');
    return {...rest, type, ...(currencyOnly ? {currencyOnly:true} : {})};
  });
  const pipelines = (d.pipelines || []).filter(p => has(p.objectId) && !REMOVED_PIPELINE_IDS.includes(p.id))
    .map(p => p.objectId === 'contacts' && p.source === 'property' ? {...p, stages:p.stages.filter(st => !REMOVED_CONTACT_STAGES.includes(st.value))} : p)
    // Every stage has a Stage Type; an "Outcome stage" saved before takes its type from its name.
    .map(p => ({...p, stages:(p.stages || []).map(withStageType)}))
    // Postponed became an open stage (2026-11-11), once: a Deal pipeline's Postponed saved as Undecided is Open.
    .map(p => d.postponedOpen || p.objectId !== 'deals' ? p : {...p, stages:p.stages.map(st => /^postponed$/i.test(st.label || '') && st.type === 'undecided' ? {...st, type:'open'} : st)});
  // Customer Profile forms (Settings → Customer Profile): saved ones as saved, shipped ones added.
  // The assessment templates of the discarded scoring system go.
  const profileForms = withSeedProfileForms(d.profileForms);
  const {assessmentTemplates, ...rest} = d;
  // Settings → Defaults' currency is a code (was "AED — UAE Dirham"); the earlier default, PKR, is AED (decided 2026-11-11).
  const cur = d.defaults && d.defaults.currency;
  if(cur && !/^[A-Z]{3}$/.test(cur)) rest.defaults = {...d.defaults, currency:/^PKR/.test(cur) ? 'AED' : cur.slice(0, 3)};
  return {...rest, ...(users ? {users} : {}), userProfileV1:1, objects, associations, properties, pipelines:withPropertyStages({properties, pipelines}).pipelines, profileForms, postponedOpen:true, closeDateDay:true, lostReasonProperty:true, notQualifiedReasonProperty:true, referredByProperty:true, sharedPropertiesV2:true, propertySet:PROPERTY_SET_VERSION, propertiesObjectId: has(d.propertiesObjectId) ? d.propertiesObjectId : null};
};

/* Pipelines — one store for every Object's pipelines. Contacts' Types of Contact is the existing
   property-driven pipeline (board.jsx); US NIW is the first Deal pipeline, then Australia and
   Canada — one pipeline — with the same stages (its own copy; no workflows yet). Stage names are kept exactly
   as given; entering / leaving / skipping / reversing stages is not defined yet. */
const stageList = (labels) => labels.map(label => ({id:label.toLowerCase().replace(/[^a-z0-9]+/g, '-'), label}));
// Each stage's Stage Type (board.jsx): Open unless given. Closed stages sit outside the ordered stages.
const typed = (types) => (s) => ({...s, type:types[s.id] || 'open'});
// Deal Won and Deal Lost close a deal: Won, Lost. Postponed is an open stage (left out of the forecast, dashboard.jsx).
const US_NIW_STAGES = stageList(['Qualified Client', 'CCL Sent', 'Last Month Rollover', 'Expected Sale', 'Payment Made', 'Deal Won', 'Postponed', 'Deal Lost'])
  .map(typed({'deal-won':'won', 'deal-lost':'lost'}));
/* Customer service pipelines, stage names exactly as given. The closing stages are closed types,
   as Deal Won / Deal Lost on deals. */
const CANADA_AUS_SERVICE_STAGES = stageList(['Initial Welcome Call', 'ECA', 'IELTS', 'Spouse Sponsorship', 'Express Entry & PNP', 'NOI/ITA',
  'Waiting for Nomination', 'COPR', 'Resubmission', 'Completely Closed', 'Visa Granted - Completely Closed'])
  .map(typed({'completely-closed':'undecided', 'visa-granted-completely-closed':'won'}));
const USA_NIW_SERVICE_STAGES = stageList(['Welcome Call', 'Phase 1 Document Collection', 'IEE', 'Phase 2 Document Collection', 'Brainstorming',
  'Petition Preparation', 'Petition Review', 'Forms Filing', 'Merging', 'Petition Filed', 'Tracking Notice', 'RFE Received', 'Re-Send Petition',
  'Waiting for Appointment', 'Appointment Received', 'Visa Granted', 'Visa Denied'])
  .map(typed({'visa-granted':'won', 'visa-denied':'lost'}));
const DEFAULT_PIPELINES = () => [
  ...PIPELINES.map(p => ({...p, objectId:'contacts'})),
  {id:'us-niw', label:'US NIW', objectId:'deals', source:'record', stages:US_NIW_STAGES},
  {id:'australia-canada', label:'Australia and Canada', objectId:'deals', source:'record', stages:US_NIW_STAGES.map(s => ({...s}))},
  // Customers: the service each customer receives after the sale — one pipeline per service.
  {id:'canada-aus-service', label:'Canada & AUS Service', objectId:'customers', source:'record', stages:CANADA_AUS_SERVICE_STAGES},
  {id:'usa-niw-service', label:'USA NIW - Service', objectId:'customers', source:'record', stages:USA_NIW_SERVICE_STAGES},
];
// Customer Lifecycle was the first Customer pipeline; the two service pipelines replace it.
const REMOVED_PIPELINE_IDS = ['customer-lifecycle'];
/* The deal pipeline a customer's service follows from (a customer saved in a removed pipeline, or
   placed by its deal): US NIW → USA NIW - Service; Australia and Canada → Canada & AUS Service. */
const CUSTOMER_PIPELINE_FOR_DEAL = {'us-niw':'usa-niw-service', 'australia-canada':'canada-aus-service'};
const objectPipelines = (data, objectId) => (data.pipelines || []).filter(p => p.objectId === objectId);
/* A record's own (manual) pipelines — the Pipeline property's choices: a lead, deal or customer is
   in exactly one of them (its Pipeline and Stage) once its record type has one (Leads since
   2026-11-27). Property-based pipelines are views of a property, so a record shows in every one of
   them (Leads' Type of Lead, beside their manual pipelines). */
const recordPipelines = (data, objectId) => objectPipelines(data, objectId).filter(p => p.source !== 'property');
const recordInPipeline = (pipeline, record) => pipeline.source === 'property' || record.pipeline === pipeline.id;
/* Where a record of a type with manual pipelines starts when nothing put it anywhere — its first
   manual pipeline's first stage ({} without one): a lead placed once Leads get their first manual
   pipeline (app.jsx), a lead a form or a workflow creates. */
const recordEntryStage = (data, objectId) => { const pl = recordPipelines(data, objectId)[0]; return pl && pl.stages[0] ? {pipeline:pl.id, stage:pl.stages[0].id} : {}; };
// Whether a record sits in one of its type's manual pipelines, at a stage of it.
const inRecordPipeline = (data, objectId, r) => { const pl = recordPipelines(data, objectId).find(p => p.id === r.pipeline); return !!pl && pl.stages.some(st => st.id === r.stage); };
const DEFAULT_DATA_MODEL = () => ({
  objects:DEFAULT_OBJECTS.map(o => ({...o})), associations:DEFAULT_ASSOCIATIONS.map(a => ({...a})),
  properties:DEFAULT_PROPERTIES(), propertiesObjectId:null, pipelines:DEFAULT_PIPELINES(),
});

const objectAssociations = (data, objectId) => data.associations.filter(a => a.a === objectId || a.b === objectId);

/* ── Record links ── the built-in associations are stored on the records, as lists of ids:
   Contacts – Deals on the deal (`contactIds`), Contacts – Customers on the customer
   (`contactIds`), Deals – Customers on the customer (`dealIds`). How many each side may have comes
   from the association's type (Settings → Records): linkRule. The open CRM's associations are
   set by App each render (setLinkAssociations). */
const LINK_STORE = {
  'contacts|deals':     {holder:'deals',     field:'contactIds', other:'contacts'},
  'contacts|customers': {holder:'customers', field:'contactIds', other:'contacts'},
  'customers|deals':    {holder:'customers', field:'dealIds',    other:'deals'},
};
const linkStoreOf = (x, y) => LINK_STORE[[x, y].sort().join('|')] || null;
let LINK_ASSOCIATIONS = DEFAULT_ASSOCIATIONS;
const setLinkAssociations = (list) => { LINK_ASSOCIATIONS = list || DEFAULT_ASSOCIATIONS; };
const sameId = (a, b) => a != null && b != null && String(a) === String(b);
// A deal's or customer's contacts; the first is the record's person (emails, quotes, invoices, Customer Profile, calls).
const contactIdsOf = (r) => (r && r.contactIds) || [];
const personIdOf = (r) => contactIdsOf(r)[0] ?? null;
/* How many y one x may have and how many x one y may have (1 or Infinity) — null: x and y aren't
   associated. One-to-many (from x): an x has many y, a y at most one x; Many-to-one: an x at most
   one y, a y many x; Many-to-many: no limit. */
const linkRule = (x, y, associations = LINK_ASSOCIATIONS) => {
  const a = (associations || []).find(a => (a.a === x && a.b === y) || (a.a === y && a.b === x));
  if(!a) return null;
  const type = a.a === x ? a.type : inverseRelationship(a.type);
  return {type, perX: type === 'Many-to-one' ? 1 : Infinity, perY: type === 'One-to-many' ? 1 : Infinity};
};
const linkRuleLimit = (x, y) => { const r = linkRule(x, y); return r ? r.perX : 0; };   // how many y an x may have
// Is `xRec` (an x) linked to `yRec` (a y)?
const isLinked = (x, xRec, y, yRec) => {
  const st = linkStoreOf(x, y); if(!st || !xRec || !yRec) return false;
  const [h, o] = st.holder === x ? [xRec, yRec] : [yRec, xRec];
  return (h[st.field] || []).some(id => sameId(id, o.id));
};
// The y records linked to `rec` (an x). `records`: {contacts, deals, customers}.
const linkedOf = (records, x, rec, y) => {
  const st = linkStoreOf(x, y); if(!st || !rec) return [];
  const list = (records && records[y]) || [];
  if(st.holder === x) return (rec[st.field] || []).map(id => list.find(r => sameId(r.id, id))).filter(Boolean);
  return list.filter(r => (r[st.field] || []).some(id => sameId(id, rec.id)));
};
// May `xRec` and `yRec` be linked — associated, not linked yet, and each still under its limit?
const canLink = (records, x, xRec, y, yRec) => {
  const rule = linkRule(x, y);
  if(!rule || !xRec || !yRec || isLinked(x, xRec, y, yRec)) return false;
  return linkedOf(records, x, xRec, y).length < rule.perX && linkedOf(records, y, yRec, x).length < rule.perY;
};
// A record being created (no links yet), for canLink.
const NEW_RECORD = {id:'__new__', contactIds:[], dealIds:[]};
/* ── Referrals (2026-11-23) ── a lead or deal made with Create Referral Lead / Deal keeps the record
   it was created from: `referredBy` {object, id} on the referred record, one referrer per record.
   Not an association: no link type, no limit. `records`: {contacts, deals, customers}.
     referrerOf(records, r)             → the record that referred `r`, with its type ({object, record}) —
                                          null without one, or once that record is gone.
     referralsOf(records, object, id)   → the records it referred ([{object, record}]). */
const referrerOf = (records, r) => {
  const by = r && r.referredBy;
  const record = by && by.id != null ? ((records && records[by.object]) || []).find(x => sameId(x.id, by.id)) : null;
  return record ? {object:by.object, record} : null;
};
const referralsOf = (records, object, id) => RECORD_OBJECTS.flatMap(o => ((records && records[o]) || [])
  .filter(r => r.referredBy && r.referredBy.object === object && sameId(r.referredBy.id, id)).map(record => ({object:o, record})));
// The link written on the record that holds it: `holderRec` with `id` added or removed.
const withLinkId = (r, field, id) => (r[field] || []).some(x => sameId(x, id)) ? r : {...r, [field]:[...(r[field] || []), id]};
const withoutLinkId = (r, field, id) => (r[field] || []).some(x => sameId(x, id)) ? {...r, [field]:r[field].filter(x => !sameId(x, id))} : r;
// Links an x record and a y record: the holder's record with the link (null: not the holder).
const linkPatch = (x, xRec, y, yRec) => { const st = linkStoreOf(x, y); if(!st) return null;
  return st.holder === x ? {object:x, id:xRec.id, apply:(r) => withLinkId(r, st.field, yRec.id)} : {object:y, id:yRec.id, apply:(r) => withLinkId(r, st.field, xRec.id)}; };
// A deal or customer saved with one contact (`contactId`) has it as its list (`contactIds`).
const withContactIds = (r) => {
  if(!r || (Array.isArray(r.contactIds) && !('contactId' in r))) return r;
  const {contactId, ...rest} = r;
  return {...rest, contactIds: Array.isArray(r.contactIds) ? r.contactIds : contactId != null ? [contactId] : []};
};
/* What a stricter type would break: for each side, how many records would hold more than it allows. */
const linkBreaks = (records, a, type) => {
  const st = linkStoreOf(a.a, a.b); if(!st) return [];
  const perA = type === 'Many-to-one' ? 1 : Infinity, perB = type === 'One-to-many' ? 1 : Infinity;
  const holderMax = st.holder === a.a ? perA : perB, otherMax = st.holder === a.a ? perB : perA;
  // Only links to records that still exist count.
  const holders = (records && records[st.holder]) || [], live = new Set(((records && records[st.other]) || []).map(r => String(r.id)));
  const idsOf = (r) => (r[st.field] || []).filter(id => live.has(String(id))), perOther = new Map();
  holders.forEach(r => idsOf(r).forEach(id => perOther.set(String(id), (perOther.get(String(id)) || 0) + 1)));
  return [
    {object:st.holder, of:st.other, n:holders.filter(r => idsOf(r).length > holderMax).length},
    {object:st.other, of:st.holder, n:[...perOther.values()].filter(c => c > otherMax).length},
  ].filter(x => x.n);
};
/* Objects a record can be created through (Create through associated object): the Objects it's
   associated with in Settings that have records today. */
const RECORD_OBJECTS = ['contacts', 'deals', 'customers'];
/* What each Object's records can create, through their associations: a contact — a deal or a
   customer; a deal — a customer (and its contact, as before); a customer — a deal. */
const CREATION_PATHS = {contacts:['deals', 'customers'], deals:['contacts', 'customers'], customers:['deals']};
const creationAssociations = (data, objectId) => objectAssociations(data, objectId).map(a => a.a === objectId ? a.b : a.a)
  .filter(o => RECORD_OBJECTS.includes(o) && (CREATION_PATHS[objectId] || []).includes(o));
/* Merge (merge.jsx), per record type, one switch — Enable Merge Cases Reporting: its records get
   Merge Status and its merge cases show (Merge Cases, top right). On for Contacts to start with, off
   for every other record type until it's switched on. */
const objectFlag = (data, objectId, key) => !!(((data && data.objects) || []).find(o => o.id === objectId) || {})[key];
const mergeReportingOn = (data, objectId) => objectFlag(data, objectId, 'mergeReporting');
/* Merge Status shows only where Merge Reporting is on; a record type's Pipeline and Stage only while
   it has a manual pipeline (2026-11-27 — Deals and Customers always do; Leads once one is made). */
const propertyShown = (data, p) => (p.key !== 'mergeStatus' || mergeReportingOn(data, p.objectId))
  && (!SYSTEM_PROPERTY_TYPES.includes(p.type) || recordPipelines(data, p.objectId).length > 0);
/* Enabled (2026-11-27): a built-in property of a record type can be switched off in Settings →
   Properties (`disabled:true` on the property — not `archived`). Off, it's gone from forms, tables,
   filters, cards, side panels, Highlights, Card / Side Panel Settings and workflows, and isn't asked
   for (Lost Reason, Not Qualified Reason); its stored values stay and come back when it's on again.
   The record's name, owner, pipeline and stage can't be switched off. */
const ALWAYS_ENABLED_KEYS = ['name', 'owner', 'pipeline', 'stage'];
const propertyEnabled = (p) => !!p && (!p.disabled || ALWAYS_ENABLED_KEYS.includes(p.key));
const propertyOn = (data, objectId, key) => propertyEnabled(((data && data.properties) || []).find(p => p.objectId === objectId && p.key === key));
// A record type's properties in use — archived ones are hidden everywhere but Settings (allObjectProperties); switched-off ones too.
const allObjectProperties = (data, objectId) => data.properties.filter(p => p.objectId === objectId && propertyShown(data, p));
const objectProperties = (data, objectId) => allObjectProperties(data, objectId).filter(p => !p.archived && propertyEnabled(p));
/* Created from another record (2026-11-27, every record type alike): a record created from another —
   by a person (Create Deal / Customer, an Add form with a linked record) or by a workflow — takes its
   email and phone (the record's own, else its person's: `person`) where its own values leave them empty. */
const withReachFrom = (vals, from, person) => {
  const v = vals || {}; if(!from && !person) return v;
  // A phone with only its country code is empty (propertyTypes.jsx ptPhone).
  const has = (k, x) => !!x && (k !== 'phone' || !!ptPhone(x).number);
  const pick = (k) => [v[k], from && from[k], person && person[k]].find(x => has(k, x)) || v[k] || '';
  return {...v, email:pick('email'), phone:pick('phone')};
};
/* …and what both record types keep under the same name (2026-12-23): a property of the new record
   takes the value of the source's property with the same name and type ("Immigration Program" on a
   lead and on its deal), so it isn't typed twice. A choice only when it is one of the new property's
   options. Never what is the record's own: its name, pipeline, stage, status, owner, source, dates and
   reasons, nor what the system works out. `from`: [{object, record}], the first with a value wins
   (the record it's created from, then its person). → {key: value} */
const NOT_CARRIED = ['name', 'pipeline', 'stage', 'status', 'leadStatus', 'contactType', 'owner', 'source', 'email', 'phone', 'amount', 'closeDate', 'lostReason', 'notQualifiedReason', 'referrer'];
const carriedValues = (data, object, from) => {
  const own = (p) => !p.auto && !p.derived && !SYSTEM_PROPERTY_TYPES.includes(p.type) && propertyTypeId(p.type) !== 'User' && !NOT_CARRIED.includes(p.key);
  const nameOf = (p) => String(p.label || '').trim().toLowerCase(), out = {};
  const sources = (from || []).filter(x => x && x.record && x.object && x.object !== object).map(x => ({record:x.record, props:objectProperties(data, x.object).filter(own)}));
  if(sources.length) objectProperties(data, object).filter(own).forEach(p => {
    for(const s of sources){
      const q = s.props.find(x => nameOf(x) === nameOf(p) && propertyTypeId(x.type) === propertyTypeId(p.type)), v = q ? s.record[q.key] : undefined;
      if(v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
      const options = (p.options || []).map(o => o && typeof o === 'object' ? o.value ?? o.label : o);
      if(options.length && !(Array.isArray(v) ? v : [v]).every(x => options.includes(x))) continue;
      out[p.key] = v; break;
    }
  });
  return out;
};
// The new record's values with the carried ones under them: a field the person saw on the form, even left empty, is theirs.
const withCarried = (data, object, vals, from) => ({...carriedValues(data, object, from), ...(vals || {})});
// What a creation form reads: the Object's properties, required = available && mandatory.
const objectFormProperties = (data, objectId) => objectProperties(data, objectId).map(p => ({...p, required:p.onCreate && p.mandatory}));
// Users hold properties too (not an Object: no pipelines, no records of their own here).
const objectName = (data, id) => id === 'users' ? 'Users' : (data.objects.find(o => o.id === id) || {}).name || id;
const PROPERTY_HOLDERS = (data) => [...data.objects, {id:'users', name:'Users'}];
// Keys are unique per Object, so two Objects can each have a "Status".
const propertyKey = (objectId, label) => `cp_${objectId}_` + label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/* ── Property values: one input per type, and how a value is stored on the record ─────────── */

/* Stored values read like the rest of the record ("Oct 6, 2026", "Oct 6, 2026, 3:00 PM"); grouped
   values (Currency, Location, the ranges) keep their parts. `p`: the property (or its type). */
const storePropertyValue = (p, v) => storePropertyValueOf(p, v);
const inputPropertyValue = (p, stored) => loadPropertyValueOf(p, stored);
// Empty in any shape: blank text, no list items, a group with no part filled in.
const isEmptyValue = (v) => v === undefined || v === null || v === false || (Array.isArray(v) ? !v.length
  : typeof v === 'object' ? Object.values(v).every(x => x === undefined || x === null || String(x).trim() === '') : !String(v).trim());

/* The control a property's type generates on a form (propertyTypes.jsx). */
function PropertyInput(props){ return <TypedPropertyInput {...props}/>; }

/* Contacts' custom properties as grid columns, filters and select values (merged into the
   Contacts table's RecordSchema). */
/* A property as a filter — one shape for every Object (Contacts, Deals, Customers, and the
   associated-object filters): its type's operators (all but Changed / Did not change, which
   workflows evaluate over time), its value control and matching (propertyTypes.jsx). `type` is
   the value control's kind for the filter row; `ptype` / `prop` drive the rest. */
const propertyFilterType = (t) => ({date:'date', number:'number', amount:'number', choice:'select', multi:'select'})[propertyCompare(t)] || 'text';
const propertyFilterMeta = (p) => ({key:p.key, label:p.label, type:propertyFilterType(p), ptype:propertyTypeId(p.type), prop:p,
  operators:propertyOperators(p, {withChange:false}).map(o => ({...o, values: o.noValue ? 0 : o.multi ? 'multi' : 1}))});
/* The Contacts table, filters and select values, from the Contact properties in Settings (system
   and custom alike, in their order). Rows show the owner's name, so Contact Owner filters by
   the users' names. */
const customContactSchema = (props) => {
  const all = props || [];
  const width = (k) => (CONTACT_PROPERTIES.find(p => p.key === k) || {}).width || 170;
  return {
    properties:all.map(p => ({key:p.key, label:p.label, type:p.type, width:width(p.key), money:propertyTypeId(p.type) === 'Currency' && !p.currencyOnly})),
    filterProps:all.map(propertyFilterMeta),
    selectValues:{...Object.fromEntries(all.filter(p => p.options).map(p => [p.key, p.options])),
      ...Object.fromEntries(all.filter(p => p.type === 'User').map(p => [p.key, USER_DIRECTORY.filter(u => !u.deleted).map(u => u.name)]))},
  };
};

/* Type-specific configuration, shared by Add Property and the Create Record / record details
   panels: named options (add / remove) for the selection types — Single Selection shows radio
   buttons under three options, a dropdown from three; Custom Range's label and optional bounds. */
function PropertyTypeConfig({type, options, setOptions, range, setRange}){
  if(propertyTypeId(type) === 'Custom Range'){
    const r = range || {}, set = (patch) => setRange && setRange({...r, ...patch});
    return (
      <div style={{display:'flex', gap:8}}>
        <div style={{flex:2, minWidth:0}}><label style={fieldLabel}>Range Label</label><input value={r.label || ''} onChange={e=>set({label:e.target.value})} placeholder="e.g. Budget (AED)" style={fieldInput}/></div>
        <div style={{flex:1, minWidth:0}}><label style={fieldLabel}>Minimum</label><input type="number" value={r.min ?? ''} onChange={e=>set({min:e.target.value})} placeholder="Any" style={fieldInput}/></div>
        <div style={{flex:1, minWidth:0}}><label style={fieldLabel}>Maximum</label><input type="number" value={r.max ?? ''} onChange={e=>set({max:e.target.value})} placeholder="Any" style={fieldInput}/></div>
      </div>
    );
  }
  if(CHOICE_TYPES.includes(propertyTypeId(type))) return (
    <div>
      <label style={fieldLabel}>Options<Req/></label>
      <div style={{display:'flex', flexDirection:'column', gap:6}}>
        {options.map((o, i) => (
          <div key={i} style={{display:'flex', alignItems:'center', gap:6}}>
            <input value={o} onChange={e=>setOptions(options.map((x, j) => j === i ? e.target.value : x))} placeholder={`Option ${i + 1}`} style={fieldInput}/>
            <button title="Remove option" disabled={options.length === 1} onClick={()=>setOptions(options.filter((x, j) => j !== i))}
              style={{border:'none', background:'transparent', cursor: options.length === 1 ? 'default' : 'pointer', display:'flex', padding:4, opacity: options.length === 1 ? .35 : 1}}>
              <Icon name="close" size={13} color={T.gray600}/>
            </button>
          </div>
        ))}
      </div>
      <button onClick={()=>setOptions([...options, ''])} className={LINK_CLASS} style={{marginTop:6, display:'inline-flex', alignItems:'center', gap:6, border:'none', background:'transparent', padding:'4px 0', cursor:'pointer', fontFamily:'inherit', fontSize:13, color:T.attioText}}>
        <Icon name="plus" size={13} color={T.attioText}/> Add Option
      </button>
    </div>
  );
  return null;
}
// A Custom Range's bounds, if set, in order.
const rangeConfigOk = (range) => { const a = ptNumberOrNull((range || {}).min), b = ptNumberOrNull((range || {}).max); return a === null || b === null || a <= b; };
const ptNumberOrNull = (v) => v === '' || v == null || isNaN(Number(v)) ? null : Number(v);
const typeConfigOk = (type, options, range) => CHOICE_TYPES.includes(propertyTypeId(type)) ? (options || []).some(o => o.trim())
  : propertyTypeId(type) === 'Custom Range' ? rangeConfigOk(range) : true;
// A property's type settings as saved: options (selection types), range (Custom Range).
const typeSettings = (type, options, range) => ({
  options: CHOICE_TYPES.includes(propertyTypeId(type)) ? cleanOptions(options || []) : undefined,
  range: propertyTypeId(type) === 'Custom Range' ? {label:((range || {}).label || '').trim(), min:ptNumberOrNull((range || {}).min), max:ptNumberOrNull((range || {}).max)} : undefined,
});
/* Expiration Date (2026-12-31): a customer's Date property ticked so is watched — My Cases' side of the dashboard
   lists what has passed or passes within 90 days (Dates Coming Up). */
const ExpiresTick = ({on, onChange}) => <label style={{display:'flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText, cursor:'pointer'}}><input type="checkbox" checked={!!on} onChange={e=>onChange(e.target.checked)}/> Expiration Date</label>;
const cleanOptions = (options) => options.map(o => o.trim()).filter(Boolean);

/* ── Shared by Settings → Records, Properties and Pipelines ── */
/* Show in Creation Form, and — only while it's on — Mandatory (required on that form). `locked`:
   a property the system keeps as it is (Name, Owner; ones set automatically). */
function CreationFormToggles({onCreate, mandatory, onChange, locked, lockedTitle}){
  const item = {display:'inline-flex', alignItems:'center', gap:8, fontSize:12.5, color:T.gray600};
  return (
    <div title={locked ? lockedTitle : undefined} style={{display:'flex', alignItems:'center', gap:20, whiteSpace:'nowrap', opacity: locked ? .6 : 1, pointerEvents: locked ? 'none' : 'auto'}}>
      <span style={item}><UtToggle on={!!onCreate} onChange={v=>onChange({onCreate:v, mandatory: v ? !!mandatory : false})}/> Show in Creation Form</span>
      {onCreate && <span style={item}><UtToggle on={!!mandatory} onChange={v=>onChange({onCreate:true, mandatory:v})}/> Mandatory</span>}
    </div>
  );
}
// A record type's merge switch (merge.jsx): Enable Merge Cases Reporting.
function MergeToggle({on, onChange}){
  return (
    <div style={{display:'flex', alignItems:'center', gap:8, height:34, fontSize:12.5, color:T.gray600, whiteSpace:'nowrap'}}>
      <UtToggle on={on} onChange={onChange}/> Enable Merge Cases Reporting
    </div>
  );
}
const lockedPropertyTitle = (p) => p && p.auto ? 'Set automatically by the system' : 'Required — always shown and mandatory';
/* A property in the record type panel (Create Record, a record type's details): label, type, its
   type's settings, the creation-form toggles. An existing system property keeps its label and type
   (and its options); a locked one keeps its toggles. `onRemove`: a property being added. */
function DraftPropertyFields({p, duplicate, setProp, onRemove, onArchive}){
  // The record's name, owner, pipeline and stage keep their type (the record relies on them); every other part is editable.
  const fixed = !!p.locked, readOnly = {background:T.pageBg, color:T.gray600};
  return (<>
    <div style={{display:'flex', alignItems:'flex-end', gap:12}}>
      <div style={{flex:1, minWidth:0}}>
        <label style={fieldLabel}>Property Label<Req/></label>
        <input autoFocus={!p.existing} value={p.label} onChange={e=>setProp({label:e.target.value})} placeholder="e.g. Status" style={fieldInput}/>
      </div>
      <div style={{flex:1, minWidth:0}}>
        <label style={fieldLabel}>Property Type<Req/></label>
        {fixed ? <div style={{...fieldInput, ...readOnly}}>{propertyTypeId(p.type)}</div>
          : <FormSelect value={propertyTypeId(p.type)} placeholder="Select property type" options={PROPERTY_TYPES} onChange={v=>v && setProp({type:v})}/>}
      </div>
      {onRemove ? <button title="Remove property" onClick={onRemove} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:'0 2px 9px'}}>
        <Icon name="trash" size={14} color={T.gray600}/>
      </button> : onArchive && !fixed ? <button title="Archive Property" aria-label={`Archive ${p.label}`} onClick={onArchive} style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:'0 2px 9px'}}>
        <Icon name="archive" size={14} color={T.gray600}/>
      </button> : <span style={{width:18, flexShrink:0}}/>}
    </div>
    {duplicate && <div style={{fontSize:12, color:T.red, marginTop:-4}}>Another property here already has this label.</div>}
    {<PropertyTypeConfig type={p.type} options={p.options} setOptions={v=>setProp({options:v})} range={p.range} setRange={v=>setProp({range:v})}/>}
    <CreationFormToggles onCreate={p.onCreate} mandatory={p.mandatory} onChange={setProp} locked={p.locked} lockedTitle={lockedPropertyTitle(p)}/>
  </>);
}
const draftToProperty = (objectId, p) => ({key:propertyKey(objectId, p.label), label:p.label.trim(), type:p.type, system:false, objectId,
  onCreate:p.onCreate !== false, mandatory:p.onCreate !== false && !!p.mandatory, locked:false, ...typeSettings(p.type, p.options, p.range)});
/* The workflow quick action (as on a pipeline's stages): the icon opens a new workflow in that
   context — the builder over the page, as from a pipeline. */
const workflowQuickAction = (onClick) => <button title="Add Workflow" aria-label="Add Workflow" onClick={onClick} style={stageWorkflowBtn}><Icon name="workflows" size={15} color={T.attioMuted}/></button>;
// The shared builder (workflows.jsx) over the Settings page; the Settings menu collapses meanwhile.
function SettingsWorkflow({data, setData, initial, onClose, onStub, onWorkflowOpen}){
  React.useEffect(() => { if(!onWorkflowOpen) return; onWorkflowOpen(true); return () => onWorkflowOpen(false); }, []);
  return <WorkflowEditorOverlay data={data} setData={setData} workflow={initial} onClose={onClose} onStub={onStub}/>;
}
const actionsWithWorkflow = (canWorkflow, onWorkflow, menu) => (
  // Where there's no workflow, its space stays, so the ⋯ menus line up.
  <div style={{display:'flex', alignItems:'center', gap:2}}>{canWorkflow ? workflowQuickAction(onWorkflow) : <span aria-hidden="true" style={{width:28, flexShrink:0}}/>}{menu}</div>
);


/* ── Changing a property or a relationship: what it does to the records ──
   Before a change is saved, its consequences are worked out on the records it touches and shown
   for confirmation (ConsequencesModal); then they're applied to the records (useRecordEffects).
     · A property's type, options or range change: each value is converted where it still fits and
       cleared where it doesn't (convertPropertyValue) — the counts are shown.
     · Archiving: the property is hidden from forms, tables, cards, filters and workflows; its values
       are kept and come back when it's restored.
     · Deleting (Properties table only): the property and its values on every record go for good.
     · Removing a relationship: the linked records are unlinked (the records stay), and Customer
       Profile and Accounting are no longer shared between them.
   Workflows that use the property are named (they'll need attention), and a property a pipeline
   follows can't change type, be archived or be deleted until the pipeline changes. */
// The holders' records: a record type's, or the users (their values: what's set, else generated).
const holderRecords = (data, records, objectId) => objectId === 'users'
  ? (data.users || []).map(u => ({id:u.id, ...(typeof userPropertiesOf === 'function' ? userPropertiesOf(data, u.id) || {} : u.profile || {})})) : (records[objectId] || []);
const holderNoun = (data, objectId, n) => { const one = objectName(data, objectId).replace(/s$/, '').toLowerCase(); return `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`; };
const workflowsUsingProperty = (data, p) => (data.workflows || []).filter(w => (p.objectId === 'users' || (w.context || {}).object === p.objectId) && JSON.stringify(w).includes(`"${p.key}"`));
const pipelinesFollowing = (data, p) => (data.pipelines || []).filter(pl => pl.objectId === p.objectId && pl.source === 'property' && pl.propertyKey === p.key);
const typeShapeChanged = (a, b) => propertyTypeId(a.type) !== propertyTypeId(b.type) || JSON.stringify(a.options || []) !== JSON.stringify(b.options || [])
  || JSON.stringify(a.range || null) !== JSON.stringify(b.range || null) || !!a.currencyOnly !== !!b.currencyOnly;
/* One change's consequences: {lines, blockers}. `change`: {kind:'edit', before, after} |
   {kind:'archive' | 'delete', before} | {kind:'unlink', association}. */
function changeConsequences(data, records, change){
  const lines = [], blockers = [];
  if(change.kind === 'retype'){
    const a = change.association, one = (id) => objectName(data, id).replace(/s$/, '').toLowerCase();
    linkBreaks(records, a, a.type).forEach(b => blockers.push(`${objectName(data, a.a)} → ${objectName(data, a.b)} can't be ${a.type} while ${holderNoun(data, b.object, b.n)} ${b.n === 1 ? 'has' : 'have'} more than one ${one(b.of)}.`));
    return {lines, blockers};
  }
  if(change.kind === 'unlink'){
    const a = change.association, n = associationLinkCount(records, a);
    lines.push(`${objectName(data, a.a)} ↔ ${objectName(data, a.b)} removed — ${n ? `${n.toLocaleString('en-US')} linked ${n === 1 ? 'record' : 'records'} will be unlinked (the records stay)` : 'no records are linked'}; Customer Profile and Accounting won't be shared between them.`);
    return {lines, blockers};
  }
  const p = change.before, recs = holderRecords(data, records, p.objectId), withValue = recs.filter(r => !propertyIsEmpty(p, r[p.key]));
  const flows = workflowsUsingProperty(data, p), pipes = pipelinesFollowing(data, p);
  const usedIn = flows.length ? ` Used in ${flows.length === 1 ? 'the workflow' : `${flows.length} workflows`} ${flows.map(w => `“${w.name || 'Untitled workflow'}”`).join(', ')} — ${flows.length === 1 ? 'it' : 'they'} will need attention.` : '';
  if(change.kind === 'archive'){
    if(pipes.length) blockers.push(`${p.label} drives the pipeline ${pipes.map(x => `“${x.label}”`).join(', ')} — change the pipeline first.`);
    lines.push(`${p.label} will be archived: hidden from forms, tables, cards, filters and workflows. The values on ${holderNoun(data, p.objectId, withValue.length)} are kept and come back if it's restored.${usedIn}`);
  } else if(change.kind === 'delete'){
    if(pipes.length) blockers.push(`${p.label} drives the pipeline ${pipes.map(x => `“${x.label}”`).join(', ')} — change the pipeline first.`);
    lines.push(`${p.label} and its values on ${holderNoun(data, p.objectId, withValue.length)} will be deleted permanently. This can't be undone.${usedIn}`);
  } else if(change.kind === 'edit' && typeShapeChanged(p, change.after)){
    const a = change.after, typeChanged = propertyTypeId(p.type) !== propertyTypeId(a.type);
    if(typeChanged && pipes.length && propertyTypeId(a.type) !== 'Single Selection') blockers.push(`${p.label} drives the pipeline ${pipes.map(x => `“${x.label}”`).join(', ')} — its type can't change while it does.`);
    const results = withValue.map(r => convertPropertyValue(p, a, r[p.key])), cleared = results.filter(x => x.cleared).length;
    const what = typeChanged ? `${p.label}: ${propertyTypeId(p.type)} → ${propertyTypeId(a.type)}.` : `${p.label}: its ${CHOICE_TYPES.includes(propertyTypeId(a.type)) ? 'options' : 'settings'} change.`;
    const kept = withValue.length - cleared, fit = cleared === 1 ? 'it doesn’t' : 'they don’t';
    const outcome = !cleared ? `all ${typeChanged ? 'will be converted' : 'stay'}` : !kept ? `${withValue.length === 1 ? 'it' : `all ${withValue.length.toLocaleString('en-US')}`} will be cleared because ${fit} fit the new ${typeChanged ? 'type' : 'options'}`
      : `${kept.toLocaleString('en-US')} will be ${typeChanged ? 'converted' : 'kept'}, ${cleared.toLocaleString('en-US')} cleared because ${fit} fit`;
    if(withValue.length) lines.push(`${what} ${holderNoun(data, p.objectId, withValue.length)} ${withValue.length === 1 ? 'has' : 'have'} a value — ${outcome}.${usedIn}`);
    else if(flows.length) lines.push(`${what}${usedIn}`);
    if(pipes.length && JSON.stringify(p.options || []) !== JSON.stringify(a.options || [])) lines.push(`The pipeline ${pipes.map(x => `“${x.label}”`).join(', ')} takes the new options as its stages.`);
  }
  return {lines, blockers};
}
// How many links a relationship holds now (the defined ones store them on the records; others hold none yet).
const ASSOCIATION_LINKS = {
  'contacts|deals':     {count:(r) => (r.deals || []).reduce((n, d) => n + contactIdsOf(d).length, 0),      unlink:[['deals', (d) => contactIdsOf(d).length ? {...d, contactIds:[]} : d]]},
  'contacts|customers': {count:(r) => (r.customers || []).reduce((n, c) => n + contactIdsOf(c).length, 0),  unlink:[['customers', (c) => contactIdsOf(c).length ? {...c, contactIds:[]} : c]]},
  'customers|deals':    {count:(r) => (r.customers || []).reduce((n, c) => n + (c.dealIds || []).length, 0), unlink:[['customers', (c) => (c.dealIds || []).length ? {...c, dealIds:[]} : c]]},
};
const associationPair = (a) => [a.a, a.b].sort().join('|');
const associationLinkCount = (records, a) => { const l = ASSOCIATION_LINKS[associationPair(a)]; return l ? l.count(records || {}) : 0; };
/* Applies the changes' effects to the records: `updateRecords(objectId, fn)` (App's record stores);
   a user's values are on the user (settings data). */
function useRecordEffects(setData, updateRecords){
  return (changes) => (changes || []).forEach(ch => {
    if(ch.kind === 'unlink'){ const l = ASSOCIATION_LINKS[associationPair(ch.association)]; if(l && updateRecords) l.unlink.forEach(([object, fn]) => updateRecords(object, rs => rs.map(fn))); return; }
    if(ch.kind === 'archive' || ch.kind === 'retype') return;   // values stay; a type change touches no record
    const p = ch.before, rewrite = ch.kind === 'delete' ? () => undefined
      : (v) => { const c = convertPropertyValue(p, ch.after, v); return c.cleared ? '' : c.value; };
    if(ch.kind === 'edit' && !typeShapeChanged(p, ch.after)) return;
    const apply = (r) => { if(!(p.key in r)) return r; const v = rewrite(r[p.key]); if(v === undefined){ const {[p.key]:_, ...rest} = r; return rest; } return samePropertyValue(v, r[p.key]) ? r : {...r, [p.key]:v}; };
    if(p.objectId === 'users') setData(d => ({...d, users:d.users.map(u => { const cur = (holderRecords(d, {}, 'users').find(x => x.id === u.id) || {});
      if(propertyIsEmpty(p, cur[p.key])) return u; const v = rewrite(cur[p.key]); const profile = {...(u.profile || {})};
      if(v === undefined) delete profile[p.key]; else profile[p.key] = v; return {...u, profile}; })}));
    else if(updateRecords) updateRecords(p.objectId, rs => rs.map(apply));
  });
}
// The confirmation: what the changes will do; blocked ones can't be saved.
function ConsequencesModal({title = 'Review Changes', lines, blockers, confirmLabel = 'Save Changes', danger, onCancel, onConfirm}){
  const blocked = (blockers || []).length > 0;
  return (
    <StModal title={title} primary={blocked ? undefined : confirmLabel} danger={danger} canSubmit={!blocked} onCancel={onCancel} onSubmit={onConfirm} width={520}>
      <div style={{display:'flex', flexDirection:'column', gap:10}}>
        {(blockers || []).map((b, i) => <div key={`b${i}`} style={{fontSize:13, color:T.red, lineHeight:1.5}}>{b}</div>)}
        {lines.map((l, i) => <div key={i} style={{fontSize:13, color:T.attioText, lineHeight:1.5, paddingLeft:12, borderLeft:`2px solid ${T.attioLine}`}}>{l}</div>)}
      </div>
    </StModal>
  );
}

/* ── Settings → Objects ─────────────────────────────────────────────────────────────────── */

const OBJECT_COLS = [
  {key:'name', label:'Record Name', width:240}, {key:'records', label:'Total Entries', width:120}, {key:'assoc', label:'Associated Records', width:180},
  {key:'props', label:'Properties', width:160}, {key:'group', label:'Group', width:160}, {key:'createdBy', label:'Created By', width:170},
];
/* `records`: each Object's records ({contacts, deals, customers}); an Object without a records
   store has none. The Records count is information only (not a link). */
function ObjectsSettings({data, setData, navigate, records = {}, updateRecords, onWorkflowOpen, target, onTargetDone}){
  const applyEffects = useRecordEffects(setData, updateRecords);
  const [creating, setCreating] = React.useState(false);
  const [stub, setStub] = React.useState(null);
  const [deleting, setDeleting] = React.useState(null);   // the Object being deleted
  const [details, setDetails] = React.useState(null);     // the record type whose details are open
  const [workflow, setWorkflow] = React.useState(null);   // a new workflow for a record type
  // Quick Search: open the record type's details.
  React.useEffect(() => { if(!target) return; if(target.kind === 'record') setDetails(target.id); onTargetDone && onTargetDone(); }, [target && target.nonce]);
  const recordCount = (id) => (records[id] || []).length;
  // Settings & Administration → Records: each record type shows to those who may view it.
  const rows = React.useMemo(()=>data.objects.filter(o => adminRecordsCan('view', o)).map(o => {
    const a = objectAssociations(data, o.id).length, p = objectProperties(data, o.id).length;
    return {...o, assocCount:a, propCount:p, assoc:String(a), props:String(p), records:String(recordCount(o.id)), createdBy:creatorOf(o)};
  }), [data.objects, data.associations, data.properties, records]);
  // Bulk Actions → Delete: record types with no entries, as Delete Record (their properties, pipelines, associations and workflows go too).
  const objectBulk = useTableBulkDelete({rows, noun:'record', canDelete:(r) => adminRecordsCan('delete', data.objects.find(o => o.id === r.id)) && !recordCount(r.id),
    skipNote:'that have entries', note:'Their properties, pipelines, associations, workflows and navigation items are deleted too.',
    remove:(ids) => setData(d => ids.reduce((x, id) => deleteObjectFrom(x, id), d))});
  const schema = {
    properties:OBJECT_COLS, filterProps:[{key:'name', label:'Record Name', type:'text'}, {key:'group', label:'Group', type:'select'}],
    selectValues:{group:OBJECT_GROUPS}, noun:'record', searchKeys:['name', 'group'], fillWidth:true, bulkActions:objectBulk.bulkActions,
    /* Counts are underlined numbers. Properties opens the Properties view filtered to this Object;
       what Associated Objects opens is not defined yet. */
    renderCell: (key, r) => key === 'props'
      ? countLink(r.propCount, ()=>{ setData(d => ({...d, propertiesObjectId:r.id})); navigate('settings.properties'); })
      : key === 'assoc' ? countLink(r.assocCount, ()=>setStub(`${r.name} · Associated Records`))
      // The name opens the record type's details.
      : key === 'name' ? <ContactName name={r.name} onOpen={()=>setDetails(r.id)} style={{fontSize:'inherit', fontWeight:500}}/>
      : undefined,
    // Actions: the workflow quick action (record types workflows run on), then ⋯.
    renderActions: (r) => { const o = data.objects.find(x => x.id === r.id); const items = [
        ...(adminRecordsCan('edit', o) ? [{label:'Edit Record', onClick:()=>setStub(`Edit ${r.name}`)}] : []),
        ...(adminRecordsCan('delete', o) ? [{label:'Delete Record', danger:true, onClick:()=>setDeleting(data.objects.find(o => o.id === r.id))}] : []),
      ];
      return actionsWithWorkflow(workflowsAvailableFor(r.id) && workflowCan('create'), ()=>setWorkflow(newWorkflowDraft({object:r.id}, {type:'record', objectId:r.id})),
        items.length ? <RowActionsMenu title="Record Actions" items={items}/> : null); },
  };
  return (
    <div style={{position:'relative', flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden'}}>
    <SettingsPage fill>
      <div style={{display:'flex', flexDirection:'column', flex:1, minHeight:0}}>
        {/* Its own store: views saved before the rename were called All Objects, without Total Entries. */}
        <RecordViewsModule flushTop storeKey="views:ov-all-v2" schema={schema} rows={rows} columns={OBJECT_COLS.map(c => c.key)} defaultViews={[{id:'ov-all', name:'All Records'}]}
          actions={() => adminRecordsCan('create') && <NewButton label="New Record" onClick={()=>setCreating(true)}/>}/>
      </div>
      {creating && <CreateObjectPanel data={data} onClose={()=>setCreating(false)}
        onCreate={(obj, assocs, props) => {
          // A new record type and its properties are their creator's.
          const by = CURRENT_USER.name;
          setData(d => ({...d, objects:[...d.objects, {...obj, createdBy:by}], associations:[...d.associations, ...assocs], properties:withMergeStatus(obj, [...d.properties, ...props.map(p => ({...p, createdBy:by}))])}));
          setCreating(false);
        }}/>}
      {objectBulk.bulkModal}
      {deleting && <DeleteObjectModal data={data} object={deleting} recordCount={recordCount(deleting.id)} onClose={()=>setDeleting(null)}
        onDelete={() => { setData(d => deleteObjectFrom(d, deleting.id)); setDeleting(null); }}/>}
      {details && <RecordDetailsPanel data={data} objectId={details} records={records} onClose={()=>setDetails(null)}
        onSave={({object, associations, properties}, changes) => {
          applyEffects(changes);
          setData(d => ({...d, objects:d.objects.map(o => o.id === object.id ? object : o),
            associations:[...d.associations.filter(a => a.a !== object.id && a.b !== object.id), ...associations],
            // Each property where it was (its order across Settings kept); new ones after.
            properties:withMergeStatus(object, [...d.properties.map(p => p.objectId === object.id ? properties.find(x => x.key === p.key) || (propertyShown(data, p) ? null : p) : p).filter(Boolean),
              ...properties.filter(x => !d.properties.some(p => p.objectId === object.id && p.key === x.key))])}));
          setDetails(null);
        }}/>}
      {stub && <StubPanel title={stub} onClose={()=>setStub(null)} zIndex={110}/>}
    </SettingsPage>
    {workflow && <SettingsWorkflow data={data} setData={setData} initial={workflow} onClose={()=>setWorkflow(null)} onStub={setStub} onWorkflowOpen={onWorkflowOpen}/>}
    </div>
  );
}

/* A record type's details: the Create Record panel (RecordTypePanel), filled in and editable. */
// Merge Reporting turned on for a record type without Merge Status (a new one): it gets it.
const withMergeStatus = (object, properties) => object.mergeReporting && !properties.some(p => p.objectId === object.id && p.key === 'mergeStatus')
  ? [...properties, mergeRecordProperty(object.id)] : properties;
const RecordDetailsPanel = ({data, objectId, onClose, onSave, records}) => <RecordTypePanel data={data} objectId={objectId} onClose={onClose} onSave={onSave} records={records}/>;


/* Deleting an Object: only when it has no records. Everything that belongs to it goes with it —
   its properties, pipelines, associations, workflows that run on it, and its navigation item —
   listed in the confirmation first, so nothing is removed silently and nothing is left pointing
   at an Object that's gone. */
const objectDependents = (d, id) => ({
  properties:(d.properties || []).filter(p => p.objectId === id),
  pipelines:(d.pipelines || []).filter(p => p.objectId === id),
  associations:objectAssociations(d, id),
  workflows:(d.workflows || []).filter(w => (w.context || {}).object === id),
});
const deleteObjectFrom = (d, id) => {
  const dep = objectDependents(d, id), pipeIds = dep.pipelines.map(p => p.id);
  return {...d,
    objects:d.objects.filter(o => o.id !== id),
    properties:d.properties.filter(p => p.objectId !== id),
    pipelines:(d.pipelines || []).filter(p => !pipeIds.includes(p.id)),
    associations:d.associations.filter(a => a.a !== id && a.b !== id),
    workflows:(d.workflows || []).filter(w => (w.context || {}).object !== id),
    propertiesObjectId: d.propertiesObjectId === id ? null : d.propertiesObjectId};
};
// A record type is deleted with typed "Delete" (as records and bulk deletes); one that has records can't be.
function DeleteObjectModal({data, object, recordCount, onClose, onDelete}){
  const [typed, setTyped] = React.useState('');
  const dep = objectDependents(data, object.id);
  const other = (a) => objectName(data, a.a === object.id ? a.b : a.a);
  if(recordCount > 0) return (
    <StModal title="Can't Delete Record" cancelLabel="Close" onCancel={onClose}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>
        {object.name} has {recordCount} {recordCount === 1 ? 'record' : 'records'}. Delete its records first; a record type can be deleted only when it has none.
      </div>
    </StModal>
  );
  const lines = [
    dep.properties.length && `${dep.properties.length} ${dep.properties.length === 1 ? 'property' : 'properties'}`,
    dep.pipelines.length && `${dep.pipelines.length} ${dep.pipelines.length === 1 ? 'pipeline' : 'pipelines'}: ${dep.pipelines.map(p => p.label).join(', ')}`,
    dep.associations.length && `${dep.associations.length} ${dep.associations.length === 1 ? 'association' : 'associations'}: with ${dep.associations.map(other).join(', ')}`,
    dep.workflows.length && `${dep.workflows.length} ${dep.workflows.length === 1 ? 'workflow' : 'workflows'}: ${dep.workflows.map(w => w.name || 'Untitled workflow').join(', ')}`,
    'Its item in the CRM navigation',
  ].filter(Boolean);
  return (
    <StModal title="Delete Record" primary="Delete Record" danger canSubmit={typed === 'Delete'} onCancel={onClose} onSubmit={()=>typed === 'Delete' && onDelete()}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{object.name} has no records. Deleting it also deletes:</div>
      <ul style={{margin:0, paddingLeft:18, display:'flex', flexDirection:'column', gap:4}}>
        {lines.map(l => <li key={l} style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>{l}</li>)}
      </ul>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>This can't be undone. Type <strong>Delete</strong> to confirm.</div>
      <input autoFocus value={typed} onChange={e=>setTyped(e.target.value)} placeholder="Type Delete to confirm" aria-label="Type Delete to confirm" style={fieldInput}/>
    </StModal>
  );
}

/* The relationship as plain text + chevron; clicking opens the options. */
const RELATIONSHIP_MENU = ['Many-to-many', 'Many-to-one', 'One-to-many'];
function RelationshipPicker({value, onChange}){
  const [open, setOpen] = React.useState(false);
  return (
    <div style={{position:'relative', flexShrink:0}}>
      <button onClick={()=>setOpen(o => !o)} style={{display:'inline-flex', alignItems:'center', gap:4, border:'none', background:'transparent', padding:0,
        cursor:'pointer', fontFamily:'inherit', fontSize:13, color:T.gray800, whiteSpace:'nowrap'}}>
        {value}<Icon name="chevDown" size={T.chevronSize} color={T.gray600}/>
      </button>
      <MenuShell open={open} onClose={()=>setOpen(false)} anchorRight width={170}>
        {RELATIONSHIP_MENU.map(t => <MenuItem key={t} label={t} icon={t === value ? <Icon name="check" size={11} color={T.blue}/> : <span style={{width:11}}/>}
          onClick={()=>{ onChange(t); setOpen(false); }}/>)}
      </MenuShell>
    </div>
  );
}

/* Create Record — and a record type's details — one right-side panel (the Edit Permissions drawer
   pattern) in two sections. Left: Record Name, Group, Associated Records (fixed-height rows;
   relationship as text + chevron). Right: Properties — each one's label, type and settings, and
   its creation-form toggles; Add Property adds one.
   `objectId`: the record type being edited (else a new one). Everything is editable; what a change
   does to the records is shown before it's saved (ConsequencesModal) — values converted or cleared,
   workflows that use a property, records unlinked. Properties are archived here (restored from
   Archived properties, below a separator) — deleted only in the Properties table. A property keeps
   its key (its records' values stay with it); the record's name, owner, pipeline and stage keep their
   type. The links stored on the records (Contacts → Deals, Contacts → Customers, Deals ↔ Customers)
   keep their relationship type; they can be removed.
   `onSave({object, associations, properties}, changes)`: the record type, its associations and
   properties, and the changes whose effects reach the records. */
const blankDraftProperty = () => ({id:`dp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, label:'', type:PROPERTY_TYPES[0], options:[''], range:{label:'', min:'', max:''}, onCreate:true, mandatory:false});
function RecordTypePanel({data, objectId, onClose, onSave, records = {}}){
  const obj = objectId ? data.objects.find(o => o.id === objectId) : null;
  const editing = !!obj;
  const initial = React.useMemo(() => ({
    name: obj ? obj.name : '', group: obj ? obj.group || '' : '',
    merge: !!(obj && obj.mergeReporting),
    links: Object.fromEntries((obj ? objectAssociations(data, obj.id) : []).map(a => { const other = a.a === obj.id ? a.b : a.a;
      return [other, {type: a.a === obj.id ? a.type : inverseRelationship(a.type), id:a.id}]; })),
    props: (obj ? allObjectProperties(data, obj.id) : []).map(p => ({...p, id:`ex-${p.key}`, existing:true, type:propertyTypeId(p.type), archived:!!p.archived,
      options: p.options && p.options.length ? [...p.options] : [''], range:p.range || {label:'', min:'', max:''}})),
  }), [objectId]);
  const [name, setName] = React.useState(initial.name);
  const [group, setGroup] = React.useState(initial.group);
  const [links, setLinks] = React.useState(initial.links);   // objectId → {type, id?, defined?}
  const [merge, setMerge] = React.useState(initial.merge);   // Enable Merge Cases Reporting
  const [props, setProps] = React.useState(initial.props);
  const [review, setReview] = React.useState(null);   // {lines, blockers, result, changes} before saving
  const n = name.trim();
  const taken = data.objects.some(o => o.id !== objectId && o.name.toLowerCase() === n.toLowerCase());
  const toggle = (id) => setLinks(l => { const x = {...l}; if(x[id]) delete x[id]; else x[id] = {type:'Many-to-many'}; return x; });
  const setProp = (id, patch) => setProps(ps => ps.map(p => p.id === id ? {...p, ...patch} : p));
  const dupLabel = (p) => props.some(x => x !== p && x.label.trim() && x.label.trim().toLowerCase() === p.label.trim().toLowerCase());
  const propsOk = props.every(p => p.label.trim() && !dupLabel(p) && (p.system || typeConfigOk(p.type, p.options, p.range)));
  const changed = !editing || JSON.stringify({name, group, merge, links, props}) !== JSON.stringify({name:initial.name, group:initial.group, merge:initial.merge, links:initial.links, props:initial.props});
  const ok = !!n && !taken && !!group && propsOk && changed;
  const active = props.filter(p => !p.archived), archived = props.filter(p => p.archived);
  const build = () => {
    const id = obj ? obj.id : `obj-${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
    const associations = Object.entries(links).map(([b, l]) => {
      const before = obj && objectAssociations(data, obj.id).find(a => a.id === l.id);
      return before ? {...before, type: before.a === id ? l.type : inverseRelationship(l.type)} : {id:`as-${id}-${b}`, a:id, b, type:l.type};
    });
    const properties = props.map(p => {
      if(!p.existing) return draftToProperty(id, p);
      const {id:_, existing, ...orig} = p, base = allObjectProperties(data, id).find(x => x.key === p.key) || orig;
      const {archived:__, ...rest} = base;
      return {...rest, label:p.label.trim(), ...(p.locked ? {} : {type:p.type}), ...typeSettings(p.locked ? base.type : p.type, p.options, p.range),
        ...(p.locked ? {} : {onCreate:!!p.onCreate, mandatory:!!p.onCreate && !!p.mandatory}), ...(p.archived ? {archived:true} : {})};
    });
    // What reaches the records: a property's shape changing, archiving, a stored link removed.
    const before = (key) => obj && allObjectProperties(data, obj.id).find(x => x.key === key);
    const changes = !obj ? [] : [
      ...properties.filter(p => before(p.key) && !before(p.key).archived && p.archived).map(p => ({kind:'archive', before:before(p.key)})),
      ...properties.filter(p => before(p.key) && !p.archived && typeShapeChanged(before(p.key), p)).map(p => ({kind:'edit', before:before(p.key), after:p})),
      ...objectAssociations(data, obj.id).filter(a => !associations.some(x => x.id === a.id)).map(a => ({kind:'unlink', association:a})),
      // A link stored on the records whose type changes: blocked while existing links would break it.
      ...associations.map(a => ({a, before:objectAssociations(data, obj.id).find(x => x.id === a.id)}))
        .filter(({a, before}) => before && before.type !== a.type && linkStoreOf(a.a, a.b)).map(({a}) => ({kind:'retype', association:a})),
    ];
    const {merge:_m, ...base} = obj || {};
    return {result:{object:{...base, id, name:n, group, mergeReporting:merge}, associations, properties}, changes};
  };
  const save = () => {
    const {result, changes} = build();
    const found = changes.map(ch => changeConsequences(data, records, ch));
    const lines = found.flatMap(f => f.lines), blockers = found.flatMap(f => f.blockers);
    if(lines.length || blockers.length) setReview({lines, blockers, result, changes});
    else onSave(result, changes);
  };
  const sectionLabel = {fontSize:13, fontWeight:500, color:T.attioText};
  useEscapeClose(onClose);
  // A side panel like the others (beneath the app header, title left, × right; Escape closes it), wide for its two columns.
  return (
    <ContentSidePanel width={PANEL_DOC} zIndex={100} style={{background:'#fff', borderLeft:`1px solid ${T.border}`, boxShadow:'-8px 0 24px rgba(16,24,40,.08)', display:'flex', flexDirection:'column'}}>
        <div style={{display:'flex', alignItems:'center', gap:10, padding:'16px 20px', borderBottom:`1px solid ${T.border}`, flexShrink:0}}>
          <span style={{flex:1, fontSize:15, fontWeight:600, color:T.attioText}}>{editing ? 'Edit Record' : 'Add Record'}</span>
          <button onClick={onClose} title="Close" style={{border:'none', background:'transparent', cursor:'pointer', display:'flex', padding:4}}><Icon name="close" size={14} color={T.gray600}/></button>
        </div>

        {/* Two sections (the Add Property / Add User / Add Team pattern): one vertical separator,
            each side scrolling on its own, no boxes. */}
        <div style={{flex:1, minHeight:0, display:'flex'}}>
          {/* Left — Record Name, Group (stacked), Associated Records. */}
          <div style={{flex:1, minWidth:0, overflowY:'auto', padding:'16px 24px', display:'flex', flexDirection:'column', gap:14}}>
            {/* Labels beside the fields, as every create and edit panel. */}
            <Field label="Record Name" wide required>
              <input id="object-name" autoFocus={!editing} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Projects" style={fieldInput}/>
              {taken && <div style={{fontSize:12, color:T.red, marginTop:4}}>A record with this name already exists.</div>}
            </Field>
            <Field label="Group" wide required><FormSelect value={group} placeholder="Select group" options={OBJECT_GROUPS} onChange={setGroup}/></Field>
            <Field label="Associated Records" wide><div>
              {/* Fixed-height rows (as the Add Team user list) — selecting doesn't change the height;
                  the relationship shows as text + chevron. */}
              {data.objects.filter(o => o.id !== objectId).map((o, i) => { const l = links[o.id]; return (
                <div key={o.id} style={{display:'flex', alignItems:'center', gap:10, height:38, boxSizing:'border-box', borderTop: i ? `1px solid ${T.border}` : 'none'}}>
                  <label onClick={()=>toggle(o.id)} style={{flex:1, minWidth:0, display:'flex', alignItems:'center', gap:10, cursor:'pointer', fontSize:13, color:T.attioText, whiteSpace:'nowrap'}}>
                    <RowCheckbox checked={!!l} onChange={()=>toggle(o.id)}/>{o.name}
                  </label>
                  {l && <RelationshipPicker value={l.type} onChange={v=>setLinks(x => ({...x, [o.id]:{...x[o.id], type:v}}))}/>}
                </div>
              ); })}
            </div></Field>
            <Field label="Merge" wide><MergeToggle on={merge} onChange={setMerge}/></Field>
          </div>

          {/* Right — Properties: Add Property top-right; each property's Label and Type, its settings below. */}
          <div style={{flex:1, minWidth:0, overflowY:'auto', padding:'16px 24px', borderLeft:`1px solid ${T.border}`}}>
            <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6}}>
              <span style={sectionLabel}>Properties</span>
              <button onClick={()=>setProps(ps => [...ps, blankDraftProperty()])} className={LINK_CLASS} style={{display:'inline-flex', alignItems:'center', gap:6, border:'none', background:'transparent', padding:'4px 0', cursor:'pointer', fontFamily:'inherit', fontSize:13, color:T.attioText}}>
                <Icon name="plus" size={13} color={T.attioText}/> Add Property
              </button>
            </div>
            {!active.length && <div style={{fontSize:12.5, color:T.gray400, padding:'6px 0'}}>No properties yet</div>}
            {active.map((p, i) => (
              <div key={p.id} style={{padding:'12px 0', borderTop: i ? `1px solid ${T.border}` : 'none', display:'flex', flexDirection:'column', gap:10}}>
                <DraftPropertyFields p={p} duplicate={dupLabel(p)} setProp={(patch)=>setProp(p.id, patch)}
                  onRemove={p.existing ? null : ()=>setProps(ps => ps.filter(x => x.id !== p.id))} onArchive={p.existing ? ()=>setProp(p.id, {archived:true}) : null}/>
              </div>
            ))}
            {/* Archived properties — below a separator: their values are kept; Restore brings one back. */}
            {archived.length > 0 && (
              <div style={{marginTop:16, paddingTop:12, borderTop:`1px solid ${T.borderStrong}`}}>
                <div style={{...sectionLabel, marginBottom:6}}>Archived properties</div>
                {archived.map(p => (
                  <div key={p.id} style={{display:'flex', alignItems:'center', gap:10, minHeight:38, borderTop:`1px solid ${T.border}`}}>
                    <span style={{flex:1, minWidth:0, fontSize:13, color:T.attioText}}>{p.label} <span style={{color:T.attioMuted}}>· {propertyTypeId(p.type)}</span></span>
                    <button onClick={()=>setProp(p.id, {archived:false})} className={LINK_CLASS} style={{border:'none', background:'transparent', cursor:'pointer', fontFamily:'inherit', fontSize:13, color:T.attioText}}>Restore</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{display:'flex', alignItems:'center', justifyContent:'flex-end', gap:8, padding:'12px 20px', borderTop:`1px solid ${T.border}`, flexShrink:0}}>
          <StSecondary label="Cancel" onClick={onClose}/>
          {/* Saving changes a record type: Settings & Administration → Records → Edit (Create for a new one) — View alone reads it (2026-12-01, the audit). */}
          {(editing ? adminRecordsCan('edit', obj) : adminRecordsCan('create')) && <StCta label={editing ? 'Save Changes' : 'Add Record'} disabled={!ok} onClick={()=>ok && save()}/>}
        </div>
      {review && <ConsequencesModal lines={review.lines} blockers={review.blockers} onCancel={()=>setReview(null)}
        onConfirm={()=>{ const r = review; setReview(null); onSave(r.result, r.changes); }}/>}
    </ContentSidePanel>
  );
}
const CreateObjectPanel = ({data, onClose, onCreate}) => <RecordTypePanel data={data} onClose={onClose} onSave={(r)=>onCreate(r.object, r.associations, r.properties)}/>;

/* ── Settings → Properties ── every property; each belongs to one Object. ─────────────────── */

const PROPERTY_COLS = [
  {key:'label', label:'Property Label', width:260}, {key:'type', label:'Property Type', width:200}, {key:'objectName', label:'Record', width:180}, {key:'createdBy', label:'Created By', width:170},
  // Enabled (2026-11-27): a built-in Lead, Deal or Customer property's switch (propertyEnabled).
  {key:'enabled', label:'Enabled', width:120},
];
/* Properties' and Pipelines' tabs, one per record type the workspace has, by its name: Lead / Deal /
   Customer <Plural>, each the list filtered to that record type. */
const objectFilter = (name) => ({nodes:[{id:`f-obj-${name}`, kind:'row', joinOp:'AND', prop:'objectName', op:'is', value:name, value2:'', values:[]}]});
const recordTypeViews = (data, prefix, plural) => [['contacts', 'Lead'], ['deals', 'Deal'], ['customers', 'Customer']].filter(([id]) => data.objects.some(o => o.id === id))
  .map(([id, one]) => ({id:`${prefix}-${id}`, name:`${typeSingular(id, one)} ${plural}`, filters:objectFilter(objectName(data, id))}));

function PropertiesSettings({data, setData, records = {}, updateRecords, onWorkflowOpen, target, onTargetDone}){
  const [editing, setEditing] = React.useState(null);   // 'new' | property
  const [review, setReview] = React.useState(null);     // {title, lines, blockers, confirmLabel, danger, apply}
  const applyEffects = useRecordEffects(setData, updateRecords);
  const findProp = (r) => data.properties.find(p => p.key === r.key && p.objectId === r.objectId);
  const reviewThen = (change, title, confirmLabel, danger, apply) => {
    const c = changeConsequences(data, records, change);
    if(!c.lines.length && !c.blockers.length) return apply();
    setReview({title, ...c, confirmLabel, danger, apply});
  };
  const setArchived = (p, archived) => setData(d => ({...d, properties:d.properties.map(x => x.key === p.key && x.objectId === p.objectId ? (archived ? {...x, archived:true} : (({archived:_, ...rest}) => rest)(x)) : x)}));
  const setEnabled = (p, on) => p && setData(d => ({...d, properties:d.properties.map(x => x.key === p.key && x.objectId === p.objectId ? (on ? (({disabled:_, ...rest}) => rest)(x) : {...x, disabled:true}) : x)}));
  const archive = (p) => reviewThen({kind:'archive', before:p}, `Archive ${p.label}`, 'Archive Property', false, () => setArchived(p, true));
  const remove = (p) => reviewThen({kind:'delete', before:p}, `Delete ${p.label}`, 'Delete Property', true, () => {
    applyEffects([{kind:'delete', before:p}]);
    setData(d => ({...d, properties:d.properties.filter(x => !(x.key === p.key && x.objectId === p.objectId))}));
  });
  // Quick Search: open the property (Edit Property).
  React.useEffect(() => {
    if(!target) return;
    const p = target.kind === 'property' && data.properties.find(x => x.objectId === target.objectId && x.key === target.key);
    // Opened for editing only with its Edit (2026-12-01, the audit — Quick Search skipped it).
    if(p && (!ADMIN_RECORD_OBJECTS.includes(p.objectId) || adminPropertyCan(p.objectId, 'edit', p))) setEditing(p);
    onTargetDone && onTargetDone();
  }, [target && target.nonce]);
  const [workflow, setWorkflow] = React.useState(null);   // a new workflow for a property
  const [stub, setStub] = React.useState(null);
  const [fromObject] = React.useState(data.propertiesObjectId);
  React.useEffect(()=>{ if(data.propertiesObjectId) setData(d => ({...d, propertiesObjectId:null})); }, []);
  /* Source: System (built in) or Custom (added in Settings); Created By: who added it — "System"
     for a built-in one (2026-11-17). Both are filters. */
  // A record type's properties show with its View (Settings & Administration → Properties, 2026-11-26).
  const rows = data.properties.filter(p => propertyShown(data, p) && (!ADMIN_RECORD_OBJECTS.includes(p.objectId) || adminPropertyCan(p.objectId, 'view'))).map(p => ({...p, id:`${p.objectId}:${p.key}`, objectName:objectName(data, p.objectId), type:propertyTypeId(p.type),
    source: p.system ? 'System' : 'Custom', createdBy: p.system ? 'System' : creatorOf(p),
    enabled: p.system && RECORD_OBJECTS.includes(p.objectId) ? (propertyEnabled(p) ? 'On' : 'Off') : ''}));
  // Users' properties have no Properties permissions; the record types' follow Settings & Administration → Properties (by who created each).
  const propCan = (objectId, action, prop) => !ADMIN_RECORD_OBJECTS.includes(objectId) || adminPropertyCan(objectId, action, prop);
  const addableHolders = PROPERTY_HOLDERS(data).filter(o => propCan(o.id, 'add'));
  const archivedTag = <span style={{marginLeft:8, fontSize:11.5, fontWeight:500, color:T.gray600, background:T.headerBg, borderRadius:9999, padding:'1px 8px'}}>Archived</span>;
  /* Bulk Actions: Archive, Restore and Delete — the row ⋯'s, for each ticked property they apply to
     (not a locked one; with the permission). One a blocker keeps (in use where it can't go) is
     skipped; what the rest change, and what's skipped, is reviewed once (nothing to review: done
     at once). Delete is then confirmed by typing Delete. */
  const [bulkDelete, setBulkDelete] = React.useState(null);   // {props, clear}
  const bulkRun = (kind, verb, ids, clear, applies, apply) => {
    const picked = ids.map(id => rows.find(r => r.id === id)).filter(Boolean), list = picked.filter(applies).map(findProp).filter(Boolean);
    const cs = kind === 'restore' ? list.map(p => ({p, c:{lines:[], blockers:[]}})) : list.map(p => ({p, c:changeConsequences(data, records, {kind, before:p})}));
    const go = cs.filter(x => !x.c.blockers.length), skipped = picked.length - go.length, Verb = verb.replace(/^./, c => c.toUpperCase());
    if(!go.length) return setReview({title:`${Verb} Properties`, lines:[], blockers:[`None of these properties can be ${verb}d.`]});
    // Nothing to review (as a single Archive or Restore): done at once.
    if(!skipped && go.every(x => !x.c.lines.length)) return apply(go.map(x => x.p), clear);
    setReview({title:`${Verb} ${bulkPlural(go.length, 'Property', 'Properties')}`, confirmLabel:Verb, danger:kind === 'delete', blockers:[],
      lines:[...(skipped ? [`${bulkPlural(skipped, 'property', 'properties')} can't be ${verb}d and will be skipped.`] : []), ...go.flatMap(x => x.c.lines)],
      apply:() => apply(go.map(x => x.p), clear)});
  };
  const bulkActions = (ids, clear) => [
    {label:'Archive', onClick:()=>bulkRun('archive', 'archive', ids, clear, (r) => !r.locked && !r.archived && propCan(r.objectId, 'edit', findProp(r)),
      (props, done) => { setData(d => ({...d, properties:d.properties.map(x => props.some(p => same(p, x)) ? {...x, archived:true} : x)})); done(); })},
    {label:'Restore', onClick:()=>bulkRun('restore', 'restore', ids, clear, (r) => !r.locked && r.archived && propCan(r.objectId, 'edit', findProp(r)),
      (props, done) => { setData(d => ({...d, properties:d.properties.map(x => props.some(p => same(p, x)) ? (({archived:_, ...rest}) => rest)(x) : x)})); done(); })},
    {label:'Delete', danger:true, onClick:()=>bulkRun('delete', 'delete', ids, clear, (r) => !r.locked && propCan(r.objectId, 'delete', findProp(r)),
      (props, done) => setBulkDelete({props, clear:done}))},
  ];
  const schema = {
    properties:PROPERTY_COLS, noun:'property', nounPlural:'properties', searchKeys:['label', 'type', 'objectName'], fillWidth:true, bulkActions,
    filterProps:[{key:'label', label:'Property Label', type:'text'}, {key:'type', label:'Property Type', type:'select'}, {key:'objectName', label:'Record', type:'select'},
      {key:'source', label:'Source', type:'select'}, {key:'createdBy', label:'Created By', type:'select'}],
    selectValues:{type:[...PROPERTY_TYPES, ...SYSTEM_PROPERTY_TYPES], objectName:PROPERTY_HOLDERS(data).map(o => o.name), source:['System', 'Custom'],
      createdBy:['System', ...[...new Set(rows.map(r => r.createdBy).filter(n => n && n !== 'System'))].sort()]},
    // Actions: the workflow quick action (a property workflows can watch — its Record and Property as the context), then ⋯.
    /* Settings & Administration → Properties (per record type): Edit (archiving and restoring
       included) and Delete, property by property. User Properties aren't covered by them. */
    renderActions: (r) => { const canEdit = propCan(r.objectId, 'edit', findProp(r)), canDelete = propCan(r.objectId, 'delete', findProp(r));
      const items = [
        ...(canEdit ? [{label:'Edit Property', onClick:()=>setEditing(findProp(r))}] : []),
        // The record's name, owner, pipeline and stage stay (the record relies on them).
        ...(r.locked ? [] : [...(canEdit ? [r.archived ? {label:'Restore Property', onClick:()=>setArchived(findProp(r), false)} : {label:'Archive Property', onClick:()=>archive(findProp(r))}] : []),
          ...(canDelete ? [{label:'Delete Property', danger:true, onClick:()=>remove(findProp(r))}] : [])]),
      ];
      return actionsWithWorkflow(workflowsAvailableFor(r.objectId) && workflowCan('create') && triggerProperties(data, r.objectId).some(p => p.key === r.key),
        ()=>setWorkflow(newWorkflowDraft({object:r.objectId, property:r.key}, {type:'property', objectId:r.objectId, propertyKey:r.key})),
        items.length ? <RowActionsMenu title="Property Actions" items={items}/> : null); },
    renderCell: (key, r) => key === 'label' && r.archived ? <span style={{color:T.gray600}}>{r.label}{archivedTag}</span>
      /* Enabled: a built-in property of a record type switches on or off for that record type (the
         Properties Edit permission); the name, owner, pipeline and stage stay on. */
      : key === 'enabled' && r.enabled ? <span onMouseDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} title={ALWAYS_ENABLED_KEYS.includes(r.key) ? 'Always on' : undefined} style={{display:'inline-flex'}}>
          <UtToggle on={r.enabled === 'On'} disabled={ALWAYS_ENABLED_KEYS.includes(r.key) || !propCan(r.objectId, 'edit', findProp(r))} onChange={(on)=>setEnabled(findProp(r), on)}/></span>
      : undefined,
  };
  /* Views: All Properties, Contact / Deal / Customer Properties (by default). From a record type's
     Properties count: its view opens; any other record type filters All Properties to it
     (unsaved) — no view is created. */
  const [focus] = React.useState(() => fromObject ? {prop:'objectName', op:'is', value:objectName(data, fromObject), nonce:Date.now()} : null);
  const same = (a, b) => a.key === b.key && a.objectId === b.objectId;
  // Saved before Contact was called Lead (2026-11-19): "Contact Properties" and its Contacts filter take the object's name, once (`leadName`).
  /* Also while it still reads Contact / Contacts Properties (the object was named Contact for a while,
     2026-11-27: the view took that name) — it follows the object's name whenever it does (2026-11-30). */
  const leadPropertiesView = (list) => (list || []).map(v => { if(v.id !== 'prv-contacts') return v;
    const stale = ['Contact Properties', 'Contacts Properties'].includes(v.name) && typeSingular('contacts', 'Lead') !== 'Contact';
    return stale ? {...v, leadName:true, name:`${typeSingular('contacts', 'Lead')} Properties`, filters:objectFilter(objectName(data, 'contacts'))} : v.leadName ? v : {...v, leadName:true}; })
    // Views saved with their own columns take the Enabled column once (2026-11-27).
    .map(v => v.enabledCol || !Array.isArray(v.columnOrder) || v.columnOrder.includes('enabled') ? v : {...v, enabledCol:true, columnOrder:[...v.columnOrder, 'enabled']});
  return (
    <div style={{position:'relative', flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden'}}>
    <SettingsPage fill>
      <div style={{display:'flex', flexDirection:'column', flex:1, minHeight:0}}>
        {/* Its own store (views saved before these defaults keep theirs elsewhere). */}
        <RecordViewsModule flushTop storeKey="views:prv-all-v3" schema={schema} rows={rows} columns={PROPERTY_COLS.map(c => c.key)}
          defaultViews={[{id:'prv-all', name:'All Properties'},
            ...recordTypeViews(data, 'prv', 'Properties'),
            {id:'prv-users', name:'User Properties', filters:objectFilter('Users')}]} focus={focus} adaptSaved={leadPropertiesView}
          actions={() => addableHolders.length > 0 && <NewButton label="New Property" onClick={()=>setEditing('new')}/>}/>
      </div>
      {editing && <PropertyModal data={data} property={editing === 'new' ? null : editing} holders={editing === 'new' ? addableHolders : null}
        defaultObjectId={editing === 'new' && !addableHolders.some(o => o.id === fromObject) ? (addableHolders[0] || {}).id : fromObject} onClose={()=>setEditing(null)}
        onSave={(p) => {
          const before = editing === 'new' ? null : editing;
          const apply = () => {
            if(before) applyEffects([{kind:'edit', before, after:p}]);
            // A new property is its creator's.
            // A property a pipeline follows: its options are that pipeline's stages (withPropertyStages).
            setData(d => withPropertyStages({...d, properties: !before ? [...d.properties, {...p, createdBy:CURRENT_USER.name}] : d.properties.map(x => same(x, before) ? p : x)}));
            setEditing(null);
          };
          if(before) reviewThen({kind:'edit', before, after:p}, `Change ${before.label}`, 'Save Changes', false, apply); else apply();
        }}/>}
      {review && <ConsequencesModal title={review.title} lines={review.lines} blockers={review.blockers} confirmLabel={review.confirmLabel} danger={review.danger}
        onCancel={()=>setReview(null)} onConfirm={()=>{ const r = review; setReview(null); r.apply(); }}/>}
      {bulkDelete && <BulkDeleteModal count={bulkDelete.props.length} noun="property" plural="properties" onCancel={()=>setBulkDelete(null)}
        onConfirm={()=>{ const {props, clear} = bulkDelete; applyEffects(props.map(p => ({kind:'delete', before:p})));
          setData(d => ({...d, properties:d.properties.filter(x => !props.some(p => same(p, x)))})); clear(); setBulkDelete(null); }}/>}
      {stub && <StubPanel title={stub} onClose={()=>setStub(null)} zIndex={110}/>}
    </SettingsPage>
    {workflow && <SettingsWorkflow data={data} setData={setData} initial={workflow} onClose={()=>setWorkflow(null)} onStub={setStub} onWorkflowOpen={onWorkflowOpen}/>}
    </div>
  );
}

/* Add / Edit Property. Left: label, type and that type's configuration. Right: the one Object it
   belongs to, and that Object's settings — Available During Creation and Mandatory (only when
   available). An existing contact field keeps its label, type and Object; Name and Contact Owner
   stay locked on. */
// `holders`: the record types a new property can be added to (the signed-in user's Add permission).
function PropertyModal({data, property, defaultObjectId, onClose, onSave, holders}){
  const editing = !!property;
  const system = editing && property.system;
  const [label, setLabel] = React.useState(property ? property.label : '');
  const [type, setType] = React.useState(property ? propertyTypeId(property.type) : PROPERTY_TYPES[0]);
  const [options, setOptions] = React.useState(property && property.options ? property.options : ['']);
  const [range, setRange] = React.useState(property && property.range ? property.range : {label:'', min:'', max:''});
  const [objectId, setObjectId] = React.useState(property ? property.objectId : (defaultObjectId || data.objects[0].id));
  const [onCreate, setOnCreate] = React.useState(property ? property.onCreate : true);
  const [mandatory, setMandatory] = React.useState(property ? property.mandatory : false);
  const [expires, setExpires] = React.useState(!!(property && property.expires)), canExpire = type === 'Date' && objectId === 'customers' && !(property && property.auto);
  const locked = editing && property.locked;
  const l = label.trim();
  // Labels are unique within an Object; different Objects can share one ("Status").
  const taken = data.properties.some(p => p.objectId === objectId && !(editing && p.key === property.key && p.objectId === property.objectId) && p.label.toLowerCase() === l.toLowerCase());
  const ok = !!l && !taken && typeConfigOk(type, options, range);
  const forUsers = objectId === 'users';
  const save = () => onSave({
    ...(property || {}), key: editing && property.objectId === objectId ? property.key : propertyKey(objectId, l),
    label:l, type, system:!!system, objectId, onCreate: !forUsers && onCreate, mandatory: !forUsers && onCreate && mandatory, locked:!!locked,
    ...typeSettings(type, options, range), expires:canExpire && expires ? true : undefined,
  });
  const colLabel = {fontSize:13, fontWeight:500, color:T.attioText, marginBottom:8, display:'block'};
  return (
    <StModal title={editing ? 'Edit Property' : 'Add Property'} primary={editing ? 'Save Property' : 'Add Property'} canSubmit={ok} onCancel={onClose} onSubmit={save} width={820}>
      {/* Two columns divided by a single vertical separator (no boxes). */}
      <div style={{display:'grid', gridTemplateColumns:'minmax(0, 1fr) minmax(0, 1fr)', alignItems:'stretch'}}>
        <div style={{display:'flex', flexDirection:'column', gap:14, minWidth:0, paddingRight:24}}>
          <div>
            <label style={fieldLabel} htmlFor="property-label">Property Label<Req/></label>
            <input id="property-label" autoFocus value={label} onChange={e=>setLabel(e.target.value)} placeholder="e.g. Passport Number" style={fieldInput}/>
            {taken && <div style={{fontSize:12, color:T.red, marginTop:4}}>{objectName(data, objectId)} already has a property with this label.</div>}
          </div>
          <div>
            <label style={fieldLabel}>Property Type<Req/></label>
            {locked
              ? <div title="The record relies on it" style={{...fieldInput, background:T.pageBg, color:T.gray600}}>{type}</div>
              : <FormSelect value={type} placeholder="Select property type" options={PROPERTY_TYPES} onChange={v=>v && setType(v)}/>}
          </div>
          <PropertyTypeConfig type={type} options={options} setOptions={setOptions} range={range} setRange={setRange}/>
          {canExpire && <ExpiresTick on={expires} onChange={setExpires}/>}
        </div>

        {/* Right — the Object this property belongs to, and its creation settings. */}
        <div style={{minWidth:0, paddingLeft:24, borderLeft:`1px solid ${T.border}`, display:'flex', flexDirection:'column', gap:14}}>
          <div>
            <label style={fieldLabel}>Record<Req/></label>
            {/* An existing property stays on its record (its values are there). */}
            {editing
              ? <div style={{...fieldInput, background:T.pageBg, color:T.gray600}}>{objectName(data, objectId)}</div>
              : <SearchableSelect value={objectId} options={(holders || PROPERTY_HOLDERS(data)).map(o => ({value:o.id, label:o.name}))} onChange={setObjectId}
                  placeholder="Select record" searchPlaceholder="Search records"/>}
          </div>
          {/* Users have no creation form here (they come from HRMS). */}
          {!forUsers && <CreationFormToggles onCreate={onCreate} mandatory={onCreate && mandatory} locked={locked} lockedTitle={lockedPropertyTitle(property)}
            onChange={(v)=>{ setOnCreate(v.onCreate); setMandatory(v.mandatory); }}/>}
        </div>
      </div>
    </StModal>
  );
}

/* ── Settings → Pipelines ── every pipeline with its Object and stage count; the name, the
   count and ⋯ View stages open the pipeline's side panel (pipelinePanel.jsx). Creating
   pipelines is not defined yet. */
const PIPELINE_COLS = [
  {key:'label', label:'Pipeline Name', width:260}, {key:'objectName', label:'Record', width:200}, {key:'entryCount', label:'Total Entries', width:140},
  {key:'stageCount', label:'Stages', width:140}, {key:'workflowCount', label:'Workflows', width:140}, {key:'createdBy', label:'Created By', width:170},
];

/* ── New Pipeline (Settings → Pipelines → +) ── the creation side panel, as for Calls, Notes and
   the other tools: the pipeline's name, the record it appears on, and its type —
     Manual:         its stages are defined here, in order, each with its Stage Type (Open by
                     default; Won, Lost, Undecided — as in Edit Pipeline).
     Property-based: its stages are the values of one of that record's single-choice properties
                     (Dropdown select / Radio select), and follow the property.
   Saved into the pipelines every board and record form reads. */
const PIPELINE_PROPERTY_TYPES = ['Single Selection'];
const pipelineStageId = (label) => label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stage';
// Stage ids from their names, kept unique within the pipeline.
/* A property-based pipeline's stages ARE its property's options (2026-11-30, Mohsin): an option
   added to the property is a stage there, at its place; a removed one is no stage; the order is the
   options' order (reordering the stages in the pipeline reorders the options — pipelinePanel.jsx).
   A stage kept keeps its id, Stage Type and workflows; a new one is Open. Lead stages retired before
   (REMOVED_CONTACT_STAGES) stay out, as at load. */
function withPropertyStages(d){
  const props = d.properties || [];
  const pipelines = (d.pipelines || []).map(pl => {
    if(pl.source !== 'property') return pl;
    const prop = props.find(p => p.objectId === pl.objectId && p.key === pl.propertyKey && !p.archived);
    const values = prop ? [...new Set((prop.options || []).map(o => String(o).trim()).filter(Boolean))]
      .filter(v => pl.objectId !== 'contacts' || typeof REMOVED_CONTACT_STAGES === 'undefined' || !REMOVED_CONTACT_STAGES.includes(v)) : [];
    if(!values.length) return pl;
    const old = pl.stages || [], valueOf = (st) => String(st.value != null ? st.value : st.label || '').trim();
    const fresh = values.filter(v => !old.some(st => valueOf(st) === v)), ids = pipelineStageIds(fresh);
    const taken = new Set(old.map(st => st.id));
    const stages = values.map(v => old.find(st => valueOf(st) === v) || (() => { let id = ids[fresh.indexOf(v)], n = 2; while(taken.has(id)) id = `${ids[fresh.indexOf(v)]}-${n++}`; taken.add(id);
      return {id, label:v, value:v, type:'open'}; })());
    return JSON.stringify(stages) === JSON.stringify(old) ? pl : {...pl, stages};
  });
  return pipelines.some((pl, i) => pl !== (d.pipelines || [])[i]) ? {...d, pipelines} : d;
}
const pipelineStageIds = (labels) => { const seen = {}; return labels.map(l => { const b = pipelineStageId(l); seen[b] = (seen[b] || 0) + 1; return seen[b] > 1 ? `${b}-${seen[b]}` : b; }); };
// A stage's Stage Type picker (New Pipeline, Edit Pipeline, Add Stage): Open, Won, Lost, Undecided.
function StageTypeSelect({value, onChange}){
  return <Select value={value || 'open'} options={STAGE_TYPES.map(t => ({value:t.id, label:t.label}))} onChange={v=>v && onChange(v)}/>;
}
// `records`: each record type's records ({contacts, deals, customers}) — a property-based pipeline's stages show how many are in each.
function NewPipelinePanel({data, records = {}, onCancel, onSave}){
  const [name, setName] = React.useState('');
  const [objectId, setObjectId] = React.useState('');
  const [kind, setKind] = React.useState('manual');
  const [stages, setStages] = React.useState(() => [{id:`ns-${Date.now()}`, label:'', type:'open'}]);
  const [propertyKey, setPropertyKey] = React.useState('');
  const [valueTypes, setValueTypes] = React.useState({});   // a property-based pipeline's Stage Type per value
  const props = objectId ? objectProperties(data, objectId).filter(p => PIPELINE_PROPERTY_TYPES.includes(propertyTypeId(p.type)) && (p.options || []).some(o => String(o).trim())) : [];
  const property = props.find(p => p.key === propertyKey) || null;
  const values = property ? [...new Set(property.options.map(o => String(o).trim()).filter(Boolean))] : [];
  /* Each stage's entries: the record type's records in it, counted as the boards count them
     (stageIdOf on the pipeline this would create); a stage nobody is in shows 0. */
  const stageCounts = React.useMemo(() => {
    if(!property) return {};
    const draft = {source:'property', propertyKey, stages:values.map(v => ({id:v, value:v}))};
    const counts = Object.fromEntries(values.map(v => [v, 0]));
    (records[objectId] || []).forEach(r => { const st = stageIdOf(draft, r); if(st != null && st in counts) counts[st]++; });
    return counts;
  }, [property, propertyKey, objectId, records]);
  const trimmed = stages.map(s => s.label.trim());
  const dupes = trimmed.some((n, i) => n && trimmed.findIndex(x => x.toLowerCase() === n.toLowerCase()) !== i);
  const taken = (data.pipelines || []).some(p => p.objectId === objectId && p.label.trim().toLowerCase() === name.trim().toLowerCase());
  const ok = !!name.trim() && !!objectId && !taken && (kind === 'manual' ? stages.length > 0 && trimmed.every(Boolean) && !dupes : values.length > 0);
  const setStage = (id, p) => setStages(list => list.map(s => s.id === id ? {...s, ...p} : s));
  const move = (i, d) => setStages(list => { const n = list.slice(); const [x] = n.splice(i, 1); n.splice(i + d, 0, x); return n; });
  const save = () => {
    if(!ok) return;
    const base = {id:`pl-${Date.now().toString(36)}`, label:name.trim(), objectId};
    if(kind === 'property'){ const ids = pipelineStageIds(values); return onSave({...base, source:'property', propertyKey, stages:values.map((v, i) => ({id:ids[i], label:v, value:v, type:valueTypes[v] || 'open'}))}); }
    const ids = pipelineStageIds(stages.map(s => s.label));
    // A manual pipeline: a lead, deal or customer is in one of them ('record').
    onSave({...base, source:'record',
      stages:stages.map((s, i) => ({id:ids[i], label:s.label.trim(), type:s.type || 'open'}))});
  };
  const iconBtn = (icon, title, onClick, disabled) => <button type="button" title={title} disabled={disabled} onClick={onClick}
    style={{border:'none', background:'transparent', cursor: disabled ? 'default' : 'pointer', display:'flex', padding:4, opacity: disabled ? .35 : 1}}>
    <Icon name={icon} size={13} color={T.gray600}/></button>;
  return (
    <CreatePanelFrame title="Add Pipeline" onClose={onCancel} actions={<>
      <StSecondary label="Cancel" onClick={onCancel}/>
      <StCta label="Save" disabled={!ok} onClick={save}/>
    </>}>
      {stack(<>
        <Field label="Pipeline Name" required>
          <input autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Canada PR" style={{...fieldText, borderColor: taken ? T.red : undefined}}/>
          {taken && <div style={{fontSize:12, color:T.red, marginTop:4}}>This record already has a pipeline with this name.</div>}
        </Field>
        <Field label="Record" required>
          <Select value={objectId} placeholder="Select record" options={RECORD_OBJECTS.filter(id => data.objects.some(o => o.id === id) && pipelineAdminCan(id, 'create')).map(id => ({value:id, label:objectName(data, id)}))}
            onChange={v=>{ setObjectId(v || ''); setPropertyKey(''); }}/>
        </Field>
        <Field label="Type" required>
          <div role="radiogroup" aria-label="Pipeline type" style={{display:'flex', gap:8}}>
            <StRadioCard selected={kind === 'manual'} title="Manual" onSelect={()=>setKind('manual')}/>
            <StRadioCard selected={kind === 'property'} title="Property-Based" onSelect={()=>setKind('property')}/>
          </div>
        </Field>
        {kind === 'manual' ? (
          <Field label="Stages" required>
            <div style={{display:'flex', flexDirection:'column', gap:8}}>
              {stages.map((s, i) => (
                <div key={s.id} style={{display:'flex', alignItems:'center', gap:6}}>
                  <span style={{width:18, fontSize:12.5, color:T.gray400, fontVariantNumeric:'tabular-nums', flexShrink:0}}>{i + 1}</span>
                  <input value={s.label} onChange={e=>setStage(s.id, {label:e.target.value})} placeholder="Stage name" aria-label={`Stage ${i + 1} name`} style={{...fieldText, flex:1, minWidth:0}}/>
                  <div style={{width:118, flexShrink:0}}><StageTypeSelect value={s.type} onChange={v=>setStage(s.id, {type:v})} label={`Stage ${i + 1} type`}/></div>
                  {iconBtn('arrowUp', 'Move up', ()=>move(i, -1), i === 0)}
                  {iconBtn('arrowDown', 'Move down', ()=>move(i, 1), i === stages.length - 1)}
                  {iconBtn('trash', 'Remove stage', ()=>setStages(list => list.filter(x => x.id !== s.id)), stages.length === 1)}
                </div>
              ))}
              {dupes && <div style={{fontSize:12, color:T.red}}>Two stages can't have the same name.</div>}
              <div><StSecondary label={<span style={{display:'inline-flex', alignItems:'center', gap:6}}><Icon name="plus" size={12} color={T.gray800}/>Add Stage</span>}
                onClick={()=>setStages(list => [...list, {id:`ns-${Date.now()}-${list.length}`, label:'', type:'open'}])}/></div>
            </div>
          </Field>
        ) : (<>
          <Field label="Property" required>
            <Select value={propertyKey} placeholder={objectId ? (props.length ? 'Select property' : 'No single-choice properties') : 'Select a record first'}
              options={props.map(p => ({value:p.key, label:p.label}))} onChange={v=>setPropertyKey(v || '')}/>
          </Field>
          {property && (
            <Field label="Stages">
              {/* The property's options, in order, as stages — with the records in each now. */}
              <div style={{border:`1px solid ${T.attioLine}`, borderRadius:8, overflow:'hidden'}}>
                <table style={{width:'100%', borderCollapse:'collapse', fontSize:13}}>
                  <thead>
                    <tr style={{background:T.headerBg}}>
                      <th style={{textAlign:'left', fontWeight:500, color:T.attioMuted, fontSize:12.5, padding:'7px 12px'}}>Stage</th>
                      <th style={{textAlign:'left', fontWeight:500, color:T.attioMuted, fontSize:12.5, padding:'7px 12px', width:140}}>Stage Type</th>
                      <th style={{textAlign:'right', fontWeight:500, color:T.attioMuted, fontSize:12.5, padding:'7px 12px', width:110}}>Total Entries</th>
                    </tr>
                  </thead>
                  <tbody>
                    {values.map(v => (
                      <tr key={v} style={{borderTop:`1px solid ${T.attioLine}`}}>
                        <td style={{padding:'7px 12px', color:T.attioText}}>{v}</td>
                        <td style={{padding:'4px 12px'}}><StageTypeSelect value={valueTypes[v]} onChange={t=>setValueTypes(m => ({...m, [v]:t}))} label={`${v} stage type`}/></td>
                        <td style={{padding:'7px 12px', color:T.attioText, textAlign:'right', fontVariantNumeric:'tabular-nums'}}>{stageCounts[v] || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Field>
          )}
        </>)}
      </>)}
    </CreatePanelFrame>
  );
}

function PipelinesSettings({data, setData, records = {}, updateRecords, onWorkflowOpen, target, onTargetDone}){
  /* The pipeline side panel (pipelinePanel.jsx) over this table: {id} opens its stages, {id,
     workflow:true} opens straight into a new workflow for it (the row's Workflow action). */
  const [open, setOpen] = React.useState(null);
  const setOpenId = (id) => setOpen({id});
  // Quick Search: open the pipeline — for a stage, the pipeline it's in.
  React.useEffect(() => {
    if(!target) return;
    const id = target.kind === 'stage' ? target.pipelineId : target.kind === 'pipeline' ? target.id : null;
    if(id && (data.pipelines || []).some(p => p.id === id)) setOpen({id});
    onTargetDone && onTargetDone();
  }, [target && target.nonce]);
  const [editingId, setEditingId] = React.useState(null);
  const [deletingId, setDeletingId] = React.useState(null);   // a pipeline asked to be deleted
  const [stub, setStub] = React.useState(null);
  const [creating, setCreating] = React.useState(false);
  // A pipeline's workflows: those whose context is the pipeline (as its panel lists them, stage by stage or pipeline-wide).
  const workflowsOf = (id) => (data.workflows || []).filter(w => workflowCan('view', w) && w.context && w.context.pipeline === id).length;
  // Total Entries: the pipeline's record type's records that are in it (a stage of it — by their pipeline, or by the property it follows).
  const entriesOf = (p) => (records[p.objectId] || []).filter(r => stageIdOf(p, r)).length;
  // Settings & Administration → Pipelines (per record type): View shows its pipelines; Create, Edit, Delete.
  const rows = (data.pipelines || []).filter(p => pipelineAdminCan(p.objectId, 'view', p)).map(p => ({...p, createdBy:creatorOf(p), objectName:objectName(data, p.objectId), entryCount:String(entriesOf(p)), stageCount:p.stages.length, workflowCount:workflowsOf(p.id)}));
  /* Bulk Actions → Delete: the pipelines Delete allows (no records or workflows in them, not a record
     type's only one) — a record type always keeps one. */
  const pipelineBulk = useTableBulkDelete({rows, noun:'pipeline', skipNote:'in use',
    canDelete:(r) => pipelineAdminCan(r.objectId, 'delete', r) && pipelineDeletable(r, records[r.objectId], data) && !pipelineDealCount(r, records[r.objectId]),   // with records: one at a time, to move them
    remove:(ids) => setData(d => { let pls = d.pipelines || [];
      ids.forEach(id => { const p = pls.find(x => x.id === id); if(p && pls.some(x => x.objectId === p.objectId && x.id !== id)) pls = pls.filter(x => x.id !== id); });
      return {...d, pipelines:pls}; })});
  const schema = {
    properties:PIPELINE_COLS, noun:'pipeline', searchKeys:['label', 'objectName'], fillWidth:true, canCreateProperty:false, bulkActions:pipelineBulk.bulkActions,
    filterProps:[{key:'label', label:'Pipeline Name', type:'text'}, {key:'objectName', label:'Record', type:'select'}],
    selectValues:{objectName:data.objects.map(o => o.name)},
    // The name, the stage count and the workflow count all open the one pipeline side panel.
    renderCell: (key, r) => key === 'stageCount' ? countLink(r.stageCount, ()=>setOpenId(r.id))
      : key === 'workflowCount' ? (workflowsAvailableFor(r.objectId) ? countLink(r.workflowCount, ()=>setOpenId(r.id)) : '—')   // no workflows on this Object yet
      : key === 'label' ? <ContactName name={r.label} onOpen={()=>setOpenId(r.id)} style={{fontSize:'inherit', fontWeight:500}}/>
      : undefined,
    // The workflow quick action (Add Workflow), then ⋯ Edit Pipeline, Delete Pipeline.
    renderActions: (r) => actionsWithWorkflow(workflowsAvailableFor(r.objectId) && workflowCan('create'), ()=>setOpen({id:r.id, workflow:true}), <RowActionsMenu title="Pipeline Actions" width={MENU_W}
      items={[...pipelineMenuItems(r, records[r.objectId], ()=>setEditingId(r.id), r.objectName.replace(/s$/, '').toLowerCase(), data, ()=>setDeletingId(r.id))]}/>),
  };
  return (
    <div style={{position:'relative', flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden'}}>
    <SettingsPage fill>
      <div style={{display:'flex', flexDirection:'column', flex:1, minHeight:0}}>
        {/* Tabs: All, Lead, Deal and Customer Pipelines, as Properties (2026-12-29); views saved before take them once. Add Pipeline: the "+" after Layout Settings and Save View, as Add Record on Records. */}
        <RecordViewsModule flushTop storeKey="views:plv-all-v2" schema={schema} rows={rows} columns={PIPELINE_COLS.map(c => c.key)}
          defaultViews={[{id:'plv-all', name:'All Pipelines'}, ...recordTypeViews(data, 'plv', 'Pipelines').map(v => ({...v, addOnce:true}))]}
          actions={() => RECORD_OBJECTS.some(o => pipelineAdminCan(o, 'create')) && <NewButton label="New Pipeline" onClick={()=>setCreating(true)}/>}/>
      </div>
    </SettingsPage>
    {open && <PipelinePanel key={`${open.id}-${open.workflow ? 'wf' : 'stages'}`} data={data} setData={setData} pipelineId={open.id} deals={records[((data.pipelines || []).find(p => p.id === open.id) || {}).objectId] || []}
      startWorkflow={!!open.workflow} onClose={()=>setOpen(null)} onStub={setStub} onWorkflowOpen={onWorkflowOpen} updateRecords={updateRecords}/>}
    {creating && <NewPipelinePanel data={data} records={records} onCancel={()=>setCreating(false)}
      onSave={(p)=>{ setData(d => ({...d, pipelines:[...(d.pipelines || []), {...p, createdBy:CURRENT_USER.name}]})); setCreating(false); }}/>}
    {editingId && (() => { const pl = data.pipelines.find(p => p.id === editingId);
      return <EditPipelineModal pipeline={pl} setData={setData} onClose={()=>setEditingId(null)}
        taken={(data.pipelines || []).filter(p => p.objectId === pl.objectId && p.id !== pl.id).map(p => p.label.toLowerCase())}/>; })()}
    {deletingId && <DeletePipelineModal pipeline={data.pipelines.find(p => p.id === deletingId)} setData={setData} data={data} records={records[(data.pipelines.find(p => p.id === deletingId) || {}).objectId]} updateRecords={updateRecords}
      onCancel={()=>setDeletingId(null)} onDeleted={()=>setDeletingId(null)}/>}
    {pipelineBulk.bulkModal}
    {stub && <StubPanel title={stub} onClose={()=>setStub(null)} zIndex={110}/>}
    </div>
  );
}

Object.assign(window, {withPropertyStages, ALWAYS_ENABLED_KEYS, propertyEnabled, propertyOn, withReachFrom, carriedValues, withCarried, SHARED_PROPERTY_KEYS, CUSTOMER_STATUSES, recordEntryStage, inRecordPipeline, referrerOf, referralsOf, referrerRecordProperty, REFERRAL_OBJECTS, LINK_STORE, linkStoreOf, setLinkAssociations, sameId, contactIdsOf, personIdOf, linkRule, linkRuleLimit, isLinked, linkedOf, canLink, withLinkId, withoutLinkId, linkPatch, withContactIds, linkBreaks, NEW_RECORD, mergeReportingOn, propertyShown, StageTypeSelect, CUSTOMER_PIPELINE_FOR_DEAL, REMOVED_PIPELINE_IDS, PipelinesSettings, DEFAULT_PIPELINES, objectPipelines, recordPipelines, recordInPipeline, DEAL_TYPES, LOST_REASONS, NOT_QUALIFIED_REASONS, PROPERTY_SET_VERSION, SYSTEM_PROPERTY_TYPES, PROPERTY_TYPES, RELATIONSHIP_TYPES, OBJECT_GROUPS, DEFAULT_DATA_MODEL, PropertyInput, storePropertyValue, inputPropertyValue,
  isEmptyValue, migrateDataModel, leadTokenLabel, withLeadTokens, propertyFilterMeta, PROPERTY_HOLDERS, userDefaultProperties, customerDefaultProperties, customContactSchema, propertyFilterType, creationAssociations, RECORD_OBJECTS, objectFormProperties, ObjectsSettings, PropertiesSettings, inverseRelationship});
