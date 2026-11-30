import path from 'node:path';

const here = import.meta.dirname;

export const API_ROOT = path.resolve(here, '..');
export const REPO_ROOT = path.resolve(API_ROOT, '../..');

export const DB_FILE = process.env.DB_FILE ?? path.join(API_ROOT, 'data', 'app.db');
export const SEED_FILE = path.join(API_ROOT, 'data', 'drugs.seed.json');
export const SCHEMA_FILE = path.join(here, 'db', 'schema.sql');
export const H5_DIST = path.join(REPO_ROOT, 'apps', 'h5', 'dist');

export const PORT = Number(process.env.PORT ?? 8787);
export const HOST = process.env.HOST ?? '127.0.0.1';

export const DISCLAIMER =
  '本系统为演示版本，所有药品数据均为占位内容，不构成任何用药建议。' +
  '真实用药请以国家药监局核准的说明书为准，并咨询医师或药师。';
