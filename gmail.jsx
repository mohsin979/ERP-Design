/* HOF Pulse ERP — Gmail: the CRM's real mailbox (2026-11-30).

   With a Gmail account connected through Google's own sign-in, and its Send Real Emails switched
   on, every email the CRM sends goes out through Gmail, and new mail in the connected inboxes comes
   in on the records. Only where a server connects real mailboxes (`GMAIL.live`: store.jsx
   `DB.connections`, on localhost — /oauth/google/…, /api/gmail/…); without one (the design copy)
   everything stays the mock.

   `GMAIL` — the server's client: status(), startConnect(owner, where), send(message),
     messages(account, after, skip), disconnect(email, owner). Tokens stay on the server.

   Connected accounts are rows of each person's own email connections (settings.jsx —
     `personal[<user id>].emails`, Settings → Tools → Email; since 2026-11-30 there are no company
     connections: a `company` slice saved before is never read but for the move below) — a real one {id, provider:'gmail', email,
     status, connected, connectedAt, real:true, sendReal, sendRealSince}. The server's list of this
     branch's mailboxes is the truth: the rows follow it (gmailSynced) when the app opens, after a
     sign-in and after Disconnect. Connect Email → Gmail (settings.jsx ConnectedAccountsPage) starts
     Google's sign-in, or shows the setup steps (GmailSetupModal) while the server has no OAuth client.
     A company mailbox from before becomes its owner's: the person's new row takes the old company
     row's Send Real Emails and its moment, once (the company row is marked `movedTo`).
     Each row the sync adds or removes is kept in its owner's Tools history (gmailSyncHistory —
     Connected / Disconnected / Replaced, by "System", or by the person when the sync follows their
     own sign-in); Send Real Emails switched on / off is kept by settings.jsx ConnectedAccountsPage.

   Send Real Emails — the switch on a connected account, OFF when it's first connected. Switching it
     on asks first (SendRealEmailsModal): how many leads, deals and customers have an email address
     and how many scheduled emails are waiting. `sendRealSince` is that moment: only emails sent from
     then on go out — never the "sent" emails already on the records. Off: simulated, as ever.

   GmailHost (App mounts it beside InvoiceIssuer and NotificationHost) is both directions. One tab
   per branch works the mailboxes (a Web Lock; never one whose data is out of date):
     Outbox — every email activity that is sent (`direction:'sent', status:'sent'`, a scheduled one
       as it comes due; not an email log), sent at or after its mailbox's `sendRealSince` and not
       yet handed over (no `delivery`), goes once through GMAIL.send: its HTML as the CRM shows it
       (its signature and fetched values are already in it; the signature's drawn icons become
       pictures a mail app shows), subject, To / Cc / Bcc (a colleague kept by name: their user's
       email), attachments, and — a reply to a message
       that came from Gmail, or a follow-up to one delivered through it — its conversation.
       Which mailbox: ONLY the sender's own connected Gmail with real sending on (2026-11-30: no
       company mailbox); a sender without one — their emails stay simulated, as ever, unmarked.
       The activity keeps `delivery` {state:'sending'} first (claimed; one stuck for 2 minutes is
       tried again, and the server answers a key it already sent instead of sending twice), then
       {state:'sent', gmailId, threadId, messageId, account, at} or {state:'failed', error, account}
       ({state:'none'} — no connected mailbox — only on emails from before 2026-11-30). GmailDeliveryLine (under the email's content,
       emails.jsx EmailBody) says it: "Delivered through <account>", or "Not delivered: <reason>"
       with Retry.
     Inbox — every minute each connected inbox is asked for what's new since its last pull (kept per
       account under `meta:gmail-pulls:<branch>`, with the ids already looked at). A message from an
       address that is a record's (its own Email or its person's — recordHub.jsx hubRecordPerson;
       Leads, Deals and Customers alike) is added there as a received email (`gmailId`, `threadId`,
       `messageId`, `sender`), once; from anyone else it's left alone. Several records with that
       address: the one that holds the conversation, else the one last written to, else the first.
       A reply joins the email it answers (`replyToId`) — the CRM's threads are by subject and
       `replyToId` (emails.jsx emailThreadsOf). It's added through the hub, so workflows, sequence
       exit criteria and notifications see it as any received email. A failure notice (Mail Delivery
       Subsystem) about an email it sent marks that email bounced instead (gmailBounce — Emails →
       Bounced, 2026-12-08); a sequence email that fails, either way, holds the rest of its enrollment.

   Shared with booking.jsx (a person's Google Calendar, their booking link): the rows that follow
   the server's list (gmailSynced with a `kind`), the one working tab (useGmailLead with its own
   name) and the address index (gmailAddressIndex — which record a booker's email reaches). */

