"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerJobRoutes = registerJobRoutes;
const validation_js_1 = require("../validation.js");
const queue_order_js_1 = require("../queue-order.js");
const helpers_js_1 = require("./helpers.js");
function registerJobRoutes(app, store, lifecycle, config) {
    app.post('/v1/jobs', async (request, reply) => {
        const requestId = String(request.headers['x-request-id'] ?? '');
        const validated = (0, validation_js_1.validateSubmitBody)(request.body);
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
                queuePosition: (0, queue_order_js_1.computeQueuePosition)(existing, allJobs),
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
            queuePosition: (0, queue_order_js_1.computeQueuePosition)(job, allJobs),
        });
    });
    app.post('/v1/jobs/batch', async (request, reply) => {
        const body = request.body;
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
        const accepted = [];
        const rejected = [];
        for (const item of body.jobs) {
            const validated = (0, validation_js_1.validateSubmitBody)(item);
            if (!validated.ok) {
                const qid = item?.queueJobId ?? 'unknown';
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
        const { engineJobId } = request.params;
        const job = store.getByEngineId(engineJobId);
        if (!job) {
            return reply.status(404).send({
                error: { code: 'JOB_NOT_FOUND', message: `Job ${engineJobId} not found` },
            });
        }
        return (0, helpers_js_1.toJobResponse)(job, store.listAll());
    });
    app.get('/v1/jobs', async (request) => {
        const query = request.query;
        const limit = Math.min(200, Math.max(1, Number(query.limit ?? '50') || 50));
        const offset = query.cursor ? (0, helpers_js_1.decodeCursor)(query.cursor) : 0;
        const allJobs = store.listAll();
        const filtered = (0, helpers_js_1.filterJobs)(allJobs, query);
        const page = filtered.slice(offset, offset + limit);
        const nextOffset = offset + limit;
        const nextCursor = nextOffset < filtered.length ? (0, helpers_js_1.encodeCursor)(nextOffset) : null;
        return {
            data: page.map((j) => (0, helpers_js_1.toJobResponse)(j, allJobs)),
            nextCursor,
            count: page.length,
        };
    });
    app.patch('/v1/jobs/:engineJobId', async (request, reply) => {
        const { engineJobId } = request.params;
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
        const body = request.body;
        if (body.priority != null) {
            job.priority = Math.min(100, Math.max(1, Math.round(body.priority)));
        }
        if (body.deadline !== undefined) {
            job.deadline = body.deadline ?? null;
        }
        return (0, helpers_js_1.toJobResponse)(job, store.listAll());
    });
    app.post('/v1/jobs/:engineJobId/cancel', async (request, reply) => {
        const { engineJobId } = request.params;
        const job = store.getByEngineId(engineJobId);
        if (!job) {
            return reply.status(404).send({
                error: { code: 'JOB_NOT_FOUND', message: `Job ${engineJobId} not found` },
            });
        }
        if ((0, validation_js_1.isTerminal)(job.status)) {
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
        const query = request.query;
        const jobs = store.listAll();
        const globalQueued = jobs.filter((j) => j.status === 'QUEUED').length;
        const globalRunning = jobs.filter((j) => j.status === 'RUNNING').length;
        const perTenantMap = new Map();
        for (const job of jobs) {
            const entry = perTenantMap.get(job.tenantId) ?? { queued: 0, running: 0 };
            if (job.status === 'QUEUED')
                entry.queued++;
            if (job.status === 'RUNNING')
                entry.running++;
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
        const { engineJobId } = request.params;
        const body = request.body;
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
        return (0, helpers_js_1.toJobResponse)(job, store.listAll());
    });
}
