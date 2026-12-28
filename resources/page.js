/* Resources: community help in Idaho Falls. The list itself is HELP in assets/app.js (also shown on RS & EQ and Welfare). */
App.start('resources', function () {
  return [App.header('Resources', 'Local help in Idaho Falls')].concat(App.papers ? [App.papers(['member'])] : [], App.resources());
});
