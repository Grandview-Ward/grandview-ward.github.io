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
      title: t.id ? 'Talk assignment' : 'Add speaker', value: Object.assign({ minutes: '10' }, t),
      fields: [
        { k: 'date', label: 'Sunday', type: 'date', required: true, half: true },
        { k: 'order', label: 'Order', type: 'select', options: ['1', '2', '3', '4', '5'], def: String(((d.talks || []).filter(function (x) { return x.date === t.date; }).length || 0) + 1), half: true },
        { k: 'speaker', label: 'Speaker', required: true, ph: 'Full name' },
        { k: 'email', label: 'Email', type: 'email', ph: 'name@example.com', inputmode: 'email' },
        { k: 'topic', label: 'Topic', list: function () { return (d.topics || []).map(function (x) { return x.topic; }); }, hint: 'Pick from your topic list or type one.' },
        { k: 'minutes', label: 'Minutes', type: 'number', inputmode: 'numeric', half: true },
        { k: 'notes', label: 'Notes for the speaker (included in the email)', type: 'textarea', rows: 3, ph: 'e.g. Please use Elder ___\'s October 2026 talk' }
      ],
      onSave: function (o) {
        App.save('talks', o).then(function (s) {
          if (!t.id && s.email) send(s, 'invite'); else App.toast('Saved');
        });
      },
      onDelete: function () { App.remove('talks', t.id); }
    });
  }

  function send(t, which) {
    var w = which === 'reminder' ? 'reminder' : 'invite';
    App.call('previewTalk', t.id, w).then(function (m) {
      var gmail = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(m.to) + '&su=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body);
      App.sheet(w === 'invite' ? 'Send talk invite' : 'Send reminder',
        h('div', { style: 'display:grid;gap:8px' },
          h('div', { class: 'kv' }, h('span', null, 'To'), h('b', null, m.to || 'No email yet'), h('span', null, 'Subject'), h('b', null, m.subject)),
          h('div', { class: 'mail' }, m.body),
          h('p', { class: 'muted', style: 'margin:0;font-size:.84rem' }, 'Sends from the bishopric Gmail. To change the wording for everyone, edit the email template in Settings.')),
        function (close) {
          return [
            h('a', { class: 'btn left', href: gmail, target: '_blank', rel: 'noopener' }, 'Edit in Gmail'),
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

  function status(t) {
    if (t.remindedAt) return h('span', { class: 'pill good' }, 'Reminded');
    if (t.sentAt) return h('span', { class: 'pill good' }, 'Invited');
    return h('span', { class: 'pill warn' }, 'Not invited');
  }

  App.start('talks', function (d) {
    if (q && !opened) { opened = true; setTimeout(function () { edit({ date: q[1] }, d); }, 50); }
    var tabBtn = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': tab === k ? 'true' : 'false', onclick: function () { tab = k; App.paint(); } }, t); };
    var out = [App.header('Talks', 'Topics & speaker invites'), h('div', { class: 'hd' }, h('div', { class: 'chips' }, tabBtn('assign', 'Speakers'), tabBtn('topics', 'Topic list')),
      tab === 'assign' ? h('button', { class: 'btn primary', onclick: function () { edit({ date: App.nextSunday() }, d); } }, '+ Speaker')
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
            h('div', { class: 'rt' }, h('b', null, t.speaker, ' ', status(t)), h('small', null, [t.topic || 'No topic', (t.minutes || '?') + ' min', t.email || 'no email'].join(' · '))),
            !t.sentAt ? h('button', { class: 'btn sm primary', onclick: function (e) { e.stopPropagation(); send(t, 'invite'); } }, 'Invite')
              : h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); send(t, 'reminder'); } }, t.remindedAt ? 'Remind again' : 'Remind'));
        }), h('button', { class: 'row', onclick: function () { edit({ date: date }, d); } }, h('div', { class: 'rt' }, h('small', null, '+ Add speaker for ' + App.fmt(date))))));
      });
      out.push(h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showPast = !showPast; App.paint(); } }, showPast ? 'Show upcoming' : 'Show past talks'));
      var days = (d.settings || {}).reminderDays;
      out.push(h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, +days ? 'Speakers who got an invite get an automatic reminder ' + days + ' days before their talk.' : 'Automatic reminders are off (Settings).'));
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
