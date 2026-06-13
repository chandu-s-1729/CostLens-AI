/**
 * services/projects.service.js
 *
 * Business logic for project reads and project cost aggregation.
 * Joins project metadata (from projectRepository) with cost data
 * (from costEngine) into enriched project objects.
 */

const projectRepository = require("../repositories/inMemory/projectRepository");
const meetingRepository = require("../repositories/inMemory/meetingRepository");
const { aggregateByProject } = require("./costEngine.service");
const { NotFoundError } = require("../errors");

/**
 * Returns all projects enriched with their aggregated meeting cost.
 *
 * @returns {object[]} EnrichedProject[]
 */
function getProjects() {
    const projects = projectRepository.findAll();
    const costByProject = aggregateByProject();

    // Build a lookup map: project name → cost summary
    const costMap = {};
    for (const c of costByProject) {
        costMap[c.project] = c;
    }

    return projects.map((p) => {
        const cost = costMap[p.name] || {
            totalCostCents: 0,
            meetingCount: 0,
            totalDurationHours: 0,
            avgCostPerMeetingCents: 0,
            totalCostDollars: "0.00",
            avgCostPerMeetingDollars: "0.00",
        };

        const budgetRemainingCents =
            p.budgetCents !== null
                ? p.budgetCents - cost.totalCostCents
                : null;

        const budgetUtilizationPct =
            p.budgetCents && p.budgetCents > 0
                ? Math.round((cost.totalCostCents / p.budgetCents) * 100)
                : null;

        return {
            ...p,
            budgetDollars: p.budgetCents ? (p.budgetCents / 100).toFixed(2) : null,
            totalCostCents: cost.totalCostCents,
            totalCostDollars: cost.totalCostDollars,
            meetingCount: cost.meetingCount,
            totalDurationHours: cost.totalDurationHours,
            avgCostPerMeetingCents: cost.avgCostPerMeetingCents,
            avgCostPerMeetingDollars: cost.avgCostPerMeetingDollars,
            budgetRemainingCents,
            budgetRemainingDollars:
                budgetRemainingCents !== null
                    ? (budgetRemainingCents / 100).toFixed(2)
                    : null,
            budgetUtilizationPct,
            budgetStatus:
                budgetUtilizationPct === null
                    ? "no_budget"
                    : budgetUtilizationPct >= 100
                        ? "over_budget"
                        : budgetUtilizationPct >= 80
                            ? "at_risk"
                            : "on_track",
        };
    });
}

/**
 * Returns a single project by ID, enriched with cost data.
 * @param {string} id
 * @throws {NotFoundError}
 */
function getProjectById(id) {
    const project = projectRepository.findById(id);
    if (!project) throw new NotFoundError("Project");

    const meetings = meetingRepository.findByProject(project.name);
    const costSummaries = aggregateByProject(meetings);
    const cost = costSummaries[0] || {
        totalCostCents: 0,
        meetingCount: 0,
        totalDurationHours: 0,
        avgCostPerMeetingCents: 0,
        totalCostDollars: "0.00",
    };

    return {
        ...project,
        budgetDollars: project.budgetCents
            ? (project.budgetCents / 100).toFixed(2)
            : null,
        meetings,
        costSummary: cost,
    };
}

module.exports = { getProjects, getProjectById };
