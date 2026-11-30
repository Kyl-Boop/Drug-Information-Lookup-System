import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const envFile = path.join(repoRoot, '.env');
if (fs.existsSync(envFile)) {
  const loadEnvFile = (process as unknown as { loadEnvFile?: (file: string) => void }).loadEnvFile;
  if (typeof loadEnvFile === 'function') loadEnvFile(envFile);
}

function normalizeName(value: string): string {
  return (value || '')
    .replace(/\s+/g, '')
    .replace(/（[^）]*）$/g, '')
    .replace(/\([^)]*\)$/g, '')
    .toLowerCase();
}

const client = new Client({
  connectionString: process.env.DATABASE_URL ?? 'postgres://drug:drug_dev_password@localhost:5432/drug_info'
});
await client.connect();
const q = (text: string, params: unknown[] = []) => client.query(text, params as never[]);

const catalog = await q("SELECT id, name_cn FROM catalog_entry WHERE catalog_type = 1 AND catalog_year = 2026 AND part IN (1,2)");
const nmpa = await q('SELECT approval_no, drug_name FROM nmpa_drug');

const byName = new Map<string, string[]>();
for (const row of nmpa.rows) {
  const key = normalizeName(row.drug_name);
  const list = byName.get(key) ?? [];
  list.push(row.approval_no);
  byName.set(key, list);
}

let matchedEntries = 0;
let mappings = 0;

await q('BEGIN');
try {
  for (const entry of catalog.rows) {
    const key = normalizeName(entry.name_cn);
    const approvals = byName.get(key);
    if (!approvals || approvals.length === 0) continue;
    matchedEntries += 1;
    for (const approvalNo of approvals) {
      const result = await q(
        'INSERT INTO catalog_drug_map (catalog_entry_id, nmpa_approval_no, confidence, mapped_by) ' +
        'VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
        [entry.id, approvalNo, 0.9, 'name-exact']
      );
      mappings += result.rowCount ?? 0;
    }
  }
  await q('COMMIT');
} catch (error) {
  await q('ROLLBACK');
  throw error;
}

console.log('catalog entries matched:', matchedEntries, 'new mappings:', mappings);
await client.end();
