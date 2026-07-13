import type { ApiError, SubmitJobBody } from './types.js';
export declare function validateSubmitBody(body: unknown): {
    ok: true;
    data: SubmitJobBody;
} | {
    ok: false;
    error: ApiError;
};
export declare function isTerminal(status: string): boolean;
