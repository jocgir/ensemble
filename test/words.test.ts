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
