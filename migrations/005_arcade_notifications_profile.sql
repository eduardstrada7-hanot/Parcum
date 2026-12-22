ALTER TABLE users ADD COLUMN avatar_id TEXT NOT NULL DEFAULT 'human-trail';
ALTER TABLE users ADD COLUMN chips INTEGER NOT NULL DEFAULT 500;
ALTER TABLE users ADD COLUMN interests TEXT NOT NULL DEFAULT '[]';
ALTER TABLE users ADD COLUMN favorite_parks TEXT NOT NULL DEFAULT '[]';
ALTER TABLE users ADD COLUMN notify_interests INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN notify_favorites INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN notify_interest_scope TEXT NOT NULL DEFAULT 'selected';
ALTER TABLE users ADD COLUMN chips_refilled_at BIGINT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN arcade_wins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN arcade_plays INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  park_slug TEXT,
  activity_id TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS arcade_rounds (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game TEXT NOT NULL,
  bet INTEGER NOT NULL,
  payout INTEGER NOT NULL,
  xp INTEGER NOT NULL,
  detail TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_arcade_rounds_user ON arcade_rounds (user_id, created_at);
