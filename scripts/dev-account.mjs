// Locally (npm run dev), anyone can sign up on the page itself (DEV=1 in .dev.vars: the code is shown instead of
// emailed). This makes a ready-made account in the local shared database instead, with a confirmed address and a
// session, then says how to use it.
// Usage: npm run db:local, then npm run dev:account
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const token = 'dev-session';
const hash = createHash('sha256').update(token).digest('hex');
const t = `'${new Date().toISOString()}'`;
execFileSync(
  'npx',
  [
    'wrangler',
    'd1',
    'execute',
    'PL',
    '--local',
    '--command',
    `
  INSERT OR IGNORE INTO accounts (id,email,created) VALUES ('dev-account','play@example.test',${t});
  INSERT OR IGNORE INTO account_emails (email,account_id,confirmed) VALUES ('play@example.test','dev-account',${t});
  INSERT OR REPLACE INTO sessions (hash,account_id,created,seen,agent) VALUES ('${hash}','dev-account',${t},${t},NULL);`,
  ],
  { stdio: 'inherit' },
);
console.log(
  `\nLocal account ready. In the browser's console on http://localhost:8792, run:\n  document.cookie = 'pl_session=${token}; path=/'\nthen reload the page. Or sign in on the page with play@example.test: the code shows there.`,
);
