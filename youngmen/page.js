/* Young Men: the weekly Tuesday activity. Each planned activity goes on the bishopric Google Calendar. */
(function () {
  var h = App.h;
  var showPast = false;

  function edit(y) {
    var s = (App.data() || {}).settings || {};
    y = Object.assign({ time: s.ymTime || '19:00', length: s.ymLength || '60', location: s.ymLocation || '', status: 'Planned' }, y || {});
    App.form({
      title: y.id ? 'Young Men activity' : 'Plan activity · ' + App.fmt(y.date), value: y,
      fields: [
        { k: 'activity', label: 'Activity', required: true, ph: 'e.g. Basketball, service project, lesson' },
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'time', label: 'Start', type: 'time', required: true, half: true },
        { k: 'length', label: 'Minutes', type: 'select', options: ['45', '60', '75', '90', '120'], half: true },
        { k: 'status', label: 'Status', type: 'select', options: ['Planned', 'Canceled'], half: true },
        { k: 'location', label: 'Where' },
        { k: 'leader', label: 'Who\'s in charge', ph: 'Adviser or quorum president' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 3, ph: 'What to bring, rides, who\'s teaching…' }
      ],
      onSave: function (o) { App.save('youngmen', o).then(function (r) { App.toast(r.eventId ? 'Saved and on the calendar' : 'Saved'); }); },
      onDelete: function () { App.remove('youngmen', y.id); }
    });
  }

  App.start('youngmen', function (d) {
    var s = d.settings || {};
    var list = d.youngmen || [];
    var weeks = App.days(2, 10);
    list.forEach(function (y) { if (y.date && App.daysUntil(y.date) >= 0 && weeks.indexOf(y.date) < 0) weeks.push(y.date); });
    weeks.sort();
    var past = list.filter(function (y) { return y.date && App.daysUntil(y.date) < 0; }).sort(App.by('date', true));

    function card(date) {
      var acts = list.filter(function (y) { return y.date === date; });
      return [h('div', { class: 'grp' }, App.fmt(date)), h('div', { class: 'rows' },
        acts.length ? acts.map(function (y) {
          var off = /cancel/i.test(y.status || '');
          return h('div', { class: 'row' + (off ? ' done' : ''), onclick: function () { edit(y); } },
            h('div', { style: 'width:72px;flex:none;font-weight:700' }, App.fmtTime(y.time)),
            h('div', { class: 'rt' }, h('b', null, y.activity), h('small', null, [y.leader && 'In charge: ' + y.leader, y.location, (y.length || 60) + ' min'].filter(Boolean).join(' · '))),
            off ? h('span', { class: 'pill bad' }, 'Canceled') : y.eventId ? h('span', { class: 'pill good' }, 'On calendar') : null);
        }) : h('button', { class: 'row', onclick: function () { edit({ date: date }); } },
          h('div', { class: 'rt' }, h('b', { style: 'color:var(--muted);font-weight:500' }, 'Not planned yet')), h('span', { class: 'btn sm primary' }, 'Plan')))];
    }

    return [
      App.header('Young Men', 'Tuesday activities · ' + App.fmtTime(s.ymTime || '19:00')),
      h('div', { class: 'hd' }, h('h2', null, 'Next 10 weeks'), h('button', { class: 'btn primary', onclick: function () { edit({ date: App.days(2, 1)[0] }); } }, '+ Activity')),
      weeks.map(card),
      past.length ? h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showPast = !showPast; App.paint(); } }, showPast ? 'Hide past activities' : 'Past activities (' + past.length + ')') : null,
      showPast ? past.map(function (y) { return y.date; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 30).map(card) : null,
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Default time, length and place are in Settings. Each planned activity is added to the bishopric Google Calendar; canceling removes it.')
    ];
  });
})();
