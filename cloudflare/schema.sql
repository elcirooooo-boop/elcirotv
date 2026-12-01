CREATE TABLE IF NOT EXISTS feed_cache (
  key TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  updated INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS presence (
  session TEXT PRIMARY KEY,
  match_id TEXT NOT NULL,
  played_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS presence_played_at ON presence (played_at);
