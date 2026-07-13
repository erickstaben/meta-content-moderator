"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateSubmitBody = validateSubmitBody;
exports.isTerminal = isTerminal;
const MEDIA_TYPES = new Set(['VIDEO', 'IMAGE', 'CAROUSEL']);
function validateSubmitBody(body) {
    if (!body || typeof body !== 'object') {
        return validationError('VALIDATION_ERROR', 'Body must be a JSON object');
    }
    const b = body;
    if (!isUuid(b.queueJobId)) {
        return validationError('VALIDATION_ERROR', 'queueJobId is required (UUID)', 'queueJobId');
    }
    if (!isUuid(b.tenantId)) {
        return validationError('VALIDATION_ERROR', 'tenantId is required (UUID)', 'tenantId');
    }
    if (!isUuid(b.mediaAssetId)) {
        return validationError('VALIDATION_ERROR', 'mediaAssetId is required (UUID)', 'mediaAssetId');
    }
    const media = b.media;
    if (!media || typeof media !== 'object') {
        return validationError('VALIDATION_ERROR', 'media is required', 'media');
    }
    const m = media;
    if (!m.bucket || typeof m.bucket !== 'string') {
        return validationError('VALIDATION_ERROR', 'media.bucket is required', 'media.bucket');
    }
    if (!m.mediaType || typeof m.mediaType !== 'string' || !MEDIA_TYPES.has(m.mediaType)) {
        return validationError('INVALID_MEDIA_TYPE', `media.mediaType must be one of VIDEO, IMAGE, CAROUSEL`, 'media.mediaType');
    }
    const locCount = [m.storageKey, m.storageKeys, m.prefix].filter((v) => v != null).length;
    if (locCount !== 1) {
        return validationError('INVALID_MEDIA_LOCATION', 'Exactly one of media.storageKey, media.storageKeys, or media.prefix is required', 'media');
    }
    if (m.storageKeys != null) {
        if (!Array.isArray(m.storageKeys) || m.storageKeys.length === 0 || !m.storageKeys.every((k) => typeof k === 'string')) {
            return validationError('INVALID_MEDIA_LOCATION', 'media.storageKeys must be a non-empty string array', 'media.storageKeys');
        }
    }
    if (b.priority != null) {
        const p = Number(b.priority);
        if (!Number.isInteger(p) || p < 1 || p > 100) {
            return validationError('VALIDATION_ERROR', 'priority must be an integer between 1 and 100', 'priority');
        }
    }
    return { ok: true, data: body };
}
function isTerminal(status) {
    return status === 'SUCCEEDED' || status === 'FAILED' || status === 'CANCELED';
}
function isUuid(value) {
    return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
function validationError(code, message, field) {
    return {
        ok: false,
        error: {
            error: {
                code,
                message,
                ...(field ? { details: { field } } : {}),
            },
        },
    };
}
