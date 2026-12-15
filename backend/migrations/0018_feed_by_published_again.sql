-- Same as 0017, once more: stories summarized by the previous Worker version in the seconds between
-- 0017 and the new code going live still had the old sort time.
UPDATE stories SET feed_at = published_at WHERE feed_at IS NOT NULL AND feed_at != published_at;
