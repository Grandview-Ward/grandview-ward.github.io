/* Welfare: who the ward is helping. Locked with a separate welfare password known only to the bishop and the
   Relief Society and Elders Quorum presidents. Everything is encrypted on the phone before it is saved, so the
   Google Sheet (and anyone with the app passcode) only ever holds unreadable text. The password is never saved
   anywhere; if it's lost, the entries can't be recovered. */
(function () {
  var h = App.h;
  var KEY_ID = 'key', CHECK = 'grandview-welfare-ok';
  var key = null, rows = null, busy = false, showClosed = false, q = '';
  var HELP = ['Fast offering', 'Bishop’s storehouse order', 'Rent or housing', 'Utilities', 'Food', 'Self-reliance / employment', 'Ministering follow-up', 'Other'];
  var STATUS = ['Open', 'Approved', 'Given', 'Follow up', 'Closed'];

  /* ---------- crypto (Web Crypto: PBKDF2 + AES-GCM) ---------- */
  var enc = new TextEncoder(), dec = new TextDecoder();
  function b64(u8) { var s = ''; u8 = new Uint8Array(u8); for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
  function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function derive(pass, salt) {
    return crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function seal(k, text) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, enc.encode(text)).then(function (ct) { return JSON.stringify({ iv: b64(iv), ct: b64(ct) }); });
  }
  function open(k, blob) {
    var o = JSON.parse(blob);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, k, unb64(o.ct)).then(function (pt) { return dec.decode(pt); });
  }

  function keyRow(d) { return (d.welfare || []).filter(function (r) { return r.id === KEY_ID; })[0]; }
  function entries(d) { return (d.welfare || []).filter(function (r) { return r.id !== KEY_ID && r.blob; }); }

  /* Unlocks (or, the first time, sets) the welfare password. */
  function unlock(d, pass) {
    var kr = keyRow(d);
    busy = true; App.paint();
    var p;
    if (!kr) {
      var salt = crypto.getRandomValues(new Uint8Array(16));
      p = derive(pass, salt).then(function (k) {
        return seal(k, CHECK).then(function (chk) {
          return App.save('welfare', { id: KEY_ID, blob: JSON.stringify({ v: 1, salt: b64(salt), check: chk }) }).then(function () { return k; });
        });
      });
    } else {
      var info = JSON.parse(kr.blob);
      p = derive(pass, unb64(info.salt)).then(function (k) {
        return open(k, info.check).then(function (t) { if (t !== CHECK) throw 0; return k; }, function () { throw new Error('That isn’t the welfare password.'); });
      });
    }
    return p.then(function (k) { key = k; rows = null; return decryptAll(d); })
      .catch(function (e) { App.toast(e.message || 'Could not unlock', true); })
      .then(function () { busy = false; App.paint(); });
  }

  function decryptAll(d) {
    var list = entries(d);
    return Promise.all(list.map(function (r) {
      return open(key, r.blob).then(function (t) { var o = JSON.parse(t); o.id = r.id; o._by = r.by; o._updated = r.updated; return o; }, function () { return { id: r.id, household: '(could not read this entry)', _bad: true }; });
    })).then(function (out) { rows = out; App.paint(); });
  }

  function saveEntry(o) {
    var id = o.id; var body = Object.assign({}, o); delete body.id; Object.keys(body).forEach(function (k) { if (k.charAt(0) === '_') delete body[k]; });
    return seal(key, JSON.stringify(body)).then(function (blob) {
      return App.save('welfare', id ? { id: id, blob: blob } : { blob: blob });
    }).then(function (saved) { return decryptAll(App.data()).then(function () { App.toast('Saved (locked)'); return saved; }); });
  }

  function edit(e) {
    e = e || { date: App.today(), status: 'Open', lead: '' };
    App.form({
      title: e.id ? 'Welfare' : 'Add welfare entry', value: e,
      fields: [
        { k: 'household', label: 'Household or person', required: true },
        { k: 'help', label: 'Kind of help', type: 'select', options: [{ v: '', t: 'Choose…' }].concat(HELP), half: true },
        { k: 'status', label: 'Status', type: 'select', options: STATUS, half: true },
        { k: 'date', label: 'Date', type: 'date', half: true },
        { k: 'amount', label: 'Amount (if any)', half: true, inputmode: 'decimal' },
        { k: 'lead', label: 'Who’s helping', type: 'select', options: ['', 'Bishop', 'Relief Society', 'Elders Quorum'], half: true },
        { k: 'follow', label: 'Follow up by', type: 'date', half: true },
        { k: 'notes', label: 'Notes', type: 'textarea', rows: 4, hint: 'Keep it to what the three of you need to coordinate.' }
      ],
      onSave: function (o) { o.id = e.id; saveEntry(o); },
      onDelete: e.id ? function () { App.remove('welfare', e.id); rows = (rows || []).filter(function (r) { return r.id !== e.id; }); } : null
    });
  }

  function changePassword(d) {
    App.form({
      title: 'Change welfare password', value: {},
      fields: [{ k: 'p1', label: 'New password', type: 'password', required: true }, { k: 'p2', label: 'Type it again', type: 'password', required: true }],
      onSave: function (o) {
        if (o.p1 !== o.p2) { App.toast('The two passwords don’t match', true); return; }
        if (o.p1.length < 8) { App.toast('Use at least 8 characters', true); return; }
        var salt = crypto.getRandomValues(new Uint8Array(16)), list = (rows || []).filter(function (r) { return !r._bad; });
        App.toast('Re-locking everything…');
        derive(o.p1, salt).then(function (k) {
          return Promise.all(list.map(function (r) {
            var body = Object.assign({}, r); delete body.id; Object.keys(body).forEach(function (x) { if (x.charAt(0) === '_') delete body[x]; });
            return seal(k, JSON.stringify(body)).then(function (blob) { return { id: r.id, blob: blob }; });
          })).then(function (sealed) {
            return seal(k, CHECK).then(function (chk) {
              // the key row last, so a failure part way leaves the old password working for what wasn't redone
              return sealed.reduce(function (p, s) { return p.then(function () { return App.save('welfare', s); }); }, Promise.resolve())
                .then(function () { return App.save('welfare', { id: KEY_ID, blob: JSON.stringify({ v: 1, salt: b64(salt), check: chk }) }); })
                .then(function () { key = k; App.toast('Password changed. Tell the others the new one in person.'); return decryptAll(App.data()); });
            });
          });
        }).catch(function (x) { App.toast('Could not change it: ' + (x && x.message || x), true); });
      }
    });
  }

  function lockScreen(d) {
    var first = !keyRow(d);
    var pass = h('input', { class: 'in', type: 'password', autocomplete: 'off', placeholder: first ? 'Choose a welfare password' : 'Welfare password' });
    var pass2 = first ? h('input', { class: 'in', type: 'password', autocomplete: 'off', placeholder: 'Type it again' }) : null;
    var go = function () {
      if (first) {
        if (pass.value.length < 8) { App.toast('Use at least 8 characters', true); return; }
        if (pass.value !== pass2.value) { App.toast('The two passwords don’t match', true); return; }
      }
      if (pass.value) unlock(d, pass.value);
    };
    pass.onkeydown = function (ev) { if (ev.key === 'Enter') go(); };
    return h('div', { class: 'card', style: 'display:grid;gap:12px' },
      h('div', { style: 'display:flex;gap:10px;align-items:center' }, h('div', { class: 'ico', html: App.svg('welfare'), style: 'width:30px;height:30px' }), h('b', null, first ? 'Set up the welfare password' : 'Locked')),
      h('p', { class: 'muted', style: 'margin:0;font-size:.9rem' }, first
        ? 'Pick a password to share in person with the Relief Society and Elders Quorum presidents only. Entries are scrambled on the phone before they’re saved, so nobody else with the app passcode can read them. It is never stored anywhere, so if it’s forgotten the entries can’t be recovered.'
        : 'For the bishop and the Relief Society and Elders Quorum presidents. Enter the welfare password.'),
      pass, pass2,
      h('button', { class: 'btn primary', disabled: busy, onclick: go }, busy ? 'Unlocking…' : first ? 'Set password' : 'Unlock'));
  }

  function list(d) {
    if (!rows) return [h('p', { class: 'empty' }, 'Unlocking…')];
    var t = q.toLowerCase();
    var shown = rows.filter(function (r) { return !t || JSON.stringify(r).toLowerCase().indexOf(t) >= 0; });
    var open = shown.filter(function (r) { return r.status !== 'Closed'; }).sort(function (a, b) { return (a.follow || a.date || '').localeCompare(b.follow || b.date || ''); });
    var closed = shown.filter(function (r) { return r.status === 'Closed'; }).sort(App.by('date', true));
    var row = function (r) {
      var due = r.follow && r.status !== 'Closed' ? App.daysUntil(r.follow) : null;
      return h('button', { class: 'row', onclick: function () { if (!r._bad) edit(r); } },
        h('div', { class: 'rt' }, h('b', null, r.household), h('small', null, [r.help, r.amount && ('$' + String(r.amount).replace(/^\$/, '')), r.lead, r.date && App.fmt(r.date)].filter(Boolean).join(' · ')),
          r.notes ? h('small', { class: 'muted' }, r.notes.length > 90 ? r.notes.slice(0, 90) + '…' : r.notes) : null),
        due !== null ? h('span', { class: 'pill ' + (due < 0 ? 'bad' : due <= 7 ? 'warn' : '') }, due < 0 ? 'Follow up overdue' : 'Follow up ' + App.fmt(r.follow).replace(/^\w+, /, '')) : h('span', { class: 'pill' + (r.status === 'Closed' ? '' : ' good') }, r.status || 'Open'));
    };
    var search = h('input', { class: 'in', type: 'search', placeholder: 'Search', value: q });
    search.oninput = function () { q = search.value; App.paint(); setTimeout(function () { var s = document.querySelector('input[type=search]'); if (s) { s.focus(); s.setSelectionRange(q.length, q.length); } }, 0); };
    return [
      h('div', { class: 'hd' }, h('h2', null, 'Open (' + open.length + ')'), h('button', { class: 'btn primary', onclick: function () { edit(); } }, '+ Add')),
      rows.length > 6 ? search : null,
      open.length ? h('div', { class: 'rows' }, open.map(row)) : h('p', { class: 'empty' }, 'Nothing open.'),
      closed.length ? h('button', { class: 'btn', style: 'justify-self:center', onclick: function () { showClosed = !showClosed; App.paint(); } }, showClosed ? 'Hide closed' : 'Closed (' + closed.length + ')') : null,
      showClosed && closed.length ? h('div', { class: 'rows' }, closed.map(row)) : null,
      h('div', { class: 'chips', style: 'justify-content:center' },
        h('button', { class: 'btn sm', onclick: function () { key = null; rows = null; App.paint(); } }, 'Lock now'),
        h('button', { class: 'btn sm', onclick: function () { changePassword(d); } }, 'Change password'))
    ];
  }

  var lastSeen = '', showHelp = false;
  App.start('welfare', function (d) {
    var limited = d.role === 'activities';
    // new data from another person: decrypt again
    var sig = entries(d).map(function (r) { return r.id + r.updated; }).join('|');
    if (key && rows && sig !== lastSeen) { lastSeen = sig; decryptAll(d); }
    lastSeen = sig;
    var out = [App.header('Welfare', 'Bishop · Relief Society · Elders Quorum', limited ? { back: false } : null)];
    if (limited) out.push(h('a', { class: 'btn sm', style: 'justify-self:start', href: '../activities/' }, '‹ Ward activities'));
    if (App.resources) { // general information, so it doesn't need the welfare password
      var chip = function (on, t) { return h('button', { class: 'chip', 'aria-pressed': showHelp === on ? 'true' : 'false', onclick: function () { showHelp = on; App.paint(); } }, t); };
      out.push(h('div', { class: 'chips noprint' }, chip(false, 'Who we\u2019re helping'), chip(true, 'Community resources')));
      if (showHelp) return out.concat(App.resources());
    }
    if (!window.crypto || !crypto.subtle) out.push(h('p', { class: 'empty' }, 'This browser can’t lock entries. Open the app in Safari or Chrome.'));
    else if (!key) out.push(lockScreen(d));
    else out = out.concat(list(d));
    out.push(h('p', { class: 'muted', style: 'font-size:.8rem;margin:0' }, 'Locks again when you close or reload this page. Only scrambled text is saved; without the welfare password nobody can read it.'));
    return out;
  });
})();
