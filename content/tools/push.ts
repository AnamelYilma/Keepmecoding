/**
 * Push reviewed challenges from content/challenges/*.txt into public.challenges.
 *
 * Dry run by default: validates every file with prepareChallenge and prints what it would insert.
 * Writes only with --apply. Skips titles the owner already has, so a rerun is safe.
 *
 *   DATABASE_URL=postgres://... OWNER_ID=<uuid> npx tsx content/tools/push.ts            (dry run)
 *   DATABASE_URL=postgres://... OWNER_ID=<uuid> npx tsx content/tools/push.ts --apply    (write)
 *
 * DATABASE_URL must be the Supabase pooler URL (the direct db.<ref>.supabase.co host did not resolve).
 * Never print DATABASE_URL: it holds the database password.
 */
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { prepareChallenge, type PreparedChallenge } from '../../src/lib/challenges/prepare';

const apply = process.argv.includes('--apply');
const dir = path.join(__dirname, '..', 'challenges');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort();

const prepared: { file: string; c: PreparedChallenge }[] = [];
let invalid = 0;
for (const file of files) {
  const result = prepareChallenge({ rawText: fs.readFileSync(path.join(dir, file), 'utf8'), visibility: 'public', sources: [] });
  if (!result.ok) {
    invalid++;
    console.error(`INVALID ${file}: ${result.error} ${(result.validationErrors ?? []).join('; ')}`);
    continue;
  }
  prepared.push({ file, c: result.challenge });
}
console.log(`${prepared.length} valid, ${invalid} invalid, of ${files.length} files.`);
if (invalid > 0) process.exit(1);

const ownerId = process.env.OWNER_ID;
const databaseUrl = process.env.DATABASE_URL ?? process.env.ConnectionString;
if (!ownerId || !databaseUrl) {
  for (const { file, c } of prepared) console.log(`would insert  ${c.language} L${c.level} T${c.track}  ${c.title}  (${file})`);
  console.log('Set DATABASE_URL and OWNER_ID to compare with the database. Add --apply to write.');
  process.exit(0);
}

async function main() {
  const client = new pg.Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    const existing = await client.query<{ title: string }>('select title from public.challenges where owner_id = $1', [ownerId]);
    const taken = new Set(existing.rows.map((r) => r.title));
    const todo = prepared.filter(({ c }) => !taken.has(c.title));
    for (const { file, c } of prepared) console.log(`${taken.has(c.title) ? 'skip (exists)' : apply ? 'insert' : 'would insert'}  ${c.title}  (${file})`);
    if (!apply) {
      console.log(`Dry run: ${todo.length} to insert. Add --apply to write.`);
      return;
    }

    await client.query('begin');
    const owner = await client.query<{ name: string }>(
      "select coalesce(nullif(left(trim(raw_user_meta_data ->> 'full_name'), 80), ''), 'Keep Me Coding developer') as name from auth.users where id = $1",
      [ownerId],
    );
    if (owner.rowCount !== 1) throw new Error('OWNER_ID not found in auth.users');
    for (const { c } of todo) {
      const row = await client.query<{ id: string }>(
        `insert into public.challenges (owner_id, owner_name, title, summary, topic, language, track, level,
           challenge_type, visibility, challenge, reason, learning_goal)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'public', $10, $11, $12) returning id`,
        [ownerId, owner.rows[0].name, c.title, c.summary, c.topic, c.language, c.track, c.level,
          c.challengeType, JSON.stringify(c.solverChallenge), c.reason, c.learningGoal],
      );
      await client.query(
        'insert into public.challenge_solutions (challenge_id, reference_solution, author_explanation, source_urls) values ($1, $2, $3, $4)',
        [row.rows[0].id, c.reference, c.explanation, JSON.stringify(c.sources)],
      );
    }
    await client.query('commit');
    console.log(`Inserted ${todo.length} challenges.`);
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err: Error) => {
  // Message only: a pg error can echo connection details.
  console.error(`Push failed: ${err.message}`);
  process.exit(1);
});
