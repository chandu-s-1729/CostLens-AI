const AppError = require("./AppError");
const { HTTP_STATUS, ERROR_CODES } = require("../constants");

/**
 * Thrown when request body/query/param validation fails (Zod schema check).
 * Maps to HTTP 400.
 */
class ValidationError extends AppError {
    constructor(message, field = null) {
        super(message, HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, field);
    }
}

module.exports = ValidationError;
