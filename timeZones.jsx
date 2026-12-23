/* timeZones.jsx — time zones: the list, the client's own, and the client's time wherever it matters
   (2026-12-23, Mohsin: the client's time zone shown under the record's card — "your time and your
   client's time" — two clocks; redrawn the same day, "more contemporary": clock faces in place of the flags and
   the coloured sky).

   The list (timeZoneOptions): every time zone the browser knows — first the countries', as
   "🇨🇦 Toronto, Canada · GMT-5", then the rest by city. Used by the profile menu, Settings →
   General → Region and a client's time zone. A zone is saved by its IANA name; the twelve names
   saved before 2026-12-23 still read (LEGACY_ZONES — zoneIdOf).

   The client's zone (clientZoneOf): the one set by hand (`timeZone` on the person), else worked out
   from their country — with the city where a country has several zones (Canada, the US, Australia …)
   — else, with no country at all, from their phone's country code; unknown: "Set Time Zone". It
   belongs to the PERSON: a deal and a customer read, and change, their lead's (their own only when
   they have no lead). Changed by whoever may edit the person's Country; kept in the activity as a
   Property change.

   Where it shows:
     ClientTimeStrip — under the record's card (side panel and full page; leads, deals, customers):
       You | the client on one white card, each with its time, city and a small clock face (ZoneDial)
       — white by day, black at night (8 PM to 8 AM) —, "tomorrow" / "yesterday" when it's another
       day for them. Clicking the client's half opens its Time Zone window. It never blocks anything.
     ClientTimeNow — the call window, under the phone number.
     ClientTimeHint — under a time being picked: a meeting (scheduled, rescheduled), a task's due
       time, a call back. Neither shows when the client's clock reads the same as the person's. */