const gmailKey = (email) => String(email || '').trim().toLowerCase();
const GMAIL_ADDRESS = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const GMAIL_RETURN_KEY = 'hof-erp-gmail-return';   // where the person was when they left for Google's sign-in
const GMAIL_POLL_MS = 60000, GMAIL_STUCK_MS = 120000;

/* ── The server's client ── */
const GMAIL = (() => {
  const live = !!DB.sqlite && !!DB.connections && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
  // → the server's JSON; {available:false} where there's no Gmail server behind the page.
  const call = async (method, url, body) => {
    if(!live) return {available:false};
    try {
      const r = await fetch(url, {method, ...(body ? {headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {})});
      if(!/json/.test(r.headers.get('Content-Type') || '')) return {available:false, error: r.status === 404 ? 'The server has no Gmail connection: restart it' : `The server answered ${r.status}`};
      return await r.json();
    } catch(e){ return {available:false, error:'Could not reach the server'}; }
  };
  return {
    live,
    status:() => call('GET', '/api/gmail/status'),
    /* Google's sign-in, in this tab: what's unsaved is saved first, and the CRM opens again where
       the person was (Settings → Tools → Email). */
    startConnect:(owner) => {
      try { window.localStorage.setItem(GMAIL_RETURN_KEY, JSON.stringify({where:'personal', at:Date.now()})); } catch(e){}
      if(appStoreTimer) writeAppStore();
      saveOrgRegistry({openCrm:true}); DB.flush();
      window.location.href = `/oauth/google/start?${new URLSearchParams({owner, branch:ACTIVE_CRM.id, return:window.location.pathname})}`;
    },
    send:(message) => call('POST', '/api/gmail/send', message),
    messages:(account, after, skip) => call('GET', `/api/gmail/messages?${new URLSearchParams({account, after:String(after), ...(skip && skip.length ? {skip:skip.join(',')} : {})})}`),
    disconnect:(email, owner) => call('POST', '/api/gmail/disconnect', {email, owner, branch:ACTIVE_CRM.id}),
  };
})();

/* ── Connected accounts in the settings data ── (each person's own; 2026-11-30) */
const gmailOwnersOf = (data) => Object.keys((data && data.personal) || {});
// `key`: which list of connections — the email accounts, or (booking.jsx) the calendars.
const gmailRowsOf = (data, owner, key = 'emails') => personalSettingsOf(data, owner)[key] || [];
const gmailWithRows = (data, owner, f, key = 'emails') => {
  const kept = personalSettingsOf(data, owner);
  const next = {...Object.fromEntries(PERSONAL_SETTING_KEYS.map(k => [k, kept[k]])), [key]:f(kept[key] || [])};
  return {...data, personal:{...(data.personal || {}), [owner]:next}};
};
// Every really connected Gmail of the branch, with whose it is: [{…row, owner}].
const gmailAccountsOf = (data) => gmailOwnersOf(data).flatMap(owner => gmailRowsOf(data, owner).filter(r => r.real && r.provider === 'gmail').map(r => ({...r, owner})));
const gmailDay = (iso) => { const d = new Date(iso); return isNaN(d) ? stToday() : d.toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'}); };
/* The rows as the server has the mailboxes (`accounts`: this branch's): one it has and the settings
   don't is added — Send Real Emails off —, a real row it no longer has is removed. The same data
   back when nothing differs. `kind` (booking.jsx CALENDAR_KIND): the same for another list of real
   connections — a person's Google Calendar among their calendars. A row the server holds for
   'company' (one the server found no user for) isn't added anywhere. A new row whose address had a
   real row in the old company slice takes that row's own settings (`kind.extra`: Send Real Emails
   and its moment) — once: the company row is marked `movedTo` and is never shown. */
const GMAIL_KIND = {key:'emails', provider:'gmail', extra:{sendReal:false, sendRealSince:null}};
/* Each row added or removed is kept in its owner's Tools history (settings.jsx ToolHistoryTable) as
   Connected / Disconnected — Replaced when one went and one came the same moment — by "System";
   `byOwner`: the person whose own sign-in this sync follows (back from Google) — theirs, by them. */
function gmailSyncHistory(data, owner, gone, fresh, kind, byOwner){
  const label = toolProviderLabel(kind.key, kind.provider), system = owner !== byOwner, entries = [];
  const pairs = Math.min(gone.length, fresh.length);
  for(let i = 0; i < pairs; i++) entries.push(toolEntry(kind.key, {change:`Replaced ${label}`, account:`${gone[i].email} → ${fresh[i].email}`}, system));
  gone.slice(pairs).forEach(r => entries.push(toolEntry(kind.key, {change:`Disconnected ${label}`, account:r.email}, system)));
  fresh.slice(pairs).forEach(a => entries.push(toolEntry(kind.key, {change:`Connected ${label}`, account:a.email}, system)));
  return withPersonalHistory(data, owner, entries);
}
function gmailSynced(data, accounts, kind = GMAIL_KIND, byOwner){
  let out = data;
  const moved = (((data && data.company) || {})[kind.key] || []).filter(r => r && r.real && r.provider === kind.provider && !r.movedTo);
  [...new Set([...gmailOwnersOf(data), ...accounts.map(a => a.owner)])].filter(owner => owner && owner !== 'company').forEach(owner => {
    const theirs = accounts.filter(a => a.owner === owner), rows = gmailRowsOf(out, owner, kind.key);
    const gone = rows.filter(r => r.real && !theirs.some(a => gmailKey(a.email) === gmailKey(r.email)));
    const fresh = theirs.filter(a => !rows.some(r => r.real && gmailKey(r.email) === gmailKey(a.email)));
    if(!gone.length && !fresh.length) return;
    const carried = (a) => { const was = moved.find(r => gmailKey(r.email) === gmailKey(a.email));
      return was ? Object.fromEntries(Object.keys(kind.extra).map(k => [k, k in was ? was[k] : kind.extra[k]])) : {}; };
    out = gmailWithRows(out, owner, list => [...list.filter(r => !gone.includes(r)), ...fresh.map(a => ({id:`${kind.provider}-${gmailKey(a.email)}`, provider:kind.provider, email:a.email,
      status:'Connected', connected:gmailDay(a.connected_at), connectedAt:a.connected_at, real:true, ...kind.extra, ...carried(a)}))], kind.key);
    out = gmailSyncHistory(out, owner, gone, fresh, kind, byOwner);
    // The old company row taken over: marked, so it's never carried again.
    fresh.forEach(a => { const was = moved.find(r => gmailKey(r.email) === gmailKey(a.email)); if(!was) return;
      out = {...out, company:{...out.company, [kind.key]:out.company[kind.key].map(r => r === was ? {...r, movedTo:owner} : r)}}; });
  });
  return out;
}
const gmailResync = () => window.dispatchEvent(new Event('hof-gmail-sync'));

/* ── Sending ── */
// An email activity the CRM has sent (not a log of one sent elsewhere).
const gmailIsSent = (a) => a && a.type === 'email' && a.direction === 'sent' && a.status === 'sent' && !a.logged;
// Who sent it, as a user id ('' — the system, or someone no longer a user).
const gmailSenderId = (a) => { if(a.actingAs) return a.actingAs;   // sent while acting as them (Act As): theirs
  const name = a.source === 'you' ? (a.by || CURRENT_USER.name) : a.by;
  return !name ? '' : name === CURRENT_USER.name ? mySettingsId() : userIdOf(name) || ''; };
/* The mailbox an email goes out from (2026-11-30: only the sender's own): their connected Gmail
   with real sending on since before the email; else undefined — it stays simulated, as ever. */
function gmailMailboxFor(a, accounts){
  const at = new Date(a.at).getTime(), uid = gmailSenderId(a);
  return (uid && accounts.find(x => x.owner === uid && x.sendReal && x.sendRealSince && at >= new Date(x.sendRealSince).getTime())) || undefined;
}
// Every sent email still to hand over: [{object, recordId, a, box}] — the oldest first.
function gmailPending(hub, accounts){
  if(!accounts.some(x => x.sendReal)) return [];
  const out = [], now = Date.now();
  HUB_OBJECTS.forEach(object => Object.entries((hub.activities || {})[object] || {}).forEach(([recordId, list]) => (list || []).forEach(a => {
    if(!gmailIsSent(a)) return;
    const d = a.delivery;
    if(d && !(d.state === 'sending' && now - new Date(d.at).getTime() > GMAIL_STUCK_MS)) return;
    const box = gmailMailboxFor(a, accounts);
    if(box !== undefined) out.push({object, recordId, a, box});
  })));
  return out.sort((x, y) => new Date(x.a.at) - new Date(y.a.at));
}
const gmailEsc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// An email kept as text (a quote's, an invoice's): its lines as paragraphs.
const gmailTextHtml = (text) => `<div style="font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1D1D1F">`
  + String(text || '').split(/\n{2,}/).map(p => `<p style="margin:0 0 14px">${gmailEsc(p).replace(/\n/g, '<br>')}</p>`).join('') + '</div>';
/* The signature's icons and the default logo are drawn as SVG inside the email; mail apps show no
   SVG, so each becomes a PNG (three times its size, for sharp screens) before the email leaves. */
/* A picture that is a file of Pulse itself — a branch's logo in assets/brand/ —
   reaches no mail app: each is read here and goes as a data: URL, which the server sends inside the
   email (2026-11-30). Other sites' pictures stay as they are. */
async function gmailWithOwnImages(html){
  const own = (src) => { if(/^(data|cid):/i.test(src)) return false; try { return new URL(src.replace(/&amp;/g, '&'), window.location.href).origin === window.location.origin; } catch(e){ return false; } };
  const urls = [...new Set([...String(html || '').matchAll(/<img\b[^>]*?\ssrc=(["'])([^"']+)\1/gi)].map(m => m[2]).filter(own))];
  if(!urls.length) return html;
  const read = await Promise.all(urls.map(async (src) => { try {
    const r = await fetch(new URL(src.replace(/&amp;/g, '&'), window.location.href).href, {cache:'no-store'});
    if(!r.ok) return null;
    const blob = await r.blob();
    if(!/^image\//.test(blob.type) || blob.size > 2 * 1024 * 1024) return null;
    return await new Promise(done => { const fr = new FileReader(); fr.onload = () => done(String(fr.result || '')); fr.onerror = () => done(null); fr.readAsDataURL(blob); });
  } catch(e){ return null; } }));
  return urls.reduce((out, src, i) => read[i] ? out.split(`"${src}"`).join(`"${read[i]}"`).split(`'${src}'`).join(`'${read[i]}'`) : out, html);
}
async function gmailWithPngImages(html){
  html = await gmailWithOwnImages(html);
  const urls = [...new Set([...String(html || '').matchAll(/<img\b[^>]*?\ssrc=(["'])(data:image\/svg\+xml[^"']*)\1/gi)].map(m => m[2]))];
  if(!urls.length) return html;
  const png = await Promise.all(urls.map(url => new Promise(done => {
    const img = new Image();
    img.onload = () => { try {
      const w = img.naturalWidth || 24, h = img.naturalHeight || 24, c = document.createElement('canvas');
      c.width = w * 3; c.height = h * 3; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      done(c.toDataURL('image/png'));
    } catch(e){ done(null); } };
    img.onerror = () => done(null);
    img.src = url.replace(/&amp;/g, '&');
  })));
  return urls.reduce((out, url, i) => png[i] ? out.split(url).join(png[i]) : out, html);
}
/* The conversation an email belongs to at Gmail, when it answers (`replyToId`) a message that came
   from Gmail or one delivered through it: the headers always, the thread itself only in the mailbox
   that holds it. */
function gmailThreadOf(hub, object, recordId, a, account){
  const p = a.replyToId && ((((hub.activities || {})[object] || {})[recordId]) || []).find(x => x.id === a.replyToId);
  if(!p) return {};
  const d = p.gmailId ? {messageId:p.messageId, threadId:p.threadId, account:p.account} : p.delivery || {};
  return {...(d.messageId ? {inReplyTo:d.messageId, references:[...(p.references || []), d.messageId]} : {}),
    ...(d.threadId && gmailKey(d.account) === gmailKey(account) ? {threadId:d.threadId} : {})};
}
// Who an email goes to, as addresses: a colleague kept by name or id (a workflow's email to the owner) by their user's email.
const gmailAddressesOf = (list) => [...new Set((list || []).map(x => { const v = String(x || '').trim(); if(GMAIL_ADDRESS.test(v)) return v;
  const u = USER_DIRECTORY.find(u => !u.deleted && (u.id === v || u.name === v)); return u ? String(u.email || '').trim() : ''; }).filter(v => GMAIL_ADDRESS.test(v)))];
// One email through Gmail → its `delivery`.
async function gmailDeliver(hub, {object, recordId, a, box}){
  const stamp = () => new Date().toISOString();
  const to = gmailAddressesOf(a.to);
  if(!to.length) return {state:'failed', error:'No recipient address', account:box.email, at:stamp()};
  const html = await gmailWithPngImages(a.html || gmailTextHtml(a.body));
  const res = await GMAIL.send({key:`${ACTIVE_CRM.id}:${a.id}:${a.deliveryTry || 0}`, account:box.email, to, cc:gmailAddressesOf(a.cc), bcc:gmailAddressesOf(a.bcc), subject:a.title || '',
    html, text: a.html ? '' : String(a.body || ''), attachments:(a.attachments || []).filter(f => f && f.dataUrl).map(f => ({name:f.name, mime:f.mime, dataUrl:f.dataUrl})),
    ...gmailThreadOf(hub, object, recordId, a, box.email)});
  if(res && res.id) return {state:'sent', gmailId:res.id, threadId:res.threadId || null, messageId:res.messageId || null, account:box.email, at:stamp()};
  return {state:'failed', error:(res && res.configured === false ? 'Gmail is not set up on the server' : res && res.error) || 'Could not send', account:box.email, at:stamp()};
}

/* ── Receiving ── */
// Which records an address reaches: Map address → [{object, id}] (a record's own Email, and its person's).
function gmailAddressIndex(hub){
  const idx = new Map();
  const put = (email, object, id) => { const k = gmailKey(email); if(!k) return; const l = idx.get(k) || []; if(!l.some(x => x.object === object && x.id === id)) idx.set(k, [...l, {object, id}]); };
  hubObjects().forEach(object => ((hub.records || {})[object] || []).forEach(r => {
    put(r.email, object, r.id);
    const p = hubRecordPerson(hub, object, r.id); if(p) put(p.email, object, r.id);
  }));
  return idx;
}
const gmailEmailsOf = (hub, t) => ((((hub.activities || {})[t.object] || {})[t.id]) || []).filter(x => x.type === 'email');
const gmailInThread = (x, m) => !!m.threadId && (x.threadId === m.threadId || (x.delivery && x.delivery.threadId === m.threadId));
const gmailAnswers = (x, m) => { const mid = x.gmailId ? x.messageId : x.delivery && x.delivery.messageId; return !!mid && (m.inReplyTo === mid || (m.references || []).includes(mid)); };
const gmailHas = (hub, id) => HUB_OBJECTS.some(o => Object.values((hub.activities || {})[o] || {}).some(list => (list || []).some(a => a.gmailId === id)));
/* A message from Gmail onto its record (see the header) → whether it was added. */
function gmailReceive(hub, box, m, index, ours){
  const from = gmailKey(m.fromEmail);
  if(!from || ours.has(from) || gmailHas(hub, m.id)) return false;
  const matches = index.get(from) || [];
  if(!matches.length) return false;
  const subject = emailSubjectKey(m.subject), time = (x) => new Date(x.at).getTime();
  const latestTo = (t) => Math.max(0, ...gmailEmailsOf(hub, t).filter(x => x.direction === 'sent' && (x.to || []).some(y => gmailKey(y) === from)).map(time));
  const target = matches.find(t => gmailEmailsOf(hub, t).some(x => gmailInThread(x, m) || gmailAnswers(x, m)))
    || (subject && matches.find(t => gmailEmailsOf(hub, t).some(x => emailSubjectKey(x.title) === subject)))
    || [...matches].sort((a, b) => latestTo(b) - latestTo(a))[0];
  // The email it answers, on that record: the one its headers name, else the latest of its Gmail conversation.
  const emails = gmailEmailsOf(hub, target).filter(x => x.status !== 'scheduled').sort((a, b) => time(b) - time(a));
  const parent = emails.find(x => gmailAnswers(x, m)) || emails.find(x => gmailInThread(x, m));
  hub.add(target.object, target.id, {type:'email', direction:'received', status:'received', source:'client', by:null, at:new Date(m.date || Date.now()),
    title:m.subject || '(no subject)', body:m.text || '', ...(m.html ? {html:m.html} : {}), to:m.to || [], ...(m.cc && m.cc.length ? {cc:m.cc} : {}),
    sender:{name:m.fromName || '', email:m.fromEmail}, gmailId:m.id, threadId:m.threadId || null, messageId:m.messageId || null,
    ...(m.references && m.references.length ? {references:m.references} : {}), account:box.email, ...(parent ? {replyToId:parent.id} : {})});
  return true;
}
/* A failure notice (2026-12-08, Mohsin — Emails → Bounced): Gmail's "Address not found" and the like,
   from a Mail Delivery Subsystem (mailer-daemon@ / postmaster@), about an email the CRM sent through
   this mailbox. That email is marked bounced — `delivery.state` 'bounced', with the notice's own
   reason (its "** … **" heading, else "Not delivered") and the address that failed — and the rest of
   its sequence enrollment waits (activities.jsx holdAfterFailure). The email: in the conversation
   Gmail files the notice in (`threadId`), else the latest sent to that address through this mailbox
   in the three days before it; sent before the notice, not already bounced. A delay notice (Gmail
   still trying) isn't a failure. → whether the message was a notice (it's never added as an email). */
const GMAIL_DAEMON = /^(mailer-daemon|postmaster)@/i;
const GMAIL_ADDRESS_IN = /[^\s<>()"',;:]+@[^\s<>()"',;:]+\.[a-z]{2,}/ig;
function gmailBounce(hub, box, m){
  if(!GMAIL_DAEMON.test(m.fromEmail || '')) return false;
  const subject = String(m.subject || ''), text = String(m.text || '');
  if(/\(delay\)|delayed|will (retry|keep trying)|still trying/i.test(subject)) return true;
  if(!/fail|undeliver|not delivered|returned|not found|rejected|blocked/i.test(`${subject}\n${text.slice(0, 400)}`)) return true;
  const own = gmailKey(box.email);
  const named = (m.failedRecipients || []).map(gmailKey).filter(Boolean);
  const said = ((((text.match(/delivered to\s+(\S+)/i) || [])[1]) || '').match(GMAIL_ADDRESS_IN) || [])[0];
  const failedTo = named[0] || gmailKey(said) || ((text.match(GMAIL_ADDRESS_IN) || []).map(gmailKey).find(x => x !== own && !GMAIL_DAEMON.test(x)) || '');
  const heading = (text.match(/\*\*\s*([^*\n]{3,60}?)\s*\*\*/) || [])[1];
  const reason = heading ? heading.charAt(0).toUpperCase() + heading.slice(1) : 'Not delivered';
  const when = m.date || Date.now(), time = (x) => new Date(x.at).getTime();
  const sentHere = [];
  hubObjects().forEach(object => Object.entries((hub.activities || {})[object] || {}).forEach(([rid, list]) => (list || []).forEach(a => {
    const d = a.delivery;
    if(a.type !== 'email' || a.status === 'scheduled' || !d || d.state !== 'sent' || gmailKey(d.account) !== own || time(a) > when + 60000) return;
    sentHere.push({object, recordId:rid, a});
  })));
  const toIt = (x) => !failedTo || (x.a.to || []).some(t => gmailKey(t) === failedTo);
  const latest = (list) => list.sort((x, y) => time(y.a) - time(x.a))[0] || null;
  const hit = latest(sentHere.filter(x => m.threadId && x.a.delivery.threadId === m.threadId && toIt(x)))
    || (failedTo ? latest(sentHere.filter(x => toIt(x) && when - time(x.a) <= 3 * 86400000)) : null);
  if(!hit) return true;
  const recordId = (((hub.records || {})[hit.object] || []).find(r => String(r.id) === String(hit.recordId)) || {}).id ?? hit.recordId;
  const delivery = {...hit.a.delivery, state:'bounced', reason, failedTo:failedTo || null, bounceId:m.id, bouncedAt:new Date(when).toISOString()};
  hub.update(hit.object, recordId, hit.a.id, {delivery});
  holdAfterFailure(hub, hit.object, recordId, {...hit.a, delivery});
  return true;
}
// Each account's last pull and the ids already looked at — the working tab's own notes (never part of what makes a page out of date).
const gmailPullsKey = () => `meta:gmail-pulls:${ACTIVE_CRM.id}`;
const gmailPullsRead = (fresh) => { try { return JSON.parse((fresh ? DB.fresh(gmailPullsKey()) : DB.getItem(gmailPullsKey())) || '{}') || {}; } catch(e){ return {}; } };
async function gmailPull(hubRef, box){
  const pulls = gmailPullsRead(), last = pulls[gmailKey(box.email)] || {}, started = Date.now();
  // What's new since the last pull (the first one: since it was connected), five minutes back for safety.
  const since = last.at || new Date(box.connectedAt || started).getTime() || started;
  const res = await GMAIL.messages(box.email, Math.floor((since - 300000) / 1000), last.seen || []);
  if(!res || !Array.isArray(res.messages)) return;
  const hub = hubRef.current;
  if(res.messages.length){
    const index = gmailAddressIndex(hub), ours = new Set(gmailAccountsOf(hub.data).map(x => gmailKey(x.email)));
    res.messages.forEach(m => gmailBounce(hub, box, m) || gmailReceive(hub, box, m, index, ours));
  }
  // More waiting than one call reads: the next pull carries on from the newest read.
  const at = res.more && res.messages.length ? Math.max(...res.messages.map(m => m.date || 0)) || started : started;
  const next = {...gmailPullsRead(), [gmailKey(box.email)]:{at, seen:[...(last.seen || []), ...res.messages.map(m => m.id)].slice(-300)}};
  DB.setItem(gmailPullsKey(), JSON.stringify(next));
}

/* ── The host ── */
// True in the one tab that works the branch's mailboxes: the first to ask; another takes over when it closes or its data is out of date.
// `what`: the work the tab takes on — the mailboxes, or (booking.jsx) the bookings.
function useGmailLead(on, what = 'gmail'){
  const [lead, setLead] = React.useState(false);
  React.useEffect(() => {
    if(!on || DB.isStale()) return;
    if(!navigator.locks){ setLead(true); return () => setLead(false); }
    let release = null, off = false;
    navigator.locks.request(`hof-erp-${what}:${ACTIVE_CRM.id}`, () => new Promise(done => { if(off) return done(); release = done; gmailPullsRead(true); setLead(true); })).catch(() => {});
    const stop = () => { off = true; setLead(false); if(release) release(); };
    window.addEventListener('hof-erp-stale', stop);
    return () => { window.removeEventListener('hof-erp-stale', stop); stop(); };
  }, [on]);
  return lead;
}
const GMAIL_RETURN_ERRORS = {state:'the sign-in took too long, or was started elsewhere', denied:'access was not given', exchange:'Google did not accept the sign-in',
  refresh:'Google gave no lasting access: try again', scope:'both permissions (send and read) are needed', address:'the mailbox address could not be read'};
function GmailHost(){
  const hub = useRecordHub();
  const hubRef = React.useRef(hub); hubRef.current = hub;
  const accounts = React.useMemo(() => hub && GMAIL.live ? gmailAccountsOf(hub.data) : [], [hub && hub.data && hub.data.personal]);
  const lead = useGmailLead(GMAIL.live && accounts.length > 0);
  // The rows follow the server's list: as the app opens, back from Google's sign-in, after Disconnect.
  React.useEffect(() => {
    if(!GMAIL.live || !hub) return;
    // `then` given: back from the person's own sign-in — what it adds is theirs in their history.
    const sync = (then) => GMAIL.status().then(s => {
      if(!s || !s.configured || !Array.isArray(s.accounts) || DB.isStale()) return then && then(null);
      const mine = s.accounts.filter(a => a.branch === ACTIVE_CRM.id);
      const before = gmailAccountsOf(hubRef.current.data);
      hubRef.current.setData(d => gmailSynced(d, mine, GMAIL_KIND, then ? mySettingsId() : null));
      if(then) then(mine.filter(a => !before.some(b => b.owner === a.owner && gmailKey(b.email) === gmailKey(a.email))));
    });
    const q = new URLSearchParams(window.location.search), mark = q.get('gmail');
    if(!mark) sync();
    else {
      // Back from Google: the address bar as it was, the person where they were, and what came of it.
      const reason = q.get('reason');
      try { window.history.replaceState(null, '', window.location.pathname + window.location.hash); } catch(e){}
      let back = null; try { back = JSON.parse(window.localStorage.getItem(GMAIL_RETURN_KEY) || 'null'); window.localStorage.removeItem(GMAIL_RETURN_KEY); } catch(e){}
      // (once the CRM has opened on its own first page)
      setTimeout(() => { if(back) openSettingsPage('settings.email'); }, 0);
      const say = (m) => hubRef.current.toast && hubRef.current.toast(m);
      if(mark === 'connected') sync((fresh) => say(fresh && fresh.length ? `Gmail connected · ${fresh[0].email}` : 'Gmail connected'));
      else { sync(); say(`Gmail not connected: ${GMAIL_RETURN_ERRORS[reason] || 'try again'}`); }
    }
    const again = () => sync();
    window.addEventListener('hof-gmail-sync', again); return () => window.removeEventListener('hof-gmail-sync', again);
  }, []);
  // Outbox: one email at a time, each claimed before it goes.
  const busy = React.useRef(new Set()), line = React.useRef(Promise.resolve());
  const activities = hub && hub.activities;
  // Looked at again every minute too: an email claimed and never answered (a reload mid-send) is tried again.
  const [minute, setMinute] = React.useState(0);
  React.useEffect(() => { if(!lead) return; const t = setInterval(() => setMinute(n => n + 1), 60000); return () => clearInterval(t); }, [lead]);
  React.useEffect(() => {
    if(!lead || DB.isStale()) return;
    const turn = (a) => `${a.id}:${a.deliveryTry || 0}`;   // a Retry is a turn of its own
    gmailPending(hub, accounts).filter(p => !busy.current.has(turn(p.a))).forEach(p => {
      const mine = turn(p.a);
      busy.current.add(mine);
      if(!p.box){ hub.update(p.object, p.recordId, p.a.id, {delivery:{state:'none', at:new Date().toISOString()}}); return setTimeout(() => busy.current.delete(mine), 5000); }
      hub.update(p.object, p.recordId, p.a.id, {delivery:{state:'sending', account:p.box.email, at:new Date().toISOString()}});
      line.current = line.current.then(async () => {
        let delivery;
        try { delivery = DB.isStale() ? null : await gmailDeliver(hubRef.current, p); } catch(e){ delivery = {state:'failed', error:'Could not send', account:p.box.email, at:new Date().toISOString()}; }
        if(delivery) hubRef.current.update(p.object, p.recordId, p.a.id, {delivery});
        // Gmail wouldn't send it: the rest of its sequence enrollment waits (Emails → Bounced — 2026-12-08).
        if(delivery && delivery.state === 'failed') holdAfterFailure(hubRef.current, p.object, p.recordId, {...p.a, delivery});
        setTimeout(() => busy.current.delete(mine), 5000);   // until the activity shows what came of it
      });
    });
  }, [lead, minute, activities && activities.contacts, activities && activities.deals, activities && activities.customers, accounts]);
  // Inbox: each connected mailbox, every minute.
  const boxes = accounts.map(a => `${a.owner}|${gmailKey(a.email)}`).join(',');
  React.useEffect(() => {
    if(!lead) return;
    let pulling = false;
    const pull = async () => {
      if(pulling || DB.isStale()) return;
      pulling = true;
      try { const seen = new Set();
        for(const box of gmailAccountsOf(hubRef.current.data)){ if(seen.has(gmailKey(box.email))) continue; seen.add(gmailKey(box.email)); await gmailPull(hubRef, box); } }
      catch(e){}
      pulling = false;
    };
    const first = setTimeout(pull, 3000), t = setInterval(pull, GMAIL_POLL_MS);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [lead, boxes]);
  return null;
}

/* ── What an email says of its delivery ── (under its content — emails.jsx EmailBody) */
function GmailDeliveryLine({a}){
  const hub = useRecordHub();
  const d = a && a.delivery;
  if(!d || !d.state) return null;
  const where = hub && hubFindActivity(hub, a.id);
  // Retry: sent again as it is — and the emails it held go too (activities.jsx resendFollowUps).
  const retry = where && (() => { hub.update(where.object, where.recordId, a.id, {delivery:null, deliveryTry:(a.deliveryTry || 0) + 1}); if(emailFailed(a)) resendFollowUps(hub, where.object, where.recordId, a, (a.to || [])[0]); });
  const quiet = {marginTop:8, fontSize:12, color:T.attioMuted, display:'flex', alignItems:'baseline', gap:8, flexWrap:'wrap'};
  const again = retry && <button type="button" onClick={retry} className={LINK_CLASS} style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:12, color:T.attioText}}>Retry</button>;
  if(d.state === 'sent') return <div style={quiet}>Delivered through {d.account}</div>;
  if(d.state === 'sending') return <div style={quiet}>Sending through {d.account}…</div>;
  if(d.state === 'none') return <div style={quiet}><span>Not delivered: no connected mailbox</span>{again}</div>;
  return <div style={quiet}><span style={{color:T.red}}>Not delivered: {emailFailReason(a)}</span>{again}</div>;
}

/* ── Settings ── */
// The setup steps, while the server has no OAuth client.
function GmailSetupModal({onCancel}){
  const step = {fontSize:13, color:T.attioText, lineHeight:1.5}, code = {fontFamily:'ui-monospace,SFMono-Regular,Menlo,monospace', fontSize:12, background:T.headerBg, borderRadius:4, padding:'1px 5px', whiteSpace:'nowrap'};
  return (
    <StModal title="Set Up Gmail" onCancel={onCancel} width={520}>
      <ol style={{margin:0, paddingLeft:18, display:'flex', flexDirection:'column', gap:8}}>
        <li style={step}>In Google Cloud Console, create a project and enable the <b>Gmail API</b>.</li>
        <li style={step}>OAuth consent screen: <b>Internal</b> — or Testing, with your address as a test user.</li>
        <li style={step}>Credentials → OAuth client ID → <b>Web application</b>, with the redirect URI<div style={{marginTop:4}}><span style={code}>{`${window.location.origin}/oauth/google/callback`}</span></div></li>
        <li style={step}>Save the client ID and secret as <span style={code}>data/google-oauth.json</span>, shaped as <span style={code}>google-oauth.example.json</span>.</li>
        <li style={step}>Choose Gmail again.</li>
      </ol>
    </StModal>
  );
}
// What real sending reaches: the records with an email address, by type, and the scheduled emails waiting.
function gmailReach(hub){
  const records = hubObjects().map(object => ({object, label:typePlural(object, HUB_NOUN[object] + 's'),
    count:((hub.records || {})[object] || []).filter(r => { const p = hubRecordPerson(hub, object, r.id); return GMAIL_ADDRESS.test(String(r.email || '').trim()) || !!(p && GMAIL_ADDRESS.test(String(p.email || '').trim())); }).length}));
  const scheduled = HUB_OBJECTS.reduce((n, o) => n + Object.values((hub.activities || {})[o] || {}).reduce((k, list) => k + (list || []).filter(a => a.type === 'email' && a.status === 'scheduled').length, 0), 0);
  return {records, scheduled};
}
function SendRealEmailsModal({account, onCancel, onConfirm}){
  const hub = useRecordHub();
  const reach = React.useMemo(() => hub ? gmailReach(hub) : {records:[], scheduled:0}, []);
  const num = (n) => n.toLocaleString('en-US'), row = {display:'flex', justifyContent:'space-between', gap:16, fontSize:13, color:T.attioText, padding:'7px 0', borderBottom:`1px solid ${T.border}`};
  return (
    <StModal title="Send Real Emails?" primary="Send Real Emails" danger onCancel={onCancel} onSubmit={onConfirm} width={460}>
      <div style={{fontSize:13, color:T.attioText, lineHeight:1.5}}>From now on, every email the CRM sends goes out through <b>{account.email}</b> to real inboxes.</div>
      <div>
        {reach.records.map(r => <div key={r.object} style={row}><span>{r.label} with an email address</span><span style={{fontWeight:600}}>{num(r.count)}</span></div>)}
        <div style={{...row, borderBottom:'none'}}><span>Scheduled emails waiting to go</span><span style={{fontWeight:600}}>{num(reach.scheduled)}</span></div>
      </div>
    </StModal>
  );
}

Object.assign(window, {useGmailLead, GMAIL_KIND, gmailAddressesOf, GMAIL, GmailHost, GmailDeliveryLine, GmailSetupModal, SendRealEmailsModal, gmailAccountsOf, gmailSynced, gmailResync, gmailPending, gmailMailboxFor, gmailReceive, gmailAddressIndex, gmailReach});
