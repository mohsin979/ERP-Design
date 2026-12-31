# Permissions — PRD

**Scope:** the CRM's permission system and the eight Permission Presets of the Migration branch.
**Status:** decided (2026-12-01). The design copy (this repository and the hosted prototype) shows every rule below.
**Reference implementation:** `usersTeams.jsx` (model and checks), `layouts.jsx` (Layouts & Views, 2026-12-08), `migrationPresets.js` (the eight presets as data).

---

## 1. What this is

Every person in a CRM branch has a **permission matrix**: what they may see and do, per area. A **Permission Preset** is a named matrix (for example *Sales Professional*). Putting a user on a preset copies the preset's matrix onto the user. The user's own matrix is what the system checks.

A person's effective access is the result of three things, in this order:

1. **Seat:** the ceiling (section 3).
2. **Their matrix:** the ticks (section 4).
3. **The record:** who owns it, their team, its links (section 2).

**One rule above all:** a permission is checked wherever data is **listed, opened, searched, picked, exported, created, saved or deleted**, never only where a button is drawn. Hiding a button is not enough: the list, the save and the delete must refuse too.

---

## 2. Terms

| Term | Meaning |
|---|---|
| **Owner** | The user a record belongs to. A record may have no owner (**Unassigned**). |
| **Team** | A user belongs to at most one team. A user with no team has no "team" records. |
| **Type** (the scope of a permission) | **Their**: records they own. **Their Team**: records owned by anyone in their team, themselves included. **All**: every record. One choice per permission. |
| **+ Unassigned** | Add-on to Their / Their Team: also covers records with no owner. **All** already covers them. |
| **+ View Associated Records** | A tick on a record type's **View** (Leads, Deals, Customers). It also covers records **associated** with a record the person may view. "May view" means by that other record type's own View Type, or one step further through a record whose type's View also has View Associated Records (a customer's leads through its deals; a customer on the same deal as theirs). Associations are a deal's and a customer's leads, and a customer's deals. **Each tool's View and Payment Plans' View has the same tick of its own** (since 2026-12-10): ticked, that tool's items show on the associated records too. It reaches no further than the record type's own tick. |
| **Permission Life** | Applies to Their / Their Team only. **Until the record is reassigned**: only the current owner counts. **Until the record is removed**: earlier owners count too, so the person keeps access after the record moves to someone else. |
| **Collaborator** | A user added to a record (for example the host of an in-person meeting once they accept). A collaborator views, edits and adds activity like the owner. They never delete or reassign. |
| **Record types** | Leads, Deals, Customers. They are the same kind of object, and only their links differ. Every Records permission exists once per record type. |

**How a scoped permission is decided.** For a permission `p` on record `r`, by user `u`:

```
if not p.on                                   → no
if p.type == All                              → yes
if p.unassigned and r has no owner            → yes
if action in (view, edit, add activity) and u is a collaborator on r → yes
owners = [r.owner] + (r.past owners if p.life == "until removed")
if p.type == Their      and u in owners                 → yes
if p.type == Their Team and u.team and any owner in u.team → yes
if p.viewAssociated (a View) and r is associated with a record u may view → yes
   (a tool's or Payment Plans' View: only while the record type's View has View Associated Records, or is All)
else → no
```

---

## 3. Seats

| Seat | What it allows |
|---|---|
| **Full Seat** | The user's matrix as it is. |
| **View Seat** | View only. Every *View* tick is kept; every Create, Edit, Delete, Merge, Assign, Import and Export is off. Templates: use only. Reports: view, with no export, send or share. Dashboard and My Day: kept. Customer Profile answers: view only. Not available on a View Seat: workflows, Spring, and anything in Settings & Administration except one's own notification settings and navigation. |
| **No seat, or deactivated** | Nothing. |

---

## 4. The permissions

### 4.1 Records (per record type: Leads, Deals, Customers)

| Permission | Has Type | What it governs |
|---|---|---|
| **Record type on / off** (toggle) | — | Off: no nav item, no page (a link to it falls back to the home page), no tab of it on other records, not in any picker. |
| **Create** | on / off | New records of this type. The **owner of a new record**: without *Assign Owner* the creator is the owner, and the owner field is fixed to them. With it, any seat holder. |
| **View** | ✓ (+ Unassigned, + View Associated Records) | Every list, board, count, search, export, picker, linked-record list, and opening a record by link. A record you can't view shows its name as plain text, not a link. |
| **Edit** | ✓ | Editing property values. **Edit property values: All / Specific**. Specific offers only editable properties: no system or derived properties (Created Date, Last Activity, Merge Status …), not the owner, and not a pipeline's property (Pipeline, Stage, Type of Lead). Choosing Specific starts with everything ticked. Linking and unlinking existing records is Edit on the record being edited. |
| **Delete** | ✓ | Deleting records, from any place, Bulk Actions included. |
| **Merge** | ✓ | A duplicate case is the person's to act on when Merge covers **any** record in it. They then merge the whole case, every value included (owner too). |

