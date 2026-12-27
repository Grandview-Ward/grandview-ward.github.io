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
    // Monthly financial statements: the bishop and a counselor review last month's in the first two weeks
    var lm = new Date(y, m - 2, 1), lmKey = lm.getFullYear() + '-' + ('0' + (lm.getMonth() + 1)).slice(-2);
    var reviewers = String((d.settings || {}).finReview || 'Bishop, Second Counselor');
    if (reviewers.toLowerCase() !== 'off') out.push({ kind: 'finReview', period: lmKey, title: 'Financial statements \u00b7 ' + lm.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), what: 'Reviewed by ' + App.whoNames(d, reviewers) + ' in LCR', due: y + '-' + ('0' + m).slice(-2) + '-14', rec: log('finReview', lmKey) });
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
      onSave: function (o) { App.save('moves', o).then(function () { App.toast(o.kind === 'Move in' && !m.id ? 'Saved. Relief Society and Elders Quorum each got a \u201cwelcome them\u201d item.' : 'Saved'); }); },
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
  function councilNext(d) {
    var weeks = String((d.settings || {}).councilWeeks || '1,3').split(/[^0-9]+/).filter(Boolean).map(Number);
    return App.sundays(10).filter(function (x) { return weeks.indexOf(Math.ceil(App.parse(x).getDate() / 7)) >= 0; })[0];
  }
  function councilAt(d, date) { return (d.meetings || []).filter(function (m) { return m.type === 'Ward Council' && m.date === date; })[0]; }
  function minuteItems(d) {
    return councilDates(d, 10).map(function (date) {
      var m = councilAt(d, date) || { type: 'Ward Council', date: date };
      return { date: date, m: m, written: !!m.minutesDone || !!(m.minutes && m.minutes.trim()), bish: !!m.reviewedBishopric, council: !!m.reviewedCouncil };
    });
  }
  function check(x, field, label) {
    var o = {}; o[field] = x.m[field] ? '' : 'yes';
    App.save('meetings', Object.assign({ type: 'Ward Council', date: x.date }, x.m, o)).then(function () { App.toast(o[field] ? label : 'Unchecked'); });
  }
  function minuteRow(x) {
    var st = !x.written ? ['Write minutes', 'warn'] : !x.bish ? ['Review in bishopric', 'warn'] : !x.council ? ['Review at ward council', 'warn'] : ['Done', 'good'];
    var box = function (on, field, text, done) {
      return h('button', { class: 'btn sm' + (on ? '' : ''), style: on ? 'color:var(--good)' : '', onclick: function (e) { e.stopPropagation(); check(x, field, done); } }, (on ? '\u2713 ' : '') + text);
    };
    return h('div', { class: 'row', style: 'display:grid;gap:6px;align-items:stretch' },
      h('div', { style: 'display:flex;justify-content:space-between;gap:8px;align-items:center' },
        h('div', null, h('b', null, 'Ward council \u00b7 ' + App.fmt(x.date)), h('small', { class: 'muted', style: 'display:block' }, 'Ward Council \u203a ' + x.date.slice(0, 4) + ' \u203a Q' + (Math.floor((+x.date.slice(5, 7) - 1) / 3) + 1))),
        h('span', { class: 'pill ' + st[1] }, st[0])),
      h('div', { class: 'chips' },
        h('button', { class: 'btn sm primary', onclick: function () { App.openMinutes('council', x.date); } }, 'Open minutes'),
        box(x.written, 'minutesDone', 'Written', 'Marked written'),
        box(x.bish, 'reviewedBishopric', 'Bishopric reviewed', 'Reviewed in bishopric meeting'),
        box(x.council, 'reviewedCouncil', 'Council reviewed', 'Reviewed at ward council')));
  }
  function minutes(d, out) {
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Ward council minutes')));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'Minutes are kept in Google Drive, one doc per meeting next to its agenda (Ward Council \u203a year \u203a quarter), under that folder\u2019s sharing. Only the checkmarks are kept in the app. Write decisions and assignments; leave personal or confidential matters out.'));
    out.push(rows(minuteItems(d), minuteRow, 'No ward council meetings yet.'));
    out.push(h('div', { class: 'card', style: 'display:flex;align-items:center;gap:10px;justify-content:space-between' },
      h('div', null, h('b', null, 'Bishopric meeting minutes'), h('small', { class: 'muted', style: 'display:block' }, 'One doc a year in Bishopric Meeting \u203a Minutes, newest meeting on top.')),
      h('button', { class: 'btn', onclick: function () { App.openMinutes('bishopric', App.nextSunday()); } }, 'Open')));
  }

  /* ---------- Protecting Children and Youth training ---------- */
  function trainingStatus(t) {
    if (!t.completed) return { k: 'needed', label: 'Not taken', cls: 'bad' };
    var d = App.parse(t.completed); d.setFullYear(d.getFullYear() + 3);
    var due = App.iso(d), left = App.daysUntil(due);
    return left < 0 ? { k: 'expired', label: 'Expired ' + App.fmt(due), cls: 'bad' } : left <= 60 ? { k: 'soon', label: 'Renew by ' + App.fmt(due), cls: 'warn' } : { k: 'ok', label: 'Good until ' + App.fmt(due), cls: 'good' };
  }
  /* Shows the reminder email (sign in to the Church Account, then the training link) and sends it from the bishopric Gmail. */
  function remindTraining(t) {
    App.call('trainingReminder', t.id, true).then(function (m) {
      App.sheet('Email ' + t.person,
        h('div', { style: 'display:grid;gap:8px' },
          h('div', { class: 'kv' }, h('span', null, 'To'), h('b', null, m.to || 'No email yet'), h('span', null, 'Subject'), h('b', null, m.subject)),
          h('div', { class: 'mail', style: 'overflow-wrap:anywhere' }, m.body),
          h('p', { class: 'muted', style: 'margin:0;font-size:.84rem' }, 'Sends from the bishopric Gmail.')),
        function (close) {
          return [h('button', { class: 'btn', onclick: close }, 'Cancel'), h('button', { class: 'btn primary', disabled: !m.to, onclick: function (e) {
            e.target.disabled = true; e.target.textContent = 'Sending\u2026';
            App.call('trainingReminder', t.id).then(function (saved) {
              close(); var L = App.data().training, i = L.findIndex(function (x) { return x.id === saved.id; }); if (i >= 0) L[i] = saved;
              App.paint(); App.toast('Reminder sent to ' + saved.person);
            }).catch(function (err) { e.target.disabled = false; e.target.textContent = 'Send'; App.toast(err.message, true); });
          } }, 'Send')];
        });
    }).catch(function (e) { App.toast(e.message, true); });
  }
  function editTraining(t) {
    var isNew = !(t && t.id);
    App.form({
      title: isNew ? 'Add person' : 'Training', value: Object.assign({ remind: isNew ? 'yes' : '' }, t || {}),
      fields: [
        { k: 'person', label: 'Name', required: true },
        { k: 'calling', label: 'Calling', ph: 'e.g. Primary teacher, Young Women adviser' },
        { k: 'completed', label: 'Date they finished the training', type: 'date', hint: 'Leave blank if they haven’t taken it yet. It’s due within a month of the calling, then every 3 years.' },
        { k: 'email', label: 'Their email', type: 'email', inputmode: 'email' },
        { k: 'remind', label: 'Email them a reminder with the link (and to sign in to their Church Account first)', type: 'checkbox' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) {
        var remind = o.remind === 'yes'; delete o.remind;
        App.save('training', o).then(function (saved) {
          if (remind && saved.email && trainingStatus(saved).k !== 'ok') remindTraining(saved);
          else App.toast(remind && !saved.email ? 'Saved. Add their email to send a reminder.' : 'Saved');
        });
      },
      onDelete: isNew ? null : function () { App.remove('training', t.id); }
    });
  }
  function training(d, out) {
    var list = (d.training || []).map(function (t) { return { t: t, s: trainingStatus(t) }; });
    var order = { needed: 0, expired: 1, soon: 2, ok: 3 };
    list.sort(function (a, b) { return order[a.s.k] - order[b.s.k] || (a.t.person < b.t.person ? -1 : 1); });
    var due = list.filter(function (x) { return x.s.k !== 'ok'; }).length;
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Protecting Children and Youth' + (due ? ' (' + due + ' to follow up)' : '')), h('button', { class: 'btn sm primary', onclick: function () { editTraining(); } }, '+ Add')));
    out.push(list.length ? h('div', { class: 'rows' }, list.map(function (x) {
      return h('div', { class: 'row', style: 'cursor:pointer', onclick: function () { editTraining(x.t); } },
        h('div', { class: 'rt' }, h('b', null, x.t.person), h('small', null, [x.t.calling, x.t.remindedAt && 'Emailed ' + App.fmt(App.iso(new Date(x.t.remindedAt))).replace(/^\w+, /, '')].filter(Boolean).join(' \u00b7 '))),
        h('div', { style: 'display:grid;gap:6px;justify-items:end' }, h('span', { class: 'pill ' + x.s.cls }, x.s.label),
          x.s.k !== 'ok' && x.t.email ? h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); remindTraining(x.t); } }, x.t.remindedAt ? 'Email again' : 'Email reminder') : null));
    })) : h('p', { class: 'empty' }, 'Add everyone who works with children or youth (Primary, Young Women, Young Men, Sunday School youth teachers, the bishopric).'));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Due within one month of being called, then every 3 years. The ward clerk reviews this list at every ward council. On the 1st of each month, and the day before each ward council, he gets an email listing who needs it (role “Ward Clerk” in Settings › Bishopric & clerks). Training: ',
      h('a', { href: 'https://www.churchofjesuschrist.org/callings/safety/protecting-children-and-youth', target: '_blank', rel: 'noopener' }, 'churchofjesuschrist.org'), '.'));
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
    var tr = (d.training || []).map(function (t) { return { t: t, s: trainingStatus(t) }; }).filter(function (x) { return x.s.k !== 'ok'; });
    var nextCouncil = councilNext(d), wc = nextCouncil && councilAt(d, nextCouncil) || {};
    var trCheck = nextCouncil && App.daysUntil(nextCouncil) <= 6 && !wc.pcyReviewed;
    var resv = App.toReserve(d, 60);
    var mfrom = (d.settings || {}).minutesFrom || '2026-12-01'; // tracking starts here; earlier meetings don't nag
    var mins = minuteItems(d).filter(function (x) { return x.date >= mfrom && (!x.written || !x.bish || !x.council); }).slice(0, 3);
    var n = recs.length + sts.length + reps.length + mv.length + mins.length + (trCheck ? 1 : 0) + resv.length;
    out.push(h('div', { class: 'hd' }, h('h2', null, n ? 'To do (' + n + ')' : 'All caught up')));
    if (resv.length) {
      out.push(h('div', { class: 'grp' }, 'Ward calendar \u00b7 reserve the building'));
      out.push(h('div', { class: 'rows' }, resv.map(function (x) {
        return h('div', { class: 'row' }, h('div', { class: 'rt' }, h('b', null, x.title), h('small', null, App.fmt(x.date) + ' \u00b7 ' + x.org)),
          h('button', { class: 'btn sm primary', onclick: function () { window.open('https://www.churchofjesuschrist.org/calendar', '_blank'); App.save(x.src, Object.assign({}, x.e, { reserved: App.today() })).then(function () { App.toast('Marked reserved'); }); } }, 'Reserve'));
      })));
    }
    if (trCheck) {
      out.push(h('div', { class: 'grp' }, 'Protecting Children and Youth'));
      out.push(h('div', { class: 'rows' }, h('div', { class: 'row' },
        h('div', { class: 'rt' }, h('b', null, 'Review training at ward council \u00b7 ' + short(nextCouncil)), h('small', null, tr.length ? tr.length + ' to follow up: ' + tr.slice(0, 4).map(function (x) { return x.t.person; }).join(', ') + (tr.length > 4 ? '\u2026' : '') : 'Everyone is current.')),
        h('div', { style: 'display:grid;gap:6px;justify-items:end' },
          h('button', { class: 'btn sm', onclick: function () { tab = 'training'; App.paint(); window.scrollTo(0, 0); } }, 'List'),
          h('button', { class: 'btn sm primary', onclick: function () { App.save('meetings', Object.assign({ type: 'Ward Council', date: nextCouncil }, wc, { pcyReviewed: 'yes' })).then(function () { App.toast('Reviewed at ward council'); }); } }, 'Reviewed')))));
    }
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

  function assignments(d, out) {
    out.push(App.roleTodos(d, 'Ward Clerk').view);
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Ward clerk assignments')));
    out.push(h('div', { class: 'card' }, h('ol', { style: 'margin:0;padding-left:20px;display:grid;gap:8px' }, App.ASSIGNMENTS.clerk.map(function (x) { return h('li', null, x); }))));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Email reminders go to whoever has the role “Ward Clerk” in Settings › Bishopric & clerks.'));
  }

  App.start('clerk', function (d) {
    var tabBtn = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': tab === k ? 'true' : 'false', onclick: function () { tab = k; App.paint(); } }, t); };
    var out = [App.header('Ward Clerk', 'Records, donor statements & reports'),
      h('div', { class: 'chips' }, tabBtn('week', 'This week'), tabBtn('records', 'Records'), tabBtn('minutes', 'Minutes'), tabBtn('training', 'Training'), tabBtn('tithing', 'Tithing & reports'), tabBtn('moves', 'Moves'), tabBtn('assign', 'Assignments'))];
    if (tab === 'week') week(d, out);
    else if (tab === 'records') records(d, out);
    else if (tab === 'minutes') minutes(d, out);
    else if (tab === 'training') training(d, out);
    else if (tab === 'tithing') tithing(d, out);
    else if (tab === 'moves') moves(d, out);
    else assignments(d, out);
    return out;
  });
})();
