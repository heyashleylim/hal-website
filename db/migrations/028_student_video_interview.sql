-- The NSMB review form's optional tick "would you also share your story in a short video interview?"
-- (Alex, 2026-12-05). 'unknown' = never asked (older reviews, imports), 'yes' = ticked, 'no' = saw the question
-- and left it unticked. Her latest review decides; the admin can also set it. It only says she is open to being
-- asked: Ashley contacts her before any recording.
ALTER TABLE program_students ADD COLUMN IF NOT EXISTS video_interview text NOT NULL DEFAULT 'unknown';
ALTER TABLE program_students DROP CONSTRAINT IF EXISTS program_students_video_interview_check;
ALTER TABLE program_students ADD CONSTRAINT program_students_video_interview_check
  CHECK (video_interview IN ('unknown', 'yes', 'no'));
