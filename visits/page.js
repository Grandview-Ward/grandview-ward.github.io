/* Visits: who the bishopric plans to visit. A visit with a date and time goes on the Google Calendar.
   Visit nights (Settings) are shown first; visits with no date wait in "To schedule". */
(function () {
  var h = App.h;
  var PURPOSES = ['Birthday (socks)', 'Get to know / ministering', 'New move-in welcome', 'Welfare / needs', 'Youth & family', 'Less-active / reaching out', 'Thank you / recognition', 'Other'];
  var STATUS = ['Planned', 'Done', 'Rescheduled', 'Canceled'];
  var REASONS = ['Family not home', 'Family asked to reschedule', 'Sickness in the family', 'Bishopric member unavailable', 'Emergency or conflict', 'Weather', 'Other'];
  var showDone = false, showOff = false, view = 'visits';

  /* ---------- ward birthdays: name + month-day only ---------- */
  var MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var p2 = function (n) { return ('0' + n).slice(-2); };
  /* Month and day from whatever the export uses; the year is dropped here and never leaves the browser. */
  function monthDay(v) {
    if (v instanceof Date && !isNaN(v)) return p2(v.getMonth() + 1) + '-' + p2(v.getDate());
    var t = String(v || '').trim(), m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t))) return p2(m[2]) + '-' + p2(m[3]);
    if ((m = /^(\d{1,2})\/(\d{1,2})(\/\d{2,4})?$/.exec(t))) return p2(m[1]) + '-' + p2(m[2]);
    if ((m = /^(\d{1,2})[ -]([A-Za-z]{3,})/.exec(t)) && MON.indexOf(m[2].slice(0, 3).toLowerCase()) >= 0) return p2(MON.indexOf(m[2].slice(0, 3).toLowerCase()) + 1) + '-' + p2(m[1]);
    if ((m = /^([A-Za-z]{3,})\.? (\d{1,2})/.exec(t)) && MON.indexOf(m[1].slice(0, 3).toLowerCase()) >= 0) return p2(MON.indexOf(m[1].slice(0, 3).toLowerCase()) + 1) + '-' + p2(m[2]);
    return '';
  }
  function niceName(n) { n = String(n || '').trim(); var c = n.split(','); return c.length === 2 ? (c[1].trim() + ' ' + c[0].trim()).trim() : n; }
  function parseCsv(text) {
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
      else if (ch === '"') q = true; else if (ch === ',' || ch === '\t') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise(function (ok, bad) { var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; sc.onload = function () { ok(window.XLSX); }; sc.onerror = function () { bad(new Error('Couldn\u2019t open Excel files here. Save it as CSV and try again.')); }; document.head.appendChild(sc); });
  }
  function loadPdf() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise(function (ok, bad) {
      var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
      sc.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js'; ok(window.pdfjsLib); };
      sc.onerror = function () { bad(new Error('Couldn\u2019t open PDFs here. Try the CSV export instead.')); }; document.head.appendChild(sc);
    });
  }
  /* A PDF report becomes rows of cells: text on the same line is one row; a wide gap starts a new cell. */
  function pdfRows(file) {
    return loadPdf().then(function (lib) { return file.arrayBuffer().then(function (buf) { return lib.getDocument({ data: buf }).promise; }); }).then(function (pdf) {
      var pages = []; for (var i = 1; i <= pdf.numPages; i++) pages.push(i);
      return Promise.all(pages.map(function (n) { return pdf.getPage(n).then(function (pg) { return pg.getTextContent(); }); })).then(function (contents) {
        var rows = [];
        contents.forEach(function (tc) {
          var lines = {};
          tc.items.forEach(function (it) { if (!it.str || !it.str.trim()) return; var y = Math.round(it.transform[5] / 3); (lines[y] = lines[y] || []).push({ x: it.transform[4], w: it.width || 0, s: it.str }); });
          Object.keys(lines).sort(function (a, b) { return b - a; }).forEach(function (y) {
            var its = lines[y].sort(function (a, b) { return a.x - b.x; }), cells = [], cur = '', end = null;
            its.forEach(function (it) { if (end !== null && it.x - end > 8) { cells.push(cur.trim()); cur = ''; } cur += (cur && end !== null && it.x - end > 1 ? ' ' : '') + it.s; end = it.x + it.w; });
            if (cur.trim()) cells.push(cur.trim());
            rows.push(cells);
          });
        });
        return rows;
      });
    });
  }
  /* Reads the file in the browser and keeps only name + month-day. */
  function readBirthdays(file) {
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') return pdfRows(file).then(function (rows) {
      var out = [], seen = {}, head = rows.findIndex(function (r) { return r.some(function (c) { return /birth/i.test(c); }); }), nc = -1, bc = -1;
      if (head >= 0) { nc = rows[head].findIndex(function (c) { return /name/i.test(c); }); bc = rows[head].findIndex(function (c) { return /birth/i.test(c); }); }
      rows.forEach(function (r, i) {
        if (i <= head && head >= 0) return;
        var md = '', name = '';
        if (nc >= 0 && bc >= 0 && r.length === rows[head].length) { md = monthDay(r[bc]); name = r[nc]; }
        if (!md) { var di = r.findIndex(function (c) { return monthDay(c); }); if (di < 0) return; md = monthDay(r[di]); name = r.filter(function (c, j) { return j !== di && /[A-Za-z]{2,}/.test(c) && !/@|^\(?\d{3}\)?[ -.]?\d{3}/.test(c) && !monthDay(c); })[0] || ''; }
        name = niceName(name.replace(/\s+\d+$/, ''));
        if (name && md && !seen[name]) { seen[name] = 1; out.push({ name: name, md: md }); }
      });
      return out;
    });
    var asRows = /\.xlsx?$/i.test(file.name)
      ? loadXlsx().then(function (X) { return file.arrayBuffer().then(function (buf) { var wb = X.read(buf, { cellDates: true }); return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' }); }); })
      : file.text().then(parseCsv);
    return asRows.then(function (rows) {
      var hi = rows.findIndex(function (r) { return r.some(function (c) { return /birth/i.test(String(c)); }); });
      if (hi < 0) throw new Error('Couldn\u2019t find a birth date column in that file.');
      var head = rows[hi].map(function (c) { return String(c).trim(); });
      var bc = head.findIndex(function (c) { return /birth/i.test(c); });
      var nc = head.findIndex(function (c) { return /^(preferred name|name|member name|full name|member)$/i.test(c); });
      if (nc < 0) nc = head.findIndex(function (c) { return /name/i.test(c); });
      if (nc < 0) nc = 0;
      var out = [], seen = {};
      rows.slice(hi + 1).forEach(function (r) { var name = niceName(r[nc]), md = monthDay(r[bc]); if (name && md && !seen[name]) { seen[name] = 1; out.push({ name: name, md: md }); } });
      return out;
    });
  }
  function importBirthdays() {
    var inp = h('input', { type: 'file', accept: '.pdf,.csv,.xlsx,.xls,application/pdf,text/csv', style: 'display:none' });
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      readBirthdays(f).then(function (list) {
        if (!list.length) throw new Error('No names with birthdays found in that file.');
        App.sheet('Import ' + list.length + ' birthdays', h('div', { style: 'display:grid;gap:8px' },
          h('p', { style: 'margin:0' }, 'Only each person\u2019s name and birthday (month and day) will be saved. Birth years, ages, phone numbers, emails and addresses in the file are left out. The file itself isn\u2019t uploaded.'),
          h('div', { class: 'rows' }, list.slice(0, 4).map(function (b) { return h('div', { class: 'row' }, h('div', { class: 'rt' }, h('b', null, b.name), h('small', null, App.fmt('2027-' + b.md).replace(/^\w+, /, '').replace(/, \d{4}$/, '')))); })),
          list.length > 4 ? h('small', { class: 'muted' }, '\u2026and ' + (list.length - 4) + ' more') : null),
          function (close) {
            return [h('button', { class: 'btn', onclick: close }, 'Cancel'), h('button', { class: 'btn primary', onclick: function (e) {
              e.target.disabled = true;
              App.call('importBirthdays', list).then(function (r) { close(); return App.load().then(function () { App.toast(r.saved + ' birthdays saved'); }); }).catch(function (err) { e.target.disabled = false; App.toast(err.message, true); });
            } }, 'Save names and birthdays')];
          });
      }).catch(function (e) { App.toast(e.message, true); });
    };
    document.body.appendChild(inp); inp.click(); setTimeout(function () { inp.remove(); }, 60000);
  }
  /* Birthdays around a visit night: 14 days before to 6 days after, not yet visited for that birthday. */
  function bdaysFor(d, night) {
    var n = App.parse(night), y = n.getFullYear(), out = [];
    (d.birthdays || []).forEach(function (b) {
      if (!/^\d{2}-\d{2}$/.test(b.md || '')) return;
      var best = null;
      [y - 1, y, y + 1].forEach(function (yy) { var x = new Date(yy, +b.md.slice(0, 2) - 1, +b.md.slice(3)), diff = Math.round((x - n) / 864e5); if (diff >= -14 && diff <= 6) best = { x: x, diff: diff }; });
      if (!best) return;
      var since = App.iso(new Date(best.x.getTime() - 30 * 864e5));
      if (b.visited && b.visited >= since) return;
      out.push({ b: b, date: App.iso(best.x), diff: best.diff });
    });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }
  /* A birthday visit: marks the birthday visited and adds it to the history. */
  function recordVisit(b, date, notes) {
    date = date || App.today();
    return Promise.all([
      App.save('birthdays', Object.assign({}, b, { visited: date })),
      App.save('bdayvisits', { name: b.name, date: date, notes: notes || '' })
    ]).then(function () { App.toast('Marked visited'); });
  }
  function markVisited(b) { recordVisit(b, App.today()); }
  function visitedPrompt(b) {
    App.form({
      title: 'Visited ' + b.name, value: { date: App.today() },
      fields: [{ k: 'date', label: 'Day we visited', type: 'date', required: true }, { k: 'notes', label: 'Note (optional)', type: 'textarea', rows: 2, ph: 'e.g. Dropped off socks, she wasn’t home' }],
      onSave: function (o) { recordVisit(b, o.date, o.notes); }
    });
  }
  var mdText = function (md) { return App.fmt('2027-' + md).replace(/^\w+, /, '').replace(/, \d{4}$/, ''); };
  function editBirthday(b, d) {
    App.form({
      title: b.name, value: { id: b.id, name: b.name, bday: '2000-' + b.md, visited: b.visited || '', notes: b.notes || '' },
      fields: [
        { k: 'name', label: 'Name', required: true },
        { k: 'bday', label: 'Birthday (the year doesn’t matter)', type: 'date', required: true, half: true },
        { k: 'visited', label: 'Last visited', type: 'date', half: true },
        { k: 'notes', label: 'Note', type: 'textarea', rows: 2, ph: 'e.g. Lives with her daughter, call first' }
      ],
      onSave: function (o) {
        var newVisit = o.visited && o.visited !== b.visited;
        App.save('birthdays', Object.assign({}, b, { name: o.name, md: String(o.bday).slice(5), visited: o.visited, notes: o.notes })).then(function () {
          if (newVisit) App.save('bdayvisits', { name: o.name, date: o.visited, notes: '' });
          App.toast('Saved');
        });
      },
      onDelete: function () { App.remove('birthdays', b.id); }
    });
  }
  function editHistory(v) {
    App.form({
      title: v.name, value: v,
      fields: [{ k: 'date', label: 'Day we visited', type: 'date', required: true }, { k: 'notes', label: 'Note', type: 'textarea', rows: 2 }],
      onSave: function (o) { App.save('bdayvisits', o).then(function () { App.toast('Saved'); }); },
      onDelete: function () { App.remove('bdayvisits', v.id); }
    });
  }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function birthdaysView(d) {
    var all = (d.birthdays || []).slice().sort(function (a, b) { return a.md < b.md ? -1 : a.md > b.md ? 1 : a.name < b.name ? -1 : 1; });
    var yearAgo = App.iso(new Date(App.parse(App.today()).getTime() - 365 * 864e5)), done = all.filter(function (b) { return b.visited && b.visited >= yearAgo; }).length;
    var out = [h('div', { class: 'card', style: 'display:grid;gap:6px' },
      h('b', null, all.length ? done + ' of ' + all.length + ' visited in the last 12 months' : 'No birthdays yet'),
      h('div', { class: 'chips' }, h('button', { class: 'btn sm', onclick: function () { importBirthdays(); } }, all.length ? 'Update from a new export' : 'Import the birthday list'),
        all.length ? h('button', { class: 'btn sm danger', onclick: function () {
          App.confirm('Delete the whole birthday list?', 'All ' + all.length + ' names and birthdays are removed. The visit history stays.', 'Delete all', true).then(function (y) {
            if (!y) return; App.toast('Deleting…');
            all.reduce(function (p, b) { return p.then(function () { return App.call('remove', 'birthdays', b.id); }); }, Promise.resolve()).then(function () { return App.load(); }).then(function () { App.toast('Birthday list deleted'); });
          });
        } }, 'Delete the whole list') : null),
      h('small', { class: 'muted' }, 'Tap a name to change it, add a note, set the day you visited, or delete it.'))];
    MONTHS.forEach(function (mn, i) {
      var list = all.filter(function (b) { return +b.md.slice(0, 2) === i + 1; }); if (!list.length) return;
      out.push(h('div', { class: 'grp' }, mn + ' (' + list.length + ')'));
      out.push(h('div', { class: 'rows' }, list.map(function (b) {
        var seen = b.visited && b.visited >= yearAgo;
        return h('div', { class: 'row', style: 'cursor:pointer', onclick: function () { editBirthday(b, d); } },
          h('div', { style: 'width:34px;flex:none;font-weight:700' }, String(+b.md.slice(3))),
          h('div', { class: 'rt' }, h('b', null, b.name), h('small', null, [seen ? 'Visited ' + App.fmt(b.visited).replace(/, \d{4}$/, '') : '', b.notes].filter(Boolean).join(' · '))),
          seen ? h('span', { class: 'pill good' }, 'Visited') : h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); visitedPrompt(b); } }, 'Visited'));
      })));
    });
    return out;
  }
  function historyView(d) {
    var list = (d.bdayvisits || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }), out = [], by = {};
    if (!list.length) return [h('p', { class: 'empty' }, 'Birthday visits you mark as visited show up here.')];
    out.push(h('p', { class: 'muted', style: 'margin:0;font-size:.85rem' }, list.length + ' birthday visit' + (list.length > 1 ? 's' : '') + ' so far. Tap one to change the day or note.'));
    list.forEach(function (v) { var k = v.date.slice(0, 7); (by[k] = by[k] || []).push(v); });
    Object.keys(by).sort().reverse().forEach(function (k) {
      out.push(h('div', { class: 'grp' }, MONTHS[+k.slice(5) - 1] + ' ' + k.slice(0, 4) + ' (' + by[k].length + ')'));
      out.push(h('div', { class: 'rows' }, by[k].map(function (v) {
        return h('button', { class: 'row', onclick: function () { editHistory(v); } },
          h('div', { style: 'width:64px;flex:none;font-weight:700;font-size:.9rem' }, App.fmt(v.date).replace(/^(\w+), \w+ (\d+).*$/, '$1 $2')),
          h('div', { class: 'rt' }, h('b', null, v.name), h('small', null, [v.notes, v.by && 'by ' + v.by].filter(Boolean).join(' · '))));
      })));
    });
    return out;
  }
  function planBirthday(x, night, s) {
    App.save('visits', { family: x.b.name, purpose: 'Birthday (socks)', date: night, time: s.visitTime || '19:00', length: '15', status: 'Planned', notes: 'Birthday ' + App.fmt(x.date).replace(/, \d{4}$/, '') })
      .then(function () { App.toast('Added to ' + App.fmt(night)); });
  }

  function edit(v) {
    var s = (App.data() || {}).settings || {};
    v = v || { status: 'Planned', length: '30', time: s.visitTime || '19:00' };
    App.form({
      title: v.id ? 'Visit' : 'Plan a visit', value: v,
      fields: [
        { k: 'family', label: 'Who to visit', required: true, ph: 'e.g. The Smith family' },
        { k: 'visitors', label: 'Who\'s going', list: function () { return App.people(); }, ph: 'e.g. Bishop & Bro. Hale' },
        { k: 'purpose', label: 'Purpose', type: 'select', options: PURPOSES },
        { k: 'date', label: 'Date (leave blank if not scheduled yet)', type: 'date', half: true },
        { k: 'time', label: 'Time', type: 'time', half: true },
        { k: 'length', label: 'Minutes', type: 'select', options: ['15', '20', '30', '45', '60'], half: true },
        { k: 'status', label: 'Status', type: 'select', options: STATUS, half: true },
        { k: 'cancelReason', label: 'Why canceled', list: REASONS, ph: 'Pick or type a reason' },
        { k: 'location', label: 'Address', ph: 'Optional' },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 2, hint: 'How it went or what to remember (e.g. "call first", "left socks on the porch"). Keep confidential matters out of the app.' }
      ],
      onSave: function (o) {
        if (/birthday/i.test(o.purpose || '') && /done/i.test(o.status || '')) {   // a birthday visit done checks the birthday off
          var b = ((App.data() || {}).birthdays || []).filter(function (x) { return App.talkName(x.name) === App.talkName(o.family); })[0];
          if (b) App.save('bdayvisits', { name: b.name, date: o.date || App.today(), notes: o.notes || '' }).then(function () { return App.save('birthdays', Object.assign({}, b, { visited: o.date || App.today() })); });
        }
        if (!/cancel/i.test(o.status || '')) o.cancelReason = ''; if (!o.date) o.time = o.time || ''; App.save('visits', o).then(function (r) { App.toast(r.eventId ? 'Saved and added to the calendar' : 'Saved'); }); },
      onDelete: function () { App.remove('visits', v.id); }
    });
    // the reason only shows when the visit is canceled
    var st = document.getElementById('f_status'), why = document.getElementById('f_cancelReason');
    var wrap = why && why.closest('.field');
    var sync = function () { if (wrap) wrap.style.display = /cancel/i.test(st.value) ? '' : 'none'; };
    if (st && why) { st.addEventListener('change', function () { sync(); if (/cancel/i.test(st.value)) why.focus(); }); sync(); }
  }

  function row(v) {
    var done = /done/i.test(v.status || ''), off = /cancel/i.test(v.status || '');
    return h('div', { class: 'row' + (done ? ' done' : ''), onclick: function () { edit(v); } },
      v.date ? h('div', { style: 'width:72px;flex:none;font-weight:700' }, v.time ? App.fmtTime(v.time) : '—') : null,
      h('div', { class: 'rt' }, h('b', null, v.family), h('small', null, (off ? [v.date && App.fmt(v.date), 'Reason: ' + (v.cancelReason || 'not given')] : [v.purpose, v.visitors && 'with ' + v.visitors, v.location]).filter(Boolean).join(' · ')), v.notes ? h('small', { style: 'display:block;font-style:italic' }, v.notes) : null),
      done ? h('span', { class: 'pill good' }, 'Done') : off ? null : !v.date ? h('span', { class: 'pill warn' }, 'Not scheduled') : null);
  }

  App.start('visits', function (d) {
    var s = d.settings || {};
    var dow = +(s.visitDay || 4);
    var all = (d.visits || []);
    var active = function (v) { return !/done|cancel/i.test(v.status || ''); };
    var todo = all.filter(function (v) { return !v.date && active(v); });
    var nights = App.days(dow, 4);
    var dated = all.filter(function (v) { return v.date && App.daysUntil(v.date) >= 0 && active(v); });
    var extraDays = dated.map(function (v) { return v.date; }).filter(function (x, i, a) { return nights.indexOf(x) < 0 && a.indexOf(x) === i; });
    var dates = nights.concat(extraDays).sort();
    var canceled = all.filter(function (v) { return /cancel/i.test(v.status || ''); }).sort(App.by('date', true));
    var past = all.filter(function (v) { return !/cancel/i.test(v.status || '') && (!active(v) || (v.date && App.daysUntil(v.date) < 0)); }).sort(App.by('date', true));

    var night = nights[0], bd = bdaysFor(d, night);
    var planned = function (name) { return all.some(function (v) { return v.date && v.date >= App.iso(new Date(App.parse(night).getTime() - 14 * 864e5)) && !/cancel/i.test(v.status || '') && App.talkName(v.family) === App.talkName(name); }); };
    var bdCard = (d.birthdays || []).length ? [
      h('div', { class: 'hd' }, h('h2', null, 'Birthday visits \u00b7 ' + App.fmt(night).replace(/, \d{4}$/, '')), h('button', { class: 'btn', onclick: function () { view = 'bdays'; App.paint(); window.scrollTo(0, 0); } }, 'All birthdays')),
      bd.length ? h('div', { class: 'rows' }, bd.map(function (x) {
        var p = planned(x.b.name);
        return h('div', { class: 'row' },
          h('div', { class: 'rt' }, h('b', null, x.b.name), h('small', null, 'Birthday ' + App.fmt(x.date).replace(/, \d{4}$/, '') + (x.diff < 0 ? ' \u00b7 passed' : ''))),
          p ? h('span', { class: 'pill good' }, 'Planned') : h('button', { class: 'btn sm primary', onclick: function () { planBirthday(x, night, s); } }, 'Plan'),
          h('button', { class: 'btn sm', onclick: function () { visitedPrompt(x.b); } }, 'Visited'));
      })) : h('p', { class: 'empty' }, 'No birthdays to visit this week.')
    ] : h('div', { class: 'card', style: 'display:grid;gap:6px' }, h('b', null, 'Ward birthday visits'),
      h('small', { class: 'muted' }, 'Import the ward birthday list and each week shows whose birthday it is, so you can drop off birthday socks on visit nights. Only names and birthdays (month and day) are saved.'),
      h('button', { class: 'btn', style: 'justify-self:start', onclick: function () { importBirthdays(); } }, 'Import the birthday list'));

    var vb = function (k, t) { return h('button', { class: 'chip', 'aria-pressed': view === k ? 'true' : 'false', onclick: function () { view = k; App.paint(); } }, t); };
    var views = (d.birthdays || []).length || (d.bdayvisits || []).length ? h('div', { class: 'chips' }, vb('visits', 'Visits'), vb('bdays', 'Birthdays'), vb('hist', 'Birthday history')) : null;
    if (view === 'bdays') return [App.header('Visits', 'Ward birthdays'), views].concat(birthdaysView(d));
    if (view === 'hist') return [App.header('Visits', 'Birthday visit history'), views].concat(historyView(d));
    return [
      App.header('Visits', App.DAYS[dow] + ' visits'),
      views,
      bdCard,
      h('div', { class: 'hd' }, h('h2', null, 'To schedule (' + todo.length + ')'), h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ Visit')),
      todo.length ? h('div', { class: 'rows' }, todo.map(row)) : h('p', { class: 'empty' }, 'Add families you want to visit. Give them a date when you\'re ready.'),
      dates.map(function (date) {
        var list = dated.filter(function (v) { return v.date === date; }).sort(App.by('time'));
        return [h('div', { class: 'grp' }, App.fmt(date) + (nights.indexOf(date) >= 0 ? ' · Visit night' : '')),
          h('div', { class: 'rows' }, list.map(row),
            h('button', { class: 'row', onclick: function () { edit({ date: date, time: s.visitTime || '19:00', length: '30', status: 'Planned' }); } }, h('div', { class: 'rt' }, h('small', null, '+ Add visit for ' + App.fmt(date)))))];
      }),
      past.length ? h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showDone = !showDone; App.paint(); } }, showDone ? 'Hide past visits' : 'Past & done visits (' + past.length + ')') : null,
      showDone && past.length ? h('div', { class: 'rows' }, past.slice(0, 60).map(row)) : null,
      canceled.length ? h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showOff = !showOff; App.paint(); } }, showOff ? 'Hide canceled visits' : 'Canceled visits (' + canceled.length + ')') : null,
      showOff && canceled.length ? [h('div', { class: 'grp' }, 'Canceled'), h('div', { class: 'rows' }, canceled.slice(0, 60).map(function (v) {
        var r = row(v);
        r.appendChild(h('button', { class: 'btn sm', onclick: function (e) { e.stopPropagation(); edit({ family: v.family, visitors: v.visitors, purpose: v.purpose, location: v.location, status: 'Planned', length: v.length || '30', time: v.time || s.visitTime || '19:00' }); } }, 'Plan again'));
        return r;
      }))] : null,
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, (s.calendar === 'off' ? 'Calendar sync is off (Settings).' : 'Visits with a date and time go on the bishopric Google Calendar.') + ' Visit night and time are in Settings.')
    ];
  });
})();
