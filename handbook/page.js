/* Handbook: links to the official General Handbook on churchofjesuschrist.org (always the current version),
   a search box, and the chapters bishoprics use most. Nothing is copied into the app. */
(function () {
  var h = App.h;
  var SITE = 'https://www.churchofjesuschrist.org/study/manual/general-handbook';
  /* Chapter web addresses, read from the handbook's contents page. A chapter not listed opens the contents page. */
  var SLUG = {0: '0-introductory-overview', 1: '1-work-of-salvation-and-exaltation', 2: '2-supporting-individuals-and-families', 3: '3-priesthood-principles', 4: '4-leadership-in-the-church-of-jesus-christ', 5: '5-general-and-area-leadership', 6: '6-stake-leadership', 7: '7', 8: '8-elders-quorum', 9: '9-relief-society', 10: '10-aaronic-priesthood', 11: '11-young-women', 12: '12-primary', 13: '13-sunday-school', 14: '14-single-members', 15: '15-seminaries-and-institutes', 16: '16-living-the-gospel', 17: '17-teaching-the-gospel', 18: '18-priesthood-ordinances-and-blessings', 19: '19-music', 20: '20-activities', 21: '21-ministering', 22: '22-providing-for-temporal-needs', 23: '23', 24: '24', 25: '25-temple-and-family-history-work', 26: '26-temple-recommends', 27: '27-temple-ordinances-for-the-living', 28: '28', 29: '29-meetings-in-the-church', 30: '30-callings-in-the-church', 31: '31', 32: '32-repentance-and-membership-councils', 33: '33-records-and-reports', 34: '34-finances-and-audits', 35: '35', 36: '36-creating-changing-and-naming-new-units', 37: '37-specialized-stakes-wards-and-branches', 38: '38-church-policies-and-guidelines'};
  var CH = [
    ['Doctrinal Foundation', [[0, 'Introductory Overview'], [1, 'God’s Plan and Your Role in His Work of Salvation and Exaltation'], [2, 'Supporting Individuals and Families in God’s Work of Salvation and Exaltation'], [3, 'Priesthood Principles'], [4, 'Leadership and Councils in the Church of Jesus Christ']]],
    ['Church Organization', [[5, 'General and Area Leadership'], [6, 'Stake Leadership'], [7, 'The Bishopric'], [8, 'Elders Quorum'], [9, 'Relief Society'], [10, 'Aaronic Priesthood Quorums'], [11, 'Young Women'], [12, 'Primary'], [13, 'Sunday School'], [14, 'Single Members'], [15, 'Seminaries and Institutes of Religion']]],
    ['Living the Gospel', [[16, 'Living the Gospel of Jesus Christ'], [17, 'Teaching the Gospel'], [18, 'Performing Priesthood Ordinances, Including Blessings'], [19, 'Music'], [20, 'Activities']]],
    ['Caring for Those in Need', [[21, 'Ministering'], [22, 'Providing for Temporal Needs and Building Self-Reliance']]],
    ['Inviting All to Receive the Gospel', [[23, 'Sharing the Gospel and Strengthening New and Returning Members'], [24, 'Missionary Recommendations and Service']]],
    ['Uniting Families for Eternity', [[25, 'Uniting Families for Eternity through Temple and Family History Work'], [26, 'Temple Recommends'], [27, 'Temple Ordinances for the Living'], [28, 'Temple Ordinances for the Deceased']]],
    ['Church Administration', [[29, 'Meetings in the Church'], [30, 'Callings in the Church'], [31, 'Interviews and Other Meetings with Members'], [32, 'Repentance and Church Membership Councils'], [33, 'Records and Reports'], [34, 'Finances and Audits'], [35, 'Care and Use of Meetinghouses'], [36, 'Creating, Changing, and Naming New Units'], [37, 'Specialized Stakes, Wards, and Branches'], [38, 'Church Policies and Guidelines']]]
  ];
  var TOP = [7, 30, 29, 18, 26, 31, 22, 32, 38];
  var showAll = false;

  function url(n) { return SLUG[n] ? SITE + '/' + SLUG[n] + '?lang=eng' : SITE + '?lang=eng'; }
  function title(n) { var t = ''; CH.forEach(function (g) { g[1].forEach(function (c) { if (c[0] === n) t = c[1]; }); }); return t; }
  function link(n) {
    return h('a', { class: 'row', href: url(n), target: '_blank', rel: 'noopener' },
      h('div', { style: 'width:34px;flex:none;font:700 1.15rem/1 var(--display);color:var(--accent-dark)' }, String(n)),
      h('div', { class: 'rt' }, h('b', null, title(n))), h('i', { class: 'go' }, '›'));
  }

  function search(q, where) {
    q = (q || '').trim(); if (!q) return;
    var u = where === 'church'
      ? 'https://www.churchofjesuschrist.org/search?query=' + encodeURIComponent(q + ' general handbook')
      : 'https://www.google.com/search?q=' + encodeURIComponent('site:churchofjesuschrist.org/study/manual/general-handbook ' + q);
    window.open(u, '_blank', 'noopener');
  }

  App.start('handbook', function () {
    var box = h('input', { class: 'in', type: 'search', placeholder: 'e.g. baby blessing, temple recommend, ward council', enterkeyhint: 'search', 'aria-label': 'Search the handbook' });
    var form = h('form', { class: 'card', onsubmit: function (e) { e.preventDefault(); search(box.value); } },
      h('h3', null, 'Search the handbook'), box,
      h('div', { class: 'chips' }, h('button', { class: 'btn primary', type: 'submit' }, 'Search'),
        h('button', { class: 'btn', type: 'button', onclick: function () { search(box.value, 'church'); } }, 'Search on Church site')),
      h('div', { class: 'muted', style: 'font-size:.82rem' }, 'Searches only the General Handbook and opens the results in a new tab.'));
    return [
      App.header('Handbook', 'General Handbook'),
      form,
      h('div', { class: 'hd' }, h('h2', null, 'Most used by bishoprics')),
      h('div', { class: 'rows' }, TOP.map(link)),
      h('div', { class: 'hd' }, h('h2', null, 'All chapters'), h('button', { class: 'btn sm', onclick: function () { showAll = !showAll; App.paint(); } }, showAll ? 'Hide' : 'Show all 39')),
      showAll ? CH.map(function (g) { return [h('div', { class: 'grp' }, g[0]), h('div', { class: 'rows' }, g[1].map(function (c) { return link(c[0]); }))]; }) : null,
      h('div', { class: 'rows' },
        h('a', { class: 'row', href: SITE + '/summary-of-recent-updates?lang=eng', target: '_blank', rel: 'noopener' }, h('div', { class: 'rt' }, h('b', null, 'Summary of recent updates'), h('small', null, 'What changed lately')), h('i', { class: 'go' }, '›')),
        h('a', { class: 'row', href: SITE + '?lang=eng', target: '_blank', rel: 'noopener' }, h('div', { class: 'rt' }, h('b', null, 'Full table of contents'), h('small', null, 'churchofjesuschrist.org')), h('i', { class: 'go' }, '›'))),
      h('p', { class: 'muted', style: 'font-size:.82rem;margin:0' }, 'Links open the official, current General Handbook on churchofjesuschrist.org. It’s also in the Gospel Library app under Handbooks and Callings.')
    ];
  });
})();
