import { DatabaseSync } from 'node:sqlite';

export type DB = DatabaseSync;

const schema = `
CREATE TABLE IF NOT EXISTS traders (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS markets (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

-- individual and participant fixtures share one table, kind tells them apart
CREATE TABLE IF NOT EXISTS fixtures (
  id           INTEGER PRIMARY KEY,
  kind         TEXT NOT NULL CHECK (kind IN ('individual', 'participant')),
  sport_id     INTEGER NOT NULL,
  starts_at    TEXT NOT NULL,
  event_name   TEXT,
  event_number INTEGER,
  runner       TEXT,
  home         TEXT,
  away         TEXT
);

CREATE TABLE IF NOT EXISTS selections (
  id           TEXT PRIMARY KEY,
  fixture_id   INTEGER NOT NULL REFERENCES fixtures(id),
  market_id    INTEGER NOT NULL REFERENCES markets(id),
  selection    TEXT NOT NULL,
  value        TEXT,
  bottom_price REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_selections_fixture ON selections(fixture_id);

CREATE TABLE IF NOT EXISTS bets (
  id           INTEGER PRIMARY KEY,
  selection_id TEXT NOT NULL REFERENCES selections(id),
  trader_id    TEXT NOT NULL REFERENCES traders(id),
  placed_at    TEXT NOT NULL,
  stake        REAL NOT NULL,
  price        REAL NOT NULL,
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'won', 'lost')),
  pnl          REAL,
  resolved_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_bets_selection ON bets(selection_id);
CREATE INDEX IF NOT EXISTS idx_bets_trader ON bets(trader_id, placed_at);

CREATE TABLE IF NOT EXISTS fixture_results (
  fixture_id INTEGER PRIMARY KEY REFERENCES fixtures(id),
  result     TEXT NOT NULL,
  entered_at TEXT NOT NULL
);
`;

export function openDb(file = ':memory:'): DB {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  db.exec(schema);
  return db;
}

export function transaction<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
