CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE,
  email TEXT UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT,
  password_salt TEXT,
  archetype TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_hue INTEGER NOT NULL DEFAULT 142,
  xp INTEGER NOT NULL DEFAULT 0,
  is_guest INTEGER NOT NULL DEFAULT 0,
  privacy_shield INTEGER NOT NULL DEFAULT 1,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  park_id TEXT NOT NULL,
  park_slug TEXT NOT NULL,
  host_id TEXT NOT NULL,
  host_name TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  starts_at BIGINT NOT NULL,
  ends_at BIGINT NOT NULL,
  capacity INTEGER NOT NULL,
  visibility TEXT NOT NULL,
  invite_code TEXT,
  zk_gate INTEGER NOT NULL DEFAULT 0,
  x DOUBLE PRECISION NOT NULL,
  y DOUBLE PRECISION NOT NULL,
  cancelled INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS checkins (
  id TEXT PRIMARY KEY,
  activity_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  park_id TEXT NOT NULL,
  guest INTEGER NOT NULL DEFAULT 0,
  proof_receipt TEXT,
  nullifier TEXT,
  created_at BIGINT NOT NULL,
  UNIQUE (activity_id, user_id)
);

CREATE TABLE IF NOT EXISTS badges (
  user_id TEXT NOT NULL,
  badge_id TEXT NOT NULL,
  earned_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE IF NOT EXISTS kudos (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL,
  to_name TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  text TEXT NOT NULL,
  kind TEXT NOT NULL,
  meta TEXT,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS used_nullifiers (
  nullifier TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_activities_park ON activities (park_id);
CREATE INDEX IF NOT EXISTS idx_messages_channel ON messages (channel, created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
