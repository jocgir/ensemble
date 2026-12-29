// The move from ensemble.descaps.ca to pluriel.descaps.ca, the game's name since January 2027. Both addresses serve this
// same app. What a browser keeps belongs to one address, so the old one hands its progress over to the new one, in the
// address's fragment (after the #: it is never sent to a server). src/ui/move.ts does it; this file has no page in it.
import { emptyProgress, sanitize, type Progress } from './progress.ts';

const OLD = 'ensemble',
  NEW = 'pluriel',
  /** The fragment's keys: the progress, and the page to open (#account…). */
  DATA = 'from-ensemble',
  PAGE = 'to';
/** A longer address could be refused by a browser: the player moves without the progress (hundreds of games fit). */
const MAX = 500_000;

const swap = (origin: string, from: string, to: string): string | null => {
  const u = new URL(origin);
  // Locally, ensemble.localhost and pluriel.localhost play the two addresses. Never a preview (….ensemble-xyz.pages.dev).
  if (u.hostname !== `${from}.descaps.ca` && u.hostname !== `${from}.localhost`) return null;
  u.hostname = u.hostname.replace(from, to);
  return u.origin;
};
/** From the old address, the new one; null anywhere else. */
export const newOrigin = (origin: string): string | null => swap(origin, OLD, NEW);
/** From the new address, the old one; null anywhere else. */
export const oldOrigin = (origin: string): string | null => swap(origin, NEW, OLD);

/** What an account's copy hands over: its options alone (its games and statistics are on the account). Not dated, so
 *  that the account's own always win. */
export const optionsOnly = (p: Progress): Progress => ({ ...emptyProgress(), prefs: p.prefs && { ...p.prefs, t: 0 } });

const isEmpty = (p: Progress): boolean => !Object.keys(p.games).length && !Object.keys(p.stats).length && !p.prefs;

/** The fragment that carries a progress (null: nothing to carry) and the current page's own fragment. */
export function pack(p: Progress | null, page: string): string {
  const q = new URLSearchParams();
  if (p && !isEmpty(p)) {
    const bytes = new TextEncoder().encode(JSON.stringify(p));
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    const data = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (data.length <= MAX) q.set(DATA, data);
  }
  if (!q.has(DATA)) return page ? '#' + page : '';
  if (page) q.set(PAGE, page);
  return '#' + q;
}

/** What a fragment carries, checked entry by entry like any stored progress; null when it carries nothing. */
export function unpack(hash: string): { progress: Progress; page: string } | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const data = q.get(DATA);
  if (data === null) return null;
  let progress = emptyProgress();
  try {
    const bytes = Uint8Array.from(atob(data.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    progress = sanitize(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {}
  return { progress, page: q.get(PAGE) ?? '' };
}

const nothingPlayed = (p: Progress): boolean => !Object.keys(p.stats).length && !Object.values(p.games).some(g => g.guesses.length);
/** Whether to keep what arrived: anyone can write such a link, so it must come from the old address, or find a device
 *  where nothing was played yet (an installed app may hide where it comes from). */
export const welcome = (kept: Progress, referrer: string, origin: string): boolean => {
  const old = oldOrigin(origin);
  if (!old) return false;
  return (!!referrer && URL.canParse(referrer) && new URL(referrer).origin === old) || nothingPlayed(kept);
};
