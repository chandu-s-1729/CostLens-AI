/**
 * middleware/errorHandler.js
 *
 * Centralized error handler — the ONLY place in the app that sends
 * error responses to the client.
 *
 * Handles:
 *   - AppError subclasses (ValidationError, NotFoundError, etc.)
 *     → uses error.statusCode and error.code directly
 *   - Express/multer errors (multer LIMIT_FILE_SIZE, etc.)
 *   - Unexpected errors (bugs)
 *     → logs full stack, returns 500 with generic message (no leak)
 *
 * Must be registered LAST in the Express middleware chain:
 *   app.use(errorHandler)
 *
 * Must have 4 arguments — Express identifies error handlers by arity.
 */

const { AppError } = require("../errors");
const { ERROR_CODES, HTTP_STATUS } = require("../constants");
const { errorResponse } = require("../utils/formatResponse");
const logger = require("../utils/logger");

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
    // Operational errors (our custom AppError subclasses)
    if (err instanceof AppError) {
        logger.warn("[ErrorHandler] Operational error", {
            code: err.code,
            message: err.message,
            path: req.path,
        });

        return res
            .status(err.statusCode)
            .json(errorResponse(err.code, err.message, err.field));
    }

    // Zod validation errors that escaped validateBody middleware
    if (err.name === "ZodError") {
        const issue = err.issues?.[0];
        const field = issue?.path?.join(".");
        return res
            .status(HTTP_STATUS.BAD_REQUEST)
            .json(errorResponse(ERROR_CODES.VALIDATION_ERROR, issue?.message || "Validation failed", field));
    }

    // SyntaxError from JSON body parsing (malformed JSON sent by client)
    if (err instanceof SyntaxError && err.status === 400) {
        return res
            .status(HTTP_STATUS.BAD_REQUEST)
            .json(errorResponse(ERROR_CODES.VALIDATION_ERROR, "Request body contains invalid JSON"));
    }

    // Unexpected errors — log full stack internally, return generic message
    logger.error("[ErrorHandler] Unexpected error", {
        message: err.message,
        stack: err.stack,
        path: req.path,
        method: req.method,
    });

    return res
        .status(HTTP_STATUS.INTERNAL_SERVER_ERROR)
        .json(
            errorResponse(
                ERROR_CODES.INTERNAL_ERROR,
                "An unexpected error occurred. Please try again later."
            )
        );
}

module.exports = errorHandler;
