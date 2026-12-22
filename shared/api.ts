// The API's response types, shared by the server and the page.
import type { Progress } from './progress.ts';

export interface Ok {
  ok: true;
}
export interface ErrorResponse {
  error: string;
  code: string;
}

/** GET /api/session */
export interface SessionView {
  /** Sign-up and sign-in are offered (the shared database and the accounts' secret are set). */
  enabled: boolean;
  /** Ensemble's address on the shared domain (pages.dev sends people there, to share the session). */
  site: string | null;
  signedIn: boolean;
  /** The account's primary address (null when signed out, or for an old account without a confirmed address). */
  email: string | null;
  lang: string | null;
  password: boolean;
  /** An old account with no confirmed address: it should add one. */
  needsEmail: boolean;
  /** The image the account shows in Ensemble, a cacheable URL, or null. */
  image: string | null;
  /** The signed-in account's id: the page keeps its copy of the progress under it. */
  account: string | null;
}

/** GET /api/progress, and POST /api/progress's answer: the account's copy, merged with the one sent. */
export type ProgressView = Progress;
