import { getPool } from '../db/pg.ts';
import type {
  CatalogEntry, DrugDetail, DrugSummary, DrugType, InteractionRule, LeafletSection,
  SpecialPopulation, Warning
} from '../domain/types.ts';

interface DrugRow {
  approval_no: string;
  generic_name: string;
  trade_name: string;
  dosage_form: string;
  spec: string;
  manufacturer: string;
  drug_type: string;
  is_otc: boolean;
  barcode: string;
  l1_summary: string;
  indications: string;
  usage_dosage: string;
  adverse_reactions: string;
  contraindications: string;
  precautions: unknown;
  special_populations: unknown;
  warnings: unknown;
  ingredients: unknown;
  original_sections: unknown;
  keywords: unknown;
  storage: string;
  shelf_life: string;
  source_name: string;
  source_version: string;
  source_updated_at: string;
  popularity: number;
  status: string;
}

interface AliasRow {
  approval_no: string;
  alias: string;
  alias_type: number;
  pinyin: string;
  initials: string;
}

export interface DrugRecord extends DrugDetail {
  keywords: string[];
  popularity: number;
  aliases: { approval_no: string; alias: string; kind: string; pinyin: string; initials: string }[];
}

function toArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function toDrugType(raw: string): DrugType {
  if (raw === 'OTC甲' || raw === 'OTC乙' || raw === 'Rx' || raw === '中药') return raw;
  return '其他';
}

function buildTags(d: { drugType: DrugType; isOtc: boolean; dosageForm: string }): string[] {
  const tags: string[] = [d.drugType];
  tags.push(d.isOtc ? '非处方药' : '处方药');
  if (d.dosageForm) tags.push(d.dosageForm);
  return tags;
}

function mapRow(row: DrugRow, aliases: DrugRecord['aliases']): DrugRecord {
  const drugType = toDrugType(row.drug_type);
  const detail: DrugRecord = {
    approvalNo: row.approval_no,
    genericName: row.generic_name,
    tradeName: row.trade_name,
    dosageForm: row.dosage_form,
    spec: row.spec,
    manufacturer: row.manufacturer,
    drugType,
    isOtc: Boolean(row.is_otc),
    l1Summary: row.l1_summary,
    tags: [],
    barcode: row.barcode,
    ingredients: toArray<string>(row.ingredients),
    indications: row.indications,
    usageDosage: row.usage_dosage,
    adverseReactions: row.adverse_reactions,
    contraindications: row.contraindications,
    precautions: toArray<string>(row.precautions),
    specialPopulations: toArray<SpecialPopulation>(row.special_populations),
    warnings: toArray<Warning>(row.warnings),
    storage: row.storage,
    shelfLife: row.shelf_life,
    source: {
      name: row.source_name,
      version: row.source_version,
      updatedAt: row.source_updated_at
    },
    originalSections: toArray<LeafletSection>(row.original_sections),
    keywords: toArray<string>(row.keywords),
    popularity: Number(row.popularity ?? 0),
    aliases
  };
  detail.tags = buildTags(detail);
  return detail;
}

const ALIAS_KIND: Record<number, string> = {
  1: 'generic',
  2: 'trade',
  3: 'colloquial',
  4: 'english',
  5: 'misspelling',
  6: 'keyword'
};

const SEVERITY: Record<number, InteractionRule['severity']> = {
  1: 'contraindicated',
  2: 'major',
  3: 'moderate',
  4: 'minor',
  9: 'unknown'
};

let cache: DrugRecord[] | null = null;
let interactionCache: InteractionRule[] | null = null;
let catalogCache: CatalogEntry[] | null = null;

