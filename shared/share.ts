// The result to share (Messages, Messenger…): a title line, each board's guess count (emoji up to 10), the address, then, for
// up to four boards, every board in colour, side by side. A board solved early is filled with black squares below its
// last guess, so the boards of a line stay aligned. Eight or sixteen boards would make a message far too long: they
// get the counts only.
import { feedback, solvedAt, type Game } from './game.ts';

const KEYCAPS = ['0️⃣', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
/** A number as a keycap emoji, up to 10 (🔟). */
export const keycap = (n: number): string => KEYCAPS[n]!;
/** A figure space: as wide as a digit, so that plain numbers line up. */
const FIGURE = '\u2007';
const SQUARES = ['⬜', '🟨', '🟩'];
const FILL = '⬛', MISSED = '🟥';
/** The most boards drawn in colour. */
export const MAX_GRIDS = 4;

/** One board's lines: its guesses in colour, up to the one that solved it. */
const boardLines = (g: Game, b: number, solved: number): string[] =>
  (solved >= 0 ? g.guesses.slice(0, solved + 1) : g.guesses).map(x => feedback(x, g.answers[b]!).map(c => SQUARES[c]).join(''));

/**
 * The text to share. `title`: the first line (the game, its formation, the challenge's number…), `score`: « 9/9 » or
 * « X/9 », `cols`: boards per line, `site`: the address to play.
 */
export function shareText(g: Game, { title, score, cols, site }: { title: string; score: string; cols: number; site: string }): string {
  const s = solvedAt(g), n = g.answers.length, out = [`${title} · ${score}`];
  // Each board's guess count: keycaps up to 10; past 10, two keycaps would read as two numbers (« 1 1 » for 11), so
  // every count is then a plain number, padded to line up, and a missed board is an X.
  const plain = s.some(x => x + 1 > 10);
  const count = (x: number): string => (plain ? (x >= 0 ? String(x + 1) : 'X').padStart(2, FIGURE) : x >= 0 ? keycap(x + 1) : MISSED);
  if (n > 1) for (let i = 0; i < n; i += cols) out.push(s.slice(i, i + cols).map(count).join(plain ? '  ' : ' '));
  out.push(site);
  if (n > MAX_GRIDS) return out.join('\n');
  const blocks: string[] = [];
  for (let i = 0; i < n; i += cols) {
    const boards = s.slice(i, i + cols).map((x, j) => boardLines(g, i + j, x));
    const height = Math.max(...boards.map(l => l.length));
    const width = g.answers[0]!.length;
    const lines: string[] = [];
    for (let r = 0; r < height; r++) lines.push(boards.map(l => l[r] ?? FILL.repeat(width)).join(' '));
    blocks.push(lines.join('\n'));
  }
  return out.join('\n') + '\n\n' + blocks.join('\n\n');
}
