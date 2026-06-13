/**
 * routes/attribution.routes.js
 *
 * POST /api/v1/attribute-meeting
 *
 * Middleware stack per request:
 *   aiLimiter          → rate-limit AI calls (20 req / 15 min)
 *   validateBody(...)  → Zod request validation before any service call
 *   asyncHandler(...)  → auto-forward thrown errors to errorHandler
 */

const { Router } = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const { validateBody } = require("../middleware/validateBody");
const { aiLimiter } = require("../middleware/rateLimiter");
const attributionController = require("../controllers/attribution.controller");
const { attributionRequestSchema } = require("../validators/attribution.schema");

const router = Router();

router.post(
    "/attribute-meeting",
    aiLimiter,
    validateBody(attributionRequestSchema),
    asyncHandler(attributionController.attribute)
);

module.exports = router;
