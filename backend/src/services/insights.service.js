/**
 * services/insights.service.js
 *
 * Generates natural-language cost insights using Gemini 2.5 Flash.
 *
 * Takes the aggregated cost data from the cost engine and asks Gemini
 * to surface patterns, anomalies, and recommendations as structured
 * insight objects — each with a type, headline, detail, and severity.
 *
 * In MOCK mode: returns pre-built insights without an API call.
 */

const { GoogleGenerativeAI } = require("@google/generative-ai");
const config = require("../config");
const {
    buildInsightsSystemPrompt,
    buildInsightsUserPrompt,
} = require("../prompts/insightsPrompt");
const { withRetry } = require("../utils/retry");
const logger = require("../utils/logger");
const { ClassificationError } = require("../errors");

const IS_MOCK = config.gemini.apiKey === "mock_key";

let geminiModel = null;

function getGeminiModel() {
    if (!geminiModel) {
        const genAI = new GoogleGenerativeAI(config.gemini.apiKey);
        geminiModel = genAI.getGenerativeModel({ model: config.gemini.model });
    }
    return geminiModel;
}

// ---------------------------------------------------------------------------
// Mock Insights (for development)
// ---------------------------------------------------------------------------

/**
 * Returns pre-built mock insights based on the cost data shape.
 * @param {object} costData
 * @returns {object[]}
 */
function buildMockInsights(costData) {
    const { projectBreakdown = [], totalCostDollars = "0" } = costData;

    const topProject = projectBreakdown.sort
        ? [...projectBreakdown].sort((a, b) => b.totalCostCents - a.totalCostCents)[0]
        : null;

    return [
        {
            type: "benchmark",
            severity: "info",
            headline: "Total meeting cost this period",
            detail: `Your organization spent $${totalCostDollars} in meeting HR costs this period across all classified meetings.`,
            affectedProject: null,
        },
        topProject && {
            type: "overspend",
            severity: "warning",
            headline: `${topProject.project} is your highest-cost project`,
            detail: `${topProject.project} accounts for $${topProject.totalCostDollars} in meeting costs — the largest single project allocation this period.`,
            affectedProject: topProject.project,
        },
        {
            type: "efficiency",
            severity: "info",
            headline: "All-Hands meetings carry significant cost",
            detail: "Company-wide all-hands meetings involve all 15 employees. Consider async updates for information-only content to reduce meeting cost.",
            affectedProject: "General Admin",
        },
        {
            type: "trend",
            severity: "positive",
            headline: "Interview cost is proportional to team size",
            detail: "Hiring Process meeting costs are in line with current headcount targets. No immediate action required.",
            affectedProject: "Hiring Process",
        },
        {
            type: "anomaly",
            severity: "warning",
            headline: "5 meetings in review queue",
            detail: "5 meetings could not be classified with high confidence. Until resolved, their costs are excluded from project totals. Review and assign them.",
            affectedProject: null,
        },
        {
            type: "efficiency",
            severity: "info",
            headline: "Q3 Planning has a high avg cost per meeting",
            detail: "Q3 Planning meetings average $400+ per session due to high-seniority attendees. Consider limiting attendees to decision-makers only.",
            affectedProject: "Q3 Planning",
        },
    ].filter(Boolean);
}

// ---------------------------------------------------------------------------
// Core Insights Generation
// ---------------------------------------------------------------------------

/**
 * Parses Gemini's insights response.
 * @param {string} rawText
 * @returns {object[]}
 */
function parseInsightsResponse(rawText) {
    try {
        const cleaned = rawText
            .replace(/```json\n?/gi, "")
            .replace(/```\n?/g, "")
            .trim();
        const parsed = JSON.parse(cleaned);
        if (!Array.isArray(parsed)) throw new Error("Response is not an array");
        return parsed;
    } catch {
        throw new ClassificationError(`Failed to parse insights response: ${rawText.slice(0, 100)}`);
    }
}

/**
 * Generates insights from aggregated cost data.
 *
 * @param {object} costData   Output from costEngine.buildOrgSummary() or aggregateByProject()
 * @returns {Promise<object[]>}  Array of insight objects
 */
async function generateInsights(costData) {
    if (IS_MOCK) {
        logger.debug("[Insights] Mock mode — returning pre-built insights");
        return buildMockInsights(costData);
    }

    const systemPrompt = buildInsightsSystemPrompt();
    const userPrompt = buildInsightsUserPrompt(costData);
    const model = getGeminiModel();

    return withRetry(async () => {
        const result = await model.generateContent({
            systemInstruction: systemPrompt,
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.4,
            },
        });

        const rawText = result.response.text();
        logger.debug("[Insights] Gemini response received", {
            responseLength: rawText.length,
        });

        return parseInsightsResponse(rawText);
    });
}

module.exports = { generateInsights };
