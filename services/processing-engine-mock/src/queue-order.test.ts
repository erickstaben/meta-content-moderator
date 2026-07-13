import { describe, expect, it } from 'vitest';
import type { EngineJob } from './types.js';
import { compareQueueOrder, computeQueuePosition, sortTenantQueue } from './queue-order.js';

function makeJob(overrides: Partial<EngineJob> & Pick<EngineJob, 'engineJobId' | 'tenantId'>): EngineJob {
  return {
    queueJobId: overrides.queueJobId ?? overrides.engineJobId,
    licensedProfileId: null,
    mediaAssetId: 'media-1',
    status: 'QUEUED',
    priority: 50,
    deadline: null,
    enqueuedAt: '2026-07-12T10:00:00.000Z',
    startedAt: null,
    finishedAt: null,
    canceledAt: null,
    attempts: 0,
    error: null,
    payload: {} as EngineJob['payload'],
    callbackUrl: 'http://localhost/callback',
    mock: {},
    ...overrides,
  };
}

describe('queue-order', () => {
  it('sorts by priority DESC, deadline ASC NULLS LAST, enqueuedAt ASC', () => {
    const jobs = [
      makeJob({ engineJobId: 'a', tenantId: 't1', priority: 50, enqueuedAt: '2026-07-12T12:00:00.000Z' }),
      makeJob({
        engineJobId: 'b',
        tenantId: 't1',
        priority: 80,
        deadline: '2026-07-12T18:00:00.000Z',
        enqueuedAt: '2026-07-12T11:00:00.000Z',
      }),
      makeJob({
        engineJobId: 'c',
        tenantId: 't1',
        priority: 80,
        deadline: '2026-07-12T16:00:00.000Z',
        enqueuedAt: '2026-07-12T13:00:00.000Z',
      }),
      makeJob({ engineJobId: 'd', tenantId: 't1', priority: 80, enqueuedAt: '2026-07-12T09:00:00.000Z' }),
    ];

    expect(sortTenantQueue(jobs).map((j) => j.engineJobId)).toEqual(['c', 'b', 'd', 'a']);
    expect(compareQueueOrder(jobs[1], jobs[2])).toBeGreaterThan(0);
  });

  it('computes queuePosition per tenant only', () => {
    const jobs = [
      makeJob({ engineJobId: 'a', tenantId: 't1', priority: 90 }),
      makeJob({ engineJobId: 'b', tenantId: 't2', priority: 99 }),
      makeJob({ engineJobId: 'c', tenantId: 't1', priority: 70 }),
      makeJob({ engineJobId: 'd', tenantId: 't1', status: 'RUNNING', priority: 100 }),
    ];

    expect(computeQueuePosition(jobs[0], jobs)).toBe(1);
    expect(computeQueuePosition(jobs[2], jobs)).toBe(2);
    expect(computeQueuePosition(jobs[1], jobs)).toBe(1);
    expect(computeQueuePosition(jobs[3], jobs)).toBeNull();
  });
});
