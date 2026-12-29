/* Price Check - phone + host screens */
(function () {
  'use strict';
  var WCS = window.WCS, esc = WCS.esc;

  function item(g, small) {
    return '<div class="sub">Item ' + (g.index + 1) + ' of ' + g.total + '</div>' +
      '<div class="card qcard priceCheck' + (small ? ' small' : '') + '"><span class="corner">' + esc(g.category) + '</span>' +
      '<div class="pc-emoji">' + g.emoji + '</div>' + esc(g.item) + '</div>';
  }

  // every guess from lowest to highest, with the real price slotted in
  function line(s, u) {
    var g = s.game, at = 0;
    var rows = g.rows.map(function (r) {
      if (!r.above) at++;
      return '<div class="bp-spot' + (r.winner ? ' won' : '') + '"><b class="bp-num">' + esc(r.label) + '</b>' +
        '<span class="bp-who">' + r.authors.map(function (id) { return u.who(id); }).join(' ') + '</span>' +
        (r.winner ? '<span class="bp-flag">WINNER</span>' : '') + '</div>';
    });
    rows.splice(at, 0, '<div class="bp-answer"><span>The price</span><b>' + esc(g.price) + '</b></div>');
    var note = g.rows.length ? '' : 'Nobody guessed.';
    return '<div class="bp-line">' + rows.join('') + '</div>' + (note ? '<p class="hint">' + note + '</p>' : '');
  }

  function points(s, u) {
    var g = s.game;
    var list = Object.keys(g.points).filter(function (id) { return g.points[id]; })
      .map(function (id) { return '<span class="pts">' + u.name(id) + ' +' + g.points[id] + '</span>'; }).join(' ');
    return list ? '<div class="bp-points">' + list + '</div>' : '';
  }

  function phone(s, u) {
    var g = s.game;
    if (g.phase !== 'guess') {
      var last = g.index + 1 >= g.total;
      return item(g, true) + line(s, u) + points(s, u) + (g.canNext
        ? '<button type="button" class="btn" data-a="next" data-v="' + g.index + '" data-num="1">' + (last ? 'See the scores' : 'Next item') + '</button>'
        : '<p class="hint">Waiting for the dealer to carry on&hellip;</p>');
    }
    var h = u.timer() + item(g);
    if (!s.inRound) return h + u.spectating() + u.waiting();
    if (g.backer) {
      if (g.myBack) return h + '<p class="hint">You backed <b>' + u.name(g.myBack) + '</b>.</p>' + u.waiting();
      return h + '<p class="hint">Who will get closer?</p>' + g.duellists.map(function (id) {
        return '<button type="button" class="btn secondary" data-a="back" data-v="' + id + '">' + u.name(id) + '</button>';
      }).join('') + u.waiting();
    }
    if (g.myGuess !== null) return h + '<div class="card acard"><span class="corner">Your price</span><b>' + esc(g.myGuess) + '</b><div><span class="stamp">LOCKED IN</span></div></div>' + u.waiting();
    return h + '<div class="card acard"><span class="corner">Your price in CA$</span>' +
      '<input type="text" id="pcnum" inputmode="decimal" maxlength="12" autocomplete="off" enterkeyhint="done" placeholder="0.00"></div>' +
      '<button class="btn" id="submitPrice">Lock it in</button>' + u.waiting();
  }

  function host(s, u) {
    var g = s.game;
    if (g.phase === 'guess') return '<div class="host-status">What does it cost, in Canadian dollars?</div>' + u.timer() + item(g) + u.waiting();
    return item(g, true) + line(s, u) + points(s, u);
  }

  function keep(s) {
    var g = s.game;
    if (g.phase === 'guess' && g.canGuess) return 'pc-guess:' + s.round + ':' + g.index;
    return null;
  }

  function after(s, u, root, send) {
    var inp = root.querySelector('#pcnum');
    if (!inp) return;
    var go = function () {
      var text = inp.value.replace(/[$,\s]/g, '');
      if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(text)) return WCS.toast('Type a price, like 24.99');
      WCS.sfx('pop');
      send('price', text);
    };
    root.querySelector('#submitPrice').addEventListener('click', go);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  }

  function cue(s) {
    return s.game.phase === 'guess' ? { sound: 'whoosh' } : { sound: 'cash', buzz: 80 };
  }

  function goal(s) {
    var g = s.game, duel = s.cur.showdown, role = s.cur.role;
    if (g.phase !== 'guess') return '';   // no banner at the reveal, to leave room for the guesses
    if (duel && role !== 'contestant') return 'Back the duellist who will get <b>closer</b>. Right: <b>+50</b>.';
    return 'Guess in <b>Canadian dollars</b>. ' + (duel ? 'Closer: <b>+' + WCS.meta.duelPts * 2 + '</b>.' : 'Closest: <b>+100</b>, within 5%: <b>+100 more</b>.');
  }

  WCS.register('priceCheck', { goal: goal, phone: phone, host: host, keep: keep, after: after, cue: cue });
})();
