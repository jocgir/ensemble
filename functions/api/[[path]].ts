// Ensemble: the API (Cloudflare Pages Functions + D1)
//
// The game is played in the page, without an account. Accounts are descaps.ca's shared accounts (descaps-common):
// Ensemble serves sign-up and sign-in itself (server/auth.ts), with one session for every app of the domain. Signed in,
// the games in progress, the statistics and the preferences are kept on the account (server/progress.ts), so they follow
// the player from one device to another.
//
// The code lives in server/ (one module per area) and shared/ (rules shared with the page). This file only routes requests.
// Errors are { error, code }: `error` in the request's language (server/i18n.ts, locales/server/, or descaps-common's
// catalogs for a Refusal of the accounts code), `code` the message key.

import { json, fail, HttpError } from '../../server/util.ts';
import { pickLang, Refusal } from 'descaps-common';
import { t } from '../../server/i18n.ts';
import type { ErrorResponse } from '../../shared/api.ts';
import { sessionView, saveLang } from '../../server/account.ts';
import { authRoute, accountRoute } from '../../server/auth.ts';
import { progressView, syncProgress } from '../../server/progress.ts';
import type { Env, Body } from '../../server/types.ts';
import type { Lang } from 'descaps-common';

type Handler = (env: Env, req: Request, body: Body, params: Record<string, string>, lang: Lang) => Promise<Response>;
const routes: { method: string; re: RegExp; fn: Handler; max: number }[] = [];
/** A route. `max`: the largest JSON body it takes. */
const on = (method: string, pattern: string, fn: Handler, max = MAX_JSON): void => {
  routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, max });
};
/** A JSON body: the whole progress (200 kinds of games, each with its words and guesses) stays well under this. */
const MAX_JSON = 300_000;

on('GET', '/session', (env, req, b, p, lang) => sessionView(env, req, lang));
on('PUT', '/lang', (env, req, b) => saveLang(env, req, b));
// Signing up, in and out (descaps-common): any path under /auth, its handler answers its own routes (404 otherwise).
const auth: Handler = (env, req, b, p, lang) => authRoute(env, req, new URL(req.url).pathname.replace(/^\/api\/auth/, ''), b, lang);
on('POST', '/auth(?:/.*)?', auth);
// « My account » (descaps-common): any path under /account, its handler answers its own routes (404 otherwise).
// An account image added comes as a data URL: up to 70,000 characters.
const myAccount: Handler = (env, req, b, p, lang) =>
  accountRoute(env, req, new URL(req.url).pathname.replace(/^\/api\/account/, ''), b, lang);
for (const m of ['GET', 'POST', 'PUT']) on(m, '/account(?:/.*)?', myAccount);

on('GET', '/progress', (env, req) => progressView(env, req));
on('POST', '/progress', (env, req, b) => syncProgress(env, req, b));

export async function onRequest({ request, env, params }: EventContext<Env, 'path', unknown>): Promise<Response> {
  const path = '/' + ([] as string[]).concat(params.path || []).join('/');
  const lang = pickLang(request);
  try {
    for (const r of routes) {
      if (r.method !== request.method) continue;
      const m = path.match(r.re);
      if (!m) continue;
      // Untrusted JSON: each handler reads the fields it needs and checks them.
      let body: Body = {};
      if (request.method !== 'GET' && request.method !== 'DELETE') {
        // Writes are JSON only: another site's form cannot send one without a CORS preflight.
        if (!(request.headers.get('content-type') || '').startsWith('application/json')) fail(415, 'request.jsonExpected');
        const text = await request.text();
        if (text.length > r.max) fail(413, 'request.tooBig');
        try {
          body = text ? JSON.parse(text) : {};
        } catch {
          fail(400, 'request.badJson');
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
      }
      const groups = Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)]));
      return await r.fn(env, request, body, groups, lang);
    }
    fail(404, 'request.notFound');
  } catch (e) {
    if (e instanceof HttpError) return json({ error: t(lang, e.key, e.params), code: e.key } satisfies ErrorResponse, e.status);
    if (e instanceof Refusal) return json({ error: e.text(lang), code: e.key } satisfies ErrorResponse, e.status);
    console.error(e);
    return json({ error: t(lang, 'request.serverError'), code: 'request.serverError' } satisfies ErrorResponse, 500);
  }
}
