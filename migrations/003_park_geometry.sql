CREATE TABLE IF NOT EXISTS park_geometry (
  slug TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  fetched_at BIGINT NOT NULL
);
