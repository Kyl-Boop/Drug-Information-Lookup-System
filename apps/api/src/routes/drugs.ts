import type { FastifyInstance } from 'fastify';
import { HttpError, ok } from '../lib/http.ts';
import { allDrugs, findDrug, findDrugByBarcode, toDetail, toSummary } from '../domain/repository.ts';
import { searchDrugs, type SearchType } from '../domain/search.ts';

interface SearchQuery {
  q?: string;
  limit?: string;
  type?: string;
}

interface ApprovalParams {
  approvalNo: string;
}

interface BarcodeParams {
  code: string;
}

function parseType(raw?: string): SearchType {
  return raw === 'otc' || raw === 'rx' ? raw : 'all';
}

export async function drugRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Querystring: SearchQuery }>('/drugs/search', async (request) => {
    const q = (request.query.q ?? '').trim();
    if (!q) return ok({ total: 0, items: [], normalizedQuery: '' }, { query: '' });

    const limit = Number(request.query.limit ?? 20);
    const result = searchDrugs(q, {
      limit: Number.isFinite(limit) ? limit : 20,
      type: parseType(request.query.type)
    });

    return ok(result, { query: q });
  });

  app.get<{ Querystring: { q?: string } }>('/drugs/suggest', async (request) => {
    const q = (request.query.q ?? '').trim();
    if (q.length < 1) return ok({ items: [] });
    const result = searchDrugs(q, { limit: 6 });
    return ok({ items: result.items.map((item) => ({ approvalNo: item.approvalNo, genericName: item.genericName })) });
  });

  app.get<{ Params: BarcodeParams }>('/drugs/by-barcode/:code', async (request) => {
    const code = request.params.code.trim();
    if (!/^[0-9A-Za-z-]{4,32}$/.test(code)) {
      throw new HttpError(400, 'INVALID_BARCODE', '条码格式不正确');
    }
    const drug = findDrugByBarcode(code);
    if (!drug) {
      throw new HttpError(404, 'BARCODE_NOT_FOUND', '未收录该条码对应的药品');
    }
    return ok(toDetail(drug));
  });

  app.get<{ Params: ApprovalParams }>('/drugs/:approvalNo', async (request) => {
    const drug = findDrug(request.params.approvalNo);
    if (!drug) {
      throw new HttpError(404, 'DRUG_NOT_FOUND', '未找到该药品');
    }
    return ok(toDetail(drug));
  });

  app.get('/drugs', async () => {
    const items = allDrugs().map((drug) => ({ ...toSummary(drug), barcode: drug.barcode }));
    return ok({ total: items.length, items });
  });
}
