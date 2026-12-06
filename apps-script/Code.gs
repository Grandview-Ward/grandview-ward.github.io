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
  topics:     ['id', 'date', 'topic', 'notes', 'updated', 'by', 'kind', 's1', 's2', 'both', 'refs', 'youthTopic', 'youthName'],
  talks:      ['id', 'date', 'speaker', 'email', 'topic', 'minutes', 'order', 'notes', 'sentAt', 'remindedAt', 'updated', 'by', 'youth', 'parentEmail'],
  sundays:    ['id', 'date', 'presiding', 'conducting', 'organist', 'chorister', 'invocation', 'benediction', 'openingHymn', 'sacramentHymn', 'intermediate', 'closingHymn', 'fast', 'announcements', 'notes', 'visiting', 'stakeBusiness', 'newMembers', 'priesthood', 'bishopItems', 'other', 'programNotes', 'updated', 'by'],
  interviews: ['id', 'date', 'time', 'length', 'interviewer', 'person', 'type', 'location', 'status', 'notes', 'eventId', 'updated', 'by'],
  meetings:   ['id', 'date', 'type', 'items', 'notes', 'updated', 'by', 'prayer', 'thought', 'conducting', 'closingPrayer', 'activity', 'minutes', 'reviewedBishopric', 'reviewedCouncil', 'minutesDoc', 'minutesDone', 'pcyReviewed'],
  members:    ['id', 'name', 'notes', 'updated', 'by'],                // ward roster for prayer assignments
  children:   ['id', 'name', 'birthday', 'gender', 'parent', 'phone', 'email', 'formReady', 'recorded', 'notified', 'notes', 'updated', 'by'], // 7- and 11-year-olds
  moves:      ['id', 'date', 'household', 'kind', 'status', 'notes', 'updated', 'by'],          // move-ins and move-outs (ward clerk)
  clerklog:   ['id', 'kind', 'period', 'done', 'notes', 'updated', 'by'],                     // reports the ward clerk has submitted
  households: ['id', 'name', 'phone', 'email', 'statementSent', 'notes', 'updated', 'by'], // tithing declaration (no tithing status kept here)
  youth:      ['id', 'name', 'birthday', 'org', 'phone', 'parent', 'email', 'notes', 'updated', 'by'], // birthday interviews with the bishop
  ordinances: ['id', 'date', 'kind', 'person', 'performer', 'status', 'notes', 'updated', 'by', 'recorded'],
  training:   ['id', 'person', 'calling', 'completed', 'email', 'notes', 'updated', 'by', 'remindedAt'],
  actions:    ['id', 'task', 'owner', 'due', 'done', 'meetingId', 'updated', 'by'],
  people:     ['id', 'name', 'role', 'email', 'phone', 'updated', 'by'],
  visits:     ['id', 'date', 'time', 'length', 'family', 'visitors', 'purpose', 'status', 'location', 'notes', 'eventId', 'updated', 'by', 'cancelReason'],
  youngmen:   ['id', 'date', 'time', 'length', 'activity', 'location', 'leader', 'status', 'notes', 'eventId', 'updated', 'by', 'reserved', 'churchUid'],
  welfare:    ['id', 'blob', 'updated', 'by'], // locked: only encrypted text is stored here
  firesides:  ['id', 'date', 'time', 'length', 'topic', 'speaker', 'location', 'status', 'notes', 'eventId', 'remindedAt', 'updated', 'by'],
  activities: ['id', 'date', 'time', 'endTime', 'title', 'org', 'location', 'inCharge', 'status', 'notes', 'eventId', 'updated', 'by', 'reserved'],
  birthdays:  ['id', 'name', 'md', 'visited', 'notes', 'updated', 'by'], // ward birthday list: name and month-day only (no year, no contact info)
  bdayvisits: ['id', 'name', 'date', 'notes', 'updated', 'by'],          // birthday visit history
  orgvisits:  ['id', 'org', 'date', 'time', 'family', 'visitors', 'purpose', 'status', 'notes', 'cancelReason', 'updated', 'by'], // Relief Society / Elders Quorum visits
  orgactions: ['id', 'org', 'task', 'owner', 'due', 'done', 'from', 'notes', 'updated', 'by'],                             // Relief Society / Elders Quorum action items
  mealneeds:  ['id', 'org', 'family', 'reason', 'dropoff', 'notes', 'status', 'updated', 'by'],  // meals / compassionate service: one per family in need
  mealslots:  ['id', 'need', 'date', 'who', 'what', 'updated', 'by'],                          // each day's meal and who's bringing it
  smvisit:    ['id', 'name', 'phone', 'notes', 'active', 'updated', 'by'],      // homebound members the young men take the sacrament to
  smassign:   ['id', 'date', 'person', 'who', 'done', 'notes', 'updated', 'by'], // who takes the sacrament to whom, each visit Sunday
  ymleaders:  ['id', 'name', 'email', 'role', 'group', 'updated', 'by'], // Young Men advisors (the bishopric are leaders too)
  ymteach:    ['id', 'date', 'name', 'youth', 'email', 'parentEmail', 'topic', 'group', 'notes', 'remindedAt', 'updated', 'by', 'backup', 'backupEmail', 'backupRemindedAt', 'link'], // who teaches at Young Men each week (+ a backup leader)
  wardcal:    ['id', 'date', 'endDate', 'time', 'title', 'org', 'location', 'owner', 'reserve', 'reserved', 'notes', 'updated', 'by'] // yearly ward calendar
};

/* Ward activities (Relief Society, Elders Quorum, etc.) go on their own Google Calendar, not the bishopric one.
   Auxiliary presidents sign in with ACTIVITY_PASSCODE and can only see and edit this list. */
var ACT_CAL_NAME = 'Grandview Ward Activities';

/* The ward logo (Idaho Falls temple) for the top of talk letters, as a small PNG. */
var LOGO_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAIAAAACABAMAAAAxEHz4AAAAMFBMVEUubLQqarUubLRlk8jZ5fG2y+VGfb2Or9Y2crchbscAgP8AgL8vbLT+/v4AAAAubLSN7ZZkAAAAEHRSTlOkIWP///////8IAgT+/wDO8I3q4wAAAshJREFUeNrtms9rE0EUx7/7EiWpLU0tHhQPbWh7EArJwYugrv0LRP8Aq4J4EXMSPRmPgoeoJw9CPHoI5g8QDArijxQXeqsgOSlIk11NaCQ/PWTyY6l9szPjj4P7DpndvPc+897s29nNTKwahlI/7VYdyCWyePDo2M4aAZLbQbwF49zGLsCZx1CRlY44INGm1fyxFfUDkgUoytb8JKDxHMry3h4D2segIQ+Ko0FMF3QAWO6KCOp6/viYEoBT0JRNAajqAj4MAI0SY9PMMMppGyDgBOd/5AlHeAgQ4DEWU0CeUfcB4jPIAy0+B2IzkEoZhARnsA7s5/RvQHUuR+wA65x+KkUWG2L884Uca5CgnmTuSfH6Cs3yBlaC13u0yhv0Krz+FUl6iGUlEZKkh0xTEiFJKsWOSgzI4/VOl9fPWmVW3zmEZzYfAd9BGyjCBBAFbCNAF3CMAG+Be0aAItA2AixILSRqD+ibAFo5IJ43AFiA7DLwgJ4YB66PsnQ66Xv6EWQAoGmQgi3KWRvgiHLWBXRyABAvaQP2DZqzBpUolxAgB7huOAYh4G8AZC8gc/8oAn+/ljh1w8sYAv6Tu/Hq04B35pW7v47gcNBe7+/xkjUXOG43vIx/FOC6vo/Jz4lvw0EMASHg9wPCOdEPyAR1au4B+BIUcD3wz/8gKaTM/COjp/Ojm0qOt24MIxguSP5Q6/m2aL9Z0yXVMvQVY4MWDMdwtCCZVXMcZtynTXEUUwPcEe1Jq7JtlMKaZGlcKgmaMQM4xK/ey2QHBM8E0AfhtQngGggxg9spkgUhagCo27Bq+K5fCWsVEHDA1vVvFIEoEJnXBaS7gznxpS5gVUyqM+f1/Jed4az8TmsUGoXxvnPjqwbgUmli4zqpvu17vDr5YPl0WdV/pep/Mr1QJIy2zseb90utUvDxu7h78x7AUq0T6O8D6cWN8dlPLNmpjLaFL7YAAAAASUVORK5CYII=';
function logoBlob_() { return Utilities.newBlob(Utilities.base64Decode(LOGO_PNG), 'image/png', 'logo.png'); }
var ACT_ORGS = ['Relief Society', 'Elders Quorum', 'Ward', 'Primary', 'Young Women', 'Young Men', 'Sunday School', 'Other'];

/* Lists whose items also go on the bishopric Google Calendar. */
var CAL_KINDS = { interviews: 1, visits: 1, youngmen: 1, firesides: 1 };
var ZONE = 'America/Denver'; // Idaho Falls (Mountain time)

var DEFAULT_SETTINGS = {
  wardName: 'Grandview Ward',
  stakeName: 'Idaho Falls West Stake',
  meetingTime: '9:00 AM',
  meetingTimeNew: '12:00 PM',     // sacrament meeting time from meetingTimeFrom on (2027 schedule)
  meetingTimeFrom: '2027-01-01',
  letterSubject: 'Your talk assignment for {date}',
  letterBody:
    '# {ward} Talk Assignment\n' +
    'Dear {fullname},\n' +
    'Thank you for accepting the invitation to speak in sacrament meeting on **{date} at {time}**. Please plan to be on the stand 5 to 10 minutes before the meeting begins.\n' +
    '**Your topic:** {topic}\n' +
    '**Length:** {length}\n' +
    '{notes}\n' +
    '> President Russell M. Nelson taught, "The joy we feel has little to do with the circumstances of our lives and everything to do with the focus of our lives. When the focus of our lives is on God\'s plan of salvation . . . and Jesus Christ and His gospel, we can feel joy regardless of what is happening, or not happening, in our lives."\n' +
    'Please joyfully focus on Jesus Christ and the hope and peace He offers through your assigned topic. Draw from the scriptures, the words of the prophets, Come, Follow Me, and your own experiences.\n' +
    '## Timing\n' +
    '* Youth speakers: about 5 minutes\n' +
    '* Adult speakers: about 13 minutes\n' +
    '* The last speaker should finish between {endFrom} and {endBy}, and **no later than {endBy}**. If we run over, a member of the bishopric may need to step up and let you know, so everyone can get to class on time.\n' +
    '## A few reminders\n' +
    '* Please don\'t use visual aids or audiovisual materials, or ask the congregation to turn to scriptures with you.\n' +
    '* Keep an eye on the time and be thoughtful of the other speakers.\n' +
    '* Please stay with Church doctrine. Speak in a spirit of love after prayerful consideration of your topic, and avoid subjects that are speculative, controversial or out of harmony with Church doctrine.\n' +
    'Need ideas? Visit churchofjesuschrist.org, or reach out to any of us or to members of the ward. We know that as you prayerfully prepare, the Lord will bless and guide you. We look forward to feeling the Spirit as you speak, and we are praying for you.\n' +
    '{ward} Bishopric',
  address: '',
  reminderDays: '5',
  calendar: 'on',
  ymTime: '19:00',
  ymLength: '60',
  ymLocation: 'Church building',
  apptDay: '2',
  apptStart: '19:30',
  apptEnd: '21:00',
  apptLength: '15',
  visitDay: '4',
  visitTime: '19:00',
  conductOrder: 'Bishop Belloli, Brother Epling, Brother Ireland',
  conductStart: '2026-12',
  spokeMonths: '8',
  councilWeeks: '1,3',    // ward council meets on these Sundays of the month
  youthCouncilWeeks: '2', // ward youth council: 2nd Sunday, right after church
  youthInterviewsFrom: '2026-12-01', // youth birthday interviews are tracked from this date
  baptismEmail: 'on',            // 6 weeks before an 8th birthday: email the ward clerk (form) and bishop (interview)
  finReview: 'Bishop, Second Counselor', // monthly financial statement review: names or roles (comma separated); 'off' to stop
  smWeeks: '1,3',                // Sundays of the month the young men take the sacrament to homebound members
  ymTeachDay: '2',               // Young Men teaching night (0=Sunday ... 2=Tuesday)
  ymTeachRemind: '2',            // days before to email whoever is teaching (0 = off)
  bdayEmail: 'Bishop, First Counselor, Second Counselor, Executive Secretary', // who gets the birthday-visit list the day before visit night ('off' = none)
  churchCal: 'churchofjesuschrist', // the subscribed Church calendar feed in the bishopric Google account (part of its ID or name)
  calOwner: 'Ward Clerk',        // keeps the yearly ward calendar and reserves the building in the Church calendar
  tdStart: '09-01',              // tithing declaration season (month-day): from
  tdEnd: '12-15',                //   ...to (bishop finalizes by Dec 15)
  tdEmail: 'on',                 // emails to the executive secretary about tithing declaration
  halfYM: 'First Counselor',     // who does the 6-month interview for Young Men (bishop from the year they turn 16)
  halfYW: 'Second Counselor',    // ...and for Young Women
  youthInterviewEmail: 'on',     // on the 1st, email each of the bishopric their youth interviews to book
  firesideEmail: 'on',    // email the bishop about the quarterly youth fireside
  prayerMonths: '6',      // warn if someone prayed in sacrament meeting more recently than this
  trainingEmail: 'on',    // 1st of the month: email the executive secretary who needs Protecting Children and Youth training
  speakerAlerts: 'on',
  speakerAlertWeeks: '3',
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
    var fn = ROLE_ === 'bishopric' ? API[req.fn] : limitedApi_(ROLE_)[req.fn];
    if (!fn && ROLE_ !== 'bishopric' && API[req.fn]) return json_({ ok: false, error: 'This sign-in can\u2019t do that. Ask the bishopric.' });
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
  var given = String(req.pass || '');
  var role = given === pass ? 'bishopric' : '';
  if (!role) Object.keys(ROLE_DEFS).forEach(function (r) { var p = props.getProperty(ROLE_DEFS[r].prop); if (!role && p && given === p) role = r; });
  if (!role) {
    cache.put('fails', String(fails + 1), 600);
    throw new Error('AUTH:Wrong passcode.');
  }
  var user = String(req.user || '').trim().slice(0, 60);
  if (!user) throw new Error('AUTH:Enter your name.');
  ROLE_ = role;
  return user;
}