const ZONE_COUNTRIES = [   // [code, [[IANA name, city] …], name where the country list hasn't it]
  ['AF', [['Asia/Kabul', 'Kabul']]],
  ['AU', [['Australia/Sydney', 'Sydney'], ['Australia/Melbourne', 'Melbourne'], ['Australia/Brisbane', 'Brisbane'], ['Australia/Adelaide', 'Adelaide'], ['Australia/Perth', 'Perth'], ['Australia/Hobart', 'Hobart'], ['Australia/Darwin', 'Darwin']]],
  ['BH', [['Asia/Bahrain', 'Manama']]], ['BD', [['Asia/Dhaka', 'Dhaka']]],
  ['BR', [['America/Sao_Paulo', 'São Paulo'], ['America/Fortaleza', 'Fortaleza'], ['America/Manaus', 'Manaus'], ['America/Rio_Branco', 'Rio Branco']]],
  ['CA', [['America/Toronto', 'Toronto'], ['America/Vancouver', 'Vancouver'], ['America/Edmonton', 'Edmonton'], ['America/Winnipeg', 'Winnipeg'], ['America/Regina', 'Regina'], ['America/Halifax', 'Halifax'], ['America/St_Johns', 'St. John’s']]],
  ['CN', [['Asia/Shanghai', 'Shanghai']]], ['DK', [['Europe/Copenhagen', 'Copenhagen']]], ['EG', [['Africa/Cairo', 'Cairo']]], ['FR', [['Europe/Paris', 'Paris']]],
  ['DE', [['Europe/Berlin', 'Berlin']]], ['HK', [['Asia/Hong_Kong', 'Hong Kong']]], ['IN', [['Asia/Kolkata', 'Kolkata']]],
  ['ID', [['Asia/Jakarta', 'Jakarta'], ['Asia/Makassar', 'Makassar'], ['Asia/Jayapura', 'Jayapura']]],
  ['IR', [['Asia/Tehran', 'Tehran']]], ['IQ', [['Asia/Baghdad', 'Baghdad']]], ['IE', [['Europe/Dublin', 'Dublin']]], ['IT', [['Europe/Rome', 'Rome']]],
  ['JP', [['Asia/Tokyo', 'Tokyo']]], ['JO', [['Asia/Amman', 'Amman']]], ['KE', [['Africa/Nairobi', 'Nairobi']]], ['KW', [['Asia/Kuwait', 'Kuwait City']]],
  ['LB', [['Asia/Beirut', 'Beirut']]], ['MY', [['Asia/Kuala_Lumpur', 'Kuala Lumpur']]],
  ['MX', [['America/Mexico_City', 'Mexico City'], ['America/Cancun', 'Cancún'], ['America/Hermosillo', 'Hermosillo'], ['America/Tijuana', 'Tijuana']]],
  ['MA', [['Africa/Casablanca', 'Casablanca']]], ['NP', [['Asia/Kathmandu', 'Kathmandu']]], ['NL', [['Europe/Amsterdam', 'Amsterdam']]], ['NZ', [['Pacific/Auckland', 'Auckland']]],
  ['NG', [['Africa/Lagos', 'Lagos']]], ['NO', [['Europe/Oslo', 'Oslo']]], ['OM', [['Asia/Muscat', 'Muscat']]], ['PK', [['Asia/Karachi', 'Karachi']]],
  ['PH', [['Asia/Manila', 'Manila']]], ['PT', [['Europe/Lisbon', 'Lisbon']]], ['QA', [['Asia/Qatar', 'Doha']]],
  ['RU', [['Europe/Moscow', 'Moscow'], ['Europe/Kaliningrad', 'Kaliningrad'], ['Europe/Samara', 'Samara'], ['Asia/Yekaterinburg', 'Yekaterinburg'], ['Asia/Omsk', 'Omsk'], ['Asia/Novosibirsk', 'Novosibirsk'], ['Asia/Krasnoyarsk', 'Krasnoyarsk'], ['Asia/Irkutsk', 'Irkutsk'], ['Asia/Vladivostok', 'Vladivostok']]],
  ['SA', [['Asia/Riyadh', 'Riyadh']]], ['SG', [['Asia/Singapore', 'Singapore']]], ['ZA', [['Africa/Johannesburg', 'Johannesburg']]], ['KR', [['Asia/Seoul', 'Seoul']]],
  ['ES', [['Europe/Madrid', 'Madrid']]], ['LK', [['Asia/Colombo', 'Colombo']]], ['SE', [['Europe/Stockholm', 'Stockholm']]], ['CH', [['Europe/Zurich', 'Zurich']]],
  ['TH', [['Asia/Bangkok', 'Bangkok']]], ['TR', [['Europe/Istanbul', 'Istanbul']]], ['AE', [['Asia/Dubai', 'Dubai']]], ['GB', [['Europe/London', 'London']]],
  ['US', [['America/New_York', 'New York'], ['America/Chicago', 'Chicago'], ['America/Denver', 'Denver'], ['America/Phoenix', 'Phoenix'], ['America/Los_Angeles', 'Los Angeles'], ['America/Anchorage', 'Anchorage'], ['Pacific/Honolulu', 'Honolulu']]],
  ['VN', [['Asia/Ho_Chi_Minh', 'Ho Chi Minh City']]],
  ['DZ', [['Africa/Algiers', 'Algiers']], 'Algeria'], ['AR', [['America/Argentina/Buenos_Aires', 'Buenos Aires']], 'Argentina'], ['AT', [['Europe/Vienna', 'Vienna']], 'Austria'],
  ['AZ', [['Asia/Baku', 'Baku']], 'Azerbaijan'], ['BE', [['Europe/Brussels', 'Brussels']], 'Belgium'], ['CO', [['America/Bogota', 'Bogotá']], 'Colombia'],
  ['CY', [['Asia/Nicosia', 'Nicosia']], 'Cyprus'], ['CZ', [['Europe/Prague', 'Prague']], 'Czechia'], ['ET', [['Africa/Addis_Ababa', 'Addis Ababa']], 'Ethiopia'],
  ['FI', [['Europe/Helsinki', 'Helsinki']], 'Finland'], ['GE', [['Asia/Tbilisi', 'Tbilisi']], 'Georgia'], ['GH', [['Africa/Accra', 'Accra']], 'Ghana'],
  ['GR', [['Europe/Athens', 'Athens']], 'Greece'], ['HU', [['Europe/Budapest', 'Budapest']], 'Hungary'], ['LY', [['Africa/Tripoli', 'Tripoli']], 'Libya'],
  ['MT', [['Europe/Malta', 'Valletta']], 'Malta'], ['PL', [['Europe/Warsaw', 'Warsaw']], 'Poland'], ['RO', [['Europe/Bucharest', 'Bucharest']], 'Romania'],
  ['SD', [['Africa/Khartoum', 'Khartoum']], 'Sudan'], ['SY', [['Asia/Damascus', 'Damascus']], 'Syria'], ['TZ', [['Africa/Dar_es_Salaam', 'Dar es Salaam']], 'Tanzania'],
  ['TN', [['Africa/Tunis', 'Tunis']], 'Tunisia'], ['UG', [['Africa/Kampala', 'Kampala']], 'Uganda'], ['UA', [['Europe/Kiev', 'Kyiv']], 'Ukraine'],
  ['UZ', [['Asia/Tashkent', 'Tashkent']], 'Uzbekistan'], ['YE', [['Asia/Aden', 'Aden']], 'Yemen'],
];
const ZONE_BY_ID = new Map(ZONE_COUNTRIES.flatMap(([code, zones, name]) => zones.map(([id, city]) => [id, {id, city, code, flag:flagOf(code), country:name || (COUNTRY_LIST.find(c => c.code === code) || {}).name || ''}])));
// The browser's older names of zones listed above: not listed twice.
const ZONE_ALIASES = {'Asia/Calcutta':'Asia/Kolkata', 'Asia/Katmandu':'Asia/Kathmandu', 'Asia/Saigon':'Asia/Ho_Chi_Minh', 'Europe/Kyiv':'Europe/Kiev', 'Asia/Istanbul':'Europe/Istanbul'};
// The names saved before 2026-12-23.
const LEGACY_ZONES = {
  '(GMT+05:00) Pakistan — Karachi':'Asia/Karachi', '(GMT+04:00) UAE — Dubai':'Asia/Dubai', '(GMT+03:00) Saudi Arabia — Riyadh':'Asia/Riyadh',
  '(GMT+05:30) India — Kolkata':'Asia/Kolkata', '(GMT+00:00) United Kingdom — London':'Europe/London', '(GMT+01:00) Central Europe — Berlin':'Europe/Berlin',
  '(GMT−05:00) Canada — Toronto':'America/Toronto', '(GMT−08:00) Canada — Vancouver':'America/Vancouver', '(GMT−05:00) US — New York':'America/New_York',
  '(GMT−08:00) US — Los Angeles':'America/Los_Angeles', '(GMT+10:00) Australia — Sydney':'Australia/Sydney', '(GMT+08:00) Australia — Perth':'Australia/Perth',
};
const ZONE_VALID = {};
// A saved time zone → its IANA name; null when it isn't one.
const zoneIdOf = (v) => {
  if(!v) return null;
  const id = LEGACY_ZONES[v] || ZONE_ALIASES[v] || String(v);
  if(ZONE_BY_ID.has(id)) return id;
  if(!(id in ZONE_VALID)){ try { new Intl.DateTimeFormat('en-US', {timeZone:id}); ZONE_VALID[id] = true; } catch(e){ ZONE_VALID[id] = false; } }
  return ZONE_VALID[id] ? id : null;
};
const zoneCity = (id) => (ZONE_BY_ID.get(id) || {}).city || String(id || '').split('/').pop().replace(/_/g, ' ');
const zoneFlag = (id) => (ZONE_BY_ID.get(id) || {}).flag || '';
// How far a zone's clock is from UTC at a moment, in minutes.
const zoneOffset = (id, at = Date.now()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:id, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric'}).formatToParts(new Date(at)).map(x => [x.type, x.value]));
  return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(new Date(at).getTime() / 60000) * 60000) / 60000);
};
const zoneGmt = (id) => { const m = zoneOffset(id), a = Math.abs(m); return `GMT${m ? (m < 0 ? '−' : '+') + Math.floor(a / 60) + (a % 60 ? ':' + String(a % 60).padStart(2, '0') : '') : ''}`; };
const zoneLabel = (v) => { const id = zoneIdOf(v); if(!id) return v || ''; const z = ZONE_BY_ID.get(id);
  return `${z ? `${z.flag} ` : ''}${zoneCity(id)}${z && z.country !== z.city ? `, ${z.country}` : ''} · ${zoneGmt(id)}`; };
