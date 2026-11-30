import type { FastifyInstance } from 'fastify';
import { ok } from '../lib/http.ts';
import { allCatalog } from '../domain/repository.ts';

interface CatalogQuery {
  part?: string;
  q?: string;
  page?: string;
  size?: string;
}

function parsePart(raw: string | undefined): number {
  if (raw === '1' || raw === '2' || raw === '3') return Number(raw);
  return 0;
}

export async function catalogRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Querystring: CatalogQuery }>('/catalog', async (request) => {
    const part = parsePart(request.query.part);
    const q = (request.query.q ?? '').trim().toLowerCase();
    const page = Math.max(1, Number(request.query.page ?? 1) || 1);
    const size = Math.min(100, Math.max(1, Number(request.query.size ?? 30) || 30));

    const all = allCatalog();
    const stats = {
      all: all.length,
      chemical: all.filter((item) => item.part === 1).length,
      patent: all.filter((item) => item.part === 2).length,
      pieces: all.filter((item) => item.part === 3).length
    };

    let items = part ? all.filter((item) => item.part === part) : all;
    if (q) {
      items = items.filter((item) =>
        item.nameCn.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.functionName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    }

    const total = items.length;
    const start = (page - 1) * size;
    const pageItems = items.slice(start, start + size);

    return ok({
      total,
      page,
      size,
      hasMore: start + pageItems.length < total,
      stats,
      edition: {
        year: 2026,
        name: '国家基本药物目录（2026年版）',
        documentNo: '国卫药政发〔2026〕17号',
        effectiveDate: '2026-09-01',
        sourceUrl: 'https://www.gov.cn/zhengce/zhengceku/202607/content_7074868.htm'
      },
      items: pageItems
    });
  });
}
