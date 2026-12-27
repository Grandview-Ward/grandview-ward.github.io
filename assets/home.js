/* Home: this Sunday at a glance, what needs attention, and the tools. */
(function () {
  var h = App.h;
  var TOOLS = [
    ['callings', 'Callings', 'Calls & releases'],
    ['sacrament', 'Sacrament', 'Program & print'],
    ['talks', 'Talks', 'Topics & invites'],
    ['interviews', 'Appointments', 'Bishop\'s nights'],
    ['visits', 'Visits', 'Who to visit'],
    ['youngmen', 'Young Men', 'Tuesday activities'],
    ['rseq', 'RS & EQ', 'Visits & action items'],
    ['activities', 'Activities', 'RS, EQ & ward'],
    ['secretary', 'Exec. Secretary', 'Prayers & scheduling'],
    ['clerk', 'Ward Clerk', 'Records & reports'],
    ['welfare', 'Welfare', 'Locked \u00b7 Bishop, RS & EQ'],
    ['calendar', 'Calendar', 'Google Calendar'],
    ['agenda', 'Agenda', 'Meetings & to-dos'],
    ['handbook', 'Handbook', 'General Handbook'],
    ['settings', 'Settings', 'Bishopric & email']
  ];
  var DONE_CALL = /recorded|declined/i;

  /* My week: the next Sunday, Tuesday and Thursday, filled in from the calendars, plus to-dos (agenda action items due that day). */
  function addTodo(date, a) {
    App.form({
      title: a ? 'To-do' : 'Add a to-do', value: a || { due: date, owner: App.me() || '' },
      fields: [
        { k: 'task', label: 'What needs to be done', required: true, type: 'textarea', rows: 2 },
        { k: 'due', label: 'Day', type: 'date', required: true, half: true },
        { k: 'owner', label: 'Who', half: true }
      ],
      onSave: function (o) { App.save('actions', o).then(function () { App.toast('Saved'); }); },
      onDelete: a ? function () { App.remove('actions', a.id); } : null
    });
  }
  function week(d) {
    var me = (App.me() || '').toLowerCase();
    var live = function (x) { return !/cancel|done|no show/i.test(x.status || ''); };
    var dates = [0, 2, 4].map(function (dow) { return App.days(dow, 1)[0]; }).sort();
    return h('div', { class: 'rows' }, dates.map(function (dt) {
      var on = function (k) { return (d[k] || []).filter(function (x) { return x.date === dt && live(x); }); };
      var ev = [];
      on('wardcal').forEach(function (x) { ev.push([x.time, x.title, 'calendar/']); });
      on('activities').forEach(function (x) { ev.push([x.time, x.title, 'activities/']); });
      on('youngmen').forEach(function (x) { ev.push([x.time, 'Young Men: ' + (x.activity || 'activity'), 'youngmen/']); });
      on('firesides').forEach(function (x) { ev.push([x.time, 'Youth fireside' + (x.topic ? ': ' + x.topic : ''), 'calendar/']); });
      on('visits').forEach(function (x) { ev.push([x.time, 'Visit: ' + x.family, 'visits/']); });
      var iv = on('interviews').sort(App.by('time'));
      if (iv.length) ev.push([iv[0].time, iv.length + ' appointment' + (iv.length > 1 ? 's' : ''), 'interviews/']);
      ev.sort(function (a, b) { return (a[0] || '') < (b[0] || '') ? -1 : 1; });
      var todo = (d.actions || []).filter(function (a) { return a.due === dt && a.done !== 'yes' && (!a.owner || a.owner.toLowerCase() === me); });
      return h('div', { class: 'row', style: 'cursor:default;align-items:flex-start' },
        h('div', { style: 'width:64px;flex:none;font-weight:700;font-size:.9rem;padding-top:2px' }, App.fmt(dt).replace(/^(\w+), \w+ (\d+).*$/, '$1 $2')),
        h('div', { class: 'rt', style: 'display:grid;gap:6px' },
          ev.map(function (e) { return h('a', { href: e[2], style: 'color:inherit;text-decoration:none' }, h('b', null, (e[0] ? App.fmtTime(e[0]) + ' \u00b7 ' : '') + e[1])); }),
          todo.map(function (a) {
            return h('div', { style: 'display:flex;gap:8px;align-items:center' },
              h('input', { type: 'checkbox', style: 'width:20px;height:20px;flex:none', 'aria-label': 'Done: ' + a.task, onclick: function () { App.save('actions', Object.assign({}, a, { done: 'yes' })).then(function () { App.toast('Done'); }); } }),
              h('span', { style: 'cursor:pointer', onclick: function () { addTodo(dt, a); } }, a.task));
          }),
          !ev.length && !todo.length ? h('small', null, 'Nothing planned') : null),
        h('button', { class: 'btn sm', 'aria-label': 'Add a to-do for ' + App.fmt(dt), onclick: function () { addTodo(dt); } }, '+ To-do'));
    }));
  }

  /* Clearing alerts: swipe one left (or tap its x). It's remembered on this device only, and the alert comes back if it changes
     (another invite to send, a new name...). Day counts are ignored so a countdown doesn't bring it back every morning. */
  var showCleared = false;
  function alertKey(a) { return (a[0] + '|' + a[1] + '|' + a[2]).replace(/\d+ days? left/g, ''); }
  function cleared(list) { try { if (list) localStorage.setItem('ward.cleared', JSON.stringify(list)); return JSON.parse(localStorage.getItem('ward.cleared') || '[]'); } catch (e) { return []; } }
  function alertRow(a, i) {
    var clear = function () { cleared(cleared().concat([alertKey(a)])); App.toast('Cleared on this device'); App.paint(); };
    var x0 = null, y0 = 0, dx = 0, moved = false;
    var front = h('div', { style: 'display:flex;align-items:stretch;position:relative;background:var(--surface);touch-action:pan-y' },
      h('a', { class: 'row', href: a[0], draggable: 'false', style: 'border-top:0;width:auto;flex:1', onclick: function (e) { if (moved) { e.preventDefault(); moved = false; } } }, h('div', { class: 'rt' }, h('b', null, a[1]), h('small', null, a[2]))),
      h('button', { 'aria-label': 'Clear: ' + a[1], title: 'Clear', style: 'width:48px;flex:none;border:0;background:none;color:var(--muted);font-size:1.4rem;line-height:1;cursor:pointer', onclick: clear }, '\u00d7'));
    var settle = function (x) { front.style.transition = 'transform .18s'; front.style.transform = x ? 'translateX(' + x + ')' : ''; };
    front.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; moved = false; front.style.transition = ''; }, { passive: true });
    front.addEventListener('touchmove', function (e) {
      if (x0 === null) return;
      var mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (!moved && Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { x0 = null; return; } // scrolling the page
      if (Math.abs(mx) > 8) moved = true;
      dx = moved ? Math.min(0, mx) : 0;
      front.style.transform = dx ? 'translateX(' + dx + 'px)' : '';
    }, { passive: true });
    front.addEventListener('touchend', function () {
      if (x0 === null) return;
      x0 = null;
      if (dx < -Math.min(110, front.offsetWidth * 0.35)) { settle('-100%'); setTimeout(clear, 180); } else settle('');
    });
    front.addEventListener('touchcancel', function () { x0 = null; moved = false; settle(''); });
    return h('div', { style: 'position:relative;overflow:hidden;background:#b3261e' + (i ? ';border-top:1px solid var(--line)' : '') },
      h('div', { 'aria-hidden': 'true', style: 'position:absolute;inset:0;display:flex;align-items:center;justify-content:flex-end;padding-right:18px;color:#fff;font-weight:700' }, 'Clear'), front);
  }
  function attention(att) {
    var now = att.map(alertKey), gone = cleared().filter(function (k) { return now.indexOf(k) >= 0; });
    cleared(gone); // forget alerts that are no longer there, so they can show again next time
    var on = att.filter(function (a) { return gone.indexOf(alertKey(a)) < 0; }), off = att.filter(function (a) { return gone.indexOf(alertKey(a)) >= 0; });
    if (!off.length) showCleared = false;
    return [
      on.length ? h('div', { class: 'rows' }, on.map(alertRow)) : h('p', { class: 'empty' }, off.length ? 'Nothing else needs attention.' : 'All caught up.'),
      off.length ? h('button', { class: 'btn sm', style: 'justify-self:center;align-self:center', onclick: function () { showCleared = !showCleared; App.paint(); } }, showCleared ? 'Hide cleared' : 'Cleared (' + off.length + ')') : null,
      showCleared ? h('div', { class: 'rows' }, off.map(function (a) {
        return h('div', { class: 'row', style: 'cursor:default' }, h('div', { class: 'rt' }, h('b', { style: 'color:var(--muted)' }, a[1]), h('small', null, a[2])),
          h('button', { class: 'btn sm', onclick: function () { cleared(cleared().filter(function (k) { return k !== alertKey(a); })); App.paint(); } }, 'Put back'));
      })) : null
    ];
  }

  App.start('home', function (d) {
    var sun = App.nextSunday();
    var isFast = App.fast(d, sun);
    var day = (d.sundays || []).filter(function (s) { return s.date === sun; })[0] || {};
    var talks = (d.talks || []).filter(function (t) { return t.date === sun; }).sort(App.by('order'));
    var sustain = (d.callings || []).filter(function (c) { return c.sustainDate === sun; });

    var card = h('a', { class: 'card hl', href: 'sacrament/?d=' + sun, style: 'text-decoration:none;color:inherit' },
      h('div', { class: 'hd' }, h('h3', null, 'This Sunday · ' + App.fmt(sun)), isFast ? h('span', { class: 'pill' }, 'Fast Sunday') : null),
      h('div', { class: 'kv' },
        h('span', null, 'Conducting'), h('b', null, App.conducting(d, sun) || '—'),
        h('span', null, 'Prayers'), h('b', null, [day.invocation, day.benediction].filter(Boolean).join(' · ') || '—'),
        h('span', null, 'Speakers'), h('b', null, talks.length ? talks.map(function (t) { return t.speaker; }).join(', ') : (isFast ? 'Testimonies' : 'None yet')),
        h('span', null, 'Business'), h('b', null, sustain.length ? sustain.length + ' release/sustaining' + (sustain.length > 1 ? 's' : '') : '—')));

    /* needs attention */
    var att = [];
    App.sundays(4).forEach(function (s) {
      var sd = (d.sundays || []).filter(function (x) { return x.date === s; })[0] || {};
      var n = (d.talks || []).filter(function (t) { return t.date === s; }).length;
      if (!n && !App.fast(d, s)) att.push(['talks/', 'No speakers yet for ' + App.fmt(s), 'Talks']);
    });
    var unsent = (d.talks || []).filter(function (t) { return !t.sentAt && App.daysUntil(t.date) >= 0 && !/^high council speaker/i.test(t.topic || ''); }); // the stake assigns high council speakers
    if (unsent.length) att.push(['talks/', unsent.length + ' talk invite' + (unsent.length > 1 ? 's' : '') + ' not sent', unsent.map(function (t) { return t.speaker; }).join(', ')]);
    var open = (d.callings || []).filter(function (c) { return !DONE_CALL.test(c.status || ''); });
    if (open.length) att.push(['callings/', open.length + ' calling' + (open.length > 1 ? 's' : '') + ' in progress', 'Tap to see the next steps']);
    var me = (App.me() || '').toLowerCase();
    var acts = (d.actions || []).filter(function (a) { return a.done !== 'yes' && ((a.owner || '').toLowerCase() === me || (a.due && App.daysUntil(a.due) < 0)); });
    if (acts.length) att.push(['agenda/', acts.length + ' action item' + (acts.length > 1 ? 's' : '') + ' for you or overdue', acts.slice(0, 3).map(function (a) { return a.task; }).join(' · ')]);
    var iv = (d.interviews || []).filter(function (i) { var n = App.daysUntil(i.date); return n !== null && n >= 0 && n <= 7 && !/cancel|done|no show/i.test(i.status || ''); });
    if (iv.length) att.push(['interviews/', iv.length + ' appointment' + (iv.length > 1 ? 's' : '') + ' in the next 7 days', iv.slice(0, 3).map(function (i) { return i.person; }).join(', ')]);
    var vs = (d.visits || []).filter(function (v) { var n = App.daysUntil(v.date); return n !== null && n >= 0 && n <= 7 && !/cancel|done/i.test(v.status || ''); });
    if (vs.length) att.push(['visits/', vs.length + ' visit' + (vs.length > 1 ? 's' : '') + ' planned this week', vs.slice(0, 3).map(function (v) { return v.family; }).join(', ')]);
    var s = d.settings || {};
    if (!day.invocation || !day.benediction) att.push(['secretary/', 'Prayers needed for ' + App.fmt(sun), 'Executive Secretary']);
    var ords = (d.ordinances || []).filter(function (o) { var n = App.daysUntil(o.date); return n !== null && n >= 0 && n <= 14 && !/done|cancel/i.test(o.status || ''); });
    if (ords.length) att.push(['secretary/', ords.length + ' ordinance' + (ords.length > 1 ? 's' : '') + ' in the next 2 weeks', ords.slice(0, 3).map(function (o) { return o.person + ' (' + o.kind + ')'; }).join(', ')]);
    var trn = (d.training || []).filter(function (t) { if (!t.completed) return true; var x = App.parse(t.completed); x.setFullYear(x.getFullYear() + 3); return App.daysUntil(App.iso(x)) < 0; });
    (function () {
      var due = App.youthItems(d).filter(function (x) { return x.st === 'due' || x.st === 'overdue'; });
      if (due.length) att.push(['secretary/', due.length + ' youth interview' + (due.length > 1 ? 's' : '') + ' to book', due.slice(0, 4).map(function (x) { return x.y.name.split(' ')[0] + ' (' + x.role.replace(' Counselor', '').replace('First', '1st').replace('Second', '2nd') + ')'; }).join(', ')]);
    })();
    (function () {
      var s = d.settings || {}, t = App.today(), y = t.slice(0, 4), from = y + '-' + (s.tdStart || '09-01'), to = y + '-' + (s.tdEnd || '12-15');
      if (t < from || t > to || !(d.households || []).length) return;
      var appts = (d.interviews || []).filter(function (i) { return /tithing/i.test(i.type || '') && !/cancel/i.test(i.status || '') && (i.date || '').slice(0, 4) === y; });
      var st = 0, ub = 0;
      d.households.forEach(function (hh) {
        var k = App.talkName(hh.name), a = appts.filter(function (i) { return App.talkName(i.person || '') === k; })[0];
        if (!a) { ub++; return; }
        var x = App.parse(a.date); x.setDate(x.getDate() - 7);
        if (String(hh.statementSent || '').slice(0, 4) !== y && a.date >= t && App.daysUntil(App.iso(x)) <= 7) st++;
      });
      if (st || ub) att.push(['secretary/', 'Tithing declaration: ' + App.daysUntil(to) + ' days left', [st && st + ' donor statement' + (st > 1 ? 's' : '') + ' to send', ub && ub + ' households not booked'].filter(Boolean).join(' \u00b7 ')]);
    })();
    (function () {
      var ci = App.childItems(d);
      ci.baptisms.forEach(function (x) {
        var now = x.steps.filter(function (s) { return s.now; });
        if (!now.length) return;
        att.push(['secretary/', 'Baptism: ' + x.c.name.split(' ')[0] + ' turns 8 ' + App.fmt(x.eight).replace(/^\w+, /, ''), now.map(function (s) { return s.who + ': ' + (s.k === 'form' ? 'baptism form' : s.k === 'interview' ? (s.booked ? 'interview ' + App.fmt(s.booked.date).replace(/^\w+, /, '') : 'interview') : s.k === 'date' ? 'set date' : 'record in LCR'); }).join(' \u00b7 ')]);
      });
    })();
    (function () {
      var s = d.settings || {}; if (String(s.finReview || '').toLowerCase() === 'off') return;
      var t = App.today(), lm = new Date(+t.slice(0, 4), +t.slice(5, 7) - 2, 1), key = lm.getFullYear() + '-' + ('0' + (lm.getMonth() + 1)).slice(-2);
      var done = (d.clerklog || []).some(function (r) { return r.kind === 'finReview' && r.period === key && r.done; });
      if (!done) att.push(['clerk/', 'Review the ' + lm.toLocaleDateString('en-US', { month: 'long' }) + ' financial statements', App.whoNames(d, s.finReview || 'Bishop, Second Counselor') + ' \u00b7 in LCR']);
    })();
    (function () { var r = App.toReserve(d, 30); if (r.length) att.push(['calendar/', r.length + ' ward event' + (r.length > 1 ? 's' : '') + ' to reserve in the Church calendar', r.slice(0, 3).map(function (x) { return x.title; }).join(', ')]); })();
    if (trn.length) att.push(['clerk/', trn.length + ' need Protecting Children and Youth training', trn.slice(0, 3).map(function (t) { return t.person; }).join(', ')]);
    (function () {
      var t = App.today(), y = t.slice(0, 4), q = Math.floor((Number(t.slice(5, 7)) - 1) / 3);
      var from = y + '-' + ('0' + (q * 3 + 1)).slice(-2) + '-01', to = y + '-' + ('0' + (q * 3 + 3)).slice(-2) + '-31';
      var fs = (d.firesides || []).filter(function (f) { return f.date >= t && !/cancel/i.test(f.status || ''); }).sort(App.by('date'))[0];
      var has = (d.firesides || []).some(function (f) { return f.date >= from && f.date <= to && !/cancel/i.test(f.status || ''); });
      if (!has) att.push(['calendar/', 'No youth fireside scheduled for Q' + (q + 1), 'Bishop \u00b7 once a quarter with the Young Women']);
      else if (fs && App.daysUntil(fs.date) <= 14) att.push(['calendar/', 'Youth fireside ' + App.fmt(fs.date), 'Bishop' + (fs.topic ? ' \u00b7 ' + fs.topic : '')]);
    })();
    App.days(2, 2).forEach(function (t) {
      if (!(d.youngmen || []).some(function (y) { return y.date === t && !/cancel/i.test(y.status || ''); })) att.push(['youngmen/', 'No Young Men activity planned for ' + App.fmt(t), 'Young Men']);
    });

    return [
      App.header('', '', { back: false }),
      card,
      h('div', { class: 'hd' }, h('h2', null, 'My week')),
      week(d),
      h('div', { class: 'hd' }, h('h2', null, 'Needs attention')),
      attention(att),
      h('div', { class: 'hd' }, h('h2', null, 'Tools')),
      h('div', { class: 'tiles' }, TOOLS.map(function (t) {
        return h('a', { class: 'tile', href: t[0] + '/' }, h('div', { class: 'ico', html: App.svg(t[0]) }), h('b', null, t[1]), h('small', null, t[2]));
      }))
    ];
  });
})();
