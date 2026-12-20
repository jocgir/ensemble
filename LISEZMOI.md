# Ensemble

Jeu de mots : deviner 2, 4, 8 ou 16 mots de 4 à 8 lettres en même temps (Duo, Quatuor, Octuor, Orchestre), en français ou en anglais. Successeur de Quatuor.

En ligne : https://ensemble.descaps.ca (projet Cloudflare Pages « ensemble », aussi https://ensemble-avd.pages.dev).

## Structure

- `src/template.html` : page et code du jeu (textes FR/EN dans l'objet `T`).
- `src/base.css` (styles hérités de Quatuor) et `src/extra.css` (grandes formations, mobile).
- `src/answers.json` : solutions par langue et longueur, intégrées à la page.
- `public/dict/<langue>-<n>.txt` : mots acceptés comme essais, chargés à la demande.
- `src/outils/listes.py` : produit ces deux jeux de listes à partir des dictionnaires du solveur Wordle
  (`../solveur-wordle/public/dict`), en écartant noms propres, pluriels, féminins et verbes conjugués.
  Les 5 lettres françaises restent celles de Quatuor (`src/quatuor-fr-5.txt`, tirées de Lexique 3.83).
- `public/index.html` : la page construite, à ne pas modifier à la main.

## Construire et publier

```bash
python3 -I src/outils/listes.py   # seulement si les listes changent
python3 -I src/build.py
npm run deploy
```

## Reprise des données de Quatuor

Au premier lancement, Ensemble reprend les parties et statistiques de `quatuor-v1` (même adresse) ou reçues dans `#import=` depuis la page de redirection de Quatuor (`../quatuor/redirection/`).
