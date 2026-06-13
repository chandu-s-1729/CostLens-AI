/**
 * errors/AppError.js
 *
 * Base error class. All custom errors extend this.
 * Carries HTTP status, a machine-readable code, and an optional field name
 * so the error handler can produce consistent, typed API error responses.
 */

class AppError extends Error {
    /**
     * @param {string} message      Human-readable message (internal logging)
     * @param {number} statusCode   HTTP status code
     * @param {string} code         Machine-readable error code (ERROR_CODES)
     * @param {string} [field]      Request field that caused the error
     */
    constructor(message, statusCode, code, field = null) {
        super(message);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.code = code;
        this.field = field;
        this.isOperational = true; // Distinguishes expected errors from bugs

        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, this.constructor);
        }
    }
}

module.exports = AppError;
