# Pluriel: the word game, 1 to 16 words at once

*[Version française : LISEZMOI.md](LISEZMOI.md)*

Find 1, 2, 4, 8 or 16 words of 4 to 8 letters at once, in French or in English: **Solo** (a plain Wordle, 6 guesses), **Duet**, **Quartet**, **Octet** and **Orchestra**. Every word you enter goes into all the boards, and each board colours it against its own word. A **daily challenge**, the same for everyone, and **practice** as often as you like; in the **Sequence** variant, one board at a time. The successor of Quatuor.

Online: https://pluriel.descaps.ca (Cloudflare Pages project « ensemble »).

- **No account needed**: games and statistics stay in the browser.
- **With a descaps.ca account** (the same as [Potluck](https://github.com/jocgir/potluck), [Pigeon](https://github.com/jocgir/pigeon), [Popote](https://github.com/jocgir/popote) and [Pep](https://github.com/jocgir/pep)), they follow the player on every device.
- **The interface is in twelve languages** (descaps-common's language menu); the **words to find** are French or English, a game setting.
- **Installable** on a phone or a computer, and playable **offline** once opened.
- The top bar stays small: one button says what is being played (« Quartet · 5 · EN ») and opens the choice of formation, length, mode, variant and language of the words.

Pluriel is free software ([AGPL-3.0](LICENSE)). The word lists come from [descaps-words](https://github.com/jocgir/descaps-words), shared with [Pigment](https://github.com/jocgir/pigment), the Wordle solver, with their own licences: French words from [Lexique 3.83](http://www.lexique.org/) (CC BY-SA 4.0) and free French word lists; English words from the ENABLE list (public domain).

## How it works

### The game

The game runs entirely in the page: the rules are in `shared/game.ts` (a guess's colours, the guesses allowed, the daily draw, hard mode, statistics), shared by the page, the server and the tests. The daily challenge is drawn from a fixed seed per day, language, formation, length and variant: the French 5-letter Quartet keeps Quatuor's draw, and the tests check that the draw never changes. The day changes at midnight, in the player's time zone.

When a game ends, « Share » opens the system's share sheet (Messages, Messenger, Mail…) on iPhone, iPad, Android and in Safari; elsewhere, the button copies the result. The text (`shared/share.ts`) gives each board's guess count, the address, then, up to 4 boards, each board in colour, side by side, filled in black once its word is found.

The answers are in the page (`data/answers.json`); the words accepted as guesses, many more, are in `public/dict/<lang>-<n>.txt` (copied from descaps-words by the build), loaded the first time that language and length are played, and kept by the browser (Cache API) for offline play.

### Progress: the browser, then the account

`shared/progress.ts` describes what is kept: the game in progress of each kind of game (key `fr-4-5-daily-classic`: language, formation, length, mode, variant), its statistics, and the preferences. The page keeps it in `localStorage` (`ensemble:progress`). Signed in, it sends it to the account (`POST /api/progress`, table `ensemble_progress` in the games' database `games`) on start, a moment after each change, when the page is hidden and when the network comes back, and keeps the merge it gets back. Merging is entry by entry, so two devices agree without losing anything:

- a game: the latest challenge; for the same challenge (or the same practice words), the one with more guesses, then the finished one, then the newer;
- statistics: the ones counting more games, then the newer;
- preferences: the newer.

Signing in pours what was played without an account into the account. Another account signing in on the same device starts from its own progress. Signing out (here or in another app of descaps.ca) clears the device's copy; it stays on the account.

On first start, the game takes over the games and statistics of its first version, then called Ensemble (`ensemble-v1`).

The game was called Ensemble, at `ensemble.descaps.ca`. Both addresses serve the same app: the old one must stay, because the apps installed from it get their updates there. Opened at the old address, the page checks that the new one answers, then goes there and hands over the progress kept in the browser, in the address's fragment, never sent to a server (`shared/move.ts`, `src/ui/move.ts`). An account's progress follows the account instead: only its options are handed over, never over the account's own. The internal id stays `ensemble`: the Pages project, the tables, the browser's keys, `ENSEMBLE_URL`.

### Accounts

Pluriel uses descaps.ca's shared accounts ([descaps-common](https://github.com/jocgir/descaps-common)): sign-in (`#signin`) and « My account » (`#account`) are descaps-common's form and page, drawn in Pluriel's frame; the server mounts their handlers under `/api/auth` and `/api/account` (`server/auth.ts`). The logo opens the other apps of descaps.ca, for everyone (descaps-common's app switcher; Pluriel's home first).

What it needs:

- `wrangler.toml` binds the shared database (Potluck's, `PL`): accounts, sessions, addresses, codes. Pluriel never changes its schema.
- The **`ACCOUNTS_SECRET` secret**, the same in every app of descaps.ca (`npx wrangler pages secret put ACCOUNTS_SECRET`).
- **`COOKIE_DOMAIN = "descaps.ca"`**: the session cookie is valid in every app.
- On another address (`*.pages.dev`), the page sends people to `ENSEMBLE_URL`.

Without the shared database or the secret, the game still works, without sign-in.

## Layout

| File | Role |
|---|---|
| `public/index.html`, `public/style.css`, `public/icons/` | The page's frame, its styles and the installable app's icons (drawn from `scripts/pwa.mjs` by descaps-common's `pwa-icons.mjs`) |
| `public/dict/` | The words accepted as guesses, by language and length (copied from descaps-words by the build) |
| `src/ui/*.ts` | The interface: the game and its dialogs (`game`), the words (`words`), the progress and its sync (`store`), the session and the account menu (`session`), sign-in and the account (`signin`, `account`), the frame (`layout`), languages (`lang`); `main.ts` starts it all. `npm run build:ui` bundles them into `public/app.js` and one chunk per language (generated, not in git) |
| `functions/api/[[path]].ts` | The API's router (Cloudflare Pages Functions): writes must be JSON (415 otherwise), with a maximum size |
| `server/*.ts` | The API: the session (`account`), the sign-in and account mounts (`auth`), the progress (`progress`) |
| `shared/*.ts` | Shared by the server and the page: the game's rules (`game`), the word being typed (`entry`), progress and its merge (`progress`), the result to share (`share`), the API's types (`api`) |
| `locales/server/<lang>.json`, `locales/ui/<lang>.json` | The catalogs, in ICU MessageFormat; French is the source |
| `data/answers.json`, `data/word-rules.json`, `data/quatuor-fr-5.txt` | The answers; the rules that choose them; Quatuor's French 5-letter words, its first list (at least twice per million words in the books of Lexique 3.83) |
| `migrations/*.sql` | Pluriel's table (`ensemble_progress`) in the games' shared D1 database (`games`), tracked in `ensemble_migrations` |
| `scripts/` | The build (`build.mjs`, `build-ui.mjs`, `pwa.mjs`), the answers (`answers.mjs`, `word-rules.mjs`), a local account (`dev-account.mjs`) |

## The word lists

The words come from [descaps-words](https://github.com/jocgir/descaps-words), the lists Pluriel shares with [Pigment](https://github.com/jocgir/pigment), the Wordle solver, so that every game of Pluriel can be solved with Pigment. `package.json` pins a tagged version.

- **Guesses**: `scripts/build-ui.mjs` copies descaps-words' lists of the languages and lengths Pluriel plays into `public/dict/` (git-ignored).
- **Answers**: `data/answers.json`, common words in the singular, made by `npm run answers` from descaps-words and `data/word-rules.json`. Never drawn: proper nouns, plurals, conjugated verbs (unless they are also a common noun or adjective), offensive words and uncommon words. The rules file says how many words of each length are common enough, corrects descaps-words' labels, and adds words by hand: common feminine forms, common words Quatuor's list had left out, words of Quebec. The daily challenges are drawn from the answers: changing them changes every challenge not started yet.
- **Accents**: the game is played without accents and adds them to a French word once played, when only one spelling is possible (CAFÉ; MARCHE stays as typed, since MARCHÉ exists). A solution shows its own once found (AIMÉ, not the verb), and the results show every spelling. `data/spellings/` holds them, made from Lexique 3.83 (CC BY-SA 4.0) by `node scripts/spellings.mjs <Lexique383.tsv>`; the build copies them next to the lists of guesses (`fr-<n>.accents.txt`).
- **Reasons**: the build writes, next to each list of guesses, why each word is never drawn (`<lang>-<n>.why.txt`, `scripts/word-rules.mjs`). The game says it as soon as such a word is typed; the word can still be played.

Moving to a new version of descaps-words changes the guesses only; `test/words.test.ts` checks that every answer is still one of its words.

## Try it locally

No Cloudflare account needed.

```bash
npm install
cp wrangler.example.toml wrangler.toml
printf 'ACCOUNTS_SECRET=local-secret\nDEV=1\n' > .dev.vars
npm run db:local
npm run dev:account
npm run dev
```

Then open http://localhost:8792. To sign in, use any address: with `DEV=1`, the code shows on the page. `npm run dev:account` makes a ready-made account (`play@example.test`) and says which cookie to set.

## Tests

```bash
npm test
npm run typecheck
npm run lint
```

`npm run lint` checks the code's style and common mistakes with [Biome](https://biomejs.dev) (`biome.json`); `npm run format` fixes what it can.

- `test/entry.test.ts`: the word being typed: the cursor, the gaps, erasing.
- `test/game.test.ts`: colours, the daily draw unchanged from before (every language, formation, length and variant), Solo, the guesses allowed, hard mode, the keyboard and statistics.
- `test/progress.test.ts`: what is accepted, merging two devices, taking over the first version's data.
- `test/i18n.test.ts`: the catalogs complete and valid in every language, translated, and the app is called Pluriel everywhere.
- `test/migrations.test.ts`: the migration applies to an empty SQLite database, with its constraints.
- `test/api.test.mjs` starts the app on throwaway local databases (Pluriel's migration and the shared database's real schema, made-up accounts): the page without an account, the session, sign-up by code, JSON-only writes, two devices merging their progress, invalid entries dropped, and privacy between accounts.

The tests also run on GitHub for each PR.

## Deploy

1. `cp wrangler.example.toml wrangler.toml`, put the shared database's id (Potluck's) in the `PL` block.
2. The games' database, `games`, shared by every game of descaps.ca: create it once (`npx wrangler d1 create games`) and copy its `database_id` into the `DB` block. Each game has its own tables there, prefixed with its name.
3. `npm run db:remote`.
4. `npx wrangler pages secret put ACCOUNTS_SECRET` (the same as in the other apps).
5. `npm run deploy`.

## Automatic deploy

Every merge to `main` is deployed by GitHub Actions (the `deploy` job of `.github/workflows/tests.yml`) once the tests pass. `npm run deploy` still works by hand. The repository needs these Actions secrets: `CLOUDFLARE_API_TOKEN` (permissions: Cloudflare Pages Edit and D1 Read) and `CLOUDFLARE_ACCOUNT_ID`, plus `WRANGLER_TOML`, the content of your `wrangler.toml`: after changing that file, run `gh secret set WRANGLER_TOML < wrangler.toml`.

Migrations stay manual: a merge that brings one is not deployed until it is applied (`npm run db:remote`); then run the failed job again.

## Contributing

Fork, branch, then open a PR; `npm test`, `npm run typecheck` and `npm run lint` must pass. Never add real data (names, emails) to the repository: `test/` only uses made-up data. A new text gets a key in every catalog, French first.
