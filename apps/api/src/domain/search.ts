import { allDrugs, toSummary, type DrugRecord } from './repository.ts';
import type { SearchHit } from './types.ts';

export type SearchType = 'all' | 'otc' | 'rx';

export interface SearchOptions {
  limit?: number;
  type?: SearchType;
}

export interface SearchResult {
  total: number;
  items: SearchHit[];
  normalizedQuery: string;
}

const FULL_WIDTH = /[\uFF01-\uFF5E]/g;

export function normalize(input: string): string {
  return (input ?? '')
    .replace(FULL_WIDTH, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

interface TermScore {
  score: number;
  matched: string[];
}

function scoreTerm(term: string, drug: DrugRecord): TermScore {
  let best = 0;
  let label = '';

  const consider = (value: string, points: number, name: string) => {
    if (points > best) {
      best = points;
      label = name;
    }
  };

  const generic = drug.genericName.toLowerCase();
  const trade = drug.tradeName.toLowerCase();
  const aliases = drug.aliases.map((a) => a);

  if (generic === term) consider(generic, 100, '通用名');
  else if (trade === term) consider(trade, 95, '商品名');
  else if (generic.startsWith(term)) consider(generic, 84, '通用名');
  else if (trade.startsWith(term)) consider(trade, 78, '商品名');
  else if (generic.includes(term)) consider(generic, 66, '通用名');
  else if (trade.includes(term)) consider(trade, 60, '商品名');

  for (const alias of aliases) {
    const value = alias.alias.toLowerCase();
    if (value === term) consider(value, alias.kind === 'keyword' ? 70 : 92, alias.kind === 'keyword' ? '关键词' : '别名');
    else if (value.startsWith(term)) consider(value, 58, '别名');
    else if (value.includes(term)) consider(value, 52, '别名');

    if (alias.pinyin && alias.pinyin === term) consider(alias.pinyin, 72, '拼音');
    else if (alias.pinyin && alias.pinyin.startsWith(term)) consider(alias.pinyin, 62, '拼音');
    if (alias.initials && alias.initials === term) consider(alias.initials, 68, '首字母');
    else if (alias.initials && alias.initials.startsWith(term)) consider(alias.initials, 56, '首字母');
  }

  if (term.length >= 2) {
    const keywords = drug.keywords.join(' ').toLowerCase();
    if (keywords.includes(term)) consider(keywords, 44, '适应症');
    if (drug.indications.toLowerCase().includes(term)) consider(drug.indications, 38, '适应症');
    if (drug.l1Summary.toLowerCase().includes(term)) consider(drug.l1Summary, 26, '功效');
    if (drug.manufacturer.toLowerCase().includes(term)) consider(drug.manufacturer, 20, '生产企业');
  }

  return { score: best, matched: best > 0 ? [label] : [] };
}

function matchesType(drug: DrugRecord, type: SearchType): boolean {
  if (type === 'otc') return drug.isOtc;
  if (type === 'rx') return !drug.isOtc;
  return true;
}

export function searchDrugs(rawQuery: string, options: SearchOptions = {}): SearchResult {
  const query = normalize(rawQuery);
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 50);
  const type = options.type ?? 'all';

  if (!query) return { total: 0, items: [], normalizedQuery: '' };

  const terms = query.split(' ').filter(Boolean);
  const scored: SearchHit[] = [];

  for (const drug of allDrugs()) {
    if (!matchesType(drug, type)) continue;

    let total = 0;
    const matched = new Set<string>();
    let allMatched = true;

    for (const term of terms) {
      const result = scoreTerm(term, drug);
      if (result.score === 0) {
        allMatched = false;
        break;
      }
      total += result.score;
      for (const m of result.matched) matched.add(m);
    }

    if (!allMatched) continue;

    scored.push({
      ...toSummary(drug),
      score: Math.round((total + drug.popularity / 1000) * 100) / 100,
      matchedOn: Array.from(matched)
    });
  }

  scored.sort((a, b) => b.score - a.score || a.genericName.localeCompare(b.genericName, 'zh-CN'));

  return { total: scored.length, items: scored.slice(0, limit), normalizedQuery: query };
}
