/* Sacrament meeting planner: one program per Sunday. Speakers come from Talks, ward business from Callings. */
(function () {
  var h = App.h;
  var q = /[?&]d=(\d{4}-\d{2}-\d{2})/.exec(location.search);
  var sel = q ? q[1] : App.nextSunday();

  function shift(n) { var d = App.parse(sel); d.setDate(d.getDate() + 7 * n); sel = App.iso(d); history.replaceState(null, '', '?d=' + sel); App.paint(); }

  function edit(day, d) {
    var names = function () { return App.people(); };
    App.form({
      title: 'Program · ' + App.fmt(sel), value: Object.assign({}, day, { fast: App.fast(d, sel) ? 'yes' : '', conducting: day.conducting || App.conducting(d, sel) }),
      fields: [
        { k: 'fast', label: 'Fast & testimony meeting (first Sundays are checked automatically)', type: 'checkbox' },
        { k: 'presiding', label: 'Presiding', list: names, half: true },
        { k: 'conducting', label: 'Conducting', list: names, half: true },
        { k: 'organist', label: 'Organist', half: true },
        { k: 'chorister', label: 'Chorister', half: true },
        { k: 'invocation', label: 'Invocation', half: true },
        { k: 'benediction', label: 'Benediction', half: true },
        { k: 'openingHymn', label: 'Opening hymn', ph: 'e.g. 2 The Spirit of God', half: true },
        { k: 'sacramentHymn', label: 'Sacrament hymn', half: true },
        { k: 'intermediate', label: 'Intermediate hymn / musical number', half: true },
        { k: 'closingHymn', label: 'Closing hymn', half: true },
        { k: 'announcements', label: 'Announcements', type: 'textarea', rows: 3 },
        { k: 'notes', label: 'Other business / notes for the conductor', type: 'textarea', rows: 3 }
      ],
      onSave: function (o) { o.date = sel; o.fast = o.fast === 'yes' ? 'yes' : 'no'; App.save('sundays', o).then(function () { App.toast('Program saved'); }); }
    });
  }

  function line(label, val) { return val ? h('div', { class: 'pl' }, h('span', null, label), h('b', null, val)) : null; }

  App.start('sacrament', function (d) {
    var day = (d.sundays || []).filter(function (s) { return s.date === sel; })[0] || { date: sel };
    var isFast = App.fast(d, sel);
    var talks = (d.talks || []).filter(function (t) { return t.date === sel; }).sort(function (a, b) { return (+a.order || 9) - (+b.order || 9); });
    var calls = (d.callings || []).filter(function (c) { return c.sustainDate === sel; });
    var rel = calls.filter(function (c) { return c.kind === 'Release'; }), sus = calls.filter(function (c) { return c.kind !== 'Release'; });
    var s = d.settings || {};
    var half = Math.ceil(talks.length / 2);
    var spk = function (t) { return line('Speaker', t.speaker + (t.topic ? ' — ' + t.topic : '')); };

    var program = h('div', { class: 'card program' },
      h('div', { class: 'ptitle' }, h('h3', null, (s.wardName || 'Ward') + ' Sacrament Meeting'), h('div', { class: 'muted' }, App.fmt(sel, true) + (s.meetingTime ? ' · ' + s.meetingTime : ''))),
      line('Presiding', day.presiding), line('Conducting', App.conducting(d, sel)), line('Organist', day.organist), line('Chorister', day.chorister),
      day.announcements ? h('div', { class: 'pl block' }, h('span', null, 'Announcements'), h('div', null, day.announcements)) : null,
      line('Opening hymn', day.openingHymn), line('Invocation', day.invocation),
      calls.length ? h('div', { class: 'pl block' }, h('span', null, 'Ward business'),
        rel.length ? h('div', null, h('i', null, 'Releases: '), rel.map(function (c) { return c.person + ' (' + c.calling + ')'; }).join('; ')) : null,
        sus.length ? h('div', null, h('i', null, 'Sustainings: '), sus.map(function (c) { return c.person + ' (' + c.calling + ')'; }).join('; ')) : null) : null,
      day.notes ? h('div', { class: 'pl block' }, h('span', null, 'Other business'), h('div', null, day.notes)) : null,
      line('Sacrament hymn', day.sacramentHymn),
      h('div', { class: 'pl center' }, h('i', null, 'Administration of the Sacrament')),
      isFast ? h('div', { class: 'pl center' }, h('i', null, 'Bearing of Testimonies')) : [
        talks.slice(0, half).map(spk),
        line(talks.length > 1 ? 'Intermediate hymn' : 'Musical number', day.intermediate),
        talks.slice(half).map(spk)],
      line('Closing hymn', day.closingHymn), line('Benediction', day.benediction));

    return [
      App.header('Sacrament', 'Meeting planner'),
      h('div', { class: 'hd noprint' },
        h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: function () { shift(-1); }, 'aria-label': 'Previous Sunday' }, '‹'),
          h('button', { class: 'chip', 'aria-pressed': 'true' }, App.fmt(sel)),
          h('button', { class: 'chip', onclick: function () { shift(1); }, 'aria-label': 'Next Sunday' }, '›'),
          sel !== App.nextSunday() ? h('button', { class: 'chip', onclick: function () { sel = App.nextSunday(); App.paint(); } }, 'This Sunday') : null),
        h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: function () { window.print(); } }, 'Print'),
          h('button', { class: 'btn primary', onclick: function () { edit(day, d); } }, 'Edit program'))),
      program,
      h('div', { class: 'card noprint' },
        h('div', { class: 'hd' }, h('h3', null, 'Speakers'), h('a', { class: 'btn sm', href: '../talks/?d=' + sel }, isFast ? 'Talks' : '+ Add / invite')),
        talks.length ? talks.map(function (t) {
          return h('div', null, h('b', null, t.speaker), ' ', h('span', { class: 'muted' }, (t.topic || 'No topic') + ' · ' + (t.minutes || '?') + ' min '),
            t.remindedAt ? h('span', { class: 'pill good' }, 'Reminded') : t.sentAt ? h('span', { class: 'pill good' }, 'Invited') : h('span', { class: 'pill warn' }, 'Not invited'));
        }) : h('div', { class: 'muted' }, isFast ? 'Fast Sunday — no assigned speakers.' : 'No speakers yet.')),
      h('p', { class: 'muted noprint', style: 'font-size:.82rem;margin:0' }, 'Ward business lists callings in the Callings tool whose "sustain on" date is this Sunday.'),
      h('style', null, '.program .pl{display:flex;justify-content:space-between;gap:12px;border-bottom:1px dotted var(--line);padding:5px 0}.program .pl span{color:var(--muted)}.program .pl b{text-align:right}.program .pl.block{display:grid;gap:2px}.program .pl.center{justify-content:center}.program .ptitle{text-align:center;margin-bottom:4px}@media print{.program{border:0;padding:0;font-size:13pt}.program .pl span{color:#444}}')
    ];
  });
})();
