/**
 * utils/costCalculations.js
 *
 * Pure cost calculation functions.
 *
 * DESIGN PRINCIPLES
 *   1. PURE FUNCTIONS — no side effects, no I/O, no module state.
 *   2. INTEGER CENTS — all monetary values are integers in cents.
 *   3. FORMULA CONSTANTS — injected by callers, not hardcoded here.
 *   4. EXPLICIT EDGE CASES — zero duration, missing employees, overlaps.
 *
 * CORE FORMULA
 *   Loaded Hourly Rate = (Annual Salary × Loaded Cost Multiplier) / Annual Working Hours
 *   Meeting Cost = Duration (hours) × Σ (Attendee Loaded Hourly Rates)
 *
 * COST LEAKAGE DEFINITION
 *   Cost leakage = HR spend on meetings that:
 *     (a) cannot be attributed to any project (unclassified), OR
 *     (b) are under human review (ambiguous), OR
 *     (c) belong to General Admin / non-productive overhead
 *   Leakage Rate (%) = (Leaked Cost / Total Meeting Cost) × 100
 */

// ─────────────────────────────────────────────────────────────────────────────
// Rate Calculations
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Computes the loaded hourly rate in cents for one employee.
 * @param {number} annualSalaryCents
 * @param {number} loadedCostMultiplier  e.g. 1.4
 * @param {number} annualWorkingHours    e.g. 2080
 * @returns {number} Integer cents per hour
 */
function computeLoadedHourlyRate(annualSalaryCents, loadedCostMultiplier, annualWorkingHours) {
    if (annualSalaryCents <= 0) return 0;
    if (annualWorkingHours <= 0) throw new Error("annualWorkingHours must be positive");
    return Math.round((annualSalaryCents * loadedCostMultiplier) / annualWorkingHours);
}

/**
 * Computes the cost contribution of a single attendee for one meeting.
 * @param {number} loadedHourlyRateCents
 * @param {number} durationHours
 * @returns {number} Integer cents
 */
function computeAttendeeContribution(loadedHourlyRateCents, durationHours) {
    if (durationHours <= 0) return 0;
    return Math.round(loadedHourlyRateCents * durationHours);
}

// ─────────────────────────────────────────────────────────────────────────────
// Meeting Cost
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Computes the full HR cost of a meeting from its attendee breakdown.
 * @param {number}   durationHours
 * @param {object[]} attendees  Array of { id, loadedHourlyRateCents, role, team }
 * @returns {object} MeetingCostResult
 */
