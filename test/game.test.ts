// The game's rules: colours, the daily draw (unchanged since Quatuor and the first Ensemble), the number of guesses,
// hard mode, the keyboard and the statistics. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ANSWERS from '../data/answers.json' with { type: 'json' };
import {
  cut,
  dailyAnswers,
  dayNum,
  feedback,
  hardOk,
  isOver,
  keyStates,
  maxRows,
  record,
  remaining,
  emptyStats,
  gameKey,
  parseKey,
  SIZES,
  LENS,
  variantOf,
  type Game,
  type Setup,
  type Len,
  type WordLang,
} from '../shared/game.ts';

const list = (lang: WordLang, len: Len): string[] => cut((ANSWERS as Record<string, Record<string, string>>)[lang]![String(len)]!, len);

test('colours: right place, elsewhere, absent, and repeated letters counted once each', () => {
  assert.deepEqual(feedback('SORTE', 'SORTE'), [2, 2, 2, 2, 2]);
  assert.deepEqual(feedback('STORE', 'SORTE'), [2, 1, 1, 1, 2]);
  assert.deepEqual(feedback('EEEEE', 'SORTE'), [0, 0, 0, 0, 2]);
  assert.deepEqual(feedback('ALLEE', 'LAPIN'), [1, 1, 0, 0, 0]);
});

/** The draw of the first Ensemble (the game's former name), as it was written in its page: the daily words must never change. */
function oldDaily(d: number, S: { lang: string; size: number; len: number; variant: string }): string[] {
  const A = list(S.lang as WordLang, S.len as Len);
  const rng = (a: number) => () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const r = rng(
    d * 7919 +
      (S.variant === 'seq' ? 104729 : 0) +
      20260101 +
      (S.lang === 'en' ? 7777 : 0) +
      (S.size === 4 ? 0 : S.size * 31337) +
      (S.len === 5 ? 0 : S.len * 1000003),
  );
  const s = new Set<string>();
  while (s.size < S.size) s.add(A[Math.floor(r() * A.length)]!);
  return [...s];
}
test('the daily challenge is the same as before, for every language, formation, length and variant', () => {
  for (const lang of ['fr', 'en'] as const)
    for (const size of SIZES)
      for (const len of LENS)
        for (const variant of ['classic', 'seq'] as const) {
          if (size === 1) continue;
          const s: Setup = { lang, size, len, mode: 'daily', variant };
          for (const d of [1, 120, 354, 1000]) assert.deepEqual(dailyAnswers(list(lang, len), s, d), oldDaily(d, s), gameKey(s) + ' ' + d);
        }
});
test('Solo: one word a day, its own draw, always classic, 6 guesses (7 with 4 letters)', () => {
  const s: Setup = { lang: 'fr', size: 1, len: 5, mode: 'daily', variant: 'classic' };
  const a = dailyAnswers(list('fr', 5), s, 354);
  assert.equal(a.length, 1);
  assert.notDeepEqual(a, dailyAnswers(list('fr', 5), { ...s, size: 2 }, 354).slice(0, 1));
  assert.equal(variantOf(1, 'seq'), 'classic');
  assert.equal(variantOf(4, 'seq'), 'seq');
  assert.equal(maxRows(1, 5, 'classic'), 6);
  assert.equal(maxRows(1, 4, 'classic'), 7);
});
test('guesses allowed: one more with 4 letters, more in Sequence', () => {
  assert.equal(maxRows(4, 5, 'classic'), 9);
  assert.equal(maxRows(4, 4, 'classic'), 10);
  assert.equal(maxRows(16, 8, 'seq'), 24);
});
test('days are numbered from 1 January 2026', () => {
  assert.equal(dayNum(new Date(2026, 0, 1, 23)), 1);
  assert.equal(dayNum(new Date(2026, 11, 20, 8)), 354);
});
test('keys: one per language, formation, length, mode and variant', () => {
  const s: Setup = { lang: 'en', size: 16, len: 8, mode: 'practice', variant: 'seq' };
  assert.equal(gameKey(s), 'en-16-8-practice-seq');
  assert.deepEqual(parseKey(gameKey(s)), s);
  assert.equal(parseKey('fr-3-5-daily-classic'), null);
  assert.deepEqual(parseKey('fr-1-5-daily-classic')?.size, 1);
});

test('hard mode: the hints of at least one open board must be reused', () => {
  const g: Game = { answers: ['SORTE', 'LAPIN'], guesses: ['SALUT'], done: false };
  assert.ok(hardOk(g, 'SOMME') || hardOk(g, 'SORTE'));
  assert.ok(!hardOk(g, 'MIEUX'), 'no S in first place, no A');
  assert.ok(hardOk({ ...g, guesses: [] }, 'MIEUX'));
});
test('the keyboard: the best colour per board; a solved board stops counting', () => {
  const g: Game = { answers: ['SORTE', 'LAPIN'], guesses: ['SORTE', 'LAPIN'], done: false };
  const st = keyStates(g);
  assert.deepEqual(st.S, [2, 0]);
  assert.deepEqual(st.L, [null, 2]);
  assert.ok(isOver(g, 9));
});
test('statistics: counted once, streaks follow consecutive days', () => {
  const st = emptyStats();
  const g1: Game = { day: 10, answers: ['SORTE'], guesses: ['SORTE'], done: false };
  assert.ok(record(g1, st, 'daily'));
  assert.ok(!record(g1, st, 'daily'), 'once');
  record({ day: 11, answers: ['SORTE'], guesses: ['LAPIN', 'SORTE'], done: false }, st, 'daily');
  assert.deepEqual([st.played, st.won, st.streak, st.best, st.dist], [2, 2, 2, 2, { 1: 1, 2: 1 }]);
  record({ day: 13, answers: ['SORTE'], guesses: ['SORTE'], done: false }, st, 'daily');
  assert.equal(st.streak, 1);
  record({ day: 14, answers: ['SORTE'], guesses: ['LAPIN'], done: false }, st, 'daily');
  assert.deepEqual([st.played, st.won, st.streak, st.best, st.lastResult], [4, 3, 0, 2, 0]);
});

test('words still possible: counted board by board, among all the words given', () => {
  const g: Game = { answers: ['ODDLY', 'WEAVE'], guesses: ['LUNCH', 'SHOOK'], done: false };
  const words = ['ODDLY', 'DOYLY', 'JOLLY', 'WEAVE', 'AWAKE', 'LUNCH', 'SHOOK'];
  assert.deepEqual(remaining(g, new Set(words)), [3, 1], 'DOYLY and JOLLY fit the first board too; K rules AWAKE out');
  assert.deepEqual(remaining({ ...g, guesses: [] }, words), [7, 7], 'no guess: every word');
});
