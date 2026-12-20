-- Optional PostgreSQL schema blueprint for migrating Aurum Originals
-- from localStorage mode to your TestPostgree backend.

CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  email           TEXT UNIQUE NOT NULL,
  handle          TEXT NOT NULL,
  balance         NUMERIC(14, 2) NOT NULL DEFAULT 10000.00,
  is_admin        BOOLEAN NOT NULL DEFAULT FALSE,
  is_banned       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_config (
  id                        INTEGER PRIMARY KEY CHECK (id = 1),
  maintenance_mode          BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_message       TEXT NOT NULL DEFAULT '',
  site_announcement         TEXT NOT NULL DEFAULT '',
  starting_balance          NUMERIC(14, 2) NOT NULL DEFAULT 10000.00,
  allow_free_refills        BOOLEAN NOT NULL DEFAULT TRUE,
  house_edge_pct            NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
  min_bet                   NUMERIC(14, 2) NOT NULL DEFAULT 0.10,
  max_bet                   NUMERIC(14, 2) NOT NULL DEFAULT 5000.00,
  featured_game_id          TEXT NOT NULL DEFAULT 'crash',
  disabled_games            JSONB NOT NULL DEFAULT '[]'::jsonb,
  chat_enabled              BOOLEAN NOT NULL DEFAULT TRUE,
  chat_slowmode_sec         INTEGER NOT NULL DEFAULT 0,
  chat_max_length           INTEGER NOT NULL DEFAULT 240,
  pinned_message            TEXT NOT NULL DEFAULT '',
  balance_rain_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
  balance_rain_rate_pct     NUMERIC(5, 2) NOT NULL DEFAULT 0.30,
  balance_rain_interval_min INTEGER NOT NULL DEFAULT 60,
  balance_rain_min_wager    NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  wager_rain_enabled        BOOLEAN NOT NULL DEFAULT TRUE,
  wager_rain_rate_pct       NUMERIC(5, 2) NOT NULL DEFAULT 0.50,
  wager_rain_seed_pool      NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  wager_rain_interval_min   INTEGER NOT NULL DEFAULT 60,
  wager_rain_distribution   TEXT NOT NULL DEFAULT 'proportional'
                            CHECK (wager_rain_distribution IN ('proportional', 'equal')),
  wager_rain_min_wager      NUMERIC(14, 2) NOT NULL DEFAULT 10.00,
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id            TEXT PRIMARY KEY,
  author_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  author_handle TEXT NOT NULL,
  is_admin      BOOLEAN NOT NULL DEFAULT FALSE,
  kind          TEXT NOT NULL CHECK (kind IN ('user', 'admin', 'system', 'rain')),
  body          TEXT NOT NULL,
  rain_type     TEXT CHECK (rain_type IN ('balance', 'wager')),
  rain_amount   NUMERIC(14, 2),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at
  ON chat_messages (created_at DESC);

CREATE TABLE IF NOT EXISTS rain_drops (
  id                 TEXT PRIMARY KEY,
  rain_type          TEXT NOT NULL CHECK (rain_type IN ('balance', 'wager')),
  pool_amount        NUMERIC(14, 2) NOT NULL,
  participants_count INTEGER NOT NULL,
  trigger_mode       TEXT NOT NULL CHECK (trigger_mode IN ('auto', 'manual')),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bet_history (
  id               TEXT PRIMARY KEY,
  user_id          TEXT REFERENCES users(id) ON DELETE CASCADE,
  game_id          TEXT NOT NULL,
  wager_amount     NUMERIC(14, 2) NOT NULL,
  multiplier       NUMERIC(14, 4) NOT NULL,
  payout           NUMERIC(14, 2) NOT NULL,
  outcome_label    TEXT NOT NULL,
  nonce            INTEGER NOT NULL,
  client_seed      TEXT NOT NULL,
  server_seed_hash TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bet_history_user_created
  ON bet_history (user_id, created_at DESC);

-- Seed default admin account and single-row platform config
INSERT INTO users (id, email, handle, is_admin)
VALUES ('admin-seed', 'syeedly@gmail.com', 'Syeed', TRUE)
ON CONFLICT (email) DO NOTHING;

INSERT INTO platform_config (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;
