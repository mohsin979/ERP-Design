/* HOF Pulse ERP — Google Calendar, for real, and the booking link (2026-11-30).

   Real only where a server connects calendars (`BOOKING.live`, as gmail.jsx `GMAIL.live` — store.jsx
   `DB.connections`); without one (the design copy) the calendar is mocked and the booking link runs
   in its design mode (below: bookingDesignLinkOf, Preview Page).

   `BOOKING` — the server's client (/api/calendar/…, /oauth/google/calendar/start, /api/booking/…).
     Tokens stay on the server.

   Google Calendar + Google Meet — ONE real Google connection for both (a consent of its own: the
     calendar scopes and Meet's read scope), the person's OWN (no company connection). Two places
     start it, the same
     sign-in (settings.jsx ConnectedAccountsPage): Settings → Tools → Calendar → Google Calendar and
     Settings → Tools → Meetings → Google Meet. The setup steps (CalendarSetupModal) while
     the server has no OAuth client. A connection shows as a row in BOTH of its owner's lists —
     Calendar {provider:'google'} and Meetings {provider:'meet'}, same address, real:true —
     following the server's list (gmail.jsx gmailSynced with CALENDAR_KIND and MEET_KIND);
     Disconnect on either ends the one connection (revoked at Google) and both rows go. A Google
     row from the old mock (no `real`) reads "Not linked to Google". Zoom, Teams and Outlook keep the
     mock. Whose calendar is used everywhere — a meeting's event, keeping it in step, the Meet
     record, the booking link: ONLY the person's own (`calendarOwner` on what the server made);
     without one, as there was no calendar.

   Booking Link — Settings → Tools → Booking Link (BookingLinkSettings): one link a person, one fixed
     meeting — 30 minutes on Google Meet, inside their weekly hours (Mon–Fri 09:00–18:00 to start
     with; each weekday on / off, from, to), at least 2 hours from now, at most 14 days ahead, a slot
     every 30 minutes. A switch turns it on; the link with Copy Link; the Heading and Title the
     public page shows; the hours through Cancel / Save. It needs their own Google Calendar (else it
     says so, with Connect Calendar): a slot is offered only when that calendar is free. The link,
     its hours and what was booked live on the server (it must answer while the CRM is closed); the
     page it opens is booking.html. The design copy keeps the link with the person's own settings,
     shows its address on the company's website, and Preview Page opens booking.html in a side panel
     with sample times.
     Two tabs (2026-11-30, a settings.jsx ToolsPage): Booking Link Settings (all of the above; Cancel
     / Save at the right of the tab row once the hours changed) and Booking Link History — every save
     kept in the person's own `personal[<user id>].history`: Created the booking link (its address),
     Switched on / off, Changed the available hours (before → after, a line per run of days —
     bookingHoursText); When, Change, Before, After, By.

   BookingHost (App mounts it beside GmailHost) —
     the calendar rows follow the server (as the app opens, back from Google's sign-in, after
       Disconnect), and the person's own link takes their name, time zone and the branch's brand as
       they are now;
     bookings: one tab per branch (a Web Lock, gmail.jsx useGmailLead) asks the server every half
       minute — and when the window is looked at again — for bookings not yet in the CRM. Each is
       added once (`bookingId`) as a scheduled meeting (Google Meet, its link, 30 min, the host as
       Organizer, `googleEventId`) on the record its booker's email reaches — Leads, Deals and
       Customers alike, by gmail.jsx's address index; several: the one last written to, else the
       first. Nobody with that address: a new record in the branch's first record type, with the
       booker's name and email, owned by the host — when the host may create one (their own
       permission is asked: usersTeams.jsx accessAs) —, Source "Booking Link" where the Source
       property has that option, else Manual. No invite email is added: Google sends the
       invitation. The host is told in their bell ("<name> booked a meeting with you on <when>" —
       kind `booking`; it opens the record on its Meetings).

   The whole meeting, on Google Meet (the same day) — for whoever's Google Calendar is connected:
     Schedule Meeting (activityCards.jsx NewScheduleMeeting) with Where: Google Meet — when the
       Organizer has a connected Google Calendar the meeting is a REAL event on their primary
       calendar (googleMeetingCreate): its Meet link, every attendee — the record's person, the
       users and addresses added — invited by Google, so the CRM's own "Meeting invite" email isn't
       added. The meeting keeps `googleEventId`, `link`, `meetCode`, `calendarAccount`,
       `calendarOwner` (the organizer's user id) and `googleSynced` (what Google was last told).
       No calendar for the Organizer (or Google refused): the meeting is as it always was, invite
       email and all, and says so under its details (`googleNote` — GoogleMeetingNote). Zoom, Other
       and In-Person are untouched.
     Kept in step (BookingHost, the lead tab): a meeting whose time, length, title or description
       no longer match `googleSynced` — Reschedule, an edit, from anywhere — is patched at Google
       (attendees told); Delete Meeting deletes the event (recordHub.jsx removeActivity →
       googleMeetingDeleted). Meetings from the booking link are kept in step the same way.
       What is changed in Google Calendar itself is not read back.
     After the meeting: for a meeting with a Meet code whose end has passed, the lead tab asks
       Google Meet's own API a few times over the following hours (MEET_ASK_AFTER_MIN, then gives
       up quietly) for who was in it and for how long (`attendance:[{name, minutes}]`), the
       recording (`recordingUrl`) and the transcript — written into the meeting's Transcript
       (`transcriptSource:'meet'`; one a person added by hand is never replaced), `meetSyncedAt`.
       The meeting's detail shows Attendance and Recording; nothing found, nothing shown. */