**The View floor.** In a record type's permissions nothing is wider than its **View**: no one acts on records they can't see. The editor keeps this as you click, everywhere in Records:
- **Narrowing View** (its Type, + Unassigned, or the Life) narrows every permission that was wider. For example, Edit at Their Team becomes Their when View goes to Their.
- **Unticking View** unticks everything else for that record type, Create included.
- **Widening or ticking any other permission** widens View to match. For example, Edit at Their Team makes View Their Team; ticking Create ticks View (Their).
- **One level down, the same holds in Tools and Payment Plans:**
  - Each tool's Create, Edit and Delete stay within that tool's View.
  - That tool's View stays within the record type's View.
  - Calls' Create stays within the record type's View.
  - Pipelines' moves count as the record type's own.
- **View Associated Records:** on the record type's View it widens View only. On a tool's or Payment Plans' View it stays within the record type's tick: ticking it ticks the record type's, and unticking the record type's unticks it on every tool and on Payment Plans.

**Pipelines** (its own card, separate from Edit):

| Permission | Has Type | What it governs |
|---|---|---|
| **Move Between Pipelines** | ✓ | Moving a record to another pipeline (also Bulk → Move to Stage into another pipeline). |
| **Move Between Pipeline Stages**: one row per pipeline, property-driven ones (Type of Lead) included | ✓ | Moving a record's stage in that pipeline (board drag, stage field, Bulk Actions). A row with nothing saved **follows Edit**, so a pipeline added later needs no setup. Someone may move a record they can't edit. |

**Administrative:**

| Permission | Has Type | What it governs |
|---|---|---|
| **Assign Owner** | ✓ | The **only** way to change an existing record's owner: the owner row, the ⋯ menu, quick actions, the edit form, Bulk Actions, Reassign. It is independent of Edit. A person's owner change becomes a hand-over that the new owner accepts. |
| **Create Associated Record** | ✓ | Creating a linked record **from** this record (Create Deal on a lead, Create Customer on a deal), within the link limits. This tick alone is enough; Create on the new type isn't needed. The new type must be switched on. |

**Import & Export** (toggle, then **Import** and **Export** ticks):
- **Import** needs Import *and* Create on that type.
- **Export** writes only the records the person may view. Exporting a report also needs Export on its record type, and the export is logged.

### 4.2 Tools (per record type, judged on the record the item belongs to)

Each tool has **Create · View · Edit · Delete**, each with a Type and Life. Calls has Create only. **View** also has **+ View Associated Records** (its own tick, per tool): the tool's items on records associated with a record the person may view. For example, a Case Manager can see the notes on a linked deal but not its emails.

