-- Removing a snippet, with the reason (Alex, 2026-12-01): a removed snippet leaves the library and the student's
-- list but is never deleted, so its words and the reason stay readable ("Removed" view) for learning how to pick
-- snippets. Removed = `hidden` (the existing flag: snippets hidden before this keep their state, with no reason).
-- `note` (already there since 014) is now shown and edited as "why I picked it".
-- `sensitive` only flags a topic (health, suicide, abuse, children…): the admin decides whether to use it.
ALTER TABLE student_snippets ADD COLUMN removed_reason text NOT NULL DEFAULT '';
ALTER TABLE student_snippets ADD COLUMN removed_at timestamptz;
