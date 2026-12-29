# Pluriel : le jeu de mots, de 1 à 16 mots à la fois

*[English version: README.md](README.md)*

Trouvez 1, 2, 4, 8 ou 16 mots de 4 à 8 lettres en même temps, en français ou en anglais : **Solo** (un Wordle ordinaire, 6 essais), **Duo**, **Quatuor**, **Octuor** et **Orchestre**. Chaque mot proposé s'inscrit dans toutes les grilles, et chaque grille le colore selon son propre mot. Un **défi du jour**, le même pour tout le monde, et l'**entraînement** à volonté ; en variante **Séquence**, une grille à la fois. Successeur de Quatuor.

En ligne : https://pluriel.descaps.ca (projet Cloudflare Pages « ensemble »).

- **Sans compte**, on joue tout de suite : les parties et les statistiques restent dans le navigateur.
- **Avec le compte de descaps.ca** (le même que [Potluck](https://github.com/jocgir/potluck), [Pigeon](https://github.com/jocgir/pigeon), [Popote](https://github.com/jocgir/popote) et [Pep](https://github.com/jocgir/pep)), elles suivent la personne sur tous ses appareils.
- **L'interface est en douze langues** (le menu des langues de descaps-common) ; les **mots à trouver** sont en français ou en anglais, un réglage du jeu.
- **Installable** sur un téléphone ou un ordinateur, et jouable **hors ligne** une fois ouverte.
- L'entête reste petit : un seul bouton dit ce qu'on joue (« Quatuor · 5 · FR ») et ouvre le choix de la formation, de la longueur, du mode, de la variante et de la langue des mots.

Pluriel est un logiciel libre ([AGPL-3.0](LICENSE)). Les listes de mots viennent de [descaps-words](https://github.com/jocgir/descaps-words), partagé avec [Pigment](https://github.com/jocgir/pigment), le solveur Wordle, et ont leurs propres licences : les mots français viennent de [Lexique 3.83](http://www.lexique.org/) (CC BY-SA 4.0) et de listes libres du français ; les mots anglais, de la liste ENABLE (domaine public).

## Comment ça marche

### Le jeu

Le jeu tourne entièrement dans la page : les règles sont dans `shared/game.ts` (couleurs d'un essai, nombre d'essais, tirage du jour, mode difficile, statistiques), communes à la page, au serveur et aux tests. Le défi du jour est tiré d'une graine fixe par jour, langue, formation, longueur et variante : le Quatuor français à 5 lettres garde le tirage de Quatuor, et les tests vérifient que le tirage ne change jamais. Le jour change à minuit, à l'heure de la personne.

En fin de partie, « Partager » ouvre la feuille de partage du système (Messages, Messenger, Mail…) sur iPhone, iPad, Android et dans Safari ; ailleurs, le bouton copie le résultat. Le texte (`shared/share.ts`) donne le nombre d'essais de chaque grille, l'adresse, puis, jusqu'à 4 grilles, chaque grille en couleurs, côte à côte, complétée en noir une fois le mot trouvé.

Les solutions sont dans la page (`data/answers.json`) ; les mots acceptés comme essais, bien plus nombreux, sont dans `public/dict/<langue>-<n>.txt` (copiés depuis descaps-words par le build), chargés à la première partie de cette langue et de cette longueur, et gardés par le navigateur (Cache API) pour jouer hors ligne.

### La progression : le navigateur, puis le compte

`shared/progress.ts` décrit ce qui est gardé : la partie en cours de chaque sorte de partie (clé `fr-4-5-daily-classic` : langue, formation, longueur, mode, variante), ses statistiques, et les préférences. La page la garde dans `localStorage` (`ensemble:progress`). Connectée, elle l'envoie au compte (`POST /api/progress`, table `ensemble_progress` de la base des jeux `games`) au démarrage, un instant après chaque changement, quand la page est cachée et au retour du réseau, et garde la fusion qu'elle reçoit. La fusion se fait entrée par entrée, si bien que deux appareils s'accordent sans rien perdre :

- une partie : le défi le plus récent ; pour le même défi (ou les mêmes mots d'entraînement), celle qui a le plus d'essais, puis celle qui est finie, puis la plus récente ;
- des statistiques : celles qui comptent le plus de parties, puis les plus récentes ;
- les préférences : les plus récentes.

Se connecter verse dans le compte ce qui a été joué sans compte. Un autre compte qui se connecte sur le même appareil repart de sa propre progression. Se déconnecter (ici ou dans une autre app de descaps.ca) efface la copie de l'appareil ; elle reste sur le compte.

Au premier lancement, le jeu reprend les parties et statistiques de sa première version, alors appelée Ensemble (`ensemble-v1`).

Le jeu s'appelait Ensemble, à `ensemble.descaps.ca`. Les deux adresses servent la même app : l'ancienne doit rester, car les apps installées depuis elle y prennent leurs mises à jour. Ouverte à l'ancienne adresse, la page vérifie que la nouvelle répond, puis y va en lui remettant la progression gardée dans le navigateur, dans le fragment de l'adresse, jamais envoyé à un serveur (`shared/move.ts`, `src/ui/move.ts`). La progression d'un compte suit plutôt le compte : seules ses options sont remises, sans jamais remplacer celles du compte. L'identifiant interne reste `ensemble` : le projet Pages, les tables, les clés du navigateur, `ENSEMBLE_URL`.

### Les comptes

Pluriel utilise les comptes communs de descaps.ca ([descaps-common](https://github.com/jocgir/descaps-common)) : la connexion (`#signin`) et « Mon compte » (`#account`) sont le formulaire et la page de descaps-common, dessinés dans le cadre de Pluriel ; le serveur monte leurs gestionnaires sous `/api/auth` et `/api/account` (`server/auth.ts`). Le logo ouvre les autres apps de descaps.ca, pour tout le monde (le sélecteur d'apps de descaps-common ; l'accueil de Pluriel en premier).

Ce qu'il faut :

- `wrangler.toml` relie la base commune (celle de Potluck, `PL`) : comptes, sessions, adresses, codes. Pluriel n'en change jamais le schéma.
- Le **secret `ACCOUNTS_SECRET`**, le même dans toutes les apps de descaps.ca (`npx wrangler pages secret put ACCOUNTS_SECRET`).
- **`COOKIE_DOMAIN = "descaps.ca"`** : le témoin de session vaut dans toutes les apps.
- Sur une autre adresse (`*.pages.dev`), la page renvoie vers `ENSEMBLE_URL`.

Sans base commune ni secret, le jeu marche quand même, sans connexion.

## Organisation

| Fichier | Rôle |
|---|---|
| `public/index.html`, `public/style.css`, `public/icons/` | Le cadre de la page, ses styles et les icônes de l'app installable (tirées de `scripts/pwa.mjs` par `pwa-icons.mjs` de descaps-common) |
| `public/dict/` | Les mots acceptés comme essais, par langue et longueur (copiés depuis descaps-words par le build) |
| `src/ui/*.ts` | L'interface : le jeu et ses fenêtres (`game`), les mots (`words`), la progression et sa synchronisation (`store`), la session et le menu du compte (`session`), la connexion et le compte (`signin`, `account`), le cadre (`layout`), les langues (`lang`) ; `main.ts` démarre le tout. `npm run build:ui` les regroupe dans `public/app.js` et un morceau par langue (générés, pas dans git) |
| `functions/api/[[path]].ts` | Le routeur de l'API (Cloudflare Pages Functions) : les écritures doivent être en JSON (415 sinon), avec une taille maximale |
| `server/*.ts` | L'API : la session (`account`), les montages de connexion et de compte (`auth`), la progression (`progress`) |
| `shared/*.ts` | Commun au serveur et à la page : les règles du jeu (`game`), le mot en cours de saisie (`entry`), la progression et sa fusion (`progress`), le résultat à partager (`share`), les types de l'API (`api`) |
| `locales/server/<langue>.json`, `locales/ui/<langue>.json` | Les catalogues, en ICU MessageFormat ; le français est la source |
| `data/answers.json`, `data/word-rules.json`, `data/quatuor-fr-5.txt` | Les solutions ; les règles qui les choisissent ; les 5 lettres françaises de Quatuor, sa première liste (au moins 2 occurrences par million de mots dans les livres de Lexique 3.83) |
| `migrations/*.sql` | La table de Pluriel (`ensemble_progress`) dans la base D1 commune aux jeux (`games`), suivie dans `ensemble_migrations` |
| `scripts/` | Le build (`build.mjs`, `build-ui.mjs`, `pwa.mjs`), les solutions (`answers.mjs`, `word-rules.mjs`), un compte local (`dev-account.mjs`) |

## Les listes de mots

Les mots viennent de [descaps-words](https://github.com/jocgir/descaps-words), les listes que Pluriel partage avec [Pigment](https://github.com/jocgir/pigment), le solveur Wordle, si bien que toute partie de Pluriel se résout avec Pigment. `package.json` épingle une version taguée.

- **Essais** : `scripts/build-ui.mjs` copie dans `public/dict/` (ignoré par git) les listes de descaps-words des langues et longueurs que joue Pluriel.
- **Solutions** : `data/answers.json`, des mots courants au singulier, produits par `npm run answers` à partir de descaps-words et de `data/word-rules.json`. Ne sont jamais tirés : les noms propres, les pluriels, les verbes conjugués (sauf s'ils sont aussi un nom ou un adjectif courant), les mots offensants et les mots peu courants. Le fichier de règles dit combien de mots de chaque longueur sont assez courants, corrige les étiquettes de descaps-words et ajoute des mots à la main : des féminins courants, des mots courants que la liste de Quatuor avait laissés de côté, des mots du Québec. Les défis du jour sont tirés des solutions : les changer change tous les défis pas encore commencés.
- **Accents** : on joue sans accents, et le jeu les ajoute au mot français une fois joué, quand une seule graphie est possible (CAFÉ ; MARCHE reste tel quel, puisque MARCHÉ existe). Une solution montre les siens une fois trouvée (AIMÉ, et non le verbe), et le résultat donne toutes les graphies. Ils sont dans `data/spellings/`, produits à partir de Lexique 3.83 (CC BY-SA 4.0) par `node scripts/spellings.mjs <Lexique383.tsv>` ; le build les copie à côté des listes d'essais (`fr-<n>.accents.txt`).
- **Raisons** : à côté de chaque liste d'essais, le build écrit pourquoi chaque mot n'est jamais tiré (`<langue>-<n>.why.txt`, `scripts/word-rules.mjs`). Le jeu le dit dès qu'un tel mot est saisi ; on peut quand même le jouer.

Passer à une nouvelle version de descaps-words ne change que les essais ; `test/words.test.ts` vérifie que chaque solution reste l'un de ses mots.

## L'essayer en local

Pas besoin de compte Cloudflare.

```bash
npm install
cp wrangler.example.toml wrangler.toml
printf 'ACCOUNTS_SECRET=local-secret\nDEV=1\n' > .dev.vars
npm run db:local
npm run dev:account
npm run dev
```

Ouvrez ensuite http://localhost:8792. Pour vous connecter, utilisez n'importe quelle adresse : avec `DEV=1`, le code s'affiche sur la page. `npm run dev:account` crée un compte prêt à l'emploi (`play@example.test`) et dit quel témoin régler.

## Tests

```bash
npm test
npm run typecheck
npm run lint
```

`npm run lint` vérifie le style du code et les erreurs courantes avec [Biome](https://biomejs.dev) (`biome.json`) ; `npm run format` corrige ce qui peut l'être.

- `test/entry.test.ts` : le mot en cours de saisie : le curseur, les trous, l'effacement.
- `test/game.test.ts` : les couleurs, le tirage du jour identique à celui d'avant (chaque langue, formation, longueur et variante), le Solo, le nombre d'essais, le mode difficile, le clavier et les statistiques.
- `test/progress.test.ts` : ce qui est accepté, la fusion de deux appareils, la reprise des données de la première version.
- `test/i18n.test.ts` : les catalogues complets et valides dans chaque langue, traduits, et l'app s'appelle Pluriel partout.
- `test/migrations.test.ts` : la migration s'applique sur une base SQLite vide, avec ses contraintes.
- `test/api.test.mjs` démarre l'app sur des bases locales jetables (la migration de Pluriel et le vrai schéma de la base commune, des comptes inventés) : la page sans compte, la session, l'inscription par code, les écritures en JSON seulement, deux appareils qui fusionnent leur progression, les entrées invalides écartées, et la confidentialité entre comptes.

Les tests roulent aussi sur GitHub pour chaque PR.

## Publier

1. `cp wrangler.example.toml wrangler.toml`, mettez l'identifiant de la base commune (celle de Potluck) dans le bloc `PL`.
2. La base des jeux, `games`, commune à tous les jeux de descaps.ca : créez-la une seule fois (`npx wrangler d1 create games`) et copiez son `database_id` dans le bloc `DB`. Chaque jeu y a ses propres tables, préfixées par son nom.
3. `npm run db:remote`.
4. `npx wrangler pages secret put ACCOUNTS_SECRET` (le même que dans les autres apps).
5. `npm run deploy`.

## Déploiement automatique

Chaque fusion dans `main` est déployée par GitHub Actions (la tâche `deploy` de `.github/workflows/tests.yml`) une fois les tests réussis. `npm run deploy` fonctionne toujours à la main. Le dépôt a besoin de ces secrets Actions : `CLOUDFLARE_API_TOKEN` (permissions : Cloudflare Pages Edit et D1 Read) et `CLOUDFLARE_ACCOUNT_ID`, plus `WRANGLER_TOML`, le contenu de votre `wrangler.toml` : après avoir modifié ce fichier, lancez `gh secret set WRANGLER_TOML < wrangler.toml`.

Les migrations restent manuelles : une fusion qui en apporte une n’est pas déployée tant qu’elle n’est pas appliquée (`npm run db:remote`) ; relancez ensuite la tâche échouée.

## Contribuer

Faites une copie (fork), une branche, puis une PR ; `npm test`, `npm run typecheck` et `npm run lint` doivent passer. N'ajoutez jamais de vraies données (noms, courriels) au dépôt : `test/` n'utilise que des données inventées. Un nouveau texte reçoit une clé dans chaque catalogue, le français d'abord.
