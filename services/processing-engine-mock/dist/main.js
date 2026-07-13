"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fastify_1 = __importDefault(require("fastify"));
const config_js_1 = require("./config.js");
const lifecycle_js_1 = require("./lifecycle.js");
const helpers_js_1 = require("./routes/helpers.js");
const jobs_js_1 = require("./routes/jobs.js");
const store_js_1 = require("./store.js");
async function main() {
    const config = (0, config_js_1.loadConfig)();
    const store = new store_js_1.JobStore(config);
    const lifecycle = new lifecycle_js_1.LifecycleScheduler(config, store);
    if (config.seed) {
        store.seedDemoJobs();
        console.log('[mock-engine] seeded demo jobs');
    }
    const app = (0, fastify_1.default)({ logger: true });
    app.addHook('onRequest', async (request, reply) => {
        if (request.url.startsWith('/v1/health'))
            return;
        const auth = request.headers.authorization;
        const expected = `Bearer ${config.apiKey}`;
        if (auth !== expected) {
            return reply.status(401).send({
                error: { code: 'UNAUTHORIZED', message: 'Invalid or missing Bearer token' },
            });
        }
    });
    (0, helpers_js_1.registerHealthRoutes)(app);
    (0, jobs_js_1.registerJobRoutes)(app, store, lifecycle, config);
    await app.listen({ port: config.port, host: '0.0.0.0' });
    console.log(`[mock-engine] listening on http://0.0.0.0:${config.port}`);
}
main().catch((err) => {
    console.error(err);
    process.exit(1);
});
