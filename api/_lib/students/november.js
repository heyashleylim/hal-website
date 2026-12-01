/*
 * "Personas & method" for the November 2026 analysis of NSMB (Alex, 2026-12-01): the same sheets as the July 2026
 * spreadsheet (Personas, Distribution, Testimonial ratings, Methodology), built from the two blind November reads
 * (rounds reread-2026-11 and third-read-2026-11) so the two analyses can be compared tab by tab.
 *
 * Pure: buildSheets() gets the rows read from the database and returns sheets in the format of student_reference
 * (`rows` = rows of cells). A cell is { ko, en } like the July sheets (ko = the text as written, en = its English when
 * it is Korean), or { pairs: [{ ko, en }], more } for students' own words: each passage in Korean, word for word,
 * with its English under it. Nothing here is invented: every number is counted from the reads, every quote is a
 * snippet those reads saved (removed snippets left out), every other text is the readers' own.
 * The November reads didn't estimate willingness to pay, mass desires, WILL/WON'T statements, merged personas or an
 * Instagram plan: those sheets exist for July only (the methodology sheet says so).
 */
const R1 = 'v2-2026-07', R2 = 'reread-2026-11', R3 = 'third-read-2026-11';
const PERSONAS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
const MAX_QUOTES = 6;

// The persona definitions both November reads were given (their prompts, word for word in substance).
const DEFINITIONS = {
  P1: 'ONE named, concrete deferred move (퇴사, 이직, 창업, 오디션, 유학, 작품, 유튜브…) stalled for years; she wants the inner block removed so that move happens.',
  P2: 'Success or relentless diligence built on an anxiety / perfectionism / approval engine; the body or mind now sends the bill (번아웃, 공황, 불면…). She wants the engine rebuilt so she can keep achieving without destroying herself.',
  P3: 'A repeating painful relationship pattern (매달림, 맞춤, 버려짐 공포), usually surfaced by a breakup or betrayal; she wants secure love or partnership.',
  P4: 'An acute EXTERNAL shock (사기, 빚, 이혼, 간병, 커리어 붕괴, 비자/강제 귀국) collapsed her life structure; she wants to stand back up.',
  P5: '5–15 years of self-directed 마음공부 (책, 끌어당김, 명상, 상담, 클래스) that hasn’t changed her life; she buys structure and a mentor because DIY hit its ceiling.',
  P6: 'A life-stage checkpoint (30/40, a child’s struggles, illness, a chosen career gap), no acute crisis, no single named move: “I don’t know who I am / what I want”. Includes “awakening mothers” whose child mirrors their own wound.',
};
const TIERS = { 5: 'Hero: could lead a sales page', 4: 'Strong', 3: 'Adequate', 2: 'Weak: single lines only', 1: 'Unusable' };
// Use cases of the top picks = the snippets' "good for" categories (context left out: not to quote).
const USE_CASES = [
  ['hook', 'Headline, hook or quote card'],
  ['transformation', 'Before → after in one passage'],
  ['outcome', 'Results she names'],
  ['before', 'Before: pain & struggles'],
  ['why', 'Why she joined'],
  ['objection', 'Objections & price'],
  ['recommend', 'Recommendation to someone hesitating'],
  ['method', 'The method, the group, Ashley'],
];

const t = (text) => ({ ko: text == null ? '' : String(text), en: '' });
const bi = (ko, en) => ({ ko, en: en || '' });
const pct = (n, total) => (total ? Math.round((n / total) * 1000) / 10 + '%' : '–');
const avg = (list) => (list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 100) / 100 : null);
const who = (s) => `${s.name} #${s.sheet_row}`;
const list = (items, empty = '–') => t(items.length ? items.join('\n') : empty);

