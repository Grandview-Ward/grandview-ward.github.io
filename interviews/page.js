/* Bishop's appointments: open slots on appointment nights (Settings), plus any other interview.
   Scheduling only. Each one is also put on the bishopric Google Calendar. */
(function () {
  var h = App.h;
  var TYPES = ['Temple recommend', 'Tithing declaration', 'Youth interview', 'Calling', 'Setting apart', 'Ordination / priesthood', 'Mission / endorsement', 'Welfare / self-reliance', 'General appointment', 'Other'];
  var STATUS = ['Scheduled', 'Done', 'No show', 'Canceled'];
  var who = '', showPast = false;

  function mins(t) { var m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(String(t || '').trim()); if (!m) return null; var hh = +m[1]; if (m[3]) hh = hh % 12 + (/pm/i.test(m[3]) ? 12 : 0); return hh * 60 + +m[2]; }
  function hhmm(v) { return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); }
  function bishop() { return App.people(/^bishop$/i)[0] || App.people(/bishop/i)[0] || ''; }
  function live(i) { return !/cancel/i.test(i.status || ''); }

  function edit(it) {
    var s = (App.data() || {}).settings || {};
    it = it || { date: App.today(), length: s.apptLength || '15', status: 'Scheduled', interviewer: bishop() };
    App.form({
      title: it.id ? 'Appointment' : 'Book appointment', value: it,
      fields: [
        { k: 'person', label: 'Member', required: true, ph: 'Full name' },
        { k: 'type', label: 'Type', type: 'select', options: TYPES, half: true },
        { k: 'interviewer', label: 'With', type: 'select', options: function () { var p = App.people(/bishop|counselor|clerk|secretary/i); return p.length ? p : App.people(); }, half: true },
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'time', label: 'Time', type: 'time', required: true, half: true },
        { k: 'length', label: 'Minutes', type: 'select', options: ['10', '15', '20', '30', '45', '60'], half: true },
        { k: 'status', label: 'Status', type: 'select', options: STATUS, half: true },
        { k: 'location', label: 'Where', ph: 'Bishop\'s office', def: 'Bishop\'s office' },
        { k: 'notes', label: 'Scheduling notes', type: 'textarea', rows: 2, hint: 'Logistics only (e.g. "bring parent", "needs ride"). Keep confidential matters out of the app.' }
      ],
      onSave: function (o) { App.save('interviews', o).then(function () { App.toast(s.calendar === 'off' ? 'Saved' : 'Saved and added to the calendar'); }); },
      onDelete: function () { App.remove('interviews', it.id); }
    });
  }

  function pill(st) { return h('span', { class: 'pill ' + (/done/i.test(st) ? 'good' : /cancel|no show/i.test(st) ? 'bad' : '') }, st || 'Scheduled'); }

  function apptRow(i) {
    var m = mins(i.time);
    return h('div', { class: 'row', onclick: function () { edit(i); } },
      h('div', { style: 'width:72px;flex:none;font-weight:700' }, m === null ? (i.time || '') : App.fmtTime(hhmm(m))),
      h('div', { class: 'rt' }, h('b', null, i.person), h('small', null, [i.type, i.interviewer && 'with ' + i.interviewer, (i.length || 15) + ' min'].filter(Boolean).join(' · '))),
      pill(i.status));
  }

  /* One appointment night: every slot from start to end, booked or open. */
  function night(date, d, s) {
    var start = mins(s.apptStart), end = mins(s.apptEnd), step = 15;
    if (start === null) start = 19 * 60 + 30; if (end === null || end <= start) end = start + 90;
    var booked = (d.interviews || []).filter(function (i) { return i.date === date && live(i) && (!who || i.interviewer === who); })
      .sort(function (a, b) { return (mins(a.time) || 0) - (mins(b.time) || 0); });
    var rows = [], t = start, open = 0;
    while (t < end) {
      var here = booked.filter(function (i) { var m = mins(i.time); return m !== null && m >= t && m < t + step; });
      if (here.length) {
        here.forEach(function (i) { rows.push(apptRow(i)); });
        var until = Math.max.apply(null, here.map(function (i) { return mins(i.time) + (+i.length || 15); }));
        t = Math.max(t + step, start + Math.ceil((until - start) / step) * step);
      } else {
        (function (slot) {
          rows.push(h('div', { class: 'row', style: 'min-height:48px', onclick: function () { edit({ date: date, time: hhmm(slot), length: s.apptLength || '15', status: 'Scheduled', interviewer: who || bishop(), location: 'Bishop\'s office' }); } },
            h('div', { style: 'width:72px;flex:none;font-weight:600;color:var(--muted)' }, App.fmtTime(hhmm(slot))),
            h('div', { class: 'rt' }, h('small', null, 'Open')),
            h('span', { class: 'btn sm' }, 'Book')));
        })(t);
        open++; t += step;
      }
    }
    var extra = booked.filter(function (i) { var m = mins(i.time); return m === null || m < start || m >= end; });
    return [h('div', { class: 'grp' }, App.fmt(date) + ' · ' + App.fmtTime(hhmm(start)) + '–' + App.fmtTime(hhmm(end)) + ' · ' + open + ' open'),
      h('div', { class: 'rows' }, rows, extra.map(apptRow))];
  }

  App.start('interviews', function (d) {
    var s = d.settings || {};
    var dow = +(s.apptDay || 2);
    var nights = App.days(dow, 3);
    var people = App.people(/bishop|counselor/i);
    var chip = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': who === k ? 'true' : 'false', onclick: function () { who = k; App.paint(); } }, t); };

    var others = (d.interviews || []).filter(function (i) {
      var n = App.daysUntil(i.date);
      if (n === null || !(showPast ? n < 0 : n >= 0) || (who && i.interviewer !== who)) return false;
      return showPast || nights.indexOf(i.date) < 0 || !live(i);
    }).sort(function (a, b) { var x = a.date + (a.time || ''), y = b.date + (b.time || ''); return (x < y ? -1 : 1) * (showPast ? -1 : 1); });
    var byDay = {};
    others.forEach(function (i) { (byDay[i.date] = byDay[i.date] || []).push(i); });

    return [
      App.header('Appointments', 'Bishop\'s ' + App.DAYS[dow] + ' nights'),
      h('div', { class: 'hd' }, h('div', { class: 'chips' }, chip('', 'Everyone'), people.map(function (p) { return chip(p, p); })),
        h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ Other time')),
      showPast ? null : nights.map(function (n) { return night(n, d, s); }),
      Object.keys(byDay).length ? [h('div', { class: 'hd' }, h('h2', null, showPast ? 'Past appointments' : 'Other appointments')),
        Object.keys(byDay).map(function (k) { return [h('div', { class: 'grp' }, App.fmt(k)), h('div', { class: 'rows' }, byDay[k].map(apptRow))]; })] : (showPast ? h('p', { class: 'empty' }, 'No past appointments.') : null),
      h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showPast = !showPast; App.paint(); } }, showPast ? 'Show upcoming' : 'Show past'),
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Tap an open slot to book it. Appointment nights and slot length are in Settings. ' +
        (s.calendar === 'off' ? 'Calendar sync is off.' : 'Every appointment is added to the bishopric Google Calendar.'))
    ];
  });
})();