let ZONE_OPTIONS = null;
const timeZoneOptions = () => {
  if(ZONE_OPTIONS) return ZONE_OPTIONS;
  const named = [...ZONE_BY_ID.values()].sort((a, b) => a.country.localeCompare(b.country)).map(z => z.id);   // a country's own zones stay in their order
  let rest = []; try { rest = Intl.supportedValuesOf('timeZone').filter(id => !ZONE_BY_ID.has(id) && !ZONE_ALIASES[id] && !/^Etc\//.test(id)); } catch(e){}
  rest.sort((a, b) => zoneCity(a).localeCompare(zoneCity(b)));
  return ZONE_OPTIONS = [...named, ...rest].map(id => ({value:id, label:zoneLabel(id)}));
};

/* ── The client's zone ── */
// Cities, provinces and states of the countries with several zones.
const ZONE_PLACES = {
  CA: {'America/Toronto':'toronto ottawa montreal quebec quebec-city mississauga brampton hamilton markham vaughan kitchener waterloo windsor london laval gatineau oshawa barrie guelph kingston ontario on qc',
    'America/Vancouver':'vancouver surrey burnaby richmond victoria kelowna abbotsford coquitlam british-columbia bc', 'America/Edmonton':'edmonton calgary red-deer lethbridge alberta ab',
    'America/Winnipeg':'winnipeg brandon manitoba mb', 'America/Regina':'regina saskatoon saskatchewan sk', 'America/Halifax':'halifax moncton fredericton saint-john charlottetown nova-scotia new-brunswick prince-edward-island ns nb pe',
    'America/St_Johns':'st-johns newfoundland newfoundland-and-labrador nl'},
  US: {'America/New_York':'new-york new-york-city nyc brooklyn boston philadelphia washington washington-dc miami orlando tampa jacksonville atlanta charlotte raleigh detroit cleveland columbus pittsburgh baltimore newark jersey-city buffalo new-jersey massachusetts pennsylvania georgia virginia north-carolina ohio michigan maryland connecticut florida ny nj',
    'America/Chicago':'chicago houston dallas austin san-antonio fort-worth new-orleans minneapolis milwaukee st-louis kansas-city memphis nashville oklahoma-city omaha illinois texas minnesota wisconsin missouri louisiana iowa oklahoma tx il',
    'America/Denver':'denver boulder salt-lake-city albuquerque colorado-springs boise colorado utah new-mexico montana wyoming', 'America/Phoenix':'phoenix tucson mesa scottsdale arizona az',
    'America/Los_Angeles':'los-angeles san-francisco san-diego san-jose sacramento oakland fremont irvine seattle bellevue portland las-vegas california nevada oregon washington-state ca wa', 'America/Anchorage':'anchorage alaska', 'Pacific/Honolulu':'honolulu hawaii'},
  AU: {'Australia/Sydney':'sydney canberra newcastle wollongong new-south-wales nsw act', 'Australia/Melbourne':'melbourne geelong ballarat victoria vic', 'Australia/Brisbane':'brisbane gold-coast sunshine-coast cairns townsville queensland qld',
    'Australia/Adelaide':'adelaide south-australia sa', 'Australia/Perth':'perth western-australia wa', 'Australia/Hobart':'hobart launceston tasmania tas', 'Australia/Darwin':'darwin northern-territory nt'},
  BR: {'America/Sao_Paulo':'sao-paulo rio-de-janeiro brasilia belo-horizonte curitiba porto-alegre campinas goiania florianopolis', 'America/Fortaleza':'fortaleza salvador recife natal belem', 'America/Manaus':'manaus', 'America/Rio_Branco':'rio-branco'},
  MX: {'America/Mexico_City':'mexico-city ciudad-de-mexico guadalajara monterrey puebla leon merida queretaro cdmx', 'America/Cancun':'cancun playa-del-carmen', 'America/Hermosillo':'hermosillo', 'America/Tijuana':'tijuana mexicali'},
  ID: {'Asia/Jakarta':'jakarta surabaya bandung medan semarang yogyakarta palembang', 'Asia/Makassar':'makassar bali denpasar', 'Asia/Jayapura':'jayapura'},
  RU: {'Europe/Moscow':'moscow saint-petersburg st-petersburg kazan nizhny-novgorod rostov-on-don sochi', 'Europe/Kaliningrad':'kaliningrad', 'Europe/Samara':'samara', 'Asia/Yekaterinburg':'yekaterinburg chelyabinsk ufa perm', 'Asia/Omsk':'omsk',
    'Asia/Novosibirsk':'novosibirsk tomsk', 'Asia/Krasnoyarsk':'krasnoyarsk', 'Asia/Irkutsk':'irkutsk', 'Asia/Vladivostok':'vladivostok khabarovsk'},
};
const zonePlaceKey = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f’'.]/g, '').toLowerCase().trim().replace(/[\s-]+/g, '-');
// A country (and city) → its zone; null where the country has several and the city doesn't say which.
function zoneOfPlace(country, city){
  const c = COUNTRY_LIST.find(x => x.name === country), z = c && ZONE_COUNTRIES.find(x => x[0] === c.code);
  if(!z) return null;
  if(z[1].length === 1) return z[1][0][0];
  const parts = String(city || '').split(/[,/]/).map(zonePlaceKey).filter(Boolean);
  for(const part of parts) for(const [id, places] of Object.entries(ZONE_PLACES[c.code] || {})) if(places.split(' ').includes(part)) return id;
  return null;
}
// A phone's country code → its zone, where the code is one country's and that country has one zone.
function zoneOfPhone(phone){
  const d = String(phone || '').trim(); if(!/^(\+|00)/.test(d)) return null;
  const n = d.replace(/^00/, '').replace(/\D/g, '');
  const hits = COUNTRY_LIST.filter(c => n.startsWith(c.dial)), long = Math.max(0, ...hits.map(c => c.dial.length)), best = hits.filter(c => c.dial.length === long);
  return best.length === 1 ? zoneOfPlace(best[0].name, '') : null;
}
const autoZoneOf = (...people) => { const list = people.filter(Boolean);
  for(const p of list) if(p.country) return zoneOfPlace(p.country, [p.city, p.state].filter(Boolean).join(','));
  for(const p of list){ const z = zoneOfPhone(p.phone); if(z) return z; }
  return null; };
/* A record's client time zone: {zone, auto, set, name, on:{object, record}} — `on`: whose it is (the
   record's lead, else the record itself), `auto`: what country, city or phone say. */
function clientZoneOf(hub, object, record){
  if(!record) return null;
  const pid = object === 'contacts' ? null : personIdOf(record);
  const lead = pid == null ? null : ((hub && hub.records && hub.records.contacts) || []).find(c => String(c.id) === String(pid)) || null;
  const on = lead ? {object:'contacts', record:lead} : {object, record}, set = zoneIdOf(on.record.timeZone), auto = autoZoneOf(lead, record);
  const full = String(on.record.name || record.name || 'Client').trim(), first = full.split(/\s+/)[0];
  return {zone:set || auto, auto, set, on, name: first.length < 3 || /\.$/.test(first) ? full : first};
}
const clientZoneCan = (on) => on.object === 'contacts' ? propValueCan('contacts', on.record, 'country') : recordEditable(on.object, on.record);
function useClientZone(object, record){ const hub = useRecordHub(), ra = useRecordAccess(), o = object || (ra && ra.object), r = record || (ra && ra.record);
  return clientZoneOf(hub, o, r); }

/* ── Showing it ── */
const myZoneId = () => APP_TZ;   // the zone the CRM shows this person's times in (shared.jsx)
const zoneTime = (at, id) => new Date(at).toLocaleTimeString('en-US', {timeZone:id, hour:'numeric', minute:'2-digit'});
const zoneHour = (at, id) => Math.floor((((Math.floor(new Date(at).getTime() / 60000) + zoneOffset(id, at)) % 1440) + 1440) % 1440 / 60);
const zoneDay = (at, id) => Math.floor((Math.floor(new Date(at).getTime() / 60000) + zoneOffset(id, at)) / 1440);
const zoneDayWord = (at, id) => { const d = zoneDay(at, id) - zoneDay(at, myZoneId()); return d > 0 ? 'tomorrow' : d < 0 ? 'yesterday' : ''; };
const zoneNight = (at, id) => { const h = zoneHour(at, id); return h >= 20 || h < 8; };   // 8 PM to 8 AM
// Now, moving on with each minute.
function useMinuteNow(){
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { let t; const next = () => { t = setTimeout(() => { setNow(Date.now()); next(); }, 60000 - Date.now() % 60000 + 50); }; next(); return () => clearTimeout(t); }, []);
  return now;
}
// A small clock face showing the zone's time: white by day, black at night.
function ZoneDial({at, zone, size = 30}){
  const m = (((Math.floor(new Date(at).getTime() / 60000) + zoneOffset(zone, at)) % 1440) + 1440) % 1440, night = zoneNight(at, zone);
  const ink = night ? '#FFFFFF' : '#15141B', small = size < 20;
  const hand = (deg, len, w) => <line x1="16" y1="16" x2="16" y2={16 - len} stroke={ink} strokeWidth={w} strokeLinecap="round" transform={`rotate(${deg} 16 16)`}/>;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" style={{flexShrink:0, display:'block'}}>
      <circle cx="16" cy="16" r={small ? 14.5 : 15.4} fill={night ? '#15141B' : '#FFFFFF'} stroke={night ? '#15141B' : small ? '#8A8D96' : '#D5D7DD'} strokeWidth={small ? 2.4 : 1.1}/>
      {!small && [0, 90, 180, 270].map(d => <line key={d} x1="16" y1="3.6" x2="16" y2="5.4" stroke={ink} strokeOpacity=".4" strokeWidth="1.2" strokeLinecap="round" transform={`rotate(${d} 16 16)`}/>)}
      {hand(m / 2, small ? 6.5 : 6.6, small ? 3 : 2.1)}
      {hand((m % 60) * 6, small ? 9.5 : 10, small ? 2.6 : 1.7)}
    </svg>
  );
}

