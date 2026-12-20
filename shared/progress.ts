// What Ensemble keeps for a player: the game in progress of each kind of game, the statistics of each kind, and the
// preferences (the last setup and the options). The page keeps it in the browser (localStorage); signed in, the server
// keeps a copy on the account, and each device merges its copy with the account's, entry by entry:
// - a game: a later daily challenge wins; the same challenge (or the same practice words): the one with more guesses
//   (guesses are only ever added), then the finished one, then the newer; other practice words: the newer;
// - statistics: the one that counts more games (counts only grow), then the newer;
// - preferences: the newer.
// sanitize() reads untrusted JSON (the server's request body, an old browser copy) and keeps only valid entries.
import { isGameKey, isLen, isMode, isSize, isVariant, isWordLang, parseKey, type Game, type Len, type Mode, type Size,
  type Stats, type Variant, type WordLang } from './game.ts';

export interface Options {
  /** Show above each board how many words still fit. */
  count: boolean;
  /** Each guess must reuse the hints of an open board. */
  hard: boolean;
  /** The on-screen keyboard. */
  layout: 'qwerty' | 'azerty';
}
export interface Prefs {
  lang: WordLang; size: Size; len: Len; mode: Mode; variant: Variant;
  opts: Options;
  /** The help was shown once. */
  seen: boolean;
  t: number;
}
export interface Progress {
  games: Record<string, Game>;
  stats: Record<string, Stats>;
  prefs: Prefs | null;
}

export const defaultOptions = (): Options => ({ count: false, hard: false, layout: 'qwerty' });
export const emptyProgress = (): Progress => ({ games: {}, stats: {}, prefs: null });

/** At most this many entries of each kind: every combination of language, formation, length, mode and variant. */
export const MAX_ENTRIES = 2 * 5 * 5 * 2 * 2;
const MAX_GUESSES = 30;

const int = (x: unknown, max = 1e9): number | null => (Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max ? x as number : null);
const time = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
const obj = (x: unknown): Record<string, unknown> | null => (x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : null);

/** A game, if it is one of this kind (its words have the key's count and length), else null. */
export function cleanGame(key: string, raw: unknown): Game | null {
  const k = parseKey(key), o = obj(raw);
  if (!k || !o || !Array.isArray(o.answers) || !Array.isArray(o.guesses)) return null;
  const word = (w: unknown): w is string => typeof w === 'string' && w.length === k.len && /^[A-Z]+$/.test(w);
  if (o.answers.length !== k.size || !o.answers.every(word) || new Set(o.answers).size !== k.size) return null;
  if (o.guesses.length > MAX_GUESSES || !o.guesses.every(word)) return null;
  const g: Game = { answers: [...o.answers], guesses: [...o.guesses], done: o.done === true, t: time(o.t) };
  if (k.mode === 'daily') { const d = int(o.day, 1e6); if (!d) return null; g.day = d; }
  return g;
}
/** Statistics, cleaned (counts are whole numbers, wins never more than games), or null. */
export function cleanStats(raw: unknown): Stats | null {
  const o = obj(raw);
  if (!o) return null;
  const played = int(o.played), won = int(o.won), streak = int(o.streak), best = int(o.best);
  if (played === null || won === null || streak === null || best === null || won > played) return null;
  const dist: Record<string, number> = {};
  for (const [n, v] of Object.entries(obj(o.dist) || {})) { const c = int(v); if (c && int(+n, MAX_GUESSES) && +n > 0) dist[String(+n)] = c; }
  const last = o.last == null ? null : int(o.last, 1e6);
  const st: Stats = { played, won, streak, best, dist, last, t: time(o.t) };
  const lr = int(o.lastResult, MAX_GUESSES);
  if (lr !== null) st.lastResult = lr;
  return st;
}
export function cleanPrefs(raw: unknown): Prefs | null {
  const o = obj(raw);
  if (!o || !isWordLang(o.lang) || !isSize(o.size) || !isLen(o.len) || !isMode(o.mode) || !isVariant(o.variant)) return null;
  const op = obj(o.opts) || {};
  return { lang: o.lang, size: o.size, len: o.len, mode: o.mode, variant: o.variant,
    opts: { count: op.count === true, hard: op.hard === true, layout: op.layout === 'azerty' ? 'azerty' : 'qwerty' },
    seen: o.seen === true || o.seen === 1, t: time(o.t) };
}
/** Untrusted JSON as progress: invalid entries are dropped, and at most MAX_ENTRIES of each kind are kept. */
export function sanitize(raw: unknown): Progress {
  const o = obj(raw) || {}, out = emptyProgress();
  for (const [k, v] of Object.entries(obj(o.games) || {}).slice(0, MAX_ENTRIES)) { const g = cleanGame(k, v); if (g) out.games[k] = g; }
  for (const [k, v] of Object.entries(obj(o.stats) || {}).slice(0, MAX_ENTRIES)) { if (!isGameKey(k)) continue; const s = cleanStats(v); if (s) out.stats[k] = s; }
  out.prefs = cleanPrefs(o.prefs);
  return out;
}

