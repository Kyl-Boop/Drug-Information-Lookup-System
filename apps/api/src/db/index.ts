import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pinyin } from 'pinyin-pro';
import { DB_FILE, SCHEMA_FILE, SEED_FILE } from '../config.ts';

export type Db = DatabaseSync;

interface SeedPopulation { group: string; level: string; text: string }
interface SeedWarning { level: string; title: string; text: string }
interface SeedSection { code: string; title: string; text: string }
interface SeedDrug {
  approvalNo: string;
  genericName: string;
  tradeName: string;
  dosageForm: string;
  spec: string;
  manufacturer: string;
  drugType: string;
  isOtc: boolean;
  barcode: string;
  popularity: number;
  l1Summary: string;
  indications: string;
  usageDosage: string;
  adverseReactions: string;
  contraindications: string;
  precautions: string[];
  keywords: string[];
  ingredients: string[];
  storage: string;
  shelfLife: string;
  warnings: SeedWarning[];
  populations: SeedPopulation[];
  sections: SeedSection[];
  source: { name: string; version: string; updatedAt: string };
}

interface SeedInteraction {
  ingredientA: string;
  ingredientB: string;
  severity: string;
  title: string;
  advice: string;
  source: string;
}

let instance: Db | null = null;

function toPinyin(text: string, initialsOnly: boolean): string {
  if (!text) return '';
  try {
    const parts = pinyin(text, {
      toneType: 'none',
      type: 'array',
      pattern: initialsOnly ? 'first' : 'pinyin',
      nonZh: 'consecutive'
    });
    return parts.join('').toLowerCase().replace(/\s+/g, '');
  } catch {
    return '';
  }
}

function insertAlias(db: Db, approvalNo: string, alias: string, kind: string): void {
  const value = alias.trim();
  if (!value) return;
  db.prepare(
    'INSERT INTO drug_aliases (approval_no, alias, kind, pinyin, initials) VALUES (?, ?, ?, ?, ?)'
  ).run(approvalNo, value.toLowerCase(), kind, toPinyin(value, false), toPinyin(value, true));
}

export function seed(db: Db, force = false): { drugs: number; aliases: number } {
  if (!force) {
    const row = db.prepare('SELECT COUNT(*) AS c FROM drugs').get() as { c: number };
    if (Number(row.c) > 0) return { drugs: 0, aliases: 0 };
  }

  const drugs = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')) as SeedDrug[];
  const interactionsFile = path.join(path.dirname(SEED_FILE), 'interactions.seed.json');
  const interactions = fs.existsSync(interactionsFile)
    ? (JSON.parse(fs.readFileSync(interactionsFile, 'utf8')) as SeedInteraction[])
    : [];

  const insertDrug = db.prepare([
    'INSERT INTO drugs (approval_no, generic_name, trade_name, dosage_form, spec, manufacturer, drug_type, is_otc,',
    ' barcode, l1_summary, indications, usage_dosage, adverse_reactions, contraindications, precautions,',
    ' special_populations, warnings, ingredients, original_sections, keywords, storage, shelf_life,',
    ' source_name, source_version, source_updated_at, popularity, status)',
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ].join(' '));

  let aliasCount = 0;
  db.exec('BEGIN');
  try {
    for (const d of drugs) {
      insertDrug.run(
        d.approvalNo, d.genericName, d.tradeName, d.dosageForm, d.spec, d.manufacturer, d.drugType,
        d.isOtc ? 1 : 0, d.barcode, d.l1Summary, d.indications, d.usageDosage, d.adverseReactions,
        d.contraindications, JSON.stringify(d.precautions ?? []), JSON.stringify(d.populations ?? []),
        JSON.stringify(d.warnings ?? []), JSON.stringify(d.ingredients ?? []),
        JSON.stringify(d.sections ?? []), JSON.stringify(d.keywords ?? []), d.storage, d.shelfLife,
        d.source?.name ?? '', d.source?.version ?? '', d.source?.updatedAt ?? '', d.popularity ?? 0, 'active'
      );
      const names = new Set<string>([d.genericName, d.tradeName, ...(d.keywords ?? [])]);
      for (const name of names) {
        insertAlias(db, d.approvalNo, name, name === d.genericName ? 'generic' : name === d.tradeName ? 'trade' : 'keyword');
        aliasCount += 1;
      }
    }

    const insertInteraction = db.prepare(
      'INSERT INTO interactions (ingredient_a, ingredient_b, severity, title, advice, source) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const it of interactions) {
      insertInteraction.run(it.ingredientA, it.ingredientB, it.severity, it.title, it.advice, it.source);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { drugs: drugs.length, aliases: aliasCount };
}

export function getDb(): Db {
  if (instance) return instance;
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const db = new DatabaseSync(DB_FILE);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(fs.readFileSync(SCHEMA_FILE, 'utf8'));
  seed(db);
  instance = db;
  return db;
}

export function resetDb(): { drugs: number; aliases: number } {
  if (instance) {
    instance.close();
    instance = null;
  }
  for (const suffix of ['', '-wal', '-shm']) {
    const file = DB_FILE + suffix;
    if (fs.existsSync(file)) fs.rmSync(file);
  }
  const db = new DatabaseSync(DB_FILE);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(fs.readFileSync(SCHEMA_FILE, 'utf8'));
  instance = db;
  return seed(db, true);
}