function buildSheets({ students, analyses, snippets, labels = {} }) {
  const byStudent = new Map(students.map((s) => [s.id, { ...s, reads: {}, snips: [] }]));
  for (const a of analyses) { const s = byStudent.get(a.student_id); if (s) s.reads[a.round] = a; }
  for (const sn of snippets) {
    const s = byStudent.get(sn.student_id);
    if (s && !sn.hidden && (sn.origin === R2 || sn.origin === R3)) s.snips.push(sn);
  }
  const all = [...byStudent.values()].sort((a, b) => a.sheet_row - b.sheet_row);
  const p = (s, r) => (s.reads[r] ? s.reads[r].persona : null);
  const rating = (s, r) => (s.reads[r] && s.reads[r].rating != null ? s.reads[r].rating : null);
  const novRatings = (s) => [rating(s, R2), rating(s, R3)].filter((x) => x != null);
  const novRating = (s) => avg(novRatings(s));
  const stars = (s) => [R2, R3].map((r) => (rating(s, r) == null ? '–' : rating(s, r) + '★')).join(' / ');
  const total = all.length;
  const name = (id) => (labels[id] ? labels[id] : { en: '', ko: '' });

  // Her words: Nov snippets of these students in these categories, starred first, then the strongest testimonials.
  function words(group, cats) {
    const found = [];
    for (const s of group) for (const sn of s.snips) if ((sn.use_cats || []).some((c) => cats.includes(c))) found.push({ s, sn });
    const seen = new Set();
    const unique = found.filter(({ sn }) => !seen.has(sn.quote) && seen.add(sn.quote));
    unique.sort((a, b) => (b.sn.starred - a.sn.starred) || ((novRating(b.s) || 0) - (novRating(a.s) || 0)) || a.s.sheet_row - b.s.sheet_row);
    return { pairs: unique.slice(0, MAX_QUOTES).map(({ s, sn }) => ({ ko: `“${sn.quote}” (${who(s)})`, en: sn.quote_en ? `“${sn.quote_en}”` : '', sensitive: Boolean(sn.sensitive) })),
      more: Math.max(0, unique.length - MAX_QUOTES) };
  }

  // ---- Personas: one column per persona, the same row order as the July sheet where the reads have it.
  const cols = PERSONAS.map((id) => {
    const second = all.filter((s) => p(s, R2) === id), third = all.filter((s) => p(s, R3) === id);
    const agreed = all.filter((s) => p(s, R2) === id && p(s, R3) === id);
    const oneRead = all.filter((s) => (p(s, R2) === id) !== (p(s, R3) === id));
    const decided = all.filter((s) => s.persona === id);
    const conf = { H: 0, M: 0, L: 0 };
    for (const s of all) for (const r of [R2, R3]) if (p(s, r) === id && s.reads[r].confidence in conf) conf[s.reads[r].confidence]++;
    const text = (s, field) => (s.reads[R3] && s.reads[R3][field]) || (s.reads[R2] && s.reads[R2][field]) || '';
    const gen = agreed.filter((s) => [R2, R3].some((r) => s.reads[r] && s.reads[r].generational));
    const strong = agreed.filter((s) => Math.max(...novRatings(s), 0) >= 4).sort((a, b) => novRating(b) - novRating(a));
    const sensitive = agreed.filter((s) => [R2, R3].some((r) => s.reads[r] && (s.reads[r].flags || []).length));
    return {
      id, name: name(id), second, third, agreed, oneRead, decided, conf,
      triggers: agreed.map((s) => `${who(s)}: ${text(s, 'trigger_text')}`).filter((x) => !/: $/.test(x)),
      outcomes: agreed.map((s) => {
        const o = [...new Set([R2, R3].flatMap((r) => (s.reads[r] && s.reads[r].outcomes) || []))];
        return o.length ? `${who(s)}: ${o.join('; ')}` : '';
      }).filter(Boolean),
      gen, strong, sensitive,
      before: words(agreed, ['before', 'why']), results: words(agreed, ['outcome', 'transformation']),
      doubts: words(agreed, ['objection']), hooks: words(agreed, ['hook']),
    };
  });
  const row = (label, cell) => [t(label), ...cols.map(cell)];
  const personas = [
    row('Persona', (c) => t(c.id)),
    row('Name', (c) => bi(c.name.ko, c.name.en)),
    row('Definition the November reads used', (c) => t(DEFINITIONS[c.id])),
    row('Students: second read', (c) => t(`${c.second.length} (${pct(c.second.length, total)})`)),
    row('Students: third read', (c) => t(`${c.third.length} (${pct(c.third.length, total)})`)),
    row('Both November reads agree', (c) => list(c.agreed.map(who), 'none')),
    row('Only one November read', (c) => list(c.oneRead.map((s) => `${who(s)} (second read: ${p(s, R2) || '–'}, third: ${p(s, R3) || '–'})`), 'none')),
    row('Your decision (admin)', (c) => t(c.decided.length ? `${c.decided.length}: ${c.decided.map(who).join(', ')}` : 'none yet')),
    row('Confidence (both reads)', (c) => t(`high ${c.conf.H} · medium ${c.conf.M} · low ${c.conf.L}`)),
    row('What made her buy (when both reads agree)', (c) => list(c.triggers)),
    row('Results she names', (c) => list(c.outcomes)),
    row('For her child or family line', (c) => list(c.gen.map(who), 'none')),
    row('In her words: before & why she joined', (c) => c.before),
    row('In her words: results', (c) => c.results),
    row('In her words: doubts & price', (c) => c.doubts),
    row('In her words: hooks', (c) => c.hooks),
    row('Strongest testimonials (second / third read)', (c) => list(c.strong.map((s) => `${who(s)} · ${stars(s)}`), 'none rated 4 or 5')),
    row('Sensitive topics in her record (flagged only)', (c) => list(c.sensitive.map(who), 'none')),
  ];

  // ---- Distribution: July, both November reads and your decisions side by side, plus the testimonial measures.
  const scoreAvg = (group, key) => avg(group.flatMap((s) => [R2, R3].map((r) => s.reads[r] && s.reads[r].rating != null && s.reads[r].scores ? s.reads[r].scores[key] : null)).filter((x) => typeof x === 'number'));
  const head = ['Persona', 'Name (English)', 'Name (Korean)', 'July (spreadsheet)', 'Second read', 'Third read', 'Both November reads agree', 'Your decision',
    'Testimonials (agreed)', 'Strength 5 in a November read', 'Avg depth 0–3', 'Avg advocacy 0–2', 'Return signals'].map(t);
  const distribution = [head, ...cols.map((c) => {
    const withT = c.agreed.filter((s) => novRatings(s).length);
    const ret = c.agreed.filter((s) => [R2, R3].some((r) => s.reads[r] && s.reads[r].scores && s.reads[r].scores.return_signal === true));
    return [t(c.id), t(c.name.en), t(c.name.ko), t(all.filter((s) => p(s, R1) === c.id).length), t(c.second.length), t(c.third.length), t(c.agreed.length),
      t(c.decided.length), t(withT.length), t(c.agreed.filter((s) => novRatings(s).includes(5)).length),
      t(scoreAvg(c.agreed, 'depth') ?? '–'), t(scoreAvg(c.agreed, 'advocacy') ?? '–'), t(ret.length)];
  })];
  const agreeAll = all.filter((s) => p(s, R1) && p(s, R1) === p(s, R2) && p(s, R2) === p(s, R3)).length;
  const agreeNov = all.filter((s) => p(s, R2) && p(s, R2) === p(s, R3)).length;
  const julySecond = all.filter((s) => p(s, R1) && p(s, R1) === p(s, R2)).length;
  const julyThird = all.filter((s) => p(s, R1) && p(s, R1) === p(s, R3)).length;
  distribution.push([t('TOTAL'), t(''), t(''), t(all.filter((s) => p(s, R1)).length), t(all.filter((s) => p(s, R2)).length), t(all.filter((s) => p(s, R3)).length),
    t(agreeNov), t(all.filter((s) => s.persona).length), ...Array(5).fill(t(''))]);
  distribution.push([t(`Agreement on the persona (${total} students): all three analyses ${agreeAll} · the two November reads ${agreeNov} · July and the second read ${julySecond} · July and the third read ${julyThird}.`)]);
  const confAll = { H: 0, M: 0, L: 0 };
  for (const s of all) for (const r of [R2, R3]) if (s.reads[r] && s.reads[r].confidence in confAll) confAll[s.reads[r].confidence]++;
  distribution.push([t(`Confidence, both November reads together (${all.length * 2} judgements): high ${confAll.H} · medium ${confAll.M} · low ${confAll.L}.`)]);

  // ---- Testimonial ratings: tiers per analysis, agreement, top picks by use case.
  const rated = (r) => all.filter((s) => rating(s, r) != null);
  const tiers = [[t('HOW STRONG EACH TESTIMONIAL IS (strength 1–5, usability for marketing), per analysis')],
    ['Strength', 'July (spreadsheet)', 'Second read', 'Third read', 'Meaning'].map(t)];
  for (const n of [5, 4, 3, 2, 1]) tiers.push([t(n), ...[R1, R2, R3].map((r) => { const k = rated(r).filter((s) => rating(s, r) === n).length; return t(`${k} (${pct(k, rated(r).length)})`); }), t(TIERS[n])]);
  tiers.push([t('No testimonial / not rated'), ...[R1, R2, R3].map((r) => t(total - rated(r).length)), t('')]);
  const both = all.filter((s) => rating(s, R2) != null && rating(s, R3) != null);
  const gap = (k) => both.filter((s) => Math.abs(rating(s, R2) - rating(s, R3)) === k).length;
  tiers.push([t(`The two November reads: same strength for ${gap(0)} of ${both.length} testimonials, 1 apart for ${gap(1)}, 2 or more apart for ${both.length - gap(0) - gap(1)}.`)]);
  tiers.push([t('STRENGTH 5 IN A NOVEMBER READ')], ['Student', 'Second / third read', 'Why (third read, else second)', ''].map(t));
  for (const s of all.filter((x) => novRatings(x).includes(5)).sort((a, b) => novRating(b) - novRating(a) || a.sheet_row - b.sheet_row)) {
    tiers.push([t(who(s)), t(stars(s)), t((s.reads[R3] && s.reads[R3].rating_why) || (s.reads[R2] && s.reads[R2].rating_why) || ''), t('')]);
  }
  tiers.push([t('TOP PICKS BY USE CASE (testimonials with a November snippet for it: snippets you starred first, then the strongest; one student in two use cases at most)')],
    ['Use case', 'Pick (second / third read)', 'In her words', ''].map(t));
  const used = new Map();
  for (const [cat, label] of USE_CASES) {
    const starredIn = (s) => s.snips.some((sn) => sn.starred && (sn.use_cats || []).includes(cat));
    const picks = all.filter((s) => s.snips.some((sn) => (sn.use_cats || []).includes(cat)) && novRatings(s).length && (used.get(s.id) || 0) < 2)
      .sort((a, b) => (starredIn(b) - starredIn(a)) || novRating(b) - novRating(a) || a.sheet_row - b.sheet_row).slice(0, 3);
    for (const s of picks) used.set(s.id, (used.get(s.id) || 0) + 1);
    // one passage per pick, in the picks' order
    const pairs = picks.map((s) => words([s], [cat]).pairs[0]).filter(Boolean);
    tiers.push([t(label), list(picks.map((s) => `${who(s)} · ${stars(s)}`), 'none'), { pairs, more: 0 }, t('')]);
  }

  // ---- Methodology: how the November reads were made, and what they did not do.
  const nSnips = all.reduce((n, s) => n + s.snips.length, 0);
  const methodology = [
    [t('NSMB (내성만방) — November 2026 re-reads · Methodology')],
    [t('What it is'), t('Two new, independent analyses of the same 55 NSMB student records (cohorts 1–10), made to check the July 2026 spreadsheet analysis. Each reader judged every student from her own Korean words only.')],
    [t('Second read'), t('Claude, blind to the July analysis: one persona per student (with an alternate when two compete, and a confidence), why she bought, the results she names, a testimonial strength with sub-scores, and up to 4 snippets.')],
    [t('Third read'), t('Another model, blind to both earlier analyses, same personas and scale, plus a 0–3 fit score for every persona. It re-checked its own strength 5s at the end (two moved down to 4).')],
    [t('Data'), t('Sales-call form, sales-call notes (often written by the interviewer, not the student), onboarding questionnaire, written and video testimonials (the video ones are speech-to-text). Each in Korean, with an English translation as an aid only.')],
    [t('Personas'), t('The same six personas as July (P1–P6), given to the readers as short definitions (Personas tab, row “Definition”). Chosen by what drove her to buy, weighting what she wrote before the program over her testimonial.')],
    [t('Testimonial strength'), t('Only for students with a written or video testimonial. 1–5 for marketing use (5 = could lead a sales page, meant to be rare), with specificity, outcome, quotability and completeness 0–3, depth 0–3, advocacy 0–2 and whether she came back for more.')],
    [t('Snippets'), t(`Exact, unbroken passages of her Korean text, checked character by character when saved (a passage not found word for word was thrown away). ${nSnips} November snippets are in use now (the ones you removed are left out here). Each has an English translation and “good for” categories.`)],
    [t('Sensitive topics'), t('Health, suicide, abuse, a child’s diagnosis… are flagged only. Nothing is left out because of them: you decide.')],
    [t('How the tabs are built'), t('Counted from the two reads each time the page opens, so your decisions (persona, removed snippets) show as soon as they are saved. “Both November reads agree” is the core of each persona; “only one read” lists the students to look at.')],
    [t('Not in the November reads'), t('Willingness to pay, mass desires, WILL & WON’T statements, objections & reframes, merged personas and the Instagram plan were strategy written in July from the July personas. The November reads did not redo them, so those tabs exist for July only. Read them with the November persona sizes in mind.')],
    [t('Main differences from July'), t(`The persona is the same in both November reads for ${agreeNov} of ${total} students and in all three analyses for ${agreeAll}. ` +
      `Persona sizes, July → second read → third read: ${PERSONAS.map((id) => `${id} ${[R1, R2, R3].map((r) => all.filter((s) => p(s, r) === id).length).join('→')}`).join(' · ')}. ` +
      `Strength 5 testimonials: July ${rated(R1).filter((s) => rating(s, R1) === 5).length}, second read ${rated(R2).filter((s) => rating(s, R2) === 5).length}, third read ${rated(R3).filter((s) => rating(s, R3) === 5).length}.`)],
    [t('How to use it'), t('Start from the students both November reads agree on. Where the analyses disagree, open the student’s page (Students → All students): the three analyses are side by side there, and your decision wins everywhere.')],
  ];

  return [
    { key: 'personas', title: 'Personas (6)', source: 'November 2026 re-reads, counted from the student records', rows: personas },
    { key: 'distribution', title: 'Distribution', source: 'November 2026 re-reads, with the July analysis and your decisions for comparison', rows: distribution },
    { key: 'testimonial_ratings', title: 'Testimonial ratings', source: 'November 2026 re-reads, with the July analysis for comparison', rows: tiers },
    { key: 'methodology', title: 'Methodology', source: 'How the November 2026 re-reads were made', rows: methodology },
  ];
}

