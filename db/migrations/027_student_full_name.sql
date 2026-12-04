-- Reviews are introduced with the name hidden by default (e.g. 김00); the review form's optional tick now asks
-- whether her full name may be shown instead (Alex, 2026-12-04). New permission value 'name' = "may be used, with
-- her full name". 'yes' keeps meaning "may be used" (name hidden).
ALTER TABLE program_students DROP CONSTRAINT IF EXISTS program_students_permission_check;
ALTER TABLE program_students ADD CONSTRAINT program_students_permission_check
  CHECK (permission IN ('unknown', 'ask', 'yes', 'name', 'no'));
