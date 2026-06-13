/**
 * controllers/attribution.controller.js
 *
 * Handles HTTP for:
 *   POST /api/v1/attribute-meeting
 *
 * Thin controller — extracts validated request data,
 * calls the attribution service, and formats the response.
 * Zero business logic here.
 */

const { attributeMeeting } = require("../services/attribution.service");
const { successResponse } = require("../utils/formatResponse");
const { HTTP_STATUS } = require("../constants");

const attributionController = {
    /**
     * POST /attribute-meeting
     *
     * Body (validated by attributionRequestSchema):
     *   {
     *     meeting: {
     *       id, title, description, durationHours, attendees[]
     *     },
     *     projects?: ProjectContext[],       // optional override
     *     confidenceThreshold?: number       // optional override
     *   }
     *
     * Response:
     *   {
     *     meetingId, projectId, projectName,
     *     confidenceScore, isAnomaly, reasoning,
     *     anomalyDetails, classifiedAt, classifiedBy, routedTo
     *   }
     */
    async attribute(req, res) {
        const { meeting, projects, confidenceThreshold } = req.body;

        const result = await attributeMeeting(meeting, projects, confidenceThreshold);

        // Choose HTTP status based on routing outcome
        // AUTO_ASSIGNED → 200 OK
        // REVIEW_QUEUE  → 200 OK with isAnomaly flag (client reads routedTo)
        // UNCLASSIFIED  → 200 OK (not a server error — the AI made a decision)
        const ROUTING_MESSAGES = {
            AUTO_ASSIGNED: `Meeting attributed to "${result.projectName}" automatically.`,
            REVIEW_QUEUE: "Meeting flagged for human review due to low confidence or ambiguity.",
            UNCLASSIFIED: "Meeting could not be attributed. Awaiting manual classification.",
        };

        res.status(HTTP_STATUS.OK).json(
            successResponse(result, {
                routedTo: result.routedTo,
                message: ROUTING_MESSAGES[result.routedTo],
            })
        );
    },
};

module.exports = attributionController;
