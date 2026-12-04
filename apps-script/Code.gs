/**
 * Grandview Ward Bishopric App: backend (Google Apps Script)
 *
 * Runs as ifgrandviewbishopric@gmail.com. Keeps everything in this Google Sheet
 * (one tab per tool), sends talk invites and reminders from that Gmail, and puts
 * interviews on that account's Google Calendar.
 *
 * Setup (once): see SETUP.md. In short: paste this file into Extensions > Apps Script
 * of a new Google Sheet, set the Script Property PASSCODE, run setup(), then
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * After code changes: Deploy > Manage deployments > Edit > Version: New version
 * (keeps the same URL).
 */

var TABLES = {
  callings:   ['id', 'kind', 'person', 'calling', 'org', 'status', 'assigned', 'sustainDate', 'notes', 'updated', 'by'],
  topics:     ['id', 'date', 'topic', 'notes', 'updated', 'by'],
  talks:      ['id', 'date', 'speaker', 'email', 'topic', 'minutes', 'order', 'notes', 'sentAt', 'remindedAt', 'updated', 'by'],
  sundays:    ['id', 'date', 'presiding', 'conducting', 'organist', 'chorister', 'invocation', 'benediction', 'openingHymn', 'sacramentHymn', 'intermediate', 'closingHymn', 'fast', 'announcements', 'notes', 'updated', 'by'],
  interviews: ['id', 'date', 'time', 'length', 'interviewer', 'person', 'type', 'location', 'status', 'notes', 'eventId', 'updated', 'by'],
  meetings:   ['id', 'date', 'type', 'items', 'notes', 'updated', 'by'],
  actions:    ['id', 'task', 'owner', 'due', 'done', 'meetingId', 'updated', 'by'],
  people:     ['id', 'name', 'role', 'email', 'phone', 'updated', 'by']
};

var DEFAULT_SETTINGS = {
  wardName: 'Grandview Ward',
  stakeName: 'Idaho Falls West Stake',
  meetingTime: '9:00 AM',
  address: '',
  reminderDays: '5',
  calendar: 'on',
  inviteSubject: 'Sacrament meeting talk on {date}',
  inviteBody:
    'Dear {name},\n\n' +
    'Thank you for accepting the invitation to speak in sacrament meeting on {date} at {meetingTime}.\n\n' +
    'Topic: {topic}\n' +
    'Length: about {minutes} minutes\n' +
    '{notes}\n\n' +
    'Please let us know if you have any questions. We are grateful for you!\n\n' +
    'The {ward} Bishopric',
  reminderSubject: 'Reminder: your sacrament meeting talk this {weekday}',
  reminderBody:
    'Dear {name},\n\n' +
    'Just a friendly reminder that you are speaking in sacrament meeting on {date} at {meetingTime}.\n\n' +
    'Topic: {topic}\n' +
    'Length: about {minutes} minutes\n' +
    '{notes}\n\n' +
    'Please sit on the stand a few minutes before the meeting starts. Thank you!\n\n' +
    'The {ward} Bishopric',
  agendaBishopric: 'Opening prayer\nSpiritual thought\nCalendar review\nCallings and releases\nSacrament meeting planning (speakers, prayers, music)\nInterviews to schedule\nMembers in need\nAction items review\nClosing prayer',
  agendaWardCouncil: 'Opening prayer\nSpiritual thought\nCalendar review\nMembers and families to help\nMissionary work\nTemple and family history\nYouth\nAction items review\nClosing prayer',
  agendaYouthCouncil: 'Opening prayer\nSpiritual thought\nUpcoming activities\nYouth who need support\nAction items review\nClosing prayer'
};

/* ------------------------------------------------------------------ entry points */

function doGet() {
  return json_({ ok: true, data: 'Grandview Ward app backend is running.' });
}

