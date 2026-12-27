/* Settings: bishopric roster, ward info, email and agenda templates, sign out. */
(function () {
  var h = App.h;
  var ROLES = ['Bishop', 'First Counselor', 'Second Counselor', 'Executive Secretary', 'Ward Clerk', 'Assistant Clerk', 'Other'];

  function editPerson(p) {
    App.form({
      title: p && p.id ? 'Bishopric member' : 'Add person', value: p || { role: 'Bishop' },
      fields: [
        { k: 'name', label: 'Name', required: true, ph: 'e.g. Bishop Smith' },
        { k: 'role', label: 'Role', type: 'select', options: ROLES },
        { k: 'email', label: 'Email', type: 'email', inputmode: 'email' },
        { k: 'phone', label: 'Phone', type: 'tel', inputmode: 'tel' }
      ],
      onSave: function (o) { App.save('people', o).then(function () { App.toast('Saved'); }); },
      onDelete: function () { App.remove('people', p.id); }
    });
  }

  function editSettings(s, title, fields) {
    App.form({
      title: title, value: s, fields: fields,
      onSave: function (o) {
        App.call('saveSettings', o).then(function (ns) { App.data().settings = ns; App.paint(); App.toast('Saved'); }).catch(function (e) { App.toast(e.message, true); });
      }
    });
  }

  var DAYOPTS = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return { v: String(i), t: App.DAYS[i] }; });
  var VARS = 'You can use {name}, {fullname}, {date}, {weekday}, {topic}, {minutes}, {notes}, {ward}, {meetingTime}, {address}.';

  App.start('', function (d) {
    var s = d.settings || {};
    var order = function (p) { var i = ROLES.indexOf(p.role); return i < 0 ? 99 : i; };
    var ppl = (d.people || []).slice().sort(function (a, b) { return order(a) - order(b); });
    var section = function (title, sub, onEdit) {
      return h('button', { class: 'row', onclick: onEdit }, h('div', { class: 'rt' }, h('b', null, title), h('small', null, sub)), h('i', { class: 'go' }, '›'));
    };
    return [
      App.header('Settings', 'Bishopric app'),
      h('div', { class: 'card' }, h('div', null, 'Signed in as ', h('b', null, App.me())),
        h('div', { class: 'chips' }, h('button', { class: 'btn', onclick: function () { App.load().then(function () { App.toast('Up to date'); }); } }, 'Refresh data'),
          h('button', { class: 'btn danger', onclick: App.signOut }, 'Sign out'))),

      (function () {
        var url = location.origin + '/';
        var msg = 'Here\u2019s the Grandview Ward app: ' + url + ' \u2014 sign in with your name and the passcode I give you. On your phone, use Share \u203a Add to Home Screen to keep it like an app.';
        return h('div', { class: 'card', style: 'display:grid;gap:8px' },
          h('b', null, 'Share the app'),
          h('a', { href: url, style: 'font-weight:600;word-break:break-all' }, url),
          h('div', { class: 'chips' },
            h('button', { class: 'btn sm primary', onclick: function () {
              if (navigator.share) navigator.share({ title: 'Grandview Ward app', text: msg, url: url }).catch(function () {});
              else if (navigator.clipboard) navigator.clipboard.writeText(msg).then(function () { App.toast('Link copied'); });
            } }, 'Share'),
            h('button', { class: 'btn sm', onclick: function () { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { App.toast('Link copied'); }, function () { prompt('Copy the link:', url); }); } }, 'Copy link'),
            h('a', { class: 'btn sm', href: 'sms:?&body=' + encodeURIComponent(msg) }, 'Text'),
            h('a', { class: 'btn sm', href: 'mailto:?subject=' + encodeURIComponent('Grandview Ward app') + '&body=' + encodeURIComponent(msg) }, 'Email')),
          h('small', { class: 'muted' }, 'The link alone doesn\u2019t let anyone in. Which passcode someone gets decides what they see:'),
          h('div', { class: 'kv', style: 'font-size:.85rem' },
            h('span', null, 'Bishopric & clerks'), h('b', null, 'App passcode: everything'),
            h('span', null, 'RS & EQ presidencies'), h('b', null, 'Activities passcode: activities, welfare, ward calendar, handbook' + (d.actPassSet ? '' : ' (not set yet)')),
            h('span', null, 'Young Men advisers'), h('b', null, 'Young Men passcode: Young Men page, ward calendar, handbook' + (d.ymPassSet ? '' : ' (not set yet)'))),
          h('small', { class: 'muted' }, 'Give passcodes in person or in a separate message, not with the link.'));
      })(),

      App.theme ? h('div', { class: 'hd' }, h('h2', null, 'Appearance')) : null,
      App.theme ? h('div', { class: 'card' },
        h('div', { class: 'chips' }, [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(function (t) {
          return h('button', { class: 'chip', 'aria-pressed': App.theme() === t[0] ? 'true' : 'false', onclick: function () { App.theme(t[0]); App.paint(); } }, t[1]);
        })),
        h('small', { class: 'muted' }, 'Auto matches your phone or computer. This only changes the app on this device.')) : null,

      h('div', { class: 'hd' }, h('h2', null, 'Bishopric & clerks'), h('button', { class: 'btn primary sm', onclick: function () { editPerson(); } }, '+ Add')),
      ppl.length ? h('div', { class: 'rows' }, ppl.map(function (p) {
        return h('button', { class: 'row', onclick: function () { editPerson(p); } }, h('div', { class: 'rt' }, h('b', null, p.name), h('small', null, [p.role, p.email, p.phone].filter(Boolean).join(' · '))), h('i', { class: 'go' }, '›'));
      })) : h('p', { class: 'empty' }, 'Add the bishop, counselors, executive secretary and clerks. Their names fill the "who" lists across the app.'),

      h('div', { class: 'hd' }, h('h2', null, 'Ward & automation')),
      h('div', { class: 'rows' },
        section('Ward info', [s.wardName, s.stakeName, s.meetingTime, s.meetingTimeNew && s.meetingTimeFrom ? s.meetingTimeNew + ' from ' + App.fmt(s.meetingTimeFrom) : ''].filter(Boolean).join(' · '), function () {
          editSettings(s, 'Ward info', [
            { k: 'wardName', label: 'Ward name' }, { k: 'stakeName', label: 'Stake' },
            { k: 'meetingTime', label: 'Sacrament meeting time', ph: '9:00 AM', half: true }, { k: 'address', label: 'Building address', half: true },
            { k: 'meetingTimeNew', label: 'New meeting time', ph: '12:00 PM', half: true }, { k: 'meetingTimeFrom', label: 'Starting', type: 'date', half: true, hint: 'Talk letters use the new time for Sundays from this date on.' }]);
        }),
        section('Automatic talk reminders', +s.reminderDays ? s.reminderDays + ' days before the talk, every morning at 8' : 'Off', function () {
          editSettings(s, 'Automatic talk reminders', [{ k: 'reminderDays', label: 'Days before the talk', type: 'select', options: [{ v: '0', t: 'Off' }, '2', '3', '4', '5', '6', '7', '10'], hint: 'Only speakers who were sent an invite get a reminder, and only once.' }]);
        }),
        section('Google Calendar sync', s.calendar === 'off' ? 'Off' : 'On — appointments, visits and Young Men go on the bishopric calendar', function () {
          editSettings(s, 'Google Calendar', [{ k: 'calendar', label: 'Add appointments, visits and Young Men activities to the bishopric Google Calendar', type: 'select', options: [{ v: 'on', t: 'On' }, { v: 'off', t: 'Off' }] }]);
        }),
        section('Bishop\'s appointment nights', App.DAYS[+(s.apptDay || 2)] + 's ' + App.fmtTime(s.apptStart || '19:30') + '–' + App.fmtTime(s.apptEnd || '21:00') + ' · ' + (s.apptLength || 15) + '-minute slots', function () {
          editSettings(s, 'Appointment nights', [
            { k: 'apptDay', label: 'Night', type: 'select', options: DAYOPTS },
            { k: 'apptStart', label: 'From', type: 'time', half: true }, { k: 'apptEnd', label: 'Until', type: 'time', half: true },
            { k: 'apptLength', label: 'Usual appointment length', type: 'select', options: ['10', '15', '20', '30'] }]);
        }),
        section('Visit night', App.DAYS[+(s.visitDay || 4)] + 's at ' + App.fmtTime(s.visitTime || '19:00'), function () {
          editSettings(s, 'Visit night', [
            { k: 'visitDay', label: 'Night', type: 'select', options: DAYOPTS },
            { k: 'visitTime', label: 'Usual start time', type: 'time' }]);
        }),
        section('Conducting rotation', (s.conductOrder || 'Not set') + (s.conductStart ? ' · starting ' + new Date(s.conductStart + '-15T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : ''), function () {
          editSettings(s, 'Conducting rotation', [
            { k: 'conductOrder', label: 'Who conducts, in order (one per month, separated by commas)', ph: 'Bishop Belloli, Brother Epling, Brother Ireland' },
            { k: 'conductStart', label: 'First person conducts in', type: 'month', hint: 'The list then repeats month by month. A name typed on a Sunday\'s program always wins for that Sunday.' }]);
        }),
        section('Speaker reminders to the bishopric', s.speakerAlerts === 'off' ? 'Off' : 'Mondays: emails whoever is over the month if a Sunday in the next ' + (s.speakerAlertWeeks || 3) + ' weeks has no speakers', function () {
          editSettings(s, 'Speaker reminders', [
            { k: 'speakerAlerts', label: 'Weekly email reminders', type: 'select', options: [{ v: 'on', t: 'On' }, { v: 'off', t: 'Off' }] },
            { k: 'speakerAlertWeeks', label: 'Look ahead', type: 'select', options: [{ v: '2', t: '2 weeks' }, { v: '3', t: '3 weeks' }, { v: '4', t: '4 weeks' }, { v: '5', t: '5 weeks' }], hint: 'Goes to the person over that month (Conducting rotation), at the email in Bishopric & clerks.' }]);
        }),
        section('Executive secretary', 'Prayer repeat warning: ' + (s.prayerMonths || 6) + ' months \u00b7 training email ' + (s.trainingEmail === 'off' ? 'off' : 'on the 1st of the month'), function () {
          editSettings(s, 'Executive secretary', [
            { k: 'firesideEmail', label: 'Email the bishop about the quarterly youth fireside', type: 'select', options: [{ v: 'on', t: 'On' }, { v: 'off', t: 'Off' }] },
            { k: 'baptismEmail', label: '8-year-old baptism reminders (ward clerk and bishop, 6 weeks before)', type: 'select', options: [{ v: 'on', t: 'On' }, { v: 'off', t: 'Off' }] },
            { k: 'bdayEmail', label: 'Birthday visit list email (roles)', ph: 'Bishop, First Counselor, Second Counselor, Executive Secretary', hint: 'Sent the day before visit night with the week\u2019s birthdays. Type off to stop it.' },
            { k: 'calOwner', label: 'Who keeps the ward calendar (role)', type: 'select', options: ['Ward Clerk', 'Assistant Clerk', 'Executive Secretary', 'Other'], hint: 'Enters events in the Church calendar to reserve the building; gets a Monday email for anything not reserved in the next 60 days.' },
            { k: 'finReview', label: 'Monthly financial statement review (names or roles, or \u201coff\u201d)', ph: 'Bishop, Second Counselor', hint: 'Emailed on the 1st of each month to review last month\u2019s statements in LCR.' },
            { k: 'tdStart', label: 'Tithing declaration from (MM-DD)', half: true, ph: '09-01' },
            { k: 'tdEnd', label: '…until (MM-DD)', half: true, ph: '12-15' },
            { k: 'tdEmail', label: 'Tithing declaration emails to the executive secretary', type: 'select', options: [{ v: 'on', t: 'On' }, { v: 'off', t: 'Off' }] },
            { k: 'halfYM', label: '6-month youth interviews: Young Men', type: 'select', options: ['First Counselor', 'Second Counselor', 'Bishop'] },
            { k: 'halfYW', label: '6-month youth interviews: Young Women', type: 'select', options: ['Second Counselor', 'First Counselor', 'Bishop'] },
            { k: 'youthInterviewEmail', label: 'Monthly email to the bishopric about youth interviews to book', type: 'select', options: [{ v: 'on', t: 'On' }, { v: 'off', t: 'Off' }] },
            { k: 'youthCouncilWeeks', label: 'Ward youth council meets on', type: 'select', options: [{ v: '2', t: '2nd Sunday' }, { v: '1', t: '1st Sunday' }, { v: '3', t: '3rd Sunday' }, { v: '4', t: '4th Sunday' }] },
            { k: 'councilWeeks', label: 'Ward council meets on', type: 'select', options: [{ v: '1,3', t: '1st and 3rd Sundays' }, { v: '2,4', t: '2nd and 4th Sundays' }, { v: '1,2,3,4,5', t: 'Every Sunday' }, { v: '1', t: '1st Sunday only' }] },
            { k: 'prayerMonths', label: 'Warn if someone prayed in sacrament meeting within', type: 'select', options: [{ v: '3', t: '3 months' }, { v: '6', t: '6 months' }, { v: '9', t: '9 months' }, { v: '12', t: '12 months' }] },
            { k: 'trainingEmail', label: 'Monthly Protecting Children and Youth email', type: 'select', options: [{ v: 'on', t: 'On (1st of the month)' }, { v: 'off', t: 'Off' }], hint: 'Goes to the ward clerk (role \u201cWard Clerk\u201d in Bishopric & clerks), on the 1st and the day before each ward council.' }]);
        }),
        section('Check speaker reminders now', 'See who would get one, and send if you want', function () {
          App.call('speakerAlerts', false).then(function (list) {
            var todo = list.filter(function (r) { return r.sundays.length; });
            App.sheet('Speaker reminders', todo.length ? h('div', { style: 'display:grid;gap:8px' }, todo.map(function (r) {
              return h('div', null, h('b', null, r.name || 'No one assigned'), ' ', h('span', { class: 'muted' }, r.email || '(no email \u2014 add it in Bishopric & clerks)'),
                h('div', { class: 'muted' }, 'No speakers yet: ' + r.sundays.map(function (x) { return App.fmt(x); }).join(', ')));
            })) : h('p', { style: 'margin:0' }, 'Every Sunday in the next ' + (s.speakerAlertWeeks || 3) + ' weeks has speakers (or is a fast Sunday). Nobody needs a reminder.'),
            function (close) {
              return [h('button', { class: 'btn', onclick: close }, 'Close'), todo.length ? h('button', { class: 'btn primary', onclick: function (e) {
                e.target.disabled = true;
                App.call('speakerAlerts', true).then(function (r) { close(); App.toast('Sent to ' + r.filter(function (x) { return x.sent; }).map(function (x) { return x.name; }).join(', ')); })
                  .catch(function (x) { e.target.disabled = false; App.toast(x.message, true); });
              } }, 'Send reminders now') : null];
            });
          }).catch(function (e) { App.toast(e.message, true); });
        }),
        section('Young Men activities', 'Tuesdays ' + App.fmtTime(s.ymTime || '19:00') + ' · ' + (s.ymLength || 60) + ' min' + (s.ymLocation ? ' · ' + s.ymLocation : ''), function () {
          editSettings(s, 'Young Men activities', [
            { k: 'ymTime', label: 'Start time', type: 'time', half: true },
            { k: 'ymLength', label: 'Minutes', type: 'select', options: ['45', '60', '75', '90', '120'], half: true },
            { k: 'ymLocation', label: 'Usual place' },
            { k: 'ymTeachDay', label: 'Teaching day', type: 'select', options: [{ v: '0', t: 'Sunday' }, { v: '2', t: 'Tuesday' }, { v: '3', t: 'Wednesday' }], half: true },
            { k: 'ymTeachRemind', label: 'Remind teacher (days before)', type: 'select', options: ['0', '1', '2', '3', '5', '7'], half: true, hint: '0 turns the teaching reminder off.' }]);
        }),
        section('Ward activities sign-in', d.actPassSet ? 'On: RS and EQ presidents sign in with the activities passcode' : 'Not set: only the bishopric can add activities', function () {
          App.form({
            title: 'Activities passcode', value: {},
            fields: [{ k: 'code', label: 'New activities passcode', ph: d.actPassSet ? 'Leave blank to turn it off' : 'At least 6 characters',
              hint: 'Give this to the Relief Society and Elders Quorum presidencies. It opens Ward Activities, Welfare, the yearly ward calendar (to look at) and the handbook: they can\'t see callings, talks, appointments or anything else. Change it any time to lock out an old one.' }],
            saveText: 'Save passcode',
            onSave: function (o) {
              App.call('setActivityPasscode', o.code).then(function (on) { App.data().actPassSet = on; App.paint(); App.toast(on ? 'Activities passcode saved' : 'Activities sign-in turned off'); })
                .catch(function (e) { App.toast(e.message, true); });
            }
          });
        }),
        section('Young Men advisers sign-in', d.ymPassSet ? 'On: advisers sign in with the Young Men passcode' : 'Not set: only the bishopric can open the Young Men page', function () {
          App.form({
            title: 'Young Men passcode', value: {},
            fields: [{ k: 'code', label: 'New Young Men passcode', ph: d.ymPassSet ? 'Leave blank to turn it off' : 'At least 6 characters',
              hint: 'For Young Men advisers. It opens only the Young Men page (teaching rotation, leaders, activities), the yearly ward calendar to look at, and the handbook. They see the young men\u2019s names and contact info, not the bishopric\u2019s notes, callings, interviews, birthdays or anything else. Change it any time to lock out an old one.' }],
            saveText: 'Save passcode',
            onSave: function (o) {
              App.call('setRolePasscode', 'youngmen', o.code).then(function (on) { App.data().ymPassSet = on; App.paint(); App.toast(on ? 'Young Men passcode saved' : 'Young Men sign-in turned off'); })
                .catch(function (e) { App.toast(e.message, true); });
            }
          });
        }),
        section('Ward activities calendar', d.actCal ? d.actCal.name + ' (separate from the bishopric calendar)' : 'Tap to make it', function () {
          App.call('activityCalendar').then(function (c) {
            App.data().actCal = c; App.paint();
            App.sheet('Ward activities calendar', h('div', { style: 'display:grid;gap:10px' },
              h('p', { style: 'margin:0' }, 'Activities go on the "' + c.name + '" Google Calendar in the bishopric account, not on the bishopric calendar.'),
              h('p', { class: 'muted', style: 'margin:0;font-size:.88rem' }, 'To let others see it: open Google Calendar as ifgrandviewbishopric@gmail.com, then Settings › ' + c.name + ' › Share with specific people (or Make available to public). Then send them the link below.'),
              h('div', { class: 'field' }, h('label', null, 'Calendar ID'), h('input', { class: 'in', readonly: true, value: c.id, onclick: function (e) { e.target.select(); } }))),
              function (close) { return [h('a', { class: 'btn', href: c.addLink, target: '_blank', rel: 'noopener' }, 'Add-to-calendar link'), h('button', { class: 'btn primary', onclick: close }, 'Done')]; });
          }).catch(function (e) { App.toast(e.message, true); });
        })),

      h('div', { class: 'hd' }, h('h2', null, 'Templates')),
      h('div', { class: 'rows' },
        section('Talk assignment letter', s.letterSubject, function () {
          editSettings(s, 'Talk assignment letter', [{ k: 'letterSubject', label: 'Email subject' },
            { k: 'letterBody', label: 'Letter', type: 'textarea', rows: 18,
              hint: 'Fills in {fullname}, {name}, {date}, {time}, {topic}, {length}, {notes}, {endFrom}, {endBy}, {ward}. Put {speakers} on its own line for the list of speakers that day. A line starting with # is the title, ## a heading, * a bullet, > a quote; **words** are bold.' }]);
        }),
        section('Talk reminder email', s.reminderSubject, function () {
          editSettings(s, 'Talk reminder email', [{ k: 'reminderSubject', label: 'Subject' }, { k: 'reminderBody', label: 'Message', type: 'textarea', rows: 12, hint: VARS }]);
        }),
        section('Agenda templates', 'Bishopric, ward council, youth council', function () {
          editSettings(s, 'Agenda templates', [
            { k: 'agendaBishopric', label: 'Bishopric meeting', type: 'textarea', rows: 8 },
            { k: 'agendaWardCouncil', label: 'Ward council', type: 'textarea', rows: 8 },
            { k: 'agendaYouthCouncil', label: 'Youth council', type: 'textarea', rows: 6 }]);
        }),
        section('Send a test email', 'Sends one to the bishopric Gmail to check it works', function () {
          App.call('testEmail').then(function (to) { App.toast('Test email sent to ' + to); }).catch(function (e) { App.toast(e.message, true); });
        })),

      h('div', { class: 'card' }, h('b', null, 'How this app works'),
        h('div', { class: 'muted', style: 'font-size:.9rem' },
          'Everything is saved in the "Grandview Ward App" Google Sheet in the bishopric Google Drive (ifgrandviewbishopric@gmail.com). Emails go out from that Gmail, and interviews land on its Google Calendar. ' +
          'Please keep confidential matters (worthiness, counseling, financial details) out of the app — schedule here, counsel in person, record in LCR.'))
    ];
  });
})();
