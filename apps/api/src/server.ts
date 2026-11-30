import fs from 'node:fs';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { H5_DIST, HOST, PORT } from './config.ts';
import { HttpError } from './lib/http.ts';
import { closePool } from './db/pg.ts';
import { initRepository } from './domain/repository.ts';
import { drugRoutes } from './routes/drugs.ts';
import { interactionRoutes } from './routes/interactions.ts';
import { metaRoutes } from './routes/meta.ts';
import { catalogRoutes } from './routes/catalog.ts';

const app = Fastify({
  logger: { level: process.env.LOG_LEVEL ?? 'info' }
});

await app.register(cors, { origin: true });

app.setErrorHandler((error, request, reply) => {
  if (error instanceof HttpError) {
    return reply.code(error.status).send({ code: error.code, message: error.message });
  }
  if ((error as { validation?: unknown }).validation) {
    return reply.code(400).send({ code: 'VALIDATION_ERROR', message: '请求参数不正确' });
  }
  request.log.error(error);
  return reply.code(500).send({ code: 'INTERNAL_ERROR', message: '服务暂时不可用，请稍后再试' });
});

await app.register(async (api) => {
  await api.register(metaRoutes);
  await api.register(catalogRoutes);
  await api.register(drugRoutes);
  await api.register(interactionRoutes);
}, { prefix: '/api' });

app.addHook('onClose', async () => {
  await closePool();
});

if (fs.existsSync(H5_DIST)) {
  await app.register(fastifyStatic, { root: H5_DIST, prefix: '/' });
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api')) {
      return reply.code(404).send({ code: 'NOT_FOUND', message: '接口不存在' });
    }
    if (request.url.startsWith('/assets/') || /\.[a-z0-9]+$/i.test(request.url)) {
      return reply.code(404).send({ code: 'NOT_FOUND', message: '资源不存在' });
    }
    return reply.sendFile('index.html');
  });
} else {
  app.get('/', async () => ({
    code: 0,
    message: 'H5 尚未构建。请运行 pnpm dev:h5 启动开发服务器，或先执行 pnpm build。',
    api: '/api/meta'
  }));
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await app.close();
    process.exit(0);
  });
}

async function initDatabase(attempts = 10): Promise<void> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await initRepository();
      app.log.info('PostgreSQL connected, repository loaded');
      return;
    } catch (error) {
      lastError = error;
      app.log.warn(
        'PostgreSQL not ready (attempt ' + attempt + '/' + attempts + '): ' +
          (error instanceof Error ? error.message : String(error))
      );
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  throw lastError;
}

try {
  await initDatabase();
  await app.listen({ port: PORT, host: HOST });
  app.log.info('API ready at http://' + HOST + ':' + PORT);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}