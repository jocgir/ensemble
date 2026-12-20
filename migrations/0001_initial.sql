-- Ensemble's progress on an account, in the shared games database (`games`: every game of descaps.ca, each with
-- its own prefixed tables): one row per entry, merged entry by entry with each device's copy
-- (shared/progress.ts). kind: a game in progress or the statistics of a kind of game (key: « fr-4-5-daily-classic »),
-- or the preferences (key: ''). data: the entry as JSON. t: when it last changed on a device (ms).
CREATE TABLE IF NOT EXISTS ensemble_progress (
  account TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('game', 'stats', 'prefs')),
  key TEXT NOT NULL,
  data TEXT NOT NULL,
  t INTEGER NOT NULL DEFAULT 0,
  updated TEXT NOT NULL,
  PRIMARY KEY (account, kind, key)
);
