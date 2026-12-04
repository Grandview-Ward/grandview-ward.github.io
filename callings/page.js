/* Callings & releases: each one moves through its steps until it's recorded in LCR. */
(function () {
  var h = App.h;
  var STEPS = {
    Call: ['Proposed', 'Approved by bishopric', 'Stake approval', 'Extended', 'Accepted', 'Sustained', 'Set apart', 'Recorded in LCR'],
    Release: ['Proposed', 'Approved by bishopric', 'Person informed', 'Released in sacrament', 'Recorded in LCR']
  };
  var ORGS = ['Bishopric', 'Clerks & Secretaries', 'Elders Quorum', 'Relief Society', 'Young Women', 'Aaronic Priesthood', 'Primary', 'Sunday School', 'Music', 'Ward Mission', 'Temple & Family History', 'Activities', 'Other'];
  var filter = 'open';

  function done(c) { return /recorded|declined/i.test(c.status || ''); }
  function steps(c) { return STEPS[c.kind] || STEPS.Call; }
  function next(c) { var s = steps(c), i = s.indexOf(c.status); return i >= 0 && i < s.length - 1 ? s[i + 1] : ''; }

  function edit(c) {
    c = c || { kind: 'Call', status: 'Proposed' };
    App.form({
      title: c.id ? (c.kind === 'Release' ? 'Release' : 'Calling') : 'New calling or release', value: c,
      fields: [
        { k: 'kind', label: 'Type', type: 'select', options: ['Call', 'Release'], half: true },
        { k: 'org', label: 'Organization', type: 'select', options: [''].concat(ORGS), half: true },
        { k: 'person', label: 'Member', required: true, ph: 'Full name' },
        { k: 'calling', label: 'Calling', required: true, ph: 'e.g. Primary teacher (CTR 6)' },
        { k: 'status', label: 'Step', type: 'select', options: STEPS.Call.concat(['Declined']).concat(STEPS.Release.filter(function (s) { return STEPS.Call.indexOf(s) < 0; })) },
        { k: 'assigned', label: 'Who is handling it', type: 'select', options: function () { return [''].concat(App.people()); } },
        { k: 'sustainDate', label: 'Sustain / release in sacrament on', type: 'date', hint: 'It shows up on that Sunday\'s program under ward business.' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 3 }
      ],
      onSave: function (o) { App.save('callings', o).then(function () { App.toast('Saved'); }); },
      onDelete: function () { App.remove('callings', c.id); }
    });
  }

  App.start('callings', function (d) {
    var all = (d.callings || []).slice().sort(App.by('updated', true));
    var list = all.filter(function (c) {
      if (filter === 'open') return !done(c);
      if (filter === 'sustain') return c.sustainDate && App.daysUntil(c.sustainDate) >= 0;
      if (filter === 'setapart') return c.kind !== 'Release' && c.status === 'Sustained';
      if (filter === 'done') return done(c);
      return true;
    });
    var setApart = all.filter(function (c) { return c.kind !== 'Release' && c.status === 'Sustained'; }).length;
    var chip = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': filter === k ? 'true' : 'false', onclick: function () { filter = k; App.paint(); } }, t); };

    var groups = {};
    list.forEach(function (c) { (groups[c.status || 'Proposed'] = groups[c.status || 'Proposed'] || []).push(c); });
    var order = STEPS.Call.concat(STEPS.Release, ['Declined']).filter(function (s, i, a) { return a.indexOf(s) === i; });
    Object.keys(groups).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });

    return [
      App.header('Callings', 'Calls & releases'),
      h('div', { class: 'hd' }, h('div', { class: 'chips' }, chip('open', 'In progress'), chip('sustain', 'To sustain'), chip('setapart', 'Needs to be set apart' + (setApart ? ' (' + setApart + ')' : '')), chip('done', 'Done'), chip('all', 'All')),
        h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ Add')),
      list.length ? order.filter(function (s) { return groups[s]; }).map(function (s) {
        return [h('div', { class: 'grp' }, s + ' (' + groups[s].length + ')'), h('div', { class: 'rows' }, groups[s].map(function (c) {
          var n = next(c);
          return h('div', { class: 'row', onclick: function () { edit(c); } },
            h('div', { class: 'rt' },
              h('b', null, c.person + ' · ', h('span', { class: 'muted', style: 'font-weight:500' }, c.calling)),
              h('small', null, [c.kind === 'Release' ? 'Release' : 'Call', c.org, c.assigned && 'with ' + c.assigned, c.sustainDate && 'sustain ' + App.fmt(c.sustainDate)].filter(Boolean).join(' · '))),
            n ? h('button', { class: 'btn sm', title: 'Move to: ' + n, onclick: function (e) {
              e.stopPropagation(); App.save('callings', Object.assign({}, c, { status: n })).then(function () { App.toast(c.person + ': ' + n); });
            } }, n + ' ›') : h('span', { class: 'pill good' }, 'Done'));
        }))];
      }) : h('p', { class: 'empty' }, filter === 'open' ? 'Nothing in progress. Tap + Add to propose a calling or release.' : filter === 'setapart' ? 'Everyone sustained has been set apart.' : 'Nothing here yet.'),
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Tip: record the final calling in LCR, then tap the last step here so it drops off the list.')
    ];
  });
})();
