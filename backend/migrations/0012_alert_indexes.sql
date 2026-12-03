-- The repeat check reads "alerts sent in the last 48 hours" every few minutes. Without these indexes
-- that query scanned the whole stories table (millions of rows read per day).
CREATE INDEX IF NOT EXISTS idx_stories_notified ON stories (notified_at);
CREATE INDEX IF NOT EXISTS idx_stories_follow_sent ON stories (follow_sent);
