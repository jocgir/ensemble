// What makes Ensemble installable (« Add to Home Screen »), read by scripts/build.mjs and by the icon script:
//   node node_modules/descaps-common/scripts/pwa-icons.mjs scripts/pwa.mjs public/icons
// The icon is the page's logo: four letter tiles (green, yellow, orange, white) on Ensemble's blue.
import { textsFromCatalogs } from 'descaps-common/pwa/build';

export const icon = {
  background: '#2433b8',
  glyph:
    '<rect x="12" y="12" width="18" height="18" rx="4" fill="#1f9d66"/><rect x="34" y="12" width="18" height="18" rx="4" fill="#efb02a"/>' +
    '<rect x="12" y="34" width="18" height="18" rx="4" fill="#ff6a48"/><rect x="34" y="34" width="18" height="18" rx="4" fill="#fff"/>',
};

export const app = {
  id: 'ensemble',
  // The page's blue (style.css: --bg), for the bar and the splash screen.
  themeColor: '#2433b8',
  backgroundColor: '#2433b8',
  texts: textsFromCatalogs(new URL('../locales/ui/', import.meta.url), { name: 'Ensemble', description: 'layout.description' }),
};
