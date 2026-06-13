/**
 * routes/projects.routes.js
 *
 * GET /api/v1/projects       → list all projects with cost data
 * GET /api/v1/projects/:id   → single project with meetings + cost
 */

const { Router } = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const projectsController = require("../controllers/projects.controller");

const router = Router();

router.get("/", asyncHandler(projectsController.list));
router.get("/:id", asyncHandler(projectsController.getById));

module.exports = router;
