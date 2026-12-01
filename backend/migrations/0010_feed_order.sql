-- Feed order: when a story became available in the app (summary ready), at most 1 hour after publication.
-- Sorting by publication time alone put stories that were summarized a few minutes late *below* the
-- story the reader was on, so they never showed up as "new".
ALTER TABLE stories ADD COLUMN feed_at INTEGER;
UPDATE stories SET feed_at = MIN(COALESCE(enriched_at, fetched_at), published_at + 3600000) WHERE status = 'ready';
CREATE INDEX IF NOT EXISTS idx_stories_status_feed ON stories (status, feed_at DESC);
CREATE INDEX IF NOT EXISTS idx_stories_category_feed ON stories (category, feed_at DESC);
