import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.js';
import type { LifecycleScheduler } from '../lifecycle.js';
import type { JobStore } from '../store.js';
import { isTerminal, validateSubmitBody } from '../validation.js';
import { computeQueuePosition } from '../queue-order.js';
import { decodeCursor, encodeCursor, filterJobs, toJobResponse } from './helpers.js';

export function registerJobRoutes(
  app: FastifyInstance,
  store: JobStore,
  lifecycle: LifecycleScheduler,
  config: Config,
): void {
  app.post('/v1/jobs', async (request, reply) => {
    const requestId = String(request.headers['x-request-id'] ?? '');
    const validated = validateSubmitBody(request.body);
    if (!validated.ok) {
      reply.header('X-Request-Id', requestId);
      return reply.status(400).send({ ...validated.error, error: { ...validated.error.error, requestId } });
    }

    const callbackUrl = validated.data.callbackUrl ?? config.callbackUrl;
    const existing = store.getByQueueId(validated.data.queueJobId);
    if (existing) {
      const allJobs = store.listAll();
      reply.header('X-Request-Id', requestId);
      return reply.status(202).send({
        engineJobId: existing.engineJobId,
        queueJobId: existing.queueJobId,
        status: existing.status === 'CANCELED' ? 'CANCELED' : existing.status,
        priority: existing.priority,
        enqueuedAt: existing.enqueuedAt,
        queuePosition: computeQueuePosition(existing, allJobs),
      });
    }

    const job = store.create(validated.data, callbackUrl);
    lifecycle.schedule(job);

    const allJobs = store.listAll();
    reply.header('X-Request-Id', requestId);
    return reply.status(202).send({
      engineJobId: job.engineJobId,
      queueJobId: job.queueJobId,
      status: 'QUEUED',
      priority: job.priority,
      enqueuedAt: job.enqueuedAt,
      queuePosition: computeQueuePosition(job, allJobs),
    });
  });

  app.post('/v1/jobs/batch', async (request, reply) => {
    const body = request.body as { jobs?: unknown[] };
    if (!body?.jobs || !Array.isArray(body.jobs)) {
      return reply.status(400).send({
        error: { code: 'VALIDATION_ERROR', message: 'jobs array is required' },
      });
    }
    if (body.jobs.length > 100) {
      return reply.status(400).send({
        error: { code: 'VALIDATION_ERROR', message: 'Maximum 100 jobs per batch' },
      });
    }

    const accepted: Array<Record<string, unknown>> = [];
    const rejected: Array<{ queueJobId: string; error: { code: string; message: string } }> = [];

    for (const item of body.jobs) {
      const validated = validateSubmitBody(item);
      if (!validated.ok) {
        const qid = (item as { queueJobId?: string })?.queueJobId ?? 'unknown';
        rejected.push({
          queueJobId: qid,
          error: validated.error.error,
        });
        continue;
      }

      const callbackUrl = validated.data.callbackUrl ?? config.callbackUrl;
      const existing = store.getByQueueId(validated.data.queueJobId);
      if (existing) {
        accepted.push({
          queueJobId: existing.queueJobId,
          engineJobId: existing.engineJobId,
          status: existing.status,
        });
        continue;
      }

      const job = store.create(validated.data, callbackUrl);
      lifecycle.schedule(job);
      accepted.push({
        queueJobId: job.queueJobId,
        engineJobId: job.engineJobId,
        status: 'QUEUED',
      });
    }

    return reply.status(207).send({ accepted, rejected });
  });

  app.get('/v1/jobs/:engineJobId', async (request, reply) => {
    const { engineJobId } = request.params as { engineJobId: string };
    const job = store.getByEngineId(engineJobId);
    if (!job) {
      return reply.status(404).send({
        error: { code: 'JOB_NOT_FOUND', message: `Job ${engineJobId} not found` },
      });
    }
    return toJobResponse(job, store.listAll());
  });

  app.get('/v1/jobs', async (request) => {
    const query = request.query as Record<string, string | undefined>;
    const limit = Math.min(200, Math.max(1, Number(query.limit ?? '50') || 50));
    const offset = query.cursor ? decodeCursor(query.cursor) : 0;

    const allJobs = store.listAll();
    const filtered = filterJobs(allJobs, query);
    const page = filtered.slice(offset, offset + limit);
    const nextOffset = offset + limit;
    const nextCursor = nextOffset < filtered.length ? encodeCursor(nextOffset) : null;

    return {
      data: page.map((j) => toJobResponse(j, allJobs)),
      nextCursor,
      count: page.length,
    };
  });

  app.patch('/v1/jobs/:engineJobId', async (request, reply) => {
    const { engineJobId } = request.params as { engineJobId: string };
    const job = store.getByEngineId(engineJobId);
    if (!job) {
      return reply.status(404).send({
        error: { code: 'JOB_NOT_FOUND', message: `Job ${engineJobId} not found` },
      });
    }
    if (job.status !== 'QUEUED') {
      return reply.status(409).send({
        error: { code: 'JOB_NOT_MUTABLE', message: 'Only QUEUED jobs can be updated' },
      });
    }

    const body = request.body as { priority?: number; deadline?: string };
    if (body.priority != null) {
      job.priority = Math.min(100, Math.max(1, Math.round(body.priority)));
    }
    if (body.deadline !== undefined) {
      job.deadline = body.deadline ?? null;
    }

    return toJobResponse(job, store.listAll());
  });

  app.post('/v1/jobs/:engineJobId/cancel', async (request, reply) => {
    const { engineJobId } = request.params as { engineJobId: string };
    const job = store.getByEngineId(engineJobId);
    if (!job) {
      return reply.status(404).send({
        error: { code: 'JOB_NOT_FOUND', message: `Job ${engineJobId} not found` },
      });
    }
    if (isTerminal(job.status)) {
      return reply.status(409).send({
        error: { code: 'JOB_NOT_MUTABLE', message: `Job already in terminal state: ${job.status}` },
      });
    }

    const updated = await lifecycle.cancelJob(job);
    return {
      engineJobId: updated.engineJobId,
      queueJobId: updated.queueJobId,
      status: updated.status,
      canceledAt: updated.canceledAt,
    };
  });

  app.get('/v1/queue/stats', async (request) => {
    const query = request.query as { tenantId?: string };
    const jobs = store.listAll();

    const globalQueued = jobs.filter((j) => j.status === 'QUEUED').length;
    const globalRunning = jobs.filter((j) => j.status === 'RUNNING').length;

    const perTenantMap = new Map<string, { queued: number; running: number }>();
    for (const job of jobs) {
      const entry = perTenantMap.get(job.tenantId) ?? { queued: 0, running: 0 };
      if (job.status === 'QUEUED') entry.queued++;
      if (job.status === 'RUNNING') entry.running++;
      perTenantMap.set(job.tenantId, entry);
    }

    const perTenant = [...perTenantMap.entries()].map(([tenantId, counts]) => ({
      tenantId,
      ...counts,
    }));

    const tenantStats = query.tenantId
      ? perTenant.find((t) => t.tenantId === query.tenantId) ?? { tenantId: query.tenantId, queued: 0, running: 0 }
      : undefined;

    return {
      global: { queued: globalQueued, running: globalRunning, capacitySlots: config.capacitySlots },
      perTenant,
      ...(tenantStats ? { tenant: tenantStats } : {}),
      updatedAt: new Date().toISOString(),
    };
  });

  app.post('/v1/_mock/jobs/:engineJobId/force', async (request, reply) => {
    const { engineJobId } = request.params as { engineJobId: string };
    const body = request.body as {
      outcome: 'succeeded' | 'failed' | 'canceled';
      verdict?: 'PASS' | 'FAIL' | 'INCONCLUSIVE';
      severity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
      failCode?: string;
    };

    if (!body?.outcome) {
      return reply.status(400).send({
        error: { code: 'VALIDATION_ERROR', message: 'outcome is required' },
      });
    }

    const job = await lifecycle.forceOutcome(engineJobId, body.outcome, body);
    if (!job) {
      return reply.status(404).send({
        error: { code: 'JOB_NOT_FOUND', message: `Job ${engineJobId} not found` },
      });
    }
    return toJobResponse(job, store.listAll());
  });
}
