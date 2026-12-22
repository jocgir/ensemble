// The progress kept on an account (table ensemble_progress, in the games' shared database): each device sends its
// copy and gets back the merge of it with the account's, entry by entry (shared/progress.ts says which copy of an entry wins). Only the entries that changed are
// written.
import { merge, sanitize, type Progress } from '../shared/progress.ts';
import type { ProgressView } from '../shared/api.ts';
import { needAccount } from './account.ts';
import { json, now } from './util.ts';
import type { Body, Env } from './types.ts';

interface Row {
  kind: 'game' | 'stats' | 'prefs';
  key: string;
  data: string;
}

/** The account's copy, as stored. */
async function stored(env: Env, account: string): Promise<Progress> {
  const { results } = await env.DB.prepare('SELECT kind, key, data FROM ensemble_progress WHERE account = ?').bind(account).all<Row>();
  const raw: { games: Record<string, unknown>; stats: Record<string, unknown>; prefs: unknown } = { games: {}, stats: {}, prefs: null };
  for (const r of results) {
    let v: unknown;
    try {
      v = JSON.parse(r.data);
    } catch {
      continue;
    }
    if (r.kind === 'game') raw.games[r.key] = v;
    else if (r.kind === 'stats') raw.stats[r.key] = v;
    else raw.prefs = v;
  }
  return sanitize(raw);
}

/** GET /api/progress */
export async function progressView(env: Env, req: Request): Promise<Response> {
  const a = await needAccount(env, req);
  return json((await stored(env, a)) satisfies ProgressView);
}

/** POST /api/progress: the device's copy; the answer is the merge, now the account's. */
export async function syncProgress(env: Env, req: Request, b: Body): Promise<Response> {
  const a = await needAccount(env, req);
  const mine = await stored(env, a),
    sent = sanitize(b),
    out = merge(mine, sent);
  const t = now(),
    put = env.DB.prepare(`INSERT INTO ensemble_progress (account, kind, key, data, t, updated) VALUES (?,?,?,?,?,?)
    ON CONFLICT (account, kind, key) DO UPDATE SET data = excluded.data, t = excluded.t, updated = excluded.updated`);
  const writes: D1PreparedStatement[] = [];
  const changed = (x: unknown, y: unknown): boolean => JSON.stringify(x) !== JSON.stringify(y);
  for (const [k, g] of Object.entries(out.games))
    if (changed(g, mine.games[k])) writes.push(put.bind(a, 'game', k, JSON.stringify(g), g.t ?? 0, t));
  for (const [k, s] of Object.entries(out.stats))
    if (changed(s, mine.stats[k])) writes.push(put.bind(a, 'stats', k, JSON.stringify(s), s.t ?? 0, t));
  if (out.prefs && changed(out.prefs, mine.prefs)) writes.push(put.bind(a, 'prefs', '', JSON.stringify(out.prefs), out.prefs.t, t));
  if (writes.length) await env.DB.batch(writes);
  return json(out satisfies ProgressView);
}
