-- When a followed-company alert went out for this story (ms; 0 = never). Used to avoid repeat alerts on the same event.
ALTER TABLE stories ADD COLUMN follow_sent INTEGER NOT NULL DEFAULT 0;
