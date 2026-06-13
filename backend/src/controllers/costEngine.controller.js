/**
 * controllers/costEngine.controller.js
 *
 * Handles HTTP for the 5 Cost Calculation Engine endpoints.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * ROUTES HANDLED
 *   GET /api/v1/cost/meetings    → cost per meeting
 *   GET /api/v1/cost/projects    → cost per project (with budget variance)
 *   GET /api/v1/cost/employees   → cost per employee (with project breakdown)
 *   GET /api/v1/cost/total       → total HR cost (org-wide KPIs + leakage)
 *   GET /api/v1/cost/leakage     → detailed cost leakage report
 *
 * CONTROLLER CONTRACT
 *   - Extract validated query params from req.query
 *   - Call the appropriate service function
 *   - Wrap result in the standard response envelope
 *   - No business logic here — that lives in the service layer
 * ─────────────────────────────────────────────────────────────────────────────
 */

const {
    getCostPerMeeting,
    getCostPerProject,
    getCostPerEmployee,
    getTotalHRCost,
    getCostLeakage,
} = require("../services/costEngine.service");

const { successResponse } = require("../utils/formatResponse");
const { HTTP_STATUS } = require("../constants");

const costEngineController = {

    /**
     * GET /cost/meetings
     *
     * Returns HR cost for every meeting, sorted by cost descending.
     * Each meeting includes full attendee breakdown with individual contributions.
     *
     * Query params (all optional):
     *   project      — filter to one project
     *   dateFrom     — ISO date range start
     *   dateTo       — ISO date range end
     *   minCostCents — minimum meeting cost filter (integer cents)
     *   maxCostCents — maximum meeting cost filter (integer cents)
     */
    costPerMeeting(req, res) {
        const { dateFrom, dateTo, project, minCostCents, maxCostCents } = req.query;

        let report = getCostPerMeeting({ dateFrom, dateTo, project });

        // Apply optional cost range filter after service returns
        if (minCostCents != null || maxCostCents != null) {
            report.meetings = report.meetings.filter((m) => {
                const c = m.cost.cents;
                if (minCostCents != null && c < minCostCents) return false;
                if (maxCostCents != null && c > maxCostCents) return false;
                return true;
            });
        }

        res.status(HTTP_STATUS.OK).json(
            successResponse(report, {
                total: report.meetings.length,
                filters: { dateFrom, dateTo, project, minCostCents, maxCostCents },
            })
        );
    },

    /**
     * GET /cost/projects
     *
     * Returns aggregated meeting HR cost per project, with:
     *   - Budget allocated vs spent
     *   - Budget variance (over/under)
     *   - Budget utilisation percentage
     *   - Top contributing attendees per project
     *
     * Query params (all optional):
     *   category — filter to one project category
     *   dateFrom / dateTo — date range
     */
    costPerProject(req, res) {
        const { dateFrom, dateTo, category } = req.query;

        const report = getCostPerProject({ dateFrom, dateTo, category });

        res.status(HTTP_STATUS.OK).json(
            successResponse(report, {
                total: report.projects.length,
                filters: { dateFrom, dateTo, category },
            })
        );
    },

    /**
     * GET /cost/employees
     *
     * Returns per-employee meeting cost summary showing how much of each
     * person's loaded salary is spent in meetings.
     *
     * Includes:
     *   - Total meeting cost per person
     *   - Meeting hours
     *   - Projects they've contributed cost to
     *   - Team rollup summary
     *
     * Query params (all optional):
     *   team     — filter to one team
     *   dateFrom / dateTo — date range
     */
    costPerEmployee(req, res) {
        const { dateFrom, dateTo, team } = req.query;

        const report = getCostPerEmployee({ dateFrom, dateTo, team });

        res.status(HTTP_STATUS.OK).json(
            successResponse(report, {
                total: report.employees.length,
                filters: { dateFrom, dateTo, team },
            })
        );
    },

    /**
     * GET /cost/total
     *
     * Returns the organisation-wide HR meeting cost overview.
     *
     * Includes:
     *   - Total cost, meeting count, duration
     *   - Leakage summary (rate + severity)
     *   - Classification health
     *   - Top 5 most expensive projects + employees
     *   - Cost by day of week
     *   - Most expensive single meeting
     *
     * Query params (all optional):
     *   dateFrom / dateTo — date range
     */
    totalHRCost(req, res) {
        const { dateFrom, dateTo } = req.query;

        const report = getTotalHRCost({ dateFrom, dateTo });

        res.status(HTTP_STATUS.OK).json(
            successResponse(report, {
                filters: { dateFrom, dateTo },
            })
        );
    },

    /**
     * GET /cost/leakage
     *
     * Returns the full itemised cost leakage report with:
     *   - Leakage rate and severity
     *   - Per-source breakdown (unclassified, pending review, admin overhead,
     *     unknown attendees)
     *   - Prioritised recommendations to reduce leakage
     *   - Plain-English interpretation
     *
     * Query params (all optional):
     *   dateFrom / dateTo    — date range
     *   overheadProjects     — comma-separated project names treated as overhead
     *                          (default: "General Admin")
     */
    costLeakage(req, res) {
        const { dateFrom, dateTo, overheadProjects } = req.query;

        const report = getCostLeakage({ dateFrom, dateTo, overheadProjects });

        res.status(HTTP_STATUS.OK).json(
            successResponse(report, {
                filters: { dateFrom, dateTo, overheadProjects },
            })
        );
    },
};

module.exports = costEngineController;
