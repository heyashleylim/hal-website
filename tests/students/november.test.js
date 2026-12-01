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

test('Life Artist: each student under her NSMB persona, her words by question, feedback word for word', () => {
  const { buildLifeArtist, LA } = require('../../api/_lib/students/november.js');
  const la = buildLifeArtist({
    students: [
      { id: 10, sheet_row: 1, name: '김하나', nsmb: { sheet_row: 51, name: '김하나', persona: 'P4', r2: 'P4', r3: 'P4' } },
      { id: 11, sheet_row: 2, name: '이둘', nsmb: { sheet_row: 5, name: '이둘', persona: null, r2: 'P5', r3: 'P5' } },
      { id: 12, sheet_row: 3, name: '박셋', nsmb: { sheet_row: 9, name: '박셋', persona: null, r2: 'P5', r3: 'P6' } },
    ],
    analyses: [{ student_id: 10, round: LA, rating: 4, scores: { depth: 2, advocacy: 2, return_signal: true }, rating_why: 'clear arc', notes: '', flags: [], extra: { feedback: 'more lives' } }],
    snippets: [{ student_id: 10, question_key: 'recommend', origin: LA, quote: '꼭 추천해요', quote_en: 'I truly recommend it', use_cats: ['recommend'], starred: false, hidden: false, sensitive: false }],
    questions: [{ key: 'recommend', n: 6, en: 'Why recommend it?' }, { key: 'improve', n: 7, en: 'What could be better?' }],
    improve: [{ student_id: 10, text_ko: '라이브가 더 있으면 좋겠어요', text_en: 'I wish there were more lives' }],
  });
  const rows = (key) => la.find((s) => s.key === key).rows;
  const find = (key, start) => rows(key).find((r) => r[0].ko.startsWith(start));
  assert.deepEqual(la.map((s) => s.key), ['personas', 'distribution', 'testimonial_ratings', 'feedback', 'methodology']);
  assert.match(find('personas', 'Life Artist students')[4].ko, /김하나 #1 \(NSMB 김하나 #51\) · persona from your decision/);
  assert.match(find('personas', 'Life Artist students')[5].ko, /이둘 #2 .* both November NSMB reads/);
  assert.equal(find('personas', 'Life Artist students')[1].ko, 'no Life Artist student');
  assert.match(rows('personas').find((r) => r[0].ko.startsWith('Persona not settled'))[0].ko, /박셋 #3 .*not settled \(second read P5, third P6\)/);
  assert.deepEqual(find('personas', 'In her words: her recommendation')[4].pairs[0], { ko: '“꼭 추천해요” (김하나 #1, Q6)', en: '“I truly recommend it”', sensitive: false });
  assert.deepEqual(rows('feedback')[1].map((c) => c.ko), ['김하나 #1', 'more lives', '라이브가 더 있으면 좋겠어요']);
  assert.equal(rows('feedback')[1][2].en, 'I wish there were more lives');
});

test('strategy: buyer-concentration rows inside the persona table, merged personas counted live, quotes word for word', () => {
  const strategy = {
    author: 'Claude', written: '2026-12-01', rules: 'r',
    personas: { P1: { priority: 'OVER-INDEX', priority_why: 'because #1', concepts: [{ ko: '훅', en: 'hook', anchor: '#1' }], proof: [{ row: 1, note: 'see #3' }] } },
    readout: [{ label: 'Where to over-index', text: 'P1 (#1)' }],
    merged: [{ id: 'N1', name_ko: '노력가', name_en: 'Striver', composed_of: ['P1', 'P5'], vom_snippets: [900, 901], heroes: [1], desires: [{ text: 'd', u: 9, sp: 8, sc: 7 }],
      will: [{ ko: '해봤어요', en: 'I tried' }] }],
    merged_howto: 'pick one',
  };
  const snips = [...snippets,
    { id: 900, student_id: 1, origin: R2, quote: '보이는 문장', quote_en: 'shown', use_cats: [], hidden: false },
    { id: 901, student_id: 1, origin: R2, quote: '지운 문장', quote_en: 'removed', use_cats: [], hidden: true }];
  const studs = students.map((s) => (s.id === 1 ? { ...s, again: ['Life Artist'] } : s));
  const sh = buildSheets({ students: studs, analyses, snippets: snips, labels: {}, strategy });
  assert.deepEqual(sh.map((s) => s.key), ['personas', 'merged_personas', 'distribution', 'testimonial_ratings', 'methodology']);
  const prow = (label) => sh[0].rows.find((r) => r[0].ko.startsWith(label));
  assert.match(prow('Priority')[1].ko, /OVER-INDEX\n\nbecause 김하나 #1/);
  assert.equal(prow('Attractor concepts')[1].pairs[0].en, 'hook · from 김하나 #1');
  assert.equal(prow('Proof assets')[1].ko, '김하나 #1 · 5★ / 4★ — see 박셋 #3');
  assert.equal(prow('Bought again')[1].ko, '김하나 #1: Life Artist');
  assert.ok(sh[0].rows.some((r) => r.length === 2 && r[0].ko === 'Where to over-index' && r[1].ko === 'P1 (김하나 #1)'));
  const mrow = (label) => sh[1].rows.find((r) => r[0].ko.startsWith(label));
  assert.equal(mrow('Students (both')[1].ko, '2 of 3 (66.7%)'); // #1 (P1, P1) and #3 (P5, P5)
  assert.match(mrow('Between this')[1].ko, /이둘 #2/);
  assert.deepEqual(mrow('Voice of market')[1].pairs.map((q) => q.ko), ['“보이는 문장” (김하나 #1)']);
  assert.equal(mrow('Desire 1 scores')[1].ko, 'U9 / SP8 / SC7');
  assert.deepEqual(mrow('WILL')[1].pairs[0], { ko: '해봤어요', en: 'I tried' });
  assert.equal(sh[1].rows.at(-1)[0].ko, 'pick one');
});

test('Life Artist strategy: alumni who asked for more in both reads and have no Life Artist review', () => {
  const { buildLifeArtist } = require('../../api/_lib/students/november.js');
  const la = buildLifeArtist({
    students: [{ id: 10, sheet_row: 1, name: '김하나', nsmb: { sheet_row: 51, name: '김하나', persona: 'P4' } }],
    analyses: [], snippets: [], questions: [],
    strategy: { author: 'Claude', written: '2026-12-01', rules: 'r', personas: { P5: { priority: 'PRIMARY', proof: [{ la: 1, note: 'n' }], buyer_signals: 'like #L1 and #5' } } },
    nsmbNames: { 5: '유희경' },
    prospects: [
      { sheet_row: 5, name: '유희경', persona: 'P5', ret2: true, ret3: true, in_la: false },
      { sheet_row: 6, name: '임미정', persona: null, r2: 'P5', r3: 'P5', ret2: true, ret3: false, in_la: false },
      { sheet_row: 47, name: '김소희', persona: null, r2: 'P5', r3: 'P5', ret2: true, ret3: true, in_la: true },
    ],
  });
  const rows = la.find((s) => s.key === 'personas').rows;
  assert.equal(rows.find((r) => r[0].ko.startsWith('Asked for more'))[5].ko, '유희경 #5');
  assert.equal(rows.find((r) => r[0].ko.startsWith('Buyer signals'))[5].ko, 'like 김하나 #L1 and 유희경 #5');
  assert.equal(rows.find((r) => r[0].ko.startsWith('Proof'))[5].ko, '김하나 #1 · not rated — n');
});

test('strategy import: finds every row and snippet a strategy refers to', () => {
  const { references } = require('../../tools/students/strategy.js');
  const ref = references({ personas: { P1: { pillars: 'see #22 and #L3', proof: [{ row: 34 }, { la: 4 }] } }, merged: [{ vom_snippets: [881, 994], heroes: [5] }] });
  assert.deepEqual(ref.rows.sort((a, b) => a - b), [5, 22, 34]);
  assert.deepEqual(ref.laRows.sort(), [3, 4]);
  assert.deepEqual(ref.snippets, [881, 994]);
});