/*
 * Life Artist, November 2026 (Alex, 2026-12-01): one read of each review (round la-read-2026-11: strength, sub-scores,
 * why, notes, program feedback in extra.feedback, snippets). Life Artist has no personas of its own: each student is
 * shown under the persona of her NSMB record (the admin's decision, else the one both November NSMB reads agree on).
 * Same tabs as NSMB where they make sense, plus the program feedback; there is no July analysis of Life Artist.
 *   students: [{ id, sheet_row, name, nsmb: { sheet_row, name, persona (decided), r2, r3 } | null }]
 *   snippets carry question_key (the review question they come from); questions: [{ key, n, en, ko }];
 *   improve: her whole answer to “what could be better” [{ student_id, text_ko, text_en }] (feedback, not a snippet).
 */
const LA = 'la-read-2026-11';
function buildLifeArtist({ students, analyses, snippets, labels = {}, questions = [], improve = [] }) {
  const byStudent = new Map(students.map((s) => [s.id, { ...s, read: null, snips: [] }]));
  for (const a of analyses) { const s = byStudent.get(a.student_id); if (s && a.round === LA) s.read = a; }
  for (const sn of snippets) { const s = byStudent.get(sn.student_id); if (s && !sn.hidden && sn.origin === LA) s.snips.push(sn); }
  const all = [...byStudent.values()].sort((a, b) => a.sheet_row - b.sheet_row);
  const name = (id) => labels[id] || { en: '', ko: '' };
  const q = Object.fromEntries(questions.map((x) => [x.key, x]));
  const rating = (s) => (s.read && s.read.rating != null ? s.read.rating : null);
  const score = (s, k) => (s.read && s.read.scores ? s.read.scores[k] : null);
  // Her persona, from her NSMB record, and where it comes from.
  for (const s of all) {
    const n = s.nsmb;
    s.persona = n ? n.persona || (n.r2 && n.r2 === n.r3 ? n.r2 : null) : null;
    s.personaFrom = !n ? 'no NSMB record linked' : n.persona ? 'your decision' : s.persona ? 'both November NSMB reads' :
      `not settled (second read ${n.r2 || '–'}, third ${n.r3 || '–'})`;
  }
  const whoLa = (s) => `${s.name} #${s.sheet_row}` + (s.nsmb ? ` (NSMB ${s.nsmb.name} #${s.nsmb.sheet_row})` : '');
  const short = (s) => `${s.name} #${s.sheet_row}`;
  function words(group, test, max = MAX_QUOTES) {
    const found = [];
    for (const s of group) for (const sn of s.snips) if (test(sn)) found.push({ s, sn });
    found.sort((a, b) => (b.sn.starred - a.sn.starred) || ((rating(b.s) || 0) - (rating(a.s) || 0)) || a.s.sheet_row - b.s.sheet_row);
    return { pairs: found.slice(0, max).map(({ s, sn }) => ({ ko: `“${sn.quote}” (${short(s)}${q[sn.question_key] ? ', Q' + q[sn.question_key].n : ''})`, en: sn.quote_en ? `“${sn.quote_en}”` : '', sensitive: Boolean(sn.sensitive) })),
      more: Math.max(0, found.length - max) };
  }
  const byQ = (keys) => (sn) => keys.includes(sn.question_key);
  const qLabel = (keys) => keys.map((k) => (q[k] ? 'Q' + q[k].n : k)).join(', ');

  // ---- Personas: her NSMB persona, then her review grouped by question.
  const cols = PERSONAS.map((id) => ({ id, group: all.filter((s) => s.persona === id) }));
  const unsettled = all.filter((s) => !s.persona);
  const none = (c, cell) => (c.group.length ? cell(c) : t('no Life Artist student'));
  const row = (label, cell) => [t(label), ...cols.map((c) => none(c, cell))];
  const QROWS = [
    [['why_continue'], 'In her words: why she continued after NSMB'],
    [['moment_changing', 'how_different', 'what_new'], 'In her words: what changed'],
    [['best_part'], 'In her words: what helped most'],
    [['recommend'], 'In her words: her recommendation'],
    [['message_to_self', 'final_thoughts'], 'In her words: to herself, and last words'],
  ];
  const personas = [
    [t('Persona'), ...cols.map((c) => t(c.id))],
    [t('Name'), ...cols.map((c) => bi(name(c.id).ko, name(c.id).en))],
    row('Life Artist students (her NSMB record)', (c) => list(c.group.map((s) => `${whoLa(s)} · persona from ${s.personaFrom}`))),
    row('Strength of her review', (c) => list(c.group.map((s) => `${short(s)} · ${rating(s) == null ? 'not rated' : rating(s) + '★'}`))),
    ...QROWS.map(([keys, label]) => row(`${label} (${qLabel(keys)})`, (c) => words(c.group, byQ(keys)))),
    row('Sensitive topics in her review (flagged only)', (c) => list(c.group.filter((s) => s.read && (s.read.flags || []).length).map(short), 'none')),
  ];
  if (unsettled.length) personas.push([t(`Persona not settled yet: ${unsettled.map((s) => `${whoLa(s)}, ${s.personaFrom}`).join(' · ')}. Decide it on her NSMB page.`)]);

  // ---- Distribution: per NSMB persona, how many NSMB students and how many of them reviewed Life Artist.
  const head = ['Persona', 'Name (English)', 'Name (Korean)', 'Life Artist students (reviewed)', 'Avg strength 1–5', 'Avg depth 0–3', 'Avg advocacy 0–2', 'Return signals'].map(t);
  const a = (group, f) => avg(group.map(f).filter((x) => typeof x === 'number'));
  const distribution = [head, ...cols.map((c) => [t(c.id), t(name(c.id).en), t(name(c.id).ko), t(c.group.length),
    t(a(c.group, rating) ?? '–'), t(a(c.group, (s) => score(s, 'depth')) ?? '–'), t(a(c.group, (s) => score(s, 'advocacy')) ?? '–'),
    t(c.group.filter((s) => score(s, 'return_signal') === true).length)])];
  distribution.push([t('TOTAL'), t(''), t(''), t(all.length), t(a(all, rating) ?? '–'), t(a(all, (s) => score(s, 'depth')) ?? '–'), t(a(all, (s) => score(s, 'advocacy')) ?? '–'),
    t(all.filter((s) => score(s, 'return_signal') === true).length)]);
  distribution.push([t(`${all.filter((s) => s.nsmb).length} of ${all.length} Life Artist students who sent a review are NSMB alumni. Only students who sent a review are counted.`)]);

  // ---- Testimonial ratings: tiers, every review with why, top picks by use case.
  const rated = all.filter((s) => rating(s) != null);
  const tiers = [[t('HOW STRONG EACH REVIEW IS (strength 1–5, usability for marketing)')], ['Strength', 'Reviews', 'Meaning'].map(t)];
  for (const n of [5, 4, 3, 2, 1]) { const k = rated.filter((s) => rating(s) === n).length; tiers.push([t(n), t(`${k} (${pct(k, rated.length)})`), t(TIERS[n])]); }
  tiers.push([t('EVERY REVIEW')], ['Student', 'Strength', 'Why', 'Notes'].map(t));
  for (const s of [...all].sort((x, y) => (rating(y) || 0) - (rating(x) || 0) || x.sheet_row - y.sheet_row)) {
    tiers.push([t(whoLa(s)), t(rating(s) == null ? 'not rated' : rating(s) + '★'), t((s.read && s.read.rating_why) || ''), t((s.read && s.read.notes) || '')]);
  }
  tiers.push([t('TOP PICKS BY USE CASE (snippets you starred first, then the strongest reviews; one student in two use cases at most)')], ['Use case', 'Pick', 'In her words', ''].map(t));
  const used = new Map();
  for (const [cat, label] of USE_CASES) {
    const has = (s) => s.snips.some((sn) => (sn.use_cats || []).includes(cat));
    const starredIn = (s) => s.snips.some((sn) => sn.starred && (sn.use_cats || []).includes(cat));
    const picks = all.filter((s) => has(s) && (used.get(s.id) || 0) < 2)
      .sort((x, y) => (starredIn(y) - starredIn(x)) || (rating(y) || 0) - (rating(x) || 0) || x.sheet_row - y.sheet_row).slice(0, 3);
    if (!picks.length) continue;
    for (const s of picks) used.set(s.id, (used.get(s.id) || 0) + 1);
    const pairs = picks.map((s) => words([s], (sn) => (sn.use_cats || []).includes(cat), 1).pairs[0]).filter(Boolean);
    tiers.push([t(label), list(picks.map((s) => `${short(s)} · ${rating(s) == null ? '–' : rating(s) + '★'}`)), { pairs, more: 0 }, t('')]);
  }

  // ---- Feedback on the program: the read's summary of what she asked for, and her whole answer to "what could be better".
  const answer = new Map(improve.map((x) => [x.student_id, x]));
  const feedback = [['Student', 'What she asks for (the read’s summary)', `Her answer, word for word (${qLabel(['improve'])}: ${q.improve ? q.improve.en : 'what could be better'})`].map(t)];
  for (const s of all) {
    const x = answer.get(s.id);
    feedback.push([t(short(s)), t((s.read && s.read.extra && s.read.extra.feedback) || '–'), x && x.text_ko ? bi(x.text_ko, x.text_en) : t('no answer')]);
  }

  const nSnips = all.reduce((n, s) => n + s.snips.length, 0);
  const methodology = [
    [t('Life Artist (라이프 아티스트) — November 2026 review read · Methodology')],
    [t('What it is'), t(`One read of the ${all.length} reviews sent through the Life Artist review form (cohort 1), made in November 2026. There is no July analysis of Life Artist.`)],
    [t('Data'), t(`Her answers to the review form’s ${questions.length} questions (${questions.map((x) => 'Q' + x.n + ' ' + x.en).join(' · ')}), in Korean, with an English translation as an aid only.`)],
    [t('Personas'), t('Life Artist has no personas of its own: every student is shown under the persona of her NSMB record (your decision, else the one both November NSMB reads agree on). Change it on her NSMB page.')],
    [t('Review strength'), t('1–5 for marketing use (5 = could lead a sales page), with specificity, outcome, quotability and completeness 0–3, depth 0–3, advocacy 0–2 and whether she wants more. The same scale as the NSMB testimonials.')],
    [t('Snippets'), t(`Exact, unbroken passages of her Korean answers, checked character by character when saved. ${nSnips} are in use now (the ones you removed are left out; your own snippets are on the Snippets page). Each has an English translation and “good for” categories.`)],
    [t('Feedback'), t('What each student asked for, summarised by the read, next to her own answer to “what could be better”.')],
    [t('Sensitive topics'), t('Flagged only. Nothing is left out because of them: you decide.')],
    [t('Limits'), t(`${all.length} reviews from one cohort, read once (no second read to compare with): treat the averages as indications, not measures.`)],
  ];

  return [
    { key: 'personas', title: 'Personas (6)', source: 'Life Artist reviews, November 2026, under each student’s NSMB persona', rows: personas },
    { key: 'distribution', title: 'Distribution', source: 'Life Artist reviews, November 2026', rows: distribution },
    { key: 'testimonial_ratings', title: 'Testimonial ratings', source: 'Life Artist reviews, November 2026', rows: tiers },
    { key: 'feedback', title: 'Feedback on the program', source: 'Life Artist reviews, November 2026', rows: feedback },
    { key: 'methodology', title: 'Methodology', source: 'How the Life Artist review read was made', rows: methodology },
  ];
}

module.exports = { buildSheets, buildLifeArtist, DEFINITIONS, R1, R2, R3, LA };
