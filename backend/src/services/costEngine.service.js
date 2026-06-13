/**
 * services/costEngine.service.js
 *
 * Cost Calculation Engine — orchestrates all cost computations.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * RESPONSIBILITIES
 *   This service is the single entry point for cost data.
 *   It coordinates between repositories and pure utility functions.
 *   It does NOT contain formula logic — that lives in costCalculations.js.
 *   It does NOT format output — that lives in costFormatters.js.
 *
 * LAYER CONTRACT
 *   Repositories → raw records
 *   costCalculations.js → computed numbers (pure functions)
 *   costEngine.service.js → orchestration + persistence
 *   costFormatters.js → display strings
 *   Controllers → HTTP response assembly
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * FORMULA (re-stated for clarity)
 *
 *   Loaded Hourly Rate = (Annual Salary × 1.4) / 2080
 *
 *   Meeting Cost = Duration (hours) × Σ Attendee Loaded Hourly Rates
 *
 *   All values stored as INTEGER CENTS to avoid floating-point drift.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const employeeRepository = require("../repositories/inMemory/employeeRepository");
const meetingRepository = require("../repositories/inMemory/meetingRepository");
const projectRepository = require("../repositories/inMemory/projectRepository");
const config = require("../config");
const logger = require("../utils/logger");

const {
    computeMeetingCostFromAttendees,
    aggregateProjectCosts,
    aggregateEmployeeCosts,
    computeCostLeakage,
    computeTotalHRCost,
    filterMeetingsByDateRange,
} = require("../utils/costCalculations");

const {
    formatMeetingCostResponse,
    formatProjectCostResponse,
    formatEmployeeCostResponse,
    toMoneyObject,
    formatPct,
    leakageSeverityColor,
    budgetStatusColor,
} = require("../utils/costFormatters");

const { confidenceThreshold } = config.costEngine;

// ─────────────────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds the attendees array expected by computeMeetingCostFromAttendees()
 * from a meeting's raw attendeeIds, resolving salary data from the repository.
 *
 * @param {string[]} attendeeIds
 * @returns {object[]}
 */
