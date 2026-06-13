/**
 * services/meetings.service.js
 *
 * Business logic for meeting reads, filtering, and manual overrides.
 * Thin layer over meetingRepository — delegates storage, handles business rules.
 */

const meetingRepository = require("../repositories/inMemory/meetingRepository");
const { NotFoundError } = require("../errors");
const { CLASSIFICATION_SOURCE, REVIEW_STATUS } = require("../constants");
const logger = require("../utils/logger");

/**
 * Returns all meetings, optionally filtered.
 *
 * @param {object} filters   { projectId, dateFrom, dateTo, reviewStatus }
 * @returns {object[]}
 */
function getMeetings(filters = {}) {
    let meetings = meetingRepository.findAll();

    if (filters.dateFrom || filters.dateTo) {
        meetings = meetingRepository.findByDateRange(filters.dateFrom, filters.dateTo);
    }

    if (filters.project) {
        meetings = meetings.filter((m) => m.project === filters.project);
    }

    if (filters.reviewStatus) {
        meetings = meetings.filter((m) => m.reviewStatus === filters.reviewStatus);
    }

    if (filters.category) {
        meetings = meetings.filter((m) => m.category === filters.category);
    }

    return meetings;
}

/**
 * Returns a single meeting by ID.
 * @param {string} id
 * @throws {NotFoundError}
 */
function getMeetingById(id) {
    const meeting = meetingRepository.findById(id);
    if (!meeting) throw new NotFoundError("Meeting");
    return meeting;
}

/**
 * Applies a human classification override to a meeting.
 * Updates the meeting's project, review status, and classification source.
 *
 * @param {string} id        Meeting ID
 * @param {string} project   New project name
 * @param {string} [rationale]
 * @throws {NotFoundError}
 */
function overrideMeetingClassification(id, project, rationale) {
    const meeting = meetingRepository.findById(id);
    if (!meeting) throw new NotFoundError("Meeting");

    const updated = meetingRepository.update(id, {
        project,
        classifiedBy: CLASSIFICATION_SOURCE.HUMAN,
        reviewStatus: REVIEW_STATUS.OVERRIDDEN,
        rationale: rationale || `Manually assigned to ${project}.`,
        overriddenAt: new Date().toISOString(),
    });

    logger.info("[MeetingsService] Manual override applied", {
        meetingId: id,
        newProject: project,
    });

    return updated;
}

/**
 * Returns all meetings pending human review.
 */
function getReviewQueue() {
    return meetingRepository.findPendingReview();
}

module.exports = {
    getMeetings,
    getMeetingById,
    overrideMeetingClassification,
    getReviewQueue,
};
