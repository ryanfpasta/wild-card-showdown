/* Ballpark - phone + host screens */
(function () {
  'use strict';
  var WCS = window.WCS, esc = WCS.esc;

  function qcard(g, small) {
    return '<div class="sub">Question ' + (g.index + 1) + ' of ' + g.total + '</div>' +
      '<div class="card qcard ballpark' + (small ? ' small' : '') + '"><span class="corner">' + esc(g.category) + '</span>' + esc(g.q) + '</div>';
  }

  // the number line: every guess from lowest to highest, with the real answer slotted in at the reveal
  function line(s, u) {
    var g = s.game;
    var rows = g.spots.map(function (o) {
      var names = o.authors.map(function (id) { return u.who(id); }).join(' ');
      return '<div class="bp-spot' + (o.mine ? ' mine' : '') + (o.winner ? ' won' : '') + '"><b class="bp-num">' + esc(o.label) +
        '</b><span class="bp-who">' + names + '</span>' + (o.winner ? '<span class="bp-flag">CLOSEST</span>' : '') + '</div>';
    });
    rows.splice(g.answerAt, 0, '<div class="bp-answer"><span>The answer</span><b>' + esc(g.answer) + '</b></div>');
    return '<div class="bp-line">' + rows.join('') + '</div>' + (!g.spots.length ? '<p class="hint">Nobody guessed.</p>' : '');
  }

  function points(s, u) {
    var g = s.game;
    var list = Object.keys(g.points).filter(function (id) { return g.points[id]; })
      .map(function (id) { return '<span class="pts">' + u.name(id) + ' +' + g.points[id] + '</span>'; }).join(' ');
    return list ? '<div class="bp-points">' + list + '</div>' : '';
  }

  function phone(s, u) {
    var g = s.game;
    if (g.phase === 'guess') {
      var h = u.timer() + qcard(g);
      if (!s.inRound) return h + u.spectating() + u.waiting();
      if (!g.guesser) return h + '<p class="hint">The duellists are guessing. Watch who gets closer.</p>' + u.waiting();
      if (g.myGuess !== null) return h + '<div class="card acard"><span class="corner">Your guess</span><b>' + esc(g.myGuess) + '</b><div><span class="stamp">LOCKED IN</span></div></div>' + u.waiting();
      return h + '<div class="card acard"><span class="corner">Your guess</span>' +
        '<input type="text" id="bpnum" inputmode="decimal" maxlength="16" autocomplete="off" enterkeyhint="done" placeholder="Type a number"></div>' +
        '<button class="btn" id="submitNum">Lock it in</button>' + u.waiting();
    }
    var last = g.index + 1 >= g.total;
    return qcard(g, true) + line(s, u) + points(s, u) + (g.canNext
      ? '<button type="button" class="btn" data-a="next" data-v="' + g.index + '" data-num="1">' + (last ? 'See the scores' : 'Next question') + '</button>'
      : '<p class="hint">Waiting for the dealer to carry on&hellip;</p>');
  }

  function host(s, u) {
    var g = s.game;
    if (g.phase === 'guess') return '<div class="host-status">Type your best guess on your phone</div>' + u.timer() + qcard(g) + u.waiting();
    return qcard(g, true) + line(s, u) + points(s, u);
  }

  function keep(s) {
    var g = s.game;
    if (g.phase === 'guess' && g.canGuess) return 'bp-guess:' + s.round + ':' + g.index;
    return null;
  }

  function after(s, u, root, send) {
    var inp = root.querySelector('#bpnum');
    if (!inp) return;
    var go = function () {
      var text = inp.value.replace(/[,\s]/g, '');
      if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(text)) return WCS.toast('Type a number, digits only.');
      WCS.sfx('pop');
      send('number', text);
    };
    root.querySelector('#submitNum').addEventListener('click', go);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  }

  function cue(s) {
    return s.game.phase === 'guess' ? { sound: 'whoosh' } : { sound: 'ding', buzz: 80 };
  }

  function goal(s) {
    var g = s.game, duel = s.cur.showdown, role = s.cur.role;
    if (g.phase === 'guess') {
      if (duel && role !== 'contestant') return 'The duellists are guessing. <b>Watch who gets closer.</b>';
      return 'Get as <b>close</b> as you can. Over or under is fine. ' + (duel ? 'Closer: <b>+' + WCS.meta.duelPts * 2 + '</b>.' : 'Closest: <b>+100</b>, spot on: <b>+100 more</b>.');
    }
    return '';   // no banner at the reveal, to leave room for the number line
  }

  WCS.register('ballpark', { goal: goal, phone: phone, host: host, keep: keep, after: after, cue: cue });
})();
