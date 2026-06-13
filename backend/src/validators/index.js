/**
 * validators/index.js
 *
 * Zod request schemas for each route.
 * Each schema validates a specific part of the request
 * (body, query, or params).
 *
 * Usage: validateBody(schema) middleware consumes these.
 */

const { z } = require("zod");

// ── /meetings query params ──────────────────────────────────────────────────
const meetingsQuerySchema = z.object({
    project: z.string().optional(),
    category: z.string().optional(),
    dateFrom: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
    dateTo: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
    reviewStatus: z.enum(["PENDING", "APPROVED", "OVERRIDDEN"]).optional(),
});

// ── PATCH /meetings/:id/classify body ──────────────────────────────────────
const overrideClassificationSchema = z.object({
    project: z.string().min(1, "project is required"),
    rationale: z.string().max(300).optional(),
});

// ── POST /analyze-meeting body ─────────────────────────────────────────────
const analyzeMeetingSchema = z.object({
    meetings: z
        .array(
            z.object({
                id: z.string().min(1),
                title: z.string().min(1),
                description: z.string().optional().default(""),
                durationHours: z.number().positive(),
                attendeeIds: z.array(z.string()).min(1),
            })
        )
        .min(1, "meetings array must contain at least one item")
        .max(100, "Cannot analyze more than 100 meetings per request"),
});

// ── POST /generate-insights body ───────────────────────────────────────────
const generateInsightsSchema = z.object({
    // Accepts optional date range to scope the cost data analyzed
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
});

// ── POST /cost-breakdown body ──────────────────────────────────────────────
const costBreakdownSchema = z.object({
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    groupBy: z.enum(["project", "team", "category"]).optional().default("project"),
});

// ── /projects query params ──────────────────────────────────────────────────
const projectsQuerySchema = z.object({
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    category: z.string().optional(),
});

module.exports = {
    meetingsQuerySchema,
    overrideClassificationSchema,
    analyzeMeetingSchema,
    generateInsightsSchema,
    costBreakdownSchema,
    projectsQuerySchema,
};
