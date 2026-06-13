/**
 * controllers/meetings.controller.js
 *
 * Handles HTTP for:
 *   GET  /api/v1/meetings
 *   GET  /api/v1/meetings/:id
 *   PATCH /api/v1/meetings/:id/classify
 *   GET  /api/v1/review-queue
 */

const {
    getMeetings,
    getMeetingById,
    overrideMeetingClassification,
    getReviewQueue,
} = require("../services/meetings.service");
const { successResponse } = require("../utils/formatResponse");
const { HTTP_STATUS } = require("../constants");

const meetingsController = {
    /**
     * GET /meetings
     * Supports query filters: project, category, dateFrom, dateTo, reviewStatus
     */
    list(req, res) {
        const meetings = getMeetings(req.query);
        res.status(HTTP_STATUS.OK).json(
            successResponse(meetings, { total: meetings.length })
        );
    },

    /**
     * GET /meetings/:id
     */
    getById(req, res) {
        const meeting = getMeetingById(req.params.id);
        res.status(HTTP_STATUS.OK).json(successResponse(meeting));
    },

    /**
     * PATCH /meetings/:id/classify
     * Body: { project, rationale? }
     * Applies a human override to a meeting's project classification.
     */
    override(req, res) {
        const { project, rationale } = req.body;
        const updated = overrideMeetingClassification(req.params.id, project, rationale);
        res.status(HTTP_STATUS.OK).json(
            successResponse(updated, {
                message: `Meeting reclassified to "${project}" by human override.`,
            })
        );
    },

    /**
     * GET /review-queue
     * Returns all meetings awaiting human classification review.
     */
    reviewQueue(req, res) {
        const queue = getReviewQueue();
        res.status(HTTP_STATUS.OK).json(
            successResponse(queue, {
                total: queue.length,
                note: "These meetings had confidence below the auto-assign threshold.",
            })
        );
    },
};

module.exports = meetingsController;
