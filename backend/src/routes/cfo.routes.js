/**
 * routes/cfo.routes.js
 *
 * GET /api/v1/cfo-insights → full CFO analysis report
 *
 * Rate-limited with the AI limiter since it calls Gemini.
 */

const { Router } = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const { aiLimiter } = require("../middleware/rateLimiter");
const cfoController = require("../controllers/cfo.controller");

const router = Router();

router.get("/cfo-insights", aiLimiter, asyncHandler(cfoController.getInsights));

module.exports = router;
