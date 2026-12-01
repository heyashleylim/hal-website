// "Personas & method", November 2026 analysis (api/_lib/students/november.js): sheets counted from the two reads.
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSheets, R1, R2, R3 } = require('../../api/_lib/students/november.js');

const students = [
  { id: 1, sheet_row: 1, name: '김하나', persona: 'P1' },
  { id: 2, sheet_row: 2, name: '이둘', persona: null },
  { id: 3, sheet_row: 3, name: '박셋', persona: 'P5' },
];
const read = (student_id, round, persona, rating = null, extra = {}) => ({ student_id, round, persona, rating, confidence: 'H', scores: rating ? { depth: 2, advocacy: 1, return_signal: false } : {}, outcomes: [], flags: [], ...extra });
const analyses = [
  read(1, R1, 'P1', 5), read(1, R2, 'P1', 5, { trigger_text: 'stalled move' }), read(1, R3, 'P1', 4),
  read(2, R1, 'P2'), read(2, R2, 'P6'), read(2, R3, 'P1'),
  read(3, R1, 'P2', 4), read(3, R2, 'P5', 3, { flags: ['health'] }), read(3, R3, 'P5', 3),
];
const snippets = [
  { student_id: 1, origin: R2, quote: '드디어 퇴사했어요', quote_en: 'I finally quit', use_cats: ['outcome', 'hook'], starred: true, hidden: false, sensitive: false },
  { student_id: 1, origin: R3, quote: '지운 문장', quote_en: 'removed line', use_cats: ['outcome'], starred: false, hidden: true, sensitive: false },
  { student_id: 3, origin: R2, quote: '몸이 아팠어요', quote_en: 'My body was ill', use_cats: ['before'], starred: false, hidden: false, sensitive: true },
  { student_id: 3, origin: R1, quote: '7월 문장', quote_en: 'July line', use_cats: ['before'], starred: false, hidden: false, sensitive: false },
];
const sheets = buildSheets({ students, analyses, snippets, labels: { P1: { en: 'The Threshold Dreamer', ko: '문턱에서 멈춘 실행가' } } });
const sheet = (key) => sheets.find((s) => s.key === key);
const rowOf = (key, label) => sheet(key).rows.find((r) => r[0].ko === label);

test('the same sheet keys as the July analysis, where the reads have something to compare', () => {
  assert.deepEqual(sheets.map((s) => s.key), ['personas', 'distribution', 'testimonial_ratings', 'methodology']);
});

test('personas: counts per read, agreement, the students to look at, and your decisions', () => {
  assert.equal(rowOf('personas', 'Students: second read')[1].ko, '1 (33.3%)');
  assert.equal(rowOf('personas', 'Students: third read')[1].ko, '2 (66.7%)');
  assert.equal(rowOf('personas', 'Both November reads agree')[1].ko, '김하나 #1');
  assert.match(rowOf('personas', 'Only one November read')[1].ko, /이둘 #2 \(second read: P6, third: P1\)/);
  assert.match(rowOf('personas', 'Your decision (admin)')[5].ko, /박셋 #3/);
  assert.deepEqual(rowOf('personas', 'Name')[1], { ko: '문턱에서 멈춘 실행가', en: 'The Threshold Dreamer' });
});

test('her words: Korean word for word with its English, removed and July snippets left out, sensitive kept and flagged', () => {
  const results = rowOf('personas', 'In her words: results')[1];
  assert.deepEqual(results.pairs.map((q) => q.ko), ['“드디어 퇴사했어요” (김하나 #1)']);
  assert.equal(results.pairs[0].en, '“I finally quit”');
  const before = rowOf('personas', 'In her words: before & why she joined')[5];
  assert.deepEqual(before.pairs.map((q) => [q.ko, q.sensitive]), [['“몸이 아팠어요” (박셋 #3)', true]]);
});

test('distribution and ratings compare July with both November reads', () => {
  const p1 = sheet('distribution').rows.find((r) => r[0].ko === 'P1');
  assert.deepEqual(p1.slice(3, 8).map((c) => String(c.ko)), ['1', '1', '2', '1', '1']);
  const five = sheet('testimonial_ratings').rows.find((r) => r[0].ko === '5');
  assert.deepEqual(five.slice(1, 4).map((c) => c.ko), ['1 (50%)', '1 (50%)', '0 (0%)']);
  assert.ok(sheet('distribution').rows.some((r) => /all three analyses 1 · the two November reads 2/.test(r[0].ko)));
});