var ROLE_ = '';

/* Limited sign-ins. Each has its own passcode (a script property) and sees only the lists and pages for its calling.
   The bishopric passcode sees everything. These limits are enforced here on the server, not just hidden in the app. */
var ROLE_DEFS = {
  activities: { prop: 'ACTIVITY_PASSCODE', label: 'Relief Society & Elders Quorum',
    pages: ['rseq', 'activities', 'welfare', 'calendar', 'handbook'],
    read: ['activities', 'welfare', 'wardcal', 'orgvisits', 'orgactions', 'mealneeds', 'mealslots'],
    extra: function (out) { out.birthdays = rows_('birthdays').map(function (b) { return { id: b.id, name: b.name, md: b.md }; }); }, write: ['activities', 'welfare', 'orgvisits', 'orgactions', 'mealneeds', 'mealslots'], fns: ['mealPlan'],
    settings: ['wardName', 'stakeName'] },
  youngmen: { prop: 'YM_PASSCODE', label: 'Young Men advisers',
    pages: ['youngmen', 'calendar', 'handbook'],
    read: ['youngmen', 'ymteach', 'ymleaders', 'wardcal', 'activities', 'smvisit', 'smassign'], write: ['youngmen', 'ymteach', 'ymleaders', 'smvisit', 'smassign'],
    fns: ['ymTeachReminder', 'ymRotation', 'ymFsyTopics', 'ymChurchSync'],
    settings: ['wardName', 'stakeName', 'ymTime', 'ymLength', 'ymLocation', 'ymTeachDay', 'ymTeachRemind', 'smWeeks'],
    extra: function (out) {
      // only the young men (no bishopric notes), and the bishopric's names and emails for the leaders list
      out.youth = rows_('youth').filter(function (y) { return /young men/i.test(y.org || ''); }).map(function (y) { return { id: y.id, name: y.name, org: y.org, email: y.email, parent: y.parent, phone: y.phone }; });
      out.people = rows_('people').filter(function (p) { return /^(bishop|first counselor|second counselor)$/i.test(String(p.role || '').trim()); }).map(function (p) { return { name: p.name, role: p.role, email: p.email }; });
    } }
};

function limitedApi_(role) {
  var def = ROLE_DEFS[role]; if (!def) return {};
  var can = function (list, kind, msg) { if (list.indexOf(kind) < 0) throw new Error(msg || 'This sign-in can’t change that.'); };
  var api = {
    all: function (who) {
      var s = getSettings_(), set = {};
      def.settings.forEach(function (k) { set[k] = s[k]; });
      var out = { role: role, roleLabel: def.label, pages: def.pages, readOnly: ['wardcal'], me: who, today: today_(), orgs: ACT_ORGS, settings: set };
      def.read.forEach(function (t) { out[t] = rows_(t); });
      if (role === 'activities') out.actCal = actCalInfo_();
      if (def.extra) def.extra(out);
      return out;
    },
    save: function (who, kind, obj) { can(def.write, kind); return API.save(who, kind, obj); },
    remove: function (who, kind, id) { can(def.write, kind); return API.remove(who, kind, id); }
  };
  def.fns.forEach(function (f) { api[f] = API[f]; });
  return api;
}

/* ------------------------------------------------------------------ API */

