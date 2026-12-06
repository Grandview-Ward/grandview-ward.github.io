/* Young Men: the weekly Tuesday activity. Each planned activity goes on the bishopric Google Calendar. */
(function () {
  var h = App.h;
  var showPast = false, tab = 'teach', allWeeks = false, smMore = false;

  /* ---------- sacrament visits: young men take the sacrament to homebound members on the 1st and 3rd Sundays ---------- */
  function smSundays(d, n) {
    var wk = String((d.settings || {}).smWeeks || '1,3').split(',').map(Number), out = [], x = App.parse(App.today());
    while (x.getDay() !== 0) x.setDate(x.getDate() + 1);
    for (var guard = 0; out.length < n && guard < 400; guard++, x.setDate(x.getDate() + 7)) {
      var nth = Math.ceil(x.getDate() / 7), conf = (x.getMonth() === 3 || x.getMonth() === 9) && x.getDate() <= 7;
      if (wk.indexOf(nth) >= 0 && !conf) out.push(App.iso(x));
    }
    return out;
  }
  function editSmPerson(p) {
    App.form({
      title: p.id ? p.name : 'Add someone to visit', value: Object.assign({ active: 'yes' }, p),
      fields: [
        { k: 'name', label: 'Name', required: true },
        { k: 'phone', label: 'Phone (to call first)', type: 'tel', half: true },
        { k: 'active', label: 'Visit them', type: 'checkbox', half: true },
        { k: 'notes', label: 'Notes', ph: 'e.g. Call first, side door, afternoons best', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('smvisit', o).then(function () { App.toast('Saved'); }); },
      onDelete: p.id ? function () { App.remove('smvisit', p.id); } : null
    });
  }
  function editSmAssign(a, d) {
    var names = (d.youth || []).filter(function (y) { return /young men/i.test(y.org || ''); }).map(function (y) { return y.name; }).concat(leaders(d).map(function (l) { return l.name; }));
    App.form({
      title: a.person + ' \u00b7 ' + App.fmt(a.date).replace(/, \d{4}$/, ''), value: a,
      fields: [
        { k: 'who', label: 'Who\u2019s taking the sacrament', ph: 'e.g. two priests and a leader', list: function () { return names; } },
        { k: 'done', label: 'Visited', type: 'checkbox' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('smassign', o).then(function () { App.toast('Saved'); }); },
      onDelete: a.id ? function () { App.remove('smassign', a.id); } : null
    });
  }
  function sacramentVisits(d) {
    var people = (d.smvisit || []).filter(function (p) { return p.active !== 'no' && p.active !== ''; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    var everyone = (d.smvisit || []).slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    var sundays = smSundays(d, smMore ? 24 : 6), out = [];
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Who we visit'), h('button', { class: 'btn', onclick: function () { editSmPerson({}); } }, '+ Add')));
    out.push(everyone.length ? h('div', { class: 'rows' }, everyone.map(function (p) {
      var on = p.active !== 'no' && p.active !== '';
      return h('button', { class: 'row' + (on ? '' : ' done'), onclick: function () { editSmPerson(p); } },
        h('div', { class: 'rt' }, h('b', null, p.name), h('small', null, [p.notes, p.phone].filter(Boolean).join(' \u00b7 ') || (on ? '' : 'Not visiting now'))),
        /call first/i.test(p.notes || '') ? h('span', { class: 'pill warn' }, 'Call first') : null);
    })) : h('p', { class: 'empty' }, 'Add the members the young men take the sacrament to.'));
    var wk = String((d.settings || {}).smWeeks || '1,3').split(',').map(function (n) { return ['', '1st', '2nd', '3rd', '4th', '5th'][+n] || n; }).join(' and ');
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Visit Sundays \u00b7 ' + wk)));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'Tap a name to fill in which young men and leader take the sacrament that Sunday. General Conference Sundays are skipped.'));
    sundays.forEach(function (date) {
      out.push(h('div', { class: 'grp' }, App.fmt(date)));
      out.push(h('div', { class: 'rows' }, people.map(function (p) {
        var a = (d.smassign || []).filter(function (x) { return x.date === date && App.talkName(x.person) === App.talkName(p.name); })[0] || { date: date, person: p.name };
        return h('button', { class: 'row' + (a.done === 'yes' ? ' done' : ''), onclick: function () { editSmAssign(a, d); } },
          h('div', { class: 'rt' }, h('b', null, p.name), h('small', null, a.who || 'Not assigned yet')),
          a.done === 'yes' ? h('span', { class: 'pill good' }, 'Visited') : /call first/i.test(p.notes || '') ? h('span', { class: 'pill warn' }, 'Call first') : null);
      })));
    });
    out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { smMore = !smMore; App.paint(); } }, smMore ? 'Show fewer Sundays' : 'Show more Sundays'));
    return out;
  }

  /* ---------- who teaches each week (young men and leaders) ---------- */
  function teachList(d) { return d.ymteach || []; }
  /* Leaders: the bishopric (from the people list) plus the advisors kept here. */
  function leaders(d) {
    var bp = (d.people || []).filter(function (p) { return /^(bishop|first counselor|second counselor)$/i.test(String(p.role || '').trim()); })
      .map(function (p) { return { name: p.name, email: p.email, role: p.role, bishopric: true }; });
    return bp.concat((d.ymleaders || []).map(function (l) { return Object.assign({ role: 'Advisor' }, l); }));
  }
  function editLeader(l) {
    App.form({
      title: l.id ? l.name : 'Add an advisor', value: Object.assign({ role: 'Advisor', group: 'All' }, l),
      fields: [
        { k: 'name', label: 'Name', required: true, ph: 'Brother \u2026' },
        { k: 'email', label: 'Email', type: 'email' },
        { k: 'role', label: 'Role', type: 'select', options: ['Advisor', 'Specialist', 'Quorum adviser'], half: true },
        { k: 'group', label: 'Quorum', type: 'select', options: ['All', 'Deacons', 'Teachers', 'Priests'], half: true }
      ],
      onSave: function (o) { App.save('ymleaders', o).then(function () { App.toast('Saved'); }); },
      onDelete: l.id ? function () { App.remove('ymleaders', l.id); } : null
    });
  }
  function rotation(d) {
    var s = d.settings || {}, y = String(+App.today().slice(0, 4) + 1);
    var uniq = function (want) { var seen = []; return teachList(d).slice().sort(App.by('date')).filter(function (t) { return want(t); }).map(function (t) { return t.name; }).filter(function (x) { if (seen.indexOf(x) >= 0) return false; seen.push(x); return true; }); };
    var boys = uniq(function (t) { return t.youth === 'yes'; }), leadNow = uniq(function (t) { return t.youth !== 'yes'; });
    App.form({
      title: 'Plan a teaching rotation',
      value: { from: y + '-01-01', to: y + '-12-31', youth: boys.join('\n'), leaders: leadNow.join('\n'), alternate: 'yes', fsy: 'yes', backupFor: '', backups: '' },
      fields: [
        { k: 'from', label: 'From', type: 'date', required: true, half: true },
        { k: 'to', label: 'To', type: 'date', required: true, half: true },
        { k: 'youth', label: 'Young men, in order (one per line)', type: 'textarea', rows: 6, hint: 'They take turns, one each ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][+(s.ymTeachDay || 2)] + (+(s.ymTeachDay || 2) === 0 ? ', skipping General Conference.' : '.') },
        { k: 'leaders', label: 'Leaders who teach, in order (optional)', type: 'textarea', rows: 4, ph: leaders(d).map(function (l) { return l.name; }).join('\n'), hint: 'Leave blank to plan leaders week by week.' },
        { k: 'alternate', label: 'One teacher a week, taking turns: a young man, then a leader (weeks already planned are left alone)', type: 'checkbox' },
        { k: 'fsy', label: 'Add the For the Strength of Youth lesson and link to each Sunday', type: 'checkbox' },
        { k: 'replace', label: 'Replace what\u2019s already planned in these dates (keeps weeks already reminded)', type: 'checkbox' },
        { k: 'backupFor', label: 'Young men who need a backup leader (optional, one per line)', type: 'textarea', rows: 2 },
        { k: 'backups', label: 'Backup leaders, in turn', type: 'textarea', rows: 3, ph: (d.ymleaders || []).map(function (l) { return l.name; }).join('\n') }
      ],
      onSave: function (o) {
        var lines = function (t) { return String(t || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); };
        App.toast('Filling the rotation\u2026');
        App.call('ymRotation', { from: o.from, to: o.to, youth: lines(o.youth), leaders: lines(o.leaders), alternate: o.alternate === 'yes', fsy: o.fsy === 'yes', replace: o.replace === 'yes', backupFor: lines(o.backupFor), backups: lines(o.backups) })
          .then(function (made) { return App.load().then(function () { App.toast(made.length + ' weeks assigned. Each one gets a reminder ' + (s.ymTeachRemind || 2) + ' days before.'); }); })
          .catch(function (e) { App.toast(e.message, true); });
      }
    });
  }
  function lastFor(d, name) { return teachList(d).filter(function (t) { return App.talkName(t.name) === App.talkName(name); }).sort(App.by('date', true))[0]; }
  function editTeach(t, d) {
    var youngMen = (d.youth || []).filter(function (y) { return /young men/i.test(y.org || ''); }).map(function (y) { return y.name; });
    var lead = leaders(d), leaderNames = lead.map(function (l) { return l.name; }).concat((d.ymteach || []).filter(function (x) { return x.youth !== 'yes'; }).map(function (x) { return x.name; })).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    App.form({
      title: t.id ? 'Teaching \u00b7 ' + App.fmt(t.date) : 'Who\u2019s teaching \u00b7 ' + App.fmt(t.date), value: Object.assign({ group: 'All' }, t),
      fields: [
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'group', label: 'Group', type: 'select', options: ['All', 'Deacons', 'Teachers', 'Priests'], half: true },
        { k: 'name', label: 'Who\u2019s teaching', required: true, list: function () { return leaderNames.concat(youngMen); }, ph: 'A young man or a leader' },
        { k: 'youth', label: 'This is a young man (copy a parent on the reminder)', type: 'checkbox' },
        { k: 'topic', label: 'Topic or lesson', ph: 'e.g. For the Strength of Youth chapter' },
        { k: 'link', label: 'Lesson link', type: 'url', ph: 'https://www.churchofjesuschrist.org/\u2026' },
        { k: 'email', label: 'Their email', type: 'email', half: true },
        { k: 'parentEmail', label: 'Parent\u2019s email (youth)', type: 'email', half: true },
        { k: 'backup', label: 'Backup leader (if he may be away)', list: function () { return leaderNames; }, half: true },
        { k: 'backupEmail', label: 'Backup\u2019s email', type: 'email', half: true },
        { k: 'notes', label: 'Notes in the reminder', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('ymteach', o).then(function () { App.toast('Saved. They\u2019ll get a reminder ' + ((d.settings || {}).ymTeachRemind || 2) + ' days before.'); }); },
      onDelete: t.id ? function () { App.remove('ymteach', t.id); } : null
    });
    // fill email, parent email and "youth" from their last assignment or the youth list
    var nm = document.getElementById('f_name');
    var bk = document.getElementById('f_backup');
    if (bk) bk.addEventListener('change', function () { var L = lead.filter(function (x) { return App.talkName(x.name) === App.talkName(bk.value); })[0], el = document.getElementById('f_backupEmail'); if (L && el && !el.value) el.value = L.email || ''; });
    if (nm) nm.addEventListener('change', function () {
      var prev = lastFor(d, nm.value), y = (d.youth || []).filter(function (x) { return App.talkName(x.name) === App.talkName(nm.value); })[0];
      var set = function (k, v) { var el = document.getElementById('f_' + k); if (el && !el.value && v) el.value = v; };
      if (prev) { set('email', prev.email); set('parentEmail', prev.parentEmail); }
      if (y && y.email) set('email', y.email);
      var L = lead.filter(function (x) { return App.talkName(x.name) === App.talkName(nm.value); })[0];
      if (L) { set('email', L.email); var g = document.getElementById('f_group'); if (g && L.group && L.group !== 'All' && g.value === 'All') g.value = L.group; }
      var yb = document.getElementById('f_youth'); if (yb && (y || (prev && prev.youth === 'yes'))) yb.checked = true;
    });
  }
  function remindNow(t) {
    App.call('ymTeachReminder', t.id, true).then(function (m) {
      App.sheet('Reminder to ' + t.name, h('div', { style: 'display:grid;gap:8px' },
        h('div', { class: 'kv' }, h('span', null, 'To'), h('b', null, m.to || 'No email yet'), m.cc ? h('span', null, 'Cc') : null, m.cc ? h('b', null, m.cc) : null, h('span', null, 'Subject'), h('b', null, m.subject)),
        h('div', { class: 'mail' }, m.body)),
        function (close) {
          return [h('button', { class: 'btn', onclick: close }, 'Cancel'), h('button', { class: 'btn primary', disabled: !m.to, onclick: function (e) {
            e.target.disabled = true;
            App.call('ymTeachReminder', t.id).then(function (saved) { close(); var L = App.data().ymteach, i = L.findIndex(function (x) { return x.id === saved.id; }); if (i >= 0) L[i] = saved; App.paint(); App.toast('Reminder sent'); })
              .catch(function (err) { e.target.disabled = false; App.toast(err.message, true); });
          } }, 'Send')];
        });
    }).catch(function (e) { App.toast(e.message, true); });
  }
  function teaching(d) {
    var s = d.settings || {}, dow = +(s.ymTeachDay || 2), weeks = App.days(dow, 10), out = [];
    var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var later = teachList(d).filter(function (t) { return t.date && App.daysUntil(t.date) >= 0 && weeks.indexOf(t.date) < 0; }).map(function (t) { return t.date; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    if (allWeeks) weeks = weeks.concat(later);
    weeks.sort();
    var open = weeks.filter(function (w) { return !teachList(d).some(function (t) { return t.date === w; }); }).length;
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Who\u2019s teaching \u00b7 ' + DAYS[dow] + 's'), h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: function () { rotation(d); } }, 'Rotation'), h('button', { class: 'btn primary', onclick: function () { editTeach({ date: weeks[0] }, d); } }, '+ Teacher'))));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'Young men and leaders take turns teaching. Each one gets an email reminder ' + (s.ymTeachRemind || 2) + ' days before (a parent is copied for youth).' + (open ? ' ' + open + ' week' + (open > 1 ? 's' : '') + ' still need someone.' : '')));
    weeks.forEach(function (w) {
      var ts = teachList(d).filter(function (t) { return t.date === w; });
      out.push(h('div', { class: 'grp' }, App.fmt(w)));
      out.push(h('div', { class: 'rows' }, ts.map(function (t) {
        return h('div', { class: 'row', style: 'cursor:pointer', onclick: function () { editTeach(t, d); } },
          h('div', { class: 'rt' }, h('b', null, t.name + (t.youth === 'yes' ? '' : ' (leader)')), h('small', null, [t.group && t.group !== 'All' ? t.group : '', t.topic, t.backup ? 'Backup: ' + t.backup : ''].filter(Boolean).join(' \u00b7 ') || 'No topic yet'),
            t.link ? h('a', { href: t.link, target: '_blank', rel: 'noopener', style: 'font-size:.8rem;display:block', onclick: function (e) { e.stopPropagation(); } }, 'Open the lesson \u2197') : null),
          t.remindedAt ? h('span', { class: 'pill good' }, 'Reminded') : h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); remindNow(t); } }, 'Remind'));
      }).concat([h('button', { class: 'row', onclick: function () { editTeach({ date: w }, d); } }, h('div', { class: 'rt' }, h('small', null, ts.length ? '+ Add another teacher' : 'No one yet \u00b7 tap to assign')), ts.length ? null : h('span', { class: 'btn sm primary' }, 'Assign'))])));
    });
    if (later.length) out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { allWeeks = !allWeeks; App.paint(); } }, allWeeks ? 'Show the next 10 weeks' : 'Show all ' + (later.length + 10) + ' planned weeks'));
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Leaders'), h('button', { class: 'btn', onclick: function () { editLeader({}); } }, '+ Advisor')));
    out.push(h('div', { class: 'rows' }, leaders(d).map(function (l) {
      return h('div', { class: 'row', style: l.bishopric ? '' : 'cursor:pointer', onclick: l.bishopric ? null : function () { editLeader(l); } },
        h('div', { class: 'rt' }, h('b', null, l.name), h('small', null, [l.role, l.group && l.group !== 'All' ? l.group : '', l.email || 'No email'].filter(Boolean).join(' \u00b7 '))),
        h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); editTeach({ date: (weeks.filter(function (w) { return !teachList(d).some(function (t) { return t.date === w; }); })[0] || weeks[0]), name: l.name, email: l.email, group: l.group || 'All' }, d); } }, 'Assign'));
    })));
    // who has taught (so turns go around)
    var counts = {}; teachList(d).filter(function (t) { return t.youth === 'yes' && t.date <= App.today(); }).forEach(function (t) { counts[t.name] = (counts[t.name] || 0) + 1; });
    var ym = (d.youth || []).filter(function (y) { return /young men/i.test(y.org || ''); }).map(function (y) { return y.name; });
    var never = ym.filter(function (n) { return !Object.keys(counts).some(function (c) { return App.talkName(c) === App.talkName(n); }) && !teachList(d).some(function (t) { return App.talkName(t.name) === App.talkName(n) && t.date >= App.today(); }); });
    if (ym.length) out.push(h('div', { class: 'card', style: 'display:grid;gap:6px' }, h('b', null, 'Young men who haven\u2019t taught yet'),
      never.length ? h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' }, never.map(function (n) { return h('span', { class: 'pill' }, n); })) : h('small', { class: 'muted' }, 'Everyone has had a turn.')));
    return out;
  }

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
            off ? h('span', { class: 'pill bad' }, 'Canceled') : y.churchUid ? h('span', { class: 'pill good' }, 'On Church calendar') : y.eventId ? h('span', { class: 'pill good' }, 'On calendar') : null);
        }) : h('button', { class: 'row', onclick: function () { edit({ date: date }); } },
          h('div', { class: 'rt' }, h('b', { style: 'color:var(--muted);font-weight:500' }, 'Not planned yet')), h('span', { class: 'btn sm primary' }, 'Plan')))];
    }

    var tabBtn = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': tab === k ? 'true' : 'false', onclick: function () { tab = k; App.paint(); } }, t); };
    var head = [App.header('Young Men', 'Tuesday activities · ' + App.fmtTime(s.ymTime || '19:00')), h('div', { class: 'chips' }, tabBtn('teach', 'Who\u2019s teaching'), tabBtn('sm', 'Sacrament visits'), tabBtn('acts', 'Activities'))];
    if (tab === 'teach') return head.concat(teaching(d));
    if (tab === 'sm') return head.concat(sacramentVisits(d));
    return head.concat([
      h('div', { class: 'hd' }, h('h2', null, 'Next 10 weeks'), h('button', { class: 'btn primary', onclick: function () { edit({ date: App.days(2, 1)[0] }); } }, '+ Activity')),
      weeks.map(card),
      past.length ? h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showPast = !showPast; App.paint(); } }, showPast ? 'Hide past activities' : 'Past activities (' + past.length + ')') : null,
      showPast ? past.map(function (y) { return y.date; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 30).map(card) : null,
      h('button', { class: 'btn', style: 'justify-self:center', onclick: function (e) {
        e.target.disabled = true; App.toast('Checking the Church calendar\u2026');
        App.call('ymChurchSync').then(function (r) { return App.load().then(function () { App.toast(!r.found ? 'The Church calendar isn\u2019t connected to the bishopric Google account' : (r.added.length || r.marked.length) ? r.added.length + ' added from the Church calendar, ' + r.marked.length + ' matched' : 'Already in sync'); }); }).catch(function (err) { App.toast(err.message, true); }).then(function () { e.target.disabled = false; });
      } }, 'Sync with the Church calendar'),
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Each planned activity goes on the bishopric Google Calendar. Every morning, Young Men activities on the Church calendar are pulled in too (matched to ones already planned here, never doubled). Default time, length and place are in Settings.')
    ]);
  });
})();
