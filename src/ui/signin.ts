// Signing in and signing up (#signin[&back=…]): descaps-common's sign-in form, the same in every app of descaps.ca,
// drawn here in Pluriel's frame and look (its texts are descaps-common's; its API is the server's /api/auth, signInApi):
//   1. an email address;
//   2. its password, when the account has one; else a 6-digit code sent to it (a new address: the code creates the
//      account, which may choose a password at that step, under the strength hint);
//   « Forgot password »: a reset code and a new password, then signing in with it.
// Each visit starts at the address (the last one prefilled); a change of language keeps the step. Once signed in, the
// page goes back to where it was (back=…). Locally, without a mail key, the code is shown.
import { mountSignIn } from 'descaps-common/ui/signin';
import { toast } from './dom.ts';
import { api } from './api.ts';
import { fatal, showPage, title } from './layout.ts';
import { getSession, forget } from './session.ts';
import { go } from './nav.ts';
import { lang, tx } from './lang.ts';
import { CLASSES } from './account.ts';

const back = (): string => new URLSearchParams(location.hash.slice(1)).get('back') || '';

/** The form mounted last: taken away before the page is drawn again. */
let mounted: { destroy: () => void } | null = null;
let signedIn: () => void = () => {};
/** What signing in does besides (main.ts: the session is read again, the progress follows the account). */
export const whenSignedIn = (fn: () => void): void => {
  signedIn = fn;
};
/** Takes the form away (back to the game). */
export const unmountSignIn = (): void => {
  mounted?.destroy();
  mounted = null;
};

export async function viewSignIn(): Promise<void> {
  const s = await getSession();
  if (s === 'away') return;
  if (s.signedIn) {
    go(back());
    return;
  }
  if (!s.enabled) {
    fatal(tx('home.noLogin'));
    return;
  }
  // The form still on screen: this is a redraw (a change of language), which keeps the step; else a new visit.
  const resume = !!document.querySelector('form.si');
  mounted?.destroy();
  mounted = null;
  const el = showPage('<div class="card auth" id="signinForm"></div>').firstElementChild as HTMLElement;
  try {
    mounted = await mountSignIn(el, {
      api: '/api/auth',
      // Where a passkey is offered, once, after a sign-in by code.
      account: '/api/account',
      lang: lang(),
      classes: CLASSES,
      resume,
      // Pluriel's API helper: its errors come in the page's language.
      request: (method, url, body) => api(method, url.replace(/^\/api/, ''), body),
      // Pluriel's toast; a refusal shown nowhere else comes in red.
      notify: (text: string, error?: boolean) => toast(text, error ? 6000 : 4000, error),
      // Signed in: the session is read again, and the page goes back to where it was.
      onSignedIn: () => {
        forget();
        signedIn();
        go(back());
      },
    });
  } catch (e) {
    fatal((e as Error).message);
    return;
  }
  title(el.querySelector('h1')?.textContent || tx('nav.login'));
}