var API = {
  /** Everything the app needs in one call (the data is small). */
  all: function (who) {
    var out = { settings: getSettings_(), me: who, today: today_(), role: 'bishopric', orgs: ACT_ORGS, actCal: actCalInfo_(),
      actPassSet: !!PropertiesService.getScriptProperties().getProperty('ACTIVITY_PASSCODE'), ymPassSet: !!PropertiesService.getScriptProperties().getProperty('YM_PASSCODE') };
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
      if (CAL_KINDS[kind]) obj = syncCalendar_(kind, obj);
      if (kind === 'activities') obj = syncActivity_(obj);
      if (kind === 'sundays') obj.id = obj.date;
      var isNew = !obj.id;
      if (!obj.id) obj.id = Utilities.getUuid().slice(0, 8);
      upsert_(kind, obj);
      if (isNew && kind === 'moves' && /in/i.test(obj.kind || '')) moveInWelcome_(obj, who);
    } finally { lock.releaseLock(); }
    return obj;
  },

  remove: function (who, kind, id) {
    if (!TABLES[kind]) throw new Error('Unknown list: ' + kind);
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      if (CAL_KINDS[kind] || kind === 'activities') {
        var it = rows_(kind).filter(function (r) { return r.id === id; })[0];
        if (it && it.eventId) deleteEvent_(it.eventId, kind === 'activities' ? actCal_() : null);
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

  /** The talk assignment letter as a PDF, for printing or handing to someone without email. */
  talkLetter: function (who, id) {
    var t = findTalk_(id);
    var m = buildTalkEmail_(t, 'invite');
    var pdf = letterPdf_(t, m.html);
    return { filename: pdf.getName(), data: Utilities.base64Encode(pdf.getBytes()) };
  },

  /** Sends a talk invite or reminder from the bishopric Gmail. */
  /** Reminder email asking someone to take (or renew) the Protecting Children and Youth training. preview: just return it. */
  trainingReminder: function (who, id, preview) {
    var t = rows_('training').filter(function (r) { return r.id === id; })[0];
    if (!t) throw new Error('Not found');
    var m = trainingEmail_(t);
    if (preview) return m;
    if (!m.to) throw new Error('Add an email address for ' + (t.person || 'this person') + ' first.');
    GmailApp.sendEmail(m.to, m.subject, m.body, { name: m.fromName });
    t.remindedAt = new Date().toISOString(); t.updated = t.remindedAt; t.by = who;
    upsert_('training', t);
    return t;
  },

  sendTalk: function (who, id, which) {
    which = which === 'reminder' ? 'reminder' : 'invite';
    var t = findTalk_(id);
    var m = buildTalkEmail_(t, which);
    if (!m.to) throw new Error('Add an email address (or a parent\'s email) for ' + (t.speaker || 'this speaker') + ' first.');
    var opts = { name: m.fromName };
    if (m.cc) opts.cc = m.cc;
    if (m.html) { opts.htmlBody = m.emailHtml; opts.inlineImages = { logo: logoBlob_() }; opts.attachments = [letterPdf_(t, m.html)]; }
    GmailApp.sendEmail(m.to, m.subject, m.body, opts);
    if (which === 'invite') t.sentAt = new Date().toISOString(); else t.remindedAt = new Date().toISOString();
    t.updated = new Date().toISOString(); t.by = who;
    upsert_('talks', t);
    return t;
  },

  /** Events on the bishopric Google Calendar from a date, for a number of days. */
  calList: function (who, from, days) {
    var start = when_(from || today_(), '00:00') || new Date();
    var end = new Date(start.getTime() + Math.min(Number(days) || 42, 120) * 864e5);
    var linked = {};
    Object.keys(CAL_KINDS).forEach(function (k) { rows_(k).forEach(function (r) { if (r.eventId) linked[r.eventId] = k; }); });
    var evs = CalendarApp.getDefaultCalendar().getEvents(start, end).map(function (ev) { return [ev, linked[ev.getId()] || '']; });
    var ac = actCal_(true);
    if (ac) evs = evs.concat(ac.getEvents(start, end).map(function (ev) { return [ev, 'activities']; }));
    return evs.map(function (pair) {
      var ev = pair[0], id = ev.getId(), all = ev.isAllDayEvent();
      var s = all ? ev.getAllDayStartDate() : ev.getStartTime(), e = all ? ev.getAllDayEndDate() : ev.getEndTime();
      return {
        id: id, title: ev.getTitle(), location: ev.getLocation(), description: ev.getDescription(),
        allDay: all, recurring: ev.isRecurringEvent(), app: pair[1],
        date: Utilities.formatDate(s, ZONE, 'yyyy-MM-dd'), time: all ? '' : Utilities.formatDate(s, ZONE, 'HH:mm'),
        endDate: Utilities.formatDate(all ? new Date(e.getTime() - 864e5) : e, ZONE, 'yyyy-MM-dd'), endTime: all ? '' : Utilities.formatDate(e, ZONE, 'HH:mm')
      };
    });
  },

  /** Adds or changes an event on the bishopric Google Calendar. */
  calSave: function (who, o) {
    o = o || {};
    if (!o.title) throw new Error('Give the event a title.');
    var cal = CalendarApp.getDefaultCalendar();
    var ev = o.id ? cal.getEventById(o.id) : null;
    if (o.id && !ev) throw new Error('That event was not found. It may have been deleted in Google Calendar, or it is a ward activity (edit those in Activities).');
    if (ev && ev.isRecurringEvent()) throw new Error('This is a repeating event. Change it in Google Calendar.');
    var opts = { location: o.location || '', description: o.description || '' };
    if (o.allDay === 'yes' || !o.time) {
      var d = when_(o.date, '00:00'); if (!d) throw new Error('Pick a date.');
      var last = when_(o.endDate || o.date, '00:00') || d;
      var days = Math.max(1, Math.round((last - d) / 864e5) + 1);
      if (ev) { ev.setAllDayDates(d, new Date(d.getTime() + days * 864e5)); }
      else ev = days > 1 ? cal.createAllDayEvent(o.title, d, new Date(d.getTime() + days * 864e5), opts) : cal.createAllDayEvent(o.title, d, opts);
    } else {
      var st = when_(o.date, o.time); if (!st) throw new Error('Pick a date and time.');
      var en = when_(o.endDate || o.date, o.endTime || '') || new Date(st.getTime() + 60 * 60000);
      if (en <= st) en = new Date(st.getTime() + 60 * 60000);
      if (ev) ev.setTime(st, en); else ev = cal.createEvent(o.title, st, en, opts);
    }
    ev.setTitle(o.title); ev.setLocation(opts.location); ev.setDescription(opts.description);
    return API.calList(who, o.date, 1).filter(function (x) { return x.id === ev.getId(); })[0] || { id: ev.getId() };
  },

  calDelete: function (who, id) {
    var ev = CalendarApp.getDefaultCalendar().getEventById(id);
    if (!ev) return id;
    if (ev.isRecurringEvent()) throw new Error('This is a repeating event. Delete it in Google Calendar.');
    ev.deleteEvent();
    return id;
  },

  /** Saves a Sunday's conducting agenda as a Google Doc in Drive (Sacrament Meeting / Conducting Agenda / year / quarter). */
  archiveAgenda: function (who, date) {
    if (!parseDate_(date)) throw new Error('Pick a Sunday.');
    return writeAgendaDoc_(date);
  },

  /** Adds past speakers in bulk. Each line: "2026-10-25 | Name | topic". */
  importTalks: function (who, text) {
    var added = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var p = line.split('|').map(function (x) { return x.trim(); });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p[0] || '') || !p[1]) return;
      added.push(API.save(who, 'talks', { date: p[0], speaker: p[1], topic: p[2] || '', sentAt: 'imported', remindedAt: 'imported' }));
    });
    return added;
  },

  /** Which bishopric members have Sundays without speakers in the next few weeks. send=true emails them now. */
  speakerAlerts: function (who, send) { return sendSpeakerAlerts_(!!send); },

  /** Sets (or clears, with an empty value) the separate passcode for Relief Society / Elders Quorum presidents. */
  setActivityPasscode: function (who, code) { return API.setRolePasscode(who, 'activities', code); },

  /** Sets (or clears) the passcode for a limited sign-in (activities = RS & EQ, youngmen = Young Men advisers). */
  setRolePasscode: function (who, role, code) {
    var def = ROLE_DEFS[role]; if (!def) throw new Error('Unknown sign-in.');
    code = String(code || '').trim();
    var props = PropertiesService.getScriptProperties();
    if (!code) { props.deleteProperty(def.prop); return false; }
    if (code.length < 6) throw new Error('Use at least 6 characters.');
    var others = ['PASSCODE'].concat(Object.keys(ROLE_DEFS).filter(function (r) { return r !== role; }).map(function (r) { return ROLE_DEFS[r].prop; }));
    if (others.some(function (p) { return props.getProperty(p) === code; })) throw new Error('Use a passcode that\u2019s different from the other sign-ins.');
    props.setProperty(def.prop, code);
    return true;
  },

  /** Makes the ward activities Google Calendar if it isn't there yet and returns its details. */
  activityCalendar: function (who) { actCal_(); return actCalInfo_(); },

  /** Adds ward members to the prayer roster in bulk (one name per line; names already on it are skipped). */
  importMembers: function (who, text) {
    var have = {}; rows_('members').forEach(function (m) { have[talkName_(m.name)] = 1; });
    var added = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var name = line.split(/\t|\|/)[0].trim();
      if (!name || have[talkName_(name)]) return;
      have[talkName_(name)] = 1;
      added.push(API.save(who, 'members', { name: name }));
    });
    return added;
  },

  /** Fills a Young Men teaching rotation: every teaching day from `from` to `to`, the young men in turn (and, if given,
      the leaders in turn alongside them). Weeks that already have a young man (or a leader) are left as they are.
      Emails come from the youth list and the leaders list. */
  ymRotation: function (who, opts) {
    opts = opts || {};
    var s = getSettings_(), dow = Number(s.ymTeachDay || 2);
    var list = function (a) { return (a || []).map(function (x) { return String(x).trim(); }).filter(Boolean); };
    var boys = list(opts.youth), lead = list(opts.leaders), backFor = list(opts.backupFor).map(talkName_), backs = list(opts.backups);
    if (!boys.length && !lead.length) throw new Error('Add at least one name.');
    var youth = {}; rows_('youth').forEach(function (y) { youth[talkName_(y.name)] = y; });
    var mail = {}; rows_('people').concat(rows_('ymleaders')).forEach(function (p) { if (p.email) mail[talkName_(p.name)] = p.email; });
    var prevParent = {}; rows_('ymteach').forEach(function (t) { if (t.parentEmail) prevParent[talkName_(t.name)] = t.parentEmail; if (t.email && !mail[talkName_(t.name)]) mail[talkName_(t.name)] = t.email; });
    var from = Utilities.formatDate(parseDate_(opts.from || today_()), tz_(), 'yyyy-MM-dd'), to = Utilities.formatDate(parseDate_(opts.to || opts.from), tz_(), 'yyyy-MM-dd');
    if (opts.replace) rows_('ymteach').forEach(function (t) { if (t.date >= from && t.date <= to && !t.remindedAt) del_('ymteach', t.id); });
    var have = rows_('ymteach'), d = parseDate_(from), end = parseDate_(to), bi = Number(opts.youthStart || 0), li = Number(opts.leaderStart || 0), ki = 0, turn = 0, made = [];
    var boyRow = function (date) {
      var b = boys[bi++ % boys.length], y = youth[talkName_(b)] || {}, o = { date: date, name: y.name || b, youth: 'yes', email: y.email || mail[talkName_(b)] || '', parentEmail: prevParent[talkName_(b)] || '', group: 'All' };
      if (backs.length && backFor.indexOf(talkName_(o.name)) >= 0) { o.backup = backs[ki++ % backs.length]; o.backupEmail = mail[talkName_(o.backup)] || ''; }
      return o;
    };
    var leadRow = function (date) { var l = lead[li++ % lead.length]; return { date: date, name: l, youth: '', email: mail[talkName_(l)] || '', group: 'All' }; };
    while (d.getDay() !== dow) d.setDate(d.getDate() + 1);
    for (; d <= end; d.setDate(d.getDate() + 7)) {
      var date = Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
      if (isConference_(d)) continue;
      var week = have.filter(function (t) { return t.date === date; }), rows = [];
      if (opts.oneTeacher !== false && !(opts.alternate === false && boys.length && lead.length)) { // one teacher a week
        if (!week.length) rows.push(boys.length && lead.length ? (turn++ % 2 === 0 ? boyRow(date) : leadRow(date)) : boys.length ? boyRow(date) : leadRow(date));
      } else {
        if (boys.length && !week.some(function (t) { return t.youth === 'yes'; })) rows.push(boyRow(date));
        if (lead.length && !week.some(function (t) { return t.youth !== 'yes'; })) rows.push(leadRow(date));
      }
      rows.forEach(function (o) { if (opts.fsy && d.getDay() === 0) Object.assign(o, fsyLesson_(date)); made.push(API.save(who, 'ymteach', o)); });
    }
    return made;
  },

  /** Fills in the For the Strength of Youth lesson (topic and link) on Sunday teaching weeks that don't have a topic yet. */
  ymFsyTopics: function (who, opts) {
    opts = opts || {}; var n = 0;
    rows_('ymteach').forEach(function (t) {
      if (t.date < (opts.from || '0') || t.date > (opts.to || '9') || parseDate_(t.date).getDay() !== 0) return;
      if (t.topic && !opts.overwrite) return;
      Object.assign(t, fsyLesson_(t.date)); t.updated = new Date().toISOString(); t.by = who; upsert_('ymteach', t); n++;
    });
    return n;
  },

  /** Saves a ward birthday list: [{name, md:'MM-DD'}]. Only the name and month-day are kept (the browser drops the year
      and any contact details before sending). Names already on the list get their birthday updated; visits are kept. */
  importBirthdays: function (who, list) {
    var have = {}; rows_('birthdays').forEach(function (b) { have[talkName_(b.name)] = b; });
    var now = new Date().toISOString(), n = 0;
    (list || []).forEach(function (x) {
      var name = String(x && x.name || '').trim().slice(0, 80), md = String(x && x.md || '');
      if (!name || !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(md)) return;
      var k = talkName_(name), o = have[k] || { id: Utilities.getUuid().slice(0, 8), visited: '', notes: '' };
      o.name = name; o.md = md; o.updated = now; o.by = who; have[k] = o; n++;
    });
    var head = TABLES.birthdays, sh = sheet_('birthdays', head), all = Object.keys(have).map(function (k) { return head.map(function (h) { return String(have[k][h] || ''); }); });
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
    if (all.length) sh.getRange(2, 1, all.length, head.length).setNumberFormat('@').setValues(all);
    return { saved: n, total: all.length };
  },

  /** Reads the Church calendar now and syncs Young Men activities (see churchYmSync_). */
  ymChurchSync: function (who) { return churchYmSync_(getSettings_()); },

  /** Starts a meal sign-up for a family: plan {org, family, reason, dropoff, notes}, dates ['yyyy-MM-dd', ...]. */
  mealPlan: function (who, plan, dates) {
    plan = Object.assign({ status: 'Open', org: 'Relief Society' }, plan || {});
    if (!plan.family) throw new Error('Who are the meals for?');
    var need = API.save(who, 'mealneeds', plan);
    (dates || []).forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) API.save(who, 'mealslots', { need: need.id, date: d }); });
    return need;
  },

  /** Sends (or previews) the reminder to whoever is teaching at Young Men. */
  ymTeachReminder: function (who, id, preview) {
    var t = rows_('ymteach').filter(function (r) { return r.id === id; })[0];
    if (!t) throw new Error('Not found');
    var m = ymTeachEmail_(t, getSettings_());
    if (preview) return m;
    if (!m.to) throw new Error('Add an email for ' + t.name + (t.youth === 'yes' ? ' or a parent' : '') + ' first.');
    GmailApp.sendEmail(m.to, m.subject, m.body, m.cc ? { name: m.fromName, cc: m.cc } : { name: m.fromName });
    t.remindedAt = new Date().toISOString(); t.updated = t.remindedAt; t.by = who; upsert_('ymteach', t);
    return t;
  },

  /** Adds children from pasted lines: name | birthday | M/F | parent | phone | email. Existing names are updated. */
  importChildren: function (who, text) {
    var have = {}; rows_('children').forEach(function (x) { have[talkName_(x.name)] = x; });
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var c = line.split(/\t|\|/).map(function (x) { return x.trim(); });
      if (!c[0]) return;
      var b = c[1] || '', m;
      if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(b))) b = m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(b)) return;
      var o = Object.assign({}, have[talkName_(c[0])] || {}, { name: c[0], birthday: b });
      if (c[2]) o.gender = c[2].charAt(0).toUpperCase();
      if (c[3]) o.parent = c[3];
      if (c[4]) o.phone = c[4];
      if (c[5]) o.email = c[5];
      have[talkName_(c[0])] = o;
      out.push(API.save(who, 'children', o));
    });
    return out;
  },

  /** Adds households for tithing declaration from pasted lines: name | phone | email. Existing names are updated. */
  importHouseholds: function (who, text) {
    var have = {}; rows_('households').forEach(function (x) { have[talkName_(x.name)] = x; });
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var c = line.split(/\t|\|/).map(function (x) { return x.trim(); });
      if (!c[0]) return;
      var o = Object.assign({}, have[talkName_(c[0])] || {}, { name: c[0] });
      if (c[1]) o.phone = c[1];
      if (c[2]) o.email = c[2];
      have[talkName_(c[0])] = o;
      out.push(API.save(who, 'households', o));
    });
    return out;
  },

  /** Adds youth from pasted lines: name | birthday (YYYY-MM-DD or M/D/YYYY) | Young Men or Young Women | phone. Existing names are updated. */
  importYouth: function (who, text) {
    var have = {}; rows_('youth').forEach(function (y) { have[talkName_(y.name)] = y; });
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var c = line.split(/\t|\|/).map(function (x) { return x.trim(); });
      if (!c[0]) return;
      var b = c[1] || '', m;
      if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(b))) b = m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(b)) return;
      var y = Object.assign({}, have[talkName_(c[0])] || {}, { name: c[0], birthday: b });
      if (c[2]) y.org = c[2];
      if (c[3]) y.phone = c[3];
      out.push(API.save(who, 'youth', y));
    });
    return out;
  },

  /** Opens (or makes) the Google Doc for a meeting's minutes in the bishopric Drive, so minutes stay in Drive under the
      folder's own sharing, not in the app. kind: 'bishopric' (one doc a year in Bishopric Meeting/Minutes, newest
      meeting on top) or 'council' (one doc per meeting in Ward Council/YYYY/Qn, next to that meeting's agenda). */
  minutesDoc: function (who, kind, date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) throw new Error('Pick a date');
    return minutesDoc_(kind === 'council' ? 'council' : 'bishopric', date);
  },

  /** Who needs Protecting Children and Youth training (no date, or more than 3 years old, or due within 60 days). */
  trainingDue: function (who) { return trainingDue_(); },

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

/** Sacrament meeting start time for a Sunday (the new time applies from meetingTimeFrom on). */
function meetingTimeFor_(date, s) {
  s = s || getSettings_();
  return s.meetingTimeNew && s.meetingTimeFrom && String(date) >= s.meetingTimeFrom ? s.meetingTimeNew : s.meetingTime;
}

/** "12:00 PM" or "19:00" plus some minutes, as "12:55 PM". */
function clock_(time, addMin) {
  var m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(String(time || '').trim());
  if (!m) return '';
  var h = Number(m[1]);
  if (m[3]) h = h % 12 + (/pm/i.test(m[3]) ? 12 : 0);
  var mins = h * 60 + Number(m[2]) + (addMin || 0);
  h = Math.floor(mins / 60) % 24; var mm = mins % 60;
  return (h % 12 || 12) + ':' + (mm < 10 ? '0' : '') + mm + ' ' + (h < 12 ? 'AM' : 'PM');
}

