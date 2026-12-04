/* Sacrament meeting agenda for the conductor, in the ward's own format (one per Sunday).
   Speakers come from Talks, releases and sustainings from Callings; everything else is filled in here. */
(function () {
  var h = App.h;
  var q = /[?&]d=(\d{4}-\d{2}-\d{2})/.exec(location.search);
  var sel = q ? q[1] : App.nextSunday();

  function shift(n) { var d = App.parse(sel); d.setDate(d.getDate() + 7 * n); sel = App.iso(d); history.replaceState(null, '', '?d=' + sel); App.paint(); }
  function lines(t) { return String(t || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
  function shortDate(s) { var d = App.parse(s); return d ? (d.getMonth() + 1) + '/' + d.getDate() + '/' + String(d.getFullYear()).slice(2) : s; }
  function bishop() { return App.people(/^bishop$/i)[0] || ''; }
  function last(d, k) { var x = (d.sundays || []).filter(function (s) { return s.date < sel && s[k]; }).sort(App.by('date', true))[0]; return x ? x[k] : ''; }

  /* Baby blessings and confirmations entered by the executive secretary for this Sunday. */
  function ordLines(d, date) {
    return (d.ordinances || []).filter(function (o) { return o.date === date && /blessing|confirmation/i.test(o.kind || '') && !/cancel/i.test(o.status || ''); })
      .map(function (o) { return (/blessing/i.test(o.kind) ? 'Baby blessing: ' : 'Confirmation: ') + o.person + (o.performer ? ', by ' + o.performer : ''); }).join('\n');
  }

  function edit(day, d) {
    var names = function () { return App.people(); };
    App.form({
      title: 'Agenda · ' + App.fmt(sel),
      value: Object.assign({}, day, {
        fast: App.fast(d, sel) ? 'yes' : '',
        conducting: day.conducting || App.conducting(d, sel),
        presiding: day.presiding || bishop(),
        other: day.other || ordLines(d, sel),
        organist: day.organist || last(d, 'organist'),
        chorister: day.chorister || last(d, 'chorister')
      }),
      fields: [
        { k: 'fast', label: 'Fast & testimony meeting (first Sundays are checked automatically)', type: 'checkbox' },
        { k: 'presiding', label: 'Presiding', list: names, half: true },
        { k: 'conducting', label: 'Conducting', list: names, half: true },
        { k: 'visiting', label: 'Visiting authorities', ph: 'e.g. Brother Hobbs (high council)' },
        { k: 'organist', label: 'Organist', half: true },
        { k: 'chorister', label: 'Chorister', half: true },
        { k: 'openingHymn', label: 'Opening hymn', ph: '#303 Keep the Commandments', half: true },
        { k: 'invocation', label: 'Invocation', half: true },
        { k: 'stakeBusiness', label: 'Stake business', type: 'textarea', rows: 2 },
        { k: 'newMembers', label: 'New ward members (one name per line)', type: 'textarea', rows: 2, hint: 'From the membership record printout.' },
        { k: 'priesthood', label: 'Priesthood sustainings (one per line: Name | office)', type: 'textarea', rows: 2, ph: 'Brother John Smith | deacon', hint: 'Office: deacon, teacher, priest or elder. The script fills in the right wording.' },
        { k: 'bishopItems', label: 'Bishop’s items', type: 'textarea', rows: 2 },
        { k: 'other', label: 'Other: baby blessings, confirmations, recognizing new members', type: 'textarea', rows: 3, ph: 'Baby blessing: Emma Jones, by her father Brother Jones' },
        { k: 'sacramentHymn', label: 'Sacrament hymn', ph: '#184 Upon the Cross of Calvary', half: true },
        { k: 'intermediate', label: 'Intermediate hymn / musical number', half: true },
        { k: 'closingHymn', label: 'Closing hymn', half: true },
        { k: 'benediction', label: 'Benediction', half: true },
        { k: 'programNotes', label: 'Balance of the program (only if not regular speakers)', type: 'textarea', rows: 3, ph: 'e.g. The Primary will give a presentation…', hint: 'Leave blank on a normal Sunday — speakers come from Talks.' },
        { k: 'announcements', label: 'Announcements', type: 'textarea', rows: 2 },
        { k: 'notes', label: 'Notes for the conductor', type: 'textarea', rows: 2 }
      ],
      onSave: function (o) { o.date = sel; o.fast = o.fast === 'yes' ? 'yes' : 'no'; App.save('sundays', o).then(function () { App.toast('Agenda saved'); }); }
    });
  }

  function addSpeaker(d, talks, t) {
    t = t || { date: sel, minutes: '10', order: String(talks.length + 1) };
    App.form({
      title: t.id ? 'Speaker' : 'Add speaker · ' + App.fmt(sel), value: t,
      fields: [
        { k: 'speaker', label: 'Speaker', required: true, ph: 'Full name' },
        { k: 'topic', label: 'Topic', list: function () { return (d.topics || []).map(function (x) { return x.topic; }); } },
        { k: 'minutes', label: 'Minutes', type: 'number', inputmode: 'numeric', half: true },
        { k: 'order', label: 'Order', type: 'select', options: ['1', '2', '3', '4', '5', '6'], half: true },
        { k: 'email', label: 'Email (to send the invite from Talks)', type: 'email', inputmode: 'email' }
      ],
      onSave: function (o) { o.date = sel; App.checkSpeaker(d, o).then(function (ok) { if (ok) App.save('talks', o).then(function () { App.toast('Speaker saved'); }); }); },
      onDelete: function () { App.remove('talks', t.id); }
    });
  }

  function addBusiness(kind) {
    App.form({
      title: kind === 'Release' ? 'Add a release' : 'Add a sustaining',
      value: { kind: kind, status: kind === 'Release' ? 'Person informed' : 'Accepted', sustainDate: sel },
      fields: [
        { k: 'person', label: 'Name', required: true },
        { k: 'calling', label: 'Position', required: true }
      ],
      onSave: function (o) { App.save('callings', o).then(function () { App.toast('Added to ward business and Callings'); }); }
    });
  }

  /* agenda building blocks */
  function P(cls) { var args = [].slice.call(arguments, 1); return h('div', { class: 'ag ' + (cls || '') }, args); }
  function lbl(t) { return h('b', null, t + ' '); }
  function fill(v) { return v ? h('u', null, v) : h('span', { class: 'line' }, ' '); }
  function blank(v) { return v ? h('span', null, v) : h('span', { class: 'line sm' }, ' '); }
  function ordain(n, office) {
    office = (office || 'deacon').toLowerCase().trim();
    var an = /^[aeiou]/.test(office) ? 'an ' : 'a ';
    if (/elder/.test(office)) return '“We propose that ' + n + ' receive the Melchizedek Priesthood and be ordained an elder. Those in favor may show it by the uplifted hand. [Pause briefly.] Those opposed, if any, may also show it. [Pause briefly.]”';
    if (/deacon/.test(office)) return '“We propose that ' + n + ' receive the Aaronic Priesthood and be ordained a deacon. Those in favor may show it by the uplifted hand. [Pause briefly.] Those opposed, if any, may also show it. [Pause briefly.]”';
    return '“We propose that ' + n + ' be ordained ' + an + office + ' in the Aaronic Priesthood. Those in favor may show it by the uplifted hand. [Pause briefly.] Those opposed, if any, may also show it. [Pause briefly.]”';
  }

  App.start('sacrament', function (d) {
    var s = d.settings || {};
    var day = (d.sundays || []).filter(function (x) { return x.date === sel; })[0] || { date: sel };
    var isFast = App.fast(d, sel);
    var talks = (d.talks || []).filter(function (t) { return t.date === sel; }).sort(function (a, b) { return (+a.order || 9) - (+b.order || 9); });
    var calls = (d.callings || []).filter(function (c) { return c.sustainDate === sel && !/declined/i.test(c.status || ''); });
    var rel = calls.filter(function (c) { return c.kind === 'Release'; }), sus = calls.filter(function (c) { return c.kind !== 'Release'; });
    var list = function (a) { return a.map(function (c) { return c.person + ' (' + c.calling + ')'; }).join('; '); };
    var newMem = lines(day.newMembers), pr = lines(day.priesthood), other = lines(day.other || ordLines(d, sel)), half = Math.ceil(talks.length / 2);
    var presiding = day.presiding || bishop();

    var agenda = h('div', { class: 'card agenda' },
      h('h3', { class: 'agt' }, (s.wardName || 'Grandview Ward') + ' Sacrament Meeting – Agenda'),
      P('meta', lbl('Conducting:'), blank(App.conducting(d, sel)), ' | ', lbl('Presiding:'), blank(presiding), ' | ', lbl('Date:'), shortDate(sel), isFast ? ' | Fast & Testimony Meeting' : ''),
      h('ol', { class: 'ag' },
        h('li', null, 'Greeting and Welcome (new members and visitors)'),
        h('li', null, 'Acknowledge Visiting Authorities: ', blank(day.visiting)),
        h('li', null, 'Acknowledge the Organist and Chorister: ', blank([day.organist, day.chorister].filter(Boolean).join(' / ')))),
      day.announcements ? P('', lbl('Announcements:'), h('span', { style: 'white-space:pre-wrap' }, day.announcements)) : null,
      P('', lbl('Opening Hymn:'), blank(day.openingHymn), h('span', { class: 'gap' }), lbl('Invocation:'), blank(day.invocation)),
      P('', lbl('Stake Business:'), day.stakeBusiness ? h('span', { style: 'white-space:pre-wrap' }, day.stakeBusiness) : ''),
      P('', lbl('Ward Business:'), 'Name & Position'),
      P('ind', lbl('Releases:'), '“We have released the following individuals: ', fill(list(rel)), '. We propose that they be given a vote of thanks for their service. All those who wish to express their appreciation may manifest it by the uplifted hand.”'),
      P('ind', lbl('Sustainings:'), '“We have called the following individuals and ask that they stand and remain standing until vote has been taken: ', fill(list(sus)), '. We propose that they be sustained. Those in favor may manifest it by the uplifted hand.” [Wait for vote]. “Those opposed, if any, may manifest it.” [Wait for vote]. “Thank you. Please be seated.”'),
      P('ind', lbl('Present Names of New Ward Members (see membership record printout):'), '“We have received the membership records for the following individuals, and would ask that they stand as their name is called: ', fill(newMem.join('; ')), '. All those who can accept these members in full fellowship in the ward, please show it by the uplifted hand.”'),
      P('ind', lbl('Priesthood sustaining:'), pr.length ? pr.map(function (l) {
        var parts = l.split('|'), n = parts[0].trim();
        return h('div', null, 'We ask that ', h('u', null, n), ' stand. ', ordain(n, parts[1]));
      }) : h('span', null, 'We ask that brother ', fill(''), ' stand. ', ordain('[name]', 'deacon'))),
      P('', lbl('Bishop’s Items:'), day.bishopItems ? h('span', { style: 'white-space:pre-wrap' }, day.bishopItems) : ''),
      P('', lbl('Other (baby blessings / confirmations):'), other.length ? h('ul', null, other.map(function (x) { return h('li', null, x); })) : ''),
      day.notes ? P('', lbl('Notes:'), h('span', { style: 'white-space:pre-wrap' }, day.notes)) : null,
      P('', lbl('Sacrament Hymn:'), blank(day.sacramentHymn)),
      P('c', h('b', null, 'Administration of the Sacrament')),
      P('c warn', '(REMEMBER TO UNMUTE ZOOM)'),
      P('c', '“We thank you for your reverence during the sacrament.” ', h('b', null, 'Present Sacrament Program')),
      P('', lbl('The balance of the program will go as follows:')),
      isFast ? P('ind', 'Bearing of testimonies.') :
        day.programNotes ? P('ind', h('div', { style: 'white-space:pre-wrap' }, day.programNotes)) :
          h('ol', { class: 'ag ind' },
            talks.length ? [
              talks.slice(0, half).map(function (t) { return h('li', null, h('b', null, t.speaker), t.topic ? ' — ' + t.topic : '', t.minutes ? ' (' + t.minutes + ' min)' : ''); }),
              day.intermediate ? h('li', null, h('b', null, (talks.length > 1 ? 'Intermediate hymn: ' : 'Musical number: ')), day.intermediate) : null,
              talks.slice(half).map(function (t) { return h('li', null, h('b', null, t.speaker), t.topic ? ' — ' + t.topic : '', t.minutes ? ' (' + t.minutes + ' min)' : ''); })
            ] : h('li', { class: 'blank' }, 'Speakers not assigned yet')),
      P('', lbl('Closing Hymn:'), blank(day.closingHymn), h('span', { class: 'gap' }), lbl('Benediction:'), blank(day.benediction)));

    return [
      App.header('Sacrament', 'Conducting agenda'),
      h('div', { class: 'hd noprint' },
        h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: function () { shift(-1); }, 'aria-label': 'Previous Sunday' }, '‹'),
          h('button', { class: 'chip', 'aria-pressed': 'true' }, App.fmt(sel)),
          h('button', { class: 'chip', onclick: function () { shift(1); }, 'aria-label': 'Next Sunday' }, '›'),
          sel !== App.nextSunday() ? h('button', { class: 'chip', onclick: function () { sel = App.nextSunday(); App.paint(); } }, 'This Sunday') : null),
        h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: function () { window.print(); } }, 'Print'),
          h('button', { class: 'btn', onclick: function (e) { var b = e.target; b.disabled = true; b.textContent = 'Saving\u2026'; App.call('archiveAgenda', sel).then(function (r) { App.toast('Saved \u201c' + r.name + '\u201d to Drive \u203a ' + r.folder); window.open(r.url, '_blank', 'noopener'); }).catch(function (x) { App.toast(x.message, true); }).then(function () { b.disabled = false; b.textContent = 'Save to Drive'; }); } }, 'Save to Drive'),
          h('button', { class: 'btn primary', onclick: function () { edit(day, d); } }, 'Fill in agenda'))),
      agenda,
      h('div', { class: 'card noprint' },
        h('div', { class: 'hd' }, h('h3', null, 'Speakers'), h('button', { class: 'btn sm primary', onclick: function () { addSpeaker(d, talks); } }, '+ Speaker')),
        talks.length ? talks.map(function (t) {
          return h('button', { class: 'row', style: 'padding:6px 0;min-height:44px', onclick: function () { addSpeaker(d, talks, t); } },
            h('div', { class: 'rt' }, h('b', null, (t.order ? t.order + '. ' : '') + t.speaker), h('small', null, (t.topic || 'No topic') + ' · ' + (t.minutes || '?') + ' min')),
            t.remindedAt ? h('span', { class: 'pill good' }, 'Reminded') : t.sentAt ? h('span', { class: 'pill good' }, 'Invited') : h('span', { class: 'pill warn' }, 'Not invited'));
        }) : h('div', { class: 'muted' }, isFast ? 'Fast Sunday — no assigned speakers.' : 'No speakers yet. Usually 2–3.'),
        h('a', { class: 'muted', style: 'font-size:.84rem', href: '../talks/?d=' + sel }, 'Send invites and reminders in Talks ›')),
      h('div', { class: 'card noprint' },
        h('div', { class: 'hd' }, h('h3', null, 'Ward business'),
          h('div', { class: 'chips' }, h('button', { class: 'btn sm', onclick: function () { addBusiness('Release'); } }, '+ Release'), h('button', { class: 'btn sm', onclick: function () { addBusiness('Call'); } }, '+ Sustaining'))),
        h('div', { class: 'muted', style: 'font-size:.86rem' }, 'Releases and sustainings come from Callings with a “sustain on” date of ' + App.fmt(sel) + '. Adding one here adds it there too.')),
      h('style', null, '.agenda{gap:6px;font-size:.95rem;line-height:1.45}.agenda .agt{text-align:center;text-transform:none;letter-spacing:0;font-size:1.3rem}.agenda .meta{text-align:center;margin-bottom:6px}.agenda ol.ag{margin:2px 0;padding-left:22px}.agenda .ind{margin-left:16px}.agenda .c{text-align:center}.agenda .warn{font-weight:700;color:var(--bad)}.agenda .gap{display:inline-block;width:18px}.agenda .blank{color:var(--muted)}.agenda ul{margin:2px 0;padding-left:22px}.agenda u{text-decoration-color:var(--accent);text-underline-offset:3px}.agenda .line{display:inline-block;min-width:150px;border-bottom:1px solid currentColor;margin:0 2px}.agenda .line.sm{min-width:120px}@media print{body.has-nav{padding-bottom:0}main{gap:0}.agenda{border:0;padding:0;font-size:11.5pt;gap:4px;box-shadow:none}.agenda .blank{color:#999}.agenda .warn{color:#000}}')
    ];
  });
})();
