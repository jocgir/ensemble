// The page frame: the top bar's language menu and account menu, the footer, and the two views: the game (#game) or a
// page of the account (#page: signing in, My account).
import { langPicker } from 'descaps-common/ui';
import { appSwitcher } from 'descaps-common/ui/apps';
import { $, esc } from './dom.ts';
import { h, tx, lang } from './lang.ts';
import { accountSlot } from './session.ts';
import type { WordLang } from '../../shared/game.ts';

/** The language menu: every language with its flag, named in itself (descaps-common/ui; main.ts handles the choice).
 *  `name` tells the menus apart (the top bar's, the options'), for the focus after a redraw. */
export const langMenu = (name: string): string =>
  langPicker(lang(), { label: tx('layout.language'), name, className: 'lang', align: 'end' });

/** Ensemble's logo: four tiles and its name. */
const LOGO = '<i><b></b><b></b><b></b><b></b></i><span class="name">Ensemble</span>';

/** The top bar: the logo, which opens the other apps of descaps.ca (descaps-common/ui/apps; home first), the language
 *  menu (on a wide screen; on a phone it is in the options) and the account. */
export function renderTop(): void {
  $('#logo').innerHTML = appSwitcher('ensemble', { lang: lang(), logo: LOGO, home: '#', className: 'logo' });
  $('#langTop').innerHTML = langMenu('top');
  $('#acct').innerHTML = accountSlot();
  for (const [id, key] of [
    ['bHelp', 'tool.help'],
    ['bStats', 'tool.stats'],
    ['bOpts', 'tool.opts'],
  ] as const)
    $(`#${id}`).setAttribute('aria-label', tx(key));
}
/** The footer: where the words come from, Ensemble's licence. */
export function renderFooter(words: WordLang | null): void {
  $('#foot').innerHTML = (words ? `<p>${h(`foot.${words}`)}</p>` : '') + `<p>${h('layout.footer')}</p>`;
}

/** Shows the game, or a page of the account instead. */
export function showGame(): void {
  $('#game').hidden = false;
  $('#page').hidden = true;
  $('#page').innerHTML = '';
}
export function showPage(html: string): HTMLElement {
  $('#game').hidden = true;
  const p = $('#page');
  p.hidden = false;
  p.innerHTML = html;
  return p;
}
export function fatal(msg: string): void {
  showPage(
    `<div class="card center"><h2>${h('layout.oops')}</h2><p>${esc(msg)}</p><a class="btn" href="#">${h('layout.backHome')}</a></div>`,
  );
}
/** Sets the tab's title: « What · Ensemble ». */
export const title = (what?: string): void => {
  document.title = what ? `${what} · Ensemble` : 'Ensemble';
};
