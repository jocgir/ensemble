// The account page (#account): descaps-common's « My account », the same page in every app of descaps.ca (addresses,
// password, language, images, signing out of every device), drawn here in Ensemble's frame and look. Its texts are
// descaps-common's; its API is the server's /api/account (accountApi). An old account without any address is sent here
// first (session.ts): the page says so itself and asks for one. A change of language draws it again (main.ts).
import { mountAccountPage, type AccountPageClasses } from 'descaps-common/ui/account';
import { toast } from './dom.ts';
import { api } from './api.ts';
import { fatal, showPage, title, renderTop } from './layout.ts';
import { getSession, forget, loginUrl } from './session.ts';
import { go } from './nav.ts';
import { lang, tx } from './lang.ts';

/** Ensemble's classes for the parts of descaps-common's pages (« My account », the sign-in form; public/style.css). */
export const CLASSES: Partial<AccountPageClasses> = {
  section: 'card mt',
  button: 'btn',
  secondary: 'btn ghost',
  small: 'btn sm ghost',
  label: 'f',
  hint: 'hint',
  error: 'err',
  notice: 'notice',
  tag: 'tag',
};

/** The page mounted last: taken away before the page is drawn again (another visit, a change of language). */
let mounted: { destroy: () => void } | null = null;
let signedOut: () => void = () => {};
/** What « Sign out of all my devices » does besides (main.ts: this device forgets the account's progress). */
export const whenSignedOutHere = (fn: () => void): void => {
  signedOut = fn;
};
/** Takes the page away (back to the game). */
export const unmountAccount = (): void => {
  mounted?.destroy();
  mounted = null;
};

/** After a change on the account (primary address, image…): the session is read again, and the top bar drawn again. */
async function changed(): Promise<void> {
  forget();
  await getSession();
  if (location.hash.startsWith('#account')) renderTop();
}

export async function viewAccount(): Promise<void> {
  const s = await getSession();
  if (s === 'away') return;
  if (!s.signedIn) {
    go(loginUrl().slice(1));
    return;
  }
  mounted?.destroy();
  mounted = null;
  const el = showPage('<div id="accountPage"></div>').firstElementChild as HTMLElement;
  let first = true;
  try {
    mounted = await mountAccountPage(el, {
      api: '/api/account',
      lang: lang(),
      classes: CLASSES,
      // Ensemble's API helper: its errors come in the page's language.
      request: (method, url, body) => api(method, url.replace(/^\/api/, ''), body),
      // Ensemble's toast; a refusal shown nowhere else comes in red.
      notify: (text: string, error?: boolean) => toast(text, error ? 6000 : 4000, error),
      onChange: () => {
        if (first) first = false;
        else void changed();
      },
      onSignedOut: () => {
        forget();
        signedOut();
        go('');
      },
    });
  } catch (e) {
    fatal((e as Error).message);
    return;
  }
  title(el.querySelector('h1')?.textContent || tx('nav.account'));
}
