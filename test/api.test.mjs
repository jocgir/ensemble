// API tests: start the app with wrangler on throwaway local databases (Ensemble's migrations/, and the shared database's
// real schema from descaps-common for the accounts and sessions), then use it the way the page does.
// The app runs as a local run (DEV=1) with no mail key: codes are returned as devCode; OFFLINE=1 skips the
// breached-password check, so the tests need no network. Only made-up people and data.
// Run: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const PORT = 9101 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}`;
const DIR = mkdtempSync(join(tmpdir(), 'ensemble-test-'));
let server;
const wrangler = (...args) => execFileSync('npx', ['wrangler', ...args, '--local', '--persist-to', DIR], { stdio: 'pipe' });
const hash = t => createHash('sha256').update(t).digest('hex');
const C = `'${new Date().toISOString()}'`;
const ANA = 't-ana',
  BEN = 't-ben';

before(async () => {
  wrangler('d1', 'migrations', 'apply', 'DB');
  wrangler('d1', 'execute', 'PL', '--file', 'node_modules/descaps-common/schema.sql');
  // Made-up people: Ana and Ben, each with a confirmed address and a session.
  wrangler(
    'd1',
    'execute',
    'PL',
    '--command',
    `INSERT INTO accounts (id,email,created) VALUES ('acc-ana','ana@exemple.test',${C}), ('acc-ben','ben@exemple.test',${C});
    INSERT INTO account_emails (email,account_id,confirmed) VALUES ('ana@exemple.test','acc-ana',${C}), ('ben@exemple.test','acc-ben',${C});
    INSERT INTO sessions (hash,account_id,created,seen,agent) VALUES ('${hash(ANA)}','acc-ana',${C},${C},NULL), ('${hash(BEN)}','acc-ben',${C},${C},NULL);`,
  );
  server = spawn(
    'npx',
    [
      'wrangler',
      'pages',
      'dev',
      'public',
      '--ip',
      '127.0.0.1',
      '--port',
      String(PORT),
      '--persist-to',
      DIR,
      '--binding',
      'DEV=1',
      '--binding',
      'OFFLINE=1',
      '--binding',
      'ACCOUNTS_SECRET=test-secret',
      '--show-interactive-dev-session=false',
    ],
    { stdio: 'ignore', detached: true },
  );
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(BASE + '/')).ok) return;
    } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Test server did not start');
});
after(() => {
  try {
    process.kill(-server.pid);
  } catch {}
  rmSync(DIR, { recursive: true, force: true });
});

async function api(method, path, body, who, extra = {}) {
  const headers = { 'content-type': 'application/json', 'accept-language': 'fr', ...extra };
  if (who) headers.cookie = `pl_session=${who}`;
  const r = await fetch(BASE + '/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const ok = async (...args) => {
  const r = await api(...args);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
};
const K = 'fr-4-5-daily-classic';
const game = (guesses, t = 1) => ({ day: 354, answers: ['SORTE', 'LAPIN', 'MIEUX', 'TABLE'], guesses, done: false, t });

test('the game page is served, with no account needed', async () => {
  const r = await fetch(BASE + '/');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /<script type="module" src="\/app.js">/);
  const d = await fetch(BASE + '/dict/fr-5.txt');
  assert.equal(d.status, 200);
  assert.match((await d.text()).slice(0, 50), /^[A-Z]+$/);
});

test('the session: nobody, then a signed-in account; the progress needs one', async () => {
  const none = await ok('GET', '/session');
  assert.equal(none.signedIn, false);
  assert.equal(none.enabled, true);
  const ana = await ok('GET', '/session', null, ANA);
  assert.equal(ana.email, 'ana@exemple.test');
  assert.equal(ana.account, 'acc-ana');
  const r = await api('GET', '/progress');
  assert.equal(r.status, 401);
  assert.equal(r.body.code, 'account.loginRequired');
  assert.equal(r.body.error, 'Connectez-vous pour continuer.');
});

test('signing up by emailed code, with the shared accounts', async () => {
  const start = await ok('POST', '/auth/start', { email: 'cleo@exemple.test' });
  assert.ok(start.devCode, 'locally, the code comes back');
  const r = await fetch(BASE + '/api/auth/code', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'cleo@exemple.test', code: start.devCode }),
  });
  assert.equal(r.status, 200);
  const cookie = r.headers.get('set-cookie').match(/pl_session=([^;]+)/)[1];
  assert.equal((await ok('GET', '/session', null, cookie)).email, 'cleo@exemple.test');
});

test('writes must be JSON, and not too big', async () => {
  const r = await fetch(BASE + '/api/progress', {
    method: 'POST',
    headers: { cookie: `pl_session=${ANA}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: 'x=1',
  });
  assert.equal(r.status, 415);
  const big = await api('POST', '/progress', { junk: 'x'.repeat(310_000) }, ANA);
  assert.equal(big.status, 413);
});

test('two devices: each sends its copy and gets the merge; the account keeps it', async () => {
  // The phone has played two guesses of today's challenge, offline.
  const phone = await ok('POST', '/progress', { games: { [K]: game(['SALUT', 'MONDE'], 5) }, stats: {}, prefs: null }, ANA);
  assert.deepEqual(phone.games[K].guesses, ['SALUT', 'MONDE']);
  // The laptop had only one: it gets the phone's two, and its practice game is kept too.
  const laptop = await ok(
    'POST',
    '/progress',
    {
      games: { [K]: game(['SALUT'], 9), 'en-1-5-practice-classic': { answers: ['STORE'], guesses: ['HOUSE'], done: false, t: 9 } },
      stats: { [K]: { played: 12, won: 10, streak: 4, best: 6, dist: { 7: 10 }, last: 353, t: 9 } },
      prefs: {
        lang: 'en',
        size: 1,
        len: 5,
        mode: 'practice',
        variant: 'classic',
        opts: { count: true, hard: false, layout: 'azerty' },
        seen: true,
        t: 9,
      },
    },
    ANA,
  );
  assert.deepEqual(laptop.games[K].guesses, ['SALUT', 'MONDE']);
  assert.deepEqual(laptop.games['en-1-5-practice-classic'].guesses, ['HOUSE']);
  const kept = await ok('GET', '/progress', null, ANA);
  assert.deepEqual(Object.keys(kept.games).sort(), ['en-1-5-practice-classic', K]);
  assert.equal(kept.stats[K].played, 12);
  assert.equal(kept.prefs.layout, undefined);
  assert.equal(kept.prefs.opts.layout, 'azerty');
});

test('invalid entries are dropped, and accounts never see each other', async () => {
  await ok(
    'POST',
    '/progress',
    { games: { 'fr-4-5-practice-classic': { answers: ['<b>'], guesses: [], done: false } }, stats: { [K]: { played: -1 } } },
    ANA,
  );
  const ana = await ok('GET', '/progress', null, ANA);
  assert.equal(ana.games['fr-4-5-practice-classic'], undefined);
  assert.equal(ana.stats[K].played, 12);
  const ben = await ok('GET', '/progress', null, BEN);
  assert.deepEqual(ben, { games: {}, stats: {}, prefs: null });
});

test('the language chosen is kept on the account', async () => {
  await ok('PUT', '/lang', { lang: 'de' }, BEN);
  assert.equal((await ok('GET', '/session', null, BEN)).lang, 'de');
  const bad = await api('PUT', '/lang', { lang: 'xx' }, BEN);
  assert.equal(bad.status, 400);
});
