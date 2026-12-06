/* Ward Clerk: what needs recording in LCR (baptisms, blessings, ordinations, callings and releases), donor statements for
   tithing declaration, move-ins and move-outs, the Quarterly Report and year-end tithing reports, and the clerk's
   standing assignments. */
(function () {
  var h = App.h;
  var tab = 'week';

  function key(n) { return App.talkName(n || ''); }
  function short(iso) { return App.fmt(iso).replace(/^\w+, /, ''); }
  function addDays(iso, n) { var x = App.parse(iso); x.setDate(x.getDate() + n); return App.iso(x); }

  /* ---------- what needs entering in LCR ---------- */
  function recordItems(d) {
    var t = App.today(), out = [];
    App.childItems(d).baptisms.forEach(function (x) {
      x.steps.forEach(function (s) {
        if (s.who !== 'Ward clerk' || s.done || !s.now) return;
        out.push({ kind: s.k === 'form' ? 'Baptism form' : 'Baptism', name: x.c.name, what: s.k === 'form' ? 'Print the Baptism and Confirmation form and get a parent’s signature (turns 8 ' + short(x.eight) + ')' : 'Record the baptism and confirmation in LCR with the signed form (baptized ' + short(x.bap.date) + ')',
          due: s.due, late: s.late, done: function () { return App.save('children', Object.assign({}, x.c, s.k === 'form' ? { formReady: t } : { recorded: t })); } });
      });
    });
    (d.ordinances || []).forEach(function (o) {
      if (/8-year-old/i.test(o.kind || '') || o.recorded || /cancel/i.test(o.status || '') || !o.date) return;
      if (!(o.date < t || /done/i.test(o.status || ''))) return;
      out.push({ kind: o.kind, name: o.person, what: 'Record the ' + String(o.kind || 'ordinance').toLowerCase() + ' from ' + short(o.date) + ' in LCR', due: addDays(o.date, 7), late: addDays(o.date, 7) < t,
        done: function () { return App.save('ordinances', Object.assign({}, o, { recorded: t, status: 'Done' })); } });
    });
    (d.callings || []).forEach(function (c) {
      var ready = c.kind === 'Release' ? c.status === 'Released in sacrament' : c.status === 'Set apart';
      if (!ready) return;
      out.push({ kind: c.kind === 'Release' ? 'Release' : 'Calling', name: c.person, what: (c.kind === 'Release' ? 'Record the release from ' : 'Record the calling as ') + (c.calling || 'the calling') + ' in LCR', due: '', late: false,
        done: function () { return App.save('callings', Object.assign({}, c, { status: 'Recorded in LCR' })); } });
    });
    return out.sort(function (a, b) { return (a.due || '9999') < (b.due || '9999') ? -1 : 1; });
  }

  /* ---------- reports with deadlines ---------- */
  function reports(d) {
    var t = App.today(), y = +t.slice(0, 4), m = +t.slice(5, 7), out = [];
    var log = function (kind, period) { return (d.clerklog || []).filter(function (r) { return r.kind === kind && r.period === period; })[0]; };
    // Quarterly Report: the quarter that just ended is due before the 15th of the next month
    var q = Math.floor((m - 1) / 3), py = q === 0 ? y - 1 : y, pq = q === 0 ? 4 : q;
    var qDue = y + '-' + ('0' + (q * 3 + 1)).slice(-2) + '-14';
    if (t > qDue) { py = y; pq = q + 1; qDue = (q === 3 ? y + 1 : y) + '-' + ('0' + ((q + 1) % 4 * 3 + 1)).slice(-2) + '-14'; } // past this one: the current quarter, due next quarter
    out.push({ kind: 'quarterly', period: py + '-Q' + pq, title: 'Quarterly Report · Q' + pq + ' ' + py, what: 'Review with the bishop and submit in LCR', due: qDue, rec: log('quarterly', py + '-Q' + pq) });
    // Year-end tithing: report by Jan 15, tax statements by Jan 31 (shown from December)
    var ty = m === 12 ? y : m === 1 ? y - 1 : null;
    if (ty) {
      out.push({ kind: 'tithingReport', period: String(ty), title: 'Tithing declaration report ' + ty, what: 'Enter the declarations in LCR and submit the report', due: (ty + 1) + '-01-15', rec: log('tithingReport', String(ty)) });
      out.push({ kind: 'taxStatements', period: String(ty), title: 'Tax statements ' + ty, what: 'Give each donor their official tax / annual statement', due: (ty + 1) + '-01-31', rec: log('taxStatements', String(ty)) });
    }
    out.forEach(function (r) { r.done = !!(r.rec && r.rec.done); r.left = App.daysUntil(r.due); });
    return out;
  }
  function markReport(r) {
    App.save('clerklog', Object.assign({}, r.rec || {}, { kind: r.kind, period: r.period, done: App.today() })).then(function () { App.toast(r.title + ' marked done'); });
  }

  /* ---------- donor statements ---------- */
  function statements(d) {
    var td = App.tdItems(d), t = App.today();
    return td.list.filter(function (x) { return x.appt && !x.done; }).map(function (x) { x.late = !x.sent && x.due < t; x.soon = !x.sent && App.daysUntil(x.due) <= 7; return x; })
      .sort(function (a, b) { return a.appt.date + (a.appt.time || '') < b.appt.date + (b.appt.time || '') ? -1 : 1; });
  }
  function markSent(x) {
    App.save('households', Object.assign({}, x.hh, { statementSent: App.today() })).then(function () { App.toast('Donor statement marked sent'); });
  }

  /* ---------- move-ins and move-outs ---------- */
  function editMove(m) {
    m = m || { date: App.today(), kind: 'Move in', status: 'To do' };
    App.form({
      title: m.id ? m.household : 'Move in / move out', value: m,
      fields: [
        { k: 'household', label: 'Household', required: true },
        { k: 'kind', label: 'Type', type: 'select', options: ['Move in', 'Move out'], half: true },
        { k: 'date', label: 'Date', type: 'date', half: true },
        { k: 'status', label: 'Status', type: 'select', options: ['To do', 'Record requested', 'Done'], half: true },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2, ph: 'New address, who to tell (bishop, EQ, RS)…' }
      ],
      onSave: function (o) { App.save('moves', o).then(function () { App.toast(o.kind === 'Move in' ? 'Saved. Let the bishop and EQ/RS know so they can welcome them.' : 'Saved'); }); },
      onDelete: m.id ? function () { App.remove('moves', m.id); } : null
    });
  }
  function openMoves(d) { return (d.moves || []).filter(function (m) { return m.status !== 'Done'; }).sort(App.by('date')); }

  /* ---------- ward council minutes: recorded by the clerk, reviewed in bishopric meeting and at the next ward council ---------- */
  function councilDates(d, back) {
    var weeks = String((d.settings || {}).councilWeeks || '1,3').split(/[^0-9]+/).filter(Boolean).map(Number), out = [];
    var x = App.parse(App.today()); x.setDate(x.getDate() - x.getDay()); // this week's Sunday
    for (var i = 0; i < back; i++) { var iso = App.iso(x); if (weeks.indexOf(Math.ceil(x.getDate() / 7)) >= 0 && iso <= App.today()) out.push(iso); x.setDate(x.getDate() - 7); }
    return out;
  }
  function councilAt(d, date) { return (d.meetings || []).filter(function (m) { return m.type === 'Ward Council' && m.date === date; })[0]; }
  function minuteItems(d) {
    return councilDates(d, 10).map(function (date) {
      var m = councilAt(d, date) || { type: 'Ward Council', date: date };
      return { date: date, m: m, written: !!(m.minutes && m.minutes.trim()), bish: !!m.reviewedBishopric, council: !!m.reviewedCouncil };
    });
  }
  function editMinutes(x) {
    App.form({
      title: 'Ward council minutes \u00b7 ' + App.fmt(x.date), value: x.m,
      fields: [
        { k: 'minutes', label: 'Minutes', type: 'textarea', rows: 12, ph: 'Who attended, what was discussed, decisions, assignments (who / what / by when)\u2026' },
        { k: 'reviewedBishopric', label: 'Reviewed in bishopric meeting', type: 'checkbox' },
        { k: 'reviewedCouncil', label: 'Reviewed at the next ward council', type: 'checkbox' }
      ],
      extra: x.m.items ? h('div', { class: 'hint', style: 'white-space:pre-wrap' }, 'Agenda:\n' + x.m.items) : null,
      onSave: function (o) { o.type = 'Ward Council'; o.date = x.date; App.save('meetings', o).then(function () { App.toast('Minutes saved'); }); }
    });
  }
  function minuteRow(x) {
    var st = !x.written ? ['Write minutes', 'warn'] : !x.bish ? ['Review in bishopric', 'warn'] : !x.council ? ['Review at ward council', 'warn'] : ['Done', 'good'];
    return h('button', { class: 'row', onclick: function () { editMinutes(x); } },
      h('div', { class: 'rt' }, h('b', null, 'Ward council \u00b7 ' + App.fmt(x.date)), h('small', null, x.written ? (x.m.minutes.split('\n')[0].slice(0, 80)) : 'No minutes yet')),
      h('span', { class: 'pill ' + st[1] }, st[0]));
  }
  function minutes(d, out) {
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Ward council minutes')));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'The ward clerk records the minutes at each ward council (1st and 3rd Sundays), reviews them with the bishopric in bishopric meeting, and reviews them at the next ward council. Tap a meeting to write or check them off.'));
    out.push(rows(minuteItems(d), minuteRow, 'No ward council meetings yet.'));
  }

  /* ---------- tabs ---------- */
  function rows(list, fn, empty) { return list.length ? h('div', { class: 'rows' }, list.map(fn)) : h('p', { class: 'empty' }, empty); }

  function recordRow(r) {
    return h('div', { class: 'row' },
      h('div', { class: 'rt' }, h('b', null, r.name), h('small', null, r.kind + ' · ' + r.what), r.due ? h('small', { style: r.late ? 'color:var(--bad)' : '' }, (r.late ? 'Late · was due ' : 'Due ') + short(r.due)) : null),
      h('button', { class: 'btn sm primary', onclick: function () { r.done().then(function () { App.toast('Done'); }); } }, 'Done'));
  }
  function statementRow(x) {
    return h('div', { class: 'row' },
      h('div', { class: 'rt' }, h('b', null, x.hh.name), h('small', null, 'Appointment ' + App.fmt(x.appt.date) + (x.appt.time ? ' ' + App.fmtTime(x.appt.time) : '')),
        h('small', { style: x.late ? 'color:var(--bad)' : '' }, x.sent ? 'Statement sent' : (x.late ? 'Late · was due ' : 'Send by ') + short(x.due))),
      x.sent ? h('span', { class: 'pill good' }, 'Sent') : h('button', { class: 'btn sm' + (x.soon ? ' primary' : ''), onclick: function () { markSent(x); } }, 'Sent'));
  }
  function reportRow(r) {
    return h('div', { class: 'row' },
      h('div', { class: 'rt' }, h('b', null, r.title), h('small', null, r.what), h('small', { style: !r.done && r.left < 0 ? 'color:var(--bad)' : '' }, r.done ? 'Done ' + short(r.rec.done) : (r.left < 0 ? 'Late · was due ' : 'Due ') + short(r.due))),
      r.done ? h('span', { class: 'pill good' }, 'Done') : h('button', { class: 'btn sm' + (r.left <= 14 ? ' primary' : ''), onclick: function () { markReport(r); } }, 'Done'));
  }
  function moveRow(m) {
    return h('button', { class: 'row', onclick: function () { editMove(m); } },
      h('div', { class: 'rt' }, h('b', null, m.household), h('small', null, [m.kind, m.date && short(m.date), m.notes].filter(Boolean).join(' · '))),
      h('span', { class: 'pill' + (m.status === 'Done' ? ' good' : m.status === 'To do' ? ' warn' : '') }, m.status || 'To do'));
  }

  function week(d, out) {
    var recs = recordItems(d), sts = statements(d).filter(function (x) { return x.soon || x.late; }), reps = reports(d).filter(function (r) { return !r.done && r.left <= 30; }), mv = openMoves(d);
    var mfrom = (d.settings || {}).minutesFrom || '2026-12-01'; // tracking starts here; earlier meetings don't nag
    var mins = minuteItems(d).filter(function (x) { return x.date >= mfrom && (!x.written || !x.bish || !x.council); }).slice(0, 3);
    var n = recs.length + sts.length + reps.length + mv.length + mins.length;
    out.push(h('div', { class: 'hd' }, h('h2', null, n ? 'To do (' + n + ')' : 'All caught up')));
    if (mins.length) { out.push(h('div', { class: 'grp' }, 'Ward council minutes')); out.push(rows(mins, minuteRow)); }
    if (recs.length) { out.push(h('div', { class: 'grp' }, 'Records for LCR')); out.push(rows(recs, recordRow)); }
    if (sts.length) { out.push(h('div', { class: 'grp' }, 'Donor statements to send')); out.push(rows(sts, statementRow)); }
    if (reps.length) { out.push(h('div', { class: 'grp' }, 'Reports due')); out.push(rows(reps, reportRow)); }
    if (mv.length) { out.push(h('div', { class: 'grp' }, 'Move-ins and move-outs')); out.push(rows(mv, moveRow)); }
    if (!n) out.push(h('p', { class: 'empty' }, 'Nothing needs entering right now. Baptism forms, records, donor statements and reports show up here when they’re due.'));
  }

  function records(d, out) {
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Records to enter in LCR')));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'Baptism forms (6 weeks before each 8th birthday), baptisms and confirmations, baby blessings, ordinations, and callings once set apart or releases once announced. Tap Done once it’s entered.'));
    out.push(rows(recordItems(d), recordRow, 'Nothing to enter. Ordinances and callings show up here once they happen.'));
  }

  function tithing(d, out) {
    var td = App.tdItems(d), sts = statements(d), t = App.today();
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Donor statements')));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'Send each household its donor statement from LCR at least one week before their tithing declaration appointment (' + short(td.from) + '–' + short(td.to) + '). The executive secretary books the appointments. Help with donations when the finance clerk is away.'));
    out.push(rows(sts, statementRow, (d.households || []).length ? 'No upcoming tithing declaration appointments.' : 'The executive secretary adds households and books appointments on the Executive Secretary page.'));
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Reports')));
    out.push(rows(reports(d), reportRow));
  }

  function moves(d, out) {
    var all = (d.moves || []).slice().sort(App.by('date', true));
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Move-ins and move-outs'), h('button', { class: 'btn primary', onclick: function () { editMove(); } }, '+ Add')));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'Log households moving in or out, request or send their records in LCR, and let the bishop, elders quorum and Relief Society know so new families are welcomed.'));
    out.push(rows(all.slice(0, 40), moveRow, 'No moves logged yet.'));
  }

  function assignments(out) {
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Ward clerk assignments')));
    out.push(h('div', { class: 'card' }, h('ol', { style: 'margin:0;padding-left:20px;display:grid;gap:8px' }, App.ASSIGNMENTS.clerk.map(function (x) { return h('li', null, x); }))));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Email reminders go to whoever has the role “Ward Clerk” in Settings › Bishopric & clerks.'));
  }

  App.start('clerk', function (d) {
    var tabBtn = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': tab === k ? 'true' : 'false', onclick: function () { tab = k; App.paint(); } }, t); };
    var out = [App.header('Ward Clerk', 'Records, donor statements & reports'),
      h('div', { class: 'chips' }, tabBtn('week', 'This week'), tabBtn('records', 'Records'), tabBtn('minutes', 'Minutes'), tabBtn('tithing', 'Tithing & reports'), tabBtn('moves', 'Moves'), tabBtn('assign', 'Assignments'))];
    if (tab === 'week') week(d, out);
    else if (tab === 'records') records(d, out);
    else if (tab === 'minutes') minutes(d, out);
    else if (tab === 'tithing') tithing(d, out);
    else if (tab === 'moves') moves(d, out);
    else assignments(out);
    return out;
  });
})();
