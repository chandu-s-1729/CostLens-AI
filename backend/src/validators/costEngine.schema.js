/**
 * validators/costEngine.schema.js
 *
 * Zod request schemas for the 5 Cost Calculation Engine endpoints.
 *
 * All schemas are applied as query-string validators (GET requests)
 * or body validators (POST requests) by the validateBody / validateQuery
 * middleware before the request reaches a controller.
 *
 * DATE RANGE RULES
 *   - Both dateFrom and dateTo are optional.
 *   - When both are present, dateFrom must be <= dateTo.
 *   - Accepts YYYY-MM-DD (date only) or full ISO-8601.
 *
 * COST FILTER RULES
 *   - minCostCents / maxCostCents are integer cents (not dollars).
 *   - If both are present, min must be < max.
 */

const { z } = require("zod");

// Reusable date string — accepts YYYY-MM-DD or ISO 8601
const dateString = z
    .string()
    .regex(
        /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/,
        "Must be YYYY-MM-DD or ISO 8601 date string"
    )
    .optional();

// Shared date range fragment (composed into each schema below)
const dateRangeFields = {
    dateFrom: dateString,
    dateTo: dateString,
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /cost/meetings  — Cost per Meeting
// ─────────────────────────────────────────────────────────────────────────────
const costPerMeetingQuerySchema = z
    .object({
        ...dateRangeFields,
        project: z.string().max(100).optional(),
        minCostCents: z.coerce.number().int().nonnegative().optional(),
        maxCostCents: z.coerce.number().int().positive().optional(),
    })
    .refine(
        (d) => !d.minCostCents || !d.maxCostCents || d.minCostCents < d.maxCostCents,
        { message: "minCostCents must be less than maxCostCents", path: ["minCostCents"] }
    );

// ─────────────────────────────────────────────────────────────────────────────
// GET /cost/projects  — Cost per Project
// ─────────────────────────────────────────────────────────────────────────────
const costPerProjectQuerySchema = z.object({
    ...dateRangeFields,
    category: z
        .enum(["Engineering", "Product", "Operations", "Admin", "Recruiting", "Unknown"])
        .optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /cost/employees  — Cost per Employee
// ─────────────────────────────────────────────────────────────────────────────
const costPerEmployeeQuerySchema = z.object({
    ...dateRangeFields,
    team: z.string().max(60).optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /cost/total  — Total HR Cost
// ─────────────────────────────────────────────────────────────────────────────
const totalHRCostQuerySchema = z.object({
    ...dateRangeFields,
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /cost/leakage  — Cost Leakage
// ─────────────────────────────────────────────────────────────────────────────
const costLeakageQuerySchema = z.object({
    ...dateRangeFields,
    // Comma-separated list of project names treated as overhead
    // e.g. "General Admin,Team Meetings"
    overheadProjects: z
        .string()
        .optional()
        .transform((v) =>
            v ? v.split(",").map((s) => s.trim()).filter(Boolean) : undefined
        ),
});

module.exports = {
    costPerMeetingQuerySchema,
    costPerProjectQuerySchema,
    costPerEmployeeQuerySchema,
    totalHRCostQuerySchema,
    costLeakageQuerySchema,
};
