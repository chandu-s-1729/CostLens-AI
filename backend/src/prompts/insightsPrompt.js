/**
 * prompts/insightsPrompt.js
 *
 * Builds Gemini prompts for generating natural-language cost insights
 * from aggregated project cost data.
 *
 * The model receives a cost summary and returns a structured JSON array
 * of insight objects — each with a type, headline, detail, and severity.
 */

/**
 * Builds the system prompt for the insights generator.
 * @returns {string}
 */
function buildInsightsSystemPrompt() {
    return `You are a financial intelligence analyst for an HR Cost Intelligence system.

You receive aggregated meeting cost data and generate actionable insights for engineering managers and executives.

INSIGHT TYPES:
  - "overspend"      → A project is spending significantly above its budget
  - "anomaly"        → Unusual spike or drop in meeting cost for a project
  - "efficiency"     → Recommendation to reduce meeting cost
  - "benchmark"      → Comparison to org-wide average cost per meeting
  - "trend"          → Positive or negative cost trend over time

SEVERITY LEVELS: "critical", "warning", "info", "positive"

RULES:
1. Respond ONLY with a valid JSON array. No markdown, no prose.
2. Generate between 3 and 6 insights based on the data provided.
3. Be specific — reference project names and dollar amounts.
4. Convert cents to dollars in your response text (divide by 100).
5. Keep each "detail" under 40 words.

RESPONSE SCHEMA:
[
  {
    "type": "<insight type>",
    "severity": "<severity level>",
    "headline": "<short headline, max 10 words>",
    "detail": "<detailed explanation, max 40 words>",
    "affectedProject": "<project name or null for org-wide>"
  }
]`;
}

/**
 * Builds the user prompt containing the cost data to analyze.
 * @param {object} costData   Aggregated cost summary from cost engine
 * @returns {string}
 */
function buildInsightsUserPrompt(costData) {
    return `Analyze the following meeting cost data and generate insights.\n\n${JSON.stringify(costData, null, 2)}`;
}

module.exports = { buildInsightsSystemPrompt, buildInsightsUserPrompt };