function esc_(x) { return String(x === undefined || x === null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function talkVars_(t, s) {
  var d = parseDate_(t.date);
  var time = meetingTimeFor_(t.date, s);
  var youth = t.youth === 'yes';
  var others = rows_('talks').filter(function (x) { return x.date === t.date; })
    .sort(function (a, b) { return (Number(a.order) || 9) - (Number(b.order) || 9); });
  var adult = 0;
  var speakers = others.map(function (x) {
    var label = x.youth === 'yes' ? 'Youth speaker' : 'Speaker ' + (++adult);
    return { label: label, name: x.speaker || '', topic: x.topic || 'Topic to come', me: x.id === t.id };
  });
  return {
    name: (t.speaker || '').split(/\s+/)[0] || 'friend',
    fullname: t.speaker || '',
    date: d ? Utilities.formatDate(d, tz_(), 'EEEE, MMMM d, yyyy') : t.date,
    weekday: d ? Utilities.formatDate(d, tz_(), 'EEEE') : 'Sunday',
    topic: t.topic || 'any gospel topic you feel inspired to share',
    minutes: t.minutes || (youth ? '5' : '10'),
    length: youth ? 'about 5 minutes (a short talk, or simply your testimony)' : 'about ' + (t.minutes || '13') + ' minutes',
    notes: t.notes ? '**Notes:** ' + t.notes : '',
    ward: s.wardName, meetingTime: time, time: time, address: s.address,
    endFrom: clock_(time, 50), endBy: clock_(time, 55),
    speakers: speakers
  };
}

/** Turns the letter template (# heading, ## subheading, * bullet, > quote, **bold**) into HTML and plain text. */
function renderLetter_(tpl, v, logoSrc) {
  var fill = function (line) { return line.replace(/\{(\w+)\}/g, function (m, k) { return k === 'speakers' ? m : (v[k] !== undefined ? String(v[k]) : m); }); };
  var html = [], text = [], list = false;
  var bold = function (x) { return esc_(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); };
  var plain = function (x) { return x.replace(/\*\*(.+?)\*\*/g, '$1'); };
  var close = function () { if (list) { html.push('</ul>'); list = false; } };
  var bullet = function (x) { if (!list) { html.push('<ul style="margin:2px 0 8px;padding-left:24px">'); list = true; } html.push('<li style="margin:2px 0">' + bold(x) + '</li>'); text.push('  - ' + plain(x)); };
  String(tpl || '').split(/\r?\n/).forEach(function (raw) {
    if (raw.trim() === '{speakers}') {
      v.speakers.forEach(function (sp) { bullet('**' + sp.label + ':** ' + sp.name + ' (' + sp.topic + ')' + (sp.me ? '  (you)' : '')); });
      if (!v.speakers.length) bullet('Speakers to be confirmed');
      return;
    }
    var line = fill(raw).trim();
    if (!line) { close(); return; }
    if (/^# /.test(line)) { close(); html.push((logoSrc ? '<div style="text-align:center;margin:0 0 6px"><img src="' + logoSrc + '" width="56" height="56" alt="" style="width:56px;height:56px"></div>' : '') + '<h1 style="font-size:19px;font-weight:bold;text-align:center;margin:0 0 4px">' + bold(line.slice(2)) + '</h1><hr style="border:0;border-top:1px solid #000;margin:0 0 12px">'); text.push(plain(line.slice(2)).toUpperCase(), ''); }
    else if (/^## /.test(line)) { close(); html.push('<p style="margin:10px 0 2px"><b><u>' + bold(line.slice(3)) + '</u></b></p>'); text.push('', plain(line.slice(3)).toUpperCase()); }
    else if (/^\* /.test(line)) bullet(line.slice(2));
    else if (/^> /.test(line)) { close(); html.push('<p style="margin:10px 28px;font-style:italic">' + bold(line.slice(2)) + '</p>'); text.push('', plain(line.slice(2)), ''); }
    else { close(); html.push('<p style="margin:0 0 8px">' + bold(line) + '</p>'); text.push(plain(line), ''); }
  });
  close();
  return {
    html: '<div style="font-family:Georgia,\'Times New Roman\',Times,serif;font-size:14px;line-height:1.4;color:#000;max-width:640px">' + html.join('') + '</div>',
    text: text.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  };
}

/** The talk assignment letter as a PDF (made from the same HTML as the email). */
function letterPdf_(t, html) {
  var page = '<html><head><meta charset="utf-8"><style>@page{margin:0.6in 0.75in}body{margin:0}</style></head><body>' + html + '</body></html>';
  var name = 'Talk assignment - ' + (t.speaker || 'speaker') + ' - ' + t.date + '.pdf';
  return Utilities.newBlob(page, 'text/html', 'letter.html').getAs('application/pdf').setName(name);
}

function buildTalkEmail_(t, which) {
  var s = getSettings_();
  var v = talkVars_(t, s);
  var fill = function (tpl) {
    return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return k !== 'speakers' && v[k] !== undefined ? v[k] : m; })
      .replace(/\n{3,}/g, '\n\n');
  };
  // Youth speakers: the letter goes to the youth with a parent copied, or to the parent if that's the only email.
  var own = String(t.email || '').trim(), parent = String(t.parentEmail || '').trim();
  var out = { to: own || parent, cc: own && parent && parent.toLowerCase() !== own.toLowerCase() ? parent : '', fromName: s.wardName + ' Bishopric' };
  var toParent = !!parent && (!own || out.cc);
  var parentLine = toParent ? 'Note to parents: we have invited ' + v.name + ' to give a short talk (or share a testimony) in sacrament meeting. Thank you for helping ' + v.name + ' prepare. The details are below.' : '';
  out.parentNote = parentLine;
  if (which === 'reminder') {
    out.subject = fill(s.reminderSubject);
    out.body = (parentLine ? parentLine + '\n\n' : '') + fill(s.reminderBody);
    return out;
  }
  var letter = renderLetter_(s.letterBody, v, 'data:image/png;base64,' + LOGO_PNG);
  out.subject = fill(s.letterSubject);
  out.body = letter.text;
  out.html = letter.html; // logo inline: for the app preview and the PDF
  out.emailHtml = renderLetter_(s.letterBody, v, 'cid:logo').html; // Gmail shows the logo as an inline image
  if (parentLine) {
    var note = '<p style="font-family:Georgia,serif;font-size:14px;margin:0 0 14px;padding:8px 12px;border:1px solid #999">' + esc_(parentLine) + '</p>';
    out.emailHtml = note + out.emailHtml;
    out.body = parentLine + '\n\n' + out.body;
  }
  return out;
}

/** Runs every morning (setup() adds the trigger): sends reminders to speakers whose talk is close. */
function dailyReminders() {
  var s = getSettings_();
  if (s.trainingEmail !== 'off' && today_().slice(8) !== '01' && isCouncilEve_(s)) { try { sendTrainingEmail_(s); } catch (err) { console.error('Training email (council): ' + err); } }
  if (s.trainingEmail !== 'off' && today_().slice(8) === '01') { try { sendTrainingEmail_(s); } catch (err) { console.error('Training email: ' + err); } }
  if (s.baptismEmail !== 'off') { try { baptismReminders_(s); } catch (err) { console.error('Baptism reminder: ' + err); } }
  if (String(s.finReview || '').toLowerCase() !== 'off' && today_().slice(8) === '01') { try { finReviewEmail_(s); } catch (err) { console.error('Finance review email: ' + err); } }
  if (Number(s.ymTeachRemind || 0) > 0) { try { ymTeachReminders_(s); } catch (err) { console.error('YM teaching reminder: ' + err); } }
  if (s.churchCal !== 'off') { try { churchYmSync_(s); } catch (err) { console.error('Church calendar sync: ' + err); } }
  if (String(s.bdayEmail || '').toLowerCase() !== 'off') { try { birthdayVisitEmail_(s); } catch (err) { console.error('Birthday visit email: ' + err); } }
  if (parseDate_(today_()).getDay() === 1) { try { calendarReminders_(s); } catch (err) { console.error('Calendar reminder: ' + err); } }
  if (s.tdEmail !== 'off') { try { tithingReminders_(s); } catch (err) { console.error('Tithing declaration email: ' + err); } }
  if (s.youthInterviewEmail !== 'off' && today_().slice(8) === '01') { try { youthInterviewEmails_(s); } catch (err) { console.error('Youth interview email: ' + err); } }
  if (s.firesideEmail !== 'off') { try { firesideReminders_(); } catch (err) { console.error('Fireside reminder: ' + err); } }
  var days = Number(s.reminderDays || 0);
  if (!days) return;
  var now = parseDate_(today_());
  rows_('talks').forEach(function (t) {
    if (!(t.email || t.parentEmail) || !t.sentAt || t.remindedAt) return;
    var d = parseDate_(t.date); if (!d) return;
    var left = Math.round((d - now) / 864e5);
    if (left >= 0 && left <= days) {
      try {
        var m = buildTalkEmail_(t, 'reminder');
        GmailApp.sendEmail(m.to, m.subject, m.body, m.cc ? { name: m.fromName, cc: m.cc } : { name: m.fromName });
        t.remindedAt = new Date().toISOString(); t.by = 'Automatic reminder';
        upsert_('talks', t);
      } catch (err) { console.error('Reminder failed for ' + t.speaker + ': ' + err); }
    }
  });
}

/* ------------------------------------------------------------------ 8-year-old baptisms (General Handbook 18.7, 31.2.3.1) */

/** Six weeks before a child of record turns 8: the ward clerk gets a reminder to print the Baptism and Confirmation form and
    get a parent's signature, and the bishop a reminder to interview (executive secretary copied to book it). After the
    baptism date, on Mondays, the clerk is reminded to record the baptism and confirmation in LCR until it's marked done. */
function baptismReminders_(s) {
  var t = today_(), people = rows_('people');
  var email = function (re) { return people.filter(function (p) { return re.test(String(p.role || '').trim()) && p.email; }).map(function (p) { return p.email; }); };
  var clerk = email(/^ward clerk$/i), bishop = email(/^bishop$/i), sec = email(/executive secretary/i);
  var ords = rows_('ordinances'), sent = [];
  var shift = function (iso, n) { return Utilities.formatDate(new Date(parseDate_(iso).getTime() + n * 864e5), tz_(), 'yyyy-MM-dd'); };
  rows_('children').forEach(function (c) {
    var b = String(c.birthday || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(b) || c.recorded) return;
    var eight = (Number(b.slice(0, 4)) + 8) + b.slice(4), formDue = shift(eight, -42);
    if (eight < shift(t, -120) || t < formDue) return;
    var k = talkName_(c.name);
    var bap = ords.filter(function (o) { return talkName_(o.person) === k && /baptism/i.test(o.kind || '') && !/cancel/i.test(o.status || ''); })[0];
    if (!c.notified && eight >= t) {
      var who = c.name + (c.parent ? ' (parent: ' + c.parent + ')' : '');
      if (clerk.length) GmailApp.sendEmail(clerk.join(','), 'Baptism record: ' + c.name + ' turns 8 on ' + eight,
        'Hi,\n\n' + who + ' turns 8 on ' + eight + '. Please print the Baptism and Confirmation form from LCR and have a parent sign it before the interview and baptism. Mark it done on the Baptisms tab of the ward app.\n\nAfter the baptism and confirmation, record them in LCR and upload the form.\n\nhttps://grandview-ward.github.io/secretary/\n\n' + s.wardName + ' ward app',
        { name: s.wardName + ' Bishopric' });
      if (bishop.length) GmailApp.sendEmail(bishop.join(','), 'Baptism interview: ' + c.name + ' turns 8 on ' + eight,
        'Bishop,\n\n' + who + ' turns 8 on ' + eight + ' and is ready for a baptism interview. The executive secretary will book a time' + (bap && bap.date ? ' before the baptism on ' + bap.date : '') + '.\n\nhttps://grandview-ward.github.io/secretary/\n\n' + s.wardName + ' ward app',
        { name: s.wardName + ' Bishopric', cc: sec.join(',') });
      c.notified = new Date().toISOString(); c.by = 'Automatic reminder'; upsert_('children', c); sent.push(c.name + ':6wk');
    }
    var baptized = bap && bap.date && bap.date < t;
    if (baptized && parseDate_(t).getDay() === 1 && clerk.length) {
      GmailApp.sendEmail(clerk.join(','), 'Record baptism: ' + c.name,
        'Hi,\n\n' + c.name + ' was baptized on ' + bap.date + '. Please record the baptism and confirmation in LCR (with the signed form) and mark it recorded on the Baptisms tab of the ward app.\n\nhttps://grandview-ward.github.io/secretary/\n\n' + s.wardName + ' ward app',
        { name: s.wardName + ' Bishopric' });
      sent.push(c.name + ':record');
    }
  });
  return sent;
}

/* ------------------------------------------------------------------ Young Men teaching */

/** General Conference Sundays: the first Sunday of April and October. */
function isConference_(d) { return d.getDay() === 0 && (d.getMonth() === 3 || d.getMonth() === 9) && d.getDate() <= 7; }

var FSY_CHAPTERS = ['God\u2019s plan is for you', 'God wants to communicate with you', 'You can help with God\u2019s work', 'Jesus Christ will help you',
  'Walk in God\u2019s light', 'Love God, love your neighbor', 'Ordinances and covenants give you access to God\u2019s blessings',
  'Temple ordinances and covenants give you greater access to God\u2019s blessings', 'You are blessed by priesthood keys and authority',
  'Your body is sacred', 'Truth will make you free', 'Jesus Christ brings joy'];

/** The Aaronic Priesthood quorum lesson for a Sunday (from 2027): one For the Strength of Youth chapter a month. The first
    Sunday studies the chapter, the middle Sundays use that month's magazine study helps, and the last Sunday is
    "Becoming a covenant son of God". Conference Sundays are skipped; a fifth Sunday is the bishopric's choice. */
function fsyLesson_(date) {
  var d = parseDate_(date), y = d.getFullYear(), m = d.getMonth(), sundays = [];
  for (var x = new Date(y, m, 1); x.getMonth() === m; x.setDate(x.getDate() + 1)) if (x.getDay() === 0 && !isConference_(x)) sundays.push(x.getDate());
  var i = sundays.indexOf(d.getDate()), last = sundays.length - 1, mm = ('0' + (m + 1)).slice(-2);
  var base = 'https://www.churchofjesuschrist.org/study/ftsoy/' + y + '/' + mm + '/fsy-lessons/', ch = (m + 1) + '. ' + FSY_CHAPTERS[m];
  if (i < 0) return {};
  if (i === 0) return { topic: 'FSY ch. ' + ch + ' (fast Sunday: study the chapter)', link: base + '01-fast-sunday?lang=eng' };
  if (i === last) return { topic: 'Becoming a covenant son of God (FSY ch. ' + (m + 1) + ')', link: base + '04b-fourth-sunday?lang=eng' };
  if (i <= 2) return { topic: 'FSY ch. ' + ch + ' (' + (i === 1 ? 'second' : 'third') + ' Sunday study help)', link: base + (i === 1 ? '02-second-sunday' : '03-third-sunday') + '?lang=eng' };
  return { topic: 'Extra Sunday this month: bishopric\u2019s choice (FSY ch. ' + (m + 1) + ' review)', link: 'https://www.churchofjesuschrist.org/study/ftsoy/' + y + '/' + mm + '?lang=eng' };
}

function ymTeachEmail_(t, s) {
  var first = String(t.name || '').replace(/^(brother|sister|bro\.?|sis\.?|elder)\s+/i, '').split(/\s+/)[0] || 'there';
  var sunday = parseDate_(t.date).getDay() === 0;
  var when = Utilities.formatDate(parseDate_(t.date), tz_(), 'EEEE, MMMM d') + (sunday ? ' in the Young Men class' : ' at ' + clock_(s.ymTime || '19:00'));
  var youth = t.youth === 'yes';
  var to = t.email || (youth ? t.parentEmail : '') || '';
  var cc = youth && t.email && t.parentEmail ? t.parentEmail : '';
  var body = 'Hi ' + first + ',\n\n' + 'Just a reminder that you\u2019re teaching at Young Men on ' + when + (!sunday && s.ymLocation ? ' (' + s.ymLocation + ')' : '') + '.' +
    (t.group && t.group !== 'All' ? '\nGroup: ' + t.group : '') + (t.topic ? '\nTopic: ' + t.topic : '') + (t.link ? '\nLesson: ' + t.link : '') + (t.notes ? '\n\n' + t.notes : '') +
    '\n\n' + (youth ? 'Plan for about 5\u201310 minutes. Share a scripture or a story, what it means to you, and your testimony. A leader is happy to help you prepare.' : 'Thank you for teaching our young men.') +
    '\n\nThank you!\n' + s.wardName + ' Young Men';
  return { to: to, cc: cc, subject: 'Reminder: you\u2019re teaching at Young Men ' + Utilities.formatDate(parseDate_(t.date), tz_(), 'EEEE'), body: (youth && !t.email && t.parentEmail ? 'Please pass this on to ' + first + '.\n\n' : '') + body, fromName: s.wardName + ' Young Men' };
}

/** The heads-up to the backup leader for a week. */
function ymBackupEmail_(t, s) {
  var first = String(t.backup || '').replace(/^(brother|sister|bro\.?|sis\.?|elder|bishop)\s+/i, '').split(/\s+/)[0] || 'there';
  var sunday = parseDate_(t.date).getDay() === 0;
  var when = Utilities.formatDate(parseDate_(t.date), tz_(), 'EEEE, MMMM d') + (sunday ? '' : ' at ' + clock_(s.ymTime || '19:00'));
  return { to: t.backupEmail || '', subject: 'Backup for Young Men ' + Utilities.formatDate(parseDate_(t.date), tz_(), 'EEEE'),
    body: 'Hi ' + first + ',\n\n' + t.name + ' is scheduled to teach in Young Men on ' + when + '. You\u2019re the backup that week, so please be ready to teach if he\u2019s away.' +
      (t.topic ? '\nTopic: ' + t.topic : '') + (t.link ? '\nLesson: ' + t.link : '') + '\n\nThank you!\n' + s.wardName + ' Young Men', fromName: s.wardName + ' Young Men' };
}

/** Each morning: email whoever is teaching at Young Men, ymTeachRemind days before (once). */
function ymTeachReminders_(s) {
  var days = Number(s.ymTeachRemind || 0), now = parseDate_(today_()), sent = [];
  rows_('ymteach').forEach(function (t) {
    if (!t.date || !t.name) return;
    var left = Math.round((parseDate_(t.date) - now) / 864e5);
    if (left < 0 || left > days) return;
    var changed = false;
    if (!t.remindedAt) {
      var m = ymTeachEmail_(t, s);
      if (m.to) { GmailApp.sendEmail(m.to, m.subject, m.body, m.cc ? { name: m.fromName, cc: m.cc } : { name: m.fromName }); t.remindedAt = new Date().toISOString(); sent.push(t.name); changed = true; }
    }
    if (t.backup && t.backupEmail && !t.backupRemindedAt) {
      var b = ymBackupEmail_(t, s);
      GmailApp.sendEmail(b.to, b.subject, b.body, { name: b.fromName }); t.backupRemindedAt = new Date().toISOString(); sent.push(t.backup + ' (backup)'); changed = true;
    }
    if (changed) { t.by = 'Automatic reminder'; upsert_('ymteach', t); }
  });
  return sent;
}

/* ------------------------------------------------------------------ birthday visits */

/** Birthdays to visit around a visit night: from 14 days before it to 6 days after, not yet visited for this birthday. */
function birthdaysFor_(night) {
  var n = parseDate_(night), y = n.getFullYear(), out = [];
  rows_('birthdays').forEach(function (b) {
    if (!/^\d{2}-\d{2}$/.test(b.md || '')) return;
    var best = null;
    [y - 1, y, y + 1].forEach(function (yy) { var d = new Date(yy, +b.md.slice(0, 2) - 1, +b.md.slice(3)); var diff = Math.round((d - n) / 864e5); if (diff >= -14 && diff <= 6) best = { d: d, diff: diff }; });
    if (!best) return;
    var since = Utilities.formatDate(new Date(best.d.getTime() - 30 * 864e5), tz_(), 'yyyy-MM-dd');
    if (b.visited && b.visited >= since) return;
    out.push({ name: b.name, date: Utilities.formatDate(best.d, tz_(), 'yyyy-MM-dd'), diff: best.diff });
  });
  return out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
}

/** The day before visit night: the bishopric gets the birthdays to visit that week. */
function birthdayVisitEmail_(s) {
  var night = parseDate_(today_()); night.setDate(night.getDate() + 1);
  if (night.getDay() !== Number(s.visitDay || 4)) return null;
  var date = Utilities.formatDate(night, tz_(), 'yyyy-MM-dd'), list = birthdaysFor_(date);
  if (!list.length) return null;
  var roles = String(s.bdayEmail || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
  var to = rows_('people').filter(function (p) { return p.email && roles.indexOf(String(p.role || '').trim().toLowerCase()) >= 0; }).map(function (p) { return p.email; });
  if (!to.length) return null;
  var visits = rows_('visits').filter(function (v) { return v.date === date && !/cancel/i.test(v.status || ''); });
  GmailApp.sendEmail(to.join(','), 'Birthday visits for ' + Utilities.formatDate(night, tz_(), 'EEEE, MMMM d'),
    'Birthdays to visit this week:\n\n' + list.map(function (b) { return '- ' + b.name + ' \u2014 ' + Utilities.formatDate(parseDate_(b.date), tz_(), 'MMM d') + (b.diff < 0 ? ' (passed)' : ''); }).join('\n') +
    (visits.length ? '\n\nAlready planned that night:\n' + visits.map(function (v) { return '- ' + (v.time ? clock_(v.time) + ' ' : '') + v.family + (v.purpose ? ' (' + v.purpose + ')' : ''); }).join('\n') : '') +
    '\n\nIf you\u2019re extending callings that night, they\u2019ll still be on next week\u2019s list until you mark them visited.\n\nPlan or check them off: https://grandview-ward.github.io/visits/\n\n' + s.wardName + ' ward app', { name: s.wardName + ' Bishopric' });
  return list.length;
}

/* ------------------------------------------------------------------ move-ins */

/** A new move-in recorded by the clerk becomes a "welcome them" action item for both Relief Society and Elders Quorum. */
function moveInWelcome_(m, who) {
  var when = m.date ? ' (moved in ' + Utilities.formatDate(parseDate_(m.date), tz_(), 'MMM d') + ')' : '';
  var due = Utilities.formatDate(new Date(parseDate_(today_()).getTime() + 14 * 864e5), tz_(), 'yyyy-MM-dd');
  ['Relief Society', 'Elders Quorum'].forEach(function (org) {
    var o = { id: Utilities.getUuid().slice(0, 8), org: org, task: 'Welcome ' + m.household + when + ': visit, learn their needs, and suggest ministering brothers/sisters', due: due, from: 'Ward clerk', updated: new Date().toISOString(), by: who };
    upsert_('orgactions', o);
  });
}

/* ------------------------------------------------------------------ Church calendar <-> Young Men */

/** The Church calendar feed the bishopric Google account subscribes to (calendar.churchofjesuschrist.org export). */
function churchCal_(s) {
  var key = String(s.churchCal || 'churchofjesuschrist').toLowerCase();
  return CalendarApp.getAllCalendars().filter(function (c) { return c.getId().toLowerCase().indexOf(key) >= 0 || String(c.getName()).toLowerCase().indexOf(key) >= 0; })[0] || null;
}

/** Young Men events on the Church calendar ("… - Grandview Ward - Young Men", Aaronic Priesthood quorums, combined youth). */
function isYmChurchEvent_(title) {
  var t = String(title || '');
  if (/-\s*(young women|primary|relief society|elders quorum|sunday school)\s*$/i.test(t)) return false;
  return /young men|aaronic|deacons? quorum|priests? quorum|teachers quorum|\bYM\b|-\s*youth\s*$/i.test(t);
}

/** Keeps Young Men activities in step with the Church calendar:
    - a Young Men activity on the Church calendar that isn't in the app yet is added to the Young Men page (and so to the
      bishopric Google Calendar);
    - one already planned in the app on the same date is linked to it (shown as "On Church calendar"), not duplicated. */
function churchYmSync_(s) {
  var cal = churchCal_(s); if (!cal) return { found: false };
  var from = parseDate_(today_()), to = new Date(from.getTime() + 120 * 864e5), added = [], marked = [];
  var rows = rows_('youngmen');
  cal.getEvents(from, to).forEach(function (ev) {
    var title = ev.getTitle();
    if (!isYmChurchEvent_(title)) return;
    var start = ev.isAllDayEvent() ? ev.getAllDayStartDate() : ev.getStartTime();
    var date = Utilities.formatDate(start, tz_(), 'yyyy-MM-dd'), uid = ev.getId();
    var name = String(title).replace(/\s+-\s+[^-]+\s+Ward\s+-\s+.*$/i, '').trim() || 'Young Men activity';
    var have = rows.filter(function (r) { return r.churchUid === uid; })[0] || rows.filter(function (r) { return r.date === date && !r.churchUid && !/cancel/i.test(r.status || ''); })[0];
    if (have) {
      if (!have.reserved || have.churchUid !== uid) { have.reserved = have.reserved || today_(); have.churchUid = uid; upsert_('youngmen', have); marked.push(date); }
      return;
    }
    var o = { date: date, activity: name, status: 'Planned', reserved: today_(), churchUid: uid, location: ev.getLocation() || '', notes: 'From the Church calendar' };
    if (!ev.isAllDayEvent()) { o.time = Utilities.formatDate(start, tz_(), 'HH:mm'); o.length = String(Math.max(15, Math.round((ev.getEndTime() - start) / 60000))); }
    rows.push(API.save('Church calendar', 'youngmen', o)); added.push(date);
  });
  return { found: true, added: added, marked: marked };
}

/* ------------------------------------------------------------------ yearly ward calendar */

/** Mondays: the calendar owner (ward clerk by default) gets the events in the next 60 days that aren't entered and
    reserved in the Church calendar yet, from the yearly ward calendar and the ward activities. */
function calendarReminders_(s) {
  var t = today_(), until = Utilities.formatDate(new Date(parseDate_(t).getTime() + 60 * 864e5), tz_(), 'yyyy-MM-dd');
  var role = String(s.calOwner || 'Ward Clerk').trim().toLowerCase();
  var to = rows_('people').filter(function (p) { return p.email && String(p.role || '').trim().toLowerCase() === role; }).map(function (p) { return p.email; });
  if (!to.length) return null;
  var list = rows_('wardcal').filter(function (e) { return e.reserve !== 'no' && !e.reserved && e.date >= t && e.date <= until; }).map(function (e) { return { date: e.date, title: e.title, org: e.org }; })
    .concat(rows_('activities').filter(function (a) { return !/cancel/i.test(a.status || '') && !a.reserved && a.date >= t && a.date <= until; }).map(function (a) { return { date: a.date, title: a.title, org: a.org }; }))
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  if (!list.length) return null;
  GmailApp.sendEmail(to.join(','), 'Ward calendar: ' + list.length + ' event' + (list.length > 1 ? 's' : '') + ' to reserve',
    'Hi,\n\nThese ward events in the next 60 days aren\u2019t on the Church calendar yet. Add each one to the ward calendar at calendar.churchofjesuschrist.org with the Grandview building as the location; that reserves the building and rooms.\n\n' +
    list.map(function (e) { return '- ' + e.date + ': ' + e.title + (e.org ? ' (' + e.org + ')' : ''); }).join('\n') +
    '\n\nThen mark each one reserved in the ward app: https://grandview-ward.github.io/calendar/\n\n' + s.wardName + ' ward app', { name: s.wardName + ' Bishopric' });
  return list.length;
}

/* ------------------------------------------------------------------ monthly financial statements */

/** On the 1st: remind the bishop and the counselor he works with to review last month's financial statements. */
function finReviewEmail_(s) {
  var want = String(s.finReview || 'Bishop, Second Counselor').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
  var to = rows_('people').filter(function (p) {
    return p.email && (want.indexOf(String(p.name || '').trim().toLowerCase()) >= 0 || want.indexOf(String(p.role || '').trim().toLowerCase()) >= 0);
  });
  if (!to.length) return null;
  var d = parseDate_(today_()), last = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  var month = Utilities.formatDate(last, tz_(), 'MMMM yyyy');
  GmailApp.sendEmail(to.map(function (p) { return p.email; }).join(','), 'Review the ' + month + ' financial statements',
    to.map(function (p) { return p.name; }).join(' and ') + ',\n\nA monthly reminder to review the ward\u2019s financial statements for ' + month +
    ' together in LCR (Finance): the unit financial statement and the expense details. Look over the budget, fast offerings and any expenses that need attention.\n\n' +
    'Once you\u2019ve reviewed them, mark it done on the Ward Clerk page (Tithing & reports): https://grandview-ward.github.io/clerk/\n\n' + s.wardName + ' ward app',
    { name: s.wardName + ' Bishopric' });
  return to.map(function (p) { return p.name; });
}

/* ------------------------------------------------------------------ tithing declaration (executive secretary) */

/** Each household this season: its appointment (an interview of type "Tithing declaration" in the season) and whether the
    donor statement went out. The statement is due a week before the appointment. */
function tithingStatus_(s) {
  s = s || getSettings_();
  var t = today_(), y = t.slice(0, 4), from = y + '-' + (s.tdStart || '09-01'), to = y + '-' + (s.tdEnd || '12-15');
  var appts = rows_('interviews').filter(function (i) { return /tithing/i.test(i.type || '') && !/cancel/i.test(i.status || '') && i.date >= y + '-01-01' && i.date <= y + '-12-31'; });
  var list = rows_('households').map(function (hh) {
    var k = talkName_(hh.name), a = appts.filter(function (i) { return talkName_(i.person) === k; }).sort(function (p, q) { return p.date < q.date ? -1 : 1; })[0];
    var sent = String(hh.statementSent || '').slice(0, 4) === y;
    var due = a ? Utilities.formatDate(new Date(parseDate_(a.date).getTime() - 7 * 864e5), tz_(), 'yyyy-MM-dd') : '';
    return { name: hh.name, appt: a, sent: sent, due: due, done: !!(a && (a.date < t || /done/i.test(a.status || ''))) };
  });
  return { from: from, to: to, year: y, list: list };
}

/** Executive secretary emails: the season opening (Sept 1), every Monday in season (statements due this week, who isn't
    booked), and Dec 1 (two weeks left). */
function tithingReminders_(s) {
  var t = today_(), st = tithingStatus_(s);
  if (t < st.from || t > st.to) return null;
  var monday = parseDate_(t).getDay() === 1, first = t === st.from, dec1 = t.slice(5) === '12-01';
  if (!monday && !first && !dec1) return null;
  var to = rows_('people').filter(function (p) { return /executive secretary/i.test(p.role || '') && p.email; }).map(function (p) { return p.email; });
  if (!to.length) return null;
  var weekOut = Utilities.formatDate(new Date(parseDate_(t).getTime() + 7 * 864e5), tz_(), 'yyyy-MM-dd');
  var statements = st.list.filter(function (x) { return x.appt && !x.sent && !x.done && x.due <= weekOut; });
  var unbooked = st.list.filter(function (x) { return !x.appt; });
  var booked = st.list.filter(function (x) { return x.appt; }).length, done = st.list.filter(function (x) { return x.done; }).length;
  if (monday && !first && !dec1 && !statements.length && !unbooked.length) return null;
  var lines = [];
  if (first) lines.push('Tithing declaration season is open. The bishop holds tithing declaration from now until ' + st.to + '. Please start booking households on his appointment nights.');
  if (dec1) lines.push('Two weeks left: the bishop needs to finish tithing declaration by ' + st.to + '.');
  lines.push(booked + ' of ' + st.list.length + ' households booked, ' + done + ' done.');
  var clerk = rows_('people').filter(function (p) { return /^ward clerk$/i.test(String(p.role || '').trim()) && p.email; }).map(function (p) { return p.email; });
  if (statements.length) {
    var stLines = statements.map(function (x) { return '- ' + x.name + ': appointment ' + x.appt.date + (x.appt.time ? ' ' + clock_(x.appt.time) : '') + ', statement by ' + x.due; }).join('\n');
    if (clerk.length) GmailApp.sendEmail(clerk.join(','), 'Donor statements to send: ' + statements.length,
      'Hi,\n\nPlease send these households their donor statements (at least a week before their tithing declaration appointment):\n\n' + stLines +
      '\n\nMark each one sent on the Ward Clerk page: https://grandview-ward.github.io/clerk/\n\n' + s.wardName + ' ward app', { name: s.wardName + ' Bishopric' });
    else lines.push('\nDonor statements to send (at least a week before the appointment):\n' + stLines);
  }
  if (unbooked.length) lines.push('\nNot booked yet (' + unbooked.length + '):\n' + unbooked.slice(0, 40).map(function (x) { return '- ' + x.name; }).join('\n') + (unbooked.length > 40 ? '\n...' : ''));
  if (monday && !first && !dec1 && !unbooked.length && clerk.length) return { statements: statements.length, unbooked: 0 };
  GmailApp.sendEmail(to.join(','), 'Tithing declaration: ' + (unbooked.length ? unbooked.length + ' households to book' : booked + ' of ' + st.list.length + ' booked'),
    'Hi,\n\n' + lines.join('\n') + '\n\nOpen the ward app: https://grandview-ward.github.io/secretary/\n\n' + s.wardName + ' ward app', { name: s.wardName + ' Bishopric' });
  return { statements: statements.length, unbooked: unbooked.length };
}

/* ------------------------------------------------------------------ youth interviews (General Handbook 31.3.1) */

/** Same rules as App.youthItems in assets/app.js: a birthday interview with the bishop, and one about 6 months later with the
    counselor over Young Men or Young Women (the bishop from the year the youth turns 16). */
function youthItems_(s) {
  s = s || getSettings_();
  var t = today_(), from = s.youthInterviewsFrom || '2026-12-01';
  var fmt = function (dt) { return Utilities.formatDate(dt, tz_(), 'yyyy-MM-dd'); };
  var plus = function (iso, days, months) {
    var x = parseDate_(iso);
    if (months) { var dd = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + months); x.setDate(Math.min(dd, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); }
    if (days) x.setDate(x.getDate() + days);
    return fmt(x);
  };
  var interviews = rows_('interviews'), out = [];
  rows_('youth').forEach(function (y) {
    var b = String(y.birthday || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(b)) return;
    var by = Number(b.slice(0, 4)), md = b.slice(5) === '02-29' ? '02-28' : b.slice(5), cands = [];
    [-1, 0, 1].forEach(function (k) { var bd = (Number(t.slice(0, 4)) + k) + '-' + md; cands.push({ kind: 'annual', date: bd }); cands.push({ kind: 'half', date: plus(bd, 0, 6) }); });
    ['annual', 'half'].forEach(function (kind) {
      var c = cands.filter(function (x) { return x.kind === kind && x.date >= from && plus(x.date, 45) >= t; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
      if (!c) return;
      var age = Number(c.date.slice(0, 4)) - by - (c.date.slice(5) < md ? 1 : 0);
      if (age < 11 || age > 18) return;
      var role = kind === 'annual' || Number(c.date.slice(0, 4)) >= by + 16 ? 'Bishop' : /women/i.test(y.org || '') ? (s.halfYW || 'Second Counselor') : (s.halfYM || 'First Counselor');
      var lo = plus(c.date, -60), hi = plus(c.date, 60), k = talkName_(y.name);
      var booked = interviews.some(function (i) { return talkName_(i.person) === k && /youth/i.test(i.type || '') && !/cancel/i.test(i.status || '') && i.date >= lo && i.date <= hi; });
      out.push({ name: y.name, phone: y.phone || '', kind: kind, date: c.date, turning: Number(c.date.slice(0, 4)) - by, role: role, booked: booked });
    });
  });
  return out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
}

/** On the 1st: each of the bishop and his counselors gets their youth interviews for this month and next that aren't booked yet,
    copied to the executive secretary, who books them. */
function youthInterviewEmails_(s) {
  var t = today_(), until = (function () { var x = parseDate_(t); x.setMonth(x.getMonth() + 2, 0); return Utilities.formatDate(x, tz_(), 'yyyy-MM-dd'); })();
  var people = rows_('people'), sec = people.filter(function (p) { return /executive secretary/i.test(p.role || '') && p.email; }).map(function (p) { return p.email; });
  var open = youthItems_(s).filter(function (x) { return !x.booked && x.date <= until; }), sent = [];
  ['Bishop', 'First Counselor', 'Second Counselor'].forEach(function (role) {
    var mine = open.filter(function (x) { return x.role === role; });
    var p = people.filter(function (q) { return new RegExp('^' + role + '$', 'i').test(String(q.role || '').trim()) && q.email; })[0];
    if (!mine.length || !p) return;
    var lines = mine.map(function (x) {
      return '- ' + x.name + ': ' + (x.kind === 'annual' ? 'birthday interview, turning ' + x.turning + ' on ' + x.date : '6-month interview, due around ' + x.date) + (x.phone ? ' (' + x.phone + ')' : '');
    });
    GmailApp.sendEmail(p.email, 'Youth interviews to schedule: ' + mine.length,
      (p.name ? p.name.split(' ')[0] + ',' : 'Hi,') + '\n\nThese youth interviews are yours this month and next and aren\u2019t booked yet:\n\n' + lines.join('\n') +
      '\n\nThe executive secretary will set up times, or book them in the ward app: https://grandview-ward.github.io/secretary/\n\n' + s.wardName + ' ward app',
      { name: s.wardName + ' Bishopric', cc: sec.join(',') });
    sent.push(role + ':' + mine.length);
  });
  return sent;
}

/* ------------------------------------------------------------------ quarterly youth fireside (bishop) */

/** First and last day (yyyy-MM-dd) of the quarter a date falls in. */
function quarter_(iso) {
  var y = Number(iso.slice(0, 4)), q = Math.floor((Number(iso.slice(5, 7)) - 1) / 3);
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var lastDay = new Date(y, q * 3 + 3, 0).getDate();
  return { from: y + '-' + pad(q * 3 + 1) + '-01', to: y + '-' + pad(q * 3 + 3) + '-' + pad(lastDay), name: 'Q' + (q + 1) + ' ' + y };
}

/** Emails the bishop: on the 1st of each month while this quarter's fireside isn't scheduled, and a week before it. */
function firesideReminders_() {
  var bishop = rows_('people').filter(function (p) { return /^bishop$/i.test((p.role || '').trim()) && p.email; })[0];
  if (!bishop) return null;
  var today = today_(), q = quarter_(today), now = parseDate_(today), sent = [];
  var live = rows_('firesides').filter(function (f) { return f.date && !/cancel/i.test(f.status || ''); });
  var link = '\n\nPlan it in the ward app: https://grandview-ward.github.io/calendar/';
  if (today.slice(8) === '01' && !live.some(function (f) { return f.date >= q.from && f.date <= q.to; })) {
    GmailApp.sendEmail(bishop.email, 'Youth fireside for ' + q.name + ' is not scheduled yet',
      'Bishop,\n\nA youth fireside with the Young Men and Young Women is held once a quarter, and it is the bishop\u2019s responsibility. Nothing is on the calendar yet for ' + q.name + '.' + link, { name: 'Grandview Ward' });
    sent.push(q.name);
  }
  live.forEach(function (f) {
    var left = Math.round((parseDate_(f.date) - now) / 864e5);
    if (f.remindedAt || left < 0 || left > 7) return;
    GmailApp.sendEmail(bishop.email, 'Youth fireside ' + (left === 0 ? 'today' : 'in ' + left + ' day' + (left > 1 ? 's' : '')),
      'Bishop,\n\nReminder: the youth fireside (Young Men and Young Women) is ' + f.date + (f.time ? ' at ' + clock_(f.time) : '') + '.\n' +
      [f.topic && 'Topic: ' + f.topic, f.speaker && 'Speaker: ' + f.speaker, f.location && 'Where: ' + f.location].filter(Boolean).join('\n') + link, { name: 'Grandview Ward' });
    f.remindedAt = new Date().toISOString(); f.by = 'Automatic reminder'; upsert_('firesides', f); sent.push(f.date);
  });
  return sent;
}

/* ------------------------------------------------------------------ Protecting Children and Youth training */

/** Training is due within a month of the calling and every 3 years after that. */
function trainingDue_() {
  var today = parseDate_(today_());
  return rows_('training').map(function (t) {
    var done = parseDate_(t.completed);
    if (!done) return { id: t.id, person: t.person, calling: t.calling, status: 'needed', due: '' };
    var due = new Date(done.getFullYear() + 3, done.getMonth(), done.getDate());
    var left = Math.round((due - today) / 864e5);
    var iso = Utilities.formatDate(due, tz_(), 'yyyy-MM-dd');
    return left < 0 ? { id: t.id, person: t.person, calling: t.calling, status: 'expired', due: iso }
      : left <= 60 ? { id: t.id, person: t.person, calling: t.calling, status: 'soon', due: iso } : null;
  }).filter(Boolean);
}

var PCY_LINK = 'https://www.churchofjesuschrist.org/callings/safety/protecting-children-and-youth?lang=eng';

function trainingEmail_(t) {
  var s = getSettings_();
  var first = String(t.person || '').replace(/^(brother|sister|bro\.?|sis\.?)\s+/i, '').split(/\s+/)[0] || 'there';
  var renew = !!t.completed;
  var sec = rows_('people').filter(function (p) { return /executive secretary/i.test(p.role || ''); })[0];
  var body = 'Hi ' + first + ',\n\n' +
    (renew
      ? 'Thank you for serving' + (t.calling ? ' as ' + t.calling : '') + '. Your Protecting Children and Youth training from ' + t.completed + ' needs to be renewed (it is good for 3 years). Could you take it again when you have a chance?'
      : 'Thank you for serving' + (t.calling ? ' as ' + t.calling : '') + '. Everyone who works with children or youth in the Church is asked to complete the Protecting Children and Youth training within a month of being called. Could you take it when you have a chance?') +
    '\n\nHow to do it:\n' +
    '1. Sign in to your Church Account first. It\u2019s the same login as LDS.org (now ChurchofJesusChrist.org), Gospel Library and Member Tools. You need to be signed in so your completion is recorded.\n' +
    '2. Open the training page and click the link to start the training:\n' + PCY_LINK + '\n' +
    '3. Go through to the end. It records automatically on your membership record.\n\n' +
    'If it says your membership record number isn\u2019t linked, add it in your Church Account settings under Membership (your number is in Member Tools or from the ward clerk).\n\n' +
    'Thank you!\n\n' +
    (sec && sec.name ? sec.name + '\nExecutive Secretary, ' : '') + s.wardName;
  return { to: t.email || '', subject: renew ? 'Please renew your Protecting Children and Youth training' : 'Please complete the Protecting Children and Youth training', body: body, fromName: s.wardName + ' Bishopric' };
}

/** Saturday before a ward council Sunday (1st/3rd by default), so the clerk brings the training list to council. */
function isCouncilEve_(s) {
  var d = parseDate_(today_()); if (d.getDay() !== 6) return false;
  var sun = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  var weeks = String(s.councilWeeks || '1,3').split(/[^0-9]+/).filter(Boolean).map(Number);
  return weeks.indexOf(Math.ceil(sun.getDate() / 7)) >= 0;
}

function sendTrainingEmail_(s) {
  var list = trainingDue_(); if (!list.length) return null;
  var people = rows_('people'), pick = function (re) { return people.filter(function (p) { return re.test(String(p.role || '').trim()) && p.email; }).map(function (p) { return p.email; }); };
  var to = pick(/^ward clerk$/i); if (!to.length) to = pick(/executive secretary/i);
  if (!to.length) return null;
  var line = function (t) { return '- ' + t.person + (t.calling ? ' (' + t.calling + ')' : '') + ': ' + (t.status === 'needed' ? 'has not taken it yet' : t.status === 'expired' ? 'expired ' + t.due : 'due by ' + t.due); };
  GmailApp.sendEmail(to.join(','), 'Protecting Children and Youth training: ' + list.length + ' to follow up', 'Hi,\n\nThese ward members need to take (or renew) the Protecting Children and Youth training:\n\n' + list.map(line).join('\n') +
    '\n\nThe training is at churchofjesuschrist.org/callings/safety. Please review this list at ward council. Once someone finishes, add the date on the Ward Clerk page (Training): https://grandview-ward.github.io/clerk/\n\n' + s.wardName + ' ward app', { name: s.wardName + ' Bishopric' });
  return to;
}

/* ------------------------------------------------------------------ calendar */

function calTitle_(kind, it) {
  if (kind === 'visits') return 'Visit: ' + (it.family || '') + (it.visitors ? ' (' + it.visitors + ')' : '');
  if (kind === 'youngmen') return 'Young Men: ' + (it.activity || 'Activity') + (it.leader ? ' (' + it.leader + ')' : '');
  if (kind === 'firesides') return 'Youth fireside (YM & YW)' + (it.topic ? ': ' + it.topic : '');
  return (it.type ? it.type + ': ' : 'Interview: ') + (it.person || '') + (it.interviewer ? ' (' + it.interviewer + ')' : '');
}

function syncCalendar_(kind, it) {
  if (getSettings_().calendar === 'off') return it;
  var old = it.id ? rows_(kind).filter(function (r) { return r.id === it.id; })[0] : null;
  it.eventId = (old && old.eventId) || it.eventId || '';
  var off = /cancel/i.test(it.status || '');
  var start = when_(it.date, it.time);
  if (off || !start) {
    if (it.eventId) { deleteEvent_(it.eventId); it.eventId = ''; }
    return it;
  }
  var end = new Date(start.getTime() + (Number(it.length) || (kind === 'interviews' ? 15 : 60)) * 60000);
  var desc = kind === 'youngmen' ? [it.leader && 'In charge: ' + it.leader, it.notes].filter(Boolean).join('\n')
    : kind === 'firesides' ? ['Bishop\u2019s responsibility. Young Men and Young Women together.', it.speaker && 'Speaker: ' + it.speaker, it.notes].filter(Boolean).join('\n') : '';
  var opts = { location: it.location || '', description: (desc ? desc + '\n\n' : '') + 'Planned in the ward bishopric app.' };
  try {
    var cal = CalendarApp.getDefaultCalendar();
    var ev = it.eventId ? cal.getEventById(it.eventId) : null;
    if (ev) { ev.setTitle(calTitle_(kind, it)); ev.setTime(start, end); ev.setLocation(opts.location); ev.setDescription(opts.description); }
    else { ev = cal.createEvent(calTitle_(kind, it), start, end, opts); it.eventId = ev.getId(); }
  } catch (err) { console.error('Calendar: ' + err); }
  return it;
}

function deleteEvent_(eventId, cal) {
  try { var ev = (cal || CalendarApp.getDefaultCalendar()).getEventById(eventId); if (ev) ev.deleteEvent(); }
  catch (err) { console.error('Calendar delete: ' + err); }
}

/** The separate ward activities calendar (made the first time it's needed). onlyIfMade: don't create it. */
function actCal_(onlyIfMade) {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('ACT_CAL_ID');
  var cal = id ? CalendarApp.getCalendarById(id) : null;
  if (!cal) { var same = CalendarApp.getCalendarsByName(ACT_CAL_NAME); cal = same && same[0]; }
  if (!cal && onlyIfMade) return null;
  if (!cal) cal = CalendarApp.createCalendar(ACT_CAL_NAME, { timeZone: ZONE, summary: getSettings_().wardName + ' ward activities (Relief Society, Elders Quorum and more). Kept by the ward app.' });
  if (cal.getId() !== id) props.setProperty('ACT_CAL_ID', cal.getId());
  return cal;
}

function actCalInfo_() {
  var id = PropertiesService.getScriptProperties().getProperty('ACT_CAL_ID');
  if (!id) return null;
  return { id: id, name: ACT_CAL_NAME,
    addLink: 'https://calendar.google.com/calendar/u/0?cid=' + Utilities.base64EncodeWebSafe(id).replace(/=+$/, ''),
    icalLink: 'https://calendar.google.com/calendar/ical/' + encodeURIComponent(id) + '/public/basic.ics' };
}

/** Puts a ward activity on the activities calendar (all-day when there's no time); canceled takes it off. */
function syncActivity_(it) {
  var cal = actCal_();
  var old = it.id ? rows_('activities').filter(function (r) { return r.id === it.id; })[0] : null;
  it.eventId = (old && old.eventId) || it.eventId || '';
  var ev = it.eventId ? cal.getEventById(it.eventId) : null;
  var day = parseDate_(it.date);
  if (/cancel/i.test(it.status || '') || !day) {
    if (ev) ev.deleteEvent();
    it.eventId = '';
    return it;
  }
  var title = (it.org && it.org !== 'Ward' && it.org !== 'Other' ? it.org + ': ' : '') + (it.title || 'Activity');
  var desc = [it.inCharge && 'In charge: ' + it.inCharge, it.notes].filter(Boolean).join('\n');
  var opts = { location: it.location || '', description: desc };
  var start = when_(it.date, it.time);
  try {
    if (start) {
      var end = when_(it.date, it.endTime) || new Date(start.getTime() + 90 * 60000);
      if (end <= start) end = new Date(start.getTime() + 90 * 60000);
      if (ev && ev.isAllDayEvent()) { ev.deleteEvent(); ev = null; }
      if (ev) ev.setTime(start, end); else ev = cal.createEvent(title, start, end, opts);
    } else {
      var d = when_(it.date, '00:00');
      if (ev && !ev.isAllDayEvent()) { ev.deleteEvent(); ev = null; }
      if (ev) ev.setAllDayDates(d, new Date(d.getTime() + 864e5)); else ev = cal.createAllDayEvent(title, d, opts);
    }
    ev.setTitle(title); ev.setLocation(opts.location); ev.setDescription(opts.description);
    it.eventId = ev.getId();
  } catch (err) { console.error('Activities calendar: ' + err); }
  return it;
}

/* ------------------------------------------------------------------ sheet helpers */

var SHEET_ID = '1xIW1sfUvPhbp0FEY3lYjm6ni8kavyMKCOMmhLHFIY-c'; // the "Grandview Ward App" sheet in the bishopric Drive
function ss_() { return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SHEET_ID); }
function tz_() { return ZONE; }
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
  TABLES[kind].forEach(function (k) { if (obj[k] !== undefined && obj[k] !== null) o[k] = String(obj[k]).slice(0, kind === 'welfare' ? 40000 : 5000); });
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

/** A date (yyyy-mm-dd) plus a time ("19:00" or "7:00 PM") as a moment in Idaho Falls time. */
function when_(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return null;
  var m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(String(time || '').trim());
  if (!m) return null;
  var h = Number(m[1]);
  if (m[3]) h = h % 12 + (/pm/i.test(m[3]) ? 12 : 0);
  return Utilities.parseDate(date + ' ' + (h < 10 ? '0' : '') + h + ':' + m[2], ZONE, 'yyyy-MM-dd HH:mm');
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
  ScriptApp.getProjectTriggers().forEach(function (tr) { if (tr.getHandlerFunction() === 'sundayArchive') ScriptApp.deleteTrigger(tr); });
  ScriptApp.newTrigger('sundayArchive').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(21).create();
  ScriptApp.getProjectTriggers().forEach(function (tr) { if (tr.getHandlerFunction() === 'weeklySpeakerAlerts') ScriptApp.deleteTrigger(tr); });
  ScriptApp.newTrigger('weeklySpeakerAlerts').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).create();
  CalendarApp.getDefaultCalendar(); GmailApp.getAliases(); DriveApp.getRootFolder(); // ask for permissions now
  actCal_(); // the separate ward activities calendar
  if (!PropertiesService.getScriptProperties().getProperty('PASSCODE')) {
    console.warn('Remember to add a PASSCODE in Project Settings > Script Properties before using the app.');
  }
  console.log('Setup done. Now Deploy > New deployment > Web app.');
}

/* ------------------------------------------------------------------ Sunday agenda archive */

/** Runs Sunday night (setup() adds the trigger): saves that day's conducting agenda to Drive. */
function sundayArchive() {
  try { API.archiveAgenda('Automatic Sunday save', today_()); }
  catch (err) { console.error('Agenda archive: ' + err); }
}

function talkName_(n) { return String(n || '').toLowerCase().replace(/\b(brother|sister|bro\.?|sis\.?|elder|bishop|president|pres\.?)\b/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); }

/* ------------------------------------------------------------------ meeting minutes in Drive */

function childFolder_(parent, name) {
  var it = parent ? parent.getFolders() : DriveApp.getFolders(), re = new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
  while (it.hasNext()) { var f = it.next(); if (re.test(f.getName().trim())) return f; }
  return parent ? parent.createFolder(name) : DriveApp.createFolder(name);
}
function topFolder_(name) { var it = DriveApp.getFoldersByName(name); return it.hasNext() ? it.next() : DriveApp.createFolder(name); }

var MINUTES_NOTE = 'Minutes are for decisions and assignments. Personal, welfare, worthiness or other confidential matters are not written here.';

function minutesSection_(kind, date) {
  var nice = Utilities.formatDate(parseDate_(date), tz_(), 'EEEE, MMMM d, yyyy');
  var m = kind === 'council' ? rows_('meetings').filter(function (x) { return x.type === 'Ward Council' && x.date === date; })[0] || {} : {};
  var lines = kind === 'council'
    ? [['h', nice], ['p', 'Attending: '], ['p', 'Opening prayer: ' + (m.prayer || '')], ['p', 'Spiritual thought: ' + (m.thought || '')], ['p', 'Review of last minutes and assignments: '],
       ['p', 'Agenda items (decisions only): ' + (m.items ? '\n' + m.items : '')], ['p', 'Assignments (who / what / by when): '], ['p', 'Closing prayer: ']]
    : [['h', nice], ['p', 'Attending: '], ['p', 'Prayer / spiritual thought: '], ['p', 'Review of last week\u2019s assignments: '], ['p', 'Calendar and upcoming ordinances: '],
       ['p', 'Callings and releases (calling and decision only): '], ['p', 'New assignments (who / what / by when): ']];
  return { heading: nice, lines: lines };
}

function minutesDoc_(kind, date) {
  var d = parseDate_(date), yr = String(d.getFullYear()), q = Math.floor(d.getMonth() / 3) + 1;
  var folder = kind === 'council'
    ? childFolder_(childFolder_(topFolder_('Ward Council'), yr), 'Q' + q)
    : childFolder_(topFolder_('Bishopric Meeting'), 'Minutes');
  var name = kind === 'council' ? 'Ward Council Minutes ' + (d.getMonth() + 1) + '/' + d.getDate() + '/' + yr : 'Bishopric Meeting Minutes ' + yr;
  var sec = minutesSection_(kind, date), H2 = (DocumentApp.ParagraphHeading || {}).HEADING2, created = false;
  var it = folder.getFilesByName(name), doc;
  if (it.hasNext()) doc = DocumentApp.openById(it.next().getId());
  else {
    doc = DocumentApp.create(name); created = true;
    var b0 = doc.getBody(), p0 = b0.getParagraphs()[0];
    p0.setText(name); p0.editAsText().setBold(true).setFontSize(16);
    b0.appendParagraph(MINUTES_NOTE).editAsText().setFontSize(9).setBold(false);
    DriveApp.getFileById(doc.getId()).moveTo(folder);
  }
  var body = doc.getBody();
  if (body.getText().indexOf(sec.heading) < 0) {
    // newest meeting on top: right after the title and the note
    var at = Math.min(2, body.getParagraphs().length);
    sec.lines.forEach(function (ln) {
      var p = body.insertParagraph ? body.insertParagraph(at++, ln[1]) : body.appendParagraph(ln[1]);
      if (ln[0] === 'h') { if (p.setHeading && H2) p.setHeading(H2); p.editAsText().setBold(true).setFontSize(13); }
      else { var label = ln[1].split(':')[0]; p.editAsText().setFontSize(11).setBold(false); if (label.length < ln[1].length) p.editAsText().setBold(0, label.length, true); }
    });
    if (body.insertParagraph) body.insertParagraph(at, '');
  }
  if (doc.saveAndClose) doc.saveAndClose();
  if (kind === 'council') {
    var mt = rows_('meetings').filter(function (x) { return x.type === 'Ward Council' && x.date === date; })[0] || { id: Utilities.getUuid().slice(0, 8), type: 'Ward Council', date: date };
    if (mt.minutesDoc !== doc.getUrl()) { mt.minutesDoc = doc.getUrl(); mt.updated = new Date().toISOString(); upsert_('meetings', mt); }
  }
  return { url: doc.getUrl(), name: name, created: created };
}

/** Sacrament Meeting / Conducting Agenda / YYYY / Qn, matching the folders already in Drive (made if missing). */
function agendaFolder_(date) {
  var d = parseDate_(date);
  var child = function (parent, test, make) {
    var it = parent ? parent.getFolders() : DriveApp.getFolders();
    while (it.hasNext()) { var f = it.next(); if (test(f.getName())) return f; }
    return parent ? parent.createFolder(make) : DriveApp.createFolder(make);
  };
  var top = null, all = DriveApp.getFoldersByName('Sacrament Meeting');
  while (all.hasNext() && !top) { var f = all.next(); if (f.getFoldersByName('Conducting Agenda').hasNext()) top = f; }
  if (!top) { all = DriveApp.getFoldersByName('Sacrament Meeting'); top = all.hasNext() ? all.next() : DriveApp.createFolder('Sacrament Meeting'); }
  var ca = child(top, function (n) { return /^conducting agenda$/i.test(n.trim()); }, 'Conducting Agenda');
  var yr = String(d.getFullYear()), q = Math.floor(d.getMonth() / 3) + 1;
  var y = child(ca, function (n) { return n.trim() === yr; }, yr);
  return child(y, function (n) { return new RegExp('^q\\s*' + q + '$', 'i').test(n.trim()); }, 'Q' + q);
}

function agendaData_(date) {
  var s = getSettings_();
  var day = rows_('sundays').filter(function (r) { return r.date === date; })[0] || {};
  var d = parseDate_(date);
  var fast = day.fast === 'yes' || (day.fast !== 'no' && d.getDay() === 0 && d.getDate() <= 7);
  var conducting = day.conducting || conductorFor_(date, s);
  var bishop = rows_('people').filter(function (p) { return /^bishop$/i.test(p.role || ''); })[0];
  return {
    s: s, day: day, fast: fast, conducting: conducting || '', presiding: day.presiding || (bishop ? bishop.name : ''),
    talks: rows_('talks').filter(function (t) { return t.date === date; }).sort(function (a, b) { return (Number(a.order) || 9) - (Number(b.order) || 9); }),
    calls: rows_('callings').filter(function (c) { return c.sustainDate === date && !/declined/i.test(c.status || ''); })
  };
}

/** Builds the agenda as a Google Doc in the right folder. Returns its link. */
function writeAgendaDoc_(date) {
  var a = agendaData_(date), day = a.day, d = parseDate_(date);
  var name = (d.getMonth() + 1) + '/' + d.getDate() + '/' + String(d.getFullYear()).slice(2);
  var folder = agendaFolder_(date);
  var TAG = 'Saved by the ward bishopric app', title = name;
  [name, name + ' (app)'].forEach(function (nm) {
    var it = folder.getFilesByName(nm);
    while (it.hasNext()) { var f = it.next(); if (f.getDescription() === TAG) { f.setTrashed(true); } else if (nm === name) { title = name + ' (app)'; } }
  });
  var doc = DocumentApp.create(title), body = doc.getBody();
  body.setMarginTop(36).setMarginBottom(36).setMarginLeft(50).setMarginRight(50);
  var blank = '__________';
  var v = function (x) { return x ? String(x) : blank; };
  var list = function (arr) { return arr.map(function (c) { return c.person + ' (' + c.calling + ')'; }).join('; '); };
  var P = function (label, text, opts) {
    opts = opts || {};
    var p = body.appendParagraph((label ? label + ' ' : '') + (text || ''));
    p.setSpacingAfter(4).setSpacingBefore(0);
    var t = p.editAsText(); t.setFontSize(11).setBold(false);
    if (label) t.setBold(0, label.length - 1, true);
    if (opts.center) p.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    if (opts.indent) p.setIndentStart(18).setIndentFirstLine(18);
    if (opts.bold) t.setBold(true);
    return p;
  };
  body.clear();
  var h = body.getParagraphs()[0];
  h.setText((a.s.wardName || 'Grandview Ward') + ' Sacrament Meeting – Agenda');
  h.setAlignment(DocumentApp.HorizontalAlignment.CENTER).editAsText().setBold(true).setFontSize(14);
  P('', 'Conducting: ' + v(a.conducting) + ' | Presiding: ' + v(a.presiding) + ' | Date: ' + name + (a.fast ? ' | Fast & Testimony Meeting' : ''), { center: true });
  P('', '1. Greeting and Welcome (new members and visitors)');
  P('', '2. Acknowledge Visiting Authorities: ' + v(day.visiting));
  P('', '3. Acknowledge the Organist and Chorister: ' + v([day.organist, day.chorister].filter(Boolean).join(' / ')));
  if (day.announcements) P('Announcements:', day.announcements);
  P('Opening Hymn:', v(day.openingHymn) + '     Invocation: ' + v(day.invocation));
  P('Stake Business:', day.stakeBusiness || '');
  P('Ward Business:', 'Name & Position');
  var rel = a.calls.filter(function (c) { return c.kind === 'Release'; }), sus = a.calls.filter(function (c) { return c.kind !== 'Release'; });
  P('Releases:', '“We have released the following individuals: ' + (rel.length ? list(rel) : blank) + '. We propose that they be given a vote of thanks for their service. All those who wish to express their appreciation may manifest it by the uplifted hand.”', { indent: true });
  P('Sustainings:', '“We have called the following individuals and ask that they stand and remain standing until vote has been taken: ' + (sus.length ? list(sus) : blank) + '. We propose that they be sustained. Those in favor may manifest it by the uplifted hand.” [Wait for vote]. “Those opposed, if any, may manifest it.” [Wait for vote]. “Thank you. Please be seated.”', { indent: true });
  var nm = String(day.newMembers || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
  P('Present Names of New Ward Members (see membership record printout):', '“We have received the membership records for the following individuals, and would ask that they stand as their name is called: ' + (nm.length ? nm.join('; ') : blank) + '. All those who can accept these members in full fellowship in the ward, please show it by the uplifted hand.”', { indent: true });
  var pr = String(day.priesthood || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
  var ordain = function (who, office) {
    office = String(office || 'deacon').toLowerCase().trim();
    var tail = ' Those in favor may show it by the uplifted hand. [Pause briefly.] Those opposed, if any, may also show it. [Pause briefly.]”';
    if (/elder/.test(office)) return '“We propose that ' + who + ' receive the Melchizedek Priesthood and be ordained an elder.' + tail;
    if (/deacon/.test(office)) return '“We propose that ' + who + ' receive the Aaronic Priesthood and be ordained a deacon.' + tail;
    return '“We propose that ' + who + ' be ordained ' + (/^[aeiou]/.test(office) ? 'an ' : 'a ') + office + ' in the Aaronic Priesthood.' + tail;
  };
  if (pr.length) pr.forEach(function (l, i) { var parts = l.split('|'), who = parts[0].trim(); P(i ? '' : 'Priesthood sustaining:', 'We ask that ' + who + ' stand. ' + ordain(who, parts[1]), { indent: true }); });
  else P('Priesthood sustaining:', 'We ask that brother ' + blank + ' stand. ' + ordain('[name]', 'deacon'), { indent: true });
  P('Bishop’s Items:', day.bishopItems || '');
  P('Other (baby blessings / confirmations):', String(day.other || '').split('\n').filter(Boolean).join('; '));
  if (day.notes) P('Notes:', day.notes);
  P('Sacrament Hymn:', v(day.sacramentHymn));
  P('', 'Administration of the Sacrament', { center: true, bold: true });
  P('', '(REMEMBER TO UNMUTE ZOOM)', { center: true, bold: true });
  P('', '“We thank you for your reverence during the sacrament.” Present Sacrament Program', { center: true });
  P('The balance of the program will go as follows:', '');
  if (a.fast) P('', 'Bearing of testimonies.', { indent: true });
  else if (day.programNotes) P('', day.programNotes, { indent: true });
  else if (!a.talks.length) P('', '1. ' + blank, { indent: true });
  else {
    var half = Math.ceil(a.talks.length / 2), k = 1;
    var sp = function (t) { P('', (k++) + '. ' + t.speaker + (t.topic ? ' — ' + t.topic : '') + (t.minutes ? ' (' + t.minutes + ' min)' : ''), { indent: true }); };
    a.talks.slice(0, half).forEach(sp);
    if (day.intermediate) P('', (k++) + '. ' + (a.talks.length > 1 ? 'Intermediate hymn: ' : 'Musical number: ') + day.intermediate, { indent: true });
    a.talks.slice(half).forEach(sp);
  }
  P('Closing Hymn:', v(day.closingHymn) + '     Benediction: ' + v(day.benediction));
  doc.saveAndClose();
  var file = DriveApp.getFileById(doc.getId()); file.setDescription(TAG); file.moveTo(folder);
  return { url: doc.getUrl(), name: title, folder: folder.getName() };
}

/* ------------------------------------------------------------------ speaker reminders to the bishopric */

/** Who is over a Sunday: the monthly conducting rotation in Settings. */
function conductorFor_(date, s) {
  s = s || getSettings_();
  var d = parseDate_(date); if (!d) return '';
  var names = String(s.conductOrder || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  var m0 = /^(\d{4})-(\d{2})/.exec(s.conductStart || '');
  if (!names.length || !m0) return '';
  var diff = (d.getFullYear() * 12 + d.getMonth() + 1) - (Number(m0[1]) * 12 + Number(m0[2]));
  return names[((diff % names.length) + names.length) % names.length];
}

/** Sundays in the next N weeks with no speakers (skipping fast Sundays and special programs), grouped by who is over that month. */
function speakerGaps_(weeks) {
  var s = getSettings_(), today = parseDate_(today_());
  var sundays = rows_('sundays'), talks = rows_('talks'), topics = rows_('topics'), people = rows_('people');
  var out = {};
  var d = new Date(today.getTime()); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  for (var i = 0; i < weeks; i++, d.setDate(d.getDate() + 7)) {
    var iso = Utilities.formatDate(d, ZONE, 'yyyy-MM-dd');
    var day = sundays.filter(function (r) { return r.date === iso; })[0] || {};
    var fast = day.fast === 'yes' || (day.fast !== 'no' && d.getDate() <= 7);
    if (fast || day.programNotes) continue;
    if (talks.some(function (t) { return t.date === iso && t.speaker; })) continue;
    var who = conductorFor_(iso, s);
    var p = people.filter(function (x) { return x.name === who; })[0] || {};
    var topic = (topics.filter(function (t) { return t.date === iso; })[0] || {}).topic || '';
    var key = who || '(no one assigned)';
    (out[key] = out[key] || { name: who, email: p.email || '', sundays: [] }).sundays.push({ date: iso, topic: topic });
  }
  return Object.keys(out).map(function (k) { return out[k]; });
}

function sendSpeakerAlerts_(send) {
  var s = getSettings_(), weeks = Number(s.speakerAlertWeeks || 3), res = [];
  speakerGaps_(weeks).forEach(function (g) {
    var lines = g.sundays.map(function (x) {
      return '  • ' + Utilities.formatDate(parseDate_(x.date), ZONE, 'EEEE, MMMM d') + (x.topic ? ' — topic: ' + x.topic : '');
    });
    var first = (g.name || '').replace(/^(bishop|brother)\s+/i, '');
    var subject = 'Reminder: speakers needed for ' + (g.sundays.length > 1 ? g.sundays.length + ' Sundays' : Utilities.formatDate(parseDate_(g.sundays[0].date), ZONE, 'MMM d'));
    var body = 'Hi ' + (g.name || 'there') + ',\n\n' +
      'This is a friendly reminder from the ' + s.wardName + ' bishopric app. The following Sunday' + (g.sundays.length > 1 ? 's' : '') +
      ' in your month still ' + (g.sundays.length > 1 ? 'don’t' : 'doesn’t') + ' have speakers assigned:\n\n' + lines.join('\n') + '\n\n' +
      'Please line up speakers and send their invitations from the app so they have plenty of time to prepare, and so we don’t forget anyone.\n\n' +
      'Open Talks: https://grandview-ward.github.io/talks/\n\n' +
      'Thanks, ' + (first ? 'Brother ' + first : '') + '!\n— ' + s.wardName + ' Bishopric app';
    var r = { name: g.name, email: g.email, sundays: g.sundays.map(function (x) { return x.date; }), sent: false };
    if (send && g.email && s.speakerAlerts !== 'off') { GmailApp.sendEmail(g.email, subject, body, { name: s.wardName + ' Bishopric' }); r.sent = true; }
    res.push(r);
  });
  return res;
}

/** Runs Monday mornings (setup() adds the trigger). */
function weeklySpeakerAlerts() {
  try { console.log(JSON.stringify(sendSpeakerAlerts_(true))); }
  catch (err) { console.error('Speaker alerts: ' + err); }
}
