import type { FastifyInstance } from 'fastify';
import { HttpError, ok } from '../lib/http.ts';
import { allInteractions, findDrug } from '../domain/repository.ts';

interface CheckBody {
  approvalNos?: string[];
}

const SEVERITY_RANK: Record<string, number> = {
  contraindicated: 4,
  major: 3,
  moderate: 2,
  minor: 1,
  unknown: 0
};

export async function interactionRoutes(app: FastifyInstance): Promise<void> {
  app.post<{ Body: CheckBody }>('/interactions/check', async (request) => {
    const ids = Array.isArray(request.body?.approvalNos) ? request.body.approvalNos : [];
    const uniqueIds = Array.from(new Set(ids.map((id) => String(id).trim()).filter(Boolean)));

    if (uniqueIds.length < 2) {
      throw new HttpError(400, 'NEED_TWO_DRUGS', '请至少选择两种药品进行相互作用检查');
    }
    if (uniqueIds.length > 8) {
      throw new HttpError(400, 'TOO_MANY_DRUGS', '一次最多检查 8 种药品');
    }

    const drugs = uniqueIds.map((id) => {
      const drug = findDrug(id);
      if (!drug) throw new HttpError(404, 'DRUG_NOT_FOUND', '药品不存在：' + id);
      return drug;
    });

    const ingredientMap = new Map<string, string[]>();
    for (const drug of drugs) {
      for (const ingredient of drug.ingredients) {
        const list = ingredientMap.get(ingredient) ?? [];
        list.push(drug.genericName);
        ingredientMap.set(ingredient, list);
      }
    }

    const hits = [];
    for (const rule of allInteractions()) {
      const hasA = ingredientMap.has(rule.ingredientA);
      const hasB = ingredientMap.has(rule.ingredientB);
      if (!hasA || !hasB) continue;
      hits.push({
        severity: rule.severity,
        title: rule.title,
        advice: rule.advice,
        source: rule.source,
        ingredients: [rule.ingredientA, rule.ingredientB],
        drugs: [
          ...(ingredientMap.get(rule.ingredientA) ?? []),
          ...(ingredientMap.get(rule.ingredientB) ?? [])
        ]
      });
    }

    hits.sort((a, b) => (SEVERITY_RANK[b.severity] ?? 0) - (SEVERITY_RANK[a.severity] ?? 0));

    const level = hits.length === 0
      ? 'none'
      : hits.some((h) => h.severity === 'contraindicated')
        ? 'contraindicated'
        : hits.some((h) => h.severity === 'major')
          ? 'major'
          : hits.some((h) => h.severity === 'moderate')
            ? 'moderate'
            : hits.some((h) => h.severity === 'minor') ? 'minor' : 'unknown';

    return ok({
      level,
      checked: drugs.map((d) => ({ approvalNo: d.approvalNo, genericName: d.genericName, ingredients: d.ingredients })),
      hits,
      note: hits.length === 0
        ? '演示库未收录明确的相互作用，但这不代表绝对安全。真实用药请咨询医师或药师。'
        : '以上为演示数据，仅用于展示交互流程，不构成用药建议。'
    });
  });
}
