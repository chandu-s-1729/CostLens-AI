/**
 * middleware/validateBody.js
 *
 * Factory middleware that validates req.body (or req.query) against a
 * Zod schema. Throws a ValidationError if validation fails — which is
 * caught by asyncHandler and forwarded to the centralized errorHandler.
 *
 * Usage:
 *   router.post("/meetings", validateBody(analyzeMeetingSchema), asyncHandler(controller.analyze));
 *   router.get("/meetings", validateQuery(meetingsQuerySchema), asyncHandler(controller.list));
 *
 * On failure: 400 Bad Request with { code, message, field }
 * On success: req.body is replaced with the parsed (coerced) Zod output
 */

const { ValidationError } = require("../errors");

/**
 * Validates req.body against the given Zod schema.
 * @param {import("zod").ZodSchema} schema
 * @returns Express middleware
 */
function validateBody(schema) {
    return (req, _res, next) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            const issue = result.error.issues[0];
            const field = issue.path.join(".");
            throw new ValidationError(issue.message, field || null);
        }
        req.body = result.data; // Replace with coerced/defaulted values
        next();
    };
}

/**
 * Validates req.query against the given Zod schema.
 * @param {import("zod").ZodSchema} schema
 * @returns Express middleware
 */
function validateQuery(schema) {
    return (req, _res, next) => {
        const result = schema.safeParse(req.query);
        if (!result.success) {
            const issue = result.error.issues[0];
            const field = issue.path.join(".");
            throw new ValidationError(issue.message, field || null);
        }
        req.query = result.data;
        next();
    };
}

module.exports = { validateBody, validateQuery };
