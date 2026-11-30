import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

const here = import.meta.dirname;
const repoRoot = path.resolve(here, '../../..');
const envFile = path.join(repoRoot, '.env');

if (fs.existsSync(envFile)) {
  const loadEnvFile = (process as unknown as { loadEnvFile?: (file: string) => void }).loadEnvFile;
  if (typeof loadEnvFile === 'function') loadEnvFile(envFile);
}

const connectionString =
  process.env.DATABASE_URL ?? 'postgres://drug:drug_dev_password@localhost:5432/drug_info';
const migrationsDir = path.join(repoRoot, 'db', 'migrations');

const files = fs
  .readdirSync(migrationsDir)
  .filter((file) => file.endsWith('.sql'))
  .sort();

const client = new Client({ connectionString });
await client.connect();

await client.query(
  'CREATE TABLE IF NOT EXISTS schema_migrations (' +
    'version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())'
);

const appliedResult = await client.query('SELECT version FROM schema_migrations');
const applied = new Set<string>(appliedResult.rows.map((row: { version: string }) => row.version));

let appliedCount = 0;
let failed = false;

for (const file of files) {
  if (applied.has(file)) {
    console.log('skip   ' + file);
    continue;
  }

  const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
  console.log('apply  ' + file);

  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
    await client.query('COMMIT');
    appliedCount += 1;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('failed ' + file);
    console.error(error instanceof Error ? error.message : error);
    failed = true;
    break;
  }
}

const pending = files.length - applied.size - appliedCount;
console.log('done: ' + appliedCount + ' applied, ' + pending + ' pending');

await client.end();
if (failed) process.exit(1);
