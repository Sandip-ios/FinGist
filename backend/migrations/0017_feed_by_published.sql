-- Feed order is now the publisher's time (the time shown on each card), so the newest story is always on top.
-- feed_at stays as the sort column (its indexes and the paging cursor use it); it now equals published_at.
UPDATE stories SET feed_at = published_at WHERE feed_at IS NOT NULL AND feed_at != published_at;
