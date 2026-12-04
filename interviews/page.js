/* Interviews: scheduling only. Each one is also put on the bishopric Google Calendar. */
(function () {
  var h = App.h;
  var TYPES = ['Temple recommend', 'Youth interview', 'Calling', 'Ordination / priesthood', 'Mission / endorsement', 'Welfare / self-reliance', 'Tithing / ministering visit', 'Other'];
  var STATUS = ['Scheduled', 'Done', 'No show', 'Canceled'];
  var who = '', showPast = false;

  function edit(it) {
    it = it || { date: App.today(), length: '15', status: 'Scheduled' };
    App.form({
      title: it.id ? 'Interview' : 'Schedule interview', value: it,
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
      onSave: function (o) { App.save('interviews', o).then(function () { App.toast((App.data().settings || {}).calendar === 'off' ? 'Saved' : 'Saved and added to the calendar'); }); },
      onDelete: function () { App.remove('interviews', it.id); }
    });
  }

  App.start('interviews', function (d) {
    var list = (d.interviews || []).filter(function (i) {
      var n = App.daysUntil(i.date);
      return (showPast ? n < 0 : n >= 0) && (!who || i.interviewer === who);
    }).sort(function (a, b) { var x = a.date + (a.time || ''), y = b.date + (b.time || ''); return (x < y ? -1 : 1) * (showPast ? -1 : 1); });
    var days = {};
    list.forEach(function (i) { (days[i.date] = days[i.date] || []).push(i); });
    var people = App.people(/bishop|counselor/i);
    var chip = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': who === k ? 'true' : 'false', onclick: function () { who = k; App.paint(); } }, t); };
    var pill = function (s) { return h('span', { class: 'pill ' + (/done/i.test(s) ? 'good' : /cancel|no show/i.test(s) ? 'bad' : '') }, s || 'Scheduled'); };

    return [
      App.header('Interviews', 'Schedule'),
      h('div', { class: 'hd' }, h('div', { class: 'chips' }, chip('', 'Everyone'), people.map(function (p) { return chip(p, p); })),
        h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ Schedule')),
      Object.keys(days).length ? Object.keys(days).map(function (k) {
        var n = App.daysUntil(k);
        return [h('div', { class: 'grp' }, (n === 0 ? 'Today · ' : n === 1 ? 'Tomorrow · ' : '') + App.fmt(k)), h('div', { class: 'rows' }, days[k].map(function (i) {
          return h('div', { class: 'row', onclick: function () { edit(i); } },
            h('div', { style: 'width:72px;flex:none;font-weight:700' }, App.fmtTime(i.time)),
            h('div', { class: 'rt' }, h('b', null, i.person), h('small', null, [i.type, i.interviewer && 'with ' + i.interviewer, (i.length || 15) + ' min', i.location].filter(Boolean).join(' · '))),
            pill(i.status));
        }))];
      }) : h('p', { class: 'empty' }, showPast ? 'No past interviews.' : 'Nothing scheduled.'),
      h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showPast = !showPast; App.paint(); } }, showPast ? 'Show upcoming' : 'Show past'),
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, (d.settings || {}).calendar === 'off' ? 'Calendar sync is off (Settings).' : 'Interviews are added to the bishopric Google Calendar, and moved or removed when you change them here.')
    ];
  });
})();
