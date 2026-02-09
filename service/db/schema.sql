PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS hosts (
  id          INTEGER PRIMARY KEY,
  scheme      TEXT NOT NULL,
  host        TEXT NOT NULL,
  port        INTEGER,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (scheme, host, port)
);

CREATE TABLE IF NOT EXISTS blocked_hosts (
  id          INTEGER PRIMARY KEY,
  host_id     INTEGER NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  reason      TEXT,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (host_id)
);

-- NOTES
--
-- regarding the {created|deleted|expires}_at columns:
-- - `created_at` is set once on insert and never updated, used for stats.
-- - `expires_at` will be null unless an expiry is set, used as target for expiry sweeps.
-- - `deleted_at` will be null until soft delete is triggered, used when carrying out sweeps (which could be for expiry, could be for blocking).
CREATE TABLE IF NOT EXISTS short_urls (
  id                 INTEGER PRIMARY KEY,
  short_code         TEXT NOT NULL UNIQUE,
  host_id            INTEGER NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  path               TEXT NOT NULL DEFAULT '/',
  query              TEXT,
  fragment           TEXT,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at         DATETIME,
  deleted_at         DATETIME,
  UNIQUE (
    host_id,
    path,
    query,
    fragment
  )
);

-- NOTES
--
-- Make expiry sweeps trivial and efficient by indexing the creation, expiration, and deletion of short URLs.
-- Note: if the service were to be horizontally scaled, then a UUIDv7 or a snowflake ID would be more appropriate as the [basis for]
--       the shortcode, as can then use time-based ordering for the keys, in turn making the expiry sweeps utterly trivial. For this
--       initial implementation, as it's single-node & SQLite-backed, indexing `created_at` etc. seems good enough.
CREATE INDEX IF NOT EXISTS idx_short_urls_expires_at  ON short_urls (expires_at);
CREATE INDEX IF NOT EXISTS idx_short_urls_created_at  ON short_urls (created_at);
CREATE INDEX IF NOT EXISTS idx_short_urls_deleted_at  ON short_urls (deleted_at);

CREATE TABLE IF NOT EXISTS click_events (
  id            INTEGER PRIMARY KEY,
  short_url_id  INTEGER NOT NULL REFERENCES short_urls(id) ON DELETE CASCADE,
  clicked_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_agent    TEXT,
  referer       TEXT,
  remote_ip     TEXT
);