| Tool | Create | View | Edit | Delete |
|---|---|---|---|---|
| Calls | start a call | — | — | — |
| Call Logs | log a call | see calls | edit a log | delete |
| Meetings | schedule / log | see | edit, reschedule | delete |
| **Emails** | send, bulk Email, Enroll in Email Sequence | see | a scheduled email or an email log | delete |
| **WhatsApp** (none saved: as their Emails) | send, start a chat | see the messages written while the client was at that record type. Without it: no such step in the chat's journey, no WhatsApp tab on those records | none | none |
| Notes | add a note, reply to a note | see | edit | delete |
| Tasks | add | see | edit, move | delete |
| Files | upload | see | edit its details | delete |
| Quotes | create | see | edit, **send, send again** (Sign as Consultant is no permission: only the quote's consultant — whoever made the quote —, once the client has signed) | delete |
| Invoices | — (an installment's or subscription's is sent on its invoice issue date; the deposit's and a one-time payment's is made when the payment is confirmed) | see | — (never changed once issued) | delete an archived invoice |
| Documents | create | see | edit, **send, mark as signed** | delete |

**Dashboard and My Day by role.** Every KPI and widget is a Sales, a Case or a General card, and the editor lists them in those groups. The Case Manager holds the Case and General ones at the Personal level only, the Head CM at every level. Neither holds a cash, deal or lead card, and a card added later starts off for them. Every card's rule is in docs/dashboard-logic.md.

**WhatsApp by role.** A client writes to one number, and each message is on the record they had reached: the lead, then the deal, then the customer. So View on Leads, Deals and Customers decides which part of a chat a person sees.

| Preset | Leads | Deals | Customers |
|---|---|---|---|
| Sales Professional | as their Emails | as their Emails | **off** (View and Create), on their own customers too |
| Case Manager | **off** | **off** | as their Emails |
| Every other preset | as their Emails | as their Emails | as their Emails |

Searching the points of contact needs a View wider than Their on that record type.

Rules:
- **Tools pages** (Tools → Calls, Emails …) show when that tool's View is on for some record type. They list only items on records the person may view *and* whose tool View covers them.
- **The assignee of a task always works their own task** (status, board drag), whatever their Tasks permission.
- **Where quotes are made** follows Quotes → Create per record type: the presets give it on Deals only, so New Quote offers deals only. Tick it on another record type and it's offered there too.
- **Sending a quote puts its payment plan on the record**; signing dates it, or sending does when the quote has no signature. Quotes Edit is enough. A document's plan is made when it's signed.
- **A quote's page** (its texts and colors) is edited by whoever may create or edit Quote Templates; anyone else only picks the template. They may also give a quote a page of its own (Free Text or Upload HTML) and turn its payment plan or its electronic signature on or off; for anyone else those come from the template. The steps are Basics, Quote Template, Payment Plan, Signature, Preview; one with nothing for the person to do isn't shown.
- **A quote's payment plan** starts as its template's and is changed only with **Payment Plans → Edit** on the record; without it the plan is shown and can't be changed, and a template whose payment plan has no amount can't be sent (one with its payment plan turned off can). A template's own plan goes with editing the template. A Sales Professional edits the plan on their own deals and never the page.
- **Only the client signs for the client**, on their link. Nobody marks a quote signed for them.
- **On the activity trail:** payments need Payment Plans View; invoices need Invoices View.

### 4.3 Accounting → Payment Plans (per record type)

**View · Edit · Delete**, each with a Type (no Create: a plan comes from a quote that was sent, or a signed document); Edit is changing the plan while its quote is being made, recording payments, Freeze, and a signed plan's installment dates; a sent plan's amounts change only through a new quote. **View** also has **+ View Associated Records**, as a tool's. A plan is shown on the record it was added to and on the records above and below it (Lead → Deal → Customer). It is always **judged on the record it was added to**.

**Refund Payments** is its own permission, with a Type (and + Unassigned, Permission Life), apart from Edit: recording money given back on a payment. A Super Admin starts with All; every other preset starts without it. A View Seat never has it. Anyone who may view the plan sees its refunds.

### 4.4 Customer Profile Properties

**All Properties**, or **Specific**: each profile property has a **View** and an **Edit** tick. Ticking Edit ticks View; unticking View unticks Edit.
- Editing an answer needs **that property's Edit tick only**, not Edit on the record.
- An answer the person may not view is blank everywhere: the profile tab, Highlights, table columns, sorting, filters and the activity trail.
- A View Seat never edits answers.

### 4.5 Templates

Per template type (Email Templates, Email Sequences, Quote Templates, Document Templates, Playbooks), four sections (permissions saved before Document Templates existed give the same there as on Quote Templates):

| Section | Ticks |
|---|---|
| **Company-wide** | Create · Edit · View · Delete; Use & View |
| **Their Team** | Create · Edit · View · Delete; Use & View |
| **Personal** | one tick: Create · Edit · Delete · Use · View |
| **Someone's Personal** | *Only those they created* (published for another user): Create · Edit · View · Delete; Use. *Anyone's*: Edit · View · Delete; Use |

- A template's level comes from **Publish For**, which every editor's save asks: Everyone means Company-wide, My Team means Team, Myself means Personal, Another User means Someone's Personal.
- Publish For offers only the levels the person may create.
- Pickers (composer, sequences, quote builder …) offer only templates the person may use.
- Template lists have tabs: All, My, Team and Company-wide.

**Customer Profile templates are simple:** four plain ticks, **Create · Edit · View · Delete**, with no levels and no Use.
- Every profile template is the company's. It is saved without Publish For, and its list has no Published For, Owner or Can Use columns.
- Anyone may use any profile template on a record. The answers follow Customer Profile Properties (4.4).
- **Without View, Settings → Customer Profile doesn't show.**
- Ticking Create, Edit or Delete ticks View; unticking View unticks them. A View Seat: View only.

### 4.6 Workflows (Full Seat only)

Four sections, like templates, with **Revert** in place of Use:

| Section | Ticks |
|---|---|
| **Company-wide** | Create · Edit · View · Delete · Revert; Revert |
| **Their Team** | Create · Edit · View · Delete · Revert; Revert |
| **Personal** | one tick: Create · Edit · Delete · Revert · View |
| **Someone's Personal** | *Only those they created*: Create · Edit · View · Delete · Revert; Revert. *Anyone's*: Edit · View · Delete · Revert; Revert |

- **Level comes from Applies To:**
  - Everyone, or several teams or people: Company-wide.
  - One team: Team.
  - The person themselves, and created by them: Personal.
  - One other person: Someone's Personal.
  - The builder offers only levels the person may create.
- **Author limit:** a Personal or Team workflow's automatic actions run only on records its author could change themselves. Otherwise the step is skipped, with the reason in the run. A Company-wide workflow acts on any record.
- **Required actions** (violations, prompts) are done by a person under their own permissions. The button is disabled with the reason.
- **Precedence:**
  - Company-wide outranks Team, which outranks Personal.
  - For one event, higher levels run first.
  - A lower workflow's automatic change to the **same owner, stage, pipeline or property of the same record** is skipped, with the reason "takes precedence". Its other actions still run.
  - Later events and delayed steps aren't ranked.
- **Revert** covers restoring a version and undoing a workflow's change on a record. Turn On / Off goes with Edit.

### 4.7 Forms

**Create · View · Edit · Delete** apply to every form alike. View covers the list and a form's panel. Edit covers editing, Publish / Unpublish, connections and Test Submission; publishing also needs Create on the record type the form creates. With nothing ticked there is no Forms nav item.

### 4.8 Reports

Per report: **View · Download & Export · Send · Share**, grouped as Leads, Deals, Customers, Accounting and Activities; a group's header ticks the whole column.
- A report shared with someone opens for them whatever their View.
- Activity reports count only records the person may view.
- Accounting reports count only what Payment Plans → View covers: cash received and unpaid payments.
- Export also needs the record type's Export (4.1).
- With nothing ticked and nothing shared, there is no Reports nav item.

### 4.9 Dashboard and My Day

- **Dashboard:** a toggle (the nav item), then three levels: **Personal** (their records), **Team** (their team's), **Company** (every record). Each level has ticks per KPI and widget.
  - Figures follow the level.
  - Names and click-through appear only for records the person may view; the rest show as "n deals you can't view".
  - A colleague's statistics need the Team or Company level.
- **My Day:** a toggle, then ticks for the KPIs and widgets it may show. **My Cases** (a case manager's to-dos and the customers that need them) is off unless it was ticked; only the Case Manager preset has it.
- **Lists behind the numbers:** a number on the Dashboard or My Day opens the list it counts. The number counts everything at its level; the list names, and opens, only the records the person may view and says how many more there are. Money lists need Payment Plans → View, as the cash KPIs do.
- **Layout to start with:** someone with no layout of their own and none published for them sees their role's (Super Admin, Head SP, Team Lead SP, Head CM, Compliance on the Dashboard; Sales Professional and Case Manager on My Day), of what their ticks give them.
- **Home page:** My Day for whoever has My Cases; else the Dashboard, else My Day.
- **Tools pages** (Calls, Tasks, Emails, Meetings, Notes, Quotes, Invoices, Documents) open on the record type the person has the most access to: the widest View, Create, Edit and Delete on the records themselves. A Case Manager and Head CM: Customers. Two or more types alike (every other preset): All.

### 4.10 Spring (the AI assistant)

A master toggle, then one tick per place: Dashboard (the Ask Spring box and full-screen chat), Smart Teammates (their page in Spring and Settings → Teammate Control: a person's own teammates, everyone's for a Super Admin; a teammate sees and changes only what its owner may), Notes, Reports, Workflows, My Day Brief & Draft Email, Smart Summary, Call Copilot, Call Reviews, Team Call Performance, Ask Spring in Searches, Spring Everywhere (the person's Available Everywhere switch and the floating Spring field on every page; Clear Memory with it). Off hides Spring entirely, including My Day's Spring ordering, reasons and signals, and the answer extraction in Run Customer Profile. Dictation stays.

**Call Reviews has a Type** (2026-12-18), a single choice under its tick, with no Permission Life:
- **Their Calls**: reviews of the calls the person made.
- **Their Team Calls**: reviews of calls made by anyone in their team, their own included.
- **All Calls**: every call's review.
- A call's maker is its Point of Contact, else whoever logged or made it; a call the client made with no Point of Contact belongs to no one, so only All Calls covers it.
- Nothing saved reads as All Calls (what everyone had before).
- Giving it follows the usual rule: no one gives a wider Type than they hold.
- Presets: Sales Professional and Case Manager Their Calls; Team Lead SP Their Team Calls; Head SP, Head CM, Compliance and Super Admin All Calls; Visitor none (a View Seat has no Spring).
- In code: `callReviewScope()` gives the person's Type (null without the tick), and `callReviewCan(call)` says whether they may see that call's review. The Call Reviews tab itself is still Spring's placeholder.

### 4.11 Settings & Administration (one tab per Settings page)

| Tab | Ticks |
|---|---|
| Records / Properties / Pipelines | toggle, then Create · View · Edit · Delete. Properties and Pipelines are per record type. Edit or Delete ticks View. |
| Import & Export | View All History (everyone sees their own) |
| Recently Deleted | Restore Deleted Items: Their Items (they own it, or they deleted it), Their Team Items, All Items. Without it the page doesn't show; with it, it lists only what the person may restore, of record types they have. Super Admin: All; every other preset: off; never on a View Seat |
| General | Edit General Settings (time zone, language, working days, currency, task defaults, office location); Edit Exchange Rates |
| Users | Add User; Deactivate / Reactivate / Delete User (Their Team Users or All Users); **Edit User** (Their Team Users or All Users, with its property values — see 4.14); **Edit Own Profile** (with its property values — see 4.14); Edit Permissions (Their Team or All); **Act As User** |
| Seats | View Seats; Assign Seats (Their Team or All) |
| Teams | Create · View · Edit · Delete |
| Permission Presets | Create · Edit · Delete |
| Notifications | Create · Edit · Delete presets; Assign (Their Team or All); Edit own settings |
| Goals | View; Edit (Their Team Goals or All Goals; the Company's goal and the period need All) |
| Commission | View; Edit slabs |
| Ads | Add Account; View; Edit; Delete / Disconnect |
| Navigation | Manage Own Navigation; Edit Branch Navigation |
| Brand | View Brand; Edit Company Logo; Edit Own Email Signature (everyone to start with); Edit Digital Letterhead; Edit Bank Details |
| Settings History | View |

- Each Settings page shows only with its permission. Settings itself shows while any page does.
- **Settings → Tools** (Email, Calls, Meetings, Calendar, Booking Link, Notifications) is always the person's own: open to everyone, with no permission.

**Rules for acting on users:**
- No one edits, deactivates, deletes, reactivates, or changes the permissions or seat of a user who holds more than they do.
- No one edits their own permissions; a Super Admin may.
- **No one gives more than they hold.** This compares the Type, Life, add-ons and inner ticks. A Super Admin holding the Super Admin preset may give anything.
- Changing a user's team needs Edit User for All Users. A user in no team is reached only with All Users.
- Without All Users, the Users tab lists only one's own team.
- Giving or changing a seat needs Assign Seats *and* Edit Permissions for that user.
- A pending invite is resent or cancelled by whoever sent it, or with Delete User for All Users.
- Deactivate / Delete hands the user's work over (one person, within a team, or round-robin). This needs Assign Owner on every record type.
- Owner, host, assignee and hand-over pickers list **seat holders only**.
- **Saving a preset that users are on** asks: Apply to All, or Only New Users. Apply to All is offered only when the person may change everyone on it.
- **Deleting a preset** asks Move Users To, offering only presets the person may give. The Super Admin preset can't be deleted.

### 4.12 Act As (Users → Act As User)

- **Where:** Users & Teams → Users, a user's row → **Act As** opens the CRM *as that user*.
- **What the actor gets:** a full stand-in: that user's permissions, records and own settings (signature, connections, booking link, notifications), sending emails and calling included.
- **Who can't be acted as:** oneself, a user who isn't activated, or anyone on the **Super Admin** preset. No acting while already acting.
- **While acting:** the header shows "Acting as <name>" with **Exit**, which returns to the actor's own session.
- **What gets recorded:** everything recorded meanwhile shows as that user's, with the actor's preset in brackets: **"Ali Noor (Compliance)"**. The record keeps who really did it.
- **Audit:** each session is logged in Settings History as the actor's: *Users · Acted as → <name>*.

### 4.13 Layouts & Views (one row per place)

Who may publish a list's views and a page's layout, and for whom. Edit Permissions → **Layouts & Views**: one row per place, two ticks each.

- **Places.**
  - **Views** (many per list): Leads, Deals and Customers Views; Quotes, Invoices and Documents Views; Forms and Workflows Views; Settings Views (every Settings table).
  - **Layouts** (one per person): each record type's **Record Layout** (Side Panel Settings, and the full page's Layout Settings: Highlights, Smart Summary, tabs), the **Dashboard Layout** and the **My Day Layout**.
- **The two ticks:**
  - **Shared** (named Company-wide until 2026-12-21; the saved key is still `company`): publish for Everyone, or for any teams (members can be unticked) and single users, not limited to one's own team; edit and delete what's published for them; set the company's default view (Make Default for Everyone) and make a Teams & People view their default (Make Their Default); edit the Company Default layout and the Teams & People layouts.
  - **Personal:** one's own views and one's own layout.
  - Until 2026-12-09 Teams & People was a tick of its own; a saved one reads as Shared.
- **Views.**
  - A person's view bar lists the views published for them, plus their own. Anyone holding Shared, or who published the view, also finds every Teams & People view in Layout Settings, off their bar until they show it.
  - Save View: **Save as Copy** and **Clone** ask a name and **Publish For** (Myself, Teams & People, Everyone — only what the ticks allow). **Save as Existing**, Rename, **Publish For** and Delete appear only on views the person may change.
  - Each person's own, no tick needed: the order of their bar, Hide / Unhide, **Make My Default**.
  - Layout Settings lists them in two groups: **My Views** (the ones the person made) and **Shared Views** (made by someone else, and every view saved before). A view someone publishes for their team is under My Views for them and under Shared Views for the team.
  - **The view that opens:** their own default, else a Teams & People view made the default for them (one naming them beats one naming their team, then the latest), else the company's default, else the first they see.
  - A view saved before this permission existed is published for Everyone.
- **Layouts.**
  - **What a person sees.** With **Personal** they choose: the Layout picker lists their own layout and every shared layout published for them, and Apply on one puts them on it — so they switch between their own and a shared one. Their own layout stays saved while they're on a shared one. A pick is kept when another shared layout is published for them later: the new one shows in the picker and they move to it only by picking it. Until they've picked: their own if they have one, else a Teams & People layout naming them, else one naming their team (the latest published wins), else the layout for Everyone, else the CRM's own. A pick that no longer holds (the layout deleted, no longer for them, their own reset) gives way to that order. **Without Personal** there is nothing to pick: the shared layout published for them applies by itself (a Teams & People one naming them, else their team's, else the one for Everyone), and anything of their own saved earlier is not used. A record layout's side panel and full page are picked and fall back separately.
  - **A shared layout they may not change opens view-only:** its sections greyed, a lock beside the picker ("You can switch to this layout, not change it"); Apply only switches them to it.
  - **The layout for Everyone has a name** (it read Company Default): "Default" until someone with Shared renames it — **Rename Layout**, at the footer's left while it's picked; one name per place. The picker shows it as "<name> · Everyone", as a Teams & People layout shows "<name> · <who>".
  - **Reset My Layout** (it read Return to Company Default) removes their own layout.
  - **The Layout picker** in each Layout Settings window, in two groups: **My Layouts** — My Layout and the Teams & People layouts the person published — and **Shared Layouts** — the layout for Everyone and the Teams & People layouts someone else published (each named, with who it's for — a team with members unticked reads "Ali's Team (3 of 4)", counting its members who aren't deactivated; the same label under each view's name in a list's Layout Settings); then New Layout for Teams & People. With Shared: every shared layout, to change. With Personal only: My Layout, the one for Everyone and the Teams & People layouts published for them, to switch to. With one choice, no picker.
  - It opens on the layout the person picked; with none picked, on what they're looking at where they may change it. A record layout then opens on the layout for Everyone for someone with Shared (it was one setting for every record), on My Layout for someone with Personal only. The Dashboard and My Day open on their own (they were each person's own).
  - A Teams & People layout has **Publish For** and **Delete Layout**.
  - **Settings → Layout Settings** (CRM Settings) is where the shared layouts and views are managed; they're also still edited in place. A tab per place the person holds **Shared** on — Leads, Deals, Customers (Record Layout: Side Panel and Detail Page; Views), Dashboard, My Day, Quotes, Invoices, Documents, Forms, Workflows — and Navigation (Company-wide with Edit Branch Navigation, Personal with Manage Own Navigation — its button is **Customize**, which was Edit Nav). Each layout and view is a card with **Preview** (one window, the real screen, unusable) and **Edit**; Rename, Publish For, Make Default for Everyone and Delete in its ⋯. Here a view is only its table and, on Leads, Deals and Customers, its board's cards — filters, search and sort aren't part of it (they stay with the view on its list): Preview shows every record, with a Table / Board switch on a record type; Edit opens Table Settings, and on a record type Card Settings too, saved into the view; **New View** adds one (a name and Publish For — Teams & People or Everyone) with the columns and cards of the view for Everyone that opens first, no filters and no sort. Only the views published for others are listed. **My Day's shared layouts are published here** (the presets that hold Shared on My Day Layout — Super Admin, Compliance, Head SP, Head CM, Team Lead SP — have the Dashboard and no My Day page): every KPI and widget My Day has is offered, and each reader still gets only what their own permissions give them.
  - **A record type has one shared layout of each** — its side panel and its detail page, the one for Everyone; there are no Teams & People record layouts.
  - **Employees** (the Sales Professional preset: Personal on My Day Layout, and the My Day page) edit their own My Day layout on My Day and switch to the shared ones in its Layout picker; with nothing published and nothing of their own they see the CRM's default My Day.
  - **The Dashboard Layout** holds its KPIs, its widgets and its **Default Date Range** (Today, This Week or This Month; none saved: This Month): the period the Dashboard opens on for everyone the layout is for.
  - **Apply with nothing changed** makes no layout of the person's own: they keep following the layout published for them. Their own layout starts with their first real change.
  - **A shared layout keeps what its editor can't see.** The Dashboard's and My Day's KPIs and widgets are offered by each person's own permissions, so a shared layout (the one for Everyone, a Teams & People one) may hold KPIs or widgets the person editing it isn't offered — a Company-level KPI in a layout a Team Lead edits. Saving leaves those in the layout, where they were; only what the editor may see is theirs to change.
  - **A shared Dashboard layout is read at the reader's own level.** A KPI or widget the reader isn't offered at the level saved shows as the same KPI or widget at the closest level they are offered: the narrower levels first (Company → Team → Personal), then the wider. Example: a layout published with Total Cash Received and Goals at the Company level shows Total Cash Received Team and Team Goals to a Team Lead, and My Cash Received and My Goals to someone with the Personal level only. One the reader has at no level is left out (the team's ranking has no Personal level). Where two of the layout's items come to the same one for the reader, it shows once, and a widget shows if either of them was shown. The KPI pinned first follows the same rule. A person's own layout is read as saved.
  - **Editing a shared Dashboard layout keeps the publisher's levels.** Layout Settings shows a shared layout to its editor at the editor's own levels. On save, each change is written back to the saved levels: a KPI or widget the editor removed or hid is removed or hidden at every saved level it stood for; one the editor added is saved at the editor's level; everything else stays as it was saved. A layout saved with nothing changed is unchanged.
- **Nothing saved:** both ticks. A View Seat holds none. No ticks at all for a place hides its Layout Settings (Dashboard, My Day) or Side Panel Settings; a list's view bar still shows what's published for the person.
- **Presets:** Super Admin, Compliance, Head SP, Head CM and Team Lead SP both; Sales Professional and Case Manager Personal; Visitor none — every place alike.

---

### 4.14 User profile (Users → Edit User, Edit Own Profile)

A user's properties: **Full Name**, **Country**, **Language**, **Designation**, and any user property added in Settings → Properties. Each one is edited only by someone who holds its tick.

- **Edit User** (Edit Permissions → Settings & Administration → Users, a card of its own): someone else's properties. Type: Their Team Users or All Users. Once ticked, **Edit property values**: All properties, or Specific properties (each user property ticked). Picking Specific starts with every property ticked.
- **Edit Own Profile** (a card of its own, below Edit User): one's own properties. One tick, then the same **Edit property values**: All properties or Specific properties.
- **Where they apply:**
  - The profile menu's **⋯ → Edit Profile**: one's own properties, by Edit Own Profile. Without Edit Own Profile, Edit Profile isn't in the menu.
  - Users & Teams → a user's ⋯ → **Edit User**, and the user's profile panel (a user's name in the Users table): their properties, by Edit User. Edit User is offered when the person may edit at least one of that user's properties; for one's own row, by Edit Own Profile.
  - A property the person may not edit is **shown read-only** (its value, greyed); it can't be changed there.
- **Full Name** is required and can't be removed. It is one name across the Organization: changing it renames the person in every branch and in People, and everywhere their name was written as a person in the past (owner, who did an activity, organizer, host, assignee, point of contact, created by, …). A record's own name is never changed, nor are sentences already written (notification texts). A name another user of the branch already has isn't allowed. Each rename is kept in Settings History (Users · <name> · Full Name, before → after).
- **Designation** is a Single Selection. Its options start as the branch's Permission Presets' names (editable in Settings → Properties). Each user starts with their preset's name, set once: a later preset change doesn't change it.
- **The profile menu** shows Organization and **Designation** (it showed Role, the Permission Preset), the Time Zone, then Training, Settings and Sign Out. Its ⋯: **Edit Profile**, then **Go to Profile (HRMS)**.
- **View Seat:** neither tick.
- **The eight presets:** Edit User — Super Admin only, All Users, All properties. Edit Own Profile — Sales Professional and Case Manager: Country and Language (not their Full Name); Team Lead SP, Head SP, Head CM and Compliance: Full Name, Country and Language; Super Admin: all properties (Designation too); Visitor: none.

## 5. The eight presets (Migration branch)

### 5.1 Overview

| Preset | Seat | Leads | Deals | Customers | Who |
|---|---|---|---|---|---|
| **Sales Professional** | Full | view team; create; edit own | same as leads | own, view only | salesperson |
| **Team Lead SP** | Full | team + unassigned; edit, delete, assign | same | team, view only | line manager of sales professionals |
| **Head SP** | Full | all; everything | all; everything | all, view only | head of sales professionals |
| **Case Manager** | Full | own + associated, view only | same | own (+ associated); create, edit | case manager |
| **Head CM** | Full | own + associated, view only | all, view only + Create Customer | all; everything | head of case management |
| **Compliance** | Full | all; view, edit | all; view, edit | all; view, edit | compliance, with Act As |
| **Super Admin** | Full | everything | everything | everything | administrators |
| **Visitor** | View | all, view only | all, view only | all, view only | read-only visitor |

### 5.2 Each preset in full

"—" means off. Type: **Their** / **Team** (Their Team) / **All**.

#### Sales Professional
- **Leads:** Create ✓ (they own it); View Team; Edit Their; Delete —; Merge Their; Assign Owner —; Create Associated Their (a deal from their lead); Import & Export ✓.
- **Deals:** as Leads, but Create Associated — (no customer from a deal).
- **Customers:** View Their, nothing else; no Import & Export.
- **Tools** on leads and deals: every tool Create / View / Edit on Their records; Delete —. On customers: View Their only.
- **Payment Plans:** leads and deals Create / View / Edit Their, Delete —; customers View Their.
- **Templates:**
  - Email Templates, Email Sequences, Playbooks, Services: use Company-wide and Team; Personal ✓; others' —.
  - Quote Templates: use Company-wide and Team only.
  - Customer Profile templates: View.
- **Workflows:** none. **Customer Profile:** all answers, view and edit.
- **Dashboard:** off. **My Day:** on, Personal level.
- **Forms**, **Reports** (all actions) and **Spring:** on.
- **Settings:** own signature, notifications and navigation; View Brand (no editing of the company logo or letterhead).

#### Team Lead SP (line manager of sales professionals)
- **Leads and Deals:**
  - Create ✓; View Team + Unassigned; Edit Team; Delete Team; Merge Team.
  - Assign Owner Team + Unassigned.
  - Create Associated Team on leads only.
  - Import & Export ✓.
- **Customers:** View Team, nothing else.
- **Tools** on leads and deals: everything (Create / View / Edit / Delete) on Team. On customers: View Team.
- **Payment Plans:** leads and deals Create / View / Edit Team, Delete —; customers View Team.
- **Templates:** use Company-wide; Team create, edit, delete, use (every type, quote templates too); Personal ✓. Customer Profile templates: View.
- **Workflows:** Personal ✓; Their Team ✓ (create, edit, delete, revert).
- **Customer Profile:** all.
- **Dashboard:** Personal and Team. **My Day:** off.
- **Forms**, **Reports** and **Spring:** on.
- **Settings:** Edit Permissions for Their Team's users; View Teams and View Brand (their Sales Professionals hold View Brand, and no one changes the permissions of someone who holds more than they do); own settings.

#### Head SP (head of sales professionals)
- **Leads and Deals:** everything on All: Create, View, Edit, Delete, Merge, Assign Owner, Import & Export, every tool, Payment Plans with delete. Create Associated All on leads only.
- **Customers:** View All, nothing else; no Import & Export.
- **Templates:** use Company-wide; Team create, edit, delete, use (quote templates too); Personal ✓. Customer Profile templates: View.
- **Workflows:** Company-wide ✓, Team ✓, Personal ✓, and ones they aim at another team or person.
- **Customer Profile:** all.
- **Dashboard:** Personal, Team, Company. **My Day:** off.
- **Forms**, **Reports** and **Spring:** on.
- **Settings:** Goals (view; edit All Goals) and Commission (view; edit). **No** Users & Teams.

#### Case Manager
- **Customers:** Create ✓; View Their + View Associated Records; Edit Their; Delete, Merge, Assign Owner, Create Associated —.
- **Tools on customers:** every tool Create / View / Edit on Their, Delete —, **except Quotes: view only**. Each tool's View also has View Associated Records.
- **Payment Plans on customers:** Create / View / Edit Their, Delete —; View with View Associated Records.
- **Leads and Deals:** View Their + View Associated Records (the leads and deals of their customers); nothing created, edited, moved or deleted. Tools and plans view only, every tool's and Payment Plans' View with View Associated Records.
- **Templates:** as Sales Professional.
- **Workflows:** none. **Customer Profile:** all.
- **Dashboard:** Personal and Team. **My Day:** on, with My Cases and without the sales widgets (Work Trail, My Day, Commission, No Response, My Deal Won, My Deal Lost). They open on My Day.
- **Forms**, **Reports** and **Spring:** on.

#### Head CM (head of case management)
- **Customers:** everything on All: Create, View, Edit, Delete, Merge, Assign Owner, Import & Export, every tool, Payment Plans with delete. **Quotes: view only.** Create Associated — (no deal from a customer).
- **Deals:** View All, with **Create Associated All** (Create Customer from any deal). Nothing else: no activity added, nothing edited.
- **Leads:** View Their + View Associated Records (every lead tied to a deal or a customer), read-only; every tool's and Payment Plans' View with View Associated Records.
- **Templates, Workflows, Customer Profile, Dashboard, Forms, Reports, Spring, Settings:** as Head SP.

#### Compliance (with Act As)
- **Leads, Deals, Customers:**
  - View All; Edit All.
  - **Notes and Tasks:** Create / View / Edit All (tasks can be assigned to anyone).
  - Every other tool and Payment Plans: view only. No Calls, emails or meetings.
  - Create, Delete, Merge, Assign Owner, Create Associated: —.
- **Templates:** every type at Company-wide, Team and Personal: create, edit, delete, use. Customer Profile templates: Create · Edit · View · Delete.
- **Workflows:** Company-wide ✓; Revert on Team's and anyone's; Personal ✓.
- **Customer Profile:** all.
- **Dashboard:** Personal, Team, Company. **My Day:** off.
- **Settings:**
  - Records, Properties, Pipelines: Create · View · Edit · Delete.
  - Goals (edit All), Commission (edit), Ads (all).
  - **Users & Teams:** see users and teams, and **Act As User**; nothing else there.

#### Super Admin
- Everything, every level, every Settings page, giving any permission.
- Except: **My Day** off (they use the Dashboard) and **Act As** off (Compliance only).

#### Visitor (View Seat)
- **Views:**
  - Every lead, deal and customer, with all activity, quotes, invoices, documents, files and payment plans.
  - Customer Profile answers.
  - Every template, and forms.
  - Reports (no export, send or share).
  - The Dashboard at every level.
- Creates, edits and deletes nothing. No Spring, workflows or Settings & Administration (the View Seat rule).

---

## 6. Open points

1. **Case Manager and Compliance → Import & Export on records:** the toggle is on, but neither may create records, so in effect they can only **export** (only what they may view). To confirm, or switch off.

---

## 7. ERP Admin (not a preset)

The vendor's administrator, above every client company. There is one built-in ERP Admin, and others are invited.
- Has every permission in every branch. Users & Teams doesn't control them.
- Hidden from the client: not in Users, pickers or teams, and holds no seat. Changes show as "ERP Admin".
- Only an ERP Admin changes a company's **seats** (Change Seats, Remove Seat, Seat History) and manages ERP Admins.

---

## 8. Acceptance checks (one per preset)

| As | Check |
|---|---|
| Sales Professional | Sees every lead of their team; can edit only their own; has no Delete anywhere; a new lead's owner is fixed to them. |
| Team Lead SP | Sees team and unassigned leads; can give an unassigned lead an owner; cannot see another team's leads; cannot edit a customer. |
| Head SP | Edits and deletes any lead or deal; sees every customer, edits none; can open Goals and Commission, not Users & Teams. |
| Case Manager | Sees only their customers, plus customers on the same deal; sees those customers' leads and deals read-only; has no New Quote on a customer. |
| Head CM | Creates a customer from any deal; cannot add a note on a deal; deletes a customer's payment plan. |
| Compliance | Adds a note and a task on any record; has no Call and no Send Email; Acts As a Sales Professional and sends an email, shown as "<name> (Compliance)"; cannot Act As a Super Admin. |
| Visitor | Opens every record and report; has no create, edit, delete or export control anywhere. |
| Workflows | A Company-wide and a Personal workflow set the same property on one event: the Company-wide value stays, and the Personal step reads "takes precedence". |
| Layouts & Views | A Sales Professional's Save as Copy makes a view only they see, and they can't rename or delete All Leads; a Team Lead SP publishes a Leads view for one team, which shows on those members' bars only; a Super Admin's side panel layout for Everyone shows for everyone without a layout of their own or one published for them; a Sales Professional with a layout of their own switches to their team's shared layout and back in the Layout picker, and with Personal unticked gets the team's by itself. |
