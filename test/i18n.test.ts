// Languages: the catalogs (locales/), the app's name, and the formats. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { checkCatalogs } from 'descaps-common/i18n/check';
import { createI18n, LANGS, type Params } from 'descaps-common/i18n';
import { CATALOGS as SERVER_CATALOGS, t } from '../server/i18n.ts';
import { UI_CATALOGS, uiText } from './catalogs.ts';

test('the server and UI catalogs are complete and consistent in every language', () => {
  assert.deepEqual(checkCatalogs(SERVER_CATALOGS), []);
  assert.deepEqual(checkCatalogs(UI_CATALOGS), []);
});

/** The arguments of a message, by name, with a value that formats: a number (plurals, select's other), a tag function. */
function sample(text: string, into: Record<string, unknown> = {}): Record<string, unknown> {
  const walk = (els: MessageFormatElement[]): void => {
    for (const el of els) {
      if (el.type === TYPE.tag) {
        into[el.value] = (chunks: string[]) => chunks.join('');
        walk(el.children);
      } else if (el.type === TYPE.plural || el.type === TYPE.select) {
        into[el.value] = 2;
        for (const o of Object.values(el.options)) walk(o.value);
      } else if (el.type !== TYPE.literal && el.type !== TYPE.pound) into[el.value] = 2;
    }
  };
  walk(parse(text));
  return into;
}
test('every message formats in every language (no argument left, no stray ICU quote)', () => {
  for (const catalogs of [SERVER_CATALOGS, UI_CATALOGS] as Record<string, Record<string, string>>[]) {
    const i18n = createI18n(catalogs as never);
    for (const [key, text] of Object.entries(catalogs.fr!)) {
      const params = sample(text) as Params;
      for (const lang of LANGS) {
        const out = i18n.t(lang, key as never, params);
        assert.ok(!/[{}]/.test(out), `${lang} ${key}: ${out}`);
        assert.ok(!/<\/?b>/.test(out), `${lang} ${key}: tags are rendered`);
      }
    }
  }
});

test('the catalogs are translated: only names and numbers may stay as in French', () => {
  const same = (lang: string) =>
    Object.entries(UI_CATALOGS.fr).filter(
      ([k, v]) => (UI_CATALOGS as Record<string, Record<string, string>>)[lang]![k] === v && /[a-zé]{4}/i.test(v.replace(/\{[^}]*\}/g, '')),
    );
  for (const lang of LANGS.filter(l => l !== 'fr'))
    assert.ok(
      same(lang).length < 6,
      `${lang}: ${same(lang)
        .map(([k]) => k)
        .join(', ')}`,
    );
});

test('the app is Ensemble in every language; Popote is Pie outside French', () => {
  for (const lang of LANGS) {
    assert.equal(uiText(lang)('layout.appName'), 'Ensemble', lang);
    assert.equal(t(lang, 'mail.appName'), 'Ensemble', lang);
    if (lang !== 'fr')
      for (const [key, text] of Object.entries(UI_CATALOGS[lang])) assert.ok(!/\bPopote\b/.test(text), `${lang} ${key} names Popote`);
  }
});

test('params are replaced, counts pick the right form', () => {
  const fr = uiText('fr'),
    en = uiText('en');
  assert.equal(fr('game.left', { n: 1 }), '1 essai restant');
  assert.equal(fr('game.left', { n: 9 }), '9 essais restants');
  const b = (chunks: string[]) => chunks.join('');
  assert.equal(fr('end.won', { total: 1, n: 3, b } as never), 'Le mot trouvé en 3 essais.');
  assert.equal(fr('end.won', { total: 4, n: 9, b } as never), 'Les 4 mots trouvés en 9 essais.');
  assert.equal(en('end.lost', { total: 1, k: 0 }), 'The word to find:');
  assert.equal(en('end.lost', { total: 8, k: 6 }), '6 of 8 words. Here are the answers:');
  assert.equal(fr('help.intro', { count: 1, len: 5, rows: 6, b } as never), 'Trouvez un mot de 5 lettres, en 6 essais.');
  assert.match(t('fr', 'account.loginRequired'), /Connectez-vous/);
});
