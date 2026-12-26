// Makes Ensemble's answers, data/answers.json, from descaps-words (the word lists shared with Pigment) and the rules of
// data/word-rules.json (see scripts/word-rules.mjs). Run it when the rules change: every daily challenge not started
// yet changes with them. Usage: npm run answers
import { writeFileSync } from 'node:fs';
import { LENS, makeAnswers } from './word-rules.mjs';

const out = {};
for (const lang of ['fr', 'en']) {
  out[lang] = {};
  for (const n of LENS) {
    const a = makeAnswers(lang, n);
    out[lang][n] = a.join('');
    console.log(`${lang}-${n}: ${a.length} answers`);
  }
}
writeFileSync(new URL('../data/answers.json', import.meta.url), JSON.stringify(out));
