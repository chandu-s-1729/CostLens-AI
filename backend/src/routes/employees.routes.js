/**
 * routes/employees.routes.js
 *
 * GET /api/v1/employees        → list all employees (PII-safe)
 * GET /api/v1/employees/teams  → team cost summaries
 */

const { Router } = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const employeesController = require("../controllers/employees.controller");

const router = Router();

router.get("/", asyncHandler(employeesController.list));
router.get("/teams", asyncHandler(employeesController.teamSummaries));

module.exports = router;
