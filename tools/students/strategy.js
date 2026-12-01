/*
 * Save the strategy written on top of an analysis round (persona buyer-concentration dimensions, readout, merged
 * personas) into student_strategy (migration 023). The JSON is written in a Claude session and kept outside the public
 * repo (or in the git-ignored _originals/). Safe to run again: the program's strategy for that round is replaced.
 *
 *   node --env-file-if-exists=.env.local tools/students/strategy.js <file.json> [--round november-2026] [--preview] [--dry-run] [--skip-missing]
 *
 * Snippet ids are those of the database the strategy was written against (production). The preview copy numbers some
 * snippets differently: --skip-missing saves anyway there (those quotes are simply not shown).
 *
 * Checks before saving: every snippet id it quotes exists in that program and isn't removed, and every #N row exists.
 */
const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('@neondatabase/serverless');

// The rows (#N, or #LN = Life Artist row N) and snippet ids a strategy refers to.
function references(data) {
  const text = JSON.stringify(data);
  const rows = new Set(), laRows = new Set();
  for (const m of text.matchAll(/#(L?)(\d+)/g)) (m[1] ? laRows : rows).add(Number(m[2]));
  const snippets = new Set();
  for (const m of data.merged || []) for (const id of m.vom_snippets || []) snippets.add(id);
  for (const p of Object.values(data.personas || {})) for (const x of p.proof || []) { if (x.row) rows.add(x.row); if (x.la) laRows.add(x.la); }
  for (const m of data.merged || []) for (const r of m.heroes || []) rows.add(r);
  return { rows: [...rows], laRows: [...laRows], snippets: [...snippets] };
}

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--round');
  if (!file) throw new Error('usage: strategy.js <file.json> [--round november-2026] [--preview] [--dry-run]');
  const inside = path.relative(path.join(__dirname, '..', '..'), path.resolve(file));
  if (!inside.startsWith('..') && !inside.startsWith('_originals')) throw new Error('keep the strategy outside the repository (or in _originals/)');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!['nsmb', 'lifeartist'].includes(data.program)) throw new Error('the file must name its program (nsmb or lifeartist)');
  const round = args.includes('--round') ? args[args.indexOf('--round') + 1] : 'november-2026';
  const preview = args.includes('--preview'), dry = args.includes('--dry-run');
  const url = preview ? process.env.PODCAST_DATABASE_URL : process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error(preview ? 'PODCAST_DATABASE_URL is not set' : 'DATABASE_URL is not set');
  console.log(`${preview ? 'Preview' : 'Production'} database${dry ? ' (dry run: nothing saved)' : ''} · ${data.program} · ${round}`);
  const pool = new Pool({ connectionString: url });
  try {
    const ref = references(data);
    const has = async (program, list) => new Set((await pool.query(`SELECT sheet_row FROM program_students WHERE program = $1 AND sheet_row = ANY($2)`, [program, list])).rows.map((r) => r.sheet_row));
    const nsmbRows = await has('nsmb', ref.rows), laRows = await has('lifeartist', ref.laRows);
    const missing = [...ref.rows.filter((r) => !nsmbRows.has(r)).map((r) => '#' + r), ...ref.laRows.filter((r) => !laRows.has(r)).map((r) => '#L' + r)];
    const snips = (await pool.query(
      `SELECT sn.id, sn.hidden FROM student_snippets sn JOIN student_texts t ON t.id = sn.text_id JOIN program_students p ON p.id = t.student_id
        WHERE sn.id = ANY($1) AND p.program = $2`, [ref.snippets, data.program])).rows;
    const found = new Map(snips.map((s) => [s.id, s.hidden]));
    const badSnips = ref.snippets.filter((id) => !found.has(id)), removed = ref.snippets.filter((id) => found.get(id) === true);
    if (missing.length) throw new Error(`rows not found: ${missing.join(', ')}`);
    if (badSnips.length && !args.includes('--skip-missing')) throw new Error(`snippets not found in ${data.program}: ${badSnips.join(', ')} (--skip-missing to save anyway; they won't be shown)`);
    if (badSnips.length) console.log(`Not found here, won't be shown: snippets ${badSnips.join(', ')}.`);
    if (removed.length) console.log(`Note: snippets ${removed.join(', ')} are removed; they won't be shown.`);
    console.log(`${ref.rows.length + ref.laRows.length} students and ${ref.snippets.length} snippets referenced${badSnips.length ? '' : ', all found'}.`);
    if (!dry) {
      await pool.query(
        `INSERT INTO student_strategy (program, round, data, source) VALUES ($1, $2, $3, $4)
         ON CONFLICT (program, round) DO UPDATE SET data = EXCLUDED.data, source = EXCLUDED.source, updated_at = now()`,
        [data.program, round, JSON.stringify(data), data.author || path.basename(file)]);
      console.log('Saved.');
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) main().catch((err) => { console.error(err.message); process.exit(1); });
module.exports = { references };
