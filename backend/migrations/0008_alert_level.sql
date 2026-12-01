-- How urgent a story is for a push alert (set by the summarizer): major | notable | none.
ALTER TABLE stories ADD COLUMN alert_level TEXT;
-- 1 when an alert for this story actually went out (used to avoid repeat alerts on the same event).
ALTER TABLE stories ADD COLUMN alert_sent INTEGER NOT NULL DEFAULT 0;
