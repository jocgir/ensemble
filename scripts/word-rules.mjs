// Which words can be drawn, and why the others cannot. The words and their labels come from descaps-words (most common
// first; labels: 1 feminine, 2 plural, 4 conjugated verb, 8 proper noun); Ensemble's own rules are in
// data/word-rules.json. scripts/answers.mjs makes the answers with them, scripts/build-ui.mjs the reasons the page shows.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const dir = dirname(createRequire(import.meta.url).resolve('descaps-words/meta.json'));
export const RULES = JSON.parse(readFileSync(new URL('../data/word-rules.json', import.meta.url), 'utf8'));
export const LENS = [4, 5, 6, 7, 8];
/** Why a word is never drawn, one character per word (the page's shared/game.ts names them): 0 it can be drawn. */
export const WHY = { none: '0', uncommon: '1', plural: '2', conjugated: '4', inflected: '6', proper: '8', offensive: '9' };

const split = (s, n) => s.match(new RegExp(`.{${n}}`, 'g')) ?? [];
const read = f => readFileSync(join(dir, f), 'utf8').trim();
const lists = {};
/** The words of a language and length, and their labels. */
export function words(lang, n) {
  return (lists[`${lang}-${n}`] ??= {
    words: split(read(`${lang}-${n}.txt`), n),
    labels: [...read(`${lang}-${n}.f.txt`)].map(c => c.charCodeAt(0) - 48),
  });
}

const known = {};
/** English has no reliable label for every inflected form: a word made of another one and an ending. */
function englishForm(x) {
  known.en ??= new Set(LENS.flatMap(n => words('en', n).words));
  const has = (cut, end = '') => known.en.has(x.slice(0, -cut) + end);
  if (x.endsWith('IED') && has(3, 'Y')) return WHY.conjugated;
  if (x.endsWith('IES') && has(3, 'Y')) return WHY.inflected;
  if (x.endsWith('ED') && (has(1) || has(2) || has(3))) return WHY.conjugated;
  if (x.endsWith('ING') && (has(3) || has(3, 'E') || has(4))) return WHY.conjugated;
  if (x.endsWith('ES') && (has(2) || has(1))) return WHY.inflected;
  if (x.endsWith('S') && !x.endsWith('SS') && has(1)) return WHY.inflected;
  return null;
}

const sets = {};
/** The rule that keeps a word from being drawn (WHY), or null: common enough or not is for the caller to say. */
export function excluded(lang, word, label) {
  const own = (sets[lang] ??= Object.fromEntries(
    ['add', 'offensive', 'proper', 'plural', 'conjugated', 'uncommon'].map(k => [
      k,
      new Set((k === 'add' ? Object.values(RULES[lang].add).join(' ') : RULES[lang][k]).split(' ').filter(Boolean)),
    ]),
  ));
  if (own.add.has(word)) return null;
  for (const k of ['offensive', 'proper', 'plural', 'conjugated', 'uncommon']) if (own[k].has(word)) return WHY[k];
  if (label & 8) return WHY.proper;
  if ((label & 6) === 6) return WHY.inflected;
  if (label & 4) return WHY.conjugated;
  if (label & 2) return WHY.plural;
  return lang === 'en' ? englishForm(word) : null;
}

/** The words that can be drawn, for a language and length. */
export function makeAnswers(lang, n) {
  const { words: all, labels } = words(lang, n),
    label = new Map(all.map((w, i) => [w, labels[i]]));
  const from = lang === 'fr' && n === 5 ? split(readFileSync(new URL('../data/quatuor-fr-5.txt', import.meta.url), 'utf8').trim(), 5) : all;
  // A feminine form is drawn only when it was added by hand: its label is right, but it is often just as common as rare.
  const picked = from.filter(w => !(label.get(w) & 1) && !excluded(lang, w, label.get(w)));
  const added = (RULES[lang].add[n] ?? '').split(' ').filter(Boolean);
  for (const w of added) if (w.length !== n || !label.has(w)) throw new Error(`${lang}-${n}: ${w} is not a word of descaps-words`);
  return [...new Set([...picked.slice(0, RULES[lang].count[n]), ...added])];
}

/** For each word of descaps-words' list, in its order, why it is never drawn (WHY). */
export function reasons(lang, n, answers) {
  const { words: all, labels } = words(lang, n),
    drawn = new Set(answers);
  return all.map((w, i) => (drawn.has(w) ? WHY.none : (excluded(lang, w, labels[i]) ?? WHY.uncommon))).join('');
}
