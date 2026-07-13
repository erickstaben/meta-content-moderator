import Fastify from 'fastify';
import { loadConfig } from './config.js';
import { LifecycleScheduler } from './lifecycle.js';
import { registerHealthRoutes } from './routes/helpers.js';
import { registerJobRoutes } from './routes/jobs.js';
import { JobStore } from './store.js';

async function main() {
  const config = loadConfig();
  const store = new JobStore(config);
  const lifecycle = new LifecycleScheduler(config, store);

  if (config.seed) {
    store.seedDemoJobs();
    console.log('[mock-engine] seeded demo jobs');
  }

  const app = Fastify({ logger: true });

  app.addHook('onRequest', async (request, reply) => {
    if (request.url.startsWith('/v1/health')) return;

    const auth = request.headers.authorization;
    const expected = `Bearer ${config.apiKey}`;
    if (auth !== expected) {
      return reply.status(401).send({
        error: { code: 'UNAUTHORIZED', message: 'Invalid or missing Bearer token' },
      });
    }
  });

  registerHealthRoutes(app);
  registerJobRoutes(app, store, lifecycle, config);

  await app.listen({ port: config.port, host: '0.0.0.0' });
  console.log(`[mock-engine] listening on http://0.0.0.0:${config.port}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
