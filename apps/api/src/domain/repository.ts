import { getDb } from '../db/index.ts';
import type {
  DrugDetail, DrugSummary, DrugType, InteractionRule, LeafletSection,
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
  is_otc: number;
  barcode: string;
  l1_summary: string;
  indications: string;
  usage_dosage: string;
  adverse_reactions: string;
  contraindications: string;
  precautions: string;
  special_populations: string;
  warnings: string;
  ingredients: string;
  original_sections: string;
  keywords: string;
  storage: string;
  shelf_life: string;
  source_name: string;
  source_version: string;
  source_updated_at: string;
  popularity: number;
}

interface AliasRow {
  approval_no: string;
  alias: string;
  kind: string;
  pinyin: string;
  initials: string;
}

export interface DrugRecord extends DrugDetail {
  keywords: string[];
  popularity: number;
  aliases: AliasRow[];
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    const value = JSON.parse(raw);
    return (value ?? fallback) as T;
  } catch {
    return fallback;
  }
}

function toDrugType(raw: string): DrugType {
  if (raw === 'OTC甲' || raw === 'OTC乙' || raw === 'Rx' || raw === '中药') return raw;
  return '其他';
}

function mapRow(row: DrugRow, aliases: AliasRow[]): DrugRecord {
  const detail: DrugRecord = {
    approvalNo: row.approval_no,
    genericName: row.generic_name,
    tradeName: row.trade_name,
    dosageForm: row.dosage_form,
    spec: row.spec,
    manufacturer: row.manufacturer,
    drugType: toDrugType(row.drug_type),
    isOtc: Number(row.is_otc) === 1,
    l1Summary: row.l1_summary,
    tags: [],
    barcode: row.barcode,
    ingredients: parseJson<string[]>(row.ingredients, []),
    indications: row.indications,
    usageDosage: row.usage_dosage,
    adverseReactions: row.adverse_reactions,
    contraindications: row.contraindications,
    precautions: parseJson<string[]>(row.precautions, []),
    specialPopulations: parseJson<SpecialPopulation[]>(row.special_populations, []),
    warnings: parseJson<Warning[]>(row.warnings, []),
    storage: row.storage,
    shelfLife: row.shelf_life,
    source: { name: row.source_name, version: row.source_version, updatedAt: row.source_updated_at },
    originalSections: parseJson<LeafletSection[]>(row.original_sections, []),
    keywords: parseJson<string[]>(row.keywords, []),
    popularity: Number(row.popularity),
    aliases
  };
  detail.tags = buildTags(detail);
  return detail;
}

function buildTags(d: DrugRecord): string[] {
  const tags: string[] = [d.drugType];
  if (d.isOtc) tags.push('非处方药');
  else tags.push('处方药');
  if (d.dosageForm) tags.push(d.dosageForm);
  return tags;
}

let cache: DrugRecord[] | null = null;

export function allDrugs(): DrugRecord[] {
  if (cache) return cache;
  const db = getDb();
  const rows = db.prepare("SELECT * FROM drugs WHERE status = 'active' ORDER BY popularity DESC").all() as unknown as DrugRow[];
  const aliasRows = db.prepare('SELECT * FROM drug_aliases').all() as unknown as AliasRow[];
  const byApproval = new Map<string, AliasRow[]>();
  for (const a of aliasRows) {
    const list = byApproval.get(a.approval_no) ?? [];
    list.push(a);
    byApproval.set(a.approval_no, list);
  }
  cache = rows.map((row) => mapRow(row, byApproval.get(row.approval_no) ?? []));
  return cache;
}

export function invalidateCache(): void {
  cache = null;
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
  const db = getDb();
  const rows = db.prepare('SELECT * FROM interactions ORDER BY id').all() as unknown as {
    id: number; ingredient_a: string; ingredient_b: string; severity: string; title: string; advice: string; source: string;
  }[];
  return rows.map((r) => ({
    id: Number(r.id),
    ingredientA: r.ingredient_a,
    ingredientB: r.ingredient_b,
    severity: r.severity as InteractionRule['severity'],
    title: r.title,
    advice: r.advice,
    source: r.source
  }));
}
