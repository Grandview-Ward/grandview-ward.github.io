/* Agenda: bishopric / ward council / youth council agendas, plus action items with an owner and due date. */
(function () {
  var h = App.h;
  var TYPES = ['Bishopric', 'Ward Council', 'Youth Council', 'Other'];
  var tab = 'actions', openId = null, showDone = false;

  function template(type) {
    var s = (App.data() || {}).settings || {};
    return type === 'Ward Council' ? s.agendaWardCouncil : type === 'Youth Council' ? s.agendaYouthCouncil : type === 'Bishopric' ? s.agendaBishopric : '';
  }

  function editMeeting(m) {
    var isNew = !m || !m.id;
    m = m || { date: App.nextSunday(), type: 'Bishopric' };
    var sel;
    App.form({
      title: isNew ? 'New meeting' : 'Meeting', value: m,
      fields: [
        { k: 'type', label: 'Meeting', type: 'select', options: TYPES, half: true },
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'items', label: 'Agenda (one item per line)', type: 'textarea', rows: 10, def: isNew ? template(m.type) : '' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 4 }
      ],
      onSave: function (o) { App.save('meetings', o).then(function (s) { openId = s.id; tab = 'meetings'; App.paint(); App.toast('Saved'); }); },
      onDelete: function () { openId = null; App.remove('meetings', m.id); }
    });
    if (isNew) { // swap the template when the meeting type changes
      sel = document.getElementById('f_type'); var ta = document.getElementById('f_items');
      sel.addEventListener('change', function () { var cur = ta.value.trim(); if (!cur || TYPES.some(function (t) { return (template(t) || '').trim() === cur; })) ta.value = template(sel.value) || ''; });
    }
  }

  function editAction(a) {
    a = a || { owner: App.me() };
    App.form({
      title: a.id ? 'Action item' : 'New action item', value: a,
      fields: [
        { k: 'task', label: 'What needs to happen', required: true, type: 'textarea', rows: 2 },
        { k: 'owner', label: 'Who', list: function () { return App.people(); }, half: true },
        { k: 'due', label: 'Due', type: 'date', half: true },
        { k: 'meetingId', label: 'From meeting', type: 'select', options: function () {
          return [{ v: '', t: '—' }].concat((App.data().meetings || []).slice().sort(App.by('date', true)).slice(0, 20).map(function (m) { return { v: m.id, t: m.type + ' · ' + App.fmt(m.date) }; }));
        } },
        { k: 'org', label: 'Give it to', type: 'select', options: [{ v: '', t: 'Bishopric (stays here)' }, 'Relief Society', 'Elders Quorum'], hint: 'Relief Society or Elders Quorum puts it on their list in the app (RS & EQ page).' },
        { k: 'done', label: 'Done', type: 'checkbox' }
      ],
      onSave: function (o) {
        if (o.org) { // hand it to RS or EQ: it moves to their action list
          App.save('orgactions', { org: o.org, task: o.task, owner: o.owner === App.me() ? '' : o.owner, due: o.due, done: o.done, from: o.meetingId ? 'Ward council' : 'Bishopric' })
            .then(function () { if (a.id) App.remove('actions', a.id); App.toast('On the ' + o.org + ' list'); });
          return;
        }
        App.save('actions', o).then(function () { App.toast('Saved'); });
      },
      onDelete: function () { App.remove('actions', a.id); }
    });
  }

  function actionRow(a) {
    var n = a.due ? App.daysUntil(a.due) : null;
    return h('div', { class: 'row' + (a.done === 'yes' ? ' done' : ''), onclick: function () { editAction(a); } },
      h('button', { class: 'check' + (a.done === 'yes' ? ' on' : ''), 'aria-label': a.done === 'yes' ? 'Mark not done' : 'Mark done', onclick: function (e) {
        e.stopPropagation(); App.save('actions', Object.assign({}, a, { done: a.done === 'yes' ? '' : 'yes' }));
      } }),
      h('div', { class: 'rt' }, h('b', null, a.task), h('small', null, [a.owner || 'No one assigned', a.due && 'due ' + App.fmt(a.due)].filter(Boolean).join(' · '))),
      a.done !== 'yes' && n !== null && n < 0 ? h('span', { class: 'pill bad' }, 'Overdue') : a.done !== 'yes' && n !== null && n <= 2 ? h('span', { class: 'pill warn' }, n === 0 ? 'Today' : 'Soon') : null);
  }

  App.start('agenda', function (d) {
    var tabBtn = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': tab === k ? 'true' : 'false', onclick: function () { tab = k; openId = null; App.paint(); } }, t); };
    var out = [App.header('Agenda', 'Meetings & action items'),
      h('div', { class: 'card noprint', style: 'display:flex;align-items:center;gap:10px;justify-content:space-between' },
        h('div', null, h('b', null, 'Bishopric meeting minutes'), h('small', { class: 'muted', style: 'display:block' }, 'Kept in Google Drive (Bishopric Meeting \u203a Minutes). Decisions and assignments only.')),
        h('button', { class: 'btn primary', onclick: function () { App.openMinutes('bishopric', App.nextSunday()); } }, 'Minutes')),
      h('div', { class: 'hd noprint' }, h('div', { class: 'chips' }, tabBtn('actions', 'Action items'), tabBtn('meetings', 'Meetings')),
        h('button', { class: 'btn primary', onclick: function () { tab === 'actions' ? editAction() : editMeeting(); } }, tab === 'actions' ? '+ Action item' : '+ Meeting'))];

    if (tab === 'actions') {
      var me = (App.me() || '').toLowerCase();
      var open = (d.actions || []).filter(function (a) { return a.done !== 'yes'; }).sort(function (a, b) { return (a.due || '9999') < (b.due || '9999') ? -1 : 1; });
      var mine = open.filter(function (a) { return (a.owner || '').toLowerCase() === me; }), rest = open.filter(function (a) { return mine.indexOf(a) < 0; });
      if (mine.length) out.push(h('div', { class: 'grp' }, 'Yours (' + mine.length + ')'), h('div', { class: 'rows' }, mine.map(actionRow)));
      if (rest.length) out.push(h('div', { class: 'grp' }, (mine.length ? 'Everyone else' : 'Open') + ' (' + rest.length + ')'), h('div', { class: 'rows' }, rest.map(actionRow)));
      if (!open.length) out.push(h('p', { class: 'empty' }, 'No open action items.'));
      var given = (d.orgactions || []).filter(function (a) { return a.done !== 'yes'; }).sort(function (a, b) { return (a.due || '9999') < (b.due || '9999') ? -1 : 1; });
      if (given.length) out.push(h('div', { class: 'grp' }, 'Given to RS & EQ (' + given.length + ')'), h('div', { class: 'rows' }, given.map(function (a) {
        return h('a', { class: 'row', href: '../rseq/', style: 'text-decoration:none;color:inherit' }, h('div', { class: 'rt' }, h('b', null, a.task), h('small', null, [a.org, a.owner, a.due && 'Due ' + App.fmt(a.due)].filter(Boolean).join(' \u00b7 '))), h('i', { class: 'go' }, '\u203a'));
      })));
      var done = (d.actions || []).filter(function (a) { return a.done === 'yes'; }).sort(App.by('updated', true));
      if (done.length) {
        out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showDone = !showDone; App.paint(); } }, showDone ? 'Hide done' : 'Show done (' + done.length + ')'));
        if (showDone) out.push(h('div', { class: 'rows' }, done.slice(0, 50).map(actionRow)));
      }
      return out;
    }

    var meetings = (d.meetings || []).slice().sort(App.by('date', true));
    var m = openId && meetings.filter(function (x) { return x.id === openId; })[0];
    if (m) {
      var acts = (d.actions || []).filter(function (a) { return a.meetingId === m.id; });
      var openActs = (d.actions || []).filter(function (a) { return a.done !== 'yes' && a.meetingId !== m.id; });
      out.push(h('div', { class: 'hd noprint' }, h('button', { class: 'btn', onclick: function () { openId = null; App.paint(); } }, '‹ All meetings'),
        h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: function () { window.print(); } }, 'Print'), h('button', { class: 'btn dark', onclick: function () { editMeeting(m); } }, 'Edit'))));
      out.push(h('div', { class: 'card' },
        h('h3', null, m.type + ' Meeting'), h('div', { class: 'muted' }, App.fmt(m.date, true)),
        m.prayer || m.thought ? h('div', null, m.prayer ? [h('b', null, 'Opening prayer: '), m.prayer, ' '] : null, m.thought ? [h('b', null, ' Spiritual thought: '), m.thought] : null) : null,
        h('ol', { style: 'margin:4px 0;padding-left:22px;display:grid;gap:4px' }, (m.items || '').split('\n').filter(function (x) { return x.trim(); }).map(function (x) { return h('li', null, x); })),
        openActs.length ? [h('b', null, 'Follow up on open action items'), h('ul', { style: 'margin:0;padding-left:22px' }, openActs.map(function (a) { return h('li', null, a.task + (a.owner ? ' (' + a.owner + ')' : '')); }))] : null,
        m.notes ? [h('b', null, 'Notes'), h('div', { style: 'white-space:pre-wrap' }, m.notes)] : null));
      out.push(h('div', { class: 'hd' }, h('h2', null, 'Action items from this meeting'),
        h('button', { class: 'btn sm noprint', onclick: function () { editAction({ owner: '', meetingId: m.id, due: '' }); } }, '+ Add')));
      out.push(acts.length ? h('div', { class: 'rows' }, acts.map(actionRow)) : h('p', { class: 'empty' }, 'None yet.'));
      return out;
    }
    out.push(meetings.length ? h('div', { class: 'rows' }, meetings.map(function (x) {
      var n = (d.actions || []).filter(function (a) { return a.meetingId === x.id && a.done !== 'yes'; }).length;
      return h('div', { class: 'row', onclick: function () { openId = x.id; App.paint(); window.scrollTo(0, 0); } },
        h('div', { class: 'rt' }, h('b', null, x.type + ' · ' + App.fmt(x.date)), h('small', null, (x.items || '').split('\n').filter(Boolean).length + ' agenda items' + (n ? ' · ' + n + ' open action items' : ''))),
        h('i', { class: 'go' }, '›'));
    })) : h('p', { class: 'empty' }, 'No meetings yet. Tap + Meeting — the agenda fills in from your template (Settings).'));
    return out;
  });
})();
