/**
 * utils/costFormatters.js
 *
 * Pure formatting functions for monetary values and cost labels.
 *
 * DESIGN RULES
 *   - Input is always integer cents. Never accept float dollars.
 *   - Output strings are for API responses only — never used in calculations.
 *   - Every function is pure: no side effects, no imports, no state.
 *   - Dollar conversion happens ONLY here — nowhere else in the codebase.
 *
 * WHY SEPARATE FROM costCalculations.js?
 *   Calculations and formatting are different concerns. Keeping them
 *   separate means you can change how money is displayed (e.g. switch to
 *   a different currency symbol, add locale formatting) without touching
 *   any calculation logic.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Money Formatting
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Converts integer cents to a dollar string with 2 decimal places.
 *
 * @param {number} cents  Integer cents (e.g. 153250)
 * @returns {string}      Dollar string (e.g. "1532.50")
 *
 * @example
 *   centsToDollarString(153250)  // → "1532.50"
 *   centsToDollarString(0)       // → "0.00"
 */
function centsToDollarString(cents) {
    if (cents == null || isNaN(cents)) return "0.00";
    return (Math.round(cents) / 100).toFixed(2);
}

/**
 * Converts integer cents to a float dollar value (for calculations that
 * genuinely need a float, e.g. chart data).
 *
 * @param {number} cents
 * @returns {number}
 */
function centsToDollarFloat(cents) {
    if (cents == null || isNaN(cents)) return 0;
    return Math.round(cents) / 100;
}

/**
 * Formats a dollar string with a currency symbol and thousands separators.
 * Used for human-readable display strings in the API response.
 *
 * @param {number} cents
 * @param {string} [symbol="$"]
 * @returns {string}  e.g. "$1,532.50"
 *
 * @example
 *   formatDollarDisplay(153250)   // → "$1,532.50"
 *   formatDollarDisplay(50000)    // → "$500.00"
 */
function formatDollarDisplay(cents, symbol = "$") {
    if (cents == null || isNaN(cents)) return `${symbol}0.00`;
    const amount = (Math.round(cents) / 100).toFixed(2);
    // Add thousands separator
    const [integer, decimal] = amount.split(".");
    const formatted = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return `${symbol}${formatted}.${decimal}`;
}

/**
 * Formats a rate in cents-per-hour to a readable string.
 *
 * @param {number} centsPerHour
 * @returns {string}  e.g. "$107.69/hr"
 */
