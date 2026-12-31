'use strict';
// BALLPARK - a question with a number for an answer. Everyone guesses once and the closest
// guess wins. Closest either way: going over is fine.
// Showdown Duel version: the two contestants guess and everyone else watches.
const C = require('../config');
const BANK = require('../content/ballpark');
const { allDone } = require('./common');

const CATEGORIES = Object.keys(BANK);
const QUESTIONS = 3;       // per round
const PTS_CLOSEST = 100, PTS_EXACT = 100;

function guessers(ctx) { return ctx.duel ? ctx.duel.contestants.filter(ctx.has) : ctx.participants(); }
function fmt(n, year) { return year ? String(n) : n.toLocaleString('en-US', { maximumFractionDigits: 2 }); }

// "1,665" -> 1665; anything that is not a plain number -> null
function parseNumber(v) {
  const s = String(v == null ? '' : v).replace(/[,\s]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Math.abs(n) <= 1e12 ? n : null;
}

// every question of a round comes from a different category
function pickQuestions(ctx) {
  const cats = [];
  while (cats.length < QUESTIONS) {
    const c = ctx.pick('bpCategories', CATEGORIES);
    if (!cats.includes(c)) cats.push(c);
  }
  return cats.map(cat => {
    const [q, answer, kind] = ctx.pick('bp:' + cat, BANK[cat]);
    return { cat, q, answer, year: kind === 'year' };
  });
}

function start(ctx) {
  ctx.g = { list: pickQuestions(ctx), idx: 0 };
  startGuess(ctx, 0);
}

function startGuess(ctx, i) {
  const g = ctx.g;
  if (i >= g.list.length) return ctx.done();
  Object.assign(g, { idx: i, phase: 'guess', guesses: {}, spots: [], winners: [], pts: {} });
  ctx.timer(ctx.ms(C.BP_GUESS_MS), () => reveal(ctx));
  ctx.update();
}

function reveal(ctx) {
  const g = ctx.g;
  if (g.phase !== 'guess') return;
  // line the guesses up from lowest to highest; identical numbers share one spot
  const byValue = new Map();
  for (const id of Object.keys(g.guesses)) {
    const n = g.guesses[id];
    if (!byValue.has(n)) byValue.set(n, []);
    byValue.get(n).push(id);
  }
  g.spots = [...byValue.keys()].sort((a, b) => a - b).map(value => ({ value, authors: byValue.get(value) }));
  const answer = g.list[g.idx].answer;
  const off = s => Math.round(Math.abs(s.value - answer) * 1e6) / 1e6;   // hides floating-point dust
  const best = Math.min(...g.spots.map(off));
  g.winners = g.spots.map((s, i) => (off(s) === best ? i : -1)).filter(i => i >= 0);
  const pts = {};
  const add = (id, n, kind) => { pts[id] = (pts[id] || 0) + ctx.award(id, n, kind); };
  for (const i of g.winners) {
    for (const id of g.spots[i].authors) {
      add(id, ctx.duel ? C.DUEL_VOTE_PTS * 2 : PTS_CLOSEST, ctx.duel ? 'duel' : 'correct');
      if (best === 0) add(id, PTS_EXACT, 'correct');
      ctx.stat(id, 'bpClosest');
    }
  }
  g.pts = pts;
  g.phase = 'reveal';
  // no countdown on screen: the dealer moves on (the long timer only covers a dealer who has wandered off)
  ctx.timer(C.BP_REVEAL_MS, () => startGuess(ctx, g.idx + 1));
  ctx.update();
}

function message(ctx, pid, a, v) {
  const g = ctx.g;
  if (a === 'next') {   // v names the question, so a double tap cannot skip one
    if (g.phase === 'reveal' && v === g.idx && ctx.isDealer(pid)) startGuess(ctx, g.idx + 1);
    return;
  }
  if (a !== 'number' || g.phase !== 'guess' || g.guesses[pid] !== undefined || !guessers(ctx).includes(pid)) return;
  const n = parseNumber(v);
  if (n === null) return ctx.error(pid, 'Type a number, digits only.');
  g.guesses[pid] = n;
  ctx.update();
  check(ctx);
}

function check(ctx) {
  const g = ctx.g;
  if (g.phase === 'guess' && allDone(ctx, guessers(ctx), id => g.guesses[id] !== undefined)) reveal(ctx);
}

function waiting(ctx) {
  const g = ctx.g, out = {};
  if (g.phase !== 'guess') return null;
  for (const id of guessers(ctx)) out[id] = g.guesses[id] !== undefined;
  return out;
}

function view(ctx, pid) {
  const g = ctx.g, item = g.list[g.idx];
  const v = { phase: g.phase, q: item.q, category: item.cat, index: g.idx, total: g.list.length };
  if (g.phase === 'guess') {
    v.guesser = !!pid && guessers(ctx).includes(pid);
    v.myGuess = pid && g.guesses[pid] !== undefined ? fmt(g.guesses[pid], item.year) : null;
    v.canGuess = v.guesser && v.myGuess === null;
    return v;
  }
  v.spots = g.spots.map((s, i) => ({
    label: fmt(s.value, item.year), authors: s.authors, mine: !!pid && s.authors.includes(pid), winner: g.winners.includes(i),
  }));
  v.answer = fmt(item.answer, item.year);
  v.answerAt = g.spots.filter(s => s.value < item.answer).length;   // where it lands on the line
  v.points = g.pts;
  v.canNext = !!pid && ctx.isDealer(pid);
  return v;
}

module.exports = {
  id: 'ballpark',
  name: 'Ballpark',
  icon: '🎯',
  tagline: 'Guess the number. Closest wins.',
  rule: 'Guess the number. Closest wins the round, over or under.',
  howto: [
    'The answer is a number. Type your best guess.',
    'Over or under, closest wins: +100.',
    'Spot on earns +100 more.',
  ],
  tips: [
    'If two guesses are equally close, both win.',
  ],
  example: [
    'Question: "How many squares are on a chessboard?" (64)',
    'Guesses: Ann 40, Bo 70, Cy 100.',
    'Bo is closest, even though it is over: Bo gets +100.',
  ],
  duelRule: 'Both guess a number. Closest wins.',
  noReverse: true,   // there is nobody to fool, so Reverse Scoring would only halve the points
  start, message, view, waiting, check,
  parseNumber,
};
