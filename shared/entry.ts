// The word being typed: its letters, a gap being a space, and the cursor, which can be put on any tile. Without moving
// the cursor, typing is as usual: letters add up from the first tile, erasing takes the last one.

export interface Entry {
  /** As many characters as the word has letters; a space where nothing is typed yet. */
  letters: string;
  /** The tile the next letter goes to; the word's length when it is past the last tile. */
  at: number;
}

export const emptyEntry = (len: number): Entry => ({ letters: ' '.repeat(len), at: 0 });

const put = (s: string, i: number, c: string): string => s.slice(0, i) + c + s.slice(i + 1);

/** A letter typed. In an empty tile, the cursor goes on to the next gap (after it, else before it), so the letters
 *  already placed are kept; over a letter, which it replaces, it goes on to the next tile. */
export function typeLetter(e: Entry, c: string): Entry {
  if (e.at >= e.letters.length) return e;
  const gap = e.letters[e.at] === ' ',
    letters = put(e.letters, e.at, c);
  if (!gap) return { letters, at: e.at + 1 };
  const after = letters.indexOf(' ', e.at),
    first = after < 0 ? letters.indexOf(' ') : after;
  return { letters, at: first < 0 ? letters.length : first };
}

/** Erasing: empties the cursor's tile, the others staying in place; if it is empty already, steps back and empties that one. */
export function erase(e: Entry): Entry {
  const at = e.at < e.letters.length && e.letters[e.at] !== ' ' ? e.at : Math.max(0, e.at - 1);
  return { letters: put(e.letters, at, ' '), at };
}

/** The cursor on a tile (kept within the word). */
export const moveTo = (e: Entry, at: number): Entry => ({ ...e, at: Math.max(0, Math.min(e.letters.length, at)) });

/** The first gap, or -1 when the word is complete. */
export const firstGap = (e: Entry): number => e.letters.indexOf(' ');
