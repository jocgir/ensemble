// The progress kept in the browser and on the account: what is accepted, how two devices' copies merge, and taking
// over Quatuor's and the first Ensemble's data. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitize, merge, pickGame, pickStats, fromQuatuor, fromV1, emptyProgress, MAX_ENTRIES } from '../shared/progress.ts';
import type { Game, Stats } from '../shared/game.ts';

const K = 'fr-4-5-daily-classic';
const game = (o: Partial<Game> = {}): Game => ({ day: 354, answers: ['SORTE', 'LAPIN', 'MIEUX', 'TABLE'], guesses: [], done: false, t: 1, ...o });

test('sanitize keeps valid entries only', () => {
  const p = sanitize({
    games: { [K]: game({ guesses: ['SALUT'] }), 'fr-4-5-daily-seq': game({ answers: ['SORTE'] }), 'xx-4-5-daily-classic': game(),
      'fr-4-5-practice-classic': { answers: ['SORTE', 'LAPIN', 'MIEUX', 'TABLE'], guesses: ['<img>'], done: false },
      'en-1-5-practice-classic': { answers: ['STORE'], guesses: [], done: false } },
    stats: { [K]: { played: 3, won: 2, streak: 1, best: 2, dist: { 4: 2, x: 1 }, last: 353 }, 'fr-4-5-daily-seq': { played: 1, won: 2, streak: 0, best: 0, dist: {} } },
    prefs: { lang: 'en', size: 1, len: 6, mode: 'practice', variant: 'seq', opts: { count: true, layout: 'dvorak' }, seen: 1, t: 5 }
  });
  assert.deepEqual(Object.keys(p.games).sort(), ['en-1-5-practice-classic', K]);
  assert.deepEqual(p.games[K]!.guesses, ['SALUT']);
  assert.deepEqual(Object.keys(p.stats), [K], 'more wins than games is refused');
  assert.deepEqual(p.stats[K]!.dist, { 4: 2 });
  assert.deepEqual(p.prefs, { lang: 'en', size: 1, len: 6, mode: 'practice', variant: 'seq', opts: { count: true, hard: false, layout: 'qwerty' }, seen: true, t: 5 });
  assert.deepEqual(sanitize('nonsense'), emptyProgress());
  assert.deepEqual(sanitize({ games: [1, 2] }), emptyProgress());
});
test('a daily game needs its day; a game may not hold more than 30 guesses', () => {
  assert.equal(Object.keys(sanitize({ games: { [K]: game({ day: undefined }) } }).games).length, 0);
  assert.equal(Object.keys(sanitize({ games: { [K]: game({ guesses: Array(31).fill('SALUT') }) } }).games).length, 0);
});
test('a body with too many entries is cut before anything else is read', () => {
  const games: Record<string, Game> = {};
  for (let i = 0; i < MAX_ENTRIES; i++) games[`k${i}`] = game();
  games[K] = game();
  assert.ok(Object.keys(sanitize({ games }).games).length === 0);
  assert.equal(MAX_ENTRIES, 200);
});

test('merging games: a later day, then more guesses, then finished, then newer', () => {
  assert.equal(pickGame(game({ day: 353, t: 9 }), game({ day: 354, t: 1 })).day, 354);
  assert.deepEqual(pickGame(game({ guesses: ['SALUT'], t: 1 }), game({ guesses: [], t: 9 })).guesses, ['SALUT']);
  assert.equal(pickGame(game({ done: true, t: 1 }), game({ t: 9 })).done, true);
  // Practice: other words, the newer one.
  const a = game({ day: undefined, answers: ['SORTE', 'LAPIN', 'MIEUX', 'TABLE'], guesses: ['SALUT', 'MONDE'], t: 1 });
  const b = game({ day: undefined, answers: ['ARBRE', 'LAPIN', 'MIEUX', 'TABLE'], guesses: [], t: 2 });
  assert.equal(pickGame(a, b), b);
});
test('merging statistics: more games counted wins, then the newer', () => {
  const s = (played: number, t: number): Stats => ({ played, won: 0, streak: 0, best: 0, dist: {}, last: null, t });
  assert.equal(pickStats(s(5, 1), s(4, 9)).played, 5);
  assert.equal(pickStats(s(5, 1), s(5, 9)).t, 9);
});
test('merge: entry by entry, and the newer preferences', () => {
  const a = { ...emptyProgress(), games: { [K]: game({ guesses: ['SALUT'] }) } };
  const b = { games: { 'en-2-5-practice-classic': { answers: ['STORE', 'HOUSE'], guesses: [], done: false, t: 3 } }, stats: {},
    prefs: { lang: 'en' as const, size: 2 as const, len: 5 as const, mode: 'practice' as const, variant: 'classic' as const, opts: { count: false, hard: false, layout: 'qwerty' as const }, seen: true, t: 7 } };
  const m = merge(a, b);
  assert.deepEqual(Object.keys(m.games).sort(), ['en-2-5-practice-classic', K]);
  assert.equal(m.prefs?.lang, 'en');
  assert.deepEqual(merge(m, a), m, 'merging again changes nothing');
});

test("Quatuor's data: French Quartets of 5 letters", () => {
  const p = fromQuatuor({ mode: 'practice', variant: 'seq', opts: { count: true, layout: 'azerty' }, seen: 1,
    games: { 'daily-classic': { day: 300, answers: ['SORTE', 'LAPIN', 'MIEUX', 'TABLE'], guesses: ['SALUT'], done: false } },
    stats: { 'daily-classic': { played: 40, won: 35, streak: 3, best: 12, dist: { 7: 20, 8: 15 }, last: 299 } } })!;
  assert.deepEqual(Object.keys(p.games), [K]);
  assert.equal(p.stats[K]!.played, 40);
  assert.deepEqual([p.prefs!.lang, p.prefs!.size, p.prefs!.len, p.prefs!.mode, p.prefs!.variant, p.prefs!.opts.layout, p.prefs!.seen], ['fr', 4, 5, 'practice', 'seq', 'azerty', true]);
  assert.equal(fromQuatuor(null), null);
});
test("the first Ensemble's data: keys without a length are 5-letter games", () => {
  const p = fromV1({ lang: 'en', size: 8, mode: 'daily', variant: 'classic', opts: { hard: true }, seen: 1,
    games: { 'en-2-daily-classic': { day: 350, answers: ['STORE', 'HOUSE'], guesses: [], done: false } },
    stats: { 'fr-4-6-daily-classic': { played: 1, won: 1, streak: 1, best: 1, dist: { 5: 1 }, last: 350 } } })!;
  assert.deepEqual(Object.keys(p.games), ['en-2-5-daily-classic']);
  assert.deepEqual(Object.keys(p.stats), ['fr-4-6-daily-classic']);
  assert.deepEqual([p.prefs!.lang, p.prefs!.size, p.prefs!.len, p.prefs!.opts.hard], ['en', 8, 5, true]);
});