async function loadDrugs(): Promise<DrugRecord[]> {
  const pool = getPool();
  const [drugResult, aliasResult] = await Promise.all([
    pool.query('SELECT * FROM drugs ORDER BY popularity DESC'),
    pool.query(
      'SELECT dp.approval_no, a.alias, a.alias_type, a.pinyin, a.initials ' +
      'FROM drug_alias a JOIN drug_product dp ON dp.id = a.drug_id ORDER BY a.id'
    )
  ]);

  const byApproval = new Map<string, DrugRecord['aliases']>();
  for (const alias of aliasResult.rows as AliasRow[]) {
    const list = byApproval.get(alias.approval_no) ?? [];
    list.push({
      approval_no: alias.approval_no,
      alias: alias.alias,
      kind: ALIAS_KIND[Number(alias.alias_type)] ?? 'generic',
      pinyin: alias.pinyin,
      initials: alias.initials
    });
    byApproval.set(alias.approval_no, list);
  }

  return (drugResult.rows as DrugRow[]).map((row) => mapRow(row, byApproval.get(row.approval_no) ?? []));
}

async function loadInteractions(): Promise<InteractionRule[]> {
  const pool = getPool();
  const result = await pool.query(
    'SELECT i.id, ia.inn_cn AS ingredient_a, ib.inn_cn AS ingredient_b, ' +
    'i.severity, i.title, i.management, COALESCE(ds.name, \'\') AS source ' +
    'FROM interaction i ' +
    'JOIN ingredient ia ON ia.id = i.ingredient_a_id ' +
    'JOIN ingredient ib ON ib.id = i.ingredient_b_id ' +
    'LEFT JOIN data_source ds ON ds.id = i.source_id ' +
    'WHERE i.subject_type = 1 AND i.review_status = 2 ORDER BY i.id'
  );

  return result.rows.map((row) => ({
    id: Number(row.id),
    ingredientA: row.ingredient_a,
    ingredientB: row.ingredient_b,
    severity: SEVERITY[Number(row.severity)] ?? 'unknown',
    title: row.title ?? '相互作用',
    advice: row.management ?? '',
    source: row.source ?? ''
  }));
}

async function loadCatalog(): Promise<CatalogEntry[]> {
  const pool = getPool();
  const result = await pool.query(
    'SELECT id, part, item_no, name_cn, name_en, function_name, dosage_text, remark, category_path ' +
    'FROM catalog_entry WHERE catalog_type = 1 AND catalog_year = 2026 ' +
    'ORDER BY part, item_no NULLS LAST'
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    part: Number(row.part),
    itemNo: row.item_no === null ? null : Number(row.item_no),
    nameCn: row.name_cn ?? '',
    nameEn: row.name_en ?? '',
    functionName: row.function_name ?? '',
    dosage: row.dosage_text ?? '',
    remark: row.remark ?? '',
    category: row.category_path ?? ''
  }));
}

export async function initRepository(): Promise<void> {
  const [drugs, interactions, catalog] = await Promise.all([loadDrugs(), loadInteractions(), loadCatalog()]);
  cache = drugs;
  interactionCache = interactions;
  catalogCache = catalog;
}

export function allCatalog(): CatalogEntry[] {
  if (!catalogCache) throw new Error('repository 尚未初始化');
  return catalogCache;
}

export function invalidateCache(): void {
  cache = null;
  interactionCache = null;
  catalogCache = null;
}

export function allDrugs(): DrugRecord[] {
  if (!cache) throw new Error('repository 尚未初始化');
  return cache;
}

export function findDrug(approvalNo: string): DrugRecord | null {
  const key = approvalNo.trim().toLowerCase();
  return allDrugs().find((d) => d.approvalNo.toLowerCase() === key) ?? null;
}

export function findDrugByBarcode(barcode: string): DrugRecord | null {
  const key = barcode.trim();
  return allDrugs().find((d) => d.barcode === key) ?? null;
}

export function toSummary(d: DrugRecord): DrugSummary {
  return {
    approvalNo: d.approvalNo,
    genericName: d.genericName,
    tradeName: d.tradeName,
    dosageForm: d.dosageForm,
    spec: d.spec,
    manufacturer: d.manufacturer,
    drugType: d.drugType,
    isOtc: d.isOtc,
    l1Summary: d.l1Summary,
    tags: d.tags
  };
}

export function toDetail(d: DrugRecord): DrugDetail {
  const { keywords: _k, popularity: _p, aliases: _a, ...detail } = d;
  return detail;
}

export function allInteractions(): InteractionRule[] {
  if (!interactionCache) throw new Error('repository 尚未初始化');
  return interactionCache;
}