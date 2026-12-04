/* Talks: the year's topic list, speaker assignments, and invites/reminders sent from the bishopric Gmail. */
(function () {
  var h = App.h;
  var q = /[?&]d=(\d{4}-\d{2}-\d{2})/.exec(location.search);
  var tab = 'assign', showPast = false, opened = false;

  function topicFor(d, date) { var t = (d.topics || []).filter(function (x) { return x.date === date; })[0]; return t ? t.topic : ''; }

  function edit(t, d) {
    t = t || {};
    if (!t.id && t.date && !t.topic) t.topic = topicFor(d, t.date);
    App.form({
      title: t.id ? 'Talk assignment' : 'Add speaker', value: Object.assign({ minutes: '13' }, t),
      fields: [
        { k: 'date', label: 'Sunday', type: 'date', required: true, half: true },
        { k: 'order', label: 'Order', type: 'select', options: ['1', '2', '3', '4', '5'], def: String(((d.talks || []).filter(function (x) { return x.date === t.date; }).length || 0) + 1), half: true },
        { k: 'speaker', label: 'Speaker', required: true, ph: 'Full name' },
        { k: 'email', label: 'Email', type: 'email', ph: 'name@example.com', inputmode: 'email' },
        { k: 'topic', label: 'Topic', list: function () { return (d.topics || []).map(function (x) { return x.topic; }); }, hint: 'Pick from your topic list or type one.' },
        { k: 'minutes', label: 'Minutes', type: 'number', inputmode: 'numeric', half: true },
        { k: 'youth', label: 'Youth speaker (about 5 minutes, a short talk or testimony)', type: 'checkbox' },
        { k: 'notes', label: 'Notes for the speaker (included in the email)', type: 'textarea', rows: 3, ph: 'e.g. Please use Elder ___\'s October 2026 talk' }
      ],
      onSave: function (o) {
        if (o.youth === 'yes' && (!t.minutes || t.minutes === o.minutes) && (+o.minutes || 0) > 5) o.minutes = '5';
        App.checkSpeaker(d, o).then(function (ok) {
          if (!ok) return;
          App.save('talks', o).then(function (s) {
            if (!t.id && s.email) send(s, 'invite'); else App.toast('Saved');
          });
        });
      },
      onDelete: function () { App.remove('talks', t.id); }
    });
  }

  function send(t, which) {
    var w = which === 'reminder' ? 'reminder' : 'invite';
    App.call('previewTalk', t.id, w).then(function (m) {
      var gmail = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(m.to) + '&su=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body);
      App.sheet(w === 'invite' ? 'Send talk assignment' : 'Send reminder',
        h('div', { style: 'display:grid;gap:8px' },
          h('div', { class: 'kv' }, h('span', null, 'To'), h('b', null, m.to || 'No email yet'), h('span', null, 'Subject'), h('b', null, m.subject)),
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
        { k: 'date', label: 'Sunday (optional)', type: 'date' },
        { k: 'topic', label: 'Topic', required: true },
        { k: 'notes', label: 'Notes / talks or scriptures to use', type: 'textarea', rows: 3 }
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

  function status(t) {
    if (t.remindedAt) return h('span', { class: 'pill good' }, 'Reminded');
    if (t.sentAt) return h('span', { class: 'pill good' }, 'Invited');
    return h('span', { class: 'pill warn' }, 'Not invited');
  }

  App.start('talks', function (d) {
    if (q && !opened) { opened = true; setTimeout(function () { edit({ date: q[1] }, d); }, 50); }
    var tabBtn = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': tab === k ? 'true' : 'false', onclick: function () { tab = k; App.paint(); } }, t); };
    var out = [App.header('Talks', 'Topics & speaker invites'), h('div', { class: 'hd' }, h('div', { class: 'chips' }, tabBtn('assign', 'Speakers'), tabBtn('topics', 'Topic list'), tabBtn('history', 'Who has spoken')),
      tab === 'assign' ? h('button', { class: 'btn primary', onclick: function () { edit({ date: App.nextSunday() }, d); } }, '+ Speaker')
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
            h('div', { class: 'rt' }, h('b', null, t.speaker, ' ', status(t)), h('small', null, [t.youth === 'yes' ? 'Youth' : '', t.topic || 'No topic', (t.minutes || '?') + ' min', t.email || 'no email'].filter(Boolean).join(' · '))),
            !t.sentAt ? h('button', { class: 'btn sm primary', onclick: function (e) { e.stopPropagation(); send(t, 'invite'); } }, 'Send letter')
              : h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); send(t, 'reminder'); } }, t.remindedAt ? 'Remind again' : 'Remind'));
        }), h('button', { class: 'row', onclick: function () { edit({ date: date }, d); } }, h('div', { class: 'rt' }, h('small', null, '+ Add speaker for ' + App.fmt(date))))));
      });
      out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showPast = !showPast; App.paint(); } }, showPast ? 'Show upcoming' : 'Show past talks'));
      var days = (d.settings || {}).reminderDays;
      out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, +days ? 'Speakers who got an invite get an automatic reminder ' + days + ' days before their talk.' : 'Automatic reminders are off (Settings).'));
    } else if (tab === 'history') {
      history(d, out);
    } else {
      var used = {}; (d.talks || []).forEach(function (t) { if (t.topic) used[t.topic.toLowerCase()] = t; });
      var topics = (d.topics || []).slice().sort(function (a, b) { return (a.date || '9999') < (b.date || '9999') ? -1 : 1; });
      out.push(topics.length ? h('div', { class: 'rows' }, topics.map(function (t) {
        var u = used[(t.topic || '').toLowerCase()];
        return h('div', { class: 'row', onclick: function () { editTopic(t); } },
          h('div', { class: 'rt' }, h('b', null, t.topic), h('small', null, [t.date ? App.fmt(t.date) : 'No date', t.notes].filter(Boolean).join(' · '))),
          u ? h('span', { class: 'pill good' }, u.speaker) : h('span', { class: 'pill' }, 'Open'));
      })) : h('p', { class: 'empty' }, 'No topics yet. Tap "Paste list" to add the whole year at once.'));
    }
    return out;
  });
})();
