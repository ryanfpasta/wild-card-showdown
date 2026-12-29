'use strict';
// PRICE CHECK - an everyday item. Everyone guesses its price; the closest guess that does not
// go over wins. If everyone goes over, nobody scores for that item.
// Showdown Duel version: the contestants guess and the audience backs one of them.
const C = require('../config');
const BANK = require('../content/prices');
const { allDone } = require('./common');

const CATEGORIES = Object.keys(BANK);
const ITEMS = 3;                   // per round
const PTS_WIN = 100, PTS_NEAR = 100, PTS_BACK = 50;
const NEAR = 0.95;                 // within 5% under the price earns the bonus

function guessers(ctx) { return ctx.duel ? ctx.duel.contestants.filter(ctx.has) : ctx.participants(); }
function backers(ctx) { return ctx.duel ? ctx.duel.audience.filter(ctx.has) : []; }

function money(n) {
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

// "$1,249.99" -> 1249.99; anything that is not a price -> null
function parsePrice(v) {
  const s = String(v == null ? '' : v).replace(/[$,\s]/g, '');
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(s)) return null;
  const n = Number(s);
  return n <= 1e7 ? n : null;
}

// every item of a round comes from a different category, and none repeats until the shelf is empty
function pickItems(ctx) {
  const cats = [];
  while (cats.length < ITEMS) {
    const c = ctx.pick('pcCategories', CATEGORIES);
    if (!cats.includes(c)) cats.push(c);
  }
  return cats.map(cat => {
    const [name, price, emoji] = ctx.pick('pc:' + cat, BANK[cat]);
    return { cat, name, price, emoji };
  });
}

function start(ctx) {
  ctx.g = { list: pickItems(ctx), idx: 0 };
  startGuess(ctx, 0);
}

function startGuess(ctx, i) {
  const g = ctx.g;
  if (i >= g.list.length) return ctx.done();
  Object.assign(g, { idx: i, phase: 'guess', guesses: {}, backs: {}, rows: [], winners: [], pts: {} });
  ctx.timer(ctx.ms(C.PC_GUESS_MS), () => reveal(ctx));
  ctx.update();
}

function reveal(ctx) {
  const g = ctx.g;
  if (g.phase !== 'guess') return;
  const price = g.list[g.idx].price;
  const under = Object.keys(g.guesses).filter(id => g.guesses[id] <= price);
  const best = under.length ? Math.max(...under.map(id => g.guesses[id])) : null;
  g.winners = under.filter(id => g.guesses[id] === best);
  const pts = {};
  const add = (id, n, kind) => { pts[id] = (pts[id] || 0) + ctx.award(id, n, kind); };
  for (const id of g.winners) {
    add(id, ctx.duel ? C.DUEL_VOTE_PTS * 2 : PTS_WIN, ctx.duel ? 'duel' : 'correct');
    if (g.guesses[id] >= price * NEAR) add(id, PTS_NEAR, 'correct');
    ctx.stat(id, 'pcWins');
  }
  for (const id of Object.keys(g.backs)) if (g.winners.includes(g.backs[id])) add(id, PTS_BACK, 'correct');

  // the guesses from lowest to highest; identical numbers share one row
  const byValue = new Map();
  for (const id of Object.keys(g.guesses)) {
    const n = g.guesses[id];
    if (!byValue.has(n)) byValue.set(n, []);
    byValue.get(n).push(id);
  }
  g.rows = [...byValue.keys()].sort((a, b) => a - b).map(value => ({ value, authors: byValue.get(value) }));
  g.pts = pts;
  g.phase = 'reveal';
  ctx.timer(C.PC_REVEAL_MS, () => startGuess(ctx, g.idx + 1));
  ctx.update();
}

function message(ctx, pid, a, v) {
  const g = ctx.g;
  if (g.phase !== 'guess') return;
  if (a === 'price') {
    if (g.guesses[pid] !== undefined || !guessers(ctx).includes(pid)) return;
    const n = parsePrice(v);
    if (n === null) return ctx.error(pid, 'Type a price, like 24.99');
    g.guesses[pid] = n;
  } else if (a === 'back') {
    if (g.backs[pid] !== undefined || !backers(ctx).includes(pid) || !guessers(ctx).includes(v)) return;
    g.backs[pid] = v;
  } else return;
  ctx.update();
  check(ctx);
}

const acted = (g, id) => g.guesses[id] !== undefined || g.backs[id] !== undefined;

function check(ctx) {
  const g = ctx.g;
  if (g.phase !== 'guess' || !allDone(ctx, guessers(ctx), id => acted(g, id))) return;
  if (backers(ctx).every(id => !ctx.connected(id) || acted(g, id))) reveal(ctx);
}

function waiting(ctx) {
  const g = ctx.g, out = {};
  if (g.phase !== 'guess') return null;
  for (const id of guessers(ctx).concat(backers(ctx))) out[id] = acted(g, id);
  return out;
}

function view(ctx, pid) {
  const g = ctx.g, item = g.list[g.idx];
  const v = { phase: g.phase, item: item.name, emoji: item.emoji, category: item.cat, index: g.idx, total: g.list.length };
  if (g.phase === 'guess') {
    v.guesser = !!pid && guessers(ctx).includes(pid);
    v.myGuess = pid && g.guesses[pid] !== undefined ? money(g.guesses[pid]) : null;
    v.canGuess = v.guesser && v.myGuess === null;
    if (ctx.duel) {
      v.duellists = guessers(ctx);
      v.backer = !!pid && backers(ctx).includes(pid);
      v.myBack = (pid && g.backs[pid]) || null;
    }
    return v;
  }
  v.price = money(item.price);
  v.rows = g.rows.map(r => ({
    label: money(r.value), authors: r.authors, over: r.value > item.price,
    winner: r.authors.some(id => g.winners.includes(id)),
  }));
  v.points = g.pts;
  return v;
}

module.exports = {
  id: 'priceCheck',
  name: 'Price Check',
  icon: '🏷️',
  tagline: 'Guess the price. Closest without going over wins.',
  rule: 'Guess what the item costs. Closest without going over wins.',
  howto: [
    'You see an everyday item. Type what you think it costs, in US dollars.',
    'Closest without going over wins: +100.',
    'Within 5% of the price earns +100 more.',
  ],
  tips: [
    'Go over, even by a penny, and you are out for that item.',
    'Prices are typical shop prices, not sale prices.',
  ],
  example: [
    'Item: "A bicycle bell." Price: $8.',
    'Guesses: Ann $5, Bo $7.75, Cy $8.50.',
    'Cy is closest but went over, so Cy is out.',
    'Bo wins: +100, and +100 more for being within 5%.',
  ],
  duelRule: 'Both guess the price without going over. The audience backs a duellist.',
  noReverse: true,   // there is nobody to fool, so Reverse Scoring would only halve the points
  start, message, view, waiting, check,
  parsePrice,
};
