// The result to share: the counts, the address, and the boards in colour, aligned. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareText, keycap, circled } from '../shared/share.ts';

const opts = (title: string, score: string, cols: number) => ({ title, score, cols, site: 'ensemble.descaps.ca' });

test('Solo: the score, the address, then the grid', () => {
  const g = { answers: ['SORTE'], guesses: ['SALUT', 'SORTE'], done: true };
  assert.equal(
    shareText(g, opts('Ensemble Solo FR · N° 354', '2/6', 1)),
    'Ensemble Solo FR · N° 354 · 2/6\nensemble.descaps.ca\n\n🟩⬜⬜⬜🟨\n🟩🟩🟩🟩🟩',
  );
});

test('a Quartet: the counts two by two, then the boards side by side, filled in black once solved', () => {
  const g = { answers: ['SORTE', 'LAPIN', 'MIEUX', 'TABLE'], guesses: ['SORTE', 'LAPIN', 'TABLE'], done: true };
  const lines = shareText(g, opts('Ensemble Quatuor FR · N° 354', 'X/9', 2)).split('\n');
  assert.deepEqual(lines.slice(0, 4), ['Ensemble Quatuor FR · N° 354 · X/9', '1️⃣ 2️⃣', '🟥 3️⃣', 'ensemble.descaps.ca']);
  // First line of boards: SORTE solved at once, LAPIN at the second guess.
  assert.deepEqual(lines.slice(5, 7), ['🟩🟩🟩🟩🟩 ⬜⬜⬜⬜⬜', '⬛⬛⬛⬛⬛ 🟩🟩🟩🟩🟩']);
  assert.equal(lines[7], '');
  // Second line: MIEUX missed (every guess), TABLE solved at the third.
  assert.equal(lines.slice(8).length, 3);
  assert.ok(lines.slice(8).every(l => l.split(' ').length === 2));
});

test('eight or sixteen boards: the counts only', () => {
  const answers = ['SORTE', 'LAPIN', 'MIEUX', 'TABLE', 'ARBRE', 'MONDE', 'POMME', 'FLEUR'];
  const text = shareText({ answers, guesses: [...answers], done: true }, opts('Ensemble Octuor FR', '8/13', 4));
  assert.deepEqual(text.split('\n'), ['Ensemble Octuor FR · 8/13', '1️⃣ 2️⃣ 3️⃣ 4️⃣', '5️⃣ 6️⃣ 7️⃣ 8️⃣', 'ensemble.descaps.ca']);
  assert.equal(keycap(10), '🔟');
});

test('past 10 guesses, the counts are circled numbers: no « 1 1 » for 11, and they line up', () => {
  const answers = ['SORTE', 'LAPIN', 'MIEUX', 'TABLE', 'ARBRE', 'MONDE', 'POMME', 'FLEUR'];
  const guesses = ['SALUT', 'PORTE', 'MONDE', 'TARIE', 'CORAN', 'NEIGE', 'RIVAL', 'VOTRE', 'MEULE', 'GENER', 'SORTE', 'LAPIN'];
  const lines = shareText({ answers, guesses, done: true }, opts('Ensemble Octuor FR', 'X/13', 4)).split('\n');
  assert.deepEqual(lines.slice(1, 3), ['⑪ ⑫ ⓧ ⓧ', 'ⓧ ③ ⓧ ⓧ']);
  assert.deepEqual([1, 10, 20, 21, 35, 36, 50].map(circled), ['①', '⑩', '⑳', '㉑', '㉟', '㊱', '㊿']);
});
