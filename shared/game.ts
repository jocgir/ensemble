// The game's rules, shared by the page and the tests (and the server, which checks what it keeps): the formations, the
// word lengths, the colours of a guess, the daily draw, when a game is over, hard mode and the statistics.
// The daily draw must never change: everyone gets the same words on the same day, and a French Quartet of 5 letters
// keeps Quatuor's draw.

/** The languages of the words to find (the page's own language is separate: descaps.ca's twelve). */
export const WORD_LANGS = ['fr', 'en'] as const;
export type WordLang = (typeof WORD_LANGS)[number];
/** The formations: 1 (Solo, a plain Wordle), 2 (Duo), 4 (Quartet), 8 (Octet) or 16 (Orchestra) words at once. */
export const SIZES = [1, 2, 4, 8, 16] as const;
export type Size = (typeof SIZES)[number];
export const LENS = [4, 5, 6, 7, 8] as const;
export type Len = (typeof LENS)[number];
export const MODES = ['daily', 'practice'] as const;
export type Mode = (typeof MODES)[number];
/** Classic: every board is visible. Sequence: one board at a time, the next revealed when the previous is solved. */
export const VARIANTS = ['classic', 'seq'] as const;
export type Variant = (typeof VARIANTS)[number];

export const isWordLang = (x: unknown): x is WordLang => (WORD_LANGS as readonly unknown[]).includes(x);
export const isSize = (x: unknown): x is Size => (SIZES as readonly unknown[]).includes(x);
export const isLen = (x: unknown): x is Len => (LENS as readonly unknown[]).includes(x);
export const isMode = (x: unknown): x is Mode => (MODES as readonly unknown[]).includes(x);
export const isVariant = (x: unknown): x is Variant => (VARIANTS as readonly unknown[]).includes(x);

/** One game: its words, the guesses so far, and whether its result is counted. `day`: the daily challenge's number.
 *  `t`: when it last changed (ms), to pick the newer of two devices' copies. */
export interface Game {
  day?: number;
  answers: string[];
  guesses: string[];
  done: boolean;
  t?: number;
}
/** The statistics of one kind of game (language, formation, length, mode, variant). `dist`: guesses → games won. */
export interface Stats {
  played: number;
  won: number;
  streak: number;
  best: number;
  dist: Record<string, number>;
  /** The last daily challenge counted (its number), for the streak. */
  last: number | null;
  /** The last game's result: its number of guesses when won, 0 when lost. */
  lastResult?: number;
  t?: number;
}
/** The variant a formation is played in: Solo is always classic. */
export const variantOf = (size: Size, variant: Variant): Variant => (size === 1 ? 'classic' : variant);
/** What a game is played as. */
export interface Setup {
  lang: WordLang;
  size: Size;
  len: Len;
  mode: Mode;
  variant: Variant;
}

/** The key of a kind of game: « fr-4-5-daily-classic ». */
export const gameKey = (s: Setup): string => `${s.lang}-${s.size}-${s.len}-${s.mode}-${s.variant}`;
const KEY_RE = /^(fr|en)-(1|2|4|8|16)-([4-8])-(daily|practice)-(classic|seq)$/;
export const isGameKey = (k: string): boolean => KEY_RE.test(k);
/** A key's setup, or null. */
export function parseKey(k: string): Setup | null {
  const m = KEY_RE.exec(k);
  return m ? { lang: m[1] as WordLang, size: +m[2]! as Size, len: +m[3]! as Len, mode: m[4] as Mode, variant: m[5] as Variant } : null;
}

// Solo has no sequence: one board is already one at a time.
const MAX0: Record<Size, Record<Variant, number>> = {
  1: { classic: 6, seq: 6 },
  2: { classic: 7, seq: 8 },
  4: { classic: 9, seq: 10 },
  8: { classic: 13, seq: 15 },
  16: { classic: 21, seq: 24 },
};
/** The guesses allowed: with 4 letters, one more (fewer hints per guess). */
export const maxRows = (size: Size, len: Len, variant: Variant): number => MAX0[size][variant] + (len === 4 ? 1 : 0);

/** The colours of a guess against a word: 2 right place, 1 elsewhere in the word, 0 absent (or not that many times). */
export function feedback(guess: string, answer: string): number[] {
  const L = answer.length,
    r = new Array<number>(L).fill(0),
    left: Record<string, number> = {};
  for (let i = 0; i < L; i++) {
    if (guess[i] === answer[i]) r[i] = 2;
    else left[answer[i]!] = (left[answer[i]!] || 0) + 1;
  }
  for (let i = 0; i < L; i++)
    if (!r[i] && (left[guess[i]!] || 0) > 0) {
      r[i] = 1;
      left[guess[i]!]!--;
    }
  return r;
}

