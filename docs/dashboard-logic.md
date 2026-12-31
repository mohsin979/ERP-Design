# Dashboard and My Day: the logic of every card

For the dev team. The code is `roleDashboards.jsx` (`RD_LISTS`: one definition per list), `roleWidgets.jsx` (the cards, each role's layout and permissions), `dashboard.jsx` (KPIs) and `myCases.jsx`.

## 1. Whose card it is

Every card is **Sales**, **Case** or **General**. Edit Permissions → Dashboard and → My Day list them in those three groups.

| Role | Cards it may have | Level |
|---|---|---|
| Sales Professional | Sales, Case and General | Their own |
| Team Lead SP | Sales, Case and General | Their own, their team |
| Head SP | Sales, Case and General | Every level |
| **Case Manager** | **Case and General only. No cash, no deals, no leads.** | **Their own only** |
| **Head CM** | **Case and General only** | Every level |
| Super Admin, Compliance, Visitor | All | Every level |

A card added later is off for the Case Manager and the Head CM until someone ticks it. Sales roles may have Case cards but their layouts don't show them.

## 2. The words every card uses

| Word | Rule |
|---|---|
| **Active case** | A customer in an Open stage **and** with Status Active. On Hold, Closed and no Status are not counted. A new customer starts as Active. |
| **Late** | More days in the stage than its **Time Limit** (Settings → Pipelines → Edit Pipeline, in calendar days, one per open stage). Day 3 of a 3-day limit is on time, day 4 is late. |
| **No limit** | The stage has no Time Limit. The case is neither on time nor late, and is shown as "no limit". |
| **Contact** | One person reaching one client: a call that was answered, an email written to that client, or a meeting held. |
| **Not contact** | A bulk email, a sequence email, a workflow's email, an invoice sent by itself, an email to a colleague, and a bounced email. |
| **Client email** | An email received from the client. One from a user's address or a company domain is a colleague's, and doesn't count. |
| **Working hours** | Hours between two moments, leaving out the days that aren't Working Days (Settings → General → Region). |
| **Level** | Personal: records the person owns. Team: their team's. Company: everyone's. |

## 3. Case cards

| Card | What it counts | Worst first |
|---|---|---|
| Cases On Time | Active cases within their stage's Time Limit, of all with a limit | |
| Open Customers | Active cases. Those on hold or with no Status are named beside it, not counted | Most days over |
| Closed Customers | Customers that reached a Won, Lost or Undecided stage in the period | Newest |
| Cases Late | Active cases over their Time Limit | Most days over |
| Clients Not Updated | Active cases with no contact for 14 days, or never | Longest quiet |
| Case Tasks Overdue | Open tasks on customers past their due date | Oldest due date |
| Dates Coming Up | Dates ticked **Expiration Date** (Settings → Properties, a customer's Date property) on active cases: expired, next 30 days, 31 to 90 days | Expired the longest |
| Cases, No Active Owner | Active cases with no owner, or a deactivated one | Oldest |
| Case Load | Active cases per case manager, the late ones marked | |
| Cases by Stage, Case Steps, Last Contact | The same active cases, drawn | |
| My Cases (My Day) | To-Dos: their open tasks. Needs Attention: each active case once, with its first reason: waiting for a reply, never contacted, a document not signed for 3 days, over its Time Limit, no contact for 14 days, answers missing | |

## 4. General cards

| Card | What it counts | Worst first |
|---|---|---|
| Clients Waiting | A client's email with no contact since. It counts leads, deals and customers in an Open stage | Longest wait |
| Waiting Over 24 Hours | The same, over 24 working hours | Longest wait |
| Answered in 24 Hours | Client emails of the last 12 weeks answered within 24 working hours | Slowest |
| Tasks Overdue, My Tasks, Week Ahead | The person's open tasks by due date | Oldest due date |
| Violations Open | Workflow violations nobody has fixed | Oldest |
| No Active Owner | Open leads and deals, and active customers, with no active owner | Oldest |

## 5. Sales cards

| Card | What it counts | Worst first |
|---|---|---|
| Cash Received | Every payment recorded in the period: deposit, each installment, each part payment, each subscription month. Refunds come off on their own day. Other currencies are converted to the default one | Newest |
| Cash Invoiced | Payments of signed plans by invoice issue date | Newest |
| Cash Forecasted | Payments due in the period. A split payment counts what was paid, and its balance counts on its own date | Soonest |
| Payments Overdue, Overdue by Age | What is still owed after its due date | Longest late |
| Cash Ahead | What is owed in the next 8 weeks | Soonest |
| Leads Waiting | Leads still Assigned or Not Assigned | Longest wait |
| **First Call in 1 Hour** | New leads of the period whose first call was made within 1 working hour, of all new leads. A lead still in its first hour isn't counted yet | Slowest, not called on top |
| **Qualified Leads** | Leads whose first "Connected, qualified" call is in the period, on the lead or its deal | Newest |
| Deals Quiet | Open deals with no contact, from us or from them, for 7 days | Longest quiet |
| Open Deals | Deals in an Open stage | Longest quiet |
| Deals Won, Deals Lost, Win Rate | Deals closed in the period. Won ÷ (Won + Lost + Undecided) | Newest |
| Team Check | Each team's cash, leads waiting, quiet deals and overdue payments | |

**Part payments.** When a client pays a part, the rest becomes a payment of its own and its date is required. So it always shows as due, then as overdue.

## 6. Against the period before

A card that counts a period says how it moved: this month against the same days of last month, this week against last week, today against yesterday. Cash Forecasted compares the two whole periods. A percentage moves in points.

Cards that count how things stand now (open, late, waiting, overdue) have no comparison, because the CRM keeps no record of how they stood last month.

## 7. Lists

A list of what needs doing opens with the worst case first. A list of results (paid, won, qualified) opens with the newest first. A number is always the length, sum or average of its own list.
