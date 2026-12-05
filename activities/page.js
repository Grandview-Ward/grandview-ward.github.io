/* Ward activities: Relief Society, Elders Quorum and other ward activities on their own Google Calendar.
   The bishopric and the auxiliary presidents (signed in with the activities passcode) can both add them. */
(function () {
  var h = App.h;
  var showPast = false, only = '';
  var ORGS = ['Relief Society', 'Elders Quorum', 'Ward', 'Primary', 'Young Women', 'Young Men', 'Sunday School', 'Other'];

  function orgs(d) { return (d && d.orgs) || ORGS; }

  function edit(a) {
    var d = App.data() || {};
    a = Object.assign({ status: 'Planned', org: only || '' }, a || {});
    App.form({
      title: a.id ? 'Ward activity' : 'Add activity', value: a,
      fields: [
        { k: 'title', label: 'Activity', required: true, ph: 'e.g. Christmas dinner, service project, temple night' },
        { k: 'org', label: 'Organization', type: 'select', options: [{ v: '', t: 'Choose…' }].concat(orgs(d)), required: true },
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'status', label: 'Status', type: 'select', options: ['Planned', 'Canceled'], half: true },
        { k: 'time', label: 'Starts', type: 'time', half: true, hint: 'Leave blank for all day' },
        { k: 'endTime', label: 'Ends', type: 'time', half: true },
        { k: 'location', label: 'Where', ph: 'e.g. Cultural hall' },
        { k: 'inCharge', label: 'Who\'s in charge', ph: 'Name and phone, if you like' },
        { k: 'notes', label: 'Details', type: 'textarea', rows: 3, ph: 'What to bring, sign-ups, childcare…' }
      ],
      onSave: function (o) {
        if (o.endTime && !o.time) { App.toast('Add a start time too, or clear the end time', true); return; }
        only = '';
        App.save('activities', o).then(function (r) { App.toast(r.eventId ? 'Saved and on the activities calendar' : 'Saved'); });
      },
      onDelete: function () { App.remove('activities', a.id); }
    });
  }

  function when(a) {
    if (!a.time) return 'All day';
    return App.fmtTime(a.time) + (a.endTime ? '–' + App.fmtTime(a.endTime) : '');
  }

  function row(a) {
    var off = /cancel/i.test(a.status || '');
    return h('button', { class: 'row' + (off ? ' done' : ''), onclick: function () { edit(a); } },
      h('div', { style: 'width:86px;flex:none' }, h('b', { style: 'display:block' }, App.fmt(a.date).replace(/^\w+, /, '')), h('small', { class: 'muted' }, App.DAYS[App.parse(a.date).getDay()].slice(0, 3) + ' · ' + when(a))),
      h('div', { class: 'rt' }, h('b', null, a.title), h('small', null, [a.org, a.location, a.inCharge && 'In charge: ' + a.inCharge].filter(Boolean).join(' · '))),
      off ? h('span', { class: 'pill bad' }, 'Canceled') : a.eventId ? h('span', { class: 'pill good' }, 'On calendar') : null);
  }

  function byMonth(list) {
    var out = [], cur = '';
    list.forEach(function (a) {
      var m = App.parse(a.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      if (m !== cur) { cur = m; out.push(h('div', { class: 'grp' }, m)); out.push(h('div', { class: 'rows' })); }
      out[out.length - 1].appendChild(row(a));
    });
    return out;
  }

  App.start('activities', function (d) {
    var limited = d.role === 'activities';
    var list = (d.activities || []).filter(function (a) { return a.date && (!only || a.org === only); });
    var up = list.filter(function (a) { return App.daysUntil(a.date) >= 0; }).sort(function (x, y) { return (x.date + (x.time || '')).localeCompare(y.date + (y.time || '')); });
    var past = list.filter(function (a) { return App.daysUntil(a.date) < 0; }).sort(App.by('date', true));
    var used = orgs(d).filter(function (o) { return (d.activities || []).some(function (a) { return a.org === o; }); });
    var cal = d.actCal;

    return [
      App.header('Ward Activities', limited ? 'Signed in as ' + App.me() : 'Relief Society, Elders Quorum & more', limited ? { back: false } : null),
      limited ? h('a', { class: 'row card', href: '../welfare/', style: 'text-decoration:none;color:inherit' }, h('div', { class: 'ico', html: App.svg('welfare'), style: 'width:28px;height:28px;flex:none' }), h('div', { class: 'rt' }, h('b', null, 'Welfare'), h('small', null, 'Locked \u00b7 Bishop, Relief Society and Elders Quorum presidents')), h('span', null, '\u203a')) : null,
      h('div', { class: 'hd' }, h('h2', null, 'Coming up'), h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ Activity')),
      used.length > 1 ? h('div', { class: 'chips' }, [h('button', { class: 'btn sm' + (only ? '' : ' primary'), onclick: function () { only = ''; App.paint(); } }, 'All')].concat(used.map(function (o) {
        return h('button', { class: 'btn sm' + (only === o ? ' primary' : ''), onclick: function () { only = o; App.paint(); } }, o);
      }))) : null,
      up.length ? byMonth(up) : h('p', { class: 'empty' }, only ? 'No ' + only + ' activities coming up.' : 'No activities yet. Tap + Activity to add one.'),
      past.length ? h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showPast = !showPast; App.paint(); } }, showPast ? 'Hide past activities' : 'Past activities (' + past.length + ')') : null,
      showPast ? byMonth(past.slice(0, 60)) : null,
      cal ? h('div', { class: 'card' },
        h('b', null, 'See these in your own calendar'),
        h('p', { class: 'muted', style: 'margin:6px 0 10px;font-size:.88rem' }, 'Everything here is on the "' + cal.name + '" Google Calendar. Add it to your Google Calendar to see the activities next to your own.'),
        h('div', { class: 'chips' }, h('a', { class: 'btn sm', href: cal.addLink, target: '_blank', rel: 'noopener' }, 'Add to my Google Calendar'))) : null,
      limited ? h('div', { class: 'chips', style: 'justify-content:center' }, h('button', { class: 'btn sm', onclick: function () { App.load().then(function () { App.toast('Up to date'); }); } }, 'Refresh'), h('button', { class: 'btn sm danger', onclick: App.signOut }, 'Sign out')) : null
    ];
  });
})();
