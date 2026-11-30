import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Client } from 'pg';
import { pinyin } from 'pinyin-pro';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const envFile = path.join(repoRoot, '.env');
if (fs.existsSync(envFile)) {
  const loadEnvFile = (process as unknown as { loadEnvFile?: (file: string) => void }).loadEnvFile;
  if (typeof loadEnvFile === 'function') loadEnvFile(envFile);
}

const connectionString =
  process.env.DATABASE_URL ?? 'postgres://drug:drug_dev_password@localhost:5432/drug_info';
const drugs = JSON.parse(fs.readFileSync(path.join(repoRoot, 'apps/api/data/drugs.seed.json'), 'utf8'));
const interactionSeed = JSON.parse(
  fs.readFileSync(path.join(repoRoot, 'apps/api/data/interactions.seed.json'), 'utf8')
);

const client = new Client({ connectionString });
await client.connect();

const q = (text: string, params: unknown[] = []) => client.query(text, params as never[]);

function py(text: string, first = false): string {
  if (!text) return '';
  try {
    return pinyin(text, {
      toneType: 'none',
      type: 'array',
      pattern: first ? 'first' : 'pinyin',
      nonZh: 'consecutive'
    })
      .join('')
      .toLowerCase()
      .replace(/\s+/g, '');
  } catch {
    return '';
  }
}

const SECTION_MAP: Record<string, string> = {
  ingredients: 'ingredients',
  indications: 'indications',
  usage: 'dosage',
  adverse: 'adverse_reactions',
  contraindication: 'contraindications',
  precaution: 'precautions',
  population: 'population',
  interaction: 'interactions',
  storage: 'storage',
  shelfLife: 'shelf_life'
};

const POPULATION_MAP: Record<string, number> = {
  '孕妇及哺乳期妇女': 1,
  '哺乳期妇女': 2,
  '儿童': 3,
  '婴幼儿': 4,
  '老年人': 5,
  '肝功能不全': 6,
  '肾功能不全': 7,
  'G6PD缺乏症': 8,
  '过敏体质': 9,
  '驾驶员及机械操作者': 10
};

const LEVEL_MAP: Record<string, number> = { '禁用': 1, '慎用': 2, '遵医嘱': 3, '可用': 4 };
const WARNING_MAP: Record<string, number> = { danger: 1, warning: 2, info: 3 };
const SEVERITY_MAP: Record<string, number> = { contraindicated: 1, major: 2, moderate: 3, minor: 4 };

async function ensureSource(name: string): Promise<number> {
  const found = await q('SELECT id FROM data_source WHERE name = $1 LIMIT 1', [name]);
  if (found.rows.length) return found.rows[0].id;
  const inserted = await q(
    'INSERT INTO data_source (name, source_type, license_note) VALUES ($1, 3, $2) RETURNING id',
    [name, '演示数据，仅用于开发与验收']
  );
  return inserted.rows[0].id;
}

async function ensureManufacturer(name: string): Promise<number> {
  const found = await q('SELECT id FROM manufacturer WHERE name = $1 LIMIT 1', [name]);
  if (found.rows.length) return found.rows[0].id;
  const inserted = await q('INSERT INTO manufacturer (name) VALUES ($1) RETURNING id', [name]);
  return inserted.rows[0].id;
}

async function ensureIngredient(name: string): Promise<number> {
  const found = await q('SELECT id FROM ingredient WHERE lower(inn_cn) = lower($1) LIMIT 1', [name]);
  if (found.rows.length) return found.rows[0].id;
  const inserted = await q('INSERT INTO ingredient (inn_cn) VALUES ($1) RETURNING id', [name]);
  return inserted.rows[0].id;
}

async function ensureDosageForm(name: string): Promise<number> {
  const found = await q('SELECT id FROM dosage_form WHERE name = $1 LIMIT 1', [name]);
  if (!found.rows.length) throw new Error('未知剂型：' + name);
  return found.rows[0].id;
}

const sourceName = drugs[0]?.source?.name ?? '演示数据集';
const sourceVersion = drugs[0]?.source?.version ?? 'v0.1-demo';

