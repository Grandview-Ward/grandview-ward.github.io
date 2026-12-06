/* Relief Society & Elders Quorum: their own visits and action items. The RS & EQ sign-in sees this page, Activities,
   Welfare, the ward calendar and the handbook; the bishopric sees everything and can hand them action items. */
(function () {
  var h = App.h;
  var ORGS = ['Relief Society', 'Elders Quorum'];
  var PURPOSES = ['Ministering interview', 'New move-in welcome', 'Meals / new baby', 'Sick or homebound', 'Welfare needs', 'Reaching out', 'Temple & family history', 'Thank you', 'Other'];
  var STATUS = ['Planned', 'Done', 'Canceled'];
  var tab = 'actions', showDone = false;
  var org = (function () { try { return localStorage.getItem('rseqOrg') || ''; } catch (e) { return ''; } })();
  function setOrg(o) { org = o; try { localStorage.setItem('rseqOrg', o); } catch (e) {} App.paint(); }
  var mine = function (x) { return !org || x.org === org; };

  function editVisit(v) {
    v = Object.assign({ status: 'Planned', org: org || '' }, v || {});
    App.form({
      title: v.id ? 'Visit' : 'Plan a visit', value: v,
      fields: [
        { k: 'org', label: 'Organization', type: 'select', options: [{ v: '', t: 'Choose…' }].concat(ORGS), required: true, half: true },
        { k: 'status', label: 'Status', type: 'select', options: STATUS, half: true },
        { k: 'family', label: 'Who to visit', required: true, ph: 'e.g. The Smith family' },
        { k: 'visitors', label: 'Who’s going', ph: 'e.g. Sister Jones and Sister Lee' },
        { k: 'purpose', label: 'Purpose', type: 'select', options: PURPOSES },
        { k: 'date', label: 'Date (blank if not scheduled yet)', type: 'date', half: true },
        { k: 'time', label: 'Time', type: 'time', half: true },
        { k: 'cancelReason', label: 'Why canceled', list: ['Not home', 'Asked to reschedule', 'Sickness', 'Visitor unavailable', 'Other'] },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2, hint: 'Logistics only. Keep confidential matters out of the app.' }
      ],
      onSave: function (o) { if (!/cancel/i.test(o.status || '')) o.cancelReason = ''; App.save('orgvisits', o).then(function () { App.toast('Saved'); }); },
      onDelete: v.id ? function () { App.remove('orgvisits', v.id); } : null
    });
    var st = document.getElementById('f_status'), why = document.getElementById('f_cancelReason'), wrap = why && why.closest('.field');
    var sync = function () { if (wrap) wrap.style.display = /cancel/i.test(st.value) ? '' : 'none'; };
    if (st) { st.addEventListener('change', sync); sync(); }
  }
  function editAction(a) {
    var bishopric = !App.limited();
    a = Object.assign({ org: org || '', from: bishopric ? 'Bishopric' : '' }, a || {});
    App.form({
      title: a.id ? 'Action item' : 'Add an action item', value: a,
      fields: [
        { k: 'task', label: 'What needs to be done', required: true, type: 'textarea', rows: 2 },
        { k: 'org', label: 'For', type: 'select', options: [{ v: '', t: 'Choose…' }].concat(ORGS), required: true, half: true },
        { k: 'due', label: 'Due', type: 'date', half: true },
        { k: 'owner', label: 'Who’s doing it', ph: 'e.g. Sister Jones', half: true },
        { k: 'from', label: 'From', type: 'select', options: ['', 'Bishopric', 'Ward council', 'Presidency'], half: true },
        { k: 'done', label: 'Done', type: 'checkbox' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('orgactions', o).then(function () { App.toast('Saved'); }); },
      onDelete: a.id ? function () { App.remove('orgactions', a.id); } : null
    });
  }
  function visitRow(v) {
    var done = /done/i.test(v.status || ''), off = /cancel/i.test(v.status || '');
    return h('button', { class: 'row' + (done || off ? ' done' : ''), onclick: function () { editVisit(v); } },
      v.date ? h('div', { style: 'width:64px;flex:none;font-weight:700;font-size:.9rem' }, App.fmt(v.date).replace(/^(\w+), \w+ (\d+).*$/, '$1 $2')) : null,
      h('div', { class: 'rt' }, h('b', null, v.family), h('small', null, (off ? ['Canceled: ' + (v.cancelReason || 'no reason given')] : [v.purpose, v.visitors && 'with ' + v.visitors, v.time && App.fmtTime(v.time)]).concat(org ? [] : [v.org]).filter(Boolean).join(' · '))),
      done ? h('span', { class: 'pill good' }, 'Done') : off ? null : !v.date ? h('span', { class: 'pill warn' }, 'Not scheduled') : null);
  }
  function visits(d) {
    var all = (d.orgvisits || []).filter(mine), t = App.today(), out = [];
    var open = function (v) { return !/done|cancel/i.test(v.status || ''); };
    var todo = all.filter(function (v) { return open(v) && !v.date; });
    var coming = all.filter(function (v) { return open(v) && v.date && v.date >= t; }).sort(App.by('date'));
    var overdue = all.filter(function (v) { return open(v) && v.date && v.date < t; }).sort(App.by('date'));
    var past = all.filter(function (v) { return !open(v); }).sort(App.by('date', true));
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Visits'), h('button', { class: 'btn primary', onclick: function () { editVisit(); } }, '+ Visit')));
    if (overdue.length) { out.push(h('div', { class: 'grp' }, 'Did these happen?')); out.push(h('div', { class: 'rows' }, overdue.map(visitRow))); }
    out.push(h('div', { class: 'grp' }, 'Coming up'));
    out.push(coming.length ? h('div', { class: 'rows' }, coming.map(visitRow)) : h('p', { class: 'empty' }, 'Nothing scheduled.'));
    out.push(h('div', { class: 'grp' }, 'To schedule (' + todo.length + ')'));
    out.push(todo.length ? h('div', { class: 'rows' }, todo.map(visitRow)) : h('p', { class: 'empty' }, 'Add families you want to visit, and give them a date when you’re ready.'));
    if (past.length) {
      out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showDone = !showDone; App.paint(); } }, showDone ? 'Hide done & canceled' : 'Done & canceled (' + past.length + ')'));
      if (showDone) out.push(h('div', { class: 'rows' }, past.slice(0, 80).map(visitRow)));
    }
    return out;
  }
  function actions(d) {
    var all = (d.orgactions || []).filter(mine), out = [];
    var open = all.filter(function (a) { return a.done !== 'yes'; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
    var done = all.filter(function (a) { return a.done === 'yes'; }).sort(App.by('updated', true));
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Action items (' + open.length + ')'), h('button', { class: 'btn primary', onclick: function () { editAction(); } }, '+ Action item')));
    out.push(open.length ? h('div', { class: 'rows' }, open.map(function (a) {
      var late = a.due && a.due < App.today();
      return h('div', { class: 'row', style: 'cursor:pointer', onclick: function () { editAction(a); } },
        h('input', { type: 'checkbox', style: 'width:22px;height:22px;flex:none', 'aria-label': 'Done', onclick: function (e) { e.stopPropagation(); App.save('orgactions', Object.assign({}, a, { done: 'yes' })).then(function () { App.toast('Done'); }); } }),
        h('div', { class: 'rt' }, h('b', null, a.task), h('small', null, [org ? '' : a.org, a.owner, a.due && 'Due ' + App.fmt(a.due).replace(/, \d{4}$/, '')].filter(Boolean).join(' · '))),
        late ? h('span', { class: 'pill bad' }, 'Late') : a.from === 'Bishopric' || a.from === 'Ward council' ? h('span', { class: 'pill' }, 'From ' + a.from.toLowerCase()) : null);
    })) : h('p', { class: 'empty' }, 'Nothing to do right now.'));
    if (done.length) {
      out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showDone = !showDone; App.paint(); } }, showDone ? 'Hide done' : 'Done (' + done.length + ')'));
      if (showDone) out.push(h('div', { class: 'rows' }, done.slice(0, 60).map(function (a) {
        return h('button', { class: 'row done', onclick: function () { editAction(a); } }, h('div', { class: 'rt' }, h('b', null, a.task), h('small', null, [org ? '' : a.org, a.owner].filter(Boolean).join(' · '))));
      })));
    }
    return out;
  }

  App.start('rseq', function (d) {
    var chip = function (o, t) { return h('button', { class: 'chip', 'aria-pressed': org === o ? 'true' : 'false', onclick: function () { setOrg(o); } }, t); };
    var tb = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': tab === k ? 'true' : 'false', onclick: function () { tab = k; showDone = false; App.paint(); } }, t); };
    var openCount = function (o) { return (d.orgactions || []).filter(function (a) { return a.org === o && a.done !== 'yes'; }).length; };
    return [
      App.header('RS & EQ', 'Relief Society · Elders Quorum'),
      h('div', { class: 'chips' }, chip('', 'Both'), chip('Relief Society', 'Relief Society' + (openCount('Relief Society') ? ' (' + openCount('Relief Society') + ')' : '')), chip('Elders Quorum', 'Elders Quorum' + (openCount('Elders Quorum') ? ' (' + openCount('Elders Quorum') + ')' : ''))),
      h('div', { class: 'chips' }, tb('actions', 'Action items'), tb('visits', 'Visits'))
    ].concat(tab === 'visits' ? visits(d) : actions(d)).concat([
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, App.limited()
        ? 'The bishopric can see this page and add action items for you. Welfare needs go on the locked Welfare page.'
        : 'Relief Society and Elders Quorum presidencies see this page with the activities passcode. Add action items here to hand them something from ward council.')
    ]);
  });
})();
