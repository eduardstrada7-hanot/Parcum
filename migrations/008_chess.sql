CREATE TABLE IF NOT EXISTS chess_ratings (
  user_id TEXT PRIMARY KEY,
  elo INTEGER NOT NULL DEFAULT 1200,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  draws INTEGER NOT NULL DEFAULT 0,
  win_streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  powers_used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS chess_matches (
  id TEXT PRIMARY KEY,
  park_id TEXT,
  park_name TEXT,
  mode TEXT NOT NULL,
  kind TEXT NOT NULL,
  difficulty TEXT,
  white_id TEXT,
  black_id TEXT,
  white_name TEXT NOT NULL,
  black_name TEXT NOT NULL,
  state TEXT NOT NULL,
  status TEXT NOT NULL,
  winner_id TEXT,
  history TEXT NOT NULL DEFAULT '[]',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS chess_tables (
  id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  host_name TEXT NOT NULL,
  park_id TEXT,
  park_name TEXT,
  mode TEXT NOT NULL,
  challenge_username TEXT,
  status TEXT NOT NULL,
  match_id TEXT,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chess_matches_players ON chess_matches (white_id, black_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_chess_tables_status ON chess_tables (status, created_at);