const BOOKING_POLL_MS = 30000;
const GOOGLE_MEET = 'Google Meet';
// When Google Meet is asked about a meeting: so many minutes after its end, one try each (recordings and transcripts take a while); then no more.
const MEET_ASK_AFTER_MIN = [3, 10, 25, 60, 120, 240];
const MEET_POLL_MS = 120000, MEET_TOO_OLD_MS = 24 * 3600000;
const BOOKING_WEEKDAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const bookingDefaultHours = () => Object.fromEntries(BOOKING_WEEKDAYS.map(([d]) => [d, {on:d !== 'sat' && d !== 'sun', from:'09:00', to:'18:00'}]));
// A real calendar as a row of the person's calendars (gmail.jsx gmailSynced).
const CALENDAR_KIND = {key:'calendars', provider:'google', extra:{}};
// …and the same connection as a row of the Meetings list (Google Meet).
const MEET_KIND = {key:'meetings', provider:'meet', extra:{}};
const CALENDAR_RETURN_KEY = 'hof-erp-calendar-return';   // where the person was when they left for Google's sign-in

/* ── The server's client ── */
const BOOKING = (() => {
  const live = GMAIL.live;
  // → the server's JSON; {available:false} where there's no such server behind the page (or it wasn't restarted since this was added).
  const call = async (method, url, body) => {
    if(!live) return {available:false};
    try {
      const r = await fetch(url, {method, ...(body ? {headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {})});
      if(!/json/.test(r.headers.get('Content-Type') || '')) return {available:false, error: r.status === 404 ? 'restart' : `The server answered ${r.status}`};
      const out = await r.json();
      // The server from before the calendar was added answers its own "Not found" here.
      return r.status === 404 ? {available:false, error:'restart'} : out;
    } catch(e){ return {available:false, error:'Could not reach the server'}; }
  };
  const me = () => ({owner:mySettingsId(), branch:ACTIVE_CRM.id});
  return {
    live,
    calendarStatus:() => call('GET', '/api/calendar/status'),
    /* Google's sign-in, in this tab — `owner`: the person's user id; `where`: {list:'calendars' |
       'meetings'}, the Settings page the CRM opens again on (BookingHost reads ?calendar=…). What's unsaved
       is saved first. */
    connectCalendar:(owner, where) => {
      try { window.localStorage.setItem(CALENDAR_RETURN_KEY, JSON.stringify({...(where || {list:'calendars'}), at:Date.now()})); } catch(e){}
      if(appStoreTimer) writeAppStore();
      saveOrgRegistry({openCrm:true}); DB.flush();
      window.location.href = `/oauth/google/calendar/start?${new URLSearchParams({owner:owner || mySettingsId(), branch:ACTIVE_CRM.id, return:window.location.pathname})}`;
    },
    disconnectCalendar:(owner) => call('POST', '/api/calendar/disconnect', {owner:owner || mySettingsId(), branch:ACTIVE_CRM.id}),
    config:() => call('GET', `/api/booking/config?${new URLSearchParams({branch:ACTIVE_CRM.id})}`),
    save:(patch) => call('POST', '/api/booking/config', {...me(), ...patch}),
    fresh:() => call('GET', `/api/booking/new?${new URLSearchParams({branch:ACTIVE_CRM.id})}`),
    imported:(ids) => call('POST', '/api/booking/imported', {ids}),
    // A CRM meeting on its Organizer's Google Calendar (`owner`: their user id), and what Google Meet knows of it afterwards.
    createEvent:(owner, event) => call('POST', '/api/calendar/event', {owner, branch:ACTIVE_CRM.id, ...event}),
    updateEvent:(owner, eventId, patch) => call('POST', '/api/calendar/event/update', {owner, branch:ACTIVE_CRM.id, eventId, ...patch}),
    deleteEvent:(owner, eventId) => call('POST', '/api/calendar/event/delete', {owner, branch:ACTIVE_CRM.id, eventId}),
    meetRecord:(owner, code, start) => call('GET', `/api/meet/record?${new URLSearchParams({owner, branch:ACTIVE_CRM.id, code, start:String(start)})}`),
    tunnel:() => call('GET', '/api/tunnel/status'),
    startSharing:() => call('POST', '/api/tunnel/start', {}),
    stopSharing:() => call('POST', '/api/tunnel/stop', {}),
  };
})();
const calendarResync = () => window.dispatchEvent(new Event('hof-calendar-sync'));
// A person's really connected Google Calendar (a row of their calendars), or null.
const googleRowOf = (data, owner) => (owner && owner !== 'company' ? personalSettingsOf(data, owner).calendars || [] : []).find(r => r.real && r.provider === 'google') || null;
// The calendar a person's meetings and booking link use — their own only (2026-11-30) → {…row, owner} or null.
const googleCalendarFor = (data, userId) => { const own = googleRowOf(data, userId); return own ? {...own, owner:userId} : null; };
const myGoogleCalendar = (data) => googleCalendarFor(data, mySettingsId());

/* ── A CRM meeting on Google ── (see the header) */
// The calendar a user's meetings go on (their own), or null.
const googleCalendarOf = (data, userId) => userId ? googleCalendarFor(data, userId) : null;
// What Google holds of a meeting: when, how long, its title and description.
const googleSig = (a) => ({at:new Date(a.scheduledFor || a.at).getTime(), durationMin:Number(a.durationMin) || 30, title:a.title || '', description:a.description || ''});
const meetCodeOf = (link) => { const m = /meet\.google\.com\/([a-z0-9]{3,4}(?:-[a-z0-9]{3,4}){2})/i.exec(String(link || '')); return m ? m[1].toLowerCase() : ''; };
/* A meeting being scheduled → what to keep on it: null where there's no server to ask (as ever);
   {onGoogle:true, patch} — the event was made; {onGoogle:false, patch:{googleNote…}} — it wasn't
   (no calendar, or Google refused): the meeting is then as it always was, and says why. `record`:
   the record it's on (its person is invited — activityCards.jsx meetingInviteEmails). */
async function googleMeetingCreate(data, record, a){
  if(!BOOKING.live || a.platform !== GOOGLE_MEET) return null;
  const users = (data && data.users) || [], organizer = users.find(u => u.name === (a.organizer || a.by));
  const cal = organizer && googleCalendarOf(data, organizer.id);
  if(!cal) return {onGoogle:false, patch:{googleNote:'no-calendar'}};
  const nameOf = (email) => { const k = String(email).toLowerCase(); if(k === String((record || {}).email || '').trim().toLowerCase()) return (record || {}).name || '';
    return (users.find(u => String(u.email || '').toLowerCase() === k) || {}).name || ''; };
  const sig = googleSig(a);
  const res = await BOOKING.createEvent(organizer.id, {title:sig.title, description:sig.description, start:sig.at, durationMin:sig.durationMin, timeZone:bookingZone(),
    attendees:meetingInviteEmails(data, record, a).map(email => ({email, name:nameOf(email)}))});
  if(res && res.eventId) return {onGoogle:true, patch:{googleEventId:res.eventId, ...(res.link ? {link:res.link} : {}), meetCode:res.code || meetCodeOf(res.link),
    calendarAccount:res.account || cal.email, calendarOwner:res.calendarOwner || cal.owner, googleSynced:sig}};
  if(!res || res.available === false) return null;   // the server doesn't know calendars yet: as ever
  return {onGoogle:false, patch:{googleNote: res.connected === false ? 'no-calendar' : 'failed', ...(res.error ? {googleError:String(res.error).slice(0, 200)} : {})}};
}
// Delete Meeting: its event leaves the Organizer's calendar too (attendees are told by Google).
function googleMeetingDeleted(a){
  if(BOOKING.live && a && a.type === 'meeting' && a.googleEventId && a.calendarOwner && !a.googleGone) BOOKING.deleteEvent(a.calendarOwner, a.googleEventId);
}
// Every meeting that is a Google Calendar event, with where it is: [{object, recordId, act}].
const googleMeetings = (hub) => HUB_OBJECTS.flatMap(object => Object.entries((hub && (hub.activities || {})[object]) || {}).flatMap(([recordId, list]) =>
  (list || []).filter(a => a.type === 'meeting' && a.googleEventId && a.calendarOwner).map(act => ({object, recordId, act}))));
// Those whose time, length, title or description changed since Google was last told: [{object, recordId, act, sig}].
function googleMeetingsChanged(hub){
  return googleMeetings(hub).filter(x => x.act.googleSynced && !x.act.googleGone && x.act.status !== 'cancelled')
    .map(x => ({...x, sig:googleSig(x.act)})).filter(x => JSON.stringify(x.sig) !== JSON.stringify(googleSig({...x.act.googleSynced, scheduledFor:x.act.googleSynced.at})));
}
const meetStamp = (seconds) => { const s = Math.max(0, Math.round(seconds)), p = (n) => String(n).padStart(2, '0'), h = Math.floor(s / 3600);
  return h ? `${h}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${p(Math.floor(s / 60))}:${p(s % 60)}`; };
// Google Meet's transcript as the meeting's Transcript text ("00:42 Name: what was said" — activityCards.jsx parseTranscript).
const meetTranscriptText = (lines) => (lines || []).map(l => `${meetStamp(l.at)} ${l.speaker ? `${String(l.speaker).replace(/:/g, '').slice(0, 40)}: ` : ''}${String(l.text || '').replace(/\s+/g, ' ')}`).join('\n');
// The meetings to ask Google Meet about now: over, with a Meet code, tries left, their next try due.
function meetingsToAskAbout(hub, now){
  return googleMeetings(hub).filter(({act:a}) => { if(!a.meetCode || a.meetDone || a.logged || a.status !== 'scheduled') return false;
    const end = new Date(a.scheduledFor || a.at).getTime() + (Number(a.durationMin) || 30) * 60000, n = a.meetTries || 0;
    return n < MEET_ASK_AFTER_MIN.length && now >= end + MEET_ASK_AFTER_MIN[n] * 60000 && now - end < MEET_TOO_OLD_MS + MEET_ASK_AFTER_MIN[MEET_ASK_AFTER_MIN.length - 1] * 60000; });
}
/* One meeting asked about → the patch to keep on it (null: the server couldn't be asked — not a try). */
async function meetingAfter(a){
  const res = await BOOKING.meetRecord(a.calendarOwner, a.meetCode, new Date(a.scheduledFor || a.at).getTime());
  if(!res || res.available === false || res.configured === false) return null;
  const tries = (a.meetTries || 0) + 1, last = tries >= MEET_ASK_AFTER_MIN.length;
  // Google won't say (the Meet permission wasn't given, or its API is off): no more asking.
  if(res.error) return {meetTries:tries, ...(res.status === 403 || res.status === 401 || last ? {meetDone:true} : {})};
  if(!res.found) return {meetTries:tries, ...(last ? {meetDone:true} : {})};
  const text = meetTranscriptText(res.transcript), mayWrite = !String(a.transcript || '').trim() || a.transcriptSource === 'meet';
  const patch = {meetTries:tries, meetSyncedAt:new Date().toISOString(),
    ...((res.attendance || []).length ? {attendance:res.attendance.map(x => ({name:String(x.name || 'Guest'), minutes:Number(x.minutes) || 0}))} : {}),
    ...(res.recordingUrl ? {recordingUrl:res.recordingUrl} : {}),
    ...(text && mayWrite ? {transcript:text, transcriptSource:'meet'} : {})};
  const have = {...a, ...patch};
  return {...patch, ...(last || (res.ended && have.recordingUrl && String(have.transcript || '').trim()) ? {meetDone:true} : {})};
}
// Under a meeting's details: why it isn't on Google Calendar (a meeting scheduled on Google Meet whose event wasn't made).
function GoogleMeetingNote({a}){
  if(!a || !a.googleNote || a.googleEventId) return null;
  const who = a.organizer || a.by || 'The organizer';
  return <div style={{marginTop:12, fontSize:12, color:T.attioMuted, lineHeight:1.5}}>Not on Google Calendar: {a.googleNote === 'no-calendar' ? `${who} hasn’t connected a calendar` : (a.googleError || 'Google did not take it')}</div>;
}
const attendanceText = (list) => (list || []).map(x => `${x.name} · ${x.minutes} min`).join('\n');

/* ── What the link says of its person ── their name, their time zone, the branch's company and logo
   (the brand's own, else the product's mark — as an email's letterhead, emails.jsx). The logo goes
   to the server as a data: picture: the public page loads nothing from the CRM. */
async function bookingLogoUrl(){
  const b = orgBrand(), src = b.logo || `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvgString('main', 34, '#1D1D1F'))}`;
  if(/^data:image\//.test(src)) return src.length <= 380000 ? src : '';
  try {
    const blob = await (await fetch(src)).blob();
    if(!/^image\/(png|jpeg|gif|webp|svg\+xml)$/.test(blob.type) || blob.size > 280000) return '';
    return await new Promise(done => { const r = new FileReader(); r.onload = () => done(String(r.result || '')); r.onerror = () => done(''); r.readAsDataURL(blob); });
  } catch(e){ return ''; }
}
const bookingCompany = () => { const b = orgBrand(); return String((b.letterhead && b.letterhead.companyName) || b.name || '').trim(); };
/* The booking link's (and its events') time zone: the branch's own, Settings → General → Region
   (Mohsin 2026-11-30), not the person's pick in the profile menu —
   the hours are the business's. */
const bookingZone = () => DEFAULT_TIME_ZONE || LOCAL_TZ;
const bookingProfile = async () => ({hostName:(accessUser() || {}).name || CURRENT_USER.name, company:bookingCompany(), timeZone:bookingZone(), logo:await bookingLogoUrl()});

/* ── A booking into the CRM ── (see the header) */
const bookingHas = (hub, id) => HUB_OBJECTS.some(o => Object.values((hub.activities || {})[o] || {}).some(list => (list || []).some(a => a.type === 'meeting' && a.bookingId === id)));
// Of the records an address reaches, the one last written to, else the first (gmail.jsx gmailReceive's rule, without a conversation to follow).
function bookingTarget(hub, matches, email){
  if(!matches.length) return null;
  const latestTo = (t) => Math.max(0, ...((((hub.activities || {})[t.object] || {})[t.id]) || [])
    .filter(x => x.type === 'email' && x.direction === 'sent' && (x.to || []).some(y => String(y || '').trim().toLowerCase() === email)).map(x => new Date(x.at).getTime()));
  return [...matches].sort((a, b) => latestTo(b) - latestTo(a))[0];
}
const bookingSource = (data, object) => { const p = objectProperties(data, object).find(x => x.key === 'source'); return p && (p.options || []).includes('Booking Link') ? 'Booking Link' : 'Manual'; };
const bookingWhen = (ms, tz) => { try { return new Date(ms).toLocaleString('en-US', {...(tz ? {timeZone:tz} : {}), weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}); } catch(e){ return fmtActStamp(new Date(ms)); } };
/* One booking → its meeting on a record, and the host's notification. `made`: address → the record
   made for it a moment ago (two bookings by one new person in the same pull make one record). */
function bookingImport(hub, ctx, b, made, tz){
  const host = (hub.data.users || []).find(u => u.id === b.owner) || null, hostName = host ? host.name : '';
  const email = String(b.email || '').trim().toLowerCase();
  let target = made.get(email) || bookingTarget(hub, gmailAddressIndex(hub).get(email) || [], email);
  if(!target){
    // Nobody with this address: a new record of the branch's first type, the host's — when they may create one.
    const object = hubObjects()[0];
    if(object && host && host.status !== 'Deactivated' && accessAs(host, () => recordCreateCan(object))){
      const id = hub.createRecord(object, {name:b.name, email:b.email}, {owner:host.id, source:bookingSource(hub.data, object)});
      if(id != null){ target = {object, id}; made.set(email, target); }
    }
  }
  const when = new Date(b.start), durationMin = Math.max(1, Math.round((b.end - b.start) / 60000)) || 30;
  if(target){
    // The record's person is an attendee as on every meeting; a booker reached through another address of the record is added by theirs.
    const person = hubRecordPerson(hub, target.object, target.id), extra = person && String(person.email || '').trim().toLowerCase() !== email ? [{kind:'external', email:b.email}] : [];
    hub.add(target.object, target.id, {type:'meeting', logged:false, status:'scheduled', at:when, scheduledFor:when, title:`Meeting: ${b.name} and ${hostName || 'us'}`,
      platform:'Google Meet', ...(b.meetLink ? {link:b.meetLink} : {}), durationMin, description:b.note || '', organizer:hostName, source:'team', by:hostName, attendees:extra,
      bookingId:b.id, googleEventId:b.eventId || null, booker:{name:b.name, email:b.email},
      // …kept in step with Google and read back after it, as a meeting scheduled in the CRM is.
      ...(b.eventId ? {calendarOwner:b.calendarOwner || b.owner, calendarAccount:b.account || '', meetCode:meetCodeOf(b.meetLink),
        googleSynced:{at:when.getTime(), durationMin, title:`Meeting: ${b.name} and ${hostName || 'us'}`, description:b.note || ''}} : {})});
  }
  if(host && ctx && ctx.api.addNotifications) ctx.api.addNotifications([{userId:host.id, kind:'booking', object:'direct', dealId:null, dealName:b.name, by:b.name, channels:{inApp:true},
    ...(target ? {recordId:target.object === 'contacts' ? String(target.id) : target.id, tab:'meetings'} : {}), text:`${b.name} booked a meeting with you on ${bookingWhen(b.start, tz)}`}]);
}

/* ── The host ── */
const CALENDAR_RETURN_ERRORS = {state:'the sign-in took too long, or was started elsewhere', denied:'access was not given', exchange:'Google did not accept the sign-in',
  refresh:'Google gave no lasting access: try again', scope:'both calendar permissions are needed', address:'the calendar’s address could not be read'};
function BookingHost(){
  const hub = useRecordHub(), ctx = useWorkflowEngineCtx();
  const live = React.useRef({hub, ctx}); live.current = {hub, ctx};
  const [ready, setReady] = React.useState(false);   // the server has the booking endpoints
  // The calendar rows follow the server's list; the person's own link, who they are now.
  React.useEffect(() => {
    if(!BOOKING.live || !hub) return;
    // `then` given: back from the person's own sign-in — what it adds is theirs in their Tools history (gmail.jsx gmailSynced).
    const sync = (then) => BOOKING.calendarStatus().then(s => {
      if(!s || s.available === false) return then && then(null);
      setReady(true);
      if(!s.configured || !Array.isArray(s.accounts) || DB.isStale()) return then && then(null);
      const mine = s.accounts.filter(a => a.branch === ACTIVE_CRM.id), by = then ? mySettingsId() : null;
      // One connection, a row in both lists: Calendar (Google Calendar) and Meetings (Google Meet).
      live.current.hub.setData(d => gmailSynced(gmailSynced(d, mine, CALENDAR_KIND, by), mine, MEET_KIND, by));
      if(then) then(mine);
    });
    const q = new URLSearchParams(window.location.search), mark = q.get('calendar');
    if(!mark) sync();
    else {
      // Back from Google: the address bar as it was, the page they were on open again, and what came of it.
      const reason = q.get('reason');
      try { window.history.replaceState(null, '', window.location.pathname + window.location.hash); } catch(e){}
      let back = null; try { back = JSON.parse(window.localStorage.getItem(CALENDAR_RETURN_KEY) || 'null'); window.localStorage.removeItem(CALENDAR_RETURN_KEY); } catch(e){}
      const list = back && back.list === 'meetings' ? 'meetings' : 'calendar';
      setTimeout(() => openSettingsPage(`settings.${list}`), 0);
      const say = (m) => live.current.hub.toast && live.current.hub.toast(m);
      const whose = mySettingsId();
      if(mark === 'connected') sync((all) => { const it = (all || []).find(a => a.owner === whose); say(it ? `Google connected · ${it.email}` : 'Google connected'); });
      else { sync(); say(`Google Calendar not connected: ${CALENDAR_RETURN_ERRORS[reason] || 'try again'}`); }
    }
    BOOKING.config().then(async c => { const mine = c && Array.isArray(c.links) && c.links.find(l => l.owner === mySettingsId());
      if(mine && !DB.isStale()) BOOKING.save(await bookingProfile()); });
    const again = () => sync();
    window.addEventListener('hof-calendar-sync', again); return () => window.removeEventListener('hof-calendar-sync', again);
  }, []);
  // Bookings: taken in by one tab of the branch.
  const lead = useGmailLead(BOOKING.live && ready, 'booking');
  React.useEffect(() => {
    if(!lead) return;
    let pulling = false, soon = null;
    const made = new Map();
    const pull = async () => {
      if(pulling || DB.isStale()) return;
      pulling = true;
      try {
        const res = await BOOKING.fresh(), list = (res && Array.isArray(res.bookings) && res.bookings) || [];
        if(list.length && !DB.isStale()){
          const {hub, ctx} = live.current;
          // One already on a record (added a moment ago, by this tab or the one before it) is done; the rest are added now and confirmed on the next look.
          const done = list.filter(b => bookingHas(hub, b.id)), todo = list.filter(b => !done.includes(b));
          if(todo.length){
            const cfg = await BOOKING.config(), zones = new Map(((cfg && cfg.links) || []).map(l => [l.slug, l.timeZone]));
            todo.forEach(b => bookingImport(hub, ctx, b, made, zones.get(b.slug)));
            clearTimeout(soon); soon = setTimeout(pull, 4000);
          }
          if(done.length) await BOOKING.imported(done.map(b => b.id));
        }
      } catch(e){ console.warn('HOF ERP: a booking could not be taken in', e); }
      pulling = false;
    };
    const first = setTimeout(pull, 2500), t = setInterval(pull, BOOKING_POLL_MS);
    const seen = () => { if(!document.hidden) pull(); };
    window.addEventListener('focus', seen); document.addEventListener('visibilitychange', seen);
    return () => { clearTimeout(first); clearTimeout(soon); clearInterval(t); window.removeEventListener('focus', seen); document.removeEventListener('visibilitychange', seen); };
  }, [lead]);
  /* Google kept in step: a meeting it holds whose time, length, title or description changed is
     patched there, once per change (a change Google refuses is tried again when the app next opens). */
  const told = React.useRef(new Set());
  const acts = hub && hub.activities;
  React.useEffect(() => {
    if(!lead || DB.isStale() || !hub) return;
    googleMeetingsChanged(hub).forEach(({object, recordId, act, sig}) => {
      const key = `${act.id}:${JSON.stringify(sig)}`;
      if(told.current.has(key)) return;
      told.current.add(key);
      BOOKING.updateEvent(act.calendarOwner, act.googleEventId, {title:sig.title, description:sig.description, start:sig.at, durationMin:sig.durationMin, timeZone:bookingZone()}).then(res => {
        if(res && res.ok && !DB.isStale()) live.current.hub.update(object, recordId, act.id, {googleSynced:sig, ...(res.gone ? {googleGone:true} : {})});
      });
    });
  }, [lead, acts && acts.contacts, acts && acts.deals, acts && acts.customers]);
  // After a meeting: what Google Meet knows of it, asked a few times, one meeting at a time.
  React.useEffect(() => {
    if(!lead) return;
    let asking = false;
    const ask = async () => {
      if(asking || DB.isStale()) return;
      asking = true;
      try {
        for(const {object, recordId, act} of meetingsToAskAbout(live.current.hub, Date.now()).slice(0, 10)){
          const patch = await meetingAfter(act);
          if(patch && !DB.isStale()) live.current.hub.update(object, recordId, act.id, patch);
        }
      } catch(e){ console.warn('HOF ERP: Google Meet could not be asked', e); }
      asking = false;
    };
    const first = setTimeout(ask, 8000), t = setInterval(ask, MEET_POLL_MS);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [lead]);
  return null;
}

/* ── Settings ── */
// The setup steps, while the server has no OAuth client.
function CalendarSetupModal({onCancel}){
  const step = {fontSize:13, color:T.attioText, lineHeight:1.5}, code = {fontFamily:'ui-monospace,SFMono-Regular,Menlo,monospace', fontSize:12, background:T.headerBg, borderRadius:4, padding:'1px 5px', whiteSpace:'nowrap'};
  return (
    <StModal title="Set Up Google Calendar" onCancel={onCancel} width={520}>
      <ol style={{margin:0, paddingLeft:18, display:'flex', flexDirection:'column', gap:8}}>
        <li style={step}>In Google Cloud Console, enable the <b>Google Calendar API</b> in your project.</li>
        <li style={step}>OAuth consent screen: <b>Internal</b> — or Testing, with your address as a test user.</li>
        <li style={step}>Credentials → OAuth client ID → <b>Web application</b>, with the redirect URI<div style={{marginTop:4}}><span style={code}>{`${window.location.origin}/oauth/google/callback`}</span></div></li>
        <li style={step}>Save the client ID and secret as <span style={code}>data/google-oauth.json</span>, shaped as <span style={code}>google-oauth.example.json</span>.</li>
        <li style={step}>Choose Google Calendar again.</li>
      </ol>
    </StModal>
  );
}

// A weekday's From / To: every half hour (To may be the day's end).
const bookingTimes = (from, to) => { const out = []; for(let m = from; m <= to; m += 30){ const v = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; out.push({value:v, label:timeLabel(v === '24:00' ? '00:00' : v)}); } return out; };
const BOOKING_FROM_TIMES = bookingTimes(0, 23 * 60 + 30), BOOKING_TO_TIMES = bookingTimes(30, 24 * 60);
const bookingMinutes = (v) => { const [h, m] = String(v).split(':').map(Number); return h * 60 + m; };
const bookingHoursValid = (hours) => BOOKING_WEEKDAYS.every(([d]) => !hours[d].on || bookingMinutes(hours[d].to) - bookingMinutes(hours[d].from) >= 30);

function BookingHoursEditor({hours, onChange}){
  const set = (d, patch) => onChange({...hours, [d]:{...hours[d], ...patch}});
  return (
    <div style={{display:'flex', flexDirection:'column'}}>
      {BOOKING_WEEKDAYS.map(([d, name]) => { const h = hours[d], bad = h.on && bookingMinutes(h.to) - bookingMinutes(h.from) < 30;
        return (
          <div key={d} style={{display:'flex', alignItems:'center', gap:12, height:44, borderBottom:`1px solid ${T.attioLine || T.border}`}}>
            <label style={{display:'flex', alignItems:'center', gap:10, width:140, flexShrink:0, cursor:'pointer', fontSize:13, color:T.attioText}}>
              <RowCheckbox checked={h.on} onChange={(on)=>set(d, {on})}/><span onClick={()=>set(d, {on:!h.on})}>{name}</span>
            </label>
            {h.on ? <>
                <div style={{width:124}}><StSelect value={h.from} options={BOOKING_FROM_TIMES} onChange={(v)=>set(d, {from:v})} ariaLabel={`${name} from`}/></div>
                <span style={{fontSize:13, color:T.attioMuted}}>to</span>
                <div style={{width:124}}><StSelect value={h.to} options={BOOKING_TO_TIMES} onChange={(v)=>set(d, {to:v})} ariaLabel={`${name} to`}/></div>
                {bad && <span style={{fontSize:12.5, color:T.red}}>Ends before it starts</span>}
              </> : <span style={{fontSize:13, color:T.attioMuted}}>Unavailable</span>}
          </div>
        ); })}
    </div>
  );
}

// The weekly hours as the history says them — a line for each run of days with the same hours ("Mon–Fri 9:00 AM–6:00 PM").
const bookingTimeText = (v) => timeLabel(v === '24:00' ? '00:00' : v);
function bookingHoursText(hours){
  const h = hours || bookingDefaultHours(), runs = [];
  BOOKING_WEEKDAYS.forEach(([d, name], i) => { const x = h[d] || {}; if(!x.on) return;
    const t = `${bookingTimeText(x.from)}–${bookingTimeText(x.to)}`, last = runs[runs.length - 1];
    if(last && last.t === t && last.end === i - 1){ last.end = i; last.to = name; } else runs.push({t, from:name, to:name, end:i}); });
  return runs.length ? runs.map(r => `${r.from.slice(0, 3)}${r.to !== r.from ? `–${r.to.slice(0, 3)}` : ''} ${r.t}`) : ['Unavailable'];
}
// Where a link opens: the server's public address for it.
const bookingUrlOf = (st, link) => { if(!link) return ''; const cloud = st.cloud && st.cloud.url ? st.cloud : null, sharing = !cloud && !!(st.tunnel && st.tunnel.running && st.tunnel.url);
  return `${cloud ? cloud.url : sharing ? st.tunnel.url : `http://localhost:${st.port}`}/book/${link.slug}`; };
const BOOKING_TABS = [{id:'settings', label:'Booking Link Settings'}, {id:'history', label:'Booking Link History'}];
/* ── The design copy (2026-12-01) ── where no server connects real calendars (BOOKING.live false —
   the hosted copy, a fresh checkout), the booking link is its design: the link kept with the person's
   own settings (`personal[<id>].bookingLink` — slug, enabled, hours, heading, title), its address on
   the company's website, and Preview Page shows the public page (booking.html with BOOKING_DEMO:
   sample times from the hours; a booking only says it's booked). */
const bookingDesignLinkOf = (data) => personalSettingsOf(data, mySettingsId()).bookingLink || null;
const bookingDesignSlug = () => (Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10)).slice(0, 16);
const bookingDesignUrl = (link) => { if(!link) return '';
  const site = String((orgBrand().letterhead || {}).website || 'https://hof-global.com').trim().replace(/\/+$/, '');
  return `${/^https?:\/\//.test(site) ? site : `https://${site}`}/book/${link.slug}`; };
function BookingPagePreview({link, onClose}){
  const [doc, setDoc] = React.useState(null);
  React.useEffect(() => { let gone = false;
    (async () => {
      try {
        const html = await (await fetch('booking.html')).text(), logo = await bookingLogoUrl();
        const demo = {host:(accessUser() || {}).name || CURRENT_USER.name, company:bookingCompany(), logo, heading:(link && link.heading) || '', title:(link && link.title) || '',
          timeZone:bookingZone(), durationMin:30, days:14, hours:(link && link.hours) || bookingDefaultHours()};
        const inject = `<script>window.BOOKING_DEMO = ${JSON.stringify(demo).replace(/</g, '\\u003c')};</script>`;
        if(!gone) setDoc(/<script nonce="__NONCE__">/.test(html) ? html.replace('<script nonce="__NONCE__">', `${inject}<script nonce="__NONCE__">`) : '');
      } catch(e){ if(!gone) setDoc(''); }
    })();
    return () => { gone = true; }; }, []);
  return (
    <PageSidePanel width={PANEL_DOC} title="Booking Page" onClose={onClose}>
      {doc == null ? <div style={{padding:24}}><SkeletonLines lines={6}/></div>
        : doc ? <iframe className="hof-fade-in-slow" title="Booking page" srcDoc={doc} sandbox="allow-scripts allow-forms" style={{flex:1, width:'100%', border:'none'}}/>
        : <div style={{padding:24, fontSize:13, color:T.attioMuted}}>The booking page couldn’t be opened.</div>}
    </PageSidePanel>
  );
}

function BookingLinkSettings({data, setData}){
  const hub = useRecordHub();
  const [st, setSt] = React.useState(null);   // null: loading · {off:'hosted' | 'restart'} · {link, port, tunnel}
  const [hours, setHours] = React.useState(null);     // the hours as edited (null: as saved)
  const [words, setWords] = React.useState(null);     // {heading, title} as edited (null: as saved)
  const [busy, setBusy] = React.useState(null);       // 'switch' | 'hours' | 'share'
  const [preview, setPreview] = React.useState(false); // the design copy's Preview Page
  const [copiedLink, flagCopied] = useBriefFlag();   // Copy Link shows a check for 1.2 s (motion, 2026-12-04)
  // A Settings → Tools page (settings.jsx useToolsPage): Booking Link Settings | Booking Link History.
  const [tab, frame] = useToolsPage(BOOKING_TABS);
  const calendar = myGoogleCalendar(data);
  const say = (m) => hub && hub.toast && hub.toast(m);
  const load = React.useCallback(async () => {
    if(!BOOKING.live) return setSt({design:true});   // the design copy (see bookingDesignLinkOf)
    const [cfg, tunnel] = await Promise.all([BOOKING.config(), BOOKING.tunnel()]);
    if(!cfg || cfg.available === false || !Array.isArray(cfg.links)) return setSt({off:'restart'});
    setSt({link:cfg.links.find(l => l.owner === mySettingsId()) || null, port:cfg.publicPort, tunnel:tunnel && tunnel.available !== false ? tunnel : {available:false}, cloud:cfg.cloud || null});
  }, []);
  React.useEffect(() => { load(); }, []);
  // The tab row, Cancel / Save at its right on Booking Link Settings; Booking Link History whatever state the link is in.
  const head = (actions, children) => frame(tab === 'settings' && actions, tab === 'history' ? <ToolHistoryTable data={data} page="booking" columns="values"/> : children);
  const quiet = {fontSize:13, color:T.attioMuted, lineHeight:1.5};
  const textAction = (label, onClick) => <button type="button" className={LINK_CLASS} onClick={onClick} style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:13, color:T.attioText}}>{label}</button>;
  if(!st) return head(null, <SkeletonLines lines={4} style={{maxWidth:420}}/>);
  if(st.off) return head(null, <div style={quiet}>{st.off === 'hosted' ? 'A booking link needs hof/one ERP running on its own server.' : 'Restart the hof/one ERP server to use the booking link.'}</div>);
  const cal = st.design ? {email:(accessUser() || {}).email || CURRENT_USER.email} : calendar;
  if(!cal) return head(null, <div style={{display:'flex', flexDirection:'column', gap:8, alignItems:'flex-start'}}>
    <div style={quiet}>Your booking link needs a Google Calendar.</div>{textAction('Connect Calendar', ()=>openSettingsPage('settings.calendar'))}</div>);
  const link = st.design ? bookingDesignLinkOf(data) : st.link, on = !!(link && link.enabled), saved = (link && link.hours) || bookingDefaultHours(), draft = hours || saved;
  // The page's own words (2026-11-30): its Heading and the Title line under it; empty, the page shows the name.
  const savedWords = {heading:(link && link.heading) || '', title:(link && link.title) || ''}, wordsDraft = words || savedWords;
  const wordsDirty = wordsDraft.heading.trim() !== savedWords.heading || wordsDraft.title.trim() !== savedWords.title;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved) || wordsDirty, valid = bookingHoursValid(draft);
  const save = async (patch, what) => {
    setBusy(what);
    const res = st.design ? {link:{...(link || {slug:bookingDesignSlug(), hours:bookingDefaultHours(), enabled:false}), ...patch}}
      : await BOOKING.save({...(await bookingProfile()), ...patch});
    setBusy(null);
    if(!res || !res.link) return say((res && res.error) || 'Could not save the booking link');
    // Kept in the person's own Tools history: created, switched on / off, the hours before → after.
    const was = link, now = res.link, entries = [];
    const onOff = (v) => v ? 'On' : 'Off';
    if(!was) entries.push({change:'Created the booking link', before:'—', after: st.design ? bookingDesignUrl(now) : bookingUrlOf({...st, ...('cloud' in res ? {cloud:res.cloud || null} : {})}, now)});
    if('enabled' in patch && !!patch.enabled !== !!(was && was.enabled)) entries.push({change:`Switched ${patch.enabled ? 'on' : 'off'} the booking link`, before:onOff(was && was.enabled), after:onOff(patch.enabled)});
    if(patch.hours){ const b = bookingHoursText((was && was.hours) || bookingDefaultHours()), a = bookingHoursText(now.hours || patch.hours);
      if(JSON.stringify(b) !== JSON.stringify(a)) entries.push({change:'Changed the available hours', before:b, after:a}); }
    [['heading', 'Heading'], ['title', 'Title']].forEach(([k, label]) => { if(k in patch && (now[k] || '') !== ((was && was[k]) || ''))
      entries.push({change:`Changed the ${label.toLowerCase()}`, before:(was && was[k]) || '—', after:now[k] || '—'}); });
    const uid = mySettingsId(), kept = (d) => st.design ? {...d, personal:{...(d.personal || {}), [uid]:{...((d.personal || {})[uid] || {}), bookingLink:now}}} : d;
    if(setData && (entries.length || st.design)) setData(d => withPersonalHistory(kept(d), uid, entries.reverse().map(e => toolEntry('booking', e))));
    setSt(s => ({...s, link:res.link, ...('cloud' in res ? {cloud:res.cloud || null} : {})})); if(patch.hours) setHours(null); if('heading' in patch) setWords(null);
    return res.link;
  };
  const cloud = st.cloud && st.cloud.url ? st.cloud : null, online = !!(cloud && link && (cloud.online || []).includes(link.slug));
  const sharing = !cloud && !!(st.tunnel && st.tunnel.running && st.tunnel.url);
  const url = !link ? '' : st.design ? bookingDesignUrl(link) : `${cloud ? cloud.url : sharing ? st.tunnel.url : `http://localhost:${st.port}`}/book/${link.slug}`;
  const share = async (start) => {
    setBusy('share');
    const res = await (start ? BOOKING.startSharing() : BOOKING.stopSharing());
    setBusy(null);
    if(!res || res.available === false && !('running' in res)) return say('Could not reach the server');
    setSt(s => ({...s, tunnel:res}));
    if(start && !res.running) say(res.error || 'Sharing could not start');
  };
  const copy = () => { try { const p = navigator.clipboard.writeText(url); if(p && p.catch) p.catch(() => {}); } catch(e){} flagCopied(); say('Link copied'); };
  return head(dirty ? <><StSecondary label="Cancel" onClick={()=>{ setHours(null); setWords(null); }}/>
      <StCta label="Save" disabled={!valid} busy={busy === 'hours'} onClick={()=>save({hours:draft, heading:wordsDraft.heading.trim(), title:wordsDraft.title.trim()}, 'hours')}/></> : null,
    <div style={{display:'flex', flexDirection:'column', gap:28, maxWidth:560}}>
      <div style={{display:'flex', flexDirection:'column', gap:6}}>
        <div style={{display:'flex', alignItems:'center', gap:12}}>
          <UtToggle on={on} disabled={busy === 'switch'} onChange={(v)=>save({enabled:v}, 'switch')}/>
          <span style={{fontSize:14, fontWeight:500, color:T.black, whiteSpace:'nowrap'}}>30-minute meeting</span>
          <span style={{fontSize:13, color:T.attioMuted, whiteSpace:'nowrap'}}>Google Meet · {cal.email}</span>
        </div>
      </div>
      {on && <div style={{display:'flex', flexDirection:'column', gap:10}}>
        <div style={{display:'flex', alignItems:'center', gap:8}}>
          <input readOnly value={url} aria-label="Booking link" onFocus={e=>e.target.select()} style={{...stInput, flex:1, minWidth:0, cursor:'text', color:T.attioText}}/>
          <StSecondary label="Copy Link" onClick={copy} done={copiedLink}/>
        </div>
        {st.design ? <div style={{display:'flex', alignItems:'center', minHeight:29}}>{textAction('Preview Page', ()=>setPreview(true))}</div>
          : cloud ? <div style={{display:'flex', alignItems:'center', minHeight:29}}>
            {online ? <span style={{display:'inline-flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText}}><span aria-hidden="true" style={{width:7, height:7, borderRadius:9999, background:'#12A150'}}/>Online</span>
              : <span style={quiet}>{cloud.error ? `Not online yet: ${cloud.error}` : 'Not online yet'}</span>}
          </div>
          : st.port == null ? <div style={quiet}>The booking page’s port could not be opened: restart the hof/one ERP server.</div>
          : <div style={{display:'flex', alignItems:'center', gap:12, minHeight:29}}>
              {sharing ? <span style={{display:'inline-flex', alignItems:'center', gap:8, fontSize:13, color:T.attioText}}><span aria-hidden="true" style={{width:7, height:7, borderRadius:9999, background:'#12A150'}}/>Sharing on</span>
                : <span style={quiet}>Opens only on this Mac</span>}
              <span style={{flex:1}}/>
              {sharing ? <StSecondary label="Stop Sharing" busy={busy === 'share'} onClick={()=>share(false)}/>
                : st.tunnel && st.tunnel.available ? <StSecondary label="Start Sharing" busy={busy === 'share'} onClick={()=>share(true)}/> : null}
            </div>}
      </div>}
      <div style={{display:'flex', flexDirection:'column', gap:16}}>
        <StField label="Heading" width="auto"><input value={wordsDraft.heading} maxLength={120} aria-label="Heading"
          onChange={e=>setWords({...wordsDraft, heading:e.target.value})} style={stInput}/></StField>
        <StField label="Title" width="auto"><input value={wordsDraft.title} maxLength={120} aria-label="Title"
          onChange={e=>setWords({...wordsDraft, title:e.target.value})} style={stInput}/></StField>
      </div>
      <div style={{display:'flex', flexDirection:'column', gap:6}}>
        <div style={{display:'flex', alignItems:'baseline', justifyContent:'space-between', gap:12}}>
          <span style={{fontSize:14, fontWeight:500, color:T.black}}>Available Hours</span>
          <span style={{fontSize:12.5, color:T.attioMuted}}>{myTimeZone()}</span>
        </div>
        <BookingHoursEditor hours={draft} onChange={setHours}/>
      </div>
      {preview && <BookingPagePreview link={link} onClose={()=>setPreview(false)}/>}
    </div>);
}

// Settings → Tools → Booking Link (2026-11-30; it was a My Settings section).
SETTINGS_PAGES['settings.booking'] = BookingLinkSettings;

Object.assign(window, {MEET_KIND, googleRowOf, googleCalendarFor, googleCalendarOf, googleMeetingCreate, googleMeetingDeleted, googleMeetingsChanged, meetingsToAskAbout, meetingAfter, meetTranscriptText, meetCodeOf, GoogleMeetingNote, attendanceText, BOOKING, BookingHost, BookingLinkSettings, CalendarSetupModal, CALENDAR_KIND, calendarResync, myGoogleCalendar, bookingImport, bookingHas, bookingTarget, bookingProfile, bookingDefaultHours});