function resolveAttendees(attendeeIds) {
    return (attendeeIds || []).map((rawId) => {
        const emp = employeeRepository.findByRawId(rawId);
        if (!emp) {
            return {
                id: rawId,
                role: "Unknown",
                team: "Unknown",
                loadedHourlyRateCents: 0,
                excluded: true,
                excludedReason: "No salary record found",
            };
        }
        return {
            id: emp.hashId,           // expose hash, never raw ID
            role: emp.role,
            team: emp.team,
            loadedHourlyRateCents: emp.loadedHourlyRateCents,
            excluded: false,
        };
    });
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Compute and persist costs for all eligible meetings
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Runs the cost engine across all meetings that have a project assignment.
 * Updates each meeting record in-place with costCents and attendeeBreakdown.
 * Idempotent — safe to call multiple times.
 *
 * @returns {{ costed: number, skipped: number, total: number }}
 */
function computeAllMeetingCosts() {
    const meetings = meetingRepository.findAll();
    let costed = 0;
    let skipped = 0;

    for (const meeting of meetings) {
        if (!meeting.project) { skipped++; continue; }

        const attendees = resolveAttendees(meeting.attendeeIds);
        const result = computeMeetingCostFromAttendees(meeting.durationHours, attendees);

        meetingRepository.update(meeting.id, {
            costCents: result.totalCostCents,
            attendeeBreakdown: result.attendeeBreakdown,
            hasUnknownAttendees: result.unresolvedCount > 0,
        });
        costed++;
    }

    logger.info("[CostEngine] computeAllMeetingCosts complete", {
        total: meetings.length, costed, skipped,
    });

    return { total: meetings.length, costed, skipped };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Cost per Meeting
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the HR cost for every meeting, with full attendee breakdown.
 * Triggers cost computation first to ensure all data is fresh.
 *
 * @param {object} filters  { dateFrom?, dateTo?, project?, minCostCents? }
 * @returns {object}  CostPerMeetingReport
 */
function getCostPerMeeting(filters = {}) {
    computeAllMeetingCosts();

    let meetings = meetingRepository.findAll();
    meetings = filterMeetingsByDateRange(meetings, filters.dateFrom, filters.dateTo);

    if (filters.project) {
        meetings = meetings.filter((m) => m.project === filters.project);
    }

    // Split into costed vs uncosted
    const costed = meetings.filter((m) => m.costCents != null);
    const uncosted = meetings.filter((m) => m.costCents == null);

    // Sort by cost descending
    const sorted = [...costed].sort((a, b) => b.costCents - a.costCents);

    const totalCostCents = costed.reduce((s, m) => s + m.costCents, 0);

    const formattedMeetings = sorted.map((m) =>
        formatMeetingCostResponse(
            m.id,
            m.title,
            m.project,
            m.date,
            {
                totalCostCents: m.costCents,
                durationHours: m.durationHours,
                costPerHourCents: m.costCents > 0 && m.durationHours > 0
                    ? Math.round(m.costCents / m.durationHours)
                    : 0,
                attendeeCount: (m.attendeeIds || []).length,
                resolvedCount: (m.attendeeBreakdown || []).filter((a) => !a.excluded).length,
                unresolvedCount: (m.attendeeBreakdown || []).filter((a) => a.excluded).length,
                attendeeBreakdown: m.attendeeBreakdown || [],
            }
        )
    );

    return {
        summary: {
            totalCostCents,
            totalCost: toMoneyObject(totalCostCents),
            costedMeetingCount: costed.length,
            uncostedMeetingCount: uncosted.length,
            totalMeetingCount: meetings.length,
            avgCostPerMeeting: toMoneyObject(
                costed.length > 0 ? Math.round(totalCostCents / costed.length) : 0
            ),
        },
        meetings: formattedMeetings,
        uncostedMeetings: uncosted.map((m) => ({
            meetingId: m.id,
            title: m.title,
            project: m.project,
            reason: m.project ? "Attendees unresolved" : "No project assigned",
            reviewStatus: m.reviewStatus,
        })),
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Cost per Project
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns aggregated HR meeting costs grouped by project, enriched with
 * budget metadata and variance analysis.
 *
 * @param {object} filters  { dateFrom?, dateTo?, category? }
 * @returns {object}  CostPerProjectReport
 */
function getCostPerProject(filters = {}) {
    computeAllMeetingCosts();

    let meetings = meetingRepository.findAll();
    meetings = filterMeetingsByDateRange(meetings, filters.dateFrom, filters.dateTo);

    const costedMeetings = meetings.filter((m) => m.costCents != null && m.project);
    const projectMetadata = projectRepository.findAll();

    let summaries = aggregateProjectCosts(costedMeetings, projectMetadata);

    if (filters.category) {
        summaries = summaries.filter(
            (s) => s.category?.toLowerCase() === filters.category.toLowerCase()
        );
    }

    const sorted = [...summaries].sort((a, b) => b.totalCostCents - a.totalCostCents);
    const totalCostCents = sorted.reduce((s, p) => s + p.totalCostCents, 0);

    const formatted = sorted.map((s) => ({
        ...formatProjectCostResponse(s),
        sharePct: totalCostCents > 0
            ? parseFloat(((s.totalCostCents / totalCostCents) * 100).toFixed(1))
            : 0,
    }));

    // Budget health summary
    const withBudget = sorted.filter((s) => s.budgetCents != null);
    const overBudget = withBudget.filter((s) => s.budgetStatus === "over_budget");
    const atRisk = withBudget.filter((s) => s.budgetStatus === "at_risk");
    const onTrack = withBudget.filter((s) => s.budgetStatus === "on_track");
    const totalBudgetCents = withBudget.reduce((s, p) => s + (p.budgetCents || 0), 0);

    return {
        summary: {
            totalCost: toMoneyObject(totalCostCents),
            projectCount: sorted.length,
            totalBudget: toMoneyObject(totalBudgetCents),
            budgetHealth: {
                overBudget: overBudget.length,
                atRisk: atRisk.length,
                onTrack: onTrack.length,
                noBudget: sorted.length - withBudget.length,
            },
        },
        projects: formatted,
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Cost per Employee
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns per-employee meeting cost summary — how much of each person's
 * loaded salary is being spent in meetings, broken down by project.
 *
 * @param {object} filters  { dateFrom?, dateTo?, team? }
 * @returns {object}  CostPerEmployeeReport
 */
function getCostPerEmployee(filters = {}) {
    computeAllMeetingCosts();

    let meetings = meetingRepository.findAll();
    meetings = filterMeetingsByDateRange(meetings, filters.dateFrom, filters.dateTo);

    const costedMeetings = meetings.filter((m) => m.costCents != null);
    let summaries = aggregateEmployeeCosts(costedMeetings);

    if (filters.team) {
        summaries = summaries.filter(
            (s) => s.team?.toLowerCase() === filters.team.toLowerCase()
        );
    }

    const sorted = [...summaries].sort((a, b) => b.totalMeetingCostCents - a.totalMeetingCostCents);
    const totalCostCents = sorted.reduce((s, e) => s + e.totalMeetingCostCents, 0);

    const formatted = sorted.map((s) => ({
        ...formatEmployeeCostResponse(s),
        sharePct: totalCostCents > 0
            ? parseFloat(((s.totalMeetingCostCents / totalCostCents) * 100).toFixed(1))
            : 0,
    }));

    // Team rollup
    const teamMap = {};
    for (const emp of sorted) {
        const t = emp.team || "Unknown";
        if (!teamMap[t]) teamMap[t] = { team: t, totalCostCents: 0, headcount: 0, meetingHours: 0 };
        teamMap[t].totalCostCents += emp.totalMeetingCostCents;
        teamMap[t].headcount += 1;
        teamMap[t].meetingHours += emp.totalMeetingHours;
    }

    const teamRollup = Object.values(teamMap)
        .sort((a, b) => b.totalCostCents - a.totalCostCents)
        .map((t) => ({
            team: t.team,
            headcount: t.headcount,
            totalCost: toMoneyObject(t.totalCostCents),
            avgCostPerPerson: toMoneyObject(
                t.headcount > 0 ? Math.round(t.totalCostCents / t.headcount) : 0
            ),
            totalMeetingHours: parseFloat(t.meetingHours.toFixed(2)),
        }));

    return {
        summary: {
            totalCost: toMoneyObject(totalCostCents),
            employeeCount: sorted.length,
            avgCostPerEmployee: toMoneyObject(
                sorted.length > 0 ? Math.round(totalCostCents / sorted.length) : 0
            ),
        },
        employees: formatted,
        teamRollup,
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Total HR Cost
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the organisation-wide total HR meeting cost.
 * Includes all sub-totals, KPIs, leakage summary, and top lists.
 *
 * @param {object} filters  { dateFrom?, dateTo? }
 * @returns {object}  TotalHRCostReport
 */
function getTotalHRCost(filters = {}) {
    computeAllMeetingCosts();

    let allMeetings = meetingRepository.findAll();
    allMeetings = filterMeetingsByDateRange(allMeetings, filters.dateFrom, filters.dateTo);

    const costedMeetings = allMeetings.filter((m) => m.costCents != null);
    const projectMetadata = projectRepository.findAll();

    const projectSummaries = aggregateProjectCosts(costedMeetings, projectMetadata);
    const employeeSummaries = aggregateEmployeeCosts(costedMeetings);

    const totalCostCents = costedMeetings.reduce((s, m) => s + m.costCents, 0);
    const leakage = computeCostLeakage(allMeetings, totalCostCents);
    const totals = computeTotalHRCost(
        costedMeetings, allMeetings, leakage, projectSummaries, employeeSummaries
    );

    // Classification health
    const autoClassified = allMeetings.filter(
        (m) => m.classifiedBy === "AI" && (m.confidence || 0) >= confidenceThreshold
    ).length;

    return {
        summary: {
            period: {
                dateFrom: filters.dateFrom || null,
                dateTo: filters.dateTo || null,
            },
            totalMeetings: allMeetings.length,
            costedMeetings: costedMeetings.length,
            uncostedMeetings: allMeetings.length - costedMeetings.length,
            totalCost: toMoneyObject(totals.totals.totalCostCents),
            avgCostPerMeeting: toMoneyObject(totals.totals.avgCostPerMeetingCents),
            avgMeetingDurationHours: totals.totals.avgDurationHours,
            totalMeetingHours: totals.totals.totalDurationHours,
            costPerHour: toMoneyObject(totals.totals.costPerHourCents),
        },
        leakage: {
            totalLeakage: toMoneyObject(leakage.summary.totalLeakageCents),
            leakageRatePct: leakage.summary.leakageRatePct,
            leakageRateDisplay: formatPct(leakage.summary.leakageRatePct),
            severity: leakage.summary.leakageSeverity,
            severityColor: leakageSeverityColor(leakage.summary.leakageSeverity),
            breakdown: {
                unclassified: {
                    cost: toMoneyObject(leakage.sources.unclassified.costCents),
                    count: leakage.sources.unclassified.count,
                },
                pendingReview: {
                    cost: toMoneyObject(leakage.sources.pendingReview.costCents),
                    count: leakage.sources.pendingReview.count,
                },
                adminOverhead: {
                    cost: toMoneyObject(leakage.sources.adminOverhead.costCents),
                    pct: leakage.sources.adminOverhead.pct,
                    count: leakage.sources.adminOverhead.count,
                },
                unknownAttendees: {
                    affectedMeetings: leakage.sources.unknownAttendees.affectedMeetingCount,
                    note: leakage.sources.unknownAttendees.note,
                },
            },
        },
        classificationHealth: {
            autoClassifiedCount: autoClassified,
            pendingReviewCount: allMeetings.filter((m) => m.reviewStatus === "PENDING").length,
            autoClassificationRate: allMeetings.length > 0
                ? formatPct(Math.round((autoClassified / allMeetings.length) * 100))
                : "0.0%",
        },
        topProjects: (totals.topProjects || []).map((p) => ({
            projectName: p.projectName,
            cost: toMoneyObject(p.totalCostCents),
            meetingCount: p.meetingCount,
            budget: p.budgetStatus
                ? { status: p.budgetStatus, color: budgetStatusColor(p.budgetStatus) }
                : null,
        })),
        topEmployees: (totals.topEmployees || []).map((e) => ({
            attendeeId: e.attendeeId,
            role: e.role,
            team: e.team,
            totalMeetingCost: toMoneyObject(e.totalMeetingCostCents),
            meetingCount: e.meetingCount,
        })),
        costByDayOfWeek: (totals.costByDayOfWeek || []).map((d) => ({
            dayName: d.dayName,
            dayIndex: d.dayIndex,
            cost: toMoneyObject(d.totalCostCents),
            meetingCount: d.meetingCount,
        })),
        mostExpensiveMeeting: totals.mostExpensiveMeeting
            ? {
                ...totals.mostExpensiveMeeting,
                cost: toMoneyObject(totals.mostExpensiveMeeting.costCents),
            }
            : null,
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Cost Leakage Report
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the full cost leakage report with itemised leakage sources.
 *
 * @param {object} filters              { dateFrom?, dateTo?, overheadProjects? }
 * @returns {object}  CostLeakageReport
 */
function getCostLeakage(filters = {}) {
    computeAllMeetingCosts();

    let allMeetings = meetingRepository.findAll();
    allMeetings = filterMeetingsByDateRange(allMeetings, filters.dateFrom, filters.dateTo);

    const costedMeetings = allMeetings.filter((m) => m.costCents != null);
    const totalCostCents = costedMeetings.reduce((s, m) => s + m.costCents, 0);
    const overheadProjects = filters.overheadProjects || ["General Admin"];

    const leakage = computeCostLeakage(allMeetings, totalCostCents, overheadProjects);

    return {
        summary: {
            accountedCost: toMoneyObject(leakage.summary.accountedCostCents),
            totalLeakage: toMoneyObject(leakage.summary.totalLeakageCents),
            totalHRCost: toMoneyObject(leakage.summary.totalHrMeetingCostCents),
            leakageRatePct: leakage.summary.leakageRatePct,
            leakageRateDisplay: formatPct(leakage.summary.leakageRatePct),
            severity: leakage.summary.leakageSeverity,
            severityColor: leakageSeverityColor(leakage.summary.leakageSeverity),
            interpretation: buildLeakageInterpretation(
                leakage.summary.leakageSeverity,
                leakage.summary.leakageRatePct,
                leakage.sources
            ),
        },
        sources: {
            unclassified: {
                label: "Unclassified Meetings",
                description: "Meetings with no project assignment that cannot be attributed to productive work.",
                cost: toMoneyObject(leakage.sources.unclassified.costCents),
                count: leakage.sources.unclassified.count,
                items: leakage.sources.unclassified.meetings.map((m) => ({
                    ...m,
                    estimatedCost: toMoneyObject(m.estimatedCostCents),
                })),
            },
            pendingReview: {
                label: "Pending Human Review",
                description: "Meetings where AI confidence was too low for auto-attribution. Cost is uncertain.",
                cost: toMoneyObject(leakage.sources.pendingReview.costCents),
                count: leakage.sources.pendingReview.count,
                items: leakage.sources.pendingReview.meetings.map((m) => ({
                    ...m,
                    estimatedCost: toMoneyObject(m.estimatedCostCents),
                })),
            },
            adminOverhead: {
                label: "Administrative Overhead",
                description: "Meetings attributed to administrative projects (All-Hands, 1:1s). High overhead reduces project ROI.",
                cost: toMoneyObject(leakage.sources.adminOverhead.costCents),
                pct: leakage.sources.adminOverhead.pct,
                count: leakage.sources.adminOverhead.count,
                items: leakage.sources.adminOverhead.meetings.map((m) => ({
                    ...m,
                    cost: toMoneyObject(m.costCents),
                })),
            },
            unknownAttendees: {
                label: "Unresolved Attendees",
                description: "Meetings where one or more attendees have no salary record. Their cost contribution is unknown.",
                affectedCount: leakage.sources.unknownAttendees.affectedMeetingCount,
                note: leakage.sources.unknownAttendees.note,
                items: leakage.sources.unknownAttendees.meetings,
            },
        },
        recommendations: buildLeakageRecommendations(leakage),
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// Leakage interpretation helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds a plain-English interpretation of the leakage report.
 */
function buildLeakageInterpretation(severity, ratePct, sources) {
    const lines = [];

    if (severity === "healthy") {
        lines.push(`Leakage rate of ${ratePct}% is within healthy limits. Most meeting cost is attributed to projects.`);
    } else if (severity === "moderate") {
        lines.push(`Leakage rate of ${ratePct}% is moderate. Resolving pending review items would improve cost visibility.`);
    } else if (severity === "high") {
        lines.push(`Leakage rate of ${ratePct}% is high. A significant portion of meeting HR cost cannot be attributed to productive work.`);
    } else {
        lines.push(`Leakage rate of ${ratePct}% is critical. Most meeting cost is unaccounted for.`);
    }

    if (sources.pendingReview.count > 0) {
        lines.push(`${sources.pendingReview.count} meeting(s) are pending human review and contributing to leakage.`);
    }
    if (sources.unclassified.count > 0) {
        lines.push(`${sources.unclassified.count} meeting(s) have no project assignment.`);
    }

    return lines.join(" ");
}

/**
 * Returns a prioritised list of actionable recommendations based on the leakage sources.
 */
function buildLeakageRecommendations(leakage) {
    const recs = [];

    if (leakage.sources.pendingReview.count > 0) {
        recs.push({
            priority: "high",
            action: "Resolve Review Queue",
            detail: `${leakage.sources.pendingReview.count} meeting(s) need manual project assignment. Resolving them will improve cost attribution accuracy.`,
            impact: toMoneyObject(leakage.sources.pendingReview.costCents),
        });
    }

    if (leakage.sources.unclassified.count > 0) {
        recs.push({
            priority: "high",
            action: "Assign Unclassified Meetings",
            detail: `${leakage.sources.unclassified.count} meeting(s) have no project assignment. Add descriptions to help AI classify them automatically.`,
            impact: toMoneyObject(leakage.sources.unclassified.costCents),
        });
    }

    if (leakage.sources.adminOverhead.pct > 20) {
        recs.push({
            priority: "medium",
            action: "Reduce Administrative Meeting Load",
            detail: `${leakage.sources.adminOverhead.pct}% of meeting cost is administrative overhead. Consider async updates for information-only meetings.`,
            impact: toMoneyObject(leakage.sources.adminOverhead.costCents),
        });
    }

    if (leakage.sources.unknownAttendees.affectedMeetingCount > 0) {
        recs.push({
            priority: "medium",
            action: "Upload Missing Salary Data",
            detail: `${leakage.sources.unknownAttendees.affectedMeetingCount} meeting(s) have attendees with no salary record. Upload complete salary data to resolve cost gaps.`,
            impact: null,
        });
    }

    return recs;
}

// ─────────────────────────────────────────────────────────────────────────────
// Legacy exports (kept for backward compatibility with existing controllers)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @deprecated Use getCostPerProject() for the full structured report.
 * Kept to avoid breaking existing ai.controller.js references.
 */
function aggregateByProject(meetings) {
    const allMeetings = meetings || meetingRepository.findAll();
    const costed = allMeetings.filter((m) => m.costCents != null && m.project);
    return aggregateProjectCosts(costed).map((p) => ({
        project: p.projectName,
        totalCostCents: p.totalCostCents,
        meetingCount: p.meetingCount,
        totalDurationHours: p.totalDurationHours,
        avgCostPerMeetingCents: p.avgCostPerMeetingCents,
        totalCostDollars: (p.totalCostCents / 100).toFixed(2),
        avgCostPerMeetingDollars: (p.avgCostPerMeetingCents / 100).toFixed(2),
    }));
}

/**
 * @deprecated Use getCostPerEmployee() for the full structured report.
 */
function aggregateByTeam() {
    const meetings = meetingRepository.findAll();
    const costed = meetings.filter((m) => m.costCents != null);
    const empSummaries = aggregateEmployeeCosts(costed);
    const teamMap = {};
    for (const e of empSummaries) {
        const t = e.team || "Unknown";
        if (!teamMap[t]) teamMap[t] = { team: t, totalContributionCents: 0, meetingHours: 0, meetingCount: 0 };
        teamMap[t].totalContributionCents += e.totalMeetingCostCents;
        teamMap[t].meetingHours += e.totalMeetingHours;
        teamMap[t].meetingCount += e.meetingCount;
    }
    return Object.values(teamMap).map((t) => ({
        ...t,
        totalContributionDollars: (t.totalContributionCents / 100).toFixed(2),
    }));
}

/**
 * @deprecated Use getTotalHRCost() for the full structured report.
 */
function buildOrgSummary() {
    const meetings = meetingRepository.findAll();
    const costed = meetings.filter((m) => m.costCents != null);
    const pending = meetings.filter((m) => m.reviewStatus === "PENDING");
    const totalCostCents = costed.reduce((s, m) => s + m.costCents, 0);
    const projectBreakdown = aggregateByProject(costed);
    const autoClassified = meetings.filter(
        (m) => m.classifiedBy === "AI" && (m.confidence || 0) >= confidenceThreshold
    ).length;

    return {
        totalMeetings: meetings.length,
        totalCostedMeetings: costed.length,
        pendingReviewCount: pending.length,
        totalCostCents,
        totalCostDollars: (totalCostCents / 100).toFixed(2),
        avgCostPerMeetingCents: costed.length > 0 ? Math.round(totalCostCents / costed.length) : 0,
        classificationHealth: {
            autoClassifiedCount: autoClassified,
            pendingReviewCount: pending.length,
            autoClassificationRate: meetings.length > 0
                ? `${Math.round((autoClassified / meetings.length) * 100)}%`
                : "0%",
        },
        topProjects: [...projectBreakdown]
            .sort((a, b) => b.totalCostCents - a.totalCostCents)
            .slice(0, 5),
    };
}

/**
 * @deprecated Use getCostPerMeeting() — kept for backward compat.
 */
function computeMeetingCost(meeting) {
    const attendees = resolveAttendees(meeting.attendeeIds);
    const result = computeMeetingCostFromAttendees(meeting.durationHours, attendees);
    return {
        costCents: result.totalCostCents,
        attendeeBreakdown: result.attendeeBreakdown,
        hasUnknownAttendees: result.unresolvedCount > 0,
    };
}

module.exports = {
    // ── New structured API ────────────────────────────────────────────────────
    computeAllMeetingCosts,
    getCostPerMeeting,
    getCostPerProject,
    getCostPerEmployee,
    getTotalHRCost,
    getCostLeakage,
    // ── Legacy (backward compat) ──────────────────────────────────────────────
    computeMeetingCost,
    aggregateByProject,
    aggregateByTeam,
    buildOrgSummary,
};