function ZoneHalf({who, zone, now, day, onClick, tip}){
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag {...(onClick ? {type:'button', onClick, 'aria-label':`${who}'s time zone: ${zoneCity(zone)}, ${zoneTime(now, zone)}. Change`} : {})} {...(tip ? {'data-tip':tip} : {})}
      style={{flex:'1 1 0', minWidth:0, border:'none', margin:0, padding:'12px 14px', textAlign:'left', fontFamily:'inherit', background:'transparent', cursor: onClick ? 'pointer' : 'default',
        display:'flex', flexDirection:'column', alignItems:'stretch', gap:4}}>
      <span style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:8, minWidth:0}}>
        <span style={{minWidth:0, display:'flex', flexDirection:'column', gap:2}}>
          <span style={{fontSize:12, lineHeight:'16px', color:T.attioMuted, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{who}</span>
          <span style={{fontSize:19, lineHeight:'24px', fontWeight:600, letterSpacing:'-0.015em', color:T.attioText, fontVariantNumeric:'tabular-nums', whiteSpace:'nowrap'}}>{zoneTime(now, zone)}</span>
        </span>
        <ZoneDial at={now} zone={zone}/>
      </span>
      <span style={{fontSize:12, lineHeight:'16px', color:T.attioMuted, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{zoneCity(zone)}{day ? `, ${day}` : ''}</span>
    </Tag>
  );
}
const zoneApart = (now, id) => { const m = zoneOffset(id, now) - zoneOffset(myZoneId(), now), a = Math.abs(m), h = a / 60;
  return !m ? 'Same time as you' : `${a % 60 ? `${Math.floor(h) ? `${Math.floor(h)} h ` : ''}${a % 60} min` : `${h} ${h === 1 ? 'hour' : 'hours'}`} ${m > 0 ? 'ahead of' : 'behind'} you`; };
function ClientTimeStrip(){
  const hub = useRecordHub(), z = useClientZone(), now = useMinuteNow();
  const [editing, setEditing] = React.useState(false);
  if(!z) return null;
  const can = clientZoneCan(z.on), edit = can ? () => setEditing(true) : undefined;
  return (
    <div style={{display:'flex', borderRadius:14, overflow:'hidden', border:`1px solid ${T.attioLine}`, background:'#fff', marginTop:-8}}>
      <ZoneHalf who="You" zone={myZoneId()} now={now}/>
      <span aria-hidden="true" style={{width:1, flexShrink:0, margin:'12px 0', background:T.attioLine}}/>
      {z.zone ? <ZoneHalf who={z.name} zone={z.zone} now={now} day={zoneDayWord(now, z.zone)} onClick={edit} tip={zoneApart(now, z.zone)}/>
        : <div style={{flex:'1 1 0', minWidth:0, padding:'12px 14px', display:'flex', flexDirection:'column', gap:2}}>
            <span style={{fontSize:12, lineHeight:'16px', color:T.attioMuted, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{z.name}</span>
            {can ? <span><button type="button" className={LINK_CLASS} onClick={edit} style={{border:'none', background:'transparent', padding:0, cursor:'pointer', fontFamily:'inherit', fontSize:13, lineHeight:'24px', color:T.attioText}}>Set Time Zone</button></span>
              : <span style={{fontSize:13, lineHeight:'24px', color:T.attioMuted}}>No time zone</span>}
          </div>}
      {editing && <ClientZoneModal z={z} hub={hub} onClose={()=>setEditing(false)}/>}
    </div>
  );
}
function ClientZoneModal({z, hub, onClose}){
  const AUTO = 'auto', [v, setV] = React.useState(z.set || (z.auto ? AUTO : ''));
  const save = () => {
    const next = v === AUTO ? null : v; onClose();
    if((z.set || null) === next || !clientZoneCan(z.on)) return;
    const was = z.zone, is = next || z.auto;
    hub.updateRecord(z.on.object, z.on.record.id, {timeZone:next});
    if(was !== is) hub.add(z.on.object, z.on.record.id, {type:'propertyChange', at:new Date(), property:'timeZone', label:'Time Zone', from: was ? zoneLabel(was) : '', to: is ? zoneLabel(is) : '', source:'you', by:CURRENT_USER.name});
  };
  return ReactDOM.createPortal(
    <StModal title={`${z.name}'s Time Zone`} primary="Save" canSubmit={!!v} onCancel={onClose} onSubmit={save}>
      <div><label style={fieldLabel}>Time Zone<Req/></label>
        <Dropdown value={v} searchable required={!!v} placeholder={v ? undefined : 'Select time zone'} ariaLabel="Time zone" controlStyle={fieldInput} onChange={setV}
          options={[...(z.auto ? [{value:AUTO, label:`Automatic: ${zoneLabel(z.auto)}`}, {divider:true}] : []), ...timeZoneOptions()]}/></div>
    </StModal>, document.body);
}
// Whether the client's clock reads differently from the person's at a moment.
const zoneDiffers = (at, id) => !!id && zoneOffset(id, at) !== zoneOffset(myZoneId(), at);
const ZoneLine = ({at, zone, children, style}) => <span style={{display:'flex', alignItems:'center', gap:6, fontSize:12.5, color:T.attioMuted, minWidth:0, ...style}}>
  <ZoneDial at={at} zone={zone} size={14}/><span style={{whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{children}</span></span>;
// The call window: what time it is for them.
function ClientTimeNow({object, record}){
  const z = useClientZone(object, record), now = useMinuteNow();
  if(!z || !zoneDiffers(now, z.zone)) return null;
  const day = zoneDayWord(now, z.zone);
  return <ZoneLine at={now} zone={z.zone} style={{marginTop:3}}>{zoneTime(now, z.zone)}{day ? ` ${day}` : ''} in {zoneCity(z.zone)}</ZoneLine>;
}
// Under a time being picked (`date` "YYYY-MM-DD", `time` "HH:MM", in the person's own zone): what it is for the client.
function ClientTimeHint({date, time, object, record}){
  const z = useClientZone(object, record), d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''), t = /^(\d{1,2}):(\d{2})/.exec(time || '');
  if(!z || !z.zone || !d || !t) return null;
  const at = zonedDate(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  if(!zoneDiffers(at, z.zone)) return null;
  const other = zoneDay(at, z.zone) !== zoneDay(at, myZoneId());
  return <ZoneLine at={at} zone={z.zone} style={{marginTop:6}}>{zoneTime(at, z.zone)}{other ? `, ${at.toLocaleDateString('en-US', {timeZone:z.zone, weekday:'short', month:'short', day:'numeric'})},` : ''} for {z.name}</ZoneLine>;
}

/* A meeting's time as its invite says it, with whose clock it is (2026-12-23: it gave the sender's
   time and didn't say so). Online: the client's own time, and the sender's after it when the two
   differ ("Thu, Dec 24, 1:00 AM Toronto time (30 min)", then "That’s 10:00 AM Dubai time.").
   In person: the time where the office is — the branch's zone. `zone`: the client's, if known. */
function inviteWhen(a, zone, inPerson){
  const at = new Date(a.scheduledFor || a.at), mine = myZoneId(), first = inPerson ? DEFAULT_TIME_ZONE : zone || mine;
  const day = (id) => at.toLocaleDateString('en-US', {timeZone:id, weekday:'short', month:'short', day:'numeric', ...(at.getFullYear() !== new Date().getFullYear() ? {year:'numeric'} : {})});
  const clock = (id) => `${zoneTime(at, id)} ${zoneCity(id)} time`;
  return {time:`${day(first)}, ${clock(first)}`, when:`${day(first)}, ${clock(first)} (${a.durationMin || 30} min)`,
    also: !inPerson && zoneDiffers(at, zone) ? `That’s ${zoneDay(at, mine) !== zoneDay(at, zone) ? `${day(mine)}, ` : ''}${clock(mine)}.` : ''};
}

Object.assign(window, {inviteWhen, zoneIdOf, zoneLabel, zoneCity, zoneFlag, timeZoneOptions, zoneOfPlace, zoneOfPhone, clientZoneOf, ClientTimeStrip, ClientTimeNow, ClientTimeHint});
