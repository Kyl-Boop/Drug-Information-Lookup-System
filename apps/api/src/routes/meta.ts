import type { FastifyInstance } from 'fastify';
import { ok } from '../lib/http.ts';
import { allDrugs, allInteractions } from '../domain/repository.ts';

const HOT_KEYWORDS = ['感冒', '发烧', '咳嗽', '胃痛', '过敏', '高血压', '儿童退热', '失眠'];

export async function metaRoutes(app: FastifyInstance): Promise<void> {
  app.get('/meta', async () => {
    return ok({
      demoMode: true,
      version: '0.1.0-mvp',
      dataPolicy: '所有药品信息均为占位演示数据，不代表任何真实药品。',
      hotKeywords: HOT_KEYWORDS,
      stats: {
        drugs: allDrugs().length,
        interactions: allInteractions().length
      }
    });
  });

  app.get('/health', async () => ok({ status: 'ok' }));
}
