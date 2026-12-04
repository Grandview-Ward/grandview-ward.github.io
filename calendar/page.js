/* Calendar: the bishopric Google Calendar, live. Adding, changing or deleting here changes Google Calendar.
   Appointments, visits and Young Men activities are edited in their own tools so the two stay in step. */
(function () {
  var h = App.h;
  var from = App.today(), span = 42, events = null, loading = false, err = '';
  var TOOL = { interviews: ['../interviews/', 'Appointment'], visits: ['../visits/', 'Visit'], youngmen: ['../youngmen/', 'Young Men'], activities: ['../activities/', 'Ward activity'] };

  function fetchEvents() {
    loading = true; err = ''; App.paint();
    App.call('calList', from, span).then(function (list) { events = list; })
      .catch(function (e) { err = e.message; })
      .then(function () { loading = false; App.paint(); });
  }

  function shift(days) { var d = App.parse(from); d.setDate(d.getDate() + days); from = App.iso(d); fetchEvents(); }

  function edit(e) {
    e = e || { date: from < App.today() ? App.today() : from, time: '19:00', endTime: '20:00' };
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

  App.start('calendar', function () {
    if (!events && !loading && !err) setTimeout(fetchEvents, 0);
    var byDay = {};
    (events || []).forEach(function (e) { (byDay[e.date] = byDay[e.date] || []).push(e); });
    var end = App.parse(from); end.setDate(end.getDate() + span - 1);
    var out = [
      App.header('Calendar', 'Bishopric Google Calendar'),
      h('div', { class: 'hd' },
        h('div', { class: 'chips' }, h('button', { class: 'chip', 'aria-label': 'Earlier', onclick: function () { shift(-28); } }, '‹'),
          h('button', { class: 'chip', 'aria-pressed': 'true' }, App.fmt(from) + ' – ' + App.fmt(App.iso(end))),
          h('button', { class: 'chip', 'aria-label': 'Later', onclick: function () { shift(28); } }, '›'),
          from !== App.today() ? h('button', { class: 'chip', onclick: function () { from = App.today(); fetchEvents(); } }, 'Today') : null),
        h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: fetchEvents }, 'Refresh'), h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ Event')))
    ];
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
