// The player's progress (shared/progress.ts): the game in progress of each kind of game, the statistics and the
// preferences. It lives in this browser (localStorage); signed in, it is also kept on the account: the page sends its
// copy (POST /api/progress) and keeps the merge it gets back, at the start, a moment after each change, when the page
// is hidden and when the network comes back. Each device merges entry by entry, so nothing played is lost.
// - Signed out, the progress stays in this browser only. Signing in merges it into the account.
// - Another account signing in on this device starts from that account's progress, not from the previous one's.
// - Signing out (here or in another app of descaps.ca) clears this device's copy of the account's progress.
// The first time, Pluriel takes over its first version's copy (`ensemble-v1`).
import { emptyProgress, fromV1, merge, sanitize, type Progress } from '../../shared/progress.ts';
import type { ProgressView, SessionView } from '../../shared/api.ts';

const KEY = 'ensemble:progress',
  OWNER = 'ensemble:owner';
const read = (k: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch {
    return null;
  }
};

/** The progress kept by this browser; the first time, what the game's first version left. */
function load(): Progress {
  const kept = read(KEY);
  if (kept) return sanitize(kept);
  return fromV1(read('ensemble-v1')) ?? emptyProgress();
}
let P: Progress = load();
const write = (): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(P));
  } catch {}
};
write();

/** Adds what the old address handed over (move.ts), entry by entry. Called at the start, before the game is drawn. */
export function take(p: Progress): void {
  P = merge(P, p);
  write();
}
/** Whether this device's copy is an account's (then the account has it too). */
export const isAccountCopy = (): boolean => read(OWNER) !== null;
/** Sends an account's copy to it, if that account is still the one signed in; what comes back is left aside. */
export async function flushAccount(): Promise<void> {
  try {
    const s = (await (await fetch('/api/session', { credentials: 'same-origin' })).json()) as SessionView;
    if (!s.signedIn || s.account !== read(OWNER)) return;
    await fetch('/api/progress', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(P),
      credentials: 'same-origin',
    });
  } catch {}
}

/** The progress: the page reads and changes it in place, then calls save(). */
export const progress = (): Progress => P;

let account: string | null = null;
let listener: () => void = () => {};
/** Called when a sync brought changes from another device. */
export const onRemote = (fn: () => void): void => {
  listener = fn;
};

let timer: ReturnType<typeof setTimeout> | undefined;
/** Keeps the progress in this browser, and on the account a moment later. */
export function save(): void {
  write();
  clearTimeout(timer);
  if (account) timer = setTimeout(() => void sync(), 1500);
}

let running: Promise<void> | null = null;
/** Sends this copy to the account and keeps the merge. Offline or refused, it is tried again later. */
export function sync(keepalive = false): Promise<void> {
  if (!account) return Promise.resolve();
  if (running) return running.then(() => sync(keepalive));
  const sent = JSON.stringify(P);
  running = (async () => {
    try {
      const r = await fetch('/api/progress', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: sent,
        credentials: 'same-origin',
        keepalive: keepalive && sent.length < 60_000,
      });
      if (!r.ok) return;
      const theirs = sanitize((await r.json()) as ProgressView);
      // What changed here while the request was out is merged too.
      const next = merge(theirs, P);
      const changed = JSON.stringify(next) !== JSON.stringify(P);
      P = next;
      write();
      if (changed && JSON.stringify(next) !== sent) listener();
    } catch {
    } finally {
      running = null;
    }
  })();
  return running;
}

/** The session is known: follows the account (see the header). `offline`: the session is this device's last copy. */
export function useAccount(s: SessionView, offline: boolean): void {
  const owner = read(OWNER) as string | null;
  if (s.signedIn && s.account) {
    if (owner && owner !== s.account) {
      P = emptyProgress();
      write();
      listener();
    }
    try {
      localStorage.setItem(OWNER, JSON.stringify(s.account));
    } catch {}
    account = s.account;
    if (!offline) void sync();
  } else {
    account = null;
    if (owner && !offline) forgetAccount();
  }
}
/** Signed out: this device forgets the account's progress. */
export function forgetAccount(): void {
  account = null;
  P = emptyProgress();
  try {
    localStorage.removeItem(OWNER);
  } catch {}
  write();
  listener();
}

addEventListener('online', () => void sync());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void sync(true);
  else void sync();
});
