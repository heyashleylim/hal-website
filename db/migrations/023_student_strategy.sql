-- Strategy written on top of an analysis round (Alex, 2026-12-01): the Instagram buyer-concentration dimensions of each
-- persona, a readout, and merged personas, per program. Written in a Claude session from the round's records (kept in
-- _originals/, never in the public repo), saved with tools/students/strategy.js, and shown by "Personas & method"
-- inside the persona tables (api/_lib/students/november.js). Quotes are snippet ids, so they are always shown word
-- for word from student_snippets; #N references are expanded to the student's name when shown.
CREATE TABLE student_strategy (
  id          serial PRIMARY KEY,
  program     text NOT NULL,
  round       text NOT NULL,                 -- the analysis it builds on, e.g. 'november-2026'
  data        jsonb NOT NULL,
  source      text NOT NULL DEFAULT '',
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (program, round)
);
