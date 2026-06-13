/**
 * routes/ai.routes.js
 *
 * All AI-powered endpoints. The aiLimiter is applied to each route
 * individually to throttle Gemini API usage.
 *
 * POST /api/v1/analyze-meeting      → classify meetings via AI
 * POST /api/v1/generate-insights    → generate natural-language insights
 * POST /api/v1/cost-breakdown       → structured cost breakdown
 */

const { Router } = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const { validateBody } = require("../middleware/validateBody");
const { aiLimiter } = require("../middleware/rateLimiter");
const aiController = require("../controllers/ai.controller");
const {
    analyzeMeetingSchema,
    generateInsightsSchema,
    costBreakdownSchema,
} = require("../validators");

const router = Router();

router.post(
    "/analyze-meeting",
    aiLimiter,
    validateBody(analyzeMeetingSchema),
    asyncHandler(aiController.analyzeMeeting)
);

router.post(
    "/generate-insights",
    aiLimiter,
    validateBody(generateInsightsSchema),
    asyncHandler(aiController.generateInsights)
);

router.post(
    "/cost-breakdown",
    aiLimiter,
    validateBody(costBreakdownSchema),
    asyncHandler(aiController.costBreakdown)
);

module.exports = router;
