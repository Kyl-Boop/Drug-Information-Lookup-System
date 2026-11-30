import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

const repoRoot = path.resolve(import.meta.dirname, '../../../..');
const envFile = path.join(repoRoot, '.env');

if (fs.existsSync(envFile)) {
  const loadEnvFile = (process as unknown as { loadEnvFile?: (file: string) => void }).loadEnvFile;
  if (typeof loadEnvFile === 'function') loadEnvFile(envFile);
}

const connectionString =
  process.env.DATABASE_URL ?? 'postgres://drug:drug_dev_password@localhost:5432/drug_info';

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
