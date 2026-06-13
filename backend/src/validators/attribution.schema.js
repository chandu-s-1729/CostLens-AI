/**
 * validators/attribution.schema.js
 *
 * Zod schemas for the AI Attribution Engine.
 *
 * Three schemas:
 *
 *   1. attributionRequestSchema
 *      Validates the inbound POST /attribute-meeting request body.
 *      Enforces required fields, types, and business constraints before
 *      any AI call is made. Fails fast at the HTTP layer.
 *
 *   2. attributionResponseSchema
 *      Validates the structured JSON object returned by Gemini.
 *      Even with responseSchema enforcement on the Gemini side, we
 *      run a second Zod validation as a defence-in-depth layer.
 *      Catches model drift, schema changes, and partial responses.
 *
 *   3. attributionResultSchema
 *      The final enriched result shape returned to the caller.
 *      Extends the AI response with server-computed fields:
 *        - meetingId, classifiedAt, classifiedBy, routedTo
 *
 * VALIDATION PHILOSOPHY
 *   - Validate at entry (request): reject bad inputs before touching AI.
 *   - Validate at AI boundary: never trust the model response shape blindly.
 *   - Validate at exit: the API response always matches a known shape.
 */

const { z } = require("zod");

// ─────────────────────────────────────────────────────────────────────────────
// 1. Inbound Request Schema
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schema for a single attendee in the attribution request.
 * We require role at minimum — names are never accepted (PII guard).
 */
const attendeeSchema = z.object({
    id: z.string().min(1, "Attendee id is required"),
    role: z.string().min(1, "Attendee role is required"),
    team: z.string().optional().default("Unknown"),
});

/**
 * Schema for an available project provided in the request.
 * Callers can optionally provide their own project list to override
 * the repository — useful for ad-hoc attribution in tests.
 */
const projectContextSchema = z.object({
    id: z.string().min(1, "Project id is required"),
    name: z.string().min(1, "Project name is required"),
    description: z.string().optional().default(""),
    category: z.string().optional().default("Unknown"),
    team: z.string().optional().default("Unknown"),
    active: z.boolean().optional().default(true),
});

/**
 * Main inbound request schema for POST /attribute-meeting.
 */
const attributionRequestSchema = z.object({
    meeting: z.object({
        id: z
            .string()
            .min(1, "meeting.id is required")
            .max(64, "meeting.id must be 64 characters or fewer"),

        title: z
            .string()
            .min(1, "meeting.title is required")
            .max(200, "meeting.title must be 200 characters or fewer")
            .transform((v) => v.trim()),

        description: z
            .string()
            .max(2000, "meeting.description must be 2000 characters or fewer")
            .optional()
            .default("")
            .transform((v) => v.trim()),

        durationHours: z
            .number({ invalid_type_error: "durationHours must be a number" })
            .positive("durationHours must be greater than 0")
            .max(24, "durationHours cannot exceed 24"),

        attendees: z
            .array(attendeeSchema)
            .min(1, "At least one attendee is required")
            .max(50, "Cannot exceed 50 attendees per meeting"),
    }),

    // Optional: caller-supplied project list. If omitted, the repository list is used.
    projects: z
        .array(projectContextSchema)
        .min(1, "At least one project must be provided")
        .max(50, "Cannot exceed 50 projects in a single attribution request")
        .optional(),

    // Optional: override the auto-assign confidence threshold for this request
    confidenceThreshold: z
        .number()
        .min(0.1)
        .max(1.0)
        .optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. AI Response Validation Schema
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Validates the raw object returned by Gemini before it is used anywhere.
 * This is the defence-in-depth layer between the AI and our business logic.
 */
const aiAttributionResponseSchema = z.object({
    projectId: z.string().nullable(),
    projectName: z.string().nullable(),

    confidenceScore: z
        .number()
        .min(0, "confidenceScore must be >= 0")
        .max(1, "confidenceScore must be <= 1"),

    isAnomaly: z.boolean(),

    reasoning: z
        .string()
        .min(1, "reasoning must not be empty")
        .max(1000, "reasoning must be 1000 characters or fewer"),

    anomalyDetails: z
        .object({
            reason: z.enum([
                "LOW_CONFIDENCE",
                "AMBIGUOUS_PROJECT",
                "ROLE_MISMATCH",
                "DURATION_ANOMALY",
                "INSUFFICIENT_CONTEXT",
            ]),
            alternativeProject: z.string().nullable().optional(),
            alternativeConfidence: z.number().min(0).max(1).nullable().optional(),
        })
        .nullable()
        .optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Final Attribution Result Schema
// ─────────────────────────────────────────────────────────────────────────────

const ROUTED_TO = z.enum(["AUTO_ASSIGNED", "REVIEW_QUEUE", "UNCLASSIFIED"]);

/**
 * The full attribution result shape returned to the caller.
 * Combines the AI response with server-computed metadata.
 */
const attributionResultSchema = z.object({
    meetingId: z.string(),
    projectId: z.string().nullable(),
    projectName: z.string().nullable(),
    confidenceScore: z.number(),
    isAnomaly: z.boolean(),
    reasoning: z.string(),
    anomalyDetails: z
        .object({
            reason: z.string(),
            alternativeProject: z.string().nullable().optional(),
            alternativeConfidence: z.number().nullable().optional(),
        })
        .nullable()
        .optional(),
    classifiedAt: z.string().datetime(),
    classifiedBy: z.literal("AI"),
    routedTo: ROUTED_TO,
});

module.exports = {
    attributionRequestSchema,
    aiAttributionResponseSchema,
    attributionResultSchema,
};
