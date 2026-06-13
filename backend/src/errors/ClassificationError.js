const AppError = require("./AppError");
const { HTTP_STATUS, ERROR_CODES } = require("../constants");

/**
 * Thrown when the Gemini API returns an unparseable or invalid response
 * after all retries are exhausted.
 * Maps to HTTP 502 (bad gateway — the upstream AI service failed).
 */
class ClassificationError extends AppError {
    constructor(message = "AI classification failed after maximum retries") {
        super(message, 502, ERROR_CODES.CLASSIFICATION_FAILED);
    }
}

module.exports = ClassificationError;