function formatHourlyRate(centsPerHour) {
    return `${formatDollarDisplay(centsPerHour)}/hr`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Percentage Formatting
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Formats a decimal fraction as a percentage string.
 *
 * @param {number} value    e.g. 0.874
 * @param {number} decimals Number of decimal places (default 1)
 * @returns {string}        e.g. "87.4%"
 */
function formatPercent(value, decimals = 1) {
    if (value == null || isNaN(value)) return "0.0%";
    return `${(value * 100).toFixed(decimals)}%`;
}

/**
 * Formats an already-computed percentage number as a string.
 *
 * @param {number} pct      e.g. 87.4
 * @param {number} decimals
 * @returns {string}        e.g. "87.4%"
 */
function formatPct(pct, decimals = 1) {
    if (pct == null || isNaN(pct)) return "0.0%";
    return `${parseFloat(pct).toFixed(decimals)}%`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Duration Formatting
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Formats a decimal hours value as "Xh Ym".
 *
 * @param {number} hours  e.g. 1.5
 * @returns {string}      e.g. "1h 30m"
 */
function formatDurationHours(hours) {
    if (hours == null || isNaN(hours) || hours <= 0) return "0h";
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    if (m === 0) return `${h}h`;
    if (h === 0) return `${m}m`;
    return `${h}h ${m}m`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Status / Label Formatting
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns a severity colour token for a leakage severity level.
 * Used by the frontend to apply consistent colour coding.
 *
 * @param {"healthy"|"moderate"|"high"|"critical"} severity
 * @returns {"green"|"yellow"|"orange"|"red"}
 */
function leakageSeverityColor(severity) {
    const map = {
        healthy: "green",
        moderate: "yellow",
        high: "orange",
        critical: "red",
    };
    return map[severity] || "gray";
}

/**
 * Returns a colour token for a budget status.
 *
 * @param {"on_track"|"at_risk"|"over_budget"|"no_budget"} status
 * @returns {"green"|"yellow"|"red"|"gray"}
 */
function budgetStatusColor(status) {
    const map = {
        on_track: "green",
        at_risk: "yellow",
        over_budget: "red",
        no_budget: "gray",
    };
    return map[status] || "gray";
}

// ─────────────────────────────────────────────────────────────────────────────
// Structured Money Object
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Converts a cents value into a structured money object.
 * This is the canonical shape for any monetary field in API responses.
 *
 * @param {number} cents
 * @returns {object}
 *   {
 *     cents:        number,   // raw integer — use for calculations
 *     dollars:      string,   // "1532.50" — use for display
 *     display:      string,   // "$1,532.50" — use for UI labels
 *   }
 *
 * @example
 *   toMoneyObject(153250)
 *   // → { cents: 153250, dollars: "1532.50", display: "$1,532.50" }
 */
function toMoneyObject(cents) {
    const safeCents = Math.round(cents || 0);
    return {
        cents: safeCents,
        dollars: centsToDollarString(safeCents),
        display: formatDollarDisplay(safeCents),
    };
}

/**
 * Formats a variance (budget vs actual) into a structured object.
 * Negative = under budget (good). Positive = over budget (bad).
 *
 * @param {number|null} varianceCents
 * @returns {object|null}
 */
function toVarianceObject(varianceCents) {
    if (varianceCents == null) return null;
    const safeCents = Math.round(varianceCents);
    return {
        cents: safeCents,
        dollars: centsToDollarString(Math.abs(safeCents)),
        display: formatDollarDisplay(Math.abs(safeCents)),
        direction: safeCents > 0 ? "over" : safeCents < 0 ? "under" : "on_target",
        sign: safeCents > 0 ? "+" : safeCents < 0 ? "-" : "",
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// Full Record Formatters
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Formats a raw MeetingCostResult (from computeMeetingCostFromAttendees)
 * into the structured API response shape.
 *
 * @param {string} meetingId
 * @param {string} title
 * @param {string|null} project
 * @param {string} date
 * @param {object} costResult    Output of computeMeetingCostFromAttendees()
 * @returns {object}  FormattedMeetingCost
 */
function formatMeetingCostResponse(meetingId, title, project, date, costResult) {
    return {
        meetingId,
        title,
        project: project || null,
        date: date || null,
        duration: {
            hours: costResult.durationHours,
            display: formatDurationHours(costResult.durationHours),
        },
        cost: toMoneyObject(costResult.totalCostCents),
        costPerHour: toMoneyObject(costResult.costPerHourCents),
        attendance: {
            total: costResult.attendeeCount,
            resolved: costResult.resolvedCount,
            unresolved: costResult.unresolvedCount,
        },
        attendeeBreakdown: costResult.attendeeBreakdown.map((att) => ({
            ...att,
            contribution: toMoneyObject(att.contributionCents),
            hourlyRate: toMoneyObject(att.loadedHourlyRateCents),
        })),
    };
}

/**
 * Formats a raw ProjectCostSummary into the structured API response shape.
 *
 * @param {object} summary   Output of aggregateProjectCosts() single entry
 * @returns {object}  FormattedProjectCost
 */
function formatProjectCostResponse(summary) {
    return {
        projectId: summary.projectId,
        projectName: summary.projectName,
        category: summary.category,
        team: summary.team || null,
        meetingCount: summary.meetingCount,
        totalDurationHours: summary.totalDurationHours,
        durationDisplay: formatDurationHours(summary.totalDurationHours),
        cost: toMoneyObject(summary.totalCostCents),
        avgCostPerMeeting: toMoneyObject(summary.avgCostPerMeetingCents),
        avgCostPerHour: toMoneyObject(summary.avgCostPerHourCents),
        budget: summary.budgetCents != null
            ? {
                allocated: toMoneyObject(summary.budgetCents),
                spent: toMoneyObject(summary.totalCostCents),
                variance: toVarianceObject(summary.budgetVarianceCents),
                utilizationPct: summary.budgetUtilizationPct,
                utilizationDisplay: formatPct(summary.budgetUtilizationPct),
                status: summary.budgetStatus,
                statusColor: budgetStatusColor(summary.budgetStatus),
            }
            : null,
        topAttendees: (summary.topAttendees || []).map((a) => ({
            ...a,
            totalContribution: toMoneyObject(a.totalContributionCents),
        })),
    };
}

/**
 * Formats a raw EmployeeCostSummary into the structured API response shape.
 *
 * @param {object} summary   Output of aggregateEmployeeCosts() single entry
 * @returns {object}  FormattedEmployeeCost
 */
function formatEmployeeCostResponse(summary) {
    return {
        attendeeId: summary.attendeeId,
        role: summary.role,
        team: summary.team,
        hourlyRate: toMoneyObject(summary.loadedHourlyRateCents),
        meetingCost: toMoneyObject(summary.totalMeetingCostCents),
        avgCostPerMeeting: toMoneyObject(summary.avgCostPerMeetingCents),
        totalMeetingHours: summary.totalMeetingHours,
        durationDisplay: formatDurationHours(summary.totalMeetingHours),
        meetingCount: summary.meetingCount,
        projectCount: summary.projectCount,
        meetingCostAnnualisedPct: summary.meetingCostAnnualisedPct,
        meetingCostAnnualisedDisplay: formatPct(summary.meetingCostAnnualisedPct),
        projectBreakdown: (summary.projectBreakdown || []).map((p) => ({
            project: p.project,
            meetingCount: p.meetingCount,
            durationHours: p.durationHours,
            cost: toMoneyObject(p.costCents),
        })),
    };
}

module.exports = {
    // Money
    centsToDollarString,
    centsToDollarFloat,
    formatDollarDisplay,
    formatHourlyRate,
    // Percent
    formatPercent,
    formatPct,
    // Duration
    formatDurationHours,
    // Labels
    leakageSeverityColor,
    budgetStatusColor,
    // Structured objects
    toMoneyObject,
    toVarianceObject,
    // Full record formatters
    formatMeetingCostResponse,
    formatProjectCostResponse,
    formatEmployeeCostResponse,
};
