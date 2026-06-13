/**
 * services/classification.service.js
 *
 * Orchestrates AI-powered meeting classification using Gemini 2.5 Flash.
 *
 * Flow:
 *   1. Receive meetings to classify
 *   2. Enrich each meeting with attendee roles (anonymized — no names)
 *   3. Batch into groups of 10 (rate limit buffer)
 *   4. For each batch: build prompt → call Gemini → parse response
 *   5. Apply confidence gate (threshold from config)
 *   6. Update meeting records in repository
 *   7. Return classified meetings
 *
 * In MOCK mode (GEMINI_API_KEY=mock_key): returns pre-built mock
 * classifications without making real API calls. This allows full
 * frontend development without burning API quota.
 */

const { GoogleGenerativeAI } = require("@google/generative-ai");
const config = require("../config");
const { buildSystemPrompt, buildUserPrompt } = require("../prompts/classificationPrompt");
const { withRetry } = require("../utils/retry");
const { batchArray } = require("../utils/batchArray");
const logger = require("../utils/logger");
const meetingRepository = require("../repositories/inMemory/meetingRepository");
const employeeRepository = require("../repositories/inMemory/employeeRepository");
const projectRepository = require("../repositories/inMemory/projectRepository");
const { ClassificationError } = require("../errors");
const { CLASSIFICATION_SOURCE, REVIEW_STATUS, MEETING_CATEGORIES } = require("../constants");

const BATCH_SIZE = 10;
const IS_MOCK = config.gemini.apiKey === "mock_key";

// ---------------------------------------------------------------------------
// Gemini Client (only initialized when not in mock mode)
// ---------------------------------------------------------------------------
let geminiModel = null;

function getGeminiModel() {
    if (!geminiModel) {
        const genAI = new GoogleGenerativeAI(config.gemini.apiKey);
        geminiModel = genAI.getGenerativeModel({ model: config.gemini.model });
    }
    return geminiModel;
}

// ---------------------------------------------------------------------------
// Response Parser
// ---------------------------------------------------------------------------

/**
 * Parses and validates the raw JSON string returned by Gemini.
 *
 * @param {string} rawText   Raw text response from Gemini
 * @param {object[]} meetings The meetings that were classified (for ID validation)
 * @returns {object[]}        Array of classification result objects
 * @throws {ClassificationError} If JSON is invalid or schema doesn't match
 */
function parseClassificationResponse(rawText, meetings) {
    let parsed;
    try {
        // Strip any accidental markdown fences the model may add
        const cleaned = rawText
            .replace(/```json\n?/gi, "")
            .replace(/```\n?/g, "")
            .trim();
        parsed = JSON.parse(cleaned);
    } catch {
        throw new ClassificationError(`Gemini response is not valid JSON: ${rawText.slice(0, 100)}`);
    }

    if (!Array.isArray(parsed)) {
        throw new ClassificationError("Gemini response is not a JSON array");
    }

    // Validate each result has the required shape
    const meetingIds = new Set(meetings.map((m) => m.id));
    return parsed.filter((item) => {
        if (!item.id || !meetingIds.has(item.id)) return false;
        if (typeof item.confidence !== "number") return false;
        return true;
    });
}

// ---------------------------------------------------------------------------
// Mock Classification (for development without API key)
// ---------------------------------------------------------------------------

/**
 * Returns mock classifications for a batch of meetings.
 * Uses a simple keyword-matching heuristic for realistic mock data.
 *
 * @param {object[]} meetings
 * @returns {object[]}
 */
function mockClassify(meetings) {
    const projectNames = projectRepository.getAllNames();

    return meetings.map((m) => {
        const title = (m.title || "").toLowerCase();
        const desc = (m.description || "").toLowerCase();
        const text = `${title} ${desc}`;

        let project = null;
        let category = MEETING_CATEGORIES.UNKNOWN;
        let confidence = 0.45;
        let rationale = "Mock classification — insufficient signal for confident assignment.";

        if (text.includes("sla") || text.includes("slo") || text.includes("incident") || text.includes("on-call") || text.includes("reliability")) {
            project = "Platform Reliability";
            category = MEETING_CATEGORIES.ENGINEERING;
            confidence = 0.92;
            rationale = "Title/description references SLA, SLO, incidents, or reliability work.";
        } else if (text.includes("ci/cd") || text.includes("pipeline") || text.includes("developer experience") || text.includes("devex") || text.includes("infrastructure")) {
            project = "Engineering Infrastructure";
            category = MEETING_CATEGORIES.ENGINEERING;
            confidence = 0.88;
            rationale = "References engineering tooling, pipelines, or developer infrastructure.";
        } else if (text.includes("onboard")) {
            project = "Customer Onboarding";
            category = MEETING_CATEGORIES.PRODUCT;
            confidence = 0.91;
            rationale = "Explicit reference to onboarding in title or description.";
        } else if (text.includes("okr") || text.includes("roadmap") || text.includes("q3") || text.includes("quarter") || text.includes("planning")) {
            project = "Q3 Planning";
            category = MEETING_CATEGORIES.OPERATIONS;
            confidence = 0.87;
            rationale = "References quarterly planning, OKRs, or roadmap activities.";
        } else if (text.includes("interview") || text.includes("hiring") || text.includes("offer") || text.includes("recruit") || text.includes("candidate")) {
            project = "Hiring Process";
            category = MEETING_CATEGORIES.RECRUITING;
            confidence = 0.93;
            rationale = "References interview, hiring, or candidate evaluation activities.";
        } else if (text.includes("analytics") || text.includes("dashboard") || text.includes("data pipeline") || text.includes("metrics")) {
            project = "Data Analytics Platform";
            category = MEETING_CATEGORIES.ENGINEERING;
            confidence = 0.82;
            rationale = "References analytics, dashboards, or data pipeline work.";
        } else if (text.includes("all-hands") || text.includes("all hands") || text.includes("1:1") || text.includes("company update")) {
            project = "General Admin";
            category = MEETING_CATEGORIES.ADMIN;
            confidence = 0.96;
            rationale = "All-hands or 1:1 meetings are administrative activities.";
        }

        return {
            id: m.id,
            project,
            category,
            confidence,
            rationale,
        };
    });
}

