/* Calendar: the bishopric Google Calendar, live. Adding, changing or deleting here changes Google Calendar.
   Appointments, visits and Young Men activities are edited in their own tools so the two stay in step. */
(function () {
  var h = App.h;
  var from = App.today(), span = 42, events = null, loading = false, err = '';
  var TOOL = { firesides: ['../calendar/', 'Youth fireside'], interviews: ['../interviews/', 'Appointment'], visits: ['../visits/', 'Visit'], youngmen: ['../youngmen/', 'Young Men'], activities: ['../activities/', 'Ward activity'] };

  function fetchEvents() {
    loading = true; err = ''; App.paint();
    App.call('calList', from, span).then(function (list) { events = list; })
      .catch(function (e) { err = e.message; })
      .then(function () { loading = false; App.paint(); });
  }

  /* ---------- quarterly youth fireside with the Young Women (bishop's responsibility) ---------- */
  function quarters(n) {
    var t = App.today(), y = Number(t.slice(0, 4)), q = Math.floor((Number(t.slice(5, 7)) - 1) / 3), out = [];
    var pad = function (x) { return (x < 10 ? '0' : '') + x; };
    for (var i = 0; i < n; i++) {
      var qq = (q + i) % 4, yy = y + Math.floor((q + i) / 4);
      var last = new Date(yy, qq * 3 + 3, 0).getDate();
      var mid = new Date(yy, qq * 3 + 1, 1); while (mid.getDay()) mid.setDate(mid.getDate() + 1); mid.setDate(mid.getDate() + 14);
      out.push({ name: 'Q' + (qq + 1) + ' ' + yy, months: ['Jan\u2013Mar', 'Apr\u2013Jun', 'Jul\u2013Sep', 'Oct\u2013Dec'][qq],
        from: yy + '-' + pad(qq * 3 + 1) + '-01', to: yy + '-' + pad(qq * 3 + 3) + '-' + pad(last), suggest: App.iso(mid) });
    }
    return out;
  }
  function firesideIn(d, q) { return (d.firesides || []).filter(function (f) { return f.date >= q.from && f.date <= q.to && !/cancel/i.test(f.status || ''); })[0]; }
  function planFireside(f, q) {
    var isNew = !f || !f.id;
    var ns = App.nextSunday();
    f = f || { date: q.suggest >= App.today() ? q.suggest : ns <= q.to ? ns : App.today(), time: '19:00', length: '60', location: 'Church' };
    App.form({
      title: (isNew ? 'Schedule youth fireside' : 'Youth fireside') + (q ? ' \u00b7 ' + q.name : ''),
      value: f,
      fields: [
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'time', label: 'Start', type: 'time', half: true },
        { k: 'topic', label: 'Topic' },
        { k: 'speaker', label: 'Speaker(s)', half: true },
        { k: 'location', label: 'Where', half: true },
        { k: 'status', label: 'Status', type: 'select', options: ['Planned', 'Confirmed', 'Canceled'], half: true },
        { k: 'length', label: 'Minutes', half: true },
        { k: 'notes', label: 'Notes (refreshments, music, who invites the youth)', type: 'textarea', rows: 3 }
      ],
      onSave: function (o) { App.save('firesides', o).then(function () { App.toast('On the calendar'); fetchEvents(); }); },
      onDelete: isNew ? null : function () { App.remove('firesides', f.id); setTimeout(fetchEvents, 1500); }
    });
  }
  function firesideCard(d) {
    var qs = quarters(4);
    return [h('div', { class: 'hd' }, h('h2', null, 'Youth firesides \u00b7 once a quarter'), h('span', { class: 'pill' }, 'Bishop')),
      h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'Young Men and Young Women together. The bishop is responsible and gets an email reminder.'),
      h('div', { class: 'rows' }, qs.map(function (q) {
        var f = firesideIn(d, q);
        return h('button', { class: 'row', onclick: function () { planFireside(f, q); } },
          h('div', { style: 'width:86px;flex:none' }, h('b', null, q.name), h('small', { style: 'display:block' }, q.months)),
          h('div', { class: 'rt' }, f ? [h('b', null, App.fmt(f.date) + (f.time ? ' \u00b7 ' + App.fmtTime(f.time) : '')), h('small', null, [f.topic, f.speaker].filter(Boolean).join(' \u00b7 ') || 'Topic and speaker not set')] : h('small', null, 'Not scheduled yet')),
          f ? h('span', { class: 'pill good' }, f.status || 'Planned') : h('span', { class: 'pill warn' }, 'Schedule'));
      }))];
  }

  function shift(days) { var d = App.parse(from); d.setDate(d.getDate() + days); from = App.iso(d); fetchEvents(); }

  function edit(e) {
    e = e || { date: from < App.today() ? App.today() : from, time: '19:00', endTime: '20:00' };
    if (e.app === 'firesides') { var fs = (data.firesides || []).filter(function (x) { return x.eventId === e.id; })[0]; if (fs) { planFireside(fs, null); return; } }
    if (e.app && TOOL[e.app]) { location.href = TOOL[e.app][0]; return; }
    if (e.recurring) {
      App.sheet(e.title, h('div', { style: 'display:grid;gap:8px' },
        h('div', { class: 'muted' }, App.fmt(e.date, true) + (e.time ? ' · ' + App.fmtTime(e.time) + '–' + App.fmtTime(e.endTime) : ' · All day')),
        e.location ? h('div', null, e.location) : null,
        h('p', { style: 'margin:0' }, 'This is a repeating event. Change or delete it in Google Calendar so every week stays right.')),
        function (close) { return [h('a', { class: 'btn', href: 'https://calendar.google.com/calendar/r?authuser=ifgrandviewbishopric@gmail.com', target: '_blank', rel: 'noopener' }, 'Open Google Calendar'), h('button', { class: 'btn primary', onclick: close }, 'OK')]; });
      return;
    }
    var v = Object.assign({}, e, { allDay: e.allDay === true || e.allDay === 'yes' ? 'yes' : '' });
    App.form({
      title: e.id ? 'Event' : 'New event', value: v,
      fields: [
        { k: 'title', label: 'Title', required: true },
        { k: 'allDay', label: 'All day', type: 'checkbox' },
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'endDate', label: 'Ends (all-day, optional)', type: 'date', half: true },
        { k: 'time', label: 'Start', type: 'time', half: true },
        { k: 'endTime', label: 'End', type: 'time', half: true },
        { k: 'location', label: 'Where' },
        { k: 'description', label: 'Notes', type: 'textarea', rows: 3 }
      ],
      onSave: function (o) {
        if (o.allDay === 'yes') { o.time = ''; o.endTime = ''; }
        App.toast('Saving to Google Calendar…');
        App.call('calSave', o).then(function () { App.toast('Saved to Google Calendar'); fetchEvents(); }).catch(function (x) { App.toast(x.message, true); });
      },
      onDelete: function () {
        App.call('calDelete', e.id).then(function () { App.toast('Deleted from Google Calendar'); fetchEvents(); }).catch(function (x) { App.toast(x.message, true); });
      }
    });
  }

  /* ---------- yearly ward calendar ---------- */
  var view = 'year', year = App.today().slice(0, 4), yOrg = '';
  var CHURCH_CAL = 'https://www.churchofjesuschrist.org/calendar';
  var ORGS = ['Ward', 'Bishopric', 'Relief Society', 'Elders Quorum', 'Young Women', 'Young Men', 'Primary', 'Sunday School', 'Stake', 'Other'];
  function editWard(e) {
    e = e || { date: year + '-01-01', org: 'Ward', reserve: 'yes' };
    App.form({
      title: e.id ? e.title : 'Add to the ward calendar', value: Object.assign({ reserve: 'yes' }, e, { reserve: e.reserve === 'no' ? '' : 'yes' }),
      fields: [
        { k: 'title', label: 'Event', required: true, ph: 'e.g. Ward Christmas party' },
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'endDate', label: 'Ends (multi-day)', type: 'date', half: true },
        { k: 'time', label: 'Time', type: 'time', half: true },
        { k: 'org', label: 'Organization', type: 'select', options: ORGS, half: true },
        { k: 'location', label: 'Where', ph: 'Church building, park\u2026', half: true },
        { k: 'owner', label: 'Who\u2019s in charge', half: true },
        { k: 'reserve', label: 'Needs the building (enter it in the Church calendar)', type: 'checkbox' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { o.reserve = o.reserve === 'yes' ? 'yes' : 'no'; App.save('wardcal', o).then(function () { App.toast('On the ward calendar'); }); },
      onDelete: e.id ? function () { App.remove('wardcal', e.id); } : null
    });
  }
  function markReserved(x, on) {
    App.save(x.src, Object.assign({}, x.e, { reserved: on ? App.today() : '' })).then(function () { App.toast(on ? 'Marked reserved' : 'Unmarked'); });
  }
  /* 2027 starters from the Master Calendar: ward FHE on the 3rd Thursday, plus the yearly events (dates to adjust). */
  function seedYear(y) {
    var list = [];
    for (var m = 0; m < 12; m++) { var x = new Date(+y, m, 1); while (x.getDay() !== 4) x.setDate(x.getDate() + 1); x.setDate(x.getDate() + 14); list.push({ title: 'Ward FHE', date: App.iso(x), org: 'Ward', reserve: 'yes' }); }
    [['Easter activity', y + '-03-27'], ['Ward activity (spring)', y + '-05-29'], ['Young Men camp', y + '-07-20'], ['Young Women camp', y + '-08-02'], ['Ward activity (summer)', y + '-08-28'],
     ['Tri-ward Halloween party', y + '-10-29'], ['Ward Christmas party', y + '-12-11'], ['Primary program (sacrament meeting)', y + '-09-26'], ['Ward conference (date from the stake)', y + '-01-17']]
      .forEach(function (e) { list.push({ title: e[0], date: e[1], org: /Young Men/.test(e[0]) ? 'Young Men' : /Young Women/.test(e[0]) ? 'Young Women' : /Primary/.test(e[0]) ? 'Primary' : 'Ward', reserve: /conference|Primary program/.test(e[0]) ? 'no' : 'yes', notes: 'Starter date: adjust once it\u2019s set.' }); });
    App.toast('Adding ' + list.length + ' events\u2026');
    list.reduce(function (p, e) { return p.then(function () { return App.call('save', 'wardcal', e); }); }, Promise.resolve())
      .then(function () { return App.load(); }).then(function () { App.toast('Added. Adjust the dates as they\u2019re set.'); });
  }
  function yearCal(d, out, readOnly) {
    var all = App.wardYear(d, year), list = all.filter(function (x) { return !yOrg || x.org === yOrg; });
    var orgs = []; all.forEach(function (x) { if (orgs.indexOf(x.org) < 0) orgs.push(x.org); });
    var need = all.filter(function (x) { return x.needs && !x.reserved && x.date >= App.today(); }).length;
    var owner = App.whoNames(d, (d.settings || {}).calOwner || 'Ward Clerk');
    out.push(h('div', { class: 'hd' },
      h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: function () { year = String(+year - 1); App.paint(); } }, '\u2039'), h('button', { class: 'chip', 'aria-pressed': 'true' }, year), h('button', { class: 'chip', onclick: function () { year = String(+year + 1); App.paint(); } }, '\u203a')),
      readOnly ? h('span') : h('button', { class: 'btn primary', onclick: function () { editWard(); } }, '+ Event')));
    if (!readOnly) out.push(h('div', { class: 'card', style: 'display:grid;gap:6px' },
      h('b', null, need ? need + ' upcoming event' + (need > 1 ? 's' : '') + ' not reserved yet' : 'Everything upcoming is reserved'),
      h('small', { class: 'muted' }, owner + ' keeps this calendar and enters each event in the Church calendar with the Grandview building as the location, which reserves the building. Mark it reserved here once it\u2019s in. He gets a Monday email for anything in the next 60 days that isn\u2019t.'),
      h('div', { class: 'chips' }, h('a', { class: 'btn sm', href: CHURCH_CAL, target: '_blank', rel: 'noopener' }, 'Open the Church calendar'))));
    if (orgs.length > 1) out.push(h('div', { class: 'chips' }, [h('button', { class: 'btn sm' + (yOrg ? '' : ' primary'), onclick: function () { yOrg = ''; App.paint(); } }, 'All')].concat(orgs.map(function (o) { return h('button', { class: 'btn sm' + (yOrg === o ? ' primary' : ''), onclick: function () { yOrg = o; App.paint(); } }, o); }))));
    if (!all.length) {
      out.push(h('p', { class: 'empty' }, 'Nothing on the ' + year + ' ward calendar yet.'));
      if (!readOnly) out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { seedYear(year); } }, 'Start ' + year + ' from the Master Calendar (FHE, camps, parties\u2026)'));
      return;
    }
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], byM = {};
    list.forEach(function (x) { (byM[x.date.slice(5, 7)] = byM[x.date.slice(5, 7)] || []).push(x); });
    Object.keys(byM).sort().forEach(function (mm) {
      out.push(h('div', { class: 'grp' }, MONTHS[+mm - 1]));
      out.push(h('div', { class: 'rows' }, byM[mm].map(function (x) {
        var past = x.date < App.today();
        return h('div', { class: 'row', style: (readOnly ? '' : 'cursor:pointer') + (past ? ';opacity:.6' : ''), onclick: readOnly ? null : function () { if (x.src === 'wardcal') editWard(x.e); else if (x.src === 'activities') location.href = '../activities/'; } },
          h('div', { style: 'width:54px;flex:none;font-weight:700' }, App.fmt(x.date).replace(/^(\w+), \w+ (\d+).*$/, '$1 $2')),
          h('div', { class: 'rt' }, h('b', null, x.title), h('small', null, [x.org, x.e.time && App.fmtTime(x.e.time), x.owner, x.src === 'activities' ? 'from Activities' : ''].filter(Boolean).join(' \u00b7 '))),
          readOnly ? null : !x.needs ? h('span', { class: 'pill' }, x.src === 'firesides' ? 'Fireside' : 'No building') : x.reserved ? h('button', { class: 'btn sm', style: 'color:var(--good)', onclick: function (ev) { ev.stopPropagation(); markReserved(x, false); } }, '\u2713 Reserved')
            : past ? h('span', { class: 'pill' }, 'Past') : h('button', { class: 'btn sm primary', onclick: function (ev) { ev.stopPropagation(); window.open(CHURCH_CAL, '_blank'); markReserved(x, true); } }, 'Reserve'));
      })));
    });
    if (!readOnly) out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Reserve opens the Church calendar and checks it off here. Relief Society, Elders Quorum and ward activities added on the Activities page show up here too.'));
  }

  var data = {};
  App.start('calendar', function (d) {
    data = d || {};
    var viewBtn = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': view === k ? 'true' : 'false', onclick: function () { view = k; App.paint(); } }, t); };
    if (App.limited()) { // RS/EQ and Young Men advisers: the yearly ward calendar, to look at only
      var ro = [App.header('Ward calendar', 'Yearly ward calendar')];
      yearCal(data, ro, true);
      return ro;
    }
    if (view === 'year') {
      var yo = [App.header('Calendar', 'Yearly ward calendar'), h('div', { class: 'chips' }, viewBtn('year', 'Yearly ward calendar'), viewBtn('live', 'Bishopric Google Calendar'))];
      yearCal(data, yo);
      return yo;
    }
    if (!events && !loading && !err && view === 'live') setTimeout(fetchEvents, 0);
    var byDay = {};
    (events || []).forEach(function (e) { (byDay[e.date] = byDay[e.date] || []).push(e); });
    var end = App.parse(from); end.setDate(end.getDate() + span - 1);
    var out = [
      App.header('Calendar', 'Bishopric Google Calendar'), h('div', { class: 'chips' }, viewBtn('year', 'Yearly ward calendar'), viewBtn('live', 'Bishopric Google Calendar')),
      h('div', { class: 'hd' },
        h('div', { class: 'chips' }, h('button', { class: 'chip', 'aria-label': 'Earlier', onclick: function () { shift(-28); } }, '‹'),
          h('button', { class: 'chip', 'aria-pressed': 'true' }, App.fmt(from) + ' – ' + App.fmt(App.iso(end))),
          h('button', { class: 'chip', 'aria-label': 'Later', onclick: function () { shift(28); } }, '›'),
          from !== App.today() ? h('button', { class: 'chip', onclick: function () { from = App.today(); fetchEvents(); } }, 'Today') : null),
        h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: fetchEvents }, 'Refresh'), h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ Event')))
    ];
    out = out.concat(firesideCard(data));
    if (err) out.push(h('p', { class: 'empty', style: 'color:var(--bad)' }, err));
    else if (!events) out.push(h('p', { class: 'empty' }, 'Loading the calendar…'));
    else if (!events.length) out.push(h('p', { class: 'empty' }, 'Nothing on the calendar in these weeks.'));
    else Object.keys(byDay).sort().forEach(function (day) {
      var n = App.daysUntil(day);
      out.push(h('div', { class: 'grp' }, (n === 0 ? 'Today · ' : n === 1 ? 'Tomorrow · ' : '') + App.fmt(day)));
      out.push(h('div', { class: 'rows' }, byDay[day].map(function (e) {
        var tag = e.app && TOOL[e.app] ? h('span', { class: 'pill' }, TOOL[e.app][1]) : e.recurring ? h('span', { class: 'pill warn' }, 'Repeats') : null;
        return h('div', { class: 'row', onclick: function () { edit(e); } },
          h('div', { style: 'width:72px;flex:none;font-weight:700;font-size:.92rem' }, e.allDay ? 'All day' : App.fmtTime(e.time)),
          h('div', { class: 'rt' }, h('b', null, e.title || '(no title)'), h('small', null, [e.allDay ? (e.endDate !== e.date ? 'until ' + App.fmt(e.endDate) : '') : 'until ' + App.fmtTime(e.endTime), e.location].filter(Boolean).join(' · '))),
          tag);
      })));
    });
    if (loading && events) out.push(h('p', { class: 'sync' }, 'Updating…'));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'This is the live Google Calendar for ifgrandviewbishopric@gmail.com. Changes here show up in Google Calendar right away. Appointments, visits, Young Men and ward activities (from the separate Ward Activities calendar) open in their own tools.'));
    out.push(h('a', { class: 'btn', style: 'justify-self:center', href: 'https://calendar.google.com/calendar/r?authuser=ifgrandviewbishopric@gmail.com', target: '_blank', rel: 'noopener' }, 'Open in Google Calendar'));
    return out;
  });
})();
