/**
 * routes/meetings.routes.js
 *
 * GET   /api/v1/meetings            → filtered meeting list
 * GET   /api/v1/meetings/:id        → single meeting
 * PATCH /api/v1/meetings/:id/classify → human override
 * GET   /api/v1/review-queue        → meetings pending review
 */

const { Router } = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const { validateBody, validateQuery } = require("../middleware/validateBody");
const meetingsController = require("../controllers/meetings.controller");
const { meetingsQuerySchema, overrideClassificationSchema } = require("../validators");

const router = Router();

router.get("/", validateQuery(meetingsQuerySchema), asyncHandler(meetingsController.list));
router.get("/review-queue", asyncHandler(meetingsController.reviewQueue));
router.get("/:id", asyncHandler(meetingsController.getById));
router.patch(
    "/:id/classify",
    validateBody(overrideClassificationSchema),
    asyncHandler(meetingsController.override)
);

module.exports = router;