function doPost(e) {
  var req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { return json_({ ok: false, error: 'Bad request' }); }
  try {
    var who = checkAuth_(req);
    var fn = API[req.fn];
    if (!fn) return json_({ ok: false, error: 'Unknown action: ' + req.fn });
    var data = fn.apply(null, [who].concat(req.args || []));
    return json_({ ok: true, data: data });
  } catch (err) {
    var msg = String(err && err.message || err);
    return json_({ ok: false, error: msg.replace(/^AUTH:/, ''), code: msg.indexOf('AUTH:') === 0 ? 'auth' : '' });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ sign-in */

function checkAuth_(req) {
  var props = PropertiesService.getScriptProperties();
  var pass = props.getProperty('PASSCODE');
  if (!pass) throw new Error('AUTH:The app isn\'t set up yet: add a PASSCODE in Apps Script > Project Settings > Script Properties.');
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('fails') || 0);
  if (fails >= 10) throw new Error('AUTH:Too many wrong passcodes. Wait 10 minutes and try again.');
  if (String(req.pass || '') !== pass) {
    cache.put('fails', String(fails + 1), 600);
    throw new Error('AUTH:Wrong passcode.');
  }
  var user = String(req.user || '').trim().slice(0, 60);
  if (!user) throw new Error('AUTH:Enter your name.');
  return user;
}

/* ------------------------------------------------------------------ API */

var API = {
  /** Everything the app needs in one call (the data is small). */
  all: function (who) {
    var out = { settings: getSettings_(), me: who, today: today_() };
    Object.keys(TABLES).forEach(function (t) { out[t] = rows_(t); });
    return out;
  },

  save: function (who, kind, obj) {
    if (!TABLES[kind]) throw new Error('Unknown list: ' + kind);
    obj = clean_(kind, obj || {});
    obj.updated = new Date().toISOString();
    obj.by = who;
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      if (kind === 'interviews') obj = syncCalendar_(obj);
      if (kind === 'sundays') obj.id = obj.date;
      if (!obj.id) obj.id = Utilities.getUuid().slice(0, 8);
      upsert_(kind, obj);
    } finally { lock.releaseLock(); }
    return obj;
  },

  remove: function (who, kind, id) {
    if (!TABLES[kind]) throw new Error('Unknown list: ' + kind);
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      if (kind === 'interviews') {
        var it = rows_('interviews').filter(function (r) { return r.id === id; })[0];
        if (it && it.eventId) deleteEvent_(it.eventId);
      }
      if (kind === 'meetings') { // its action items stay, unlinked
        rows_('actions').filter(function (a) { return a.meetingId === id; }).forEach(function (a) { a.meetingId = ''; upsert_('actions', a); });
      }
      del_(kind, id);
    } finally { lock.releaseLock(); }
    return id;
  },

  saveSettings: function (who, obj) {
    var sh = sheet_('settings', ['key', 'value']);
    var cur = getSettings_();
    Object.keys(DEFAULT_SETTINGS).forEach(function (k) { if (obj && obj[k] !== undefined) cur[k] = String(obj[k]); });
    var vals = Object.keys(cur).map(function (k) { return [k, cur[k]]; });
    sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 2).clearContent();
    sh.getRange(2, 1, vals.length, 2).setNumberFormat('@').setValues(vals);
    return cur;
  },

  /** Adds talk topics in bulk. Each line: "2027-01-03 | Topic | notes" or just "Topic". */
  importTopics: function (who, text) {
    var added = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      line = line.trim(); if (!line) return;
      var parts = line.split('|').map(function (s) { return s.trim(); });
      var date = '', topic = '', notes = '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(parts[0])) { date = parts[0]; topic = parts[1] || ''; notes = parts.slice(2).join(' | '); }
      else { topic = parts[0]; notes = parts.slice(1).join(' | '); }
      if (!topic) return;
      added.push(API.save(who, 'topics', { date: date, topic: topic, notes: notes }));
    });
    return added;
  },

  /** Builds the email a speaker would get, so the app can show it before sending. */
  previewTalk: function (who, id, which) {
    var t = findTalk_(id);
    return buildTalkEmail_(t, which === 'reminder' ? 'reminder' : 'invite');
  },

  /** Sends a talk invite or reminder from the bishopric Gmail. */
  sendTalk: function (who, id, which) {
    which = which === 'reminder' ? 'reminder' : 'invite';
    var t = findTalk_(id);
    var m = buildTalkEmail_(t, which);
    if (!m.to) throw new Error('Add an email address for ' + (t.speaker || 'this speaker') + ' first.');
    GmailApp.sendEmail(m.to, m.subject, m.body, { name: m.fromName });
    if (which === 'invite') t.sentAt = new Date().toISOString(); else t.remindedAt = new Date().toISOString();
    t.updated = new Date().toISOString(); t.by = who;
    upsert_('talks', t);
    return t;
  },

  testEmail: function (who) {
    var me = Session.getEffectiveUser().getEmail();
    GmailApp.sendEmail(me, 'Ward app test email', 'This is a test from the ' + getSettings_().wardName + ' bishopric app, sent by ' + who + '.');
    return me;
  }
};

