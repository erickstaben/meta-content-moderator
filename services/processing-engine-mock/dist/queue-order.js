"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.compareQueueOrder = compareQueueOrder;
exports.sortTenantQueue = sortTenantQueue;
exports.computeQueuePosition = computeQueuePosition;
exports.nextQueuedJobForTenant = nextQueuedJobForTenant;
/** Contract 6.5: priority DESC → deadline ASC NULLS LAST → enqueuedAt ASC */
function compareQueueOrder(a, b) {
    if (b.priority !== a.priority)
        return b.priority - a.priority;
    const aDeadline = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
    const bDeadline = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
    if (aDeadline !== bDeadline)
        return aDeadline - bDeadline;
    return new Date(a.enqueuedAt).getTime() - new Date(b.enqueuedAt).getTime();
}
function sortTenantQueue(jobs) {
    return [...jobs].sort(compareQueueOrder);
}
function computeQueuePosition(job, allJobs) {
    if (job.status !== 'QUEUED')
        return null;
    const tenantQueued = sortTenantQueue(allJobs.filter((j) => j.tenantId === job.tenantId && j.status === 'QUEUED'));
    const index = tenantQueued.findIndex((j) => j.engineJobId === job.engineJobId);
    return index >= 0 ? index + 1 : null;
}
function nextQueuedJobForTenant(allJobs, tenantId) {
    return sortTenantQueue(allJobs.filter((j) => j.tenantId === tenantId && j.status === 'QUEUED'))[0];
}
