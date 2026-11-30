export interface ApiEnvelope<T> {
  code: number;
  data: T;
  meta: {
    demo: boolean;
    disclaimer: string;
    serverTime: string;
    [key: string]: unknown;
  };
}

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

export interface DrugListEntry extends DrugSummary {
  barcode: string;
}

export interface SearchHit extends DrugSummary {
  score: number;
  matchedOn: string[];
}

export interface SearchResult {
  total: number;
  items: SearchHit[];
  normalizedQuery: string;
}

export interface InteractionHit {
  severity: 'contraindicated' | 'major' | 'moderate';
  title: string;
  advice: string;
  source: string;
  ingredients: string[];
  drugs: string[];
}

export interface InteractionResult {
  level: 'contraindicated' | 'major' | 'moderate' | 'none';
  checked: { approvalNo: string; genericName: string; ingredients: string[] }[];
  hits: InteractionHit[];
  note: string;
}

export interface Meta {
  demoMode: boolean;
  version: string;
  dataPolicy: string;
  hotKeywords: string[];
  stats: { drugs: number; interactions: number };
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

export interface CatalogEdition {
  year: number;
  name: string;
  documentNo: string;
  effectiveDate: string;
  sourceUrl: string;
}

export interface CatalogResult {
  total: number;
  page: number;
  size: number;
  hasMore: boolean;
  stats: { all: number; chemical: number; patent: number; pieces: number };
  edition: CatalogEdition;
  items: CatalogEntry[];
}
