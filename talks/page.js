/* Talks: the year's topic list, speaker assignments, and invites/reminders sent from the bishopric Gmail. */
(function () {
  var h = App.h;
  var q = /[?&]d=(\d{4}-\d{2}-\d{2})/.exec(location.search);
  var tab = 'assign', showPast = false, opened = false;

  function topicFor(d, date) { var t = schedFor(d, date); return t ? t.topic : ''; }
  function schedFor(d, date) { return date ? (d.topics || []).filter(function (x) { return x.date === date; })[0] : null; }
  function trim(x) { return String(x || '').replace(/\s*\.\s*$/, ''); }

  /* What the topic schedule says this speaker should talk on: 's1', 's2', 'youth' or the Sunday's theme. */
  function suggestion(sc, part) {
    if (!sc) return null;
    if (part === 'youth') return sc.youthTopic ? { topic: trim(sc.youthTopic), notes: '', name: sc.youthName || '' } : null;
    var line = part === 's1' ? sc.s1 : part === 's2' ? sc.s2 : '';
    var extra = [sc.refs && 'Scriptures to consider: ' + trim(sc.refs) + '.', sc.both && 'Shared theme for both speakers: ' + trim(sc.both) + '.'].filter(Boolean).join(' ');
    return { topic: line ? trim(sc.topic) + ': ' + trim(line) : sc.topic, notes: extra };
  }

  /* Fills in the topic (and notes, and the youth's name) from the schedule as the Sunday, order or youth box changes.
     Anything the user typed by hand is left alone. */
  function wireSchedule(d, t, box, init) {
    var $ = function (k) { return document.getElementById('f_' + k); };
    var topic = $('topic'), notes = $('notes'), date = $('date'), youth = $('youth'), speaker = $('speaker'), minutes = $('minutes');
    if (!topic || !date) return;
    var autoTopic = t.id ? null : topic.value, autoNotes = t.id ? null : notes.value, forced = init || null;
    if (init === 'youth' && youth) youth.checked = true;
    topic.addEventListener('input', function () { autoTopic = null; });
    notes.addEventListener('input', function () { autoNotes = null; });
    function part() {
      if (forced) return forced;
      if (youth && youth.checked) return 'youth';
      var adults = (d.talks || []).filter(function (x) { return x.date === date.value && x.id !== t.id && x.youth !== 'yes'; }).length;
      return adults === 0 ? 's1' : adults === 1 ? 's2' : 'theme';
    }
    function run(user) {
      var sc = schedFor(d, date.value), p = part(), sug = suggestion(sc, p);
      box.innerHTML = '';
      if (!sc) { box.appendChild(h('div', { class: 'hint' }, date.value ? 'No topic on the schedule for this Sunday.' : '')); return; }
      if (!sc.s1 && !sc.youthTopic) { box.appendChild(h('div', { class: 'hint' }, 'Schedule: ' + (sc.kind || sc.topic) + (sc.kind && sc.topic && sc.topic !== sc.kind ? ' · ' + sc.topic : ''))); }
      else {
        var pick = function (k, label) { return (k === 'youth' ? sc.youthTopic : sc[k]) ? h('button', { type: 'button', class: 'btn sm' + (p === k ? ' primary' : ''), onclick: function () { forced = k; if (youth) youth.checked = k === 'youth'; autoTopic = topic.value; autoNotes = notes.value; run(true); } }, label) : null; };
        box.appendChild(h('div', { class: 'hint', style: 'display:grid;gap:6px' },
          h('div', null, 'Schedule for this Sunday: ', h('b', null, sc.topic), sc.kind ? ' (' + sc.kind + ')' : ''),
          h('div', { class: 'chips' }, pick('s1', 'Speaker 1'), pick('s2', 'Speaker 2'), pick('youth', 'Youth'))));
      }
      if (!sug) return;
      if (autoTopic !== null && (user || !t.id)) { topic.value = sug.topic; autoTopic = sug.topic; }
      if (autoNotes !== null && (user || !t.id)) { notes.value = sug.notes; autoNotes = sug.notes; }
      if (p === 'youth' && speaker && !speaker.value && sug.name) speaker.value = sug.name;
      if (p === 'youth' && minutes && (!minutes.value || +minutes.value > 5)) minutes.value = '5';
      if (p !== 'youth' && minutes && minutes.value === '5' && !t.id) minutes.value = '13';
    }
    date.addEventListener('change', function () {
      forced = null;
      var order = $('order'); if (order && !t.id) order.value = String(Math.min(5, (d.talks || []).filter(function (x) { return x.date === date.value; }).length + 1));
      run(true);
    });
    if (youth) youth.addEventListener('change', function () { forced = null; run(true); });
    run(!t.id);
  }

  function edit(t, d, part) {
    t = t || {};
    var box = h('div');
    App.form({
      extra: box,
      title: t.id ? 'Talk assignment' : 'Add speaker', value: Object.assign({ minutes: '13' }, t),
      fields: [
        { k: 'date', label: 'Sunday', type: 'date', required: true, half: true },
        { k: 'order', label: 'Order', type: 'select', options: ['1', '2', '3', '4', '5'], def: String(((d.talks || []).filter(function (x) { return x.date === t.date; }).length || 0) + 1), half: true },
        { k: 'speaker', label: 'Speaker', required: true, ph: 'Full name' },
        { k: 'email', label: 'Email', type: 'email', ph: 'name@example.com', inputmode: 'email' },
        { k: 'parentEmail', label: 'Parent\'s email (for youth speakers)', type: 'email', ph: 'parent@example.com', inputmode: 'email', hint: 'The letter goes to the youth with the parent copied, or just to the parent if the youth has no email.' },
        { k: 'topic', label: 'Topic', type: 'textarea', rows: 3, hint: 'Filled in from the topic schedule for that Sunday. Change it as needed.' },
        { k: 'minutes', label: 'Minutes', type: 'number', inputmode: 'numeric', half: true },
        { k: 'youth', label: 'Youth speaker (about 5 minutes, a short talk or testimony)', type: 'checkbox' },
        { k: 'notes', label: 'Notes for the speaker (included in the email)', type: 'textarea', rows: 3, ph: 'e.g. Please use Elder ___\'s October 2026 talk' }
      ],
      onSave: function (o) {
        if (o.youth === 'yes' && (!t.minutes || t.minutes === o.minutes) && (+o.minutes || 0) > 5) o.minutes = '5';
        App.checkSpeaker(d, o).then(function (ok) {
          if (!ok) return;
          App.save('talks', o).then(function (s) {
            if (!t.id && (s.email || s.parentEmail)) send(s, 'invite'); else App.toast('Saved');
          });
        });
      },
      onDelete: function () { App.remove('talks', t.id); }
    });
    wireSchedule(d, t, box, part);
  }

  function send(t, which) {
    var w = which === 'reminder' ? 'reminder' : 'invite';
    App.call('previewTalk', t.id, w).then(function (m) {
      var gmail = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(m.to) + '&su=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body);
      App.sheet(w === 'invite' ? 'Send talk assignment' : 'Send reminder',
        h('div', { style: 'display:grid;gap:8px' },
          h('div', { class: 'kv' }, h('span', null, 'To'), h('b', null, m.to || 'No email yet'), m.cc ? h('span', null, 'Cc') : null, m.cc ? h('b', null, m.cc + ' (parent)') : null, h('span', null, 'Subject'), h('b', null, m.subject)),
          m.parentNote ? h('div', { class: 'hint' }, 'Starts with: ' + m.parentNote) : null,
          m.html ? h('div', { class: 'mail letter', html: m.html }) : h('div', { class: 'mail' }, m.body),
          h('p', { class: 'muted', style: 'margin:0;font-size:.84rem' }, w === 'invite'
            ? 'Sends from the bishopric Gmail, with the letter in the email and attached as a PDF. To change the wording for everyone, edit "Talk assignment letter" in Settings.'
            : 'Sends from the bishopric Gmail. To change the wording for everyone, edit the reminder in Settings.')),
        function (close) {
          return [
            w === 'invite' ? h('button', { class: 'btn left', onclick: function () { pdf(t); } }, 'PDF') : h('a', { class: 'btn left', href: gmail, target: '_blank', rel: 'noopener' }, 'Edit in Gmail'),
            h('button', { class: 'btn', onclick: close }, 'Cancel'),
            h('button', { class: 'btn primary', disabled: !m.to, onclick: function (e) {
              e.target.disabled = true; e.target.textContent = 'Sending…';
              App.call('sendTalk', t.id, w).then(function (saved) {
                close(); var L = App.data().talks, i = L.findIndex(function (x) { return x.id === saved.id; }); if (i >= 0) L[i] = saved;
                App.paint(); App.toast((w === 'invite' ? 'Invite' : 'Reminder') + ' sent to ' + saved.speaker);
              }).catch(function (err) { e.target.disabled = false; e.target.textContent = 'Send'; App.toast(err.message, true); });
            } }, 'Send')
          ];
        });
    }).catch(function (e) { App.toast(e.message, true); });
  }

  /** Downloads the talk assignment letter as a PDF (to print or text to someone). */
  function pdf(t) {
    App.toast('Making the PDF…');
    App.call('talkLetter', t.id).then(function (f) {
      var bin = atob(f.data), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      var a = document.createElement('a'); a.href = url; a.download = f.filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    }).catch(function (e) { App.toast(e.message, true); });
  }

  function editTopic(t) {
    App.form({
      title: t && t.id ? 'Topic' : 'Add topic', value: t || {},
      fields: [
        { k: 'date', label: 'Sunday (optional)', type: 'date', half: true },
        { k: 'kind', label: 'Kind of Sunday', ph: 'e.g. Gospel Principles', half: true },
        { k: 'topic', label: 'Topic', required: true },
        { k: 's1', label: 'Speaker 1', type: 'textarea', rows: 2 },
        { k: 's2', label: 'Speaker 2', type: 'textarea', rows: 2 },
        { k: 'both', label: 'Shared theme for both speakers' },
        { k: 'refs', label: 'Scriptures' },
        { k: 'youthTopic', label: 'Youth speaker topic', half: true },
        { k: 'youthName', label: 'Youth speaker', half: true },
        { k: 'notes', label: 'Other notes', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { App.save('topics', o).then(function () { App.toast('Saved'); }); },
      onDelete: function () { App.remove('topics', t.id); }
    });
  }

  function bulk() {
    var ta = h('textarea', { class: 'in', rows: 10, placeholder: '2027-01-03 | Faith in Jesus Christ | Use Alma 32\n2027-01-10 | Repentance\nThe Sabbath day' });
    App.sheet('Paste topics for the year', h('div', { class: 'field' },
      h('label', null, 'One topic per line. Add a date first if you want it tied to a Sunday:'), ta,
      h('div', { class: 'hint' }, 'Format: date | topic | notes (date and notes are optional). Copying straight from a spreadsheet works too.')),
      function (close) {
        return [h('button', { class: 'btn', onclick: close }, 'Cancel'), h('button', { class: 'btn primary', onclick: function (e) {
          var text = ta.value.replace(/\t/g, ' | ');
          if (!text.trim()) return;
          e.target.disabled = true; e.target.textContent = 'Adding…';
          App.call('importTopics', text).then(function (added) { close(); App.toast(added.length + ' topics added'); App.load(); })
            .catch(function (err) { e.target.disabled = false; e.target.textContent = 'Add topics'; App.toast(err.message, true); });
        } }, 'Add topics')];
      });
  }

  /* Who has spoken, year by year, plus everyone who spoke in the last N months (don't ask them yet). */
  function history(d, out) {
    var months = +((d.settings || {}).spokeMonths || 8), today = App.today();
    var past = (d.talks || []).filter(function (t) { return t.speaker && t.date && t.date <= today; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var cutoff = App.parse(today); cutoff.setDate(cutoff.getDate() - Math.round(months * 30.44)); cutoff = App.iso(cutoff);
    var seen = {}, recent = past.filter(function (t) { var k = App.talkName(t.speaker); if (t.date < cutoff || seen[k]) return false; seen[k] = 1; return true; });
    out.push(h('div', { class: 'card' }, h('h3', null, 'Spoke in the last ' + months + ' months (' + recent.length + ')'),
      recent.length ? h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' }, recent.map(function (t) { return h('span', { class: 'pill warn', title: t.topic || '' }, t.speaker + ' \u00b7 ' + App.fmt(t.date)); }))
        : h('div', { class: 'muted' }, 'No one yet.'),
      h('div', { class: 'muted', style: 'font-size:.82rem' }, 'When you add a speaker who spoke within ' + months + ' months, the app warns you first.')));
    var years = {};
    past.forEach(function (t) { (years[t.date.slice(0, 4)] = years[t.date.slice(0, 4)] || []).push(t); });
    Object.keys(years).sort().reverse().forEach(function (y) {
      var count = {}; years[y].forEach(function (t) { var k = App.talkName(t.speaker); count[k] = (count[k] || 0) + 1; });
      out.push(h('div', { class: 'grp' }, y + ' \u00b7 ' + years[y].length + ' talks'));
      out.push(h('div', { class: 'rows' }, years[y].map(function (t) {
        var c = count[App.talkName(t.speaker)];
        return h('div', { class: 'row', onclick: function () { edit(t, d); } },
          h('div', { style: 'width:72px;flex:none;font-weight:600;font-size:.88rem' }, App.fmt(t.date).replace(/^\w+, /, '')),
          h('div', { class: 'rt' }, h('b', null, t.speaker), h('small', null, t.topic || 'No topic')),
          c > 1 ? h('span', { class: 'pill' }, c + '\u00d7 in ' + y) : null);
      })));
    });
    if (!past.length) out.push(h('p', { class: 'empty' }, 'No past talks yet. They fill in automatically each Sunday, or tap \u201cPaste past speakers\u201d to add earlier ones.'));
  }

  function pastBulk() {
    var ta = h('textarea', { class: 'in', rows: 10, placeholder: '2026-10-25 | Brother John Smith | Faith\n2026-11-01 | Sister Amy Lee' });
    App.sheet('Paste past speakers', h('div', { class: 'field' },
      h('label', null, 'One talk per line: date | name | topic (topic optional)'), ta,
      h('div', { class: 'hint' }, 'Copying three columns straight from a spreadsheet works too. Dates as YYYY-MM-DD.')),
      function (close) {
        return [h('button', { class: 'btn', onclick: close }, 'Cancel'), h('button', { class: 'btn primary', onclick: function (e) {
          var text = ta.value.replace(/\t/g, ' | ');
          if (!text.trim()) return;
          e.target.disabled = true; e.target.textContent = 'Adding\u2026';
          App.call('importTalks', text).then(function (added) { close(); App.toast(added.length + ' past talks added'); App.load(); })
            .catch(function (err) { e.target.disabled = false; e.target.textContent = 'Add'; App.toast(err.message, true); });
        } }, 'Add')];
      });
  }

  /* The whole year at a glance: each Sunday's Speaker 1 / Speaker 2 / youth topics and who has been assigned. */
  var yearPast = false;
  function slots(d, date, sc) {
    var talks = (d.talks || []).filter(function (t) { return t.date === date; });
    var adults = talks.filter(function (t) { return t.youth !== 'yes'; }).sort(function (a, b) { return (+a.order || 9) - (+b.order || 9); });
    var taken = {}, pick = function (k) {
      var key = trim(sc[k] || '').slice(0, 30).toLowerCase();
      var m = key && adults.filter(function (t) { return !taken[t.id] && (t.topic || '').toLowerCase().indexOf(key) >= 0; })[0];
      if (m) taken[m.id] = 1; return m;
    };
    var a = { s1: pick('s1'), s2: pick('s2') };
    adults.forEach(function (t) { if (taken[t.id]) return; if (!a.s1) { a.s1 = t; taken[t.id] = 1; } else if (!a.s2) { a.s2 = t; taken[t.id] = 1; } });
    a.extra = adults.filter(function (t) { return !taken[t.id]; });
    a.youth = talks.filter(function (t) { return t.youth === 'yes'; })[0];
    return a;
  }
  function yearView(d, out) {
    var today = App.today(), month0 = today.slice(0, 7);
    var all = (d.topics || []).filter(function (t) { return t.date; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var list = all.filter(function (t) { return yearPast || t.date.slice(0, 7) >= month0; });
    var open = 0;
    var months = {};
    list.forEach(function (sc) { (months[sc.date.slice(0, 7)] = months[sc.date.slice(0, 7)] || []).push(sc); });
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    Object.keys(months).sort().forEach(function (ym) {
      out.push(h('div', { class: 'grp' }, MONTHS[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4)));
      out.push(h('div', { class: 'rows' }, months[ym].map(function (sc) {
        var fast = /fast/i.test(sc.kind || sc.topic || '');
        var a = slots(d, sc.date, sc);
        var line = function (k, label, text) {
          var t = a[k], past = sc.date < today;
          if (!t && !past) open++;
          return h('div', { style: 'display:flex;gap:10px;align-items:flex-start;padding-top:6px;border-top:1px solid var(--line)' },
            h('div', { style: 'flex:1;min-width:0' }, h('small', { style: 'display:block;font-weight:600' }, label), h('small', { class: 'muted', style: 'display:block' }, trim(text))),
            t ? h('button', { class: 'btn sm', style: 'flex:none', onclick: function () { edit(t, d); } }, t.speaker, ' ', t.sentAt ? '\u2713' : '')
              : past ? null : h('button', { class: 'btn sm primary', style: 'flex:none', onclick: function () { edit({ date: sc.date, order: k === 's2' ? '2' : k === 's1' ? '1' : '' }, d, k); } }, 'Assign'));
        };
        return h('div', { class: 'row', style: 'display:grid;gap:4px;align-items:stretch' + (sc.date < today ? ';opacity:.6' : '') },
          h('div', { style: 'display:flex;justify-content:space-between;gap:8px;cursor:pointer', onclick: function () { editTopic(sc); } },
            h('b', null, App.fmt(sc.date).replace(/^\w+, /, '') + ' \u00b7 ' + (fast ? 'Fast & testimony meeting' : sc.topic)),
            h('small', { class: 'muted', style: 'text-align:right' }, fast ? '' : sc.kind || '')),
          fast ? null : sc.s1 ? line('s1', 'Speaker 1', sc.s1) : null,
          fast ? null : sc.s2 ? line('s2', 'Speaker 2', sc.s2) : null,
          !fast && !sc.s1 ? line('s1', 'Speaker', sc.topic) : null,
          sc.youthTopic ? line('youth', 'Youth' + (sc.youthName ? ' \u00b7 ' + sc.youthName : ''), sc.youthTopic) : null,
          a.extra.map(function (t) { return h('small', null, 'Also speaking: ', h('b', null, t.speaker), t.topic ? ' \u00b7 ' + t.topic : ''); }));
      })));
    });
    if (!all.length) out.push(h('p', { class: 'empty' }, 'No topic schedule yet.'));
    out.splice(out.length - Object.keys(months).length * 2, 0,
      h('p', { class: 'muted', style: 'font-size:.85rem;margin:0' }, open ? open + ' speaking spots still need someone. Tap Assign to pick a speaker; the topic fills in for you.' : 'Every spot has a speaker.'));
    if (all.some(function (t) { return t.date.slice(0, 7) < month0; })) out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { yearPast = !yearPast; App.paint(); } }, yearPast ? 'Hide earlier months' : 'Show earlier months'));
  }

  function status(t) {
    if (t.remindedAt) return h('span', { class: 'pill good' }, 'Reminded');
    if (t.sentAt) return h('span', { class: 'pill good' }, 'Invited');
    return h('span', { class: 'pill warn' }, 'Not invited');
  }

  App.start('talks', function (d) {
    if (q && !opened) { opened = true; setTimeout(function () { edit({ date: q[1] }, d); }, 50); }
    var tabBtn = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': tab === k ? 'true' : 'false', onclick: function () { tab = k; App.paint(); } }, t); };
    var out = [App.header('Talks', 'Topics & speaker invites'), h('div', { class: 'hd' }, h('div', { class: 'chips' }, tabBtn('assign', 'Speakers'), tabBtn('year', 'Year schedule'), tabBtn('topics', 'Topic list'), tabBtn('history', 'Who has spoken')),
      tab === 'assign' ? h('button', { class: 'btn primary', onclick: function () { edit({ date: App.nextSunday() }, d); } }, '+ Speaker')
        : tab === 'year' ? null
        : tab === 'history' ? h('button', { class: 'btn', onclick: pastBulk }, 'Paste past speakers')
        : h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: bulk }, 'Paste list'), h('button', { class: 'btn primary', onclick: function () { editTopic(); } }, '+ Topic')))];

    if (tab === 'assign') {
      var dates = App.sundays(10);
      (d.talks || []).forEach(function (t) { if (t.date && dates.indexOf(t.date) < 0 && (showPast || App.daysUntil(t.date) >= 0)) dates.push(t.date); });
      dates = dates.filter(function (x) { return showPast || App.daysUntil(x) >= 0; }).sort();
      if (showPast) dates.reverse();
      dates.forEach(function (date) {
        var day = (d.sundays || []).filter(function (s) { return s.date === date; })[0] || {};
        var list = (d.talks || []).filter(function (t) { return t.date === date; }).sort(function (a, b) { return (+a.order || 9) - (+b.order || 9); });
        var topic = topicFor(d, date);
        out.push(h('div', { class: 'grp' }, App.fmt(date) + (App.fast(d, date) ? ' · Fast & testimony meeting' : topic ? ' · ' + topic : '')));
        out.push(h('div', { class: 'rows' }, list.map(function (t) {
          return h('div', { class: 'row', onclick: function () { edit(t, d); } },
            h('div', { class: 'rt' }, h('b', null, t.speaker, ' ', status(t)), h('small', null, [t.youth === 'yes' ? 'Youth' : '', t.topic || 'No topic', (t.minutes || '?') + ' min', t.email || (t.parentEmail ? 'parent: ' + t.parentEmail : 'no email')].filter(Boolean).join(' · '))),
            !t.sentAt ? h('button', { class: 'btn sm primary', onclick: function (e) { e.stopPropagation(); send(t, 'invite'); } }, 'Send letter')
              : h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); send(t, 'reminder'); } }, t.remindedAt ? 'Remind again' : 'Remind'));
        }), h('button', { class: 'row', onclick: function () { edit({ date: date }, d); } }, h('div', { class: 'rt' }, h('small', null, '+ Add speaker for ' + App.fmt(date))))));
      });
      out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showPast = !showPast; App.paint(); } }, showPast ? 'Show upcoming' : 'Show past talks'));
      var days = (d.settings || {}).reminderDays;
      out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, +days ? 'Speakers who got an invite get an automatic reminder ' + days + ' days before their talk.' : 'Automatic reminders are off (Settings).'));
    } else if (tab === 'history') {
      history(d, out);
    } else if (tab === 'year') {
      yearView(d, out);
    } else {
      var used = {}; (d.talks || []).forEach(function (t) { if (t.topic) used[t.topic.toLowerCase()] = t; });
      var topics = (d.topics || []).slice().sort(function (a, b) { return (a.date || '9999') < (b.date || '9999') ? -1 : 1; });
      out.push(topics.length ? h('div', { class: 'rows' }, topics.map(function (t) {
        var u = used[(t.topic || '').toLowerCase()];
        return h('div', { class: 'row', onclick: function () { editTopic(t); } },
          h('div', { class: 'rt' }, h('b', null, t.topic), h('small', null, [t.date ? App.fmt(t.date) : 'No date', t.kind, t.youthName && 'Youth: ' + t.youthName, t.notes].filter(Boolean).join(' · '))),
          u ? h('span', { class: 'pill good' }, u.speaker) : h('span', { class: 'pill' }, 'Open'));
      })) : h('p', { class: 'empty' }, 'No topics yet. Tap "Paste list" to add the whole year at once.'));
    }
    return out;
  });
})();
