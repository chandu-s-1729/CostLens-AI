/**
 * middleware/rateLimiter.js
 *
 * Per-route rate limiters using express-rate-limit.
 *
 * Two limiters:
 *   apiLimiter     → General REST endpoints (100 req/15min per IP)
 *   aiLimiter      → AI endpoints (20 req/15min per IP)
 *                    Protects against accidental Gemini API cost runaway.
 *
 * In development, limits are relaxed to avoid blocking rapid iteration.
 */

const rateLimit = require("express-rate-limit");
const config = require("../config");
const { ERROR_CODES, HTTP_STATUS } = require("../constants");
const { errorResponse } = require("../utils/formatResponse");

const isDev = config.server.isDev;

/**
 * General API rate limiter.
 * Applied to all routes by default.
 */
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,          // 15 minutes
    max: isDev ? 1000 : 100,            // requests per window per IP
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
        res
            .status(HTTP_STATUS.TOO_MANY_REQUESTS)
            .json(errorResponse(ERROR_CODES.RATE_LIMITED, "Too many requests. Please slow down."));
    },
});

/**
 * AI endpoint rate limiter.
 * Applied to /analyze-meeting, /generate-insights, /cost-breakdown.
 * Tighter limit to protect Gemini API quota.
 */
const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isDev ? 200 : 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
        res
            .status(HTTP_STATUS.TOO_MANY_REQUESTS)
            .json(
                errorResponse(
                    ERROR_CODES.RATE_LIMITED,
                    "AI endpoint rate limit exceeded. Maximum 20 requests per 15 minutes."
                )
            );
    },
});

module.exports = { apiLimiter, aiLimiter };
