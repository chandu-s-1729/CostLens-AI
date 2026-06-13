/**
 * middleware/asyncHandler.js
 *
 * Wraps async route handlers so that rejected promises are automatically
 * forwarded to Express's next(error) — eliminating try/catch boilerplate
 * in every controller.
 *
 * Usage:
 *   router.get("/path", asyncHandler(myController.handler));
 *
 * Without this: every controller needs its own try/catch that calls next(err).
 * With this: errors propagate automatically to the errorHandler middleware.
 */

/**
 * @param {Function} fn  Async controller function (req, res, next)
 * @returns {Function}   Express middleware
 */
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
