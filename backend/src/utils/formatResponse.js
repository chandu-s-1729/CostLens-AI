/**
 * utils/formatResponse.js
 *
 * Builds the standard API response envelope used by every endpoint.
 * Ensures every response — success or error — has a predictable shape.
 *
 * Success shape:
 *   { success: true, data: T, meta: { timestamp, ...pagination } }
 *
 * Error shape:
 *   { success: false, error: { code, message, field? } }
 */

/**
 * Builds a success response envelope.
 *
 * @param {*}      data   The payload to return
 * @param {object} meta   Optional metadata (pagination, totals, etc.)
 * @returns {object}
 */
function successResponse(data, meta = {}) {
    return {
        success: true,
        data,
        meta: {
            timestamp: new Date().toISOString(),
            ...meta,
        },
    };
}

/**
 * Builds an error response envelope.
 *
 * @param {string} code     Machine-readable error code
 * @param {string} message  Human-readable message for the client
 * @param {string} [field]  Request field that triggered the error
 * @returns {object}
 */
function errorResponse(code, message, field = null) {
    const payload = {
        success: false,
        error: { code, message },
    };
    if (field) payload.error.field = field;
    return payload;
}

module.exports = { successResponse, errorResponse };
