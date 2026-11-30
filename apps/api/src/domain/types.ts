/** 领域模型：仅描述演示版需要的字段，后续接入真实数据时在此扩展。 */

export type DrugType = 'OTC甲' | 'OTC乙' | 'Rx' | '中药' | '其他';

export type WarningLevel = 'danger' | 'warning' | 'info';

export type PopulationLevel = '禁用' | '慎用' | '遵医嘱' | '可用';

export interface Warning {
  level: WarningLevel;
  title: string;
  text: string;
}

export interface SpecialPopulation {
  group: string;
  level: PopulationLevel;
  text: string;
}

export interface LeafletSection {
  code: string;
  title: string;
  text: string;
}

export interface DrugSummary {
  approvalNo: string;
  genericName: string;
  tradeName: string;
  dosageForm: string;
  spec: string;
  manufacturer: string;
  drugType: DrugType;
  isOtc: boolean;
  l1Summary: string;
  tags: string[];
}

export interface DrugDetail extends DrugSummary {
  barcode: string;
  ingredients: string[];
  indications: string;
  usageDosage: string;
  adverseReactions: string;
  contraindications: string;
  precautions: string[];
  specialPopulations: SpecialPopulation[];
  warnings: Warning[];
  storage: string;
  shelfLife: string;
  source: { name: string; version: string; updatedAt: string };
  originalSections: LeafletSection[];
}

export interface InteractionRule {
  id: number;
  ingredientA: string;
  ingredientB: string;
  severity: 'contraindicated' | 'major' | 'moderate' | 'minor' | 'unknown';
  title: string;
  advice: string;
  source: string;
}

export interface SearchHit extends DrugSummary {
  score: number;
  matchedOn: string[];
}
export interface CatalogEntry {
  id: number;
  part: number;
  itemNo: number | null;
  nameCn: string;
  nameEn: string;
  functionName: string;
  dosage: string;
  remark: string;
  category: string;
}