function computeMeetingCostFromAttendees(durationHours, attendees) {
    if (!Array.isArray(attendees) || attendees.length === 0) {
        return {
            totalCostCents: 0, durationHours,
            attendeeCount: 0, resolvedCount: 0, unresolvedCount: 0,
            costPerHourCents: 0, attendeeBreakdown: [],
        };
    }

    let totalCostCents = 0;
    let costPerHourCents = 0;
    let resolvedCount = 0;
    let unresolvedCount = 0;
    const attendeeBreakdown = [];

    for (const att of attendees) {
        const isResolved = att.loadedHourlyRateCents > 0 && !att.excluded;

        if (!isResolved) {
            unresolvedCount++;
            attendeeBreakdown.push({
                attendeeId: att.id || att.attendeeId,
                role: att.role || "Unknown",
                team: att.team || "Unknown",
                loadedHourlyRateCents: 0,
                loadedDailyRateCents: 0,
                contributionCents: 0,
                contributionPct: 0,
                excluded: true,
                excludedReason: att.excludedReason || "No salary record found",
            });
            continue;
        }

        const contributionCents = computeAttendeeContribution(att.loadedHourlyRateCents, durationHours);
        totalCostCents += contributionCents;
        costPerHourCents += att.loadedHourlyRateCents;
        resolvedCount++;

        attendeeBreakdown.push({
            attendeeId: att.id || att.attendeeId,
            role: att.role || "Unknown",
            team: att.team || "Unknown",
            loadedHourlyRateCents: att.loadedHourlyRateCents,
            loadedDailyRateCents: Math.round(att.loadedHourlyRateCents * 8),
            contributionCents,
            contributionPct: 0,
            excluded: false,
            excludedReason: null,
        });
    }

    if (totalCostCents > 0) {
        for (const entry of attendeeBreakdown) {
            if (!entry.excluded) {
                entry.contributionPct = Number.parseFloat(
                    ((entry.contributionCents / totalCostCents) * 100).toFixed(1)
                );
            }
        }
    }

    return {
        totalCostCents, durationHours,
        attendeeCount: attendees.length, resolvedCount, unresolvedCount,
        costPerHourCents, attendeeBreakdown,
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// Project Cost Aggregation — private helper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Updates per-attendee contribution tracking within a project entry.
 * Extracted to reduce cognitive complexity of aggregateProjectCosts.
 */
function updateAttendeeContributions(projectEntry, meeting) {
    if (!Array.isArray(meeting.attendeeBreakdown)) return;
    for (const att of meeting.attendeeBreakdown) {
        if (att.excluded) continue;
        const key = att.attendeeId;
        if (!projectEntry.attendeeContributions[key]) {
            projectEntry.attendeeContributions[key] = {
                attendeeId: key,
                role: att.role,
                team: att.team,
                totalContributionCents: 0,
                meetingCount: 0,
            };
        }
        projectEntry.attendeeContributions[key].totalContributionCents += att.contributionCents;
        projectEntry.attendeeContributions[key].meetingCount++;
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Project Cost Aggregation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Aggregates costed meetings into per-project summaries with budget enrichment.
 * @param {object[]} costedMeetings
 * @param {object[]} projectMetadata
 * @returns {object[]} ProjectCostSummary[]
 */
function aggregateProjectCosts(costedMeetings, projectMetadata = []) {
    const projectMap = {};

    for (const meeting of costedMeetings) {
        if (!meeting.project || meeting.costCents == null) continue;

        if (!projectMap[meeting.project]) {
            projectMap[meeting.project] = {
                projectName: meeting.project,
                projectId: null,
                category: meeting.category || "Unknown",
                totalCostCents: 0,
                meetingCount: 0,
                totalDurationHours: 0,
                meetingIds: [],
                attendeeContributions: {},
            };
        }

        const p = projectMap[meeting.project];
        p.totalCostCents += meeting.costCents;
        p.meetingCount++;
        p.totalDurationHours = Number.parseFloat(
            (p.totalDurationHours + meeting.durationHours).toFixed(2)
        );
        p.meetingIds.push(meeting.id);
        updateAttendeeContributions(p, meeting);
    }

    const metaMap = {};
    for (const meta of projectMetadata) {
        metaMap[meta.name] = meta;
    }

    return Object.values(projectMap).map((p) => {
        const meta = metaMap[p.projectName] || {};
        const avgCostPerMeetingCents =
            p.meetingCount > 0 ? Math.round(p.totalCostCents / p.meetingCount) : 0;
        const avgCostPerHourCents =
            p.totalDurationHours > 0
                ? Math.round(p.totalCostCents / p.totalDurationHours)
                : 0;

        const budgetCents = meta.budgetCents || null;
        const hasBudget = budgetCents != null;
        const budgetVarianceCents = hasBudget ? p.totalCostCents - budgetCents : null;
        const budgetUtilizationPct =
            hasBudget && budgetCents > 0
                ? Number.parseFloat(((p.totalCostCents / budgetCents) * 100).toFixed(1))
                : null;

        return {
            projectId: meta.id || null,
            projectName: p.projectName,
            category: meta.category || p.category,
            team: meta.team || null,
            totalCostCents: p.totalCostCents,
            meetingCount: p.meetingCount,
            totalDurationHours: p.totalDurationHours,
            avgCostPerMeetingCents,
            avgCostPerHourCents,
            budgetCents,
            budgetVarianceCents,
            budgetUtilizationPct,
            budgetStatus: classifyBudgetStatus(budgetUtilizationPct),
            topAttendees: Object.values(p.attendeeContributions)
                .sort((a, b) => b.totalContributionCents - a.totalContributionCents)
                .slice(0, 5),
        };
    });
}

// ─────────────────────────────────────────────────────────────────────────────
// Employee Cost Aggregation — private helper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Updates the per-project cost breakdown within an employee accumulator.
 * Extracted to reduce cognitive complexity of aggregateEmployeeCosts.
 */
function updateEmployeeProjectMap(empEntry, meeting, att) {
    if (!meeting.project) return;
    empEntry.projectsInvolved.add(meeting.project);

    if (!empEntry.meetingsByProject[meeting.project]) {
        empEntry.meetingsByProject[meeting.project] = {
            project: meeting.project,
            costCents: 0,
            meetingCount: 0,
            durationHours: 0,
        };
    }

    const proj = empEntry.meetingsByProject[meeting.project];
    proj.costCents += att.contributionCents;
    proj.meetingCount++;
    proj.durationHours = Number.parseFloat(
        (proj.durationHours + meeting.durationHours).toFixed(2)
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Employee Cost Aggregation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Aggregates costed meetings into per-employee cost summaries.
 * @param {object[]} costedMeetings
 * @returns {object[]} EmployeeCostSummary[]
 */
function aggregateEmployeeCosts(costedMeetings) {
    const employeeMap = {};

    for (const meeting of costedMeetings) {
        if (!Array.isArray(meeting.attendeeBreakdown)) continue;

        for (const att of meeting.attendeeBreakdown) {
            if (att.excluded) continue;
            const key = att.attendeeId;

            if (!employeeMap[key]) {
                employeeMap[key] = {
                    attendeeId: key,
                    role: att.role,
                    team: att.team,
                    loadedHourlyRateCents: att.loadedHourlyRateCents,
                    totalMeetingCostCents: 0,
                    totalMeetingHours: 0,
                    meetingCount: 0,
                    projectsInvolved: new Set(),
                    meetingsByProject: {},
                };
            }

            const emp = employeeMap[key];
            emp.totalMeetingCostCents += att.contributionCents;
            emp.totalMeetingHours = Number.parseFloat(
                (emp.totalMeetingHours + meeting.durationHours).toFixed(2)
            );
            emp.meetingCount++;
            updateEmployeeProjectMap(emp, meeting, att);
        }
    }

    return Object.values(employeeMap).map((emp) => {
        const annualLoadedSalaryCents = emp.loadedHourlyRateCents * 2080;
        const meetingCostAnnualisedPct =
            annualLoadedSalaryCents > 0
                ? Number.parseFloat(
                    ((emp.totalMeetingCostCents / annualLoadedSalaryCents) * 100).toFixed(2)
                )
                : 0;

        return {
            attendeeId: emp.attendeeId,
            role: emp.role,
            team: emp.team,
            loadedHourlyRateCents: emp.loadedHourlyRateCents,
            totalMeetingCostCents: emp.totalMeetingCostCents,
            totalMeetingHours: emp.totalMeetingHours,
            meetingCount: emp.meetingCount,
            avgCostPerMeetingCents:
                emp.meetingCount > 0
                    ? Math.round(emp.totalMeetingCostCents / emp.meetingCount)
                    : 0,
            projectCount: emp.projectsInvolved.size,
            meetingCostAnnualisedPct,
            projectBreakdown: Object.values(emp.meetingsByProject).sort(
                (a, b) => b.costCents - a.costCents
            ),
        };
    });
}

// ─────────────────────────────────────────────────────────────────────────────
// Cost Leakage — private helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Processes a meeting as an unclassified leakage source. */
function processUnclassified(meeting) {
    const cost = meeting.costCents || 0;
    return {
        cost,
        entry: {
            meetingId: meeting.id,
            title: meeting.title,
            durationHours: meeting.durationHours,
            estimatedCostCents: cost,
            reason: "No project assignment",
        },
    };
}

/** Processes a meeting as a pending-review leakage source. */
function processPendingReview(meeting) {
    const cost = meeting.costCents || 0;
    return {
        cost,
        entry: {
            meetingId: meeting.id,
            title: meeting.title,
            durationHours: meeting.durationHours,
            estimatedCostCents: cost,
            confidence: meeting.confidence || 0,
            reason: "Awaiting human review",
        },
    };
}

/**
 * Processes a meeting as an admin-overhead leakage source.
 * Returns null if the meeting is not an overhead meeting.
 */
function processAdminOverhead(meeting, overheadProjects) {
    const isOverhead =
        meeting.costCents != null &&
        meeting.project &&
        overheadProjects.includes(meeting.project);

    if (!isOverhead) return null;

    return {
        cost: meeting.costCents,
        entry: {
            meetingId: meeting.id,
            title: meeting.title,
            project: meeting.project,
            durationHours: meeting.durationHours,
            costCents: meeting.costCents,
            reason: "Administrative overhead",
        },
    };
}

/**
 * Processes a meeting for unknown-attendee leakage tracking.
 * Returns null if the meeting has no unresolved attendees.
 */
function processUnknownAttendees(meeting) {
    const hasBreakdown = Array.isArray(meeting.attendeeBreakdown);
    if (!meeting.hasUnknownAttendees || !hasBreakdown) return null;

    return {
        entry: {
            meetingId: meeting.id,
            title: meeting.title,
            unresolvedAttendees: meeting.attendeeBreakdown.filter((a) => a.excluded).length,
        },
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// Cost Leakage
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Computes cost leakage from four sources:
 *   1. Unclassified meetings (no project, not in review)
 *   2. Pending review (uncertain attribution)
 *   3. Admin overhead (General Admin or configured overhead projects)
 *   4. Unknown attendees (unresolvable salary records)
 *
 * @param {object[]} allMeetings
 * @param {number}   totalOrgCostCents
 * @param {string[]} overheadProjects
 * @returns {object} CostLeakageReport
 */
function computeCostLeakage(allMeetings, totalOrgCostCents, overheadProjects = ["General Admin"]) {
    let unclassifiedCostEstimateCents = 0;
    let pendingReviewCostCents = 0;
    let adminOverheadCostCents = 0;

    const unclassifiedMeetings = [];
    const pendingReviewMeetings = [];
    const overheadMeetings = [];
    const unknownAttendeeMeetings = [];

    for (const meeting of allMeetings) {
        const isUnclassifiedNonPending = !meeting.project && meeting.reviewStatus !== "PENDING";
        if (isUnclassifiedNonPending) {
            const result = processUnclassified(meeting);
            unclassifiedCostEstimateCents += result.cost;
            unclassifiedMeetings.push(result.entry);
        }

        if (meeting.reviewStatus === "PENDING") {
            const result = processPendingReview(meeting);
            pendingReviewCostCents += result.cost;
            pendingReviewMeetings.push(result.entry);
        }

        const overheadResult = processAdminOverhead(meeting, overheadProjects);
        if (overheadResult) {
            adminOverheadCostCents += overheadResult.cost;
            overheadMeetings.push(overheadResult.entry);
        }

        const unknownResult = processUnknownAttendees(meeting);
        if (unknownResult) {
            unknownAttendeeMeetings.push(unknownResult.entry);
        }
    }

    const totalLeakageCents =
        unclassifiedCostEstimateCents + pendingReviewCostCents + adminOverheadCostCents;

    const leakageBase = totalOrgCostCents + totalLeakageCents;
    const leakageRatePct =
        leakageBase > 0
            ? Number.parseFloat(((totalLeakageCents / leakageBase) * 100).toFixed(1))
            : 0;

    const adminOverheadPct =
        leakageBase > 0
            ? Number.parseFloat(((adminOverheadCostCents / leakageBase) * 100).toFixed(1))
            : 0;

    return {
        summary: {
            totalLeakageCents,
            leakageRatePct,
            leakageSeverity: classifyLeakageSeverity(leakageRatePct),
            accountedCostCents: totalOrgCostCents,
            totalHrMeetingCostCents: leakageBase,
        },
        sources: {
            unclassified: {
                costCents: unclassifiedCostEstimateCents,
                count: unclassifiedMeetings.length,
                meetings: unclassifiedMeetings,
            },
            pendingReview: {
                costCents: pendingReviewCostCents,
                count: pendingReviewMeetings.length,
                meetings: pendingReviewMeetings,
            },
            adminOverhead: {
                costCents: adminOverheadCostCents,
                pct: adminOverheadPct,
                count: overheadMeetings.length,
                meetings: overheadMeetings,
            },
            unknownAttendees: {
                affectedMeetingCount: unknownAttendeeMeetings.length,
                meetings: unknownAttendeeMeetings,
                note: "Cost for unresolved attendees cannot be calculated without salary data",
            },
        },
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// Total HR Cost
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Computes org-wide total HR meeting cost summary with KPIs.
 * @param {object[]} costedMeetings
 * @param {object[]} allMeetings
 * @param {object}   leakage           Output of computeCostLeakage()
 * @param {object[]} projectSummaries  Output of aggregateProjectCosts()
 * @param {object[]} employeeSummaries Output of aggregateEmployeeCosts()
 * @returns {object} TotalHRCostReport
 */
function computeTotalHRCost(
    costedMeetings, allMeetings, leakage, projectSummaries, employeeSummaries
) {
    const totalCostCents = costedMeetings.reduce(
        (sum, m) => sum + (m.costCents || 0), 0
    );
    const totalDurationHours = costedMeetings.reduce(
        (sum, m) => sum + (m.durationHours || 0), 0
    );

    const avgCostPerMeetingCents =
        costedMeetings.length > 0
            ? Math.round(totalCostCents / costedMeetings.length)
            : 0;

    const avgDurationHours =
        costedMeetings.length > 0
            ? Number.parseFloat((totalDurationHours / costedMeetings.length).toFixed(2))
            : 0;

    const mostExpensiveMeeting = costedMeetings.reduce(
        (max, m) => (!max || m.costCents > max.costCents ? m : max),
        null
    );

    return {
        totals: {
            totalCostCents,
            meetingCount: costedMeetings.length,
            totalMeetingCount: allMeetings.length,
            uncostedMeetingCount: allMeetings.length - costedMeetings.length,
            totalDurationHours: Number.parseFloat(totalDurationHours.toFixed(2)),
            avgCostPerMeetingCents,
            avgDurationHours,
            costPerHourCents:
                totalDurationHours > 0
                    ? Math.round(totalCostCents / totalDurationHours)
                    : 0,
        },
        leakage: {
            totalLeakageCents: leakage.summary.totalLeakageCents,
            leakageRatePct: leakage.summary.leakageRatePct,
            leakageSeverity: leakage.summary.leakageSeverity,
        },
        topProjects: [...projectSummaries]
            .sort((a, b) => b.totalCostCents - a.totalCostCents)
            .slice(0, 5),
        topEmployees: [...employeeSummaries]
            .sort((a, b) => b.totalMeetingCostCents - a.totalMeetingCostCents)
            .slice(0, 5),
        costByDayOfWeek: computeCostByDayOfWeek(costedMeetings),
        mostExpensiveMeeting: mostExpensiveMeeting
            ? {
                meetingId: mostExpensiveMeeting.id,
                title: mostExpensiveMeeting.title,
                project: mostExpensiveMeeting.project,
                costCents: mostExpensiveMeeting.costCents,
                durationHours: mostExpensiveMeeting.durationHours,
                attendeeCount: (mostExpensiveMeeting.attendeeIds || []).length,
            }
            : null,
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper utilities
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Groups meeting costs by day of week (0=Sunday … 6=Saturday).
 * @param {object[]} costedMeetings
 * @returns {object[]}
 */
function computeCostByDayOfWeek(costedMeetings) {
    const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const dayMap = {};

    for (const m of costedMeetings) {
        if (!m.date || m.costCents == null) continue;
        const dayIndex = new Date(m.date).getDay();
        if (!dayMap[dayIndex]) {
            dayMap[dayIndex] = {
                dayName: DAYS[dayIndex], dayIndex, totalCostCents: 0, meetingCount: 0,
            };
        }
        dayMap[dayIndex].totalCostCents += m.costCents;
        dayMap[dayIndex].meetingCount++;
    }

    return Object.values(dayMap).sort((a, b) => a.dayIndex - b.dayIndex);
}

/**
 * Classifies budget utilisation into a status label.
 * @param {number|null} utilizationPct
 * @returns {"no_budget"|"on_track"|"at_risk"|"over_budget"}
 */
function classifyBudgetStatus(utilizationPct) {
    if (utilizationPct === null || utilizationPct === undefined) return "no_budget";
    if (utilizationPct >= 100) return "over_budget";
    if (utilizationPct >= 80) return "at_risk";
    return "on_track";
}

/**
 * Classifies leakage rate into a severity label.
 * @param {number} leakageRatePct
 * @returns {"healthy"|"moderate"|"high"|"critical"}
 */
function classifyLeakageSeverity(leakageRatePct) {
    if (leakageRatePct <= 10) return "healthy";
    if (leakageRatePct <= 25) return "moderate";
    if (leakageRatePct <= 40) return "high";
    return "critical";
}

/**
 * Computes percentage share of a value within a total.
 * @param {number} value
 * @param {number} total
 * @param {number} [decimals=1]
 * @returns {number}
 */
function computeSharePct(value, total, decimals = 1) {
    if (total === 0) return 0;
    return Number.parseFloat(((value / total) * 100).toFixed(decimals));
}

/**
 * Filters a meetings array to a date range.
 * @param {object[]} meetings
 * @param {string|null} dateFrom
 * @param {string|null} dateTo
 * @returns {object[]}
 */
function filterMeetingsByDateRange(meetings, dateFrom, dateTo) {
    if (!dateFrom && !dateTo) return meetings;
    const from = dateFrom ? new Date(dateFrom) : null;
    const to = dateTo ? new Date(dateTo) : null;
    return meetings.filter((m) => {
        if (!m.date) return true;
        const d = new Date(m.date);
        if (from && d < from) return false;
        if (to && d > to) return false;
        return true;
    });
}

module.exports = {
    computeLoadedHourlyRate,
    computeAttendeeContribution,
    computeMeetingCostFromAttendees,
    aggregateProjectCosts,
    aggregateEmployeeCosts,
    computeCostLeakage,
    computeTotalHRCost,
    computeCostByDayOfWeek,
    classifyBudgetStatus,
    classifyLeakageSeverity,
    computeSharePct,
    filterMeetingsByDateRange,
};
