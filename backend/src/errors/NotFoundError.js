const AppError = require("./AppError");
const { HTTP_STATUS, ERROR_CODES } = require("../constants");

/**
 * Thrown when a requested resource does not exist.
 * Maps to HTTP 404.
 */
class NotFoundError extends AppError {
    constructor(resource = "Resource") {
        super(`${resource} not found`, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }
}

module.exports = NotFoundError;
