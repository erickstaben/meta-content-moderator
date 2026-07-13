"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toJobResponse = toJobResponse;
exports.encodeCursor = encodeCursor;
exports.decodeCursor = decodeCursor;
exports.filterJobs = filterJobs;
exports.registerHealthRoutes = registerHealthRoutes;
const queue_order_js_1 = require("../queue-order.js");
function toJobResponse(job, allJobs) {
    return {
        engineJobId: job.engineJobId,
        queueJobId: job.queueJobId,
        tenantId: job.tenantId,
        status: job.status,
        priority: job.priority,
        deadline: job.deadline,
        enqueuedAt: job.enqueuedAt,
        startedAt: job.startedAt,
        finishedAt: job.finishedAt,
        canceledAt: job.canceledAt,
        attempts: job.attempts,
        queuePosition: (0, queue_order_js_1.computeQueuePosition)(job, allJobs),
        error: job.error,
    };
}
function encodeCursor(offset) {
    return Buffer.from(JSON.stringify({ offset })).toString('base64url');
}
function decodeCursor(cursor) {
    try {
        const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
        return typeof parsed.offset === 'number' ? parsed.offset : 0;
    }
    catch {
        return 0;
    }
}
function filterJobs(jobs, query) {
    let result = [...jobs];
    if (query.tenantId) {
        result = result.filter((j) => j.tenantId === query.tenantId);
    }
    if (query.queueJobId) {
        result = result.filter((j) => j.queueJobId === query.queueJobId);
    }
    if (query.status) {
        const statuses = new Set(query.status.split(',').map((s) => s.trim()));
        result = result.filter((j) => statuses.has(j.status));
    }
    if (query.priorityMin) {
        const min = Number(query.priorityMin);
        if (Number.isFinite(min))
            result = result.filter((j) => j.priority >= min);
    }
    if (query.priorityMax) {
        const max = Number(query.priorityMax);
        if (Number.isFinite(max))
            result = result.filter((j) => j.priority <= max);
    }
    if (query.enqueuedAfter) {
        const after = new Date(query.enqueuedAfter).getTime();
        result = result.filter((j) => new Date(j.enqueuedAt).getTime() >= after);
    }
    if (query.enqueuedBefore) {
        const before = new Date(query.enqueuedBefore).getTime();
        result = result.filter((j) => new Date(j.enqueuedAt).getTime() <= before);
    }
    return result.sort(queue_order_js_1.compareQueueOrder);
}
function registerHealthRoutes(app) {
    app.get('/v1/health', async () => ({
        status: 'ok',
        version: 'mock-1.0.0',
        time: new Date().toISOString(),
    }));
}
