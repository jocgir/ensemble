// Who is signed in: the session, read once per page load (GET /api/session), and the top bar's account menu.
// Playing needs no account. The accounts are descaps.ca's shared accounts: Ensemble serves sign-up and sign-in itself
// (#signin, signin.ts) and the account page (#account, account.ts). The session cookie is for the whole domain, so a
// sign-in in another app of descaps.ca is valid here too. Signed in, the progress follows the account (store.ts).
// Offline, the last session read on this device is used (kept in localStorage): the game goes on, and the progress
// is sent to the account when the network is back.
import { headerEnd } from 'descaps-common/ui/header-end';
import { signOut } from 'descaps-common/ui/signin';
import type { SessionView } from '../../shared/api.ts';
import { api } from './api.ts';
import { go } from './nav.ts';
import { tx, lang, choose, useLang } from './lang.ts';

const KEEP = 'ensemble:session';
let session: SessionView | null = null;
let offline = false;
/** The session comes from this device's copy: the server did not answer. */
export const isOffline = (): boolean => offline;

/** The sign-in page, coming back to this page once signed in. */
export const loginUrl = (): string => {
  const here = location.hash.slice(1);
  return '#signin' + (here && !/^(signin|account)\b/.test(here) ? '&back=' + encodeURIComponent(here) : '');
};
/** The session's cookie is for the shared domain (descaps.ca): on another address (pages.dev), go to Ensemble's own. */
const sameDomain = (url: string): boolean => {
  const tail = (x: string) => x.split('.').slice(-2).join('.');
  try {
    return tail(new URL(url).hostname) === tail(location.hostname);
  } catch {
    return false;
  }
};
/** Locally (npm run dev) or on a preview (« <branch>.ensemble-xyz.pages.dev »), the page stays where it is: a preview
 *  is there to be tried, without the shared domain's session. */
const local = (): boolean =>
  /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || /^[^.]+\.[^.]+\.pages\.dev$/.test(location.hostname);

/** Signed out, offline and never signed in here: nobody, and no sign-in offered until the network is back. */
const NOBODY: SessionView = {
  enabled: false,
  site: null,
  signedIn: false,
  email: null,
  lang: null,
  password: false,
  needsEmail: false,
  image: null,
  account: null,
};

/**
 * The session: 'away' when the page is leaving (to Ensemble's own address, or to the account page), else the session
 * (`signedIn` false when nobody is). Without a network, this device's last copy, or nobody.
 */
export async function getSession(): Promise<SessionView | 'away'> {
  if (session) return session;
  let s = await api<SessionView>('GET', '/session').catch(() => null);
  if (!s) {
    try {
      s = JSON.parse(localStorage.getItem(KEEP) || 'null');
    } catch {
      s = null;
    }
    offline = true;
    s ??= NOBODY;
  } else {
    offline = false;
    try {
      if (s.signedIn) localStorage.setItem(KEEP, JSON.stringify(s));
      else localStorage.removeItem(KEEP);
    } catch {}
  }
  if (!offline && s.site && !local() && !sameDomain(s.site) && new URL(s.site).origin !== location.origin) {
    location.replace(s.site + '/' + location.hash);
    return 'away';
  }
  // Signed in: without a lang cookie, the language chosen on the account (on another device) wins over the browser's.
  if (s.signedIn && choose(s.lang) !== lang()) await useLang(choose(s.lang));
  session = s;
  // An old account without a confirmed address: first, add one (the account page says why).
  if (!offline && s.signedIn && s.needsEmail && !/^#(account|signin)\b/.test(location.hash)) {
    location.hash = 'account';
    return 'away';
  }
  return s;
}
/** The session already read, if any. */
export const known = (): SessionView | null => session;
/** Forgets the session read: the next getSession() asks again (after signing in or out, or a change on the account). */
export const forget = (): void => {
  session = null;
};

let onSignOut: () => void = () => {};
/** What else signing out clears (the progress kept on this device: store.ts). */
export const whenSignedOut = (fn: () => void): void => {
  onSignOut = fn;
};

/** Signs out of every app of descaps.ca (the server removes the cookie for the whole domain and this host), then back
 *  to the game. This device forgets its copy of the session and of the account's progress. */
export async function signOutNow(): Promise<void> {
  await signOut('/api/auth');
  try {
    localStorage.removeItem(KEEP);
  } catch {}
  session = null;
  onSignOut();
  go('');
}
// Every « Sign out » (the account menu's, the account page's): one handler.
document.addEventListener('click', e => {
  const t = e.target as Element;
  if (!t.closest('[data-signout]')) return;
  e.preventDefault();
  void signOutNow();
});

/** The end of the top bar (descaps-common/ui/header-end, the same in every app): signed in, the account menu (My account,
 *  which holds the language, and Sign out); signed out, the language menu, then why and where to sign in (when offered).
 *  Offline, the language menu alone; nothing while the session is not read. */
export function accountSlot(): string {
  const s = offline ? null : session;
  return headerEnd({
    lang: lang(),
    account: s?.signedIn
      ? { image: s.image, email: s.email, account: { href: '#account', current: /^#account\b/.test(location.hash) } }
      : offline || session
        ? null
        : undefined,
    signIn: s?.enabled ? { href: loginUrl(), note: tx('nav.why') } : null,
    picker: { label: tx('layout.language'), name: 'top', className: 'lang' },
  });
}
