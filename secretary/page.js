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
  function councilSundays(d, n, youth) {
    var s = d.settings || {};
    var weeks = String(youth ? (s.youthCouncilWeeks || '2') : (s.councilWeeks || '1,3')).split(/[^0-9]+/).filter(Boolean).map(Number);
    return App.sundays(n * 5).filter(function (x) { return weeks.indexOf(Math.ceil(App.parse(x).getDate() / 7)) >= 0; }).slice(0, n);
  }
  function councilOn(d, date, type) { return (d.meetings || []).filter(function (m) { return m.type === (type || 'Ward Council') && m.date === date; })[0]; }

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

  /* ---------- ward youth council (2nd Sunday, right after church) ---------- */
  function planYouth(d, m, date) {
    var isNew = !m || !m.id;
    var prev = (d.meetings || []).filter(function (x) { return x.type === 'Youth Council' && x.date < (date || '9999') && x.activity; }).sort(App.by('date', true))[0];
    m = m || { type: 'Youth Council', date: date };
    App.form({
      title: (isNew ? 'Plan youth council' : 'Youth council') + ' \u00b7 ' + App.fmt(m.date),
      value: m,
      fields: [
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'conducting', label: 'Conducting', half: true },
        { k: 'prayer', label: 'Opening prayer', half: true },
        { k: 'closingPrayer', label: 'Closing prayer', half: true },
        { k: 'thought', label: 'Spiritual thought' },
        { k: 'activity', label: 'Upcoming combined activity', type: 'textarea', rows: 2, hint: prev ? 'Last month\u2019s activity (' + prev.activity + ') prints under \u201cReview of last month\u2019s combined activity\u201d.' : '' },
        { k: 'notes', label: 'Assignments or notes to print', type: 'textarea', rows: 3 }
      ],
      onSave: function (o) { o.type = 'Youth Council'; App.save('meetings', o).then(function () { App.toast('Youth council saved'); }); },
      onDelete: isNew ? null : function () { App.remove('meetings', m.id); }
    });
  }

  /* Prints the ward youth council sheet in the ward's format, with what's planned filled in. */
  function printYouth(d, m, date) {
    m = m || { date: date };
    var prev = (d.meetings || []).filter(function (x) { return x.type === 'Youth Council' && x.date < m.date && x.activity; }).sort(App.by('date', true))[0];
    var e = function (x) { return String(x || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/\n/g, '<br>'); };
    var box = function (label, val, cls, tall) { return '<div class="' + (cls || 'grey') + '" style="min-height:' + (tall || 1.35) + 'in"><div class="lab">' + label + '</div><div class="val">' + e(val) + '</div></div>'; };
    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ward Youth Council ' + e(m.date) + '</title><style>' +
      '@page{size:letter;margin:.45in}body{font-family:Georgia,serif;color:#111;margin:0}' +
      '.top{display:flex;align-items:center;gap:18px;justify-content:center;margin-bottom:14px}.wyc{width:78px;height:78px;border:3px solid #111;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:26px;letter-spacing:1px}' +
      'h1{font-family:"Arial Narrow",Arial,sans-serif;font-weight:400;font-size:44px;letter-spacing:2px;margin:0}' +
      '.cols{display:grid;grid-template-columns:2.3in 1fr;gap:16px}.ponder{text-align:center;font-family:"Arial Narrow",Arial,sans-serif;font-size:20px;letter-spacing:1px;border-bottom:5px solid #111;padding-bottom:4px;margin:8px 10px 12px}' +
      '.grey{background:#e6e6e6;padding:8px 10px;margin-bottom:10px}.white{border:3px solid #555;padding:8px 10px;margin-bottom:10px}.head{border:5px solid #555;padding:10px 12px;margin-bottom:12px;font-family:Arial,sans-serif;font-weight:700;letter-spacing:1px;font-size:13px;line-height:2}' +
      '.lab{font-family:Arial,sans-serif;font-size:11.5px;letter-spacing:.5px;color:#333;text-transform:uppercase}.left .lab{text-transform:none;font-size:12px}.val{font-size:13px;margin-top:4px}.head span{font-weight:400;font-family:Georgia,serif;letter-spacing:0;margin-left:6px}' +
      '.closing{border:5px solid #555;padding:8px 12px;font-family:Arial,sans-serif;font-weight:700;font-size:13px;letter-spacing:1px}.closing span{font-weight:400;font-family:Georgia,serif;letter-spacing:0;margin-left:6px}' +
      '</style></head><body>' +
      '<div class="top"><div class="wyc">WYC</div><h1>WARD YOUTH COUNCIL</h1></div>' +
      '<div class="cols"><div class="left"><div class="ponder">THINGS TO PONDER</div>' +
      box('Attendance (Who has been missing):', '', 'grey', 1.25) + box('Who needs encouragement to participate?', '', 'grey', 1.25) +
      box('Individual &amp; Families (concerns, visits, needs):', '', 'grey', 1.45) + box('How can we help meet those needs?', '', 'grey', 1.45) + box('Plan and report ministering efforts:', '', 'grey', 1.45) +
      '</div><div>' +
      '<div class="head">DATE:<span>' + e(App.fmt(m.date)) + '</span><br>CONDUCTING:<span>' + e(m.conducting) + '</span><br>OPENING PRAYER:<span>' + e(m.prayer) + '</span><br>SPIRITUAL THOUGHT:<span>' + e(m.thought) + '</span></div>' +
      box('Class reports:', '', 'white', 1.3) + box('Review of last month\u2019s combined activity:', prev ? prev.activity : '', 'grey', 1.05) +
      '<div class="white" style="min-height:1.7in"><div class="lab">Upcoming combined activity:</div><div class="val">' + e(m.activity) + '</div><div class="lab" style="margin-top:.45in">Assignments:</div><div class="val">' + e(m.notes) + '</div></div>' +
      box('Bishop\u2019s counsel:', '', 'grey', 1.05) +
      '<div class="closing">CLOSING PRAYER:<span>' + e(m.closingPrayer) + '</span></div>' +
      '</div></div><script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>';
    var w = window.open('', '_blank');
    if (!w) { App.toast('Allow pop-ups to print the youth council sheet', true); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }

  function youthCouncil(d, out) {
    var dates = councilSundays(d, 3, true);
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Ward youth council \u00b7 2nd Sundays after church')));
    out.push(h('div', { class: 'rows' }, dates.map(function (date) {
      var m = councilOn(d, date, 'Youth Council');
      var ready = m && m.conducting && m.prayer && m.thought && m.closingPrayer;
      return h('div', { class: 'row' },
        h('div', { style: 'width:86px;flex:none;font-weight:700' }, App.fmt(date).replace(/^\w+, /, '')),
        h('div', { class: 'rt', style: 'cursor:pointer', onclick: function () { planYouth(d, m, date); } },
          m ? [h('small', null, 'Conducting: ', h('b', null, m.conducting || '\u2014')), h('small', null, 'Prayers: ', h('b', null, (m.prayer || '\u2014') + ' / ' + (m.closingPrayer || '\u2014'))),
            h('small', null, 'Thought: ', h('b', null, m.thought || '\u2014')), m.activity ? h('small', null, 'Activity: ' + m.activity) : null] : h('small', null, 'Not planned yet \u00b7 tap to plan')),
        h('div', { style: 'display:grid;gap:6px;justify-items:end' },
          ready ? h('span', { class: 'pill good' }, 'Ready') : h('span', { class: 'pill warn' }, m ? 'Needs names' : 'Plan'),
          h('button', { class: 'btn sm', onclick: function () { printYouth(d, m, date); } }, 'Print')));
    })));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Print gives the ward youth council sheet with the date, conducting, prayers, spiritual thought and activities filled in. The rest is filled in during the meeting.'));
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

  /* ---------- youth interviews: birthday (bishop) and half-year (counselor, or bishop from the year they turn 16) ---------- */
  var showAged = false, yWho = '';
  function youthDue(d) { return App.youthItems(d).filter(function (x) { return x.st === 'due' || x.st === 'overdue'; }); }
  function bookYouth(d, x) {
    var s = d.settings || {}, y = x.y;
    var sun = x.date; while (App.parse(sun).getDay()) { var p = App.parse(sun); p.setDate(p.getDate() - 1); sun = App.iso(p); }
    if (sun < App.today()) sun = App.nextSunday();
    var label = x.kind === 'annual' ? 'Birthday interview' : 'Half-year interview';
    App.form({
      title: label + ' · ' + y.name,
      value: { date: sun, time: '', length: '15', interviewer: x.who, location: x.role === 'Bishop' ? 'Bishop’s office' : 'Clerk’s office' },
      fields: [
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'time', label: 'Time', type: 'time', required: true, half: true },
        { k: 'interviewer', label: 'With', type: 'select', options: function () { var p = App.people(/bishop|counselor/i); if (p.indexOf(x.who) < 0) p.unshift(x.who); return p; }, half: true },
        { k: 'length', label: 'Minutes', type: 'select', options: ['10', '15', '20', '30'], half: true },
        { k: 'location', label: 'Where' }
      ],
      extra: h('div', { class: 'hint' }, (x.kind === 'annual' ? 'Birthday ' + App.fmt(x.date) + ' (turning ' + x.turning + ')' : 'Due around ' + App.fmt(x.date) + ', 6 months from the birthday') + (y.phone ? ' · ' + y.phone : '') + (y.parent ? ' · parent: ' + y.parent : '')),
      onSave: function (o) {
        App.save('interviews', Object.assign(o, { person: y.name, type: 'Youth interview', status: 'Scheduled', notes: label + (x.kind === 'annual' ? ' (turning ' + x.turning + ')' : '') })).then(function () {
          App.toast(s.calendar === 'off' ? 'Booked' : 'Booked and on the calendar');
        });
      }
    });
  }
  function editYouthPerson(y) {
    App.form({
      title: y && y.id ? y.name : 'Add youth', value: y || {},
      fields: [
        { k: 'name', label: 'Name', required: true },
        { k: 'birthday', label: 'Birthday', type: 'date', required: true, half: true },
        { k: 'org', label: 'Group', type: 'select', options: ['', 'Young Men', 'Young Women'], half: true },
        { k: 'phone', label: 'Phone', type: 'tel', half: true },
        { k: 'parent', label: 'Parent (name / phone)', half: true },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('youth', o).then(function () { App.toast('Saved'); }); },
      onDelete: y && y.id ? function () { App.remove('youth', y.id); } : null
    });
  }
  function pasteYouth() {
    var ta = h('textarea', { class: 'in', rows: 10, placeholder: 'Sam Example | 2013-04-15 | Young Men | 208-555-1234\nJane Example | 1/24/2013 | Young Women' });
    App.sheet('Paste youth birthdays', h('div', { class: 'field' }, h('label', null, 'One per line: name | birthday | Young Men or Young Women | phone'), ta,
      h('div', { class: 'hint' }, 'Birthday as YYYY-MM-DD or M/D/YYYY. Group and phone are optional. A name already on the list is updated.')),
      function (close) {
        return [h('button', { class: 'btn', onclick: close }, 'Cancel'), h('button', { class: 'btn primary', onclick: function (e) {
          if (!ta.value.trim()) return;
          e.target.disabled = true; e.target.textContent = 'Adding…';
          App.call('importYouth', ta.value.replace(/\t/g, ' | ')).then(function (added) { close(); App.toast(added.length + ' youth saved'); App.load(); })
            .catch(function (err) { e.target.disabled = false; e.target.textContent = 'Add'; App.toast(err.message, true); });
        } }, 'Add')];
      });
  }
  function youthBirthdays(d, out) {
    var items = App.youthItems(d);
    var whos = []; items.forEach(function (x) { if (whos.indexOf(x.role) < 0) whos.push(x.role); });
    whos.sort(function (a, b) { var o = ['Bishop', 'First Counselor', 'Second Counselor']; return o.indexOf(a) - o.indexOf(b); });
    var shown = items.filter(function (x) { return !yWho || x.role === yWho; });
    var due = shown.filter(function (x) { return x.st === 'due' || x.st === 'overdue'; }).length;
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Youth interviews'), h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: pasteYouth }, 'Paste list'), h('button', { class: 'btn primary', onclick: function () { editYouthPerson(); } }, '+ Youth'))));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'Twice a year: the bishop near each birthday, and about 6 months later with the counselor over Young Men or Young Women (the bishop again from the year they turn 16). Booked interviews go on the calendar.' + (due ? ' ' + due + ' to book now.' : '')));
    if (whos.length > 1) out.push(h('div', { class: 'chips' }, [h('button', { class: 'btn sm' + (yWho ? '' : ' primary'), onclick: function () { yWho = ''; App.paint(); } }, 'All')].concat(whos.map(function (r) {
      return h('button', { class: 'btn sm' + (yWho === r ? ' primary' : ''), onclick: function () { yWho = r; App.paint(); } }, r);
    }))));
    var pill = function (x) {
      if (x.st === 'done') return h('span', { class: 'pill good' }, 'Done ' + App.fmt(x.appt.date).replace(/^\w+, /, ''));
      if (x.st === 'booked') return h('span', { class: 'pill good' }, 'Booked ' + App.fmt(x.appt.date).replace(/^\w+, /, '') + (x.appt.time ? ' ' + App.fmtTime(x.appt.time) : ''));
      return h('button', { class: 'btn sm' + (x.st === 'later' ? '' : ' primary'), onclick: function (e) { e.stopPropagation(); bookYouth(d, x); } }, x.st === 'overdue' ? 'Book (late)' : 'Book');
    };
    out.push(shown.length ? h('div', { class: 'rows' }, shown.map(function (x) {
      return h('div', { class: 'row', style: 'cursor:pointer', onclick: function () { editYouthPerson(x.y); } },
        h('div', { style: 'width:62px;flex:none;font-weight:700' }, App.fmt(x.date).replace(/^\w+, /, '')),
        h('div', { class: 'rt' }, h('b', null, x.y.name), h('small', null, [x.kind === 'annual' ? 'Birthday · turning ' + x.turning : '6-month', x.who, x.y.org, x.st === 'due' ? 'in ' + x.until + ' day' + (x.until === 1 ? '' : 's') : x.st === 'overdue' ? (-x.until) + ' days ago' : ''].filter(Boolean).join(' · '))),
        pill(x));
    })) : h('p', { class: 'empty' }, (d.youth || []).length ? 'Nothing for ' + yWho + '.' : 'No youth yet. Tap “Paste list” to add their birthdays.'));
    var inList = {}; items.forEach(function (x) { inList[x.y.id] = 1; });
    var aged = (d.youth || []).filter(function (y) { return !inList[y.id]; });
    if (aged.length) {
      out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showAged = !showAged; App.paint(); } }, showAged ? 'Hide' : 'No interviews left (' + aged.length + ')'));
      if (showAged) out.push(h('div', { class: 'rows' }, aged.map(function (y) {
        return h('div', { class: 'row' }, h('div', { class: 'rt' }, h('b', null, y.name), h('small', null, 'Born ' + App.fmt(y.birthday) + '. Aged out of youth interviews.')),
          h('button', { class: 'btn sm danger', onclick: function () { App.remove('youth', y.id); } }, 'Remove'));
      })));
    }
  }

  /* ---------- children: 8-year-old baptisms and 11-year-olds leaving Primary ---------- */
  function editChild(c) {
    App.form({
      title: c && c.id ? c.name : 'Add child', value: c || {},
      fields: [
        { k: 'name', label: 'Name', required: true },
        { k: 'birthday', label: 'Birthday', type: 'date', required: true, half: true },
        { k: 'gender', label: 'Gender', type: 'select', options: ['', 'M', 'F'], half: true },
        { k: 'parent', label: 'Parent / head of house', half: true },
        { k: 'phone', label: 'Phone', type: 'tel', half: true },
        { k: 'email', label: 'Email', type: 'email' },
        { k: 'formReady', label: 'Baptism form printed and signed (date)', type: 'date', half: true },
        { k: 'recorded', label: 'Recorded in LCR (date)', type: 'date', half: true },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('children', o).then(function () { App.toast('Saved'); }); },
      onDelete: c && c.id ? function () { App.remove('children', c.id); } : null
    });
  }
  function pasteChildren() {
    var ta = h('textarea', { class: 'in', rows: 10, placeholder: 'Sam Example | 2019-05-09 | M | Example, Pat\nJane Example | 6/2/2019 | F' });
    App.sheet('Paste children', h('div', { class: 'field' }, h('label', null, 'One per line: name | birthday | M or F | parent | phone | email'), ta,
      h('div', { class: 'hint' }, 'Birthday as YYYY-MM-DD or M/D/YYYY. Add the 7-year-olds (for baptism) and 10/11-year-olds (leaving Primary). A name already on the list is updated.')),
      function (close) {
        return [h('button', { class: 'btn', onclick: close }, 'Cancel'), h('button', { class: 'btn primary', onclick: function (e) {
          if (!ta.value.trim()) return;
          e.target.disabled = true; e.target.textContent = 'Adding\u2026';
          App.call('importChildren', ta.value.replace(/\t/g, ' | ')).then(function (added) { close(); App.toast(added.length + ' children saved'); App.load(); })
            .catch(function (err) { e.target.disabled = false; e.target.textContent = 'Add'; App.toast(err.message, true); });
        } }, 'Add')];
      });
  }
  function bookChild(d, c, kind, eight) {
    var s = d.settings || {}, slot = openSlot(d);
    App.form({
      title: (kind === 'baptism' ? 'Baptism interview' : '11-year-old interview') + ' \u00b7 ' + c.name,
      value: { date: slot.date, time: slot.time, length: '15', interviewer: kind === 'baptism' ? bishop() : bishop(), location: 'Bishop\u2019s office' },
      fields: [
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'time', label: 'Time', type: 'time', required: true, half: true },
        { k: 'interviewer', label: 'With', type: 'select', options: function () { return App.people(kind === 'baptism' ? /bishop|counselor/i : /bishop|counselor/i); }, half: true },
        { k: 'length', label: 'Minutes', type: 'select', options: ['10', '15', '20', '30'], half: true },
        { k: 'location', label: 'Where' }
      ],
      extra: h('div', { class: 'hint' }, (kind === 'baptism' ? 'Turns 8 on ' + App.fmt(eight) + '. A parent or another adult should be present.' : 'Moving from Primary in January. A parent or another adult should be present.') + (c.parent ? ' \u00b7 parent: ' + c.parent : '') + (c.phone ? ' \u00b7 ' + c.phone : '')),
      onSave: function (o) {
        App.save('interviews', Object.assign(o, { person: c.name, type: kind === 'baptism' ? 'Baptism interview' : '11-year-old interview', status: 'Scheduled', notes: kind === 'baptism' ? 'Baptism interview (8-year-old of record)' : 'Leaving Primary' })).then(function () {
          App.toast(s.calendar === 'off' ? 'Booked' : 'Booked and on the calendar');
        });
      }
    });
  }
  function setBaptism(d, x) {
    var sat = x.eight; while (App.parse(sat).getDay() !== 6) sat = addDays(sat, 1);
    if (sat < App.today()) { sat = App.today(); while (App.parse(sat).getDay() !== 6) sat = addDays(sat, 1); }
    editOrd(x.bap || { kind: 'Baptism (8-year-old)', person: x.c.name, date: sat, status: 'Planned', notes: 'Confirm the next Sunday (add a Confirmation so it shows on the program).' });
  }
  function children(d, out) {
    var ci = App.childItems(d), t = App.today();
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Baptisms \u00b7 turning 8'), h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: pasteChildren }, 'Paste list'), h('button', { class: 'btn primary', onclick: function () { editChild(); } }, '+ Child'))));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'Six weeks before each 8th birthday the ward clerk prints the Baptism and Confirmation form for a parent to sign, and the bishop interviews the child. After the baptism and confirmation the clerk records them in LCR. Reminders go to the ward clerk and the bishop.'));
    out.push(ci.baptisms.length ? h('div', { class: 'rows' }, ci.baptisms.map(function (x) {
      var step = function (s) {
        var mark = s.done ? '\u2713' : s.late ? '!' : '\u25cb';
        var col = s.done ? 'var(--good)' : s.late ? 'var(--bad)' : s.now ? 'var(--warn)' : 'var(--muted)';
        var act = null;
        if (!s.done && s.k === 'form') act = h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); App.save('children', Object.assign({}, x.c, { formReady: t })).then(function () { App.toast('Form marked ready'); }); } }, 'Done');
        if (!s.done && s.k === 'interview') act = s.booked ? h('small', null, App.fmt(s.booked.date).replace(/^\w+, /, '') + (s.booked.time ? ' ' + App.fmtTime(s.booked.time) : '')) : h('button', { class: 'btn sm' + (s.now ? ' primary' : ''), onclick: function (e) { e.stopPropagation(); bookChild(d, x.c, 'baptism', x.eight); } }, 'Book');
        if (s.k === 'date') act = h('button', { class: 'btn sm' + (!s.done && s.now ? ' primary' : ''), onclick: function (e) { e.stopPropagation(); setBaptism(d, x); } }, s.done ? App.fmt(x.bap.date).replace(/^\w+, /, '') : 'Set date');
        if (!s.done && s.k === 'record' && x.baptized) act = h('button', { class: 'btn sm primary', onclick: function (e) { e.stopPropagation(); App.save('children', Object.assign({}, x.c, { recorded: t })).then(function () { App.toast('Recorded'); }); } }, 'Done');
        return h('div', { style: 'display:flex;align-items:center;gap:8px;padding-top:6px;border-top:1px solid var(--line)' },
          h('b', { style: 'width:16px;text-align:center;color:' + col }, mark),
          h('div', { style: 'flex:1;min-width:0' }, h('small', { style: 'display:block' }, s.label), h('small', { class: 'muted', style: 'display:block' }, s.who + (s.done ? '' : ' \u00b7 by ' + App.fmt(s.due).replace(/^\w+, /, '')))), act);
      };
      return h('div', { class: 'row', style: 'display:grid;gap:4px;align-items:stretch' },
        h('div', { style: 'display:flex;justify-content:space-between;gap:8px;cursor:pointer', onclick: function () { editChild(x.c); } },
          h('b', null, x.c.name), h('small', { class: 'muted' }, 'Turns 8 ' + App.fmt(x.eight).replace(/^\w+, /, '') + (x.left >= 0 ? ' \u00b7 ' + x.left + ' days' : ''))),
        x.steps.map(step));
    })) : h('p', { class: 'empty' }, 'No children turning 8 in the next year. Paste the 7-year-olds from LCR.'));
    out.push(h('div', { class: 'hd' }, h('h2', null, '11-year-olds \u00b7 leaving Primary')));
    out.push(h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, 'A member of the bishopric meets with each 11-year-old as they move from Primary to the deacons quorum or a Young Women class in January of the year they turn 12.'));
    out.push(ci.primary.length ? h('div', { class: 'rows' }, ci.primary.map(function (x) {
      return h('div', { class: 'row', style: 'cursor:pointer', onclick: function () { editChild(x.c); } },
        h('div', { class: 'rt' }, h('b', null, x.c.name), h('small', null, ['Turns 12 in ' + x.y12, x.c.gender === 'M' ? 'deacons quorum' : x.c.gender === 'F' ? 'Young Women' : '', x.c.parent].filter(Boolean).join(' \u00b7 '))),
        x.done ? h('span', { class: 'pill good' }, 'Done') : x.appt ? h('span', { class: 'pill good' }, 'Booked ' + App.fmt(x.appt.date).replace(/^\w+, /, '')) : h('button', { class: 'btn sm primary', onclick: function (e) { e.stopPropagation(); bookChild(d, x.c, 'primary'); } }, 'Book'));
    })) : h('p', { class: 'empty' }, 'Paste the 10 and 11-year-olds from LCR to see who moves from Primary next January.'));
  }

  /* ---------- tithing declaration: appointments Sept 1 - Dec 15, donor statements a week before ---------- */
  var tdShow = 'open';
  function tdSeason(d) {
    var s = d.settings || {}, y = App.today().slice(0, 4);
    return { y: y, from: y + '-' + (s.tdStart || '09-01'), to: y + '-' + (s.tdEnd || '12-15') };
  }
  function tdList(d) {
    var se = tdSeason(d), t = App.today();
    var appts = (d.interviews || []).filter(function (i) { return /tithing/i.test(i.type || '') && !/cancel/i.test(i.status || '') && (i.date || '').slice(0, 4) === se.y; });
    return (d.households || []).map(function (hh) {
      var k = key(hh.name), a = appts.filter(function (i) { return key(i.person) === k; }).sort(App.by('date'))[0];
      var sent = String(hh.statementSent || '').slice(0, 4) === se.y;
      var due = a ? addDays(a.date, -7) : '';
      return { hh: hh, appt: a, sent: sent, due: due, done: !!(a && (a.date < t || /done/i.test(a.status || ''))), late: a && !sent && due < t && !(a.date < t) };
    }).sort(function (x, y) { return (x.appt ? x.appt.date + (x.appt.time || '') : 'zzz' + x.hh.name).localeCompare(y.appt ? y.appt.date + (y.appt.time || '') : 'zzz' + y.hh.name); });
  }
  function addDays(iso, n) { var x = App.parse(iso); x.setDate(x.getDate() + n); return App.iso(x); }
  /* The bishop's next appointment night and its first open slot. */
  function openSlot(d) {
    var s = d.settings || {}, dow = +(s.apptDay || 2), len = +(s.apptLength || 15);
    var nights = App.days(dow, 6);
    for (var n = 0; n < nights.length; n++) {
      var taken = (d.interviews || []).filter(function (i) { return i.date === nights[n] && !/cancel/i.test(i.status || ''); }).map(function (i) { return i.time; });
      for (var m = App.addMin(s.apptStart || '19:30', 0); m < (s.apptEnd || '21:00'); m = App.addMin(m, len)) if (taken.indexOf(m) < 0) return { date: nights[n], time: m };
    }
    return { date: nights[0] || App.nextSunday(), time: s.apptStart || '19:30' };
  }
  function bookTD(d, x) {
    var se = tdSeason(d), slot = openSlot(d);
    App.form({
      title: 'Tithing declaration \u00b7 ' + x.hh.name,
      value: { date: slot.date, time: slot.time, length: String((d.settings || {}).apptLength || 15), interviewer: bishop(), location: 'Bishop\u2019s office' },
      fields: [
        { k: 'date', label: 'Date', type: 'date', required: true, half: true },
        { k: 'time', label: 'Time', type: 'time', required: true, half: true },
        { k: 'length', label: 'Minutes', type: 'select', options: ['10', '15', '20', '30'], half: true },
        { k: 'location', label: 'Where', half: true }
      ],
      extra: h('div', { class: 'hint' }, 'Suggested: the first open slot on the bishop\u2019s next appointment night. Tithing declaration runs ' + App.fmt(se.from) + ' to ' + App.fmt(se.to) + '. Send their donor statement at least a week before.' + (x.hh.phone ? ' \u00b7 ' + x.hh.phone : '')),
      onSave: function (o) {
        if (o.date > se.to) { App.toast('That\u2019s after ' + App.fmt(se.to) + ', when the bishop finishes tithing declaration', true); return; }
        App.save('interviews', Object.assign(o, { person: x.hh.name, type: 'Tithing declaration', interviewer: o.interviewer || bishop(), status: 'Scheduled', notes: 'Tithing declaration' })).then(function () {
          var due = addDays(o.date, -7);
          App.toast('Booked. Donor statement ' + (due < App.today() ? 'should go out right away' : 'due by ' + App.fmt(due)));
        });
      }
    });
  }
  function editHousehold(hh) {
    App.form({
      title: hh && hh.id ? hh.name : 'Add household', value: hh || {},
      fields: [
        { k: 'name', label: 'Household', required: true, ph: 'e.g. Smith, John & Mary' },
        { k: 'phone', label: 'Phone', type: 'tel', half: true },
        { k: 'email', label: 'Email', type: 'email', half: true },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('households', o).then(function () { App.toast('Saved'); }); },
      onDelete: hh && hh.id ? function () { App.remove('households', hh.id); } : null
    });
  }
  function pasteHouseholds() {
    var ta = h('textarea', { class: 'in', rows: 10, placeholder: 'Example, Sam & Jane | 208-555-1234 | sam@example.com\nSample, Pat' });
    App.sheet('Paste households', h('div', { class: 'field' }, h('label', null, 'One household per line: name | phone | email'), ta,
      h('div', { class: 'hint' }, 'Phone and email are optional. A household already on the list is updated. You can copy names from the LCR member or household list.')),
      function (close) {
        return [h('button', { class: 'btn', onclick: close }, 'Cancel'), h('button', { class: 'btn primary', onclick: function (e) {
          if (!ta.value.trim()) return;
          e.target.disabled = true; e.target.textContent = 'Adding\u2026';
          App.call('importHouseholds', ta.value.replace(/\t/g, ' | ')).then(function (added) { close(); App.toast(added.length + ' households saved'); App.load(); })
            .catch(function (err) { e.target.disabled = false; e.target.textContent = 'Add'; App.toast(err.message, true); });
        } }, 'Add')];
      });
  }
  function markSent(x, on) {
    App.save('households', Object.assign({}, x.hh, { statementSent: on ? App.today() : '' })).then(function () { App.toast(on ? 'Donor statement marked sent' : 'Cleared'); });
  }
  function tithing(d, out) {
    var se = tdSeason(d), t = App.today(), list = tdList(d);
    var inSeason = t >= se.from && t <= se.to, left = App.daysUntil(se.to);
    var booked = list.filter(function (x) { return x.appt; }).length, done = list.filter(function (x) { return x.done; }).length;
    var stmts = list.filter(function (x) { return x.appt && !x.sent && !x.done && App.daysUntil(x.due) <= 7; });
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Tithing declaration ' + se.y), h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: pasteHouseholds }, 'Paste list'), h('button', { class: 'btn primary', onclick: function () { editHousehold(); } }, '+ Household'))));
    out.push(h('div', { class: 'card', style: 'display:grid;gap:6px' },
      h('b', null, inSeason ? left + ' day' + (left === 1 ? '' : 's') + ' left \u00b7 the bishop finishes by ' + App.fmt(se.to) : t < se.from ? 'Season opens ' + App.fmt(se.from) : 'Season closed ' + App.fmt(se.to)),
      h('small', null, 'The executive secretary coordinates tithing declaration appointments from ' + App.fmt(se.from).replace(/^\w+, /, '') + ' to ' + App.fmt(se.to).replace(/^\w+, /, '') + ', on the bishop\u2019s appointment nights, and the ward clerk sends each household its donor statement at least one week before their appointment.'),
      list.length ? h('small', null, h('b', null, booked + ' of ' + list.length), ' booked \u00b7 ', h('b', null, String(done)), ' done' + (stmts.length ? ' \u00b7 ' : ''), stmts.length ? h('b', { style: 'color:var(--warn)' }, stmts.length + ' statement' + (stmts.length > 1 ? 's' : '') + ' to send') : null) : null));
    var tabs = [['open', 'To do'], ['booked', 'Booked'], ['done', 'Done'], ['all', 'All']];
    out.push(h('div', { class: 'chips' }, tabs.map(function (b) { return h('button', { class: 'btn sm' + (tdShow === b[0] ? ' primary' : ''), onclick: function () { tdShow = b[0]; App.paint(); } }, b[1]); })));
    var shown = list.filter(function (x) {
      return tdShow === 'all' || (tdShow === 'done' ? x.done : tdShow === 'booked' ? x.appt && !x.done : !x.appt || (!x.sent && !x.done));
    });
    out.push(shown.length ? h('div', { class: 'rows' }, shown.map(function (x) {
      var a = x.appt;
      var sub = a ? App.fmt(a.date) + (a.time ? ' ' + App.fmtTime(a.time) : '') + (x.done ? '' : x.sent ? ' \u00b7 statement sent' : ' \u00b7 statement by ' + App.fmt(x.due).replace(/^\w+, /, '')) : 'Not booked' + (x.hh.phone ? ' \u00b7 ' + x.hh.phone : '');
      var right = !a ? h('button', { class: 'btn sm primary', onclick: function (e) { e.stopPropagation(); bookTD(d, x); } }, 'Book')
        : x.done ? h('span', { class: 'pill good' }, 'Done')
        : !x.sent ? h('button', { class: 'btn sm' + (App.daysUntil(x.due) <= 2 ? ' primary' : ''), onclick: function (e) { e.stopPropagation(); markSent(x, true); } }, 'Statement sent')
        : h('span', { class: 'pill good' }, 'Ready');
      return h('div', { class: 'row', style: 'cursor:pointer', onclick: function () { editHousehold(x.hh); } },
        h('div', { class: 'rt' }, h('b', null, x.hh.name), h('small', { style: x.late ? 'color:var(--bad)' : '' }, sub + (x.late ? ' (late)' : ''))), right);
    })) : h('p', { class: 'empty' }, list.length ? 'Nothing here.' : 'Add the ward\u2019s households (Paste list) to start booking.'));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'The ward clerk sends donor statements from LCR and marks them sent (here or on the Ward Clerk page). Booked appointments go on the bishop\u2019s calendar. During the season, each Monday, the executive secretary gets an email with households not yet booked and the ward clerk one with statements due that week. Nothing about anyone\u2019s tithing is kept in this app.'));
  }

  /* ---------- standing assignments ---------- */
  function assignments(out) {
    out.push(h('div', { class: 'hd' }, h('h2', null, 'Executive secretary assignments')));
    out.push(h('div', { class: 'card' }, h('ol', { style: 'margin:0;padding-left:20px;display:grid;gap:8px' }, App.ASSIGNMENTS.secretary.map(function (x) { return h('li', null, x); }))));
    out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'The ward clerk\u2019s assignments are on the Ward Clerk page.'));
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
    var todo = [].concat([
      [!day.invocation || !day.benediction, 'Prayers for ' + App.fmt(sun), (day.invocation || 'Invocation needed') + ' · ' + (day.benediction || 'Benediction needed'), 'prayers'],
      [wcThisWeek && (!wc || !wc.thought || !wc.prayer), 'Ward council' + (wcThisWeek ? ' this Sunday' : ''),
        !wcThisWeek ? 'No ward council this Sunday. Next one is ' + App.fmt(wcDate) + (wc && wc.thought && wc.prayer ? ' (ready)' : '')
          : wc ? (wc.thought ? 'Thought set' : 'Spiritual thought needed') + ', ' + (wc.prayer ? 'prayer set' : 'prayer needed') : 'Not planned yet', 'council'],
      (function () {
        var yd = councilSundays(d, 1, true)[0], ym = councilOn(d, yd, 'Youth Council'), now = yd === sun;
        var ok = ym && ym.conducting && ym.prayer && ym.thought && ym.closingPrayer;
        return [now && !ok, 'Youth council' + (now ? ' this Sunday' : ''), now ? (ok ? 'Ready to print' : 'Conducting, prayers and spiritual thought needed') : 'Next one is ' + App.fmt(yd) + (ok ? ' (ready)' : ''), 'youth'];
      })(),
      [sa > 0, 'Set-apart appointments', sa + ' sustained and waiting to be set apart', 'callings'],
      [tr > 0, 'Protecting Children and Youth', tr + ' to follow up', 'training'],
      (function () {
        var se = tdSeason(d), t = App.today(); if (t < se.from || t > se.to || !(d.households || []).length) return null;
        var L = tdList(d), st = L.filter(function (x) { return x.appt && !x.sent && !x.done && App.daysUntil(x.due) <= 7; }).length, ub = L.filter(function (x) { return !x.appt; }).length;
        return [st > 0 || ub > 0, 'Tithing declaration', (st ? st + ' donor statement' + (st > 1 ? 's' : '') + ' to send \u00b7 ' : '') + (ub ? ub + ' not booked \u00b7 ' : '') + App.daysUntil(se.to) + ' days left', 'tithing'];
      })(),
      (function () {
        var ci = App.childItems(d), n = 0, names = [];
        ci.baptisms.forEach(function (x) { if (x.steps.some(function (s) { return s.now; })) { n++; names.push(x.c.name.split(' ')[0]); } });
        var p = ci.primary.filter(function (x) { return !x.appt; }).length;
        if (!n && !p) return null;
        return [true, 'Children', [n && n + ' baptism' + (n > 1 ? 's' : '') + ' to prepare: ' + names.slice(0, 3).join(', '), p && p + ' eleven-year-old' + (p > 1 ? 's' : '') + ' to meet'].filter(Boolean).join(' \u00b7 '), 'children'];
      })(),
      (function () { var yd = youthDue(d); return [yd.length > 0, 'Youth interviews', yd.length ? yd.length + ' to book: ' + yd.slice(0, 3).map(function (x) { return x.y.name.split(' ')[0] + ' (' + (x.role === 'Bishop' ? 'bishop' : x.role.replace(' Counselor', ' counselor').toLowerCase()) + ')'; }).join(', ') + (yd.length > 3 ? '\u2026' : '') : 'All booked', 'birthdays']; })()
    ]).filter(Boolean);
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
      h('div', { class: 'chips' }, tabBtn('week', 'This week'), tabBtn('prayers', 'Prayers'), tabBtn('council', 'Ward council'), tabBtn('youth', 'Youth council'), tabBtn('birthdays', 'Youth interviews'), tabBtn('children', 'Baptisms & 11s'), tabBtn('tithing', 'Tithing declaration'), tabBtn('ordinances', 'Ordinances'), tabBtn('callings', 'Set aparts'), tabBtn('training', 'Training'), tabBtn('assign', 'Assignments'))];
    if (tab === 'week') week(d, out);
    else if (tab === 'prayers') prayersTab(d, out);
    else if (tab === 'council') { wardCouncil(d, out); out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'The full agenda and action items are also in Agenda.')); }
    else if (tab === 'youth') youthCouncil(d, out);
    else if (tab === 'birthdays') youthBirthdays(d, out);
    else if (tab === 'tithing') tithing(d, out);
    else if (tab === 'children') children(d, out);
    else if (tab === 'assign') assignments(out);
    else if (tab === 'ordinances') ordinances(d, out, false);
    else if (tab === 'callings') setAparts(d, out);
    else training(d, out);
    return out;
  });
})();
