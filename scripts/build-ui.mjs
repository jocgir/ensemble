// Bundles the UI (src/ui/main.ts and what it imports) into public/app.js, an ES module. French, the UI's source
// language and fallback, is in app.js; each other language's catalog (locales/ui/<lang>.json) becomes its own chunk in
// public/chunks/, named by its content's hash, which the page loads only when it uses that language.
// The words accepted as guesses are descaps-words' lists (the version package.json pins, shared with Pigment), copied
// into public/dict/ for the languages and lengths Ensemble plays (those of data/answers.json).
// public/app.js, public/chunks/ and public/dict/ are generated: they are git-ignored. npm run dev and npm run deploy build them first.
// Usage: node scripts/build-ui.mjs [--watch]
import * as esbuild from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { reasons } from './word-rules.mjs';

const options = {
  entryPoints: { app: new URL('../src/ui/main.ts', import.meta.url).pathname },
  outdir: new URL('../public/', import.meta.url).pathname,
  chunkNames: 'chunks/[name]-[hash]',
  bundle: true,
  splitting: true,
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  logLevel: 'warning',
};

/** Copies descaps-words' lists of the languages and lengths Ensemble plays into public/dict/, each with why its words
 *  are never drawn (<lang>-<n>.why.txt, one digit per word: scripts/word-rules.mjs) and, in French, the accents
 *  (<lang>-<n>.accents.txt: scripts/spellings.mjs). */
export function copyGuessLists() {
  const from = dirname(createRequire(import.meta.url).resolve('descaps-words/meta.json'));
  const to = new URL('../public/dict/', import.meta.url).pathname;
  const answers = JSON.parse(readFileSync(new URL('../data/answers.json', import.meta.url), 'utf8'));
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  for (const [lang, lengths] of Object.entries(answers))
    for (const [n, glued] of Object.entries(lengths)) {
      copyFileSync(join(from, `${lang}-${n}.txt`), join(to, `${lang}-${n}.txt`));
      writeFileSync(join(to, `${lang}-${n}.why.txt`), reasons(lang, +n, glued.match(new RegExp(`.{${n}}`, 'g'))));
      const accents = new URL(`../data/spellings/${lang}-${n}.txt`, import.meta.url);
      if (existsSync(accents)) copyFileSync(accents, join(to, `${lang}-${n}.accents.txt`));
    }
}

export async function buildUi() {
  copyGuessLists();
  rmSync(new URL('../public/chunks/', import.meta.url), { recursive: true, force: true });
  await esbuild.build(options);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--watch')) {
    const ctx = await esbuild.context({ ...options, logLevel: 'info' });
    await ctx.watch();
    console.log('Watching src/ui/ → public/app.js');
  } else {
    await buildUi();
    console.log('public/app.js ready');
  }
}