/* ------------------------------------------------------------------ talks email */

function findTalk_(id) {
  var t = rows_('talks').filter(function (r) { return r.id === id; })[0];
  if (!t) throw new Error('That talk assignment was not found. Refresh and try again.');
  return t;
}

function buildTalkEmail_(t, which) {
  var s = getSettings_();
  var d = parseDate_(t.date);
  var vars = {
    name: (t.speaker || '').split(/\s+/)[0] || 'friend',
    fullname: t.speaker || '',
    date: d ? Utilities.formatDate(d, tz_(), 'EEEE, MMMM d, yyyy') : t.date,
    weekday: d ? Utilities.formatDate(d, tz_(), 'EEEE') : 'Sunday',
    topic: t.topic || 'any gospel topic you feel inspired to share',
    minutes: t.minutes || '10',
    notes: t.notes ? 'Notes: ' + t.notes : '',
    ward: s.wardName,
    meetingTime: s.meetingTime,
    address: s.address
  };
  var fill = function (tpl) {
    return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; })
      .replace(/\n{3,}/g, '\n\n');
  };
  return {
    to: String(t.email || '').trim(),
    subject: fill(which === 'reminder' ? s.reminderSubject : s.inviteSubject),
    body: fill(which === 'reminder' ? s.reminderBody : s.inviteBody),
    fromName: s.wardName + ' Bishopric'
  };
}

/** Runs every morning (setup() adds the trigger): sends reminders to speakers whose talk is close. */
function dailyReminders() {
  var s = getSettings_();
  var days = Number(s.reminderDays || 0);
  if (!days) return;
  var now = parseDate_(today_());
  rows_('talks').forEach(function (t) {
    if (!t.email || !t.sentAt || t.remindedAt) return;
    var d = parseDate_(t.date); if (!d) return;
    var left = Math.round((d - now) / 864e5);
    if (left >= 0 && left <= days) {
      try {
        var m = buildTalkEmail_(t, 'reminder');
        GmailApp.sendEmail(m.to, m.subject, m.body, { name: m.fromName });
        t.remindedAt = new Date().toISOString(); t.by = 'Automatic reminder';
        upsert_('talks', t);
      } catch (err) { console.error('Reminder failed for ' + t.speaker + ': ' + err); }
    }
  });
}

/* ------------------------------------------------------------------ calendar */

function syncCalendar_(it) {
  if (getSettings_().calendar === 'off') return it;
  var old = it.id ? rows_('interviews').filter(function (r) { return r.id === it.id; })[0] : null;
  it.eventId = (old && old.eventId) || it.eventId || '';
  var canceled = /cancel/i.test(it.status || '');
  var start = when_(it.date, it.time);
  if (canceled || !start) {
    if (it.eventId) { deleteEvent_(it.eventId); it.eventId = ''; }
    return it;
  }
  var end = new Date(start.getTime() + (Number(it.length) || 15) * 60000);
  var title = (it.type ? it.type + ': ' : 'Interview: ') + (it.person || '') + (it.interviewer ? ' (' + it.interviewer + ')' : '');
  var opts = { location: it.location || '', description: 'Scheduled in the ward bishopric app.' };
  try {
    var cal = CalendarApp.getDefaultCalendar();
    var ev = it.eventId ? cal.getEventById(it.eventId) : null;
    if (ev) { ev.setTitle(title); ev.setTime(start, end); ev.setLocation(opts.location); }
    else { ev = cal.createEvent(title, start, end, opts); it.eventId = ev.getId(); }
  } catch (err) { console.error('Calendar: ' + err); }
  return it;
}

function deleteEvent_(eventId) {
  try { var ev = CalendarApp.getDefaultCalendar().getEventById(eventId); if (ev) ev.deleteEvent(); }
  catch (err) { console.error('Calendar delete: ' + err); }
}

/* ------------------------------------------------------------------ sheet helpers */

