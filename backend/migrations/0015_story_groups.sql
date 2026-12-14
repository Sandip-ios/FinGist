-- Story grouping: reports of the same story from several publishers are shown as ONE card
-- with the other headlines listed under it.
--   group_id   id of the group (the first story of the group). NULL = a group of its own (id).
--   head       1 = the story shown as the card for its group; 0 = listed under the card.
--   is_update  1 = this card took over its group because it reported a new development ("Updated").
-- status 'related' = a near-copy headline kept only for the list (no AI summary, saves quota).
ALTER TABLE stories ADD COLUMN group_id TEXT;
ALTER TABLE stories ADD COLUMN head INTEGER NOT NULL DEFAULT 1;
ALTER TABLE stories ADD COLUMN is_update INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_stories_group ON stories (group_id, published_at DESC) WHERE group_id IS NOT NULL;