await q('BEGIN');
try {
  const sourceId = await ensureSource(sourceName);

  await q('DELETE FROM interaction WHERE source_id = $1', [sourceId]);
  await q("DELETE FROM drug_product WHERE approval_no LIKE 'DEMO-%'");
  await q('DELETE FROM drug_generic WHERE id NOT IN (SELECT generic_id FROM drug_product)');

  for (const d of drugs) {
    const formId = await ensureDosageForm(d.dosageForm);
    const manufacturerId = await ensureManufacturer(d.manufacturer);

    const signature = crypto
      .createHash('sha1')
      .update([...d.ingredients].sort().join('|'))
      .digest('hex');

    const existingGeneric = await q(
      'SELECT id FROM drug_generic WHERE generic_name = $1 AND dosage_form_id IS NOT DISTINCT FROM $2 LIMIT 1',
      [d.genericName, formId]
    );

    let genericId: number;
    if (existingGeneric.rows.length) {
      genericId = existingGeneric.rows[0].id;
      await q('UPDATE drug_generic SET ingredient_signature = $1 WHERE id = $2', [signature, genericId]);
    } else {
      const insertedGeneric = await q(
        'INSERT INTO drug_generic (generic_name, dosage_form_id, ingredient_signature, is_compound) VALUES ($1, $2, $3, $4) RETURNING id',
        [d.genericName, formId, signature, d.ingredients.length > 1]
      );
      genericId = insertedGeneric.rows[0].id;
    }

    const rxType = d.drugType === 'OTC甲' ? 2 : d.drugType === 'OTC乙' ? 3 : 1;
    const product = await q(
      'INSERT INTO drug_product (approval_no, generic_id, trade_name, dosage_form_id, spec, manufacturer_id, drug_class, rx_type, popularity, status, source_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,1,$10) RETURNING id',
      [
        d.approvalNo, genericId, d.tradeName, formId, d.spec, manufacturerId,
        d.drugClass ?? 1, rxType, d.popularity ?? 0, sourceId
      ]
    );
    const drugId: number = product.rows[0].id;

    for (const name of d.ingredients) {
      const ingredientId = await ensureIngredient(name);
      await q(
        'INSERT INTO drug_generic_ingredient (generic_id, ingredient_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [genericId, ingredientId]
      );
    }

    const aliases = [
      { text: d.genericName, type: 1 },
      { text: d.tradeName, type: 2 },
      ...(d.keywords ?? []).map((keyword: string) => ({ text: keyword, type: 6 }))
    ];
    for (const alias of aliases) {
      if (!alias.text) continue;
      await q(
        'INSERT INTO drug_alias (drug_id, alias, alias_type, pinyin, initials) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
        [drugId, alias.text, alias.type, py(alias.text), py(alias.text, true)]
      );
    }

    if (d.barcode) {
      await q(
        'INSERT INTO drug_package (drug_id, package_spec, barcode, is_current, source_id) VALUES ($1,$2,$3,true,$4)',
        [drugId, d.spec, d.barcode, sourceId]
      );
    }

    const checksum = crypto.createHash('sha256').update(JSON.stringify(d.sections)).digest('hex');
    const leaflet = await q(
      'INSERT INTO leaflet (drug_id, version_no, source_id, checksum, status, effective_from, summary_text, summary_status) VALUES ($1,$2,$3,$4,3,$5,$6,2) RETURNING id',
      [drugId, sourceVersion, sourceId, checksum, '2026-11-01', d.l1Summary]
    );
    const leafletId: number = leaflet.rows[0].id;

    const sections = d.sections ?? [];
    for (let index = 0; index < sections.length; index += 1) {
      const section = sections[index];
      const code = SECTION_MAP[section.code] ?? section.code;
      const text = section.code === 'precaution' ? (d.precautions ?? []).join('\n') : section.text;
      await q(
        'INSERT INTO leaflet_section (leaflet_id, section_code, title, raw_text, plain_status, sort_no) VALUES ($1,$2,$3,$4,0,$5)',
        [leafletId, code, section.title, text, index * 10]
      );
    }

    for (const population of d.populations ?? []) {
      await q(
        'INSERT INTO population_advice (drug_id, population, level, text, review_status) VALUES ($1,$2,$3,$4,2) ON CONFLICT (drug_id, population) DO UPDATE SET level = EXCLUDED.level, text = EXCLUDED.text',
        [drugId, POPULATION_MAP[population.group] ?? 9, LEVEL_MAP[population.level] ?? 3, population.text]
      );
    }

    const warnings = d.warnings ?? [];
    for (let index = 0; index < warnings.length; index += 1) {
      const warning = warnings[index];
      await q(
        'INSERT INTO warning (drug_id, warning_type, level, title, text, review_status, sort_no) VALUES ($1,2,$2,$3,$4,2,$5)',
        [drugId, WARNING_MAP[warning.level] ?? 2, warning.title, warning.text, index * 10]
      );
    }
  }

  for (const item of interactionSeed) {
    const a = await q('SELECT id FROM ingredient WHERE lower(inn_cn) = lower($1) LIMIT 1', [item.ingredientA]);
    const b = await q('SELECT id FROM ingredient WHERE lower(inn_cn) = lower($1) LIMIT 1', [item.ingredientB]);
    if (!a.rows.length || !b.rows.length) continue;
    await q(
      'INSERT INTO interaction (subject_type, ingredient_a_id, ingredient_b_id, severity, title, management, evidence_level, source_id, review_status) VALUES (1,$1,$2,$3,$4,$5,1,$6,2) ON CONFLICT DO NOTHING',
      [a.rows[0].id, b.rows[0].id, SEVERITY_MAP[item.severity] ?? 3, item.title, item.advice, sourceId]
    );
  }

  await q('COMMIT');
} catch (error) {
  await q('ROLLBACK');
  throw error;
}

const counts = await q(
  "SELECT (SELECT count(*) FROM drug_product WHERE approval_no LIKE 'DEMO-%') AS drugs," +
  " (SELECT count(*) FROM leaflet) AS leaflets," +
  " (SELECT count(*) FROM leaflet_section) AS sections," +
  " (SELECT count(*) FROM drug_alias) AS aliases," +
  " (SELECT count(*) FROM interaction) AS interactions"
);
console.log('imported:', JSON.stringify(counts.rows[0]));

await client.end();
