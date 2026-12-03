-- The search words used for a topic's photos; when they change in code, the topic is refreshed straight away.
ALTER TABLE image_cache ADD COLUMN query TEXT;
