// The move from ensemble.descaps.ca to pluriel.descaps.ca: where from, where to, and the progress handed over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newOrigin, oldOrigin, optionsOnly, pack, unpack, welcome } from '../shared/move.ts';
import { emptyProgress, merge, sanitize, type Progress } from '../shared/progress.ts';

const OLD = 'https://ensemble.descaps.ca',
  NEW = 'https://pluriel.descaps.ca';
const played: Progress = sanitize({
  games: { 'fr-4-5-daily-classic': { day: 360, answers: ['SORTE', 'LAPIN', 'MIEUX', 'TABLE'], guesses: ['SORTE'], done: false, t: 5 } },
  stats: { 'fr-4-5-daily-classic': { played: 3, won: 2, streak: 1, best: 2, dist: { 7: 2 }, last: 359, t: 4 } },
  prefs: { lang: 'fr', size: 4, len: 5, mode: 'daily', variant: 'classic', opts: { count: true }, seen: true, t: 3 },
});

test('only the old address leads to the new one', () => {
  assert.equal(newOrigin(OLD), NEW);
  assert.equal(newOrigin('http://ensemble.localhost:8792'), 'http://pluriel.localhost:8792');
  for (const o of [NEW, 'https://ensemble-xyz.pages.dev', 'https://ensemble.example.com', 'http://localhost:8792'])
    assert.equal(newOrigin(o), null, o);
  assert.equal(oldOrigin(NEW), OLD);
  assert.equal(oldOrigin(OLD), null);
});

test('the progress and the page arrive whole', () => {
  assert.deepEqual(unpack(pack(played, 'account')), { progress: played, page: 'account' });
  assert.deepEqual(unpack(pack(played, '')), { progress: played, page: '' });
  assert.match(pack(played, ''), /^#from-ensemble=[\w-]+$/);
});

test("an account's copy hands over its options alone, and never replaces the account's own", () => {
  const p = unpack(pack(optionsOnly(played), ''))!.progress;
  assert.deepEqual([p.games, p.stats], [{}, {}]);
  assert.deepEqual(p.prefs, { ...played.prefs, t: 0 });
  assert.equal(pack(optionsOnly(emptyProgress()), ''), '');
  const account = { ...played, prefs: { ...played.prefs!, size: 8 as const, t: 1 } };
  assert.equal(merge(account, p).prefs?.size, 8);
  assert.equal(merge(p, account).prefs?.size, 8);
});

test('nothing to carry: the page alone; too much: the page alone', () => {
  assert.equal(pack(null, ''), '');
  assert.equal(pack(emptyProgress(), 'signin&back=account'), '#signin&back=account');
  const huge = {
    ...played,
    stats: Object.fromEntries(Array.from({ length: 9000 }, (_, i) => [`k${i}`, played.stats['fr-4-5-daily-classic']!])),
  };
  assert.equal(pack(huge, 'account'), '#account');
  assert.equal(unpack('#account'), null);
});

test('what arrives is checked: broken or invented data gives nothing', () => {
  assert.deepEqual(unpack('#from-ensemble=%%%')?.progress, emptyProgress());
  const bad = btoa(JSON.stringify({ games: { nope: {} }, stats: 4, prefs: 'x' }));
  assert.deepEqual(unpack('#from-ensemble=' + bad)?.progress, emptyProgress());
});

test("kept from the old address, or where nothing was played; never over a player's games from elsewhere", () => {
  assert.ok(welcome(played, OLD + '/', NEW));
  assert.ok(welcome(emptyProgress(), '', NEW));
  assert.ok(!welcome(played, '', NEW));
  assert.ok(!welcome(played, 'https://example.com/', NEW));
  assert.ok(!welcome(emptyProgress(), '', 'https://example.com'));
});
