// Entry point: draws the game at once (it needs no account and no network), then reads the session.
//   (empty) the game · #signin[&back=…] signing in or up · #account the account's addresses, password, language, images
// The service worker (descaps-common's, built into dist/) keeps the page and its files for offline use.
import { langOf } from 'descaps-common/i18n';
import { bindAppSwitchers } from 'descaps-common/ui/apps';
import { bindHeaderEnds } from 'descaps-common/ui/header-end';
import { startPwa } from 'descaps-common/ui/pwa';
import { setRouter, redraw } from './nav.ts';
import { lang, setLang, useLang, tx } from './lang.ts';
import { api } from './api.ts';
import { getSession, known, forget, isOffline, whenSignedOut } from './session.ts';
import { renderTop, renderFooter, showGame, title } from './layout.ts';
import { arrive, leave } from './move.ts';
import { startGame, render, reload, close } from './game.ts';
import { viewSignIn, whenSignedIn, unmountSignIn } from './signin.ts';
import { viewAccount, whenSignedOutHere, unmountAccount } from './account.ts';
import { progress, onRemote, useAccount, forgetAccount } from './store.ts';

const wordLang = () => progress().prefs?.lang ?? null;
async function route(): Promise<void> {
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.has('signin')) {
    unmountAccount();
    close();
    void viewSignIn();
    return;
  }
  if (q.has('account')) {
    unmountSignIn();
    close();
    return viewAccount();
  }
  unmountSignIn();
  unmountAccount();
  showGame();
  title();
  render();
}
/** The session read (again): the top bar's account menu, and the progress follows the account. */
async function session(): Promise<void> {
  const s = await getSession();
  if (s === 'away') return;
  useAccount(s, isOffline());
  renderTop();
  renderFooter(wordLang());
}
setRouter(route);
addEventListener('hashchange', () => {
  void route();
});
onRemote(() => {
  reload();
  renderFooter(wordLang());
});
whenSignedIn(() => {
  void session();
});
whenSignedOut(() => {
  forgetAccount();
  void session();
});
whenSignedOutHere(() => {
  forgetAccount();
  void session();
});

const describe = (): void => {
  document.querySelector('meta[name="description"]')?.setAttribute('content', tx('layout.description'));
};
await leave();
arrive();
await useLang(lang());
const pwa = startPwa({ lang: lang(), name: 'Pluriel', classes: { button: 'btn sm', secondary: 'btn sm alt' } });
// The language menus (the top bar's, the options', « My account »'s): the page is drawn again in the chosen language (the API answers in
// it too). Signed in, the choice is kept on the account too, so it follows the person to their other devices and apps.
bindAppSwitchers();
bindHeaderEnds(async l => {
  await setLang(l);
  pwa.setLang(l, 'Pluriel');
  if (known()?.signedIn) api('PUT', '/lang', { lang: langOf(l) }).catch(() => {});
  describe();
  renderTop();
  renderFooter(wordLang());
  const opts = document.querySelector('#ov.on .dlg-opts');
  // « My account » is drawn after a call: its language menu gets the focus back once it is there.
  await redraw();
  if (opts) document.querySelector<HTMLButtonElement>('#bOpts')?.click();
});
describe();
renderTop();
renderFooter(wordLang());
startGame();
void route();
void session();
// After signing in elsewhere (another tab, another app), coming back reads the session again.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !known()?.signedIn && !isOffline()) {
    forget();
    void session();
  }
});
