// DOM helpers and toasts.

/** The first element matching a selector. The callers expect it to exist; use `?.` where it may not. */
export const $ = <E extends Element = HTMLElement>(s: string, el: ParentNode = document): E => el.querySelector(s) as E;
export const $$ = <E extends Element = HTMLElement>(s: string, el: ParentNode = document): E[] => [...el.querySelectorAll<E>(s)];
/** Escapes text for HTML (element content and quoted attributes). */
export const esc = (s: unknown): string =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }) as Record<string, string>)[c],
  );
/** Where every view is drawn. */
export const app = $('#app');

let tt: ReturnType<typeof setTimeout> | undefined;
/** A short message at the bottom of the page; `error`: a refusal, in red, a little longer. */
export const toast = (m: string, ms = 2600, error = false): void => {
  const t = $('#toast');
  t.textContent = m;
  t.classList.add('on');
  t.classList.toggle('bad', error);
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('on'), ms);
};
/** Hides the message shown, if any. */
export const hideToast = (): void => $('#toast').classList.remove('on');
/** A refusal from the API, or any error, as a red toast. */
export const oops = (e: unknown): void => toast((e as Error).message, 6000, true);
