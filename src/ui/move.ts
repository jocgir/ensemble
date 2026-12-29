// Moves players from ensemble.descaps.ca to pluriel.descaps.ca with what they played (shared/move.ts). The old address
// keeps serving the app, because the apps installed from it get their updates there: a redirect by the server would leave
// them on their old version for good.
import { newOrigin, optionsOnly, pack, unpack, welcome } from '../../shared/move.ts';
import { flushAccount, isAccountCopy, progress, take } from './store.ts';

const wait = (ms: number): Promise<false> => new Promise(done => setTimeout(() => done(false), ms));

/** Whether the new address answers (with our own icon, not an error page). Offline, or before it is online, it does not. */
const answers = (origin: string): Promise<boolean> =>
  Promise.race([
    new Promise<boolean>(done => {
      const i = new Image();
      i.onload = () => done(true);
      i.onerror = () => done(false);
      i.src = `${origin}/icons/icon.svg?t=${Date.now()}`;
    }),
    wait(4000),
  ]);

/** On the old address: goes to the new one with the progress. Otherwise, or when the new one does not answer, the page
 *  simply goes on here. */
export async function leave(): Promise<void> {
  const to = newOrigin(location.origin);
  if (!to || !(await answers(to))) return;
  // An account's progress follows the account: it is sent there a last time, and only the options go along.
  const mine = isAccountCopy();
  if (mine) await Promise.race([flushAccount(), wait(3000)]);
  location.replace(`${to}/${pack(mine ? optionsOnly(progress()) : progress(), location.hash.slice(1))}`);
  // An installed app may open the new address over this page: closed, the game is still here.
  await wait(8000);
}

/** On the new address: keeps the progress that the old one handed over, and cleans the address. */
export function arrive(): void {
  const got = unpack(location.hash);
  if (!got) return;
  history.replaceState(null, '', location.pathname + (got.page ? '#' + got.page : ''));
  if (welcome(progress(), document.referrer, location.origin)) take(got.progress);
}
