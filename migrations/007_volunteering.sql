ALTER TABLE users ADD COLUMN volunteer_points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN volunteer_hours DOUBLE PRECISION NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS volunteer_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  park_id TEXT NOT NULL,
  park_name TEXT NOT NULL,
  task_type TEXT NOT NULL,
  hours DOUBLE PRECISION NOT NULL,
  points INTEGER NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_volunteer_logs_user ON volunteer_logs (user_id, created_at);
