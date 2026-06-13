/**
 * services/cfoInsights.service.js
 *
 * AI CFO Insights Engine
 *
 * FLOW
 *   1. Assemble full analysis payload from all cost engine outputs
 *   2. If mock mode → return rich deterministic CFO mock data
 *   3. If live → call Gemini with structured output schema
 *   4. Validate response shape
 *   5. Return structured CFOInsightsReport
 *
 * The payload sent to Gemini contains:
 *   - Org summary (totals, averages, leakage)
 *   - Per-project cost + budget utilisation
 *   - Per-team cost + headcount + meeting hours
 *   - Top 10 most expensive meetings
 *   - Per-employee meeting cost as % of loaded salary
 *   - Leakage breakdown with sources
 */

const { GoogleGenerativeAI } = require("@google/generative-ai");
const config = require("../config");
const logger = require("../utils/logger");
const { withRetry } = require("../utils/retry");
const { ClassificationError } = require("../errors");

const {
    CFO_INSIGHTS_RESPONSE_SCHEMA,
    buildCFOSystemInstruction,
    buildCFOUserMessage,
} = require("../prompts/cfoInsightsPrompt");

const {
    computeAllMeetingCosts,
    getCostPerProject,
    getCostPerEmployee,
    getTotalHRCost,
    getCostLeakage,
    getCostPerMeeting,
} = require("./costEngine.service");

const IS_MOCK = config.gemini.apiKey === "mock_key";

let _model = null;
function getModel() {
    if (!_model) {
        const genAI = new GoogleGenerativeAI(config.gemini.apiKey);
        _model = genAI.getGenerativeModel({ model: config.gemini.model });
    }
    return _model;
}

// ─────────────────────────────────────────────────────────────────────────────
// Payload Assembly
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Assembles the full cost dataset for CFO analysis.
 * This is what gets sent to Gemini — and what the mock uses.
 * @returns {object} Full analysis payload
 */
