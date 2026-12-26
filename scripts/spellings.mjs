// Makes data/spellings/fr-<n>.txt: how French words are written with their accents, from Lexique 3.83 (CC BY-SA 4.0,
// http://www.lexique.org). The game is played without accents; it adds them to a word once played, when only one
// spelling is possible. Each file has two lines of words, all with their accents:
// - the words with a single spelling, when it has an accent (CAFÉ), whatever their form;
// - as solutions, the words whose spelling differs from the first line's: only nouns, adjectives, infinitives… count
//   then, not conjugated verbs or plurals (AIMÉ), and several spellings are joined by a slash (MARCHE/MARCHÉ).
// Only run it to change the rule or Lexique's version. Usage: node scripts/spellings.mjs <Lexique383.tsv>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { LENS, words } from './word-rules.mjs';

/** A spelling that is rarer than this among a solution's is left out (TYPÉ for TYPE). */
const RARE = 0.03;
const file = process.argv[2];
if (!file) throw new Error('Usage: node scripts/spellings.mjs <Lexique383.tsv>');
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '');

const [head, ...lines] = readFileSync(file, 'utf8').trim().split(/\r?\n/);
const col = Object.fromEntries(head.split('\t').map((c, i) => [c, i]));
/** plain word → spelling → its frequency, and the part of it that can be a solution (-1: never). */
const known = new Map();
for (const line of lines) {
  const r = line.split('\t'),
    spelling = r[col.ortho].replace(/œ/g, 'oe').replace(/æ/g, 'ae').toUpperCase().normalize('NFC'),
    w = plain(spelling);
  if (!/^[A-Z]{4,8}$/.test(w)) continue;
  const verb = ['VER', 'AUX'].includes(r[col.cgram]),
    solution = verb ? r[col.infover].includes('inf') : r[col.nombre] !== 'p',
    f = +r[col.freqfilms2] + +r[col.freqlivres];
  if (!known.has(w)) known.set(w, new Map());
  const of = known.get(w),
    was = of.get(spelling) ?? -1;
  of.set(spelling, solution ? Math.max(was, 0) + f : was);
}

mkdirSync(new URL('../data/spellings/', import.meta.url), { recursive: true });
for (const n of LENS) {
  const single = [],
    solutions = [];
  for (const w of words('fr', n).words) {
    const of = known.get(w);
    if (!of) continue;
    const played = of.size === 1 ? [...of.keys()][0] : w;
    if (played !== w) single.push(played);
    const can = [...of].filter(([, f]) => f >= 0).sort((a, b) => b[1] - a[1]),
      total = can.reduce((t, [, f]) => t + f, 0),
      solution = can
        .filter(([, f], i) => i === 0 || f >= RARE * total)
        .map(([s]) => s)
        .join('/');
    if (solution && solution !== played) solutions.push(solution);
  }
  writeFileSync(new URL(`../data/spellings/fr-${n}.txt`, import.meta.url), `${single.join(' ')}\n${solutions.join(' ')}\n`);
  console.log(`fr-${n}: ${single.length} words with one spelling, ${solutions.length} solutions of their own`);
}