/** The challenges are numbered from 1 January 2026 (day 1), in the player's own time zone. */
const EPOCH = new Date(2026, 0, 1);
export const dayNum = (d = new Date()): number =>
  Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - EPOCH.getTime()) / 864e5) + 1;
/** A seeded random generator (mulberry32). */
export const rng = (seed: number): (() => number) => {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};
/** n different words drawn from a list. */
export function draw(list: readonly string[], n: number, random: () => number): string[] {
  const s = new Set<string>();
  while (s.size < n) s.add(list[Math.floor(random() * list.length)]!);
  return [...s];
}
/** The daily challenge's words: the same for everyone. Quatuor's French 5-letter draw is kept; every other
 *  combination has its own seed. */
export const dailyAnswers = (list: readonly string[], s: Setup, day: number): string[] =>
  draw(
    list,
    s.size,
    rng(
      day * 7919 +
        (s.variant === 'seq' ? 104729 : 0) +
        20260101 +
        (s.lang === 'en' ? 7777 : 0) +
        (s.size === 4 ? 0 : s.size * 31337) +
        (s.len === 5 ? 0 : s.len * 1000003),
    ),
  );

/** For each board, the guess that solved it (its index), or -1. */
export const solvedAt = (g: Game): number[] => g.answers.map(a => g.guesses.indexOf(a));
/** The first board not solved yet (the one shown in Sequence), or -1. */
export const activeBoard = (g: Game): number => solvedAt(g).findIndex(x => x < 0);
export const isWon = (g: Game): boolean => solvedAt(g).every(x => x >= 0);
export const isOver = (g: Game, rows: number): boolean => isWon(g) || g.guesses.length >= rows;

/** For each board, how many of a list's words still fit the guesses made. A guess is compared with a word once for all
 *  the boards, as there can be 16 boards and thousands of words. */
export function remaining(g: Game, list: Iterable<string>): number[] {
  const seen = g.guesses.map(x => g.answers.map(a => feedback(x, a).join('')));
  const n = g.answers.map(() => 0);
  for (const w of list) {
    let open = g.answers.map((_, b) => b);
    for (let i = 0; i < seen.length && open.length; i++) {
      const p = feedback(g.guesses[i]!, w).join('');
      open = open.filter(b => seen[i]![b] === p);
    }
    for (const b of open) n[b]!++;
  }
  return n;
}

/** Hard mode: a guess must reuse the green and yellow letters of at least one open board. */
export function hardOk(g: Game, word: string): boolean {
  if (!g.guesses.length) return true;
  const s = solvedAt(g);
  return g.answers.some(
    (a, b) =>
      s[b]! < 0 &&
      g.guesses.every(x => {
        const p = feedback(x, a);
        for (let i = 0; i < word.length; i++) if (p[i] === 2 && word[i] !== x[i]) return false;
        const need: Record<string, number> = {};
        for (let i = 0; i < word.length; i++) if (p[i]) need[x[i]!] = (need[x[i]!] || 0) + 1;
        return Object.entries(need).every(([c, n]) => [...word].filter(y => y === c).length >= n);
      }),
  );
}

/** What the keyboard knows of each letter, board by board: the best colour seen (null: not tried on that board).
 *  A solved board counts only the guesses up to the one that solved it. */
export function keyStates(g: Game): Record<string, (number | null)[]> {
  const s = solvedAt(g),
    st: Record<string, (number | null)[]> = {};
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') st[c] = g.answers.map(() => null);
  g.answers.forEach((a, b) => {
    for (const x of s[b]! >= 0 ? g.guesses.slice(0, s[b]! + 1) : g.guesses) {
      const p = feedback(x, a);
      for (let i = 0; i < x.length; i++) {
        const v = st[x[i]!]![b]!;
        if (v === null || p[i]! > v) st[x[i]!]![b] = p[i]!;
      }
    }
  });
  return st;
}

export const emptyStats = (): Stats => ({ played: 0, won: 0, streak: 0, best: 0, dist: {}, last: null });
/** Counts a finished game in its statistics (once: the game is then marked done). Returns false if already counted. */
export function record(g: Game, st: Stats, mode: Mode): boolean {
  if (g.done) return false;
  g.done = true;
  const won = isWon(g);
  st.played++;
  if (won) {
    st.won++;
    const n = g.guesses.length;
    st.dist[n] = (st.dist[n] || 0) + 1;
    if (mode === 'daily') {
      st.streak = st.last === g.day! - 1 ? st.streak + 1 : 1;
      st.last = g.day!;
    } else st.streak++;
    st.best = Math.max(st.best, st.streak);
  } else {
    st.streak = 0;
    if (mode === 'daily') st.last = g.day!;
  }
  st.lastResult = won ? g.guesses.length : 0;
  return true;
}

/** Splits a string of n-letter words glued together (the lists' format). */
export const cut = (s: string, n: number): string[] => s.match(new RegExp('.{' + n + '}', 'g')) || [];
