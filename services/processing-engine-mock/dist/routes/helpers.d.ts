import type { FastifyInstance } from 'fastify';
import type { EngineJob } from '../types.js';
export declare function toJobResponse(job: EngineJob, allJobs: EngineJob[]): {
    engineJobId: string;
    queueJobId: string;
    tenantId: string;
    status: import("../types.js").JobStatus;
    priority: number;
    deadline: string | null;
    enqueuedAt: string;
    startedAt: string | null;
    finishedAt: string | null;
    canceledAt: string | null;
    attempts: number;
    queuePosition: number | null;
    error: {
        code: string;
        message: string;
        retryable: boolean;
    } | null;
};
export declare function encodeCursor(offset: number): string;
export declare function decodeCursor(cursor: string): number;
export declare function filterJobs(jobs: EngineJob[], query: Record<string, string | undefined>): EngineJob[];
export declare function registerHealthRoutes(app: FastifyInstance): void;