// ---------------------------------------------------------------------------
// Core Classification
// ---------------------------------------------------------------------------

/**
 * Enriches meetings with anonymized attendee roles for the prompt.
 *
 * @param {object[]} meetings
 * @returns {object[]}
 */
function enrichWithRoles(meetings) {
    return meetings.map((m) => ({
        ...m,
        attendeeRoles: (m.attendeeIds || []).map((id) => {
            const emp = employeeRepository.findByRawId(id);
            return emp ? emp.role : "Unknown Role";
        }),
    }));
}

/**
 * Calls Gemini API to classify a single batch of meetings.
 *
 * @param {object[]} batch      Enriched meeting records
 * @param {string[]} projectNames
 * @returns {object[]}          Classification results
 */
async function classifyBatch(batch, projectNames) {
    if (IS_MOCK) {
        logger.debug("[Classification] Mock mode — skipping Gemini API call", {
            batchSize: batch.length,
        });
        return mockClassify(batch);
    }

    const systemPrompt = buildSystemPrompt(projectNames);
    const userPrompt = buildUserPrompt(batch);
    const model = getGeminiModel();

    return withRetry(async () => {
        const result = await model.generateContent({
            systemInstruction: systemPrompt,
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.1,  // Low temperature for deterministic classification
            },
        });

        const rawText = result.response.text();
        logger.debug("[Classification] Gemini response received", {
            batchSize: batch.length,
            responseLength: rawText.length,
        });

        return parseClassificationResponse(rawText, batch);
    });
}

/**
 * Main entry point. Classifies a list of meetings and persists results.
 *
 * Handles two modes:
 *   1. Existing meetings (IDs already in the repository) — update in place
 *   2. New meetings (IDs not in repository) — save first, then update
 *
 * @param {object[]} meetings  Meeting records to classify
 * @returns {Promise<object>}  { classified, pendingReview, failed }
 */
async function classifyMeetings(meetings) {
    // Save any meetings that don't already exist in the store
    const newMeetings = meetings.filter(
        (m) => !meetingRepository.findById(m.id)
    );
    if (newMeetings.length > 0) {
        meetingRepository.saveAll(
            newMeetings.map((m) => ({
                ...m,
                project: null,
                category: MEETING_CATEGORIES.UNKNOWN,
                confidence: 0,
                rationale: null,
                classifiedBy: null,
                reviewStatus: null,
                costCents: null,
            }))
        );
        logger.info("[Classification] Saved new meetings to store", {
            count: newMeetings.length,
        });
    }
    const projectNames = projectRepository.getAllNames();
    const enriched = enrichWithRoles(meetings);
    const batches = batchArray(enriched, BATCH_SIZE);

    const classified = [];
    const pendingReview = [];
    const failed = [];

    logger.info("[Classification] Starting classification pipeline", {
        total: meetings.length,
        batches: batches.length,
        mode: IS_MOCK ? "mock" : "gemini",
    });

    for (const batch of batches) {
        try {
            const results = await classifyBatch(batch, projectNames);

            for (const result of results) {
                const isHighConfidence =
                    result.confidence >= config.costEngine.confidenceThreshold;

                const update = {
                    project: result.project,
                    category: result.category,
                    confidence: result.confidence,
                    rationale: result.rationale,
                    classifiedBy: CLASSIFICATION_SOURCE.AI,
                    reviewStatus: isHighConfidence ? null : REVIEW_STATUS.PENDING,
                    classifiedAt: new Date().toISOString(),
                };

                meetingRepository.update(result.id, update);

                if (isHighConfidence) {
                    classified.push({ id: result.id, ...update });
                } else {
                    pendingReview.push({ id: result.id, ...update });
                }
            }
        } catch (error) {
            logger.error("[Classification] Batch failed", {
                batchIds: batch.map((m) => m.id),
                error: error.message,
            });
            // Mark all meetings in failed batch as pending review
            for (const meeting of batch) {
                meetingRepository.update(meeting.id, {
                    project: null,
                    confidence: 0,
                    reviewStatus: REVIEW_STATUS.PENDING,
                    classifiedBy: CLASSIFICATION_SOURCE.AI,
                    rationale: "Classification failed — manual review required.",
                });
                failed.push(meeting.id);
            }
        }
    }

    logger.info("[Classification] Pipeline complete", {
        classified: classified.length,
        pendingReview: pendingReview.length,
        failed: failed.length,
    });

    return { classified, pendingReview, failed };
}

module.exports = { classifyMeetings };