var SHEET_ID = '1xIW1sfUvPhbp0FEY3lYjm6ni8kavyMKCOMmhLHFIY-c'; // the "Grandview Ward App" sheet in the bishopric Drive
function ss_() { return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SHEET_ID); }
function tz_() { return ss_().getSpreadsheetTimeZone() || Session.getScriptTimeZone() || 'America/Denver'; }
function today_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }

function sheet_(name, headers) {
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), headers.length).setNumberFormat('@'); // keep dates/times as typed
  } else {
    var have = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0];
    headers.forEach(function (h) { // add any new columns at the end
      if (have.indexOf(h) < 0) { var c = sh.getLastColumn() + 1; sh.getRange(1, c).setValue(h).setFontWeight('bold'); sh.getRange(1, c, sh.getMaxRows(), 1).setNumberFormat('@'); }
    });
  }
  return sh;
}

function cell_(v) {
  if (v instanceof Date) {
    if (v.getFullYear() < 1901) return Utilities.formatDate(v, tz_(), 'h:mm a');
    return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  }
  return v === null || v === undefined ? '' : String(v);
}

function rows_(name) {
  var sh = sheet_(name, TABLES[name]);
  var vals = sh.getDataRange().getValues();
  var head = vals.shift() || [];
  return vals.filter(function (r) { return r[0] !== ''; }).map(function (r) {
    var o = {}; head.forEach(function (h, i) { if (h) o[h] = cell_(r[i]); }); return o;
  });
}

function upsert_(name, obj) {
  var sh = sheet_(name, TABLES[name]);
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  var at = ids.indexOf(String(obj.id));
  var row = at >= 0 ? at + 2 : sh.getLastRow() + 1;
  var vals = head.map(function (h) { return obj[h] === undefined ? '' : String(obj[h]); });
  sh.getRange(row, 1, 1, head.length).setNumberFormat('@').setValues([vals]);
}

function del_(name, id) {
  var sh = sheet_(name, TABLES[name]);
  if (sh.getLastRow() < 2) return;
  var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); });
  var at = ids.indexOf(String(id));
  if (at >= 0) sh.deleteRow(at + 2);
}

function clean_(kind, obj) {
  var o = {};
  TABLES[kind].forEach(function (k) { if (obj[k] !== undefined && obj[k] !== null) o[k] = String(obj[k]).slice(0, 5000); });
  return o;
}

function getSettings_() {
  var sh = sheet_('settings', ['key', 'value']);
  var s = {}; Object.keys(DEFAULT_SETTINGS).forEach(function (k) { s[k] = DEFAULT_SETTINGS[k]; });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { if (r[0]) s[r[0]] = cell_(r[1]); });
  return s;
}

function parseDate_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function when_(date, time) {
  var d = parseDate_(date); if (!d) return null;
  var m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(String(time || '').trim());
  if (!m) return null;
  var h = Number(m[1]) % 12 + (m[3] && /pm/i.test(m[3]) ? 12 : 0);
  if (!m[3]) h = Number(m[1]); // 24-hour time from the app's time picker
  d.setHours(h, Number(m[2]), 0, 0);
  return d;
}

/* ------------------------------------------------------------------ one-time setup */

/** Run once from the editor: makes the tabs, saves default settings, adds the daily reminder trigger,
 *  and asks for permission to use this account's Gmail, Calendar and Sheet. */
function setup() {
  Object.keys(TABLES).forEach(function (t) { sheet_(t, TABLES[t]); });
  API.saveSettings('setup', {});
  var first = ss_().getSheetByName('Sheet1'); if (first && ss_().getSheets().length > 1 && first.getLastRow() === 0) ss_().deleteSheet(first);
  ScriptApp.getProjectTriggers().forEach(function (tr) { if (tr.getHandlerFunction() === 'dailyReminders') ScriptApp.deleteTrigger(tr); });
  ScriptApp.newTrigger('dailyReminders').timeBased().everyDays(1).atHour(8).create();
  CalendarApp.getDefaultCalendar(); GmailApp.getAliases(); // ask for permissions now
  if (!PropertiesService.getScriptProperties().getProperty('PASSCODE')) {
    console.warn('Remember to add a PASSCODE in Project Settings > Script Properties before using the app.');
  }
  console.log('Setup done. Now Deploy > New deployment > Web app.');
}
