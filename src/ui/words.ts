// The words: the answers of each language and length are in the page (data/answers.json, made by scripts/answers.mjs);
// the words accepted as guesses (public/dict/<lang>-<n>.txt, much bigger, copied from descaps-words by the build) are loaded when first needed, and kept by
// the browser (Cache API), so the game also checks guesses offline once a list has been used.
import ANSWERS from '../../data/answers.json' with { type: 'json' };
import { cut, type Len, type WordLang } from '../../shared/game.ts';

const answers: Partial<Record<string, string[]>> = {};
/** The words that can be drawn, for a language and a length. */
export function answerList(lang: WordLang, len: Len): string[] {
  const k = `${lang}-${len}`;
  return (answers[k] ??= cut((ANSWERS as Record<string, Record<string, string>>)[lang]![String(len)]!, len));
}

const CACHE = 'ensemble-dict';
const lists: Record<string, Set<string>> = {};
const pending: Record<string, Promise<Set<string> | null> | undefined> = {};
/** A valid list: n-letter words glued together, in capitals. */
const valid = (x: string, n: number): boolean => !!x && x.length % n === 0 && /^[A-Z]+$/.test(x);

async function fetchList(url: string): Promise<string | null> {
  const cache = 'caches' in self ? await caches.open(CACHE).catch(() => null) : null;
  try {
    const r = await fetch(url);
    if (r.ok) {
      const text = (await r.text()).trim();
      if (cache) void cache.put(url, new Response(text));
      return text;
    }
  } catch {}
  const hit = await cache?.match(url);
  return hit ? (await hit.text()).trim() : null;
}

const WHY = { 1: 'uncommon', 2: 'plural', 4: 'conjugated', 6: 'inflected', 8: 'proper', 9: 'offensive' } as const;
/** The rule that keeps an accepted word from ever being drawn. */
export type Why = (typeof WHY)[keyof typeof WHY];
const reasons: Record<string, Map<string, Why>> = {};
/** Why an accepted word is never drawn; undefined when it can be, or while the reasons are not loaded. */
export const whyNot = (lang: WordLang, len: Len, word: string): Why | undefined => reasons[`${lang}-${len}`]?.get(word);
/** The reasons, one digit per word of the list, in its order (made by the build: scripts/word-rules.mjs). */
async function loadReasons(k: string, words: string[]): Promise<void> {
  const x = await fetchList(`/dict/${k}.why.txt`);
  if (x?.length !== words.length || !/^\d+$/.test(x)) return;
  const m = new Map<string, Why>();
  words.forEach((w, i) => {
    const why = WHY[+x[i]! as keyof typeof WHY];
    if (why) m.set(w, why);
  });
  reasons[k] = m;
}

/** French words with their accents, by plain word: how one is written once played, and as a solution. */
const spellings: Record<string, { played: Map<string, string>; solution: Map<string, string> }> = {};
const plain = (w: string): string => w.normalize('NFD').replace(/\p{M}/gu, '');
/** A played word with its accents, when it has only one spelling (CAFE → CAFÉ); as typed otherwise (MARCHE). */
export const spelled = (lang: WordLang, len: Len, word: string): string => spellings[`${lang}-${len}`]?.played.get(word) ?? word;
/** The spellings of a solution, most common first: AIMÉ (never the verb), or MARCHE and MARCHÉ. */
export const solutionSpellings = (lang: WordLang, len: Len, word: string): string[] =>
  (spellings[`${lang}-${len}`]?.solution.get(word) ?? spelled(lang, len, word)).split('/');
/** Loads the accents (data/spellings/, French only); true when they just arrived. Without them, the words simply stay
 *  as typed. */
export async function loadSpellings(lang: WordLang, len: Len): Promise<boolean> {
  const k = `${lang}-${len}`;
  if (lang !== 'fr' || spellings[k]) return false;
  const lines = (await fetchList(`/dict/${k}.accents.txt`))?.split('\n');
  if (lines?.length !== 2 || !lines.every(l => /^[\p{Lu}/ ]+$/u.test(l))) return false;
  const [played, solution] = lines.map(l => new Map(l.split(' ').map(x => [plain(x.split('/')[0]!), x])));
  spellings[k] = { played: played!, solution: solution! };
  return true;
}

/** The words accepted as guesses (the answers included), or null when the list cannot be loaded (it is asked again
 *  at the next guess). */
export function guessList(lang: WordLang, len: Len): Promise<Set<string> | null> {
  const k = `${lang}-${len}`;
  if (lists[k]) return Promise.resolve(lists[k]);
  return (pending[k] ??= fetchList(`/dict/${k}.txt`).then(x => {
    pending[k] = undefined;
    if (!x || !valid(x, len)) return null;
    const words = cut(x, len),
      w = new Set(words);
    void loadReasons(k, words);
    for (const a of answerList(lang, len)) w.add(a);
    return (lists[k] = w);
  }));
}
