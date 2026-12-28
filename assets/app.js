/* Ward app core: sign-in, data (cached on the phone, refreshed from the Google Sheet), forms, nav.
   Each tool page calls App.start(render), and render(data) redraws the page whenever data changes. */
(function () {
  var W = window.WARD || {};
  var BASE = window.BASE || './';
  var K = 'ward.';
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(K + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) { } },
    del: function (k) { try { localStorage.removeItem(K + k); } catch (e) { } }
  };

  var I = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    callings: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7"/><path d="M18 14.6c2 .7 3.2 2.5 3.6 5.4"/>',
    sacrament: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    talks: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    interviews: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h3v3H8z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="8" cy="14.5" r="1"/><circle cx="12" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/><circle cx="8" cy="18" r="1"/><circle cx="12" cy="18" r="1"/>',
    visits: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M12 17.5s-3-1.9-3-3.9a1.6 1.6 0 013-.8 1.6 1.6 0 013 .8c0 2-3 3.9-3 3.9z"/>',
    youngmen: '<circle cx="8" cy="7" r="3"/><circle cx="16.5" cy="8" r="2.5"/><path d="M2.5 20c.6-3.8 2.8-6 5.5-6s4.9 2.2 5.5 6"/><path d="M13.5 14.6c.9-.7 1.9-1.1 3-1.1 2.4 0 4.2 1.9 4.7 5.5"/>',
    welfare: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14.2c-.9-1-2.6-.4-2.6.9 0 1.3 2.6 2.9 2.6 2.9s2.6-1.6 2.6-2.9c0-1.3-1.7-1.9-2.6-.9z"/>',
    clerk: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 11h7M9 15h7M9 19h4"/>',
    secretary: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3"/><path d="M8.5 11l2 2 4-4"/><path d="M8.5 17h7"/>',
    rseq: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 14.6c.6-.2 1.3-.3 2-.3 2.5 0 4.5 2 4.5 4.5"/>',
    activities: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M12 12.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"/>',
    resources: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/>',
    handbook: '<path d="M4 4.5A1.5 1.5 0 015.5 3H19v15H5.5A1.5 1.5 0 004 19.5z"/><path d="M4 19.5A1.5 1.5 0 005.5 21H19v-3"/><path d="M9 7h6M9 10h4"/>',
    agenda: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'
  };
  function svg(name) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[name] || '') + '</svg>'; }

  /* Ward logo: a simple drawing of the Idaho Falls temple (white on the ward blue). */
  var LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#2f6db5"/><g fill="#fff"><circle cx="32" cy="7.5" r="1.6"/><path d="M32 9.5l3.2 12h-6.4z"/><rect x="28.5" y="21" width="7" height="10"/><rect x="21" y="30" width="22" height="7"/><rect x="11" y="36" width="42" height="14" rx="1"/><rect x="8" y="51" width="48" height="3" rx="1.5"/></g><g fill="#2f6db5"><rect x="15" y="40" width="2" height="7"/><rect x="20" y="40" width="2" height="7"/><rect x="25" y="40" width="2" height="7"/><rect x="31" y="40" width="2" height="7"/><rect x="37" y="40" width="2" height="7"/><rect x="42" y="40" width="2" height="7"/><rect x="47" y="40" width="2" height="7"/><rect x="31" y="24" width="2" height="5"/></g></svg>';

  /* tiny element builder: h('div', {class:'x', onclick:fn}, 'text', child, [children]) */
  /* Light or dark: 'auto' follows the phone or computer. Kept on this device only. */
  function theme(t) {
    if (t) { if (t === 'auto') store.del('theme'); else store.set('theme', t); }
    var now = store.get('theme', 'auto'), root = document.documentElement;
    if (now === 'light' || now === 'dark') root.setAttribute('data-theme', now); else { now = 'auto'; root.removeAttribute('data-theme'); }
    return now;
  }
  theme();

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === undefined || v === null || v === false) return;
      if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'class') el.className = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }

  /* ---------- dates (all stored as yyyy-mm-dd) ---------- */
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parse(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function today() { return iso(new Date()); }
  function fmt(s, long) {
    var d = parse(s); if (!d) return s || '';
    return d.toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function daysUntil(s) { var d = parse(s); if (!d) return null; return Math.round((d - parse(today())) / 864e5); }
  function nextSunday(from) { var d = parse(from || today()); d.setDate(d.getDate() + (7 - d.getDay()) % 7); return iso(d); }
  function days(dow, n, from) { var out = [], d = parse(from || today()); d.setDate(d.getDate() + ((+dow - d.getDay()) % 7 + 7) % 7); for (var i = 0; i < n; i++) { out.push(iso(d)); d.setDate(d.getDate() + 7); } return out; }
  function addMin(t, m) { var x = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!x) return t; var v = +x[1] * 60 + +x[2] + m; return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); }
  /* First Sunday of the month is fast & testimony meeting, unless the program for that Sunday says otherwise. */
  function fastSunday(d, date) { var s = ((d && d.sundays) || []).filter(function (x) { return x.date === date; })[0]; if (s && s.fast === 'yes') return true; if (s && s.fast === 'no') return false; var t = parse(date); return !!t && t.getDay() === 0 && t.getDate() <= 7; }
  /* Who conducts: the name typed on that Sunday's program, otherwise the monthly rotation in Settings. */
  function conducting(d, date) {
    var s = ((d && d.sundays) || []).filter(function (x) { return x.date === date; })[0];
    if (s && s.conducting) return s.conducting;
    var st = (d && d.settings) || {}, names = String(st.conductOrder || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var m0 = /^(\d{4})-(\d{2})/.exec(st.conductStart || ''), m1 = /^(\d{4})-(\d{2})/.exec(date || '');
    if (!names.length || !m0 || !m1) return '';
    var diff = (+m1[1] * 12 + +m1[2]) - (+m0[1] * 12 + +m0[2]);
    return names[((diff % names.length) + names.length) % names.length];
  }
  /* Speaker check: has this person spoken (or been assigned) within the last N months (Settings, default 8)? */
  function talkName(n) { return String(n || '').toLowerCase().replace(/\b(brother|sister|bro\.?|sis\.?|elder|bishop|president|pres\.?)\b/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  /* Youth interviews (General Handbook 31.3.1): the bishop or a counselor meets with each youth twice a year; at least one
     of those (the birthday one here) is with the bishop, and from the year a youth turns 16 both are with the bishop if
     possible. The other is about 6 months from the birthday, by the counselor assigned to Young Men or Young Women. */
  function youthItems(d) {
    var s = (d && d.settings) || {}, t = today(), from = s.youthInterviewsFrom || '2026-12-01';
    var ymd = function (dt) { return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2); };
    var plus = function (iso, days, months) { var x = parse(iso); if (months) { var dd = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + months); x.setDate(Math.min(dd, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); } if (days) x.setDate(x.getDate() + days); return ymd(x); };
    var role = function (r) { return ((d && d.people) || []).filter(function (p) { return new RegExp('^' + r + '$', 'i').test((p.role || '').trim()); }).map(function (p) { return p.name; })[0] || ''; };
    var out = [];
    ((d && d.youth) || []).forEach(function (y) {
      var b = y.birthday || ''; if (!/^\d{4}-\d{2}-\d{2}$/.test(b)) return;
      var by = +b.slice(0, 4), md = b.slice(5) === '02-29' ? '02-28' : b.slice(5);
      var cands = [];
      [-1, 0, 1].forEach(function (k) { var bd = (+t.slice(0, 4) + k) + '-' + md; cands.push({ kind: 'annual', date: bd }); cands.push({ kind: 'half', date: plus(bd, 0, 6) }); });
      ['annual', 'half'].forEach(function (kind) {
        var c = cands.filter(function (x) { return x.kind === kind && x.date >= from && plus(x.date, 45) >= t; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
        if (!c) return;
        var age = +c.date.slice(0, 4) - by - (c.date.slice(5) < md ? 1 : 0);
        if (kind === 'annual' && (age < 11 || age > 18)) return;
        if (kind === 'half' && (age < 11 || age > 18)) return;
        var bishopOnly = kind === 'annual' || +c.date.slice(0, 4) >= by + 16;
        var whoRole = bishopOnly ? 'Bishop' : /women/i.test(y.org || '') ? (s.halfYW || 'Second Counselor') : (s.halfYM || 'First Counselor');
        var lo = plus(c.date, -60), hi = plus(c.date, 60), k = talkName(y.name);
        var appt = ((d && d.interviews) || []).filter(function (i) { return talkName(i.person) === k && /youth/i.test(i.type || '') && !/cancel/i.test(i.status || '') && i.date >= lo && i.date <= hi; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
        var until = daysUntil(c.date);
        out.push({ y: y, kind: kind, date: c.date, age: kind === 'annual' ? age : age, turning: +c.date.slice(0, 4) - by, role: whoRole, who: role(whoRole) || whoRole, appt: appt, until: until,
          st: appt ? (appt.date < t || /done/i.test(appt.status || '') ? 'done' : 'booked') : until < 0 ? 'overdue' : until <= 30 ? 'due' : 'later' });
      });
    });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }
  /* Children of record turning 8 (General Handbook 18.7, 31.2.3.1) and 11-year-olds leaving Primary (31.3).
     Baptism steps: the ward clerk prints the Baptism and Confirmation form and gets the parent's signature (6 weeks before the
     8th birthday), the bishop interviews, the baptism date is set, then the clerk records it in LCR. */
  function childItems(d) {
    var t = today(), out = { baptisms: [], primary: [] };
    var kids = (d && d.children) || [], ords = (d && d.ordinances) || [], ivs = (d && d.interviews) || [];
    var shift = function (iso, n) { var x = parse(iso); x.setDate(x.getDate() + n); return iso8(x); };
    var iso8 = function (x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); };
    kids.forEach(function (c) {
      var b = c.birthday || ''; if (!/^\d{4}-\d{2}-\d{2}$/.test(b)) return;
      var k = talkName(c.name), by = +b.slice(0, 4);
      var eight = (by + 8) + b.slice(4);
      if (!c.recorded && eight <= shift(t, 365) && eight >= shift(t, -120)) {
        var bap = ords.filter(function (o) { return talkName(o.person) === k && /baptism/i.test(o.kind || '') && !/cancel/i.test(o.status || ''); }).sort(function (x, y) { return (x.date || '') < (y.date || '') ? -1 : 1; })[0];
        var iv = ivs.filter(function (i) { return talkName(i.person) === k && /baptism/i.test(i.type || '') && !/cancel/i.test(i.status || ''); })[0];
        var formDue = shift(eight, -42), left = daysUntil(eight);
        var baptized = bap && bap.date && (bap.date < t || /done/i.test(bap.status || ''));
        var steps = [
          { k: 'form', who: 'Ward clerk', label: 'Baptism and Confirmation form printed and signed by a parent', done: !!c.formReady, due: formDue },
          { k: 'interview', who: 'Bishop', label: 'Baptism interview', done: !!(iv && (iv.date < t || /done/i.test(iv.status || ''))), booked: iv, due: bap && bap.date ? shift(bap.date, -1) : eight },
          { k: 'date', who: 'Executive secretary', label: 'Baptism date set', done: !!(bap && bap.date), ord: bap, due: eight },
          { k: 'record', who: 'Ward clerk', label: 'Baptism and confirmation recorded in LCR', done: !!c.recorded, due: bap && bap.date ? shift(bap.date, 7) : shift(eight, 30) }
        ];
        var active = daysUntil(formDue) <= 0;
        steps.forEach(function (s) { s.late = !s.done && active && s.due < t && (s.k !== 'record' || baptized); s.now = !s.done && active && (s.k !== 'record' || baptized); });
        out.baptisms.push({ c: c, eight: eight, left: left, formDue: formDue, active: active, steps: steps, bap: bap, baptized: baptized });
      }
      // 11-year-olds: meet with a member of the bishopric before January of the year they turn 12
      var y12 = by + 12, yr = +t.slice(0, 4);
      if (y12 === yr + 1 || (y12 === yr && t.slice(5) <= '03-31')) {
        var lo = (y12 - 1) + '-06-01', hi = y12 + '-06-30';
        var m = ivs.filter(function (i) { return talkName(i.person) === k && /11|primary/i.test(i.type || '') && !/cancel/i.test(i.status || '') && i.date >= lo && i.date <= hi; })[0];
        out.primary.push({ c: c, y12: y12, appt: m, done: !!(m && (m.date < t || /done/i.test(m.status || ''))) });
      }
    });
    out.baptisms.sort(function (a, b) { return a.eight < b.eight ? -1 : 1; });
    out.primary.sort(function (a, b) { return (a.c.birthday || '') < (b.c.birthday || '') ? -1 : 1; });
    return out;
  }
  /* Standing assignments shown on the Executive Secretary and Ward Clerk pages. */
  var ASSIGNMENTS = {
    secretary: [
      'Answer the bishop\u2019s calls and fill his Thursday and Sunday appointments',
      'Schedule set-apart appointments for new callings',
      'Book youth interviews (birthday and 6-month), baptism interviews and 11-year-old meetings',
      'Find sacrament meeting prayers each week and keep track of who has and hasn\u2019t prayed',
      'Prepare the ward council agenda (1st and 3rd Sundays): spiritual thought and prayer',
      'Prepare the ward youth council sheet (2nd Sunday, right after church)',
      'Coordinate tithing declaration appointments from September 1 to December 15',
      'Keep the bishopric informed of upcoming youth baptisms and baby blessings',
      'Attend the weekly bishopric meetings'
    ],
    clerk: [
      'Print the Baptism and Confirmation form 6 weeks before each 8th birthday and get a parent\u2019s signature',
      'Record baptisms and confirmations in LCR (with the signed form) after the ordinances',
      'Record baby blessings, ordinations, callings and releases in LCR',
      'Send each household its donor statement at least one week before their tithing declaration appointment',
      'Submit the tithing declaration report by January 15; give out tax statements by January 31',
      'Help with tithing and donations when the finance clerk is away',
      'Track Protecting Children and Youth training: add people when they\u2019re called, send reminders, and review the list at every ward council',
      'Process move-ins and move-outs (request and send records)',
      'Review the Quarterly Report with the bishop and submit it before the 15th after each quarter',
      'Record the ward council and bishopric meeting minutes in Google Drive, and review them in bishopric meeting and at the next ward council',
      'Keep the yearly ward calendar and enter each event in the Church calendar (calendar.churchofjesuschrist.org) to reserve the building',
      'Attend bishopric meetings and ward council',
      'Oversee the membership and finance clerks'
    ]
  };
  /* Tithing declaration this year: each household's appointment and whether its donor statement went out (due a week before). */
  function tdItems(d) {
    var s = (d && d.settings) || {}, t = today(), y = t.slice(0, 4);
    var appts = ((d && d.interviews) || []).filter(function (i) { return /tithing/i.test(i.type || '') && !/cancel/i.test(i.status || '') && (i.date || '').slice(0, 4) === y; });
    var list = ((d && d.households) || []).map(function (hh) {
      var k = talkName(hh.name), a = appts.filter(function (i) { return talkName(i.person) === k; }).sort(function (p, q) { return p.date < q.date ? -1 : 1; })[0];
      var due = ''; if (a) { var x = parse(a.date); x.setDate(x.getDate() - 7); due = iso(x); }
      return { hh: hh, appt: a, due: due, sent: String(hh.statementSent || '').slice(0, 4) === y, done: !!(a && (a.date < t || /done/i.test(a.status || ''))) };
    });
    return { from: y + '-' + (s.tdStart || '09-01'), to: y + '-' + (s.tdEnd || '12-15'), list: list };
  }
  /* The yearly ward calendar: planned ward events plus the RS/EQ/ward activities, each with whether it's been entered
     (and the building reserved) in the Church calendar. */
  function wardYear(d, year) {
    var y = String(year || today().slice(0, 4)), out = [];
    ((d && d.wardcal) || []).forEach(function (e) { if ((e.date || '').slice(0, 4) === y) out.push({ src: 'wardcal', e: e, date: e.date, title: e.title, org: e.org || 'Ward', owner: e.owner, needs: e.reserve !== 'no', reserved: !!e.reserved }); });
    ((d && d.activities) || []).forEach(function (a) { if ((a.date || '').slice(0, 4) === y && !/cancel/i.test(a.status || '')) out.push({ src: 'activities', e: a, date: a.date, title: a.title, org: a.org || 'Ward', owner: a.inCharge, needs: true, reserved: !!a.reserved }); });
    ((d && d.firesides) || []).forEach(function (f) { if ((f.date || '').slice(0, 4) === y && !/cancel/i.test(f.status || '')) out.push({ src: 'firesides', e: f, date: f.date, title: 'Youth fireside' + (f.topic ? ': ' + f.topic : ''), org: 'Bishop', needs: false, reserved: true }); });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function toReserve(d, days) {
    var t = today(), lim = parse(t); lim.setDate(lim.getDate() + (days || 60)); var until = iso(lim);
    return wardYear(d, t.slice(0, 4)).concat(wardYear(d, String(+t.slice(0, 4) + 1))).filter(function (x) { return x.needs && !x.reserved && x.date >= t && x.date <= until; });
  }
  /* "Bishop, Second Counselor" -> "Bishop Belloli and Brother Epling" using the people list. */
  function whoNames(d, list) {
    return String(list || '').split(',').map(function (x) { x = x.trim(); var p = ((d && d.people) || []).filter(function (q) { return String(q.role || '').toLowerCase() === x.toLowerCase(); })[0]; return p ? p.name : x; }).filter(Boolean).join(' and ');
  }
  /* Opens a meeting's minutes Google Doc (made in Drive if it doesn't exist yet). The tab opens first so pop-up blockers allow it. */
  function openMinutes(kind, date) {
    var w = window.open('', '_blank');
    if (w) w.document.write('<p style="font-family:sans-serif;padding:20px">Opening the minutes in Google Docs\u2026</p>');
    return call('minutesDoc', kind, date).then(function (r) {
      if (w) w.location.href = r.url; else location.href = r.url;
      toast(r.created ? 'Made ' + r.name + ' in Drive' : 'Opened ' + r.name);
      return r;
    }).catch(function (e) { if (w) w.close(); toast(e.message, true); });
  }
  function recentTalk(d, name, date, id) {
    var key = talkName(name), when = parse(date || today()), months = +(((d && d.settings) || {}).spokeMonths || 8);
    if (!key || !when) return null;
    return ((d && d.talks) || []).filter(function (t) {
      var x = parse(t.date); return t.id !== id && x && talkName(t.speaker) === key && Math.abs(when - x) / 864e5 <= months * 30.44;
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0] || null;
  }
  function checkSpeaker(d, o) {
    var r = recentTalk(d, o.speaker, o.date, o.id);
    if (!r) return Promise.resolve(true);
    var n = Math.round(Math.abs(parse(o.date || today()) - parse(r.date)) / (864e5 * 30.44));
    var when = parse(r.date) > parse(o.date || today()) ? 'is already scheduled to speak on ' + fmt(r.date, true) : 'spoke on ' + fmt(r.date, true) + (n ? ' (about ' + n + ' month' + (n > 1 ? 's' : '') + ' ago)' : '');
    return confirmBox('Spoke recently', o.speaker + ' ' + when + (r.topic ? ' on \u201c' + r.topic + '\u201d' : '') + '. Save anyway?', 'Save anyway');
  }
  function sundays(n, from) { var out = [], d = parse(nextSunday(from)); for (var i = 0; i < n; i++) { out.push(iso(d)); d.setDate(d.getDate() + 7); } return out; }
  function fmtTime(t) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return t || '';
    var hh = +m[1]; return (hh % 12 || 12) + ':' + m[2] + (hh < 12 ? ' AM' : ' PM');
  }

  /* ---------- server ---------- */
  var auth = store.get('auth', null);
  var data = store.get('data', null);
  var renderFn = null, loading = false, curTab = '';

  function configured() { return W.api && W.api.indexOf('PASTE_') !== 0; }

  function call(fn) {
    var args = [].slice.call(arguments, 1);
    return fetch(W.api, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
      body: JSON.stringify({ fn: fn, args: args, pass: auth && auth.pass, user: auth && auth.user })
    }).then(function (r) { return r.json(); }, function () { throw new Error('Can\'t reach the ward app server. Check your connection.'); })
      .then(function (j) {
        if (!j.ok) { if (j.code === 'auth' && store.get('auth', null)) { signOut(true); } throw new Error(j.error || 'Something went wrong'); }
        return j.data;
      });
  }

  function load() {
    if (loading) return Promise.resolve();
    loading = true; syncNote('Updating…');
    return call('all').then(function (d) {
      data = d; store.set('data', d); store.set('at', Date.now()); paint();
    }).catch(function (e) { if (auth) toast(e.message, true); })
      .then(function () { loading = false; syncNote(); });
  }

  function syncNote(t) {
    var el = document.getElementById('sync'); if (!el) return;
    var at = store.get('at', 0);
    el.textContent = t || (at ? 'Updated ' + new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');
  }

  function save(kind, obj) {
    obj = Object.assign({}, obj);
    var list = data[kind] = data[kind] || [];
    var tmp = !obj.id && kind !== 'sundays';
    if (tmp) obj.id = 'tmp' + Date.now();
    if (kind === 'sundays') obj.id = obj.date;
    var at = list.findIndex(function (r) { return r.id === obj.id; });
    if (at >= 0) list[at] = Object.assign({}, list[at], obj); else list.push(obj);
    paint();
    var send = Object.assign({}, obj); if (tmp) delete send.id;
    return call('save', kind, send).then(function (saved) {
      var i = list.findIndex(function (r) { return r.id === obj.id; });
      if (i >= 0) list[i] = saved; else list.push(saved);
      store.set('data', data); paint(); return saved;
    }).catch(function (e) { toast(e.message, true); load(); throw e; });
  }

  function remove(kind, id) {
    data[kind] = (data[kind] || []).filter(function (r) { return r.id !== id; });
    paint();
    return call('remove', kind, id).then(function () { store.set('data', data); })
      .catch(function (e) { toast(e.message, true); load(); });
  }

  /* Limited sign-ins (RS & EQ, Young Men advisers) only get the pages for their calling; the server enforces the same. */
  function limited() { return !!(data && data.role && data.role !== 'bishopric'); }
  function pages() { return (data && data.pages) || ['activities', 'welfare']; }
  var PAGE_NAMES = { rseq: 'RS & EQ', activities: 'Activities', welfare: 'Welfare', calendar: 'Ward calendar', handbook: 'Handbook', youngmen: 'Young Men' };

  function paint() {
    if (!renderFn || !data) return;
    if (limited()) { // a limited sign-in only gets the pages for its calling
      if (pages().indexOf(curTab) < 0) { location.replace(BASE + pages()[0] + '/'); return; }
      var bn = document.querySelector('.bnav'); if (bn) { bn.remove(); document.body.classList.remove('has-nav'); }
    }
    var root = document.getElementById('app');
    var y = window.scrollY;
    root.innerHTML = '';
    add(root, renderFn(data));
    if (limited() && pages().length > 1) {
      var top = root.querySelector('header.top'), pn = h('nav', { class: 'chips noprint', 'aria-label': 'Pages' }, pages().map(function (p) { return h('a', { class: 'chip', style: 'text-decoration:none', href: BASE + p + '/', 'aria-pressed': p === curTab ? 'true' : 'false' }, PAGE_NAMES[p] || p); }));
      if (top && top.nextSibling) root.insertBefore(pn, top.nextSibling); else root.insertBefore(pn, root.firstChild);
    }
    window.scrollTo(0, y);
  }

  /* ---------- sign-in ---------- */
  function gate(msg) {
    var root = document.getElementById('app'); root.innerHTML = '';
    if (!configured()) {
      add(root, h('div', { class: 'gate' }, h('h3', null, 'Almost ready'),
        h('p', { class: 'muted' }, 'This app isn\'t connected to its Google Sheet yet. Follow SETUP.md, then paste the Apps Script Web app URL into config.js.')));
      return;
    }
    var name = h('input', { class: 'in', id: 'gname', autocomplete: 'name', placeholder: 'e.g. Bishop Smith', value: (store.get('lastUser', '') || '') });
    var pass = h('input', { class: 'in', id: 'gpass', type: 'password', autocomplete: 'current-password', placeholder: 'Ward passcode' });
    var err = h('p', { class: 'err' }, msg || '');
    var btn = h('button', { class: 'btn primary', type: 'submit' }, 'Sign in');
    var form = h('form', { class: 'gate', onsubmit: function (e) {
      e.preventDefault();
      if (!name.value.trim() || !pass.value) { err.textContent = 'Enter your name and the passcode.'; return; }
      auth = { user: name.value.trim(), pass: pass.value }; btn.disabled = true; btn.textContent = 'Signing in…';
      call('all').then(function (d) {
        store.set('auth', auth); store.set('lastUser', auth.user); data = d; store.set('data', d); store.set('at', Date.now()); paint(); syncNote();
      }).catch(function (e) { auth = null; btn.disabled = false; btn.textContent = 'Sign in'; err.textContent = e.message; });
    } },
      h('h3', null, (W.name || 'Ward') + ' Bishopric'),
      h('p', { class: 'muted', style: 'margin:0' }, 'For the bishopric and clerks. Relief Society and Elders Quorum presidents: use the activities passcode.'),
      h('div', { class: 'field' }, h('label', { for: 'gname' }, 'Your name'), name),
      h('div', { class: 'field' }, h('label', { for: 'gpass' }, 'Passcode'), pass),
      err, btn);
    add(root, form);
  }

  function signOut(expired) {
    auth = null; store.del('auth'); store.del('data'); data = null;
    gate(expired ? 'Please sign in again.' : '');
  }

  /* ---------- UI helpers ---------- */
  var toastT;
  function toast(msg, bad) {
    var old = document.querySelector('.toast'); if (old) old.remove();
    var t = h('div', { class: 'toast' + (bad ? ' bad' : ''), role: 'status' }, msg);
    document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, bad ? 5000 : 2600);
  }

  function sheet(title, body, buttons) {
    var bg = h('div', { class: 'sheet-bg', onclick: function (e) { if (e.target === bg) close(); } });
    function close() { bg.remove(); document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', esc);
    var box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h3', null, title), body, h('div', { class: 'actions' }, buttons(close)));
    bg.appendChild(box); document.body.appendChild(bg);
    var f = box.querySelector('input,select,textarea'); if (f && matchMedia('(pointer:fine)').matches) f.focus();
    return close;
  }

  function confirmBox(title, msg, yes, danger) {
    return new Promise(function (res) {
      sheet(title, h('p', { style: 'margin:0' }, msg), function (close) {
        return [h('button', { class: 'btn', onclick: function () { close(); res(false); } }, 'Cancel'),
          h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: function () { close(); res(true); } }, yes || 'OK')];
      });
    });
  }

  /* form({ title, fields:[{k,label,type,options,hint,half}], value, onSave(obj), onDelete() }) */
  function form(o) {
    var v = Object.assign({}, o.value || {}), inputs = {};
    var body = h('div', { style: 'display:grid;gap:12px' });
    var row = null;
    o.fields.forEach(function (f) {
      var id = 'f_' + f.k, el;
      if (f.type === 'select') {
        el = h('select', { class: 'in', id: id });
        var opts = (typeof f.options === 'function' ? f.options(v) : f.options) || [];
        if (v[f.k] && opts.indexOf(v[f.k]) < 0 && !opts.some(function (x) { return x && x.v === v[f.k]; })) opts = [v[f.k]].concat(opts);
        opts.forEach(function (x) { var val = typeof x === 'object' ? x.v : x, lab = typeof x === 'object' ? x.t : x; el.appendChild(h('option', { value: val }, lab || '—')); });
        el.value = v[f.k] !== undefined ? v[f.k] : (f.def !== undefined ? f.def : (opts[0] && (opts[0].v !== undefined ? opts[0].v : opts[0])) || '');
      } else if (f.type === 'textarea') {
        el = h('textarea', { class: 'in', id: id, rows: f.rows || 4, placeholder: f.ph || '' }); el.value = v[f.k] || f.def || '';
      } else if (f.type === 'checkbox') {
        el = h('input', { type: 'checkbox', id: id, style: 'width:22px;height:22px' }); el.checked = v[f.k] === 'yes';
      } else {
        el = h('input', { class: 'in', id: id, type: f.type || 'text', placeholder: f.ph || '', list: f.list ? id + '_l' : null, inputmode: f.inputmode || null });
        el.value = v[f.k] !== undefined ? v[f.k] : (f.def || '');
      }
      inputs[f.k] = el;
      var wrap = h('div', { class: 'field' }, h('label', { for: id }, f.label), el, f.hint ? h('div', { class: 'hint' }, f.hint) : null,
        f.list ? h('datalist', { id: id + '_l' }, (typeof f.list === 'function' ? f.list() : f.list).map(function (x) { return h('option', { value: x }); })) : null);
      if (f.type === 'checkbox') { wrap.style.cssText = 'display:flex;align-items:center;gap:10px'; wrap.insertBefore(el, wrap.firstChild); }
      if (f.half) { if (!row) { row = h('div', { class: 'grid2' }); body.appendChild(row); } row.appendChild(wrap); if (row.children.length === 2) row = null; }
      else { row = null; body.appendChild(wrap); }
    });
    if (o.extra) body.appendChild(o.extra);
    sheet(o.title, body, function (close) {
      var b = [];
      if (o.onDelete && (o.value || {}).id) b.push(h('button', { class: 'btn danger left', onclick: function () {
        confirmBox('Delete?', 'This can\'t be undone.', 'Delete', true).then(function (y) { if (y) { close(); o.onDelete(); } });
      } }, 'Delete'));
      b.push(h('button', { class: 'btn', onclick: close }, 'Cancel'));
      b.push(h('button', { class: 'btn primary', onclick: function () {
        var out = Object.assign({}, o.value || {});
        Object.keys(inputs).forEach(function (k) { var el = inputs[k]; out[k] = el.type === 'checkbox' ? (el.checked ? 'yes' : '') : el.value.trim(); });
        var bad = o.fields.filter(function (f) { return f.required && !out[f.k]; })[0];
        if (bad) { toast(bad.label + ' is needed', true); inputs[bad.k].focus(); return; }
        close(); o.onSave(out);
      } }, o.saveText || 'Save'));
      return b;
    });
  }

  function people(filter) {
    return ((data && data.people) || []).filter(function (p) { return !filter || filter.test(p.role || ''); })
      .map(function (p) { return p.name; }).filter(Boolean);
  }

  /* ---------- page shell ---------- */
  var NAV = [['home', 'Home', ''], ['callings', 'Callings', 'callings/'], ['sacrament', 'Sunday', 'sacrament/'], ['talks', 'Talks', 'talks/'], ['agenda', 'Agenda', 'agenda/']];
  /* To-dos the bishopric gives the executive secretary or ward clerk. They are ordinary action items owned by that person
     (or by the role if nobody is listed in Settings), so they also show in Agenda and on that person's Home. */
  function roleTodos(d, role) {
    var who = people(new RegExp('^' + role + '$', 'i'))[0] || role;
    var names = [who.toLowerCase(), role.toLowerCase()];
    var mine = (d.actions || []).filter(function (a) { return names.indexOf(String(a.owner || '').trim().toLowerCase()) >= 0; });
    var open = mine.filter(function (a) { return a.done !== 'yes'; }).sort(function (a, b) { return (a.due || '9999') < (b.due || '9999') ? -1 : 1; });
    var cut = parse(today()); cut.setDate(cut.getDate() - 30); cut = iso(cut);
    var done = mine.filter(function (a) { return a.done === 'yes' && (!a.updated || String(a.updated).slice(0, 10) >= cut); }).sort(function (a, b) { return String(a.updated || '') < String(b.updated || '') ? 1 : -1; });
    var edit = function (a) {
      form({
        title: a ? 'To-do' : 'Add a to-do for ' + who, value: a || { owner: who },
        fields: [
          { k: 'task', label: 'What needs to be done', required: true, type: 'textarea', rows: 2 },
          { k: 'due', label: 'Due (optional)', type: 'date' }
        ],
        onSave: function (o) { save('actions', o).then(function () { toast('Saved'); }); },
        onDelete: a ? function () { remove('actions', a.id); } : null
      });
    };
    var row = function (a) {
      var on = a.done === 'yes';
      return h('div', { class: 'row' + (on ? ' done' : ''), onclick: function () { edit(a); } },
        h('input', { type: 'checkbox', checked: on, style: 'width:22px;height:22px;flex:none', 'aria-label': 'Done: ' + a.task, onclick: function (e) { e.stopPropagation(); save('actions', Object.assign({}, a, { done: on ? '' : 'yes' })).then(function () { toast(on ? 'Back on the list' : 'Done'); }); } }),
        h('div', { class: 'rt' }, h('b', null, a.task), a.due ? h('small', null, 'Due ' + fmt(a.due)) : null),
        !on && a.due && a.due < today() ? h('span', { class: 'pill bad' }, 'Late') : null);
    };
    return { open: open.length, view: [
      h('div', { class: 'hd' }, h('h2', null, 'To-dos' + (open.length ? ' (' + open.length + ')' : '')), h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ To-do')),
      open.length || done.length ? h('div', { class: 'rows' }, open.concat(done).map(row)) : h('p', { class: 'empty' }, 'Nothing to do right now.'),
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Anyone in the bishopric can add one. Check it off when it\u2019s done; crossed-off items stay here for 30 days.')
    ] };
  }

  /* Community help in Idaho Falls, shown on the Resources page, RS & EQ and Welfare. To change one, edit it here.
     n: name, d: what they do, c: who to ask for, p: phone, e: email, a: address, w: when, u: website, l: button name if it isn't a website */
  var HELP_CHECKED = 'December 2026';
  var HELP = [
    ['Start here', [
      { n: '2-1-1 Idaho CareLine', d: 'Free referrals for food, rent, utilities, clothing, shelter and more', p: '211', w: 'Weekdays' }]],
    ['Free food', [
      { n: 'Community Food Basket', d: 'Groceries, up to 6 times every 6 months. Anyone with a food need is welcome.', p: '208-524-0994', a: '351 W 14th St', w: 'Mon 3\u20135 \u00b7 Tue, Wed, Fri 4\u20135 \u00b7 Thu 5\u20136 pm', u: 'https://www.feedidahofalls.org/' },
      { n: 'Idaho Falls Soup Kitchen', d: 'Free hot lunch', p: '208-557-5750', a: '301 S Boulevard', w: 'Noon\u20131 pm. Call to check which days.', u: 'https://ifsoupkitchen.org/community' },
      { n: 'Idaho Falls Rescue Mission dinner', d: 'Free hot dinner every night for anyone', p: '208-552-5575', w: 'About 6 pm. Call for the time and place.', u: 'https://ifrescuemission.org/' },
      { n: 'St. Vincent de Paul food pantry', d: 'Fresh and canned food; ask about other help', p: '208-522-6280', a: '805 S Holmes Ave', w: 'Mon, Wed, Fri 1\u20134 pm', u: 'https://idahofallsstvincentdepaul.org/what-we-do/food-pantry-and-social-services/' },
      { n: 'Salvation Army food pantry', d: 'Choose your own groceries', p: '208-522-7200', a: '605 N Boulevard', w: 'Mon, Tue, Thu 9:30 am\u201312:30 pm. Call about Wed and Fri.', u: 'https://idahofalls.salvationarmy.org/' },
      { n: 'Cornerstone Pentecostal pantry', d: 'Emergency food', p: '208-529-1066', a: '793 Cleveland St', w: 'Thu 10:30 am' },
      { n: 'SNAP (food stamps)', d: 'Monthly help buying groceries', p: '877-456-1233', a: '150 Shoup Ave', u: 'https://healthandwelfare.idaho.gov/services-programs/food-assistance/apply-snap' },
      { n: 'WIC', d: 'Food for pregnant women, new mothers, babies and children under 5 (Eastern Idaho Public Health)', p: '208-522-0310', a: '1250 Hollipark Dr', w: 'Mon\u2013Fri 8\u20135, closed noon\u20131', u: 'https://eiph.id.gov/office-locations/' },
      { n: 'Senior meals', d: 'Hot lunches at the senior center, or delivered to homebound seniors 60 and over', u: 'https://www.ifsccc.org/services' }]],
    ['Shelter & housing', [
      { n: 'CLUB, Inc. (Housing Access Point)', d: 'First call for anyone homeless or about to be', c: 'Robert Swiston, Housing Specialist', p: '208-529-4673', e: 'info@clubinc.org', a: '555 4th Street', w: 'Mon, Tue, Thu, Fri 9\u20135. Call before going.', u: 'https://www.clubinc.org/' },
      { n: 'City of Refuge', d: 'Men\u2019s shelter (Rescue Mission)', p: '208-552-5575', a: '840 Park Ave' },
      { n: 'Ruth House', d: 'Women\u2019s shelter (Rescue Mission main line)', p: '208-745-3352', a: '3130 S Yellowstone Hwy' },
      { n: 'The Haven', d: 'Shelter for women with children (Rescue Mission)', p: '208-523-6413', a: '2480 S Yellowstone Hwy' },
      { n: 'Promise Ridge', d: 'Emergency shelter for women with children', p: '208-346-8320', a: '288 N Ridge Ave' }]],
    ['Rent, utilities & heat', [
      { n: 'EICAP', d: 'Heating bills, weatherization, housing, Head Start and senior services', p: '208-522-5391', a: '935 E Lincoln Rd', w: 'Heating help runs Nov 1 \u2013 Mar 31', u: 'https://www.eicap.org/' },
      { n: 'LIHEAP heating help (EICAP)', d: 'Helps pay winter heating bills for people with low incomes, especially seniors and people with disabilities', p: '208-522-5391', a: '935 E Lincoln Rd', w: 'Nov 1 \u2013 Mar 31', u: 'https://www.eicap.org/wp-content/uploads/LIHEAP-Application.pdf', l: 'Application' },
      { n: 'Salvation Army', d: 'Rent and utility help for a limited number each month', p: '208-522-7200', a: '605 N Boulevard' },
      { n: 'Community Council of Idaho', d: 'Some food, rent and utility help', p: '208-524-0980', a: '1349 S Holmes Ave' }]],
    ['Clothing & furniture', [
      { n: 'St. Vincent de Paul thrift store', d: 'Low-cost clothing and household goods; ask about help with basic needs', p: '208-528-9979', a: '805 S Holmes Ave', w: 'Mon\u2013Sat 9\u20135:30' }]],
    ['Disability & independent living', [
      { n: 'LIFE, Inc.', d: 'Center for Independent Living. Helps people with disabilities live independently; ask about in-home care and help getting services.', p: '208-529-8610', e: 'info@idlife.org', a: '985 S Capital Ave', w: 'Mon\u2013Fri 8\u20135. Call before going.', u: 'https://www.idlife.org/' }]],
    ['Doctor, dentist & medicine', [
      { n: 'Community Family Clinic', d: 'Medical care and counseling, priced by income. Dental: 208-281-1222.', p: '208-528-7655', a: '2100 Alan St', u: 'https://idahocfc.org/' },
      { n: 'FreeMed', d: 'Free or low-cost prescriptions for people without insurance', p: '208-528-6337', a: '301 S Boulevard', w: 'Mon\u2013Thu 9\u20132' }]],
    ['Crisis & safety', [
      { n: '988 Lifeline', d: 'Suicide or mental health crisis. Call or text any time.', p: '988' },
      { n: 'Behavioral Health Crisis Center', d: 'Free mental health and addiction help for adults', p: '208-522-0727', a: '1650 N Holmes Ave', w: 'Open 24 hours' },
      { n: 'Domestic Violence & Sexual Assault Center', d: 'Safety planning, emergency shelter and support', p: '208-235-2412', w: 'Crisis line, 24 hours' }]],
    ['Work, legal, rides & veterans', [
      { n: 'Idaho Department of Labor', d: 'Job listings, training and unemployment', p: '208-557-2500', a: '1515 E Lincoln Rd' },
      { n: 'Idaho Legal Aid', d: 'Free civil legal help, such as housing or family safety', p: '208-524-3660', a: '482 Constitution Way, Suite 101' },
      { n: 'Greater Idaho Falls Transit', d: 'On-demand rides around town', p: '208-999-4438' },
      { n: 'Homeless veterans call center', d: 'For veterans who are homeless or close to it', p: '877-424-3838', w: '24 hours' }]]
  ];
  function helpText(list) { return list.map(function (x) { return [x.n, x.d, x.c && 'Ask for ' + x.c, x.p && 'Call ' + x.p, x.e, x.a && x.a + ', Idaho Falls', x.w].filter(Boolean).join('\n'); }).join('\n\n'); }
  function sendText(text) {
    if (navigator.share) navigator.share({ text: text }).catch(function () { });
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Copied. Paste it in a text or email.'); }, function () { toast('Could not copy', true); });
  }
  /* Builds the PDF from HELP, so it always matches the page. */
  var HELP_PDF = 'Idaho Falls Community Resources.pdf';
  /* The PDF's color and symbol for each section, drawn on a 24 x 24 grid. M: move, L: line, C: curve, Z: close, O: circle. A section not listed here gets the star. */
  var HELP_ART = {
    'Start here': ['.72 .45 .05', 'M 12 3 L 14.8 8.9 L 21 9.7 L 16.5 14.1 L 17.6 20.5 L 12 17.4 L 6.4 20.5 L 7.5 14.1 L 3 9.7 L 9.2 8.9 Z'],
    'Free food': ['.07 .45 .33', 'M 7 3 L 7 21 M 4 3 L 4 8 C 4 11 10 11 10 8 L 10 3 M 17 21 L 17 3 C 13.5 5 13.5 11 14 13 L 17 13'],
    'Shelter & housing': ['.12 .31 .55', 'M 3 11 L 12 3.5 L 21 11 M 5.5 9 L 5.5 20.5 L 18.5 20.5 L 18.5 9 M 10 20.5 L 10 14 L 14 14 L 14 20.5'],
    'Rent, utilities & heat': ['.76 .29 .07', 'M 12 3 C 13 7 18 9 18 14.5 C 18 18.5 15.3 21 12 21 C 8.7 21 6 18.5 6 14.5 C 6 12 7.5 10.5 8.5 9 C 9 11 10 11.5 10.5 11.5 C 11.5 9 10.5 6 12 3 Z'],
    'Clothing & furniture': ['.4 .27 .66', 'M 8.5 4 L 3 7 L 5 11.5 L 7.5 10.5 L 7.5 20 L 16.5 20 L 16.5 10.5 L 19 11.5 L 21 7 L 15.5 4 C 15 6.5 9 6.5 8.5 4 Z'],
    'Disability & independent living': ['.05 .42 .52', 'O 10.5 4.5 1.8 M 10.5 8.5 L 10.5 14 L 15.5 14 L 18 19.5 M 10.5 10.8 L 15 10.8 M 7.5 11.8 C 4 13.5 3.8 17.8 6.3 19.9 C 9 22 13.3 21 14.3 17.6'],
    'Doctor, dentist & medicine': ['.75 .13 .2', 'M 9.5 4 L 14.5 4 L 14.5 9.5 L 20 9.5 L 20 14.5 L 14.5 14.5 L 14.5 20 L 9.5 20 L 9.5 14.5 L 4 14.5 L 4 9.5 L 9.5 9.5 Z'],
    'Crisis & safety': ['.7 .16 .42', 'M 12 20 C 4 14.5 3 11 3 8.8 C 3 4.5 9.5 2.8 12 7.5 C 14.5 2.8 21 4.5 21 8.8 C 21 11 20 14.5 12 20 Z'],
    'Work, legal, rides & veterans': ['.27 .34 .44', 'M 3.5 8 L 20.5 8 L 20.5 19.5 L 3.5 19.5 Z M 8.5 8 L 8.5 4.5 L 15.5 4.5 L 15.5 8 M 3.5 13 L 20.5 13']
  };
  /* The two help pages for members and leaders. The app only makes a blank PDF; nothing anyone fills in is saved here. To change the wording, edit it here.
     h: heading (symbol, words), p: paragraph, n: numbered step, b: bullet, c: checkbox (words, width of a blank to type in), cc: checkboxes in two columns, f: blanks, note: shaded side note, t: table, page: new page. **Two stars** make bold. */
  var PAPERS = {
    member: {
      n: 'Temporal Assistance and Self-Reliance', d: 'One page for members: how Church help works and ways to serve', sub: 'Grandview Ward', foot: 'Private: we keep requests confidential, and ask you to do the same.',
      v: [
        ['p', 'King Benjamin asked, \u201cAre we not all beggars?\u201d (Mosiah 4:19). We all depend on God, and we all need help at times.'],
        ['h', 'sprout', 'What Church help is for'],
        ['p', 'The purpose of Church assistance is to **sustain life, not lifestyle**. It helps with basic needs, and it is **meant to be temporary** while we work together toward self-reliance.'],
        ['h', 'people', 'Family and community first'],
        ['p', 'Start with your own means, extended family and our **Community Resources list**. Just knowing what\u2019s out there is the key, and sometimes Church assistance isn\u2019t needed. We will help you look.'],
        ['h', 'form', 'How it works'],
        ['n', '**Talk with us.** Contact the elders quorum president, Relief Society president or bishop. If the need is urgent, tell us right away, and we\u2019ll help you with the form.'],
        ['n', '**Fill out the Self-Reliance Plan first.** We\u2019ll send you the PDF. Please return it right away.'],
        ['n', '**Meet with your EQ or RS president** to review your plan and go over resources.'],
        ['n', '**Your president talks with the bishop,** who decides what help is given and for how long.'],
        ['n', '**Talk about ways to serve.** It depends on you and your situation. See the ideas below.'],
        ['n', '**Review each month** with your president while help continues.'],
        ['h', 'food', 'Food before cash'],
        ['p', 'We help with food and basic goods first, so your own money can go to other bills. We avoid giving cash. If other help is approved, we pay the business directly when possible.'],
        ['h', 'gift', 'Fast offerings are sacred'],
        ['p', 'Members fast and give so that others can have food, housing and other basics. These are **sacred funds**, used with care. They \u201cmay not be used to pay consumer debt\u201d (Handbook 22.5.2.2), such as credit cards and personal loans, or debts from a failed business or investment.'],
        ['h', 'heart', 'Work and sacrifice'],
        ['p', 'We believe in work, sacrifice and service: \u201cIn the sweat of thy face shalt thou eat bread\u201d (Genesis 3:19). This is not repayment, but we invite everyone who receives help to serve as they are able.'], ['p', '**Here are some ways to give back:**'],
        ['b', '**Attend the ward financial class,** held the first Sunday of each month and on request.'],
        ['b', '**Help clean the church,** Saturdays at 9 am in March, June, September and December.'],
        ['b', '**Volunteer at the Community Food Basket.** Call 208-524-0994 or visit feedidahofalls.org.'],
        ['b', '**Visit your ministering families** and tell us about your experience. You set up the visits.'],
        ['b', '**Live the Golden Rule.** Love your neighbor, and tell us about it if you\u2019d like.']
      ]
    },
    checklist: {
      n: 'EQ and RS Leader Checklist', title: 'Leader Checklist', d: 'Two pages for presidents and counselors. Fill it in on a phone or computer, or print it.', sub: 'Temporal Assistance and Self-Reliance \u00b7 EQ and RS presidents', foot: 'Confidential. The bishop keeps all finished checklists.',
      v: [
        ['f', 'Name or initials:', 'Date started:'], ['f', 'President or counselor:', 'Phone:'],
        ['p', '**Keep it brief.** Don\u2019t write down dollar amounts, account numbers or personal details. If the president is busy, a counselor can help.'],
        ['h', 'people', '1. First talk'],
        ['c', '**Let the bishop know,** and ask if he\u2019d like you to help with the plan.'], ['c', 'Ask what is needed most, and by when.'],
        ['c', '**Urgent?** No food, a shutoff, an eviction or no safe place to stay: **call the bishop today.**'],
        ['c', 'Send the Self-Reliance Plan and the Community Resources list.'], ['c', 'Share the Temporal Assistance and Self-Reliance page.'], ['c', 'Set a time to meet. Date:', 130],
        ['note', '**Side note: if someone isn\u2019t safe.** In danger, call 911. Abuse at home: Domestic Violence & Sexual Assault Center, 24 hours, 208-235-2412. Thoughts of suicide or a mental health crisis: call or text 988.'],
        ['h', 'form', '2. Review the Self-Reliance Plan together'],
        ['c', 'The form is filled out. Help with any part that is hard.'], ['c', 'Go over income, expenses, and bills that are due or past due.'],
        ['c', 'Talk about what they can do themselves and how extended family can help.'], ['c', 'Pick one or two goals, such as a job, a budget or schooling.'],
        ['h', 'food', '3. Go over resources'],
        ['p', 'Check each one they will contact. Details are on the Community Resources list.'],
        ['cc', '2-1-1 CareLine: 211', 'LIHEAP heating help: 208-522-5391'], ['cc', 'Community Food Basket: 208-524-0994', 'Community Family Clinic: 208-528-7655'], ['cc', 'Salvation Army: 208-522-7200', 'FreeMed: 208-528-6337'],
        ['cc', 'SNAP: 877-456-1233', 'LIFE, Inc., disability: 208-529-8610'], ['cc', 'WIC: 208-522-0310', 'Dept. of Labor, jobs: 208-557-2500'], ['cc', 'CLUB, Inc., housing: 208-529-4673', 'Other:', 170],
        ['page'],
        ['h', 'gift', '4. Talk with the bishop'],
        ['p', 'Only the bishop can approve help. Please don\u2019t promise anything before he decides.'],
        ['c', 'Share the plan, the resources tried and what is still needed.'], ['c', 'Food and basic goods come first. For any bill, bring a copy and the business to pay.'],
        ['c', 'No credit cards, personal loans, or debts from a failed business or investment.'], ['c', 'The bishop has decided, and the family knows.'], ['f', 'Next step:', 'Date:'],
        ['h', 'heart', '5. Talk about ways to serve'],
        ['p', 'This depends on the person. Invite them to pick something that fits their health, time and situation. Not everyone will be able to, and that\u2019s okay.'],
        ['c', 'Attend the ward financial class (first Sunday of each month and on request)'], ['c', 'Help clean the church (Saturdays at 9 am in March, June, September and December)'],
        ['c', 'Volunteer at the Community Food Basket (208-524-0994)'], ['c', 'Visit their ministering families'], ['c', 'Live the Golden Rule: love and serve a neighbor'], ['c', 'Something else that fits:', 280], ['c', 'Not right now. Talk about it again at a monthly review.'],
        ['h', 'sprout', '6. Review monthly while help continues'],
        ['t', 5, ['Date', 60], ['Help still needed?', 130], ['Resources used', 120], ['Service', 86], ['Next step', 120]],
        ['c', 'Still need help? Update the plan and talk with the bishop again.'], ['c', 'Help has ended? Celebrate, keep in touch, and **give this checklist to the bishop.**']
      ]
    }
  };
  var PAPER_ART = {
    sprout: ['.07 .45 .33', 'M 12 21 L 12 11 M 12 14 C 12 9 8 7 4 7 C 4 12 8 14 12 14 M 12 11 C 12 6.5 15.5 4 20 4 C 20 9 16.5 11 12 11'],
    people: ['.05 .42 .52', 'O 8.5 8 3 O 16.5 9 2.3 M 2.8 19.5 C 2.8 12.5 14.2 12.5 14.2 19.5 M 16 14.3 C 19 14 21.2 16 21.2 19.5'],
    form: ['.12 .31 .55', 'M 6 5 L 18 5 L 18 21 L 6 21 Z M 9.5 3 L 14.5 3 L 14.5 7 L 9.5 7 Z M 9 12 L 15 12 M 9 16 L 15 16'],
    food: ['.76 .29 .07', HELP_ART['Free food'][1]],
    gift: ['.54 .35 0', 'M 3 8 L 21 8 L 21 12 L 3 12 Z M 5 12 L 5 20.5 L 19 20.5 L 19 12 M 12 8 L 12 20.5 M 12 8 C 6 8 6 2.5 9 3 C 11 3.5 12 6 12 8 C 12 6 13 3.5 15 3 C 18 2.5 18 8 12 8'],
    heart: ['.7 .16 .42', HELP_ART['Crisis & safety'][1]]
  };
  function helpPdf(paper) {
    var wid = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
    var pages = [], cur, y, L = 48, R = 564;
    function enc(s) { return String(s).replace(/[\u2018\u2019]/g, '\x92').replace(/\u2013/g, '\x96').replace(/\u2014/g, '\x97').replace(/\u201c/g, '\x93').replace(/\u201d/g, '\x94').replace(/[^\x20-\x7e\x92-\x97\xa0-\xff]/g, '?'); }
    function esc(s) { return s.replace(/([\\()])/g, '\\$1'); }
    function width(s, z) { var t = 0; for (var i = 0; i < s.length; i++) t += wid[s.charCodeAt(i) - 32] || 556; return t * z / 1000; }
    function text(s, x, z, bold, rgb) { cur.s += 'BT /F' + (bold ? 2 : 1) + ' ' + z + ' Tf ' + rgb + ' rg ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' Td (' + esc(s) + ') Tj ET\n'; }
    function circle(x, y, r) { var k = r * .5523, p = function () { return [].map.call(arguments, function (n) { return n.toFixed(2); }).join(' '); }; return p(x + r, y) + ' m ' + p(x + r, y + k, x + k, y + r, x, y + r) + ' c ' + p(x - k, y + r, x - r, y + k, x - r, y) + ' c ' + p(x - r, y - k, x - k, y - r, x, y - r) + ' c ' + p(x + k, y - r, x + r, y - k, x + r, y) + ' c '; }
    function symbol(art, x, mid) {
      var z = 12 / 24, ops = art[1].replace(/([MLCZO])([^MLCZO]*)/g, function (_, c, n) { n = n.trim(); return c === 'O' ? circle.apply(null, n.split(' ').map(Number)) : n + ' ' + { M: 'm', L: 'l', C: 'c', Z: 'h' }[c] + ' '; });
      cur.s += art[0] + ' rg ' + circle(x + 10, mid, 10) + 'f\nq ' + z + ' 0 0 ' + -z + ' ' + (x + 4) + ' ' + (mid + 6).toFixed(1) + ' cm 1 1 1 RG 2 w 1 J 1 j ' + ops + 'S Q\n';
    }
    function rule(w, rgb) { cur.s += rgb + ' RG ' + w + ' w ' + L + ' ' + y.toFixed(1) + ' m ' + R + ' ' + y.toFixed(1) + ' l S\n'; }
    function link(x, w, url) { cur.a.push('<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[' + [x, y - 3, x + w, y + 10].map(function (n) { return n.toFixed(1); }).join(' ') + ']/A<</S/URI/URI(' + esc(url) + ')>>>>'); }
    function page() { cur = { s: '', a: [], f: [] }; pages.push(cur); y = 752; }
    function wrap(s, max) { var out = [], line = ''; enc(s).split(' ').forEach(function (w) { var t = line ? line + ' ' + w : w; if (line && width(t, 10.5) > max) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; }
    var BLUE = '.12 .31 .55', INK = '0 0 0', GRAY = '.27 .27 .27';
    /* ---- draws one of PAPERS ---- */
    var bwid = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
    function wide(s, z, bold) { var t = 0; for (var i = 0; i < s.length; i++) t += (bold ? bwid : wid)[s.charCodeAt(i) - 32] || { '\x92': 222, '\x93': 333, '\x94': 333, '\xb7': 278 }[s[i]] || 556; return t * z / 1000; }
    function rich(s, x, max, z, lead) { // wraps words and **bold**; returns where the last line ends
      var bold = false, at = x; y -= lead;
      enc(s).split('**').forEach(function (part) {
        part.split(/( )/).forEach(function (w) { if (!w) return; var n = wide(w, z, bold); if (w !== ' ' && at + n > x + max) { at = x; y -= lead; } if (w !== ' ') text(w, at, z, bold, INK); if (w !== ' ' || at > x) at += n; });
        bold = !bold;
      });
      return at;
    }
    function fill(rgb, x, b, w, t) { cur.s += rgb + ' rg ' + [x, b, w, t].map(function (n) { return n.toFixed(1); }).join(' ') + ' re f\n'; }
    function blank(x, w, tip, t) { t = t || 15; fill('.93 .95 .98', x, y - 4, w, t); cur.f.push(['Tx', x, y - 4, w, t, tip]); }
    function tick(x, tip) { cur.s += '.27 .27 .27 RG 1 w ' + (x + .5) + ' ' + (y - 1).toFixed(1) + ' 10 10 re S\n'; cur.f.push(['Btn', x, y - 1.5, 11, 11, tip]); }
    function plain(s) { return s.replace(/\*\*/g, ''); }
    function drawPaper(p) {
      var num = 0, W = R - L; page();
      cur.s += 'q .75 0 0 -.75 ' + L + ' 756 cm .18 .43 .71 rg 14 0 m 50 0 l 58 0 64 6 64 14 c 64 50 l 64 58 58 64 50 64 c 14 64 l 6 64 0 58 0 50 c 0 14 l 0 6 6 0 14 0 c f 1 1 1 rg ' + circle(32, 7.5, 1.6) + 'f 32 9.5 m 35.2 21.5 l 28.8 21.5 l h f 28.5 21 7 10 re 21 30 22 7 re 11 36 42 14 re 8 51 48 3 re f .18 .43 .71 rg ' + [15, 20, 25, 31, 37, 42, 47].map(function (n) { return n + ' 40 2 7 re '; }).join('') + '31 24 2 5 re f Q\n';
      y = 734; text(enc(p.title || p.n), L + 60, 20, true, BLUE); y = 715; text(enc(p.sub), L + 60, 11, true, '.63 .19 .06'); y = 704;
      p.v.forEach(function (o, i) {
        var k = o[0], prev = (p.v[i - 1] || [])[0], x;
        if (k === 'page') { page(); y = 764; }
        else if (k === 'h') { var art = PAPER_ART[o[1]]; num = 0; y -= 26; symbol(art, L, y + 4.5); text(enc(o[2]), L + 27, 13.5, true, art[0]); y -= 9; rule(1.2, art[0]); y -= 3; }
        else if (k === 'p') { if (prev === 'f') y -= 5; rich(o[1], L, W, 11, 14.5); y -= 2; }
        else if (k === 'n' || k === 'b') { y -= 3.5; x = y; y -= 14.5; text(k === 'n' ? ++num + '.' : '\x95', L, 11, false, INK); y = x; rich(o[1], L + 18, W - 18, 11, 14.5); }
        else if (k === 'c' || k === 'cc') {
          y -= 4; var top = y;
          x = rich(o[1], L + 19, k === 'c' ? W - 19 : W / 2 - 24, 11, 14.5); var low = y; y = top - 14.5; tick(L, plain(o[1])); y = low;
          if (k === 'c' && o[2]) blank(x + 8, o[2], plain(o[1]));
          if (k === 'cc') { y = top; x = rich(o[2], L + W / 2 + 19, W / 2 - 24, 11, 14.5); tick(L + W / 2, o[2]); if (o[3]) blank(x + 8, o[3], o[2]); y = low; }
        }
        else if (k === 'f') { y -= 21; [o[1], o[2]].forEach(function (s, j) { var at = L + j * W / 2, n = wide(s, 11, false) + 7; text(enc(s), at, 11, false, INK); blank(at + n, W / 2 - n - (j ? 0 : 14), s); }); }
        else if (k === 'note') { y -= 10; fill('.95 .96 .97', L, y - 39, W, 39); fill('.75 .13 .2', L, y - 39, 3, 39); y -= 2; rich(o[1], L + 12, W - 20, 10, 14); y -= 7; }
        else if (k === 't') {
          var cols = o.slice(2), at = L; y -= 26; fill('.07 .45 .33', L, y, W, 20);
          cols.forEach(function (c) { y += 6.5; text(c[0], at + 5, 10, true, '1 1 1'); y -= 6.5; at += c[1]; });
          for (var r = 0; r < o[1]; r++) { y -= 26; at = L; cols.forEach(function (c) { cur.s += '.6 .6 .6 RG .6 w ' + at + ' ' + y.toFixed(1) + ' ' + c[1] + ' 26 re S\n'; y += 5.5; blank(at + 1.5, c[1] - 3, c[0], 23); y -= 5.5; at += c[1]; }); }
          y -= 5;
        }
      });
    }
    if (paper) drawPaper(paper); else {
    page(); y = 738; text('Community Resources', L, 22, true, BLUE);
    y -= 17; text(enc('Local help in Idaho Falls. Hours change, so call before going. In an emergency, call 911.'), L, 10.5, false, INK); y -= 10;
    HELP.forEach(function (g) {
      var art = HELP_ART[g[0]] || HELP_ART['Start here'];
      g[1].forEach(function (x, i) {
        var lines = wrap(x.d + (x.c ? '. Ask for ' + x.c + '.' : ''), 405).map(function (s) { return [s, INK]; })
          .concat(wrap([x.a, x.w].filter(Boolean).join(' \u00b7 '), 405).map(function (s) { return [s, GRAY]; }));
        var tall = 24 + lines.length * 13.2 + (x.u || x.e ? 13.2 : 0);
        if (y - tall - (i ? 0 : 34) < 44) page();
        if (!i) { y -= 25; symbol(art, L, y + 4.5); text(enc(g[0]), L + 27, 13.5, true, art[0]); y -= 9; rule(1.2, art[0]); }
        y -= 14; text(enc(x.n), L, 10.5, true, INK);
        if (x.p) { var pw = width(x.p, 12); text(x.p, R - pw, 12, true, BLUE); link(R - pw, pw, 'tel:' + x.p.replace(/\D/g, '')); }
        lines.forEach(function (l) { y -= 13.2; text(l[0], L, 10.5, false, l[1]); });
        if (x.u || x.e) {
          y -= 13.2; var at = L;
          [x.u && [(x.l ? x.l + ': ' : '') + x.u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], x.u], x.e && [x.e, 'mailto:' + x.e]].filter(Boolean).forEach(function (l) {
            var w = width(l[0], 10.5); text(l[0], at, 10.5, false, BLUE); link(at, w, l[1]); at += w + 14;
          });
        }
        y -= 6; rule(.4, '.8 .8 .8');
      });
    });
    }
    var objs = ['<</Type/Catalog/Pages 2 0 R>>', '', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>', '<</Title(' + (paper ? paper.n : 'Idaho Falls Community Resources') + ')>>'], kids = [], fields = [];
    var mark = function (box, ops) { objs.push('<</Type/XObject/Subtype/Form/BBox[0 0 ' + box + ']/Length ' + ops.length + '>>stream\n' + ops + '\nendstream'); return objs.length + ' 0 R'; }, sq = '1 1 1 rg .27 .27 .27 RG 1 w .5 .5 10 10 re B ', off, on;
    if (pages.some(function (p) { return p.f.length; })) { off = mark('11 11', sq); on = mark('11 11', sq + '.12 .31 .55 RG 1.8 w 1 J 1 j 2.6 5.6 m 4.7 3.2 l 8.5 8.2 l S'); }
    pages.forEach(function (p, i) {
      cur = p; y = 26; text(enc(paper ? paper.foot : 'Idaho Falls community resources \u00b7 ' + HELP_CHECKED), L, paper ? 10 : 9, !!paper, GRAY);
      var n = 'Page ' + (i + 1) + ' of ' + pages.length; if (pages.length > 1) text(n, R - width(n, 9), 9, false, GRAY);
      p.f.forEach(function (w) {
        var tick = w[0] === 'Btn';
        objs.push('<</Type/Annot/Subtype/Widget/F 4/FT/' + w[0] + '/T(f' + (fields.length + 1) + ')/TU(' + esc(enc(w[5])) + ')/Rect[' + [w[1], w[2], w[1] + w[3], w[2] + w[4]].map(function (n) { return n.toFixed(1); }).join(' ') + ']' + (tick ? '/MK<</CA(4)>>/DA(/ZaDb 10 Tf .12 .31 .55 rg)/V/Off/AS/Off/AP<</N<</Off ' + off + '/Yes ' + on + '>>>>' : '/DA(/F1 10 Tf 0 g)') + '>>');
        fields.push(objs.length + ' 0 R'); p.a.push(objs.length + ' 0 R');
      });
      objs.push('<</Length ' + p.s.length + '>>stream\n' + p.s + '\nendstream');
      objs.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ' + objs.length + ' 0 R/Annots[' + p.a.join(' ') + ']>>');
      kids.push(objs.length + ' 0 R');
    });
    objs[1] = '<</Type/Pages/Count ' + kids.length + '/Kids[' + kids.join(' ') + ']>>';
    if (fields.length) objs[0] = '<</Type/Catalog/Pages 2 0 R/AcroForm<</Fields[' + fields.join(' ') + ']/DA(/F1 10 Tf 0 g)/DR<</Font<</F1 3 0 R/ZaDb<</Type/Font/Subtype/Type1/BaseFont/ZapfDingbats>>>>>>>>>>';
    var out = '%PDF-1.4\n', at = [];
    objs.forEach(function (o, i) { at.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + at.map(function (n) { return ('000000000' + n).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size ' + (objs.length + 1) + '/Root 1 0 R/Info 5 0 R>>\nstartxref\n' + xref + '\n%%EOF';
    var bytes = new Uint8Array(out.length); for (var i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i);
    return new Blob([bytes], { type: 'application/pdf' });
  }
  function downloadPdf(paper) {
    var url = URL.createObjectURL(helpPdf(paper)), a = h('a', { href: url, download: paper ? paper.n + '.pdf' : HELP_PDF });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 60e3);
  }
  /* Phones: the share sheet attaches the PDF to an email or text. Computers: download it and open a new email, since a web page can't attach a file. */
  function emailPdf(paper, subject, message) {
    var name = subject || (paper ? paper.n : 'Idaho Falls community resources'), body = message || (paper ? 'Here is ' + name + ' from ' + (W.name || 'the ward') + '.' : 'Here is a list of local help in Idaho Falls. Hours change, so call before going. In an emergency, call 911.');
    var file = null; try { file = new File([helpPdf(paper)], paper ? paper.n + '.pdf' : HELP_PDF, { type: 'application/pdf' }); } catch (e) { }
    if (file && matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share(message ? { files: [file], title: name, text: message } : { files: [file], title: name }).catch(function () { }); return; }
    downloadPdf(paper); toast('PDF downloaded. Attach it to the email.');
    setTimeout(function () { location.href = 'mailto:?subject=' + encodeURIComponent(name) + '&body=' + encodeURIComponent(body); }, 800);
  }
  function papers(keys) {
    return h('div', { class: 'rows' }, keys.map(function (k) {
      var p = PAPERS[k];
      return h('div', { class: 'row noprint', style: 'cursor:default;align-items:flex-start;flex-wrap:wrap' },
        h('div', { class: 'rt', style: 'flex:1 1 220px' }, h('b', null, p.n), h('small', null, p.d)),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' },
          h('button', { class: 'btn sm primary', 'aria-label': 'Download ' + p.n, onclick: function () { downloadPdf(p); } }, 'Download PDF'),
          h('button', { class: 'btn sm', 'aria-label': 'Email ' + p.n, onclick: function () { emailPdf(p); } }, 'Email PDF')));
    }));
  }
  function resources() {
    return [
      h('div', { class: 'hd' }, h('h2', null, 'Community resources'), h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end' },
        h('button', { class: 'btn primary noprint', onclick: function () { downloadPdf(); } }, 'Download PDF'), h('button', { class: 'btn noprint', onclick: function () { emailPdf(); } }, 'Email PDF'), h('button', { class: 'btn noprint', onclick: function () { window.print(); } }, 'Print'))),
      h('p', { class: 'muted', style: 'font-size:.88rem;margin:0' }, 'Help in Idaho Falls for anyone who needs it. Checked ' + HELP_CHECKED + '. Hours change, so call before sending someone. In an emergency, call 911.')
    ].concat(HELP.map(function (g) {
      return [h('div', { class: 'hd' }, h('div', { class: 'grp', style: 'margin:6px 2px' }, g[0]), h('button', { class: 'btn sm noprint', 'aria-label': 'Share ' + g[0], onclick: function () { sendText(g[0] + '\n\n' + helpText(g[1])); } }, 'Share list')),
        h('div', { class: 'rows' }, g[1].map(function (x) {
          return h('div', { class: 'row', style: 'cursor:default;align-items:flex-start;flex-wrap:wrap' },
            h('div', { class: 'rt', style: 'flex:1 1 220px' }, h('b', null, x.n), h('small', null, x.d), x.c ? h('small', null, 'Ask for ' + x.c) : null, x.w ? h('small', null, x.w) : null,
              x.a ? h('small', null, h('a', { style: 'color:var(--accent-dark)', target: '_blank', rel: 'noopener', href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(x.a + ', Idaho Falls, ID') }, x.a)) : null),
            h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' },
              x.p ? h('a', { class: 'btn sm primary', href: 'tel:' + x.p.replace(/\D/g, '') }, x.p) : null,
              x.e ? h('a', { class: 'btn sm noprint', href: 'mailto:' + x.e }, 'Email') : null,
              x.u ? h('a', { class: 'btn sm noprint', href: x.u, target: '_blank', rel: 'noopener' }, x.l || 'Website') : null,
              h('button', { class: 'btn sm noprint', 'aria-label': 'Share ' + x.n, onclick: function () { sendText(helpText([x])); } }, 'Share')));
        }))];
    }));
  }

  function nav(current) {
    var n = h('nav', { class: 'bnav noprint', 'aria-label': 'Main' }, h('ul', null, NAV.map(function (t) {
      return h('li', null, h('a', { href: BASE + t[2], 'aria-current': t[0] === current ? 'page' : null, html: svg(t[0]) + '<span>' + t[1] + '</span>' }));
    })));
    document.body.appendChild(n); document.body.classList.add('has-nav');
    if (matchMedia('(pointer:coarse)').matches) {
      var typing = function (el) { return el && /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el && el.tagName === 'INPUT' && !/checkbox|radio|button|submit/.test(el.type)); };
      document.addEventListener('focusin', function (e) { if (typing(e.target)) document.body.classList.add('kb-open'); });
      document.addEventListener('focusout', function () { setTimeout(function () { if (!typing(document.activeElement)) document.body.classList.remove('kb-open'); }, 60); });
    }
  }

  function header(title, sub, opts) {
    opts = opts || {};
    return h('header', { class: 'top' },
      h('a', { class: 'logo', href: limited() ? BASE + pages()[0] + '/' : BASE, 'aria-label': 'Home', html: LOGO }),
      h('div', null, opts.back !== false && title && !limited() ? h('a', { class: 'back', href: BASE }, '‹ Home') : null, h('h1', null, title || (W.name || 'Ward')), h('div', { class: 'sub' }, sub || (W.stake || ''))),
      limited() ? h('span') : h('a', { class: 'gear', href: BASE + 'settings/', 'aria-label': 'Settings', html: svg('settings') }));
  }

  function start(tab, render) {
    renderFn = render; curTab = tab;
    if (!limited()) nav(tab);
    var go = function () {
      if (!auth || !configured()) return gate();
      if (data) paint();
      else document.getElementById('app').innerHTML = '<p class="empty">Loading…</p>';
      load();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && auth && Date.now() - store.get('at', 0) > 60e3) load();
    });
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(BASE + 'sw.js').catch(function () { });

  window.App = {
    h: h, svg: svg, start: start, paint: paint, header: header, load: load, call: call, save: save, remove: remove,
    form: form, sheet: sheet, confirm: confirmBox, toast: toast, signOut: function () { signOut(false); },
    people: people, me: function () { return auth && auth.user; }, data: function () { return data; },
    iso: iso, parse: parse, today: today, fmt: fmt, fmtTime: fmtTime, daysUntil: daysUntil, nextSunday: nextSunday, sundays: sundays, days: days, addMin: addMin, fast: fastSunday, conducting: conducting, recentTalk: recentTalk, checkSpeaker: checkSpeaker, talkName: talkName, youthItems: youthItems, childItems: childItems, tdItems: tdItems, ASSIGNMENTS: ASSIGNMENTS, roleTodos: roleTodos, theme: theme, resources: resources, papers: papers, sendPaper: function (k, subject, message) { emailPdf(PAPERS[k], subject, message); }, openMinutes: openMinutes, whoNames: whoNames, wardYear: wardYear, toReserve: toReserve, limited: limited, pages: pages,
    DAYS: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    by: function (k, desc) { return function (a, b) { var x = a[k] || '', y = b[k] || ''; return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1); }; }
  };
})();
