import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const envFile = path.join(repoRoot, '.env');
if (fs.existsSync(envFile)) {
  const loadEnvFile = (process as unknown as { loadEnvFile?: (file: string) => void }).loadEnvFile;
  if (typeof loadEnvFile === 'function') loadEnvFile(envFile);
}

const connectionString =
  process.env.DATABASE_URL ?? 'postgres://drug:drug_dev_password@localhost:5432/drug_info';
const dataFile = path.join(repoRoot, 'data', 'catalog', 'essential-2026.json');
const payload = JSON.parse(fs.readFileSync(dataFile, 'utf8'));

const client = new Client({ connectionString });
await client.connect();
const q = (text: string, params: unknown[] = []) => client.query(text, params as never[]);

const sourceName = '国家基本药物目录（' + payload.year + '年版）';
const existing = await q('SELECT id FROM data_source WHERE name = $1 LIMIT 1', [sourceName]);
let sourceId: number;
if (existing.rows.length) {
  sourceId = existing.rows[0].id;
} else {
  const inserted = await q(
    'INSERT INTO data_source (name, source_type, url, license_note) VALUES ($1, 1, $2, $3) RETURNING id',
    [sourceName, payload.source_url, '官方公开文件，国卫药政发〔2026〕17号']
  );
  sourceId = inserted.rows[0].id;
}

const PART: Record<string, number> = { chemical: 1, patent: 2 };

await q('BEGIN');
try {
  await q('DELETE FROM catalog_entry WHERE catalog_type = 1 AND catalog_year = $1', [payload.year]);

  for (const entry of payload.entries) {
    await q(
      'INSERT INTO catalog_entry (catalog_type, catalog_year, part, item_no, name_cn, name_en, function_name, dosage_text, remark, category_path, source_id) ' +
      'VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
      [
        payload.year,
        PART[entry.part],
        entry.item_no,
        entry.name_cn,
        entry.name_en || null,
        entry.function || null,
        entry.dosage || null,
        entry.remark || null,
        entry.category || null,
        sourceId
      ]
    );
  }

  await q(
    'INSERT INTO catalog_entry (catalog_type, catalog_year, part, item_no, name_cn, remark, category_path, source_id) ' +
    'VALUES (1, $1, 3, 0, $2, $3, $4, $5)',
    [
      payload.year,
      '中药饮片',
      '符合已颁布国家标准的中药饮片为国家基本药物，国家另有规定的除外。',
      '第三部分 中药饮片',
      sourceId
    ]
  );

  await q('COMMIT');
} catch (error) {
  await q('ROLLBACK');
  throw error;
}

const counts = await q(
  'SELECT part, count(*)::int AS n FROM catalog_entry WHERE catalog_type = 1 AND catalog_year = $1 GROUP BY part ORDER BY part',
  [payload.year]
);
console.log('imported catalog ' + payload.year + ':', JSON.stringify(counts.rows));
await client.end();
