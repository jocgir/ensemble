// Who is signed in. The accounts are descaps.ca's shared accounts (descaps-common), kept in the shared database
// (Potluck's, binding PL); the session cookie (pl_session) is for the whole domain, so one sign-in is valid in every
// app. Ensemble serves sign-up and sign-in itself (server/auth.ts). Playing needs no account; signed in, the progress is kept on the account (server/progress.ts).
// Ensemble never changes the shared database's schema: descaps-common's migrations do, applied from Potluck.
import type { SessionView } from '../shared/api.ts';
import {
  appImageIds,
  imageUrl,
  isLang,
  needsEmail,
  sessionAccount,
  sessionCookies,
  setAccountLang,
  type Lang,
  type SessionAccount,
} from 'descaps-common';
import { json, fail } from './util.ts';
import { IMAGE_BASE } from './auth.ts';
import type { Body, Env } from './types.ts';

/** The session of this browser, with what sign-in and the account page need, or null. */
export async function signedIn(env: Env, req: Request): Promise<SessionAccount | null> {
  if (!env.PL) return null;
  try {
    return await sessionAccount(env.PL, req);
  } catch (e) {
    console.log('Accounts:', (e as Error).message);
    return null;
  }
}
/** The signed-in account's id, or 401. */
export async function needAccount(env: Env, req: Request): Promise<string> {
  return (await signedIn(env, req))?.id || fail(401, 'account.loginRequired');
}

/** Sign-up and sign-in are offered: the shared database is bound and the accounts' secret is set. */
export const accountsOn = (env: Env): boolean => !!(env.PL && env.ACCOUNTS_SECRET);

/** GET /api/session */
export async function sessionView(env: Env, req: Request, _lang: Lang): Promise<Response> {
  const out: SessionView = {
    enabled: accountsOn(env),
    site: env.ENSEMBLE_URL || null,
    signedIn: false,
    email: null,
    lang: null,
    password: false,
    needsEmail: false,
    image: null,
    account: null,
  };
  const a = await signedIn(env, req);
  if (!a || !env.PL) return json(out);
  out.signedIn = true;
  out.account = a.id;
  out.email = a.email;
  out.lang = a.lang;
  out.password = a.password;
  out.needsEmail = await needsEmail(env.PL, a.id);
  const image = (await appImageIds(env.PL, [a.id], 'ensemble'))[a.id];
  out.image = image ? imageUrl(IMAGE_BASE, image) : null;
  const r = json(out);
  // The session was just extended (once a day): its cookie is set again for as long.
  if (a.refresh) for (const c of sessionCookies(req, a.token, env.COOKIE_DOMAIN)) r.headers.append('set-cookie', c);
  return r;
}
/** PUT /api/lang: keeps the language chosen on the account, so it follows the person to their other devices and apps. */
export async function saveLang(env: Env, req: Request, b: Body): Promise<Response> {
  const a = await needAccount(env, req);
  if (!isLang(b.lang)) fail(400, 'request.badLang');
  if (env.PL) await setAccountLang(env.PL, a, b.lang);
  return json({ ok: true });
}
