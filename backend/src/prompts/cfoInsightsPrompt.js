/**
 * prompts/cfoInsightsPrompt.js
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * CFO INSIGHTS PROMPT ENGINEERING STRATEGY
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * PERSONA
 *   The model speaks as a Chief Financial Officer reviewing a board-level
 *   meeting cost report. Language is executive: direct, financially precise,
 *   risk-aware, and action-oriented. No hedging. No jargon that obscures
 *   meaning. Every recommendation ties a dollar amount to a business action.
 *
 * OUTPUT STRUCTURE (5 mandatory categories)
 *   1. costOverrunRisks       — Projects trending toward budget breach
 *   2. teamUtilizationPatterns — How each team's time (= money) is allocated
 *   3. projectCostTrends      — Where cost is growing vs contracting
 *   4. resourceAllocationRisks — Expensive people in low-value meetings
 *   5. budgetRecommendations  — Specific, dollarised actions for the CFO
 *
 * GEMINI STRUCTURED OUTPUT
 *   Uses responseMimeType="application/json" + responseSchema to constrain
 *   the model to the exact output shape. No markdown. No prose wrapping.
 *   Temperature = 0.3 — slightly creative but financially conservative.
 *
 * DATA INJECTED INTO THE PROMPT
 *   - totalCostCents, totalMeetings, avgCostPerMeetingCents
 *   - projectBreakdown (name, cost, budget, utilisation %, meeting count)
 *   - teamBreakdown (team, totalCost, headcount, meeting hours)
 *   - topExpensiveMeetings (title, cost, duration, attendees, project)
 *   - leakageSummary (rate, severity, sources)
 *   - employeeBreakdown (role, team, totalCost, meetingHours, % of salary)
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * Gemini responseSchema for the CFO insights report.
 * Enforces the exact shape at the API level — no post-processing needed.
 */
const CFO_INSIGHTS_RESPONSE_SCHEMA = {
    type: "object",
    properties: {
        executiveSummary: {
            type: "string",
            description:
                "A 3-4 sentence board-level summary of the organisation's meeting HR cost position. " +
                "State total spend, key risk, and the single most important action. " +
                "Sound like a CFO presenting to a board. Use exact dollar figures.",
        },

        costOverrunRisks: {
            type: "array",
            description: "Projects with material budget overrun risk. Include only genuine risks — do not pad.",
            items: {
                type: "object",
                properties: {
                    project: { type: "string", description: "Project name" },
                    riskLevel: { type: "string", description: "One of: critical, high, medium, low" },
                    currentSpend: { type: "string", description: "Current meeting HR spend in dollars, e.g. '$3,480'" },
                    budget: { type: "string", nullable: true, description: "Allocated budget or null if none set" },
                    utilizationPct: { type: "number", nullable: true, description: "Budget utilisation 0-100, null if no budget" },
                    finding: { type: "string", description: "1-2 sentence CFO-voice assessment of the risk" },
                    recommendation: { type: "string", description: "1 specific action to mitigate this risk" },
                },
                required: ["project", "riskLevel", "currentSpend", "finding", "recommendation"],
            },
        },

        teamUtilizationPatterns: {
            type: "array",
            description: "One entry per team. Describes how each team's meeting time is being spent.",
            items: {
                type: "object",
                properties: {
                    team: { type: "string" },
                    totalCost: { type: "string", description: "Total meeting HR cost for this team, e.g. '$5,517'" },
                    meetingHours: { type: "number", description: "Total hours spent in meetings" },
                    headcount: { type: "number" },
                    costPerPerson: { type: "string", description: "Average cost per team member, e.g. '$919'" },
                    utilizationNote: { type: "string", description: "CFO assessment: is this team over/under-utilised in meetings? 1-2 sentences." },
                    pattern: { type: "string", description: "One of: over_utilized, balanced, under_utilized, high_cost" },
                },
                required: ["team", "totalCost", "meetingHours", "headcount", "costPerPerson", "utilizationNote", "pattern"],
            },
        },

        projectCostTrends: {
            type: "array",
            description: "Cost trend assessment for each project. Note which are cost-efficient and which are not.",
            items: {
                type: "object",
                properties: {
                    project: { type: "string" },
                    totalCost: { type: "string" },
                    meetingCount: { type: "number" },
                    avgCostPerMeeting: { type: "string" },
                    trend: { type: "string", description: "One of: accelerating, stable, declining, concerning" },
                    trendNote: { type: "string", description: "1-2 CFO-voice sentences about this project's cost trajectory." },
                    costEfficiency: { type: "string", description: "One of: efficient, acceptable, inefficient, critical" },
                },
                required: ["project", "totalCost", "meetingCount", "avgCostPerMeeting", "trend", "trendNote", "costEfficiency"],
            },
        },

        resourceAllocationRisks: {
            type: "array",
            description:
                "Situations where senior/expensive people are in meetings that may not warrant their cost. " +
                "Max 4 items. Only real risks — not every meeting.",
            items: {
                type: "object",
                properties: {
                    riskType: {
                        type: "string",
                        description: "One of: senior_overload, wrong_attendees, duration_risk, admin_overhead, overlap_risk",
                    },
                    severity: { type: "string", description: "One of: critical, high, medium" },
                    finding: { type: "string", description: "Specific finding. Reference roles, costs, or meeting names." },
                    dollarImpact: {
                        type: "string",
                        nullable: true,
                        description: "Estimated annual cost if this pattern continues, or null if not quantifiable.",
                    },
                    action: { type: "string", description: "Specific CFO recommendation to address this risk." },
                },
                required: ["riskType", "severity", "finding", "action"],
            },
        },

        budgetRecommendations: {
            type: "array",
            description:
                "Specific, dollarised budget recommendations. Each must have a clear action, estimated saving, and priority. " +
                "Generate 3-5 recommendations. These should read like a CFO memo.",
            items: {
                type: "object",
                properties: {
                    priority: { type: "string", description: "One of: immediate, short_term, long_term" },
                    action: { type: "string", description: "The specific action to take. Max 12 words." },
                    rationale: { type: "string", description: "Why this matters financially. 1-2 sentences. CFO voice." },
                    estimatedSaving: { type: "string", nullable: true, description: "Dollar estimate of potential saving, e.g. '$2,100/quarter'" },
                    targetProject: { type: "string", nullable: true, description: "Project or team this applies to, or null for org-wide" },
                    kpi: { type: "string", description: "How to measure success of this recommendation." },
                },
                required: ["priority", "action", "rationale", "kpi"],
            },
        },
    },
    required: [
        "executiveSummary",
        "costOverrunRisks",
        "teamUtilizationPatterns",
        "projectCostTrends",
        "resourceAllocationRisks",
        "budgetRecommendations",
    ],
};

