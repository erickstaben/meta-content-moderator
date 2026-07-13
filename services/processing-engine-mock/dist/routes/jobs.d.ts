import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.js';
import type { LifecycleScheduler } from '../lifecycle.js';
import type { JobStore } from '../store.js';
export declare function registerJobRoutes(app: FastifyInstance, store: JobStore, lifecycle: LifecycleScheduler, config: Config): void;