const same = (a: string[], b: string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
/** The copy of a game to keep, of two devices' copies. */
export function pickGame(a: Game, b: Game): Game {
  if ((a.day ?? 0) !== (b.day ?? 0)) return (a.day ?? 0) > (b.day ?? 0) ? a : b;
  if (same(a.answers, b.answers)) {
    if (a.guesses.length !== b.guesses.length) return a.guesses.length > b.guesses.length ? a : b;
    if (a.done !== b.done) return a.done ? a : b;
  }
  return (b.t ?? 0) > (a.t ?? 0) ? b : a;
}
/** The statistics to keep, of two devices' copies. */
export const pickStats = (a: Stats, b: Stats): Stats =>
  a.played !== b.played ? (a.played > b.played ? a : b) : ((b.t ?? 0) > (a.t ?? 0) ? b : a);
export const pickPrefs = (a: Prefs | null, b: Prefs | null): Prefs | null => (!a ? b : !b ? a : b.t > a.t ? b : a);

/** Two copies merged, entry by entry. */
export function merge(a: Progress, b: Progress): Progress {
  const out: Progress = { games: { ...a.games }, stats: { ...a.stats }, prefs: pickPrefs(a.prefs, b.prefs) };
  for (const [k, g] of Object.entries(b.games)) out.games[k] = out.games[k] ? pickGame(out.games[k]!, g) : g;
  for (const [k, s] of Object.entries(b.stats)) out.stats[k] = out.stats[k] ? pickStats(out.stats[k]!, s) : s;
  return out;
}

/** Quatuor's copy (localStorage `quatuor-v1`, or passed by its old address in #import=): French Quartets of 5 letters. */
export function fromQuatuor(raw: unknown): Progress | null {
  const o = obj(raw);
  if (!o) return null;
  const games: Record<string, unknown> = {}, stats: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj(o.games) || {})) games[`fr-4-5-${k}`] = v;
  for (const [k, v] of Object.entries(obj(o.stats) || {})) stats[`fr-4-5-${k}`] = v;
  const p = sanitize({ games, stats });
  const op = obj(o.opts) || {};
  p.prefs = { lang: 'fr', size: 4, len: 5, mode: isMode(o.mode) ? o.mode : 'daily', variant: isVariant(o.variant) ? o.variant : 'classic',
    opts: { count: op.count === true, hard: op.hard === true, layout: op.layout === 'azerty' ? 'azerty' : 'qwerty' }, seen: !!o.seen, t: 0 };
  return p;
}
/** Ensemble's first browser copy (`ensemble-v1`): the same entries, its keys without a length (lang-size-mode-variant)
 *  being 5-letter games, and the preferences at the top level. */
export function fromV1(raw: unknown): Progress | null {
  const o = obj(raw);
  if (!o) return null;
  const fix = (m: unknown): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj(m) || {})) { const q = k.split('-'); out[q.length === 4 ? `${q[0]}-${q[1]}-5-${q[2]}-${q[3]}` : k] = v; }
    return out;
  };
  const p = sanitize({ games: fix(o.games), stats: fix(o.stats), prefs: { ...o, len: o.len ?? 5, t: 0 } });
  return p;
}
