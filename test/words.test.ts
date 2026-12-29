// The words come from descaps-words, shared with Pigment, the Wordle solver: every answer of Ensemble is a word of
// those lists, for its language and length, so a game of Ensemble can always be solved with Pigment, and every
// language and length Ensemble plays has a list of guesses there. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ANSWERS from '../data/answers.json' with { type: 'json' };
import meta from 'descaps-words/meta.json' with { type: 'json' };
import { cut, type Len } from '../shared/game.ts';
import { excluded, makeAnswers, reasons, RULES, WHY, words } from '../scripts/word-rules.mjs';

const dir = dirname(createRequire(import.meta.url).resolve('descaps-words/meta.json'));
const lengths = meta as unknown as Record<string, { lengths: Record<string, unknown> }>;

test('every answer is a word of descaps-words, for its language and length', () => {
  for (const [lang, byLen] of Object.entries(ANSWERS as Record<string, Record<string, string>>)) {
    for (const [n, glued] of Object.entries(byLen)) {
      assert.ok(lengths[lang]?.lengths[n], `${lang}-${n}: descaps-words has this list`);
      const words = new Set(cut(readFileSync(join(dir, `${lang}-${n}.txt`), 'utf8').trim(), +n as Len));
      const missing = cut(glued, +n as Len).filter(w => !words.has(w));
      assert.deepEqual(missing, [], `${lang}-${n}: answers that descaps-words lacks`);
    }
  }
});

const each = (f: (lang: string, n: number, answers: string[]) => void): void => {
  for (const [lang, byLen] of Object.entries(ANSWERS as Record<string, Record<string, string>>))
    for (const [n, glued] of Object.entries(byLen)) f(lang, +n, cut(glued, +n as Len));
};

test('data/answers.json is what the rules make (npm run answers)', () => {
  each((lang, n, answers) => assert.deepEqual(answers, makeAnswers(lang, n), `${lang}-${n}`));
});

test('no answer breaks a rule or comes twice; every other word has its reason', () => {
  each((lang, n, answers) => {
    const { words: all, labels } = words(lang, n),
      label = new Map(all.map((w: string, i: number) => [w, labels[i]]));
    assert.equal(new Set(answers).size, answers.length, `${lang}-${n}: a word twice`);
    assert.deepEqual(
      answers.filter(w => excluded(lang, w, label.get(w))),
      [],
      `${lang}-${n}`,
    );
    const why = reasons(lang, n, answers),
      drawn = new Set(answers);
    assert.equal(why.length, all.length);
    assert.ok(
      all.every((w: string, i: number) => (why[i] === WHY.none) === drawn.has(w)),
      `${lang}-${n}: a reason for each word never drawn, and only for them`,
    );
  });
});

test('the reasons players see', () => {
  const why = (lang: string, w: string): string =>
    reasons(lang, w.length, cut((ANSWERS as Record<string, Record<string, string>>)[lang]![w.length]!, w.length as Len))[
      words(lang, w.length).words.indexOf(w)
    ]!;
  assert.equal(why('fr', 'VARIA'), WHY.none);
  assert.equal(why('fr', 'BELLE'), WHY.none, 'common feminine forms can be drawn');
  assert.equal(why('fr', 'PARIS'), WHY.plural, 'the plural of PARI');
  assert.equal(why('fr', 'AIME'), WHY.none, 'AIMÉ');
  assert.equal(why('fr', 'MOQUE'), WHY.conjugated);
  assert.equal(why('fr', 'TARIE'), WHY.uncommon);
  assert.equal(why('fr', 'SALOPE'), WHY.offensive);
  assert.equal(why('en', 'DOYLY'), WHY.uncommon);
  assert.equal(why('en', 'WOMEN'), WHY.plural);
  assert.equal(why('en', 'TRIED'), WHY.conjugated);
});

test('a word written by hand in the rules is not both added and excluded', () => {
  for (const lang of ['fr', 'en']) {
    const r = RULES[lang],
      add = new Set(Object.values(r.add as Record<string, string>).flatMap(x => x.split(' ')));
    for (const k of ['plural', 'conjugated', 'proper', 'offensive', 'uncommon'])
      assert.deepEqual(
        r[k].split(' ').filter((w: string) => add.has(w)),
        [],
        `${lang} ${k}`,
      );
  }
});

test('the accents: one spelling for a played word, every one for a solution', async () => {
  const { readFileSync } = await import('node:fs');
  const plain = (w: string): string => w.normalize('NFD').replace(/\p{M}/gu, '');
  const at = (n: number): string[][] =>
    readFileSync(new URL(`../data/spellings/fr-${n}.txt`, import.meta.url), 'utf8')
      .trim()
      .split('\n')
      .map(l => l.split(' '));
  for (const n of [4, 5, 6, 7, 8]) {
    const lines = at(n),
      known = new Set(words('fr', n).words);
    assert.equal(lines.length, 2);
    for (const line of lines) {
      assert.equal(new Set(line.map(x => plain(x.split('/')[0]!))).size, line.length, 'one entry per word');
      for (const x of line)
        for (const w of x.split('/')) {
          assert.equal(w.length, n, `${w}: one character per tile`);
          assert.ok(known.has(plain(w)) && plain(w) === plain(x.split('/')[0]!), w);
        }
    }
    assert.ok(
      lines[0]!.every(w => !w.includes('/') && w !== plain(w)),
      'a played word: one spelling, with an accent',
    );
  }
  const [played, solution] = at(4);
  assert.ok(played!.includes('CAFÉ') && !played!.includes('AIMÉ') && solution!.includes('AIMÉ'));
  assert.ok(at(6)[1]!.includes('MARCHE/MARCHÉ'));
});
