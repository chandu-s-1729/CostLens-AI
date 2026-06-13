/**
 * routes/costEngine.routes.js
 *
 * Cost Calculation Engine endpoints — all read-only GET requests.
 *
 *   GET /api/v1/cost/meetings   → cost per meeting
 *   GET /api/v1/cost/projects   → cost per project
 *   GET /api/v1/cost/employees  → cost per employee
 *   GET /api/v1/cost/total      → total HR cost
 *   GET /api/v1/cost/leakage    → cost leakage report
 *
 * Middleware per route:
 *   validateQuery(schema)  → Zod validation of query params before the handler runs
 *   asyncHandler(fn)       → catches thrown errors and forwards to errorHandler
 *
 * No rate limiter on cost routes — they are read-only, CPU-light aggregations
 * over in-memory data. When a DB is introduced, add caching here instead.
 */

const { Router } = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const { validateQuery } = require("../middleware/validateBody");
const costEngineController = require("../controllers/costEngine.controller");
const {
    costPerMeetingQuerySchema,
    costPerProjectQuerySchema,
    costPerEmployeeQuerySchema,
    totalHRCostQuerySchema,
    costLeakageQuerySchema,
} = require("../validators/costEngine.schema");

const router = Router();

// Cost per meeting — full attendee breakdown per meeting
router.get(
    "/meetings",
    validateQuery(costPerMeetingQuerySchema),
    asyncHandler(costEngineController.costPerMeeting)
);

// Cost per project — budget variance + top attendees
router.get(
    "/projects",
    validateQuery(costPerProjectQuerySchema),
    asyncHandler(costEngineController.costPerProject)
);

// Cost per employee — meeting cost as % of loaded salary
router.get(
    "/employees",
    validateQuery(costPerEmployeeQuerySchema),
    asyncHandler(costEngineController.costPerEmployee)
);

// Total HR cost — org-wide KPIs, leakage summary, top lists
router.get(
    "/total",
    validateQuery(totalHRCostQuerySchema),
    asyncHandler(costEngineController.totalHRCost)
);

// Cost leakage — itemised leakage sources + recommendations
router.get(
    "/leakage",
    validateQuery(costLeakageQuerySchema),
    asyncHandler(costEngineController.costLeakage)
);

module.exports = router;