function assembleAnalysisPayload() {
    computeAllMeetingCosts();

    const totalCostReport = getTotalHRCost();
    const projectReport = getCostPerProject();
    const employeeReport = getCostPerEmployee();
    const leakageReport = getCostLeakage();
    const meetingReport = getCostPerMeeting();

    // Compact project list for the prompt (avoid token waste)
    const projectSummary = projectReport.projects.map(p => ({
        project: p.projectName,
        category: p.category,
        team: p.team,
        totalCostDollars: p.cost.dollars,
        meetingCount: p.meetingCount,
        totalHours: p.totalDurationHours,
        avgCostPerMeeting: p.avgCostPerMeeting.display,
        budget: p.budget ? {
            allocatedDollars: p.budget.allocated.dollars,
            spentDollars: p.budget.spent.dollars,
            utilizationPct: p.budget.utilizationPct,
            status: p.budget.status,
            varianceDollars: p.budget.variance?.dollars,
            varianceDirection: p.budget.variance?.direction,
        } : null,
    }));

    // Compact team list
    const teamSummary = employeeReport.teamRollup.map(t => ({
        team: t.team,
        headcount: t.headcount,
        totalCostDollars: t.totalCost.dollars,
        avgCostPerPersonDollars: t.avgCostPerPerson.dollars,
        totalMeetingHours: t.totalMeetingHours,
    }));

    // Compact employee list (top 10 by meeting cost, roles anonymised)
    const employeeSummary = employeeReport.employees.slice(0, 10).map(e => ({
        role: e.role,
        team: e.team,
        totalMeetingCostDollars: e.meetingCost.dollars,
        totalMeetingHours: e.totalMeetingHours,
        meetingCount: e.meetingCount,
        meetingCostAnnualisedPct: e.meetingCostAnnualisedPct,
        hourlyRateDollars: e.hourlyRate.dollars,
        topProjects: e.projectBreakdown?.slice(0, 3).map(p => ({
            project: p.project,
            costDollars: p.cost.dollars,
            meetingCount: p.meetingCount,
        })),
    }));

    // Top 8 most expensive meetings
    const topMeetings = meetingReport.meetings.slice(0, 8).map(m => ({
        title: m.title,
        project: m.project,
        costDollars: m.cost.dollars,
        durationHours: m.duration.hours,
        attendeeCount: m.attendance.total,
        costPerHour: m.costPerHour.display,
    }));

    return {
        analysisDate: new Date().toISOString(),
        orgSummary: {
            totalCostDollars: totalCostReport.summary.totalCost.dollars,
            totalMeetings: totalCostReport.summary.totalMeetings,
            costedMeetings: totalCostReport.summary.costedMeetings,
            avgCostPerMeetingDollars: totalCostReport.summary.avgCostPerMeeting.dollars,
            totalMeetingHours: totalCostReport.summary.totalMeetingHours,
            costPerHourDollars: totalCostReport.summary.costPerHour.dollars,
        },
        leakage: {
            totalLeakageDollars: leakageReport.summary.totalLeakage.dollars,
            leakageRatePct: leakageReport.summary.leakageRatePct,
            severity: leakageReport.summary.severity,
            unclassifiedCount: leakageReport.sources.unclassified.count,
            pendingReviewCount: leakageReport.sources.pendingReview.count,
            adminOverheadDollars: leakageReport.sources.adminOverhead.cost.dollars,
            adminOverheadPct: leakageReport.sources.adminOverhead.pct,
        },
        projectBreakdown: projectSummary,
        teamBreakdown: teamSummary,
        employeeBreakdown: employeeSummary,
        topExpensiveMeetings: topMeetings,
        budgetHealth: {
            projectsWithBudget: projectReport.projects.filter(p => p.budget).length,
            projectsOverBudget: projectReport.summary.budgetHealth.overBudget,
            projectsAtRisk: projectReport.summary.budgetHealth.atRisk,
            projectsOnTrack: projectReport.summary.budgetHealth.onTrack,
            projectsNoBudget: projectReport.summary.budgetHealth.noBudget,
            totalBudgetDollars: projectReport.summary.totalBudget.dollars,
        },
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// Mock CFO Report
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns a rich, realistic mock CFO report based on the assembled payload.
 * Used when GEMINI_API_KEY=mock_key.
 * @param {object} payload
 * @returns {object} CFOInsightsReport
 */
function buildMockCFOReport(payload) {
    const {
        orgSummary, projectBreakdown, teamBreakdown,
        employeeBreakdown, topExpensiveMeetings, leakage, budgetHealth,
    } = payload;

    const totalCost = `$${Number(orgSummary.totalCostDollars).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
    const sortedProjects = [...projectBreakdown].sort(
        (a, b) => Number(b.totalCostDollars) - Number(a.totalCostDollars)
    );
    const topProject = sortedProjects[0];
    const sortedTeams = [...teamBreakdown].sort(
        (a, b) => Number(b.totalCostDollars) - Number(a.totalCostDollars)
    );
    const topTeam = sortedTeams[0];

    return {
        executiveSummary:
            `Total HR meeting costs stand at ${totalCost} this period, with ${orgSummary.totalMeetings} meetings consuming ` +
            `${orgSummary.totalMeetingHours} hours of productive capacity at an average of $${orgSummary.avgCostPerMeetingDollars} per session. ` +
            `Cost leakage of ${leakage.leakageRatePct}% represents unattributed spend that undermines our ability to hold projects financially accountable. ` +
            `The immediate priority is resolving ${leakage.pendingReviewCount} unclassified meetings and reducing administrative overhead, which currently accounts for ${leakage.adminOverheadPct}% of total spend.`,

        costOverrunRisks: sortedProjects.slice(0, 3).map((p, i) => {
            const util = p.budget?.utilizationPct;
            const riskLevel = util == null ? "medium" : util >= 100 ? "critical" : util >= 80 ? "high" : "medium";
            return {
                project: p.project,
                riskLevel,
                currentSpend: `$${Number(p.totalCostDollars).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                budget: p.budget ? `$${Number(p.budget.allocatedDollars).toLocaleString("en-US", { minimumFractionDigits: 2 })}` : null,
                utilizationPct: p.budget?.utilizationPct ?? null,
                finding:
                    p.budget
                        ? `${p.project} has consumed ${p.budget.utilizationPct}% of its $${p.budget.allocatedDollars} meeting budget across ${p.meetingCount} sessions. ` +
                        (p.budget.status === "over_budget"
                            ? `At current run-rate, this project is already over budget and requires immediate review.`
                            : p.budget.status === "at_risk"
                                ? `At this trajectory, budget exhaustion is likely before period end.`
                                : `Spend is currently on track.`)
                        : `${p.project} has no budget set. With ${p.meetingCount} meetings costing $${p.totalCostDollars}, financial accountability is limited.`,
                recommendation:
                    p.budget?.status === "over_budget"
                        ? `Freeze discretionary meetings for ${p.project} until budget is reviewed and reauthorised.`
                        : p.budget?.status === "at_risk"
                            ? `Require CFO approval for any new recurring meetings on ${p.project} for the remainder of this period.`
                            : `Establish a meeting cost budget of $${Math.round(Number(p.totalCostDollars) * 1.2).toLocaleString("en-US")} for ${p.project} to enable proactive tracking.`,
            };
        }),

        teamUtilizationPatterns: sortedTeams.map(t => {
            const costPerPerson = Number(t.avgCostPerPersonDollars);
            const hoursPerPerson = t.totalMeetingHours / Math.max(t.headcount, 1);
            const pattern =
                costPerPerson > 1500 ? "high_cost" :
                    hoursPerPerson > 15 ? "over_utilized" :
                        hoursPerPerson < 4 ? "under_utilized" : "balanced";
            return {
                team: t.team,
                totalCost: `$${Number(t.totalCostDollars).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                meetingHours: t.totalMeetingHours,
                headcount: t.headcount,
                costPerPerson: `$${Number(t.avgCostPerPersonDollars).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                pattern,
                utilizationNote:
                    pattern === "high_cost"
                        ? `At $${t.avgCostPerPersonDollars}/person, ${t.team} carries the highest meeting cost burden in the organisation. Review whether all ${t.headcount} members need to attend each meeting.`
                        : pattern === "over_utilized"
                            ? `${t.team} averages ${hoursPerPerson.toFixed(1)} meeting hours per person. Excessive meeting load reduces deep work capacity and increases burnout risk.`
                            : pattern === "under_utilized"
                                ? `${t.team} averages only ${hoursPerPerson.toFixed(1)} meeting hours per person — well below organisation average. Verify this reflects autonomous working style, not information silos.`
                                : `${t.team} demonstrates a balanced meeting load at $${t.avgCostPerPersonDollars}/person. Maintain current cadence and monitor for drift.`,
            };
        }),

        projectCostTrends: sortedProjects.map(p => {
            const avgCost = Number(p.avgCostPerMeeting?.replace(/[$,]/g, "") || 0);
            const efficiency =
                avgCost > 1200 ? "critical" :
                    avgCost > 800 ? "inefficient" :
                        avgCost > 400 ? "acceptable" : "efficient";
            const trend =
                p.budget?.status === "over_budget" ? "accelerating" :
                    p.budget?.status === "at_risk" ? "concerning" :
                        efficiency === "efficient" ? "stable" : "stable";
            return {
                project: p.project,
                totalCost: `$${Number(p.totalCostDollars).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                meetingCount: p.meetingCount,
                avgCostPerMeeting: p.avgCostPerMeeting,
                trend,
                costEfficiency: efficiency,
                trendNote:
                    efficiency === "critical"
                        ? `${p.project} averages ${p.avgCostPerMeeting} per meeting — above the $1,200 threshold for high-cost classification. Each session requires director-level justification.`
                        : efficiency === "inefficient"
                            ? `${p.project} meetings average ${p.avgCostPerMeeting}. Review attendee lists for right-sizing opportunities; reducing headcount by 20% could save $${Math.round(Number(p.totalCostDollars) * 0.15).toLocaleString("en-US")} this period.`
                            : efficiency === "acceptable"
                                ? `${p.project} meeting costs are within acceptable range at ${p.avgCostPerMeeting} average. Monitor headcount per meeting if frequency increases.`
                                : `${p.project} is cost-efficient at ${p.avgCostPerMeeting} average. ${p.meetingCount} meetings reflect focused, right-sized attendance.`,
            };
        }),

        resourceAllocationRisks: [
            {
                riskType: "admin_overhead",
                severity: leakage.adminOverheadPct > 25 ? "critical" : leakage.adminOverheadPct > 15 ? "high" : "medium",
                finding:
                    `Administrative overhead (All-Hands, 1:1s, general admin) consumes ${leakage.adminOverheadPct}% of total meeting HR spend — $${leakage.adminOverheadDollars} this period. ` +
                    `At this rate, administrative meetings will cost over $${Math.round(Number(leakage.adminOverheadDollars) * 13).toLocaleString("en-US")} annually.`,
                dollarImpact: `$${Math.round(Number(leakage.adminOverheadDollars) * 13).toLocaleString("en-US")}/year`,
                action:
                    `Convert bi-weekly all-hands to monthly and replace weekly status updates with async Loom or Notion updates. ` +
                    `Target: reduce admin overhead to under 15% of total meeting spend.`,
            },
            ...(topTeam && Number(topTeam.avgCostPerPersonDollars) > 1000 ? [{
                riskType: "senior_overload",
                severity: "high",
                finding:
                    `The ${topTeam.team} team averages $${topTeam.avgCostPerPersonDollars}/person in meeting costs — ` +
                    `the highest in the organisation. With ${topTeam.headcount} members spending ${topTeam.totalMeetingHours} total hours in meetings, ` +
                    `this team's meeting load reduces high-value engineering output.`,
                dollarImpact: `$${Math.round(Number(topTeam.totalCostDollars) * 0.3).toLocaleString("en-US")} potential saving`,
                action:
                    `Audit all recurring meetings for the ${topTeam.team} team. Remove members who are informational-only attendees. ` +
                    `Target a 30% reduction in per-person meeting hours.`,
            }] : []),
            ...(topExpensiveMeetings.length > 0 && Number(topExpensiveMeetings[0].costDollars) > 1000 ? [{
                riskType: "duration_risk",
                severity: "medium",
                finding:
                    `The most expensive single meeting — "${topExpensiveMeetings[0].title}" — cost $${topExpensiveMeetings[0].costDollars} ` +
                    `for ${topExpensiveMeetings[0].durationHours}h with ${topExpensiveMeetings[0].attendeeCount} attendees. ` +
                    `At ${topExpensiveMeetings[0].costPerHour}, every 30 minutes of overrun costs the organisation significant capital.`,
                dollarImpact: null,
                action:
                    `Establish hard time-boxes of 45 minutes for all strategic meetings. ` +
                    `Any meeting exceeding 90 minutes requires executive sponsor approval.`,
            }] : []),
            ...(leakage.pendingReviewCount > 3 ? [{
                riskType: "overlap_risk",
                severity: "medium",
                finding:
                    `${leakage.pendingReviewCount} meetings are unclassified, meaning $${leakage.totalLeakageDollars} cannot be attributed to any project. ` +
                    `Without attribution, we cannot hold project teams financially accountable for meeting spend.`,
                dollarImpact: `$${leakage.totalLeakageDollars} unattributed`,
                action:
                    `Mandate project attribution for all meetings over 30 minutes. ` +
                    `Unclassified meetings should be escalated to project leads within 48 hours of occurrence.`,
            }] : []),
        ].filter(Boolean),

        budgetRecommendations: [
            {
                priority: "immediate",
                action: `Resolve ${leakage.pendingReviewCount} unclassified meetings in the review queue`,
                rationale:
                    `$${leakage.totalLeakageDollars} of meeting spend cannot be attributed to project budgets. ` +
                    `Until resolved, financial accountability is incomplete and reported project costs are understated.`,
                estimatedSaving: null,
                targetProject: null,
                kpi: "100% of meetings attributed within 72 hours. Review queue at zero.",
            },
            {
                priority: "immediate",
                action: "Set meeting cost budgets for all active projects",
                rationale:
                    `${budgetHealth.projectsNoBudget} project(s) have no meeting budget. ` +
                    `Without a budget ceiling, there is no mechanism to flag cost overruns before they become a problem.`,
                estimatedSaving: null,
                targetProject: null,
                kpi: "100% of active projects have an approved meeting cost budget.",
            },
            {
                priority: "short_term",
                action: "Reduce all-hands meeting frequency from monthly to quarterly",
                rationale:
                    `Administrative overhead is ${leakage.adminOverheadPct}% of total meeting spend at $${leakage.adminOverheadDollars}/period. ` +
                    `Moving all-hands to quarterly and replacing with async video updates reduces this to under 10%.`,
                estimatedSaving: `$${Math.round(Number(leakage.adminOverheadDollars) * 0.6).toLocaleString("en-US")}/period`,
                targetProject: "General Admin",
                kpi: "Admin overhead below 10% of total meeting spend.",
            },
            ...(topProject && Number(topProject.totalCostDollars) > 2000 ? [{
                priority: "short_term",
                action: `Right-size ${topProject.project} meeting attendance`,
                rationale:
                    `${topProject.project} accounts for the largest share of meeting HR cost at $${topProject.totalCostDollars} ` +
                    `across ${topProject.meetingCount} meetings. Average cost of ${topProject.avgCostPerMeeting} suggests broad attendee lists.`,
                estimatedSaving: `$${Math.round(Number(topProject.totalCostDollars) * 0.25).toLocaleString("en-US")}/period`,
                targetProject: topProject.project,
                kpi: `${topProject.project} avg cost per meeting reduced by 25%.`,
            }] : []),
            {
                priority: "long_term",
                action: "Implement mandatory meeting ROI justification for recurring meetings",
                rationale:
                    `With ${orgSummary.totalMeetings} meetings costing ${totalCost} this period, ` +
                    `even a 20% reduction in unnecessary recurring meetings would free up $${Math.round(Number(orgSummary.totalCostDollars) * 0.2).toLocaleString("en-US")} per period for productive work.`,
                estimatedSaving: `$${Math.round(Number(orgSummary.totalCostDollars) * 0.20).toLocaleString("en-US")}/period`,
                targetProject: null,
                kpi: "Total meeting count reduced by 20%. Avg cost per meeting held flat.",
            },
        ],
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// Gemini Response Validation
// ─────────────────────────────────────────────────────────────────────────────

function validateCFOResponse(raw) {
    const required = [
        "executiveSummary",
        "costOverrunRisks",
        "teamUtilizationPatterns",
        "projectCostTrends",
        "resourceAllocationRisks",
        "budgetRecommendations",
    ];
    for (const key of required) {
        if (!raw[key]) {
            throw new ClassificationError(`CFO insights response missing required field: ${key}`);
        }
    }
    return raw;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Entry Point
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generates the full CFO insights report.
 *
 * @returns {Promise<object>} { report: CFOInsightsReport, payload: AnalysisPayload }
 */
async function generateCFOInsights() {
    const payload = assembleAnalysisPayload();

    logger.info("[CFOInsights] Generating CFO insights", {
        mode: IS_MOCK ? "mock" : "gemini",
        totalMeetings: payload.orgSummary.totalMeetings,
        totalCost: `$${payload.orgSummary.totalCostDollars}`,
    });

    if (IS_MOCK) {
        const report = buildMockCFOReport(payload);
        logger.info("[CFOInsights] Mock report generated", {
            overrunRisks: report.costOverrunRisks.length,
            teamPatterns: report.teamUtilizationPatterns.length,
            projectTrends: report.projectCostTrends.length,
            allocationRisks: report.resourceAllocationRisks.length,
            budgetRecommendations: report.budgetRecommendations.length,
        });
        return { report, payload };
    }

    // Live Gemini call
    const model = getModel();
    const systemInstruction = buildCFOSystemInstruction();
    const userMessage = buildCFOUserMessage(payload);

    const rawReport = await withRetry(async () => {
        const result = await model.generateContent({
            systemInstruction,
            contents: [{ role: "user", parts: [{ text: userMessage }] }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: CFO_INSIGHTS_RESPONSE_SCHEMA,
                temperature: 0.3,
                maxOutputTokens: 4096,
            },
        });

        const candidate = result.response.candidates?.[0];
        if (candidate?.finishReason === "SAFETY") {
            throw new ClassificationError("CFO insights response blocked by safety filters");
        }

        const rawText = result.response.text();
        if (!rawText?.trim()) {
            throw new ClassificationError("CFO insights: Gemini returned empty response");
        }

        let parsed;
        try {
            parsed = JSON.parse(rawText);
        } catch {
            const cleaned = rawText.replace(/```json\n?/gi, "").replace(/```\n?/g, "").trim();
            parsed = JSON.parse(cleaned);
        }

        return validateCFOResponse(parsed);
    });

    logger.info("[CFOInsights] Gemini report generated successfully");
    return { report: rawReport, payload };
}

module.exports = { generateCFOInsights };
