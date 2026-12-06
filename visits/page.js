/* Visits: who the bishopric plans to visit. A visit with a date and time goes on the Google Calendar.
   Visit nights (Settings) are shown first; visits with no date wait in "To schedule". */
(function () {
  var h = App.h;
  var PURPOSES = ['Get to know / ministering', 'New move-in welcome', 'Welfare / needs', 'Youth & family', 'Less-active / reaching out', 'Thank you / recognition', 'Other'];
  var STATUS = ['Planned', 'Done', 'Rescheduled', 'Canceled'];
  var REASONS = ['Family not home', 'Family asked to reschedule', 'Sickness in the family', 'Bishopric member unavailable', 'Emergency or conflict', 'Weather', 'Other'];
  var showDone = false, showOff = false;

  function edit(v) {
    var s = (App.data() || {}).settings || {};
    v = v || { status: 'Planned', length: '30', time: s.visitTime || '19:00' };
    App.form({
      title: v.id ? 'Visit' : 'Plan a visit', value: v,
      fields: [
        { k: 'family', label: 'Who to visit', required: true, ph: 'e.g. The Smith family' },
        { k: 'visitors', label: 'Who\'s going', list: function () { return App.people(); }, ph: 'e.g. Bishop & Bro. Hale' },
        { k: 'purpose', label: 'Purpose', type: 'select', options: PURPOSES },
        { k: 'date', label: 'Date (leave blank if not scheduled yet)', type: 'date', half: true },
        { k: 'time', label: 'Time', type: 'time', half: true },
        { k: 'length', label: 'Minutes', type: 'select', options: ['15', '20', '30', '45', '60'], half: true },
        { k: 'status', label: 'Status', type: 'select', options: STATUS, half: true },
        { k: 'cancelReason', label: 'Why canceled', list: REASONS, ph: 'Pick or type a reason' },
        { k: 'location', label: 'Address', ph: 'Optional' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2, hint: 'Logistics only (e.g. "call first", "bring cookies"). Keep confidential matters out of the app.' }
      ],
      onSave: function (o) { if (!/cancel/i.test(o.status || '')) o.cancelReason = ''; if (!o.date) o.time = o.time || ''; App.save('visits', o).then(function (r) { App.toast(r.eventId ? 'Saved and added to the calendar' : 'Saved'); }); },
      onDelete: function () { App.remove('visits', v.id); }
    });
    // the reason only shows when the visit is canceled
    var st = document.getElementById('f_status'), why = document.getElementById('f_cancelReason');
    var wrap = why && why.closest('.field');
    var sync = function () { if (wrap) wrap.style.display = /cancel/i.test(st.value) ? '' : 'none'; };
    if (st && why) { st.addEventListener('change', function () { sync(); if (/cancel/i.test(st.value)) why.focus(); }); sync(); }
  }

  function row(v) {
    var done = /done/i.test(v.status || ''), off = /cancel/i.test(v.status || '');
    return h('div', { class: 'row' + (done ? ' done' : ''), onclick: function () { edit(v); } },
      v.date ? h('div', { style: 'width:72px;flex:none;font-weight:700' }, v.time ? App.fmtTime(v.time) : '—') : null,
      h('div', { class: 'rt' }, h('b', null, v.family), h('small', null, (off ? [v.date && App.fmt(v.date), 'Reason: ' + (v.cancelReason || 'not given')] : [v.purpose, v.visitors && 'with ' + v.visitors, v.location]).filter(Boolean).join(' · '))),
      done ? h('span', { class: 'pill good' }, 'Done') : off ? null : !v.date ? h('span', { class: 'pill warn' }, 'Not scheduled') : null);
  }

  App.start('visits', function (d) {
    var s = d.settings || {};
    var dow = +(s.visitDay || 4);
    var all = (d.visits || []);
    var active = function (v) { return !/done|cancel/i.test(v.status || ''); };
    var todo = all.filter(function (v) { return !v.date && active(v); });
    var nights = App.days(dow, 4);
    var dated = all.filter(function (v) { return v.date && App.daysUntil(v.date) >= 0 && active(v); });
    var extraDays = dated.map(function (v) { return v.date; }).filter(function (x, i, a) { return nights.indexOf(x) < 0 && a.indexOf(x) === i; });
    var dates = nights.concat(extraDays).sort();
    var canceled = all.filter(function (v) { return /cancel/i.test(v.status || ''); }).sort(App.by('date', true));
    var past = all.filter(function (v) { return !/cancel/i.test(v.status || '') && (!active(v) || (v.date && App.daysUntil(v.date) < 0)); }).sort(App.by('date', true));

    return [
      App.header('Visits', App.DAYS[dow] + ' visits'),
      h('div', { class: 'hd' }, h('h2', null, 'To schedule (' + todo.length + ')'), h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ Visit')),
      todo.length ? h('div', { class: 'rows' }, todo.map(row)) : h('p', { class: 'empty' }, 'Add families you want to visit. Give them a date when you\'re ready.'),
      dates.map(function (date) {
        var list = dated.filter(function (v) { return v.date === date; }).sort(App.by('time'));
        return [h('div', { class: 'grp' }, App.fmt(date) + (nights.indexOf(date) >= 0 ? ' · Visit night' : '')),
          h('div', { class: 'rows' }, list.map(row),
            h('button', { class: 'row', onclick: function () { edit({ date: date, time: s.visitTime || '19:00', length: '30', status: 'Planned' }); } }, h('div', { class: 'rt' }, h('small', null, '+ Add visit for ' + App.fmt(date)))))];
      }),
      past.length ? h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showDone = !showDone; App.paint(); } }, showDone ? 'Hide past visits' : 'Past & done visits (' + past.length + ')') : null,
      showDone && past.length ? h('div', { class: 'rows' }, past.slice(0, 60).map(row)) : null,
      canceled.length ? h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showOff = !showOff; App.paint(); } }, showOff ? 'Hide canceled visits' : 'Canceled visits (' + canceled.length + ')') : null,
      showOff && canceled.length ? [h('div', { class: 'grp' }, 'Canceled'), h('div', { class: 'rows' }, canceled.slice(0, 60).map(function (v) {
        var r = row(v);
        r.appendChild(h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); edit({ family: v.family, visitors: v.visitors, purpose: v.purpose, location: v.location, status: 'Planned', length: v.length || '30', time: v.time || s.visitTime || '19:00' }); } }, 'Plan again'));
        return r;
      }))] : null,
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, (s.calendar === 'off' ? 'Calendar sync is off (Settings).' : 'Visits with a date and time go on the bishopric Google Calendar.') + ' Visit night and time are in Settings.')
    ];
  });
})();
