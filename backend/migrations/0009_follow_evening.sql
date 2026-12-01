-- Evening market wrap (~3:45 pm IST) and alerts for followed companies (both on by default)
ALTER TABLE devices ADD COLUMN evening INTEGER NOT NULL DEFAULT 1;
ALTER TABLE devices ADD COLUMN follow_alerts INTEGER NOT NULL DEFAULT 1;
-- Companies each phone follows (lowercase name), and when it last got an alert about each
CREATE TABLE IF NOT EXISTS follows (
  token         TEXT NOT NULL,
  name          TEXT NOT NULL,
  last_alert_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (token, name)
);
CREATE INDEX IF NOT EXISTS idx_follows_name ON follows (name);
-- 1 once a story has been checked for followed-company alerts
ALTER TABLE stories ADD COLUMN follow_done INTEGER NOT NULL DEFAULT 0;
