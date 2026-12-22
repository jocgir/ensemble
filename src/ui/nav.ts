// Navigation by the address's hash: (empty) the game, #signin[&back=…], #account (main.ts reads it).
let router: () => void = () => {};
export const setRouter = (fn: () => void): void => {
  router = fn;
};
/** Draws the current hash again (after a change of language, say). */
export const redraw = (): void => router();
/** Goes to a hash, and draws it again if it is already the current one. */
export const go = (h: string): void => {
  if (location.hash === '#' + h || (!h && location.hash.length <= 1)) router();
  else location.hash = h;
};
