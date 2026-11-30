import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const envFile = path.join(repoRoot, '.env');
if (fs.existsSync(envFile)) {
  const loadEnvFile = (process as unknown as { loadEnvFile?: (file: string) => void }).loadEnvFile;
  if (typeof loadEnvFile === 'function') loadEnvFile(envFile);
}

const file = process.env.NMPA_FILE ?? path.join(repoRoot, 'data', 'nmpa', 'approvals.json');
if (!fs.existsSync(file)) {
  console.error('未找到 NMPA 数据文件：' + file);
  console.error('请按 data/nmpa/README.md 的格式准备文件，或用 NMPA_FILE 指定路径。');
  process.exit(1);
}

const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
const records = Array.isArray(payload) ? payload : payload.records ?? [];
const sourceName = payload.source ?? '国家药品监督管理局药品查询';

const client = new Client({
  connectionString: process.env.DATABASE_URL ?? 'postgres://drug:drug_dev_password@localhost:5432/drug_info'
});
await client.connect();
const q = (text: string, params: unknown[] = []) => client.query(text, params as never[]);

const existing = await q('SELECT id FROM data_source WHERE name = $1 LIMIT 1', [sourceName]);
let sourceId: number;
if (existing.rows.length) {
  sourceId = existing.rows[0].id;
} else {
  const inserted = await q(
    'INSERT INTO data_source (name, source_type, url, license_note) VALUES ($1, 1, $2, $3) RETURNING id',
    [sourceName, payload.url ?? 'https://www.nmpa.gov.cn/datasearch/', '官方公开数据（人工导出/授权导入）']
  );
  sourceId = inserted.rows[0].id;
}

await q('BEGIN');
try {
  for (const record of records) {
    await q(
      'INSERT INTO nmpa_drug (approval_no, drug_name, dosage_form, spec, manufacturer, approval_date, status, source_id, raw) ' +
      'VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ' +
      'ON CONFLICT (approval_no) DO UPDATE SET drug_name = EXCLUDED.drug_name, dosage_form = EXCLUDED.dosage_form, ' +
      'spec = EXCLUDED.spec, manufacturer = EXCLUDED.manufacturer, approval_date = EXCLUDED.approval_date, ' +
      'status = EXCLUDED.status, source_id = EXCLUDED.source_id, raw = EXCLUDED.raw, fetched_at = now()',
      [
        record.approvalNo,
        record.drugName,
        record.dosageForm ?? null,
        record.spec ?? null,
        record.manufacturer ?? null,
        record.approvalDate ?? null,
        record.status ?? null,
        sourceId,
        record.raw ?? null
      ]
    );
  }
  await q('COMMIT');
} catch (error) {
  await q('ROLLBACK');
  throw error;
}

const count = await q('SELECT count(*)::int AS n FROM nmpa_drug');
console.log('imported nmpa drugs:', JSON.stringify(count.rows[0]));
await client.end();
