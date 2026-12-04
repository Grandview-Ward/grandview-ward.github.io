/* Executive Secretary: sacrament prayers (who has and hasn't prayed), ward council (prayer and spiritual thought),
   coming ordinances, set-apart appointments, Protecting Children and Youth training, and the bishop's calendar. */
(function () {
  var h = App.h;
  var tab = 'week';
  var KINDS = ['Baptism (8-year-old)', 'Baptism (convert)', 'Confirmation', 'Baby blessing', 'Priesthood ordination', 'Young Women advancement', 'Other'];

  function bishop() { return App.people(/^bishop$/i)[0] || App.people(/bishop/i)[0] || ''; }
  function months(d) { return +((d.settings || {}).prayerMonths || 6); }
  function key(n) { return App.talkName(n || ''); }

  /* Everyone who has prayed in sacrament meeting, most recent first: { key: { name, date } } */
  function prayerLog(d) {
    var log = {}, today = App.today();
    (d.sundays || []).filter(function (s) { return s.date && s.date <= today; }).sort(App.by('date', true)).forEach(function (s) {
      [s.invocation, s.benediction].forEach(function (n) { if (n && n.trim() && !log[key(n)]) log[key(n)] = { name: n.trim(), date: s.date }; });
    });
    return log;
  }
  /* Ward council meets on the 1st and 3rd Sundays (Settings). */
  function councilSundays(d, n) {
    var weeks = String((d.settings || {}).councilWeeks || '1,3').split(/[^0-9]+/).filter(Boolean).map(Number);
    return App.sundays(n * 3).filter(function (x) { return weeks.indexOf(Math.ceil(App.parse(x).getDate() / 7)) >= 0; }).slice(0, n);
  }
  function councilOn(d, date) { return (d.meetings || []).filter(function (m) { return m.type === 'Ward Council' && m.date === date; })[0]; }

  function monthsAgo(date) { var n = App.daysUntil(date); return n === null ? null : Math.floor(-n / 30.44); }

  /* ---------- prayers ---------- */
  function editPrayers(date, d) {
    var day = (d.sundays || []).filter(function (s) { return s.date === date; })[0] || {};
    var log = prayerLog(d), mo = months(d);
    var roster = (d.members || []).map(function (m) { return m.name; });
    // suggestions: roster members who haven't prayed (or not for the longest), first
    var sugg = roster.slice().sort(function (a, b) { var x = (log[key(a)] || {}).date || '0', y = (log[key(b)] || {}).date || '0'; return x < y ? -1 : x > y ? 1 : 0; });
    var warn = h('div', { class: 'hint', style: 'color:var(--warn, #a15c00)' });
    App.form({
      title: 'Prayers · ' + App.fmt(date),
      value: { invocation: day.invocation || '', benediction: day.benediction || '' },
      fields: [
        { k: 'invocation', label: 'Invocation (opening prayer)', list: function () { return sugg; } },
        { k: 'benediction', label: 'Benediction (closing prayer)', list: function () { return sugg; } }
      ],
      extra: warn,
      onSave: function (o) {
        App.save('sundays', Object.assign({}, day, { date: date, invocation: o.invocation, benediction: o.benediction })).then(function () { App.toast('Prayers saved to the ' + App.fmt(date) + ' agenda'); });
      }
    });
    function check() {
      var msgs = [];
      ['invocation', 'benediction'].forEach(function (k) {
        var v = (document.getElementById('f_' + k) || {}).value, l = v && log[key(v)];
        if (l && l.date !== date) { var m = monthsAgo(l.date); if (m !== null && m < mo) msgs.push(v + ' prayed on ' + App.fmt(l.date) + ' (' + (m ? m + ' month' + (m > 1 ? 's' : '') : 'less than a month') + ' ago).'); }
      });
      warn.textContent = msgs.join(' ');
    }
    ['invocation', 'benediction'].forEach(function (k) { var el = document.getElementById('f_' + k); if (el) el.addEventListener('input', check); });
    check();
  }

  function prayersTab(d, out) {
    var log = prayerLog(d), mo = months(d);
    var sundays = App.sundays(8);
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Next 8 Sundays')));
    out.push(h('div', { class: 'rows' }, sundays.map(function (date) {
      var day = (d.sundays || []).filter(function (s) { return s.date === date; })[0] || {};
      var need = !day.invocation || !day.benediction;
      return h('button', { class: 'row', onclick: function () { editPrayers(date, d); } },
        h('div', { style: 'width:86px;flex:none;font-weight:700' }, App.fmt(date).replace(/^\w+, /, '')),
        h('div', { class: 'rt' }, h('small', null, 'Invocation: ', h('b', null, day.invocation || '—')), h('small', null, 'Benediction: ', h('b', null, day.benediction || '—'))),
        need ? h('span', { class: 'pill warn' }, 'Needed') : h('span', { class: 'pill good' }, 'Set'));
    })));

    // who hasn't prayed: roster members never or not for a long time
    var roster = d.members || [];
    var never = roster.filter(function (m) { return !log[key(m.name)]; });
    var long = roster.filter(function (m) { var l = log[key(m.name)]; return l && monthsAgo(l.date) >= 12; }).sort(function (a, b) { return log[key(a.name)].date < log[key(b.name)].date ? -1 : 1; });
    var recent = Object.keys(log).map(function (k) { return log[k]; }).filter(function (l) { return monthsAgo(l.date) < mo; });
    out.push(h('div', { class: 'card' },
      h('h3', null, 'Haven’t prayed yet (' + never.length + ')'),
      roster.length ? (never.length ? h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' }, never.map(function (m) { return h('span', { class: 'pill' }, m.name); })) : h('div', { class: 'muted' }, 'Everyone on the list has prayed.'))
        : h('div', { class: 'muted' }, 'Add the ward list below to see who hasn’t prayed yet.'),
      long.length ? [h('h3', { style: 'margin-top:10px' }, 'Not in the last 12 months (' + long.length + ')'),
        h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' }, long.map(function (m) { return h('span', { class: 'pill' }, m.name + ' · ' + App.fmt(log[key(m.name)].date).replace(/^\w+, /, '')); }))] : null,
      h('h3', { style: 'margin-top:10px' }, 'Prayed in the last ' + mo + ' months (' + recent.length + ')'),
      recent.length ? h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' }, recent.map(function (l) { return h('span', { class: 'pill warn' }, l.name + ' · ' + App.fmt(l.date).replace(/^\w+, /, '')); })) : h('div', { class: 'muted' }, 'No one yet.')));
    out.push(h('div', { class: 'chips', style: 'justify-content:center' },
      h('button', { class: 'btn', onclick: pasteRoster }, roster.length ? 'Add names to the ward list (' + roster.length + ')' : 'Paste the ward list'),
      roster.length ? h('button', { class: 'btn', onclick: function () { manageRoster(d); } }, 'Edit ward list') : null));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Prayer history comes from the Sunday agendas. Names you set here go straight onto that Sunday’s agenda.'));
  }

  function pasteRoster() {
    var ta = h('textarea', { class: 'in', rows: 12, placeholder: 'Brother John Smith\nSister Mary Smith\n…' });
    App.sheet('Ward list for prayers', h('div', { class: 'field' }, h('label', null, 'One name per line (adults and youth you would ask to pray):'), ta,
      h('div', { class: 'hint' }, 'Copy names from the LCR member list or a spreadsheet. Names already on the list are skipped.')),
      function (close) {
        return [h('button', { class: 'btn', onclick: close }, 'Cancel'), h('button', { class: 'btn primary', onclick: function (e) {
          if (!ta.value.trim()) return;
          e.target.disabled = true;
          App.call('importMembers', ta.value).then(function (added) { close(); App.toast(added.length + ' names added'); App.load(); })
            .catch(function (err) { e.target.disabled = false; App.toast(err.message, true); });
        } }, 'Add names')];
      });
  }

  function manageRoster(d) {
    var list = (d.members || []).slice().sort(App.by('name'));
    App.sheet('Ward list', h('div', { class: 'rows', style: 'max-height:60vh;overflow:auto' }, list.map(function (m) {
      return h('div', { class: 'row' }, h('div', { class: 'rt' }, h('b', null, m.name)),
        h('button', { class: 'btn sm danger', onclick: function (e) { e.target.closest('.row').remove(); App.remove('members', m.id); } }, 'Remove'));
    })), function (close) { return [h('button', { class: 'btn primary', onclick: close }, 'Done')]; });
  }

  /* ---------- ward council ---------- */
  function planCouncil(d, m, date) {
    var s = d.settings || {};
    var isNew = !m || !m.id;
    m = m || { type: 'Ward Council', date: date || councilSundays(d, 1)[0] };
    App.form({
      title: (isNew ? 'Plan ward council' : 'Ward council') + ' \u00b7 ' + App.fmt(m.date),
      value: m,
      fields: [
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'prayer', label: 'Opening prayer', half: true },
        { k: 'thought', label: 'Spiritual thought (who, and the topic if known)' },
        { k: 'items', label: 'Agenda (one item per line)', type: 'textarea', rows: 10, def: isNew ? (s.agendaWardCouncil || '') : '' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 3 }
      ],
      onSave: function (o) { o.type = 'Ward Council'; App.save('meetings', o).then(function () { App.toast('Ward council agenda saved'); }); },
      onDelete: isNew ? null : function () { App.remove('meetings', m.id); }
    });
  }

  function wardCouncil(d, out) {
    var dates = councilSundays(d, 4);
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Ward council \u00b7 1st and 3rd Sundays')));
    out.push(h('div', { class: 'rows' }, dates.map(function (date) {
      var m = councilOn(d, date);
      var ready = m && m.prayer && m.thought;
      return h('button', { class: 'row', onclick: function () { planCouncil(d, m, date); } },
        h('div', { style: 'width:86px;flex:none;font-weight:700' }, App.fmt(date).replace(/^\w+, /, '')),
        h('div', { class: 'rt' }, m ? [h('small', null, 'Prayer: ', h('b', null, m.prayer || '\u2014')), h('small', null, 'Spiritual thought: ', h('b', null, m.thought || '\u2014')),
          h('small', null, (m.items || '').split('\n').filter(Boolean).length + ' agenda items')] : h('small', null, 'Not planned yet')),
        ready ? h('span', { class: 'pill good' }, 'Ready') : h('span', { class: 'pill warn' }, m ? 'Needs prayer / thought' : 'Plan'));
    })));
  }

  /* ---------- ordinances ---------- */
  function editOrd(o) {
    o = o || { status: 'Planned', date: App.nextSunday() };
    App.form({
      title: o.id ? 'Ordinance' : 'Add ordinance', value: o,
      fields: [
        { k: 'kind', label: 'What', type: 'select', options: KINDS, half: true },
        { k: 'date', label: 'Date', type: 'date', half: true },
        { k: 'person', label: 'Name', required: true, ph: 'e.g. Emma Jones' },
        { k: 'performer', label: 'Performed by / voice', ph: 'e.g. her father, Brother Jones' },
        { k: 'status', label: 'Status', type: 'select', options: ['Planned', 'Done', 'Canceled'], half: true },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2, ph: 'Interview done? Program printed? Font filled?' }
      ],
      onSave: function (x) { App.save('ordinances', x).then(function () { App.toast(/blessing|confirmation/i.test(x.kind) ? 'Saved. It will show on that Sunday’s agenda.' : 'Saved'); }); },
      onDelete: function () { App.remove('ordinances', o.id); }
    });
  }
  function ordinances(d, out, limit) {
    var list = (d.ordinances || []).filter(function (o) { return !/done|cancel/i.test(o.status || '') && (!o.date || App.daysUntil(o.date) >= -7); }).sort(App.by('date'));
    if (limit) list = list.filter(function (o) { return !o.date || App.daysUntil(o.date) <= 30; });
    out.push(h('div', { class: 'hd' }, h('h2', null, limit ? 'Ordinances in the next 30 days' : 'Coming ordinances'), h('button', { class: 'btn sm primary', onclick: function () { editOrd(); } }, '+ Add')));
    out.push(list.length ? h('div', { class: 'rows' }, list.map(function (o) {
      return h('button', { class: 'row', onclick: function () { editOrd(o); } },
        h('div', { style: 'width:86px;flex:none;font-weight:700' }, o.date ? App.fmt(o.date).replace(/^\w+, /, '') : 'No date'),
        h('div', { class: 'rt' }, h('b', null, o.person), h('small', null, [o.kind, o.performer].filter(Boolean).join(' · '))),
        o.date && App.daysUntil(o.date) < 0 ? h('span', { class: 'pill warn' }, 'Mark done?') : null);
    })) : h('p', { class: 'empty' }, 'Nothing coming up. Add youth baptisms, baby blessings, ordinations and Young Women advancement here.'));
  }

  /* ---------- set aparts ---------- */
  function setAparts(d, out) {
    var s = d.settings || {};
    var list = (d.callings || []).filter(function (c) { return c.kind !== 'Release' && c.status === 'Sustained'; });
    var appt = function (c) { return (d.interviews || []).filter(function (i) { return i.type === 'Setting apart' && key(i.person) === key(c.person) && App.daysUntil(i.date) >= -14 && !/cancel/i.test(i.status || ''); })[0]; };
    function book(c) {
      App.form({
        title: 'Set apart ' + c.person,
        value: { date: App.nextSunday(), time: '', length: '15', interviewer: bishop(), location: 'Bishop’s office' },
        fields: [
          { k: 'date', label: 'Date', type: 'date', required: true, half: true },
          { k: 'time', label: 'Time', type: 'time', required: true, half: true },
          { k: 'interviewer', label: 'Who sets apart', type: 'select', options: function () { var p = App.people(/bishop|counselor/i); return p.length ? p : App.people(); }, half: true },
          { k: 'length', label: 'Minutes', type: 'select', options: ['10', '15', '20', '30'], half: true },
          { k: 'location', label: 'Where' }
        ],
        onSave: function (o) {
          App.save('interviews', Object.assign(o, { person: c.person, type: 'Setting apart', status: 'Scheduled', notes: 'Set apart as ' + (c.calling || '') })).then(function () {
            App.toast(s.calendar === 'off' ? 'Booked' : 'Booked and on the calendar');
          });
        }
      });
    }
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Needs to be set apart (' + list.length + ')')));
    out.push(list.length ? h('div', { class: 'rows' }, list.map(function (c) {
      var a = appt(c);
      return h('div', { class: 'row' },
        h('div', { class: 'rt' }, h('b', null, c.person), h('small', null, [c.calling, a ? 'Booked ' + App.fmt(a.date) + (a.time ? ' ' + App.fmtTime(a.time) : '') + (a.interviewer ? ' with ' + a.interviewer : '') : 'Not booked yet'].filter(Boolean).join(' · '))),
        a ? h('button', { class: 'btn sm', onclick: function () { App.save('callings', Object.assign({}, c, { status: 'Set apart' })).then(function () { App.toast(c.person + ' set apart'); }); if (!/done/i.test(a.status || '')) App.save('interviews', Object.assign({}, a, { status: 'Done' })); } }, 'Mark set apart')
          : h('button', { class: 'btn sm primary', onclick: function () { book(c); } }, 'Book'));
    })) : h('p', { class: 'empty' }, 'Everyone sustained has been set apart.'));
  }

  /* ---------- Protecting Children and Youth training ---------- */
  function trainingStatus(t) {
    if (!t.completed) return { k: 'needed', label: 'Not taken', cls: 'bad' };
    var d = App.parse(t.completed); d.setFullYear(d.getFullYear() + 3);
    var due = App.iso(d), left = App.daysUntil(due);
    return left < 0 ? { k: 'expired', label: 'Expired ' + App.fmt(due), cls: 'bad' } : left <= 60 ? { k: 'soon', label: 'Renew by ' + App.fmt(due), cls: 'warn' } : { k: 'ok', label: 'Good until ' + App.fmt(due), cls: 'good' };
  }
  function editTraining(t) {
    App.form({
      title: t && t.id ? 'Training' : 'Add person', value: t || {},
      fields: [
        { k: 'person', label: 'Name', required: true },
        { k: 'calling', label: 'Calling', ph: 'e.g. Primary teacher, Young Women adviser' },
        { k: 'completed', label: 'Date they finished the training', type: 'date', hint: 'Leave blank if they haven’t taken it yet. It’s due within a month of the calling, then every 3 years.' },
        { k: 'email', label: 'Their email (optional)', type: 'email' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('training', o).then(function () { App.toast('Saved'); }); },
      onDelete: t && t.id ? function () { App.remove('training', t.id); } : null
    });
  }
  function training(d, out) {
    var list = (d.training || []).map(function (t) { return { t: t, s: trainingStatus(t) }; });
    var order = { needed: 0, expired: 1, soon: 2, ok: 3 };
    list.sort(function (a, b) { return order[a.s.k] - order[b.s.k] || (a.t.person < b.t.person ? -1 : 1); });
    var due = list.filter(function (x) { return x.s.k !== 'ok'; }).length;
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Protecting Children and Youth' + (due ? ' (' + due + ' to follow up)' : '')), h('button', { class: 'btn sm primary', onclick: function () { editTraining(); } }, '+ Add')));
    out.push(list.length ? h('div', { class: 'rows' }, list.map(function (x) {
      return h('button', { class: 'row', onclick: function () { editTraining(x.t); } },
        h('div', { class: 'rt' }, h('b', null, x.t.person), h('small', null, x.t.calling || '')), h('span', { class: 'pill ' + x.s.cls }, x.s.label));
    })) : h('p', { class: 'empty' }, 'Add everyone who works with children or youth (Primary, Young Women, Young Men, Sunday School youth teachers, the bishopric).'));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Due within one month of being called, then every 3 years. On the 1st of each month the executive secretary gets an email listing who needs it (his email goes in Settings › Bishopric & clerks, role “Executive Secretary”). Training: ',
      h('a', { href: 'https://www.churchofjesuschrist.org/callings/safety/protecting-children-and-youth', target: '_blank', rel: 'noopener' }, 'churchofjesuschrist.org'), '.'));
  }

  /* ---------- the bishop's calendar ---------- */
  function calendarCard(d, out) {
    var s = d.settings || {};
    var dow = +(s.apptDay || 2), vday = +(s.visitDay || 4);
    var nights = App.days(dow, 2), vnights = App.days(vday, 2);
    var appts = function (date) { return (d.interviews || []).filter(function (i) { return i.date === date && !/cancel/i.test(i.status || ''); }).length; };
    var visits = function (date) { return (d.visits || []).filter(function (v) { return v.date === date && !/cancel/i.test(v.status || ''); }).length; };
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Bishop’s calendar')));
    out.push(h('div', { class: 'rows' },
      nights.map(function (n) { return h('a', { class: 'row', href: '../interviews/' }, h('div', { class: 'rt' }, h('b', null, 'Appointments · ' + App.fmt(n)), h('small', null, appts(n) + ' booked · tap to book open slots')), h('i', { class: 'go' }, '›')); }),
      vnights.map(function (n) { return h('a', { class: 'row', href: '../visits/' }, h('div', { class: 'rt' }, h('b', null, 'Visits · ' + App.fmt(n)), h('small', null, visits(n) + ' planned')), h('i', { class: 'go' }, '›')); })));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Appointment night is ' + App.DAYS[dow] + ' and visit night is ' + App.DAYS[vday] + ' (change in Settings). Everything booked goes on the bishopric Google Calendar.'));
  }

  /* ---------- this week ---------- */
  function week(d, out) {
    var sun = App.nextSunday();
    var day = (d.sundays || []).filter(function (s) { return s.date === sun; })[0] || {};
    var wcDate = councilSundays(d, 1)[0], wc = councilOn(d, wcDate), wcThisWeek = wcDate === sun;
    var sa = (d.callings || []).filter(function (c) { return c.kind !== 'Release' && c.status === 'Sustained'; }).length;
    var tr = (d.training || []).filter(function (t) { return trainingStatus(t).k !== 'ok'; }).length;
    var todo = [
      [!day.invocation || !day.benediction, 'Prayers for ' + App.fmt(sun), (day.invocation || 'Invocation needed') + ' · ' + (day.benediction || 'Benediction needed'), 'prayers'],
      [wcThisWeek && (!wc || !wc.thought || !wc.prayer), 'Ward council' + (wcThisWeek ? ' this Sunday' : ''),
        !wcThisWeek ? 'No ward council this Sunday. Next one is ' + App.fmt(wcDate) + (wc && wc.thought && wc.prayer ? ' (ready)' : '')
          : wc ? (wc.thought ? 'Thought set' : 'Spiritual thought needed') + ', ' + (wc.prayer ? 'prayer set' : 'prayer needed') : 'Not planned yet', 'council'],
      [sa > 0, 'Set-apart appointments', sa + ' sustained and waiting to be set apart', 'callings'],
      [tr > 0, 'Protecting Children and Youth', tr + ' to follow up', 'training']
    ];
    out.push(h('div', { class: 'hd' }, h('h2', null, 'This week')));
    out.push(h('div', { class: 'rows' }, todo.map(function (t) {
      return h('button', { class: 'row', onclick: function () { tab = t[3]; App.paint(); window.scrollTo(0, 0); } },
        h('div', { class: 'rt' }, h('b', null, t[1]), h('small', null, t[2])), t[0] ? h('span', { class: 'pill warn' }, 'To do') : h('span', { class: 'pill good' }, 'Done'));
    })));
    ordinances(d, out, true);
    calendarCard(d, out);
  }

  App.start('secretary', function (d) {
    var tabBtn = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': tab === k ? 'true' : 'false', onclick: function () { tab = k; App.paint(); } }, t); };
    var out = [App.header('Executive Secretary', 'Prayers, council, ordinances & scheduling'),
      h('div', { class: 'chips' }, tabBtn('week', 'This week'), tabBtn('prayers', 'Prayers'), tabBtn('council', 'Ward council'), tabBtn('ordinances', 'Ordinances'), tabBtn('callings', 'Set aparts'), tabBtn('training', 'Training'))];
    if (tab === 'week') week(d, out);
    else if (tab === 'prayers') prayersTab(d, out);
    else if (tab === 'council') { wardCouncil(d, out); out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'The full agenda and action items are also in Agenda.')); }
    else if (tab === 'ordinances') ordinances(d, out, false);
    else if (tab === 'callings') setAparts(d, out);
    else training(d, out);
    return out;
  });
})();