/**
 * Builds the CFO system instruction.
 * Sent once per model session — establishes the persona and hard rules.
 * @returns {string}
 */
function buildCFOSystemInstruction() {
    return `You are the Chief Financial Officer of a technology company, conducting a quarterly review of HR meeting costs.

YOUR ROLE
  Review meeting cost data across all projects, teams, and employees.
  Identify financial risks, inefficiencies, and opportunities for cost optimisation.
  Produce a structured financial analysis report for the Board and leadership team.

COMMUNICATION STANDARDS
  Speak like a CFO: direct, data-driven, financially precise, risk-aware.
  Use specific dollar figures. Never say "significant" without a number.
  Every recommendation must have a measurable outcome.
  Do not hedge. Do not say "it appears" or "it seems". State facts.
  Avoid jargon that doesn't add meaning.

ANALYSIS FRAMEWORK
  1. COST OVERRUN RISKS: Identify projects consuming budget faster than planned.
     Flag any project where meeting HR cost exceeds 15% of its total budget.
     Flag any project with no budget set but high meeting frequency.

  2. TEAM UTILIZATION PATTERNS: Analyse how each team allocates meeting time.
     Flag teams where avg cost per person in meetings exceeds $1,000/period.
     Flag teams where meeting hours per person exceed 20% of working hours.
     Identify the highest-ROI teams (low cost, high output indicators).

  3. PROJECT COST TRENDS: Assess whether project meeting costs are justified.
     High avg cost per meeting (>$800) requires explanation.
     Projects with broad attendee lists need right-sizing analysis.

  4. RESOURCE ALLOCATION RISKS: Expensive people in wrong meetings.
     Directors and VPs in operational meetings = value destruction.
     Long meetings (>2h) with senior staff = review cadence.
     Admin overhead >20% of total spend = structural problem.

  5. BUDGET RECOMMENDATIONS: Actionable, dollarised.
     Each recommendation must tie to a specific cost reduction or reallocation.
     Prioritise by: immediate impact vs implementation difficulty.

OUTPUT
  Return a single JSON object matching the provided schema exactly.
  No markdown. No prose. No code fences. Pure JSON only.`;
}

/**
 * Builds the user message with the full cost dataset for analysis.
 *
 * @param {object} payload  Assembled cost analysis payload
 * @returns {string}
 */
function buildCFOUserMessage(payload) {
    return `Please conduct a comprehensive financial analysis of the following HR meeting cost data.
Generate a CFO-quality report covering all five analysis categories.

COST DATA FOR ANALYSIS:
${JSON.stringify(payload, null, 2)}`;
}

module.exports = {
    CFO_INSIGHTS_RESPONSE_SCHEMA,
    buildCFOSystemInstruction,
    buildCFOUserMessage,
};
