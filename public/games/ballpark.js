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
    var g = s.game, reveal = g.phase === 'reveal';
    var rows = g.spots.map(function (o) {
      var names = o.authors.map(function (id) { return u.who(id); }).join(' ');
      var chips = reveal ? (o.chips.length ? '<span class="bp-chips">Chips: ' + o.chips.map(function (id) { return u.av(id, 'small'); }).join('') + '</span>' : '')
        : (o.myChips ? '<span class="bp-chips">' + new Array(o.myChips + 1).join('🪙') + '</span>' : '');
      var inner = '<b class="bp-num">' + esc(o.label) + '</b><span class="bp-who">' + names + '</span>' + chips +
        (o.winner ? '<span class="bp-flag">CLOSEST</span>' : '');
      var cls = 'bp-spot' + (o.mine ? ' mine' : '') + (o.winner ? ' won' : '') + (o.myChips ? ' chipped' : '');
      if (g.phase === 'bet' && g.chipsLeft > 0) return '<button type="button" class="' + cls + '" data-a="chip" data-v="' + o.i + '" data-num="1">' + inner + '</button>';
      return '<div class="' + cls + '">' + inner + '</div>';
    });
    if (reveal) rows.splice(g.answerAt, 0, '<div class="bp-answer"><span>The answer</span><b>' + esc(g.answer) + '</b></div>');
    return '<div class="bp-line">' + rows.join('') + '</div>' + (reveal && !g.spots.length ? '<p class="hint">Nobody guessed.</p>' : '');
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
      if (!g.guesser) return h + '<p class="hint">The duellists are guessing. Next you bet on who is closer.</p>' + u.waiting();
      if (g.myGuess !== null) return h + '<div class="card acard"><span class="corner">Your guess</span><b>' + esc(g.myGuess) + '</b><div><span class="stamp">LOCKED IN</span></div></div>' + u.waiting();
      return h + '<div class="card acard"><span class="corner">Your guess</span>' +
        '<input type="text" id="bpnum" inputmode="decimal" maxlength="16" autocomplete="off" enterkeyhint="done" placeholder="Type a number"></div>' +
        '<button class="btn" id="submitNum">Lock it in</button>' + u.waiting();
    }
    if (g.phase === 'bet') {
      var hb = u.timer() + qcard(g, true);
      var note = !g.bettor ? 'The audience is betting&hellip;'
        : g.chipsLeft ? 'Tap the guess you think is closest. <b>' + g.chipsLeft + ' chip' + (g.chipsLeft > 1 ? 's' : '') + ' left.</b> Tap twice to put both on one.'
          : 'Chips are down. Waiting for the others&hellip;';
      return hb + '<p class="hint">' + note + '</p>' + line(s, u) +
        (g.bettor && g.chipsLeft === 1 ? '<button class="linkbtn" data-a="unchip">Take my chip back</button>' : '') + u.waiting();
    }
    return qcard(g, true) + line(s, u) + points(s, u) + u.timer();
  }

  function host(s, u) {
    var g = s.game;
    if (g.phase === 'guess') return '<div class="host-status">Type your best guess on your phone</div>' + u.timer() + qcard(g) + u.waiting();
    if (g.phase === 'bet') return '<div class="host-status">Bet on the closest guess</div>' + qcard(g, true) + line(s, u) + u.timer() + u.waiting();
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
    var p = s.game.phase;
    if (p === 'guess') return { sound: 'whoosh' };
    if (p === 'bet') return { sound: 'cash' };
    return { sound: 'ding', buzz: 80 };
  }

  function goal(s) {
    var g = s.game, duel = s.cur.showdown, role = s.cur.role;
    if (g.phase === 'guess') {
      if (duel && role !== 'contestant') return 'The duellists are guessing. Next you <b>bet on who is closer</b>.';
      return 'Get as <b>close</b> as you can. Over or under is fine. ' + (duel ? 'Closer: <b>+' + WCS.meta.duelPts * 2 + '</b>.' : 'Closest: <b>+100</b>, spot on: <b>+100 more</b>.');
    }
    if (g.phase === 'bet') return 'Bet on the <b>closest</b> guess. Each chip on it: <b>+50</b>.';
    return '';   // no banner at the reveal, to leave room for the number line
  }

  WCS.register('ballpark', { goal: goal, phone: phone, host: host, keep: keep, after: after, cue: cue });
})();
