/* Relief Society & Elders Quorum: their own visits and action items. The RS & EQ sign-in sees this page, Activities,
   Welfare, the ward calendar and the handbook; the bishopric sees everything and can hand them action items. */
(function () {
  var h = App.h;
  var ORGS = ['Relief Society', 'Elders Quorum'];
  var PURPOSES = ['Birthday', 'Ministering interview', 'New move-in welcome', 'Meals / new baby', 'Sick or homebound', 'Welfare needs', 'Reaching out', 'Temple & family history', 'Thank you', 'Other'];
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
  /* ---------- meals & compassionate service ---------- */
  var REASONS = ['New baby', 'Surgery or illness', 'Funeral', 'Hard time', 'Other'];
  function newMealPlan() {
    App.form({
      title: 'Start a meal sign-up', value: { org: org || 'Relief Society', start: App.today(), days: '5', every: '1', dropoff: '17:30' },
      fields: [
        { k: 'family', label: 'Meals for', required: true, ph: 'e.g. The Smith family' },
        { k: 'reason', label: 'Why', type: 'select', options: REASONS, half: true },
        { k: 'org', label: 'Organized by', type: 'select', options: ORGS, half: true },
        { k: 'start', label: 'First meal', type: 'date', required: true, half: true },
        { k: 'days', label: 'How many meals', type: 'select', options: ['1', '2', '3', '4', '5', '6', '7', '8', '10', '12', '14'], half: true },
        { k: 'every', label: 'How often', type: 'select', options: [{ v: '1', t: 'Every day' }, { v: '2', t: 'Every other day' }, { v: 'mwf', t: 'Mon, Wed, Fri' }], half: true },
        { k: 'dropoff', label: 'Drop-off time', type: 'time', half: true },
        { k: 'notes', label: 'Notes for whoever brings a meal', type: 'textarea', rows: 2, ph: 'e.g. Family of 5, no nuts, leave it in the cooler on the porch' }
      ],
      onSave: function (o) {
        var dates = [], x = App.parse(o.start), n = +o.days, guard = 0;
        while (dates.length < n && guard++ < 60) {
          if (o.every !== 'mwf' || [1, 3, 5].indexOf(x.getDay()) >= 0) dates.push(App.iso(x));
          x.setDate(x.getDate() + (o.every === '2' ? 2 : 1));
        }
        App.toast('Setting up ' + dates.length + ' meals\u2026');
        App.call('mealPlan', { org: o.org, family: o.family, reason: o.reason, dropoff: o.dropoff, notes: o.notes }, dates)
          .then(function () { return App.load(); }).then(function () { App.toast('Ready. Fill in who\u2019s bringing each meal.'); })
          .catch(function (e) { App.toast(e.message, true); });
      }
    });
  }
  function editSlot(sl, need) {
    App.form({
      title: need.family + ' \u00b7 ' + App.fmt(sl.date).replace(/, \d{4}$/, ''), value: sl,
      fields: [
        { k: 'who', label: 'Who\u2019s bringing it', ph: 'e.g. Sister Jones' },
        { k: 'what', label: 'What they\u2019re bringing', ph: 'e.g. Lasagna and salad' },
        { k: 'date', label: 'Date', type: 'date', required: true }
      ],
      onSave: function (o) { App.save('mealslots', o).then(function () { App.toast('Saved'); }); },
      onDelete: sl.id ? function () { App.remove('mealslots', sl.id); } : null
    });
  }
  function editNeed(need, slots) {
    App.form({
      title: need.family, value: need,
      fields: [
        { k: 'family', label: 'Meals for', required: true },
        { k: 'reason', label: 'Why', type: 'select', options: REASONS, half: true },
        { k: 'status', label: 'Status', type: 'select', options: ['Open', 'Done'], half: true },
        { k: 'dropoff', label: 'Drop-off time', type: 'time', half: true },
        { k: 'org', label: 'Organized by', type: 'select', options: ORGS, half: true },
        { k: 'notes', label: 'Notes for whoever brings a meal', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('mealneeds', o).then(function () { App.toast('Saved'); }); },
      onDelete: function () { slots.forEach(function (sl) { App.remove('mealslots', sl.id); }); App.remove('mealneeds', need.id); }
    });
  }
  function shareText(need, slots) {
    var lines = ['Meals for ' + need.family + (need.reason ? ' (' + need.reason.toLowerCase() + ')' : ''), need.dropoff ? 'Drop off by ' + App.fmtTime(need.dropoff) : '', need.notes || '', ''];
    slots.forEach(function (sl) { lines.push(App.fmt(sl.date).replace(/, \d{4}$/, '') + ': ' + (sl.who ? sl.who + (sl.what ? ' (' + sl.what + ')' : '') : 'OPEN')); });
    lines.push('', 'Reply if you can take an open day. Thank you!');
    var text = lines.filter(function (l, i) { return l !== '' || i > 2; }).join('\n');
    if (navigator.share) navigator.share({ text: text }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { App.toast('Copied. Paste it in a text or email.'); });
  }
  function meals(d) {
    var needs = (d.mealneeds || []).filter(mine), out = [];
    var open = needs.filter(function (n) { return n.status !== 'Done'; }), closed = needs.filter(function (n) { return n.status === 'Done'; });
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Meals & service'), h('button', { class: 'btn primary', onclick: newMealPlan }, '+ Meal sign-up')));
    if (!open.length) out.push(h('p', { class: 'empty' }, 'No meal sign-ups right now. Start one for a new baby, surgery, funeral or hard time.'));
    open.forEach(function (n) {
      var slots = (d.mealslots || []).filter(function (sl) { return sl.need === n.id; }).sort(App.by('date'));
      var filled = slots.filter(function (sl) { return sl.who; }).length;
      out.push(h('div', { class: 'card', style: 'display:grid;gap:8px' },
        h('div', { style: 'display:flex;align-items:center;gap:8px' },
          h('div', { style: 'flex:1;cursor:pointer', onclick: function () { editNeed(n, slots); } }, h('b', null, n.family), h('small', { class: 'muted', style: 'display:block' }, [n.reason, org ? '' : n.org, n.dropoff && 'drop off ' + App.fmtTime(n.dropoff), filled + ' of ' + slots.length + ' filled'].filter(Boolean).join(' \u00b7 '))),
          h('button', { class: 'btn sm', onclick: function () { shareText(n, slots); } }, 'Share')),
        n.notes ? h('small', { style: 'font-style:italic' }, n.notes) : null,
        h('div', { class: 'rows' }, slots.map(function (sl) {
          return h('button', { class: 'row' + (sl.date < App.today() ? ' done' : ''), onclick: function () { editSlot(sl, n); } },
            h('div', { style: 'width:64px;flex:none;font-weight:700;font-size:.9rem' }, App.fmt(sl.date).replace(/^(\w+), \w+ (\d+).*$/, '$1 $2')),
            h('div', { class: 'rt' }, h('b', null, sl.who || 'Open'), sl.what ? h('small', null, sl.what) : null),
            sl.who ? null : h('span', { class: 'pill warn' }, 'Needs someone'));
        }).concat([h('button', { class: 'row', onclick: function () { var last = slots.length ? App.parse(slots[slots.length - 1].date) : App.parse(App.today()); last.setDate(last.getDate() + 1); editSlot({ need: n.id, date: App.iso(last) }, n); } }, h('div', { class: 'rt' }, h('small', null, '+ Add a day')))]))));
    });
    if (closed.length) {
      out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showDone = !showDone; App.paint(); } }, showDone ? 'Hide finished' : 'Finished (' + closed.length + ')'));
      if (showDone) out.push(h('div', { class: 'rows' }, closed.map(function (n) { return h('button', { class: 'row done', onclick: function () { editNeed(n, (d.mealslots || []).filter(function (sl) { return sl.need === n.id; })); } }, h('div', { class: 'rt' }, h('b', null, n.family), h('small', null, n.reason || ''))); })));
    }
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Share sends the list with the open days so sisters and brothers can volunteer by text. Keep health details out; just what someone bringing a meal needs to know.'));
    return out;
  }

  /* ---------- ward birthdays (names and month-day only, from the bishopric's list) ---------- */
  var bdAll = false;
  function birthdays(d) {
    var t = App.parse(App.today()), out = [], soon = [];
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var next = function (md) { var x = new Date(t.getFullYear(), +md.slice(0, 2) - 1, +md.slice(3)); if (x < t) x.setFullYear(x.getFullYear() + 1); return x; };
    var planned = function (name) { return (d.orgvisits || []).some(function (v) { return /birthday/i.test(v.purpose || '') && !/cancel/i.test(v.status || '') && App.talkName(v.family) === App.talkName(name) && (!v.date || v.date >= App.iso(new Date(t.getTime() - 30 * 864e5))); }); };
    var row = function (b, x) {
      var p = planned(b.name);
      return h('div', { class: 'row' },
        h('div', { style: 'width:64px;flex:none;font-weight:700;font-size:.9rem' }, App.fmt(App.iso(x)).replace(/^(\w+), \w+ (\d+).*$/, '$1 $2')),
        h('div', { class: 'rt' }, h('b', null, b.name)),
        p ? h('span', { class: 'pill good' }, 'Visit planned') : h('button', { class: 'btn sm', onclick: function () { editVisit({ family: b.name, purpose: 'Birthday', date: App.iso(x), notes: 'Birthday ' + App.fmt(App.iso(x)).replace(/, \d{4}$/, '') }); } }, 'Plan visit'));
    };
    (d.birthdays || []).forEach(function (b) { if (!/^\d{2}-\d{2}$/.test(b.md || '')) return; var x = next(b.md); if ((x - t) / 864e5 <= 30) soon.push({ b: b, x: x }); });
    soon.sort(function (a, b) { return a.x - b.x; });
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Birthdays \u00b7 next 30 days')));
    if (!(d.birthdays || []).length) return out.concat([h('p', { class: 'empty' }, 'The bishopric hasn\u2019t added the ward birthday list yet.')]);
    out.push(soon.length ? h('div', { class: 'rows' }, soon.map(function (s) { return row(s.b, s.x); })) : h('p', { class: 'empty' }, 'No birthdays in the next 30 days.'));
    out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { bdAll = !bdAll; App.paint(); } }, bdAll ? 'Hide the full list' : 'All birthdays by month'));
    if (bdAll) MONTHS.forEach(function (mn, i) {
      var list = (d.birthdays || []).filter(function (b) { return +String(b.md).slice(0, 2) === i + 1; }).sort(function (a, b) { return a.md < b.md ? -1 : 1; });
      if (!list.length) return;
      out.push(h('div', { class: 'grp' }, mn + ' (' + list.length + ')'));
      out.push(h('div', { class: 'rows' }, list.map(function (b) { return row(b, next(b.md)); })));
    });
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Plan visit adds it to your Visits list. Names and birthdays come from the bishopric\u2019s ward list (no ages or contact info).'));
    return out;
  }

  /* ---------- the Church's Self-Reliance Plan form (nothing about who gets it is saved in the app) ---------- */
  var SR_FORM = 'https://assets.churchofjesuschrist.org/72/e6/72e6cfb30aff11eca545eeeeac1e6659b3d07aee/self_reliance_plan_for_members.pdf';
  var SR_EMAIL = 'ifgrandviewbishopric@gmail.com';
  function srMessage() {
    return ['Hi,', '',
      'We\u2019re glad to help. Here are two things to start with.', '',
      '1. Temporal Assistance and Self-Reliance: one page on how Church help works. In short, start with family and community resources, and we\u2019ll help you look. Then your EQ or RS president reviews your plan with you and talks with the bishop, who decides what help is given.', '',
      '2. The Self-Reliance Plan: please fill this out first. It covers your needs, income, expenses and goals:',
      SR_FORM, '',
      'The form is private, so we\u2019d prefer that you fill it out on paper and hand it to the bishop or your EQ or RS president. If you\u2019d rather email it, send it to ' + SR_EMAIL + '.', '',
      'If it\u2019s urgent, or you\u2019d like help or a printed copy, tell us right away.', '',
      'Thank you,', /belloli/i.test(App.me() || '') ? 'Bishop Belloli' : App.me() || ''].join('\n');
  }
  function selfReliance() {
    var copy = function () { if (navigator.clipboard) navigator.clipboard.writeText(srMessage()).then(function () { App.toast('Copied. Paste it in a text or email.'); }, function () { App.toast('Could not copy', true); }); };
    return [
      h('div', { class: 'hd' }, h('h2', null, 'Self-Reliance Plan')),
      h('div', { class: 'card' },
        h('b', null, 'The form for anyone asking for help'),
        h('small', { class: 'muted' }, 'Send it, or print it and hand it over. Paper copies are preferred, for privacy.'),
        h('div', { class: 'chips' },
          h('a', { class: 'btn', href: SR_FORM, target: '_blank', rel: 'noopener' }, 'Open form'),
          App.sendPaper ? h('button', { class: 'btn primary', onclick: function () { App.sendPaper('member', 'Temporal Assistance and Self-Reliance', srMessage()); } }, 'Email both') : null,
          h('button', { class: 'btn', onclick: copy }, 'Copy message')),
        h('small', { class: 'muted' }, 'Email both opens a message with the Temporal Assistance page attached and a link to the form. On a computer, the page downloads and you attach it yourself.')),
      App.papers ? h('div', { class: 'grp' }, 'To go with it') : null,
      App.papers ? App.papers(['member', 'checklist']) : null,
      h('div', { class: 'grp' }, 'What the message says'),
      h('div', { class: 'card', style: 'white-space:pre-wrap;overflow-wrap:anywhere;font-size:.93rem' }, srMessage()),
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Give completed forms to the bishop. Don\u2019t put what\u2019s on them, or who filled one out, in action items or visits.')
    ];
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
        late ? h('span', { class: 'pill bad' }, 'Late') : /^(Bishopric|Ward council|Ward clerk)$/.test(a.from || '') ? h('span', { class: 'pill' }, 'From ' + a.from.toLowerCase()) : null);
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
      h('div', { class: 'chips' }, tb('actions', 'Action items'), tb('visits', 'Visits'), tb('bdays', 'Birthdays'), tb('meals', 'Meals'), tb('selfrel', 'Self-reliance form'), App.resources ? tb('help', 'Community resources') : null)
    ].concat(tab === 'visits' ? visits(d) : tab === 'meals' ? meals(d) : tab === 'bdays' ? birthdays(d) : tab === 'selfrel' ? selfReliance() : tab === 'help' ? App.resources() : actions(d)).concat([
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, App.limited()
        ? 'The bishopric can see this page and add action items for you. Welfare needs go on the locked Welfare page.'
        : 'Relief Society and Elders Quorum presidencies see this page with the activities passcode. Add action items here to hand them something from ward council.')
    ]);
  });
})();
