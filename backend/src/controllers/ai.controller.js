/**
 * controllers/ai.controller.js
 *
 * Handles HTTP for all three AI-powered endpoints:
 *   POST /api/v1/analyze-meeting    → classify meetings via Gemini
 *   POST /api/v1/generate-insights  → AI cost insights from data
 *   POST /api/v1/cost-breakdown     → structured cost breakdown
 *
 * All three delegate fully to services. The controller only handles
 * HTTP concerns (extract body, format response, set status code).
 */

const { classifyMeetings } = require("../services/classification.service");
const { generateInsights } = require("../services/insights.service");
const {
    computeAllMeetingCosts,
    aggregateByProject,
    aggregateByTeam,
    buildOrgSummary,
} = require("../services/costEngine.service");
const meetingRepository = require("../repositories/inMemory/meetingRepository");
const { successResponse } = require("../utils/formatResponse");
const { HTTP_STATUS } = require("../constants");

const aiController = {
    /**
     * POST /analyze-meeting
     *
     * Accepts an array of meeting objects and runs AI classification on them.
     * Returns the classification results split into:
     *   - classified:    high-confidence, auto-assigned
     *   - pendingReview: low-confidence, needs human input
     *   - failed:        classification failed (Gemini error)
     *
     * After classification, runs the cost engine on newly classified meetings.
     */
    async analyzeMeeting(req, res) {
        const { meetings } = req.body;

        // Run classification
        const classificationResult = await classifyMeetings(meetings);

        // Run cost engine for all newly classified meetings
        computeAllMeetingCosts();

        res.status(HTTP_STATUS.OK).json(
            successResponse(
                {
                    summary: {
                        total: meetings.length,
                        classified: classificationResult.classified.length,
                        pendingReview: classificationResult.pendingReview.length,
                        failed: classificationResult.failed.length,
                    },
                    classified: classificationResult.classified,
                    pendingReview: classificationResult.pendingReview,
                    failed: classificationResult.failed,
                },
                { message: "Classification pipeline complete." }
            )
        );
    },

    /**
     * POST /generate-insights
     *
     * Generates natural-language cost insights from the current cost data.
     * Optionally scoped to a date range via body: { dateFrom, dateTo }.
     */
    async generateInsights(req, res) {
        const { dateFrom, dateTo } = req.body;

        // Ensure costs are computed before generating insights
        computeAllMeetingCosts();

        // Build the cost summary for the AI to analyze
        const orgSummary = buildOrgSummary();

        const insights = await generateInsights({
            ...orgSummary,
            projectBreakdown: aggregateByProject(),
            teamBreakdown: aggregateByTeam(),
            dateRange: { from: dateFrom || null, to: dateTo || null },
        });

        res.status(HTTP_STATUS.OK).json(
            successResponse(
                { insights, context: orgSummary },
                { total: insights.length }
            )
        );
    },

    /**
     * POST /cost-breakdown
     *
     * Returns a structured cost breakdown grouped by project, team, or category.
     * Runs the cost engine first to ensure all costs are up to date.
     */
    async costBreakdown(req, res) {
        const { dateFrom, dateTo, groupBy = "project" } = req.body;

        // Re-run cost engine to pick up any new classifications
        computeAllMeetingCosts();

        const orgSummary = buildOrgSummary();
        const projectBreakdown = aggregateByProject();
        const teamBreakdown = aggregateByTeam();

        // Build the primary breakdown based on the groupBy parameter
        let breakdown;
        if (groupBy === "team") {
            breakdown = teamBreakdown;
        } else if (groupBy === "category") {
            // Aggregate by meeting category
            const meetings = meetingRepository.findAll();
            const catMap = {};
            for (const m of meetings) {
                if (!m.category || m.costCents === null) continue;
                if (!catMap[m.category]) {
                    catMap[m.category] = {
                        category: m.category,
                        totalCostCents: 0,
                        meetingCount: 0,
                    };
                }
                catMap[m.category].totalCostCents += m.costCents;
                catMap[m.category].meetingCount += 1;
            }
            breakdown = Object.values(catMap).map((c) => ({
                ...c,
                totalCostDollars: (c.totalCostCents / 100).toFixed(2),
            }));
        } else {
            breakdown = projectBreakdown;
        }

        res.status(HTTP_STATUS.OK).json(
            successResponse({
                groupBy,
                dateRange: { from: dateFrom || null, to: dateTo || null },
                summary: {
                    totalCostCents: orgSummary.totalCostCents,
                    totalCostDollars: orgSummary.totalCostDollars,
                    totalMeetings: orgSummary.totalCostedMeetings,
                    pendingReviewCount: orgSummary.pendingReviewCount,
                },
                breakdown,
                orgSummary,
            })
        );
    },
};

module.exports = aiController;
