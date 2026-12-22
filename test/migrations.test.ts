// Ensemble's migrations on an empty SQLite database, in order: the table and its checks.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';

const DIR = new URL('../migrations/', import.meta.url);
const files = readdirSync(DIR)
  .filter(f => f.endsWith('.sql'))
  .sort();
const fresh = (): DatabaseSync => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const f of files) db.exec(readFileSync(new URL(f, DIR), 'utf8'));
  return db;
};
const T = "'2026-12-20T00:00:00Z'";

test('one table: the progress of each account, entry by entry', () => {
  const db = fresh();
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
    .all()
    .map(r => r.name);
  assert.deepEqual(tables, ['ensemble_progress']);
  db.exec(`INSERT INTO ensemble_progress (account, kind, key, data, t, updated) VALUES ('a','game','fr-4-5-daily-classic','{}',1,${T})`);
  assert.throws(
    () =>
      db.exec(
        `INSERT INTO ensemble_progress (account, kind, key, data, t, updated) VALUES ('a','game','fr-4-5-daily-classic','{}',2,${T})`,
      ),
    /UNIQUE|PRIMARY/,
  );
  assert.throws(
    () => db.exec(`INSERT INTO ensemble_progress (account, kind, key, data, t, updated) VALUES ('a','score','x','{}',2,${T})`),
    /CHECK/,
  );
  db.exec(`INSERT INTO ensemble_progress (account, kind, key, data, t, updated) VALUES ('b','game','fr-4-5-daily-classic','{}',1,${T})`);
});
