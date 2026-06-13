/**
 * services/gemini.service.js
 *
 * Dedicated Gemini client service.
 *
 * Responsibilities:
 *   - Singleton model instantiation (one client, reused across calls)
 *   - Structured JSON output via responseMimeType + responseSchema
 *   - Retry with exponential backoff for transient failures
 *   - Response parsing and schema validation
 *   - Clear error propagation (ClassificationError for attribution failures)
 *
 * Used by: attribution.service.js, insights.service.js (future)
 *
 * This is deliberately NOT tied to attribution logic — it is a general
 * Gemini wrapper that any service can call with its own prompt and schema.
 */

const { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } = require("@google/generative-ai");
const config = require("../config");
const { withRetry } = require("../utils/retry");
const logger = require("../utils/logger");
const { ClassificationError } = require("../errors");

// ─────────────────────────────────────────────────────────────────────────────
// Singleton client
// ─────────────────────────────────────────────────────────────────────────────

/** @type {import("@google/generative-ai").GenerativeModel | null} */
let _model = null;

/**
 * Returns the singleton Gemini GenerativeModel instance.
 * Lazily initialised — no model is created until the first call.
 *
 * Safety settings are configured to allow work-related content while
 * blocking genuinely harmful output. The model receives professional
 * meeting data, not user-generated content, so medium thresholds are safe.
 *
 * @returns {import("@google/generative-ai").GenerativeModel}
 */
function getModel() {
    if (!_model) {
        const genAI = new GoogleGenerativeAI(config.gemini.apiKey);
        _model = genAI.getGenerativeModel({
            model: config.gemini.model,
            safetySettings: [
                {
                    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
                {
                    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
                {
                    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
                {
                    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
            ],
        });
        logger.info("[Gemini] Model client initialised", { model: config.gemini.model });
    }
    return _model;
}

// ─────────────────────────────────────────────────────────────────────────────
// Core call
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calls Gemini with structured JSON output.
 *
 * Gemini's structured output mode (responseMimeType = "application/json"
 * + responseSchema) constrains the model to return valid JSON that matches
 * the provided schema. This eliminates markdown fences, prose wrapping,
 * and schema drift in the model's response.
 *
 * @param {object} options
 * @param {string}   options.systemInstruction   System-level context and rules
 * @param {string}   options.userMessage         The per-request user message
 * @param {object}   options.responseSchema      JSON Schema object the response must match
 * @param {number}   [options.temperature=0.1]   Sampling temperature (0 = deterministic)
 * @param {number}   [options.maxRetries=3]       Max retry attempts on failure
 *
 * @returns {Promise<object>}  Parsed JSON object matching responseSchema
 * @throws  {ClassificationError} After all retries are exhausted
 */
async function callStructured({ systemInstruction, userMessage, responseSchema, temperature = 0.1, maxRetries = 3 }) {
    const model = getModel();

    return withRetry(async () => {
        logger.debug("[Gemini] Calling structured output API", {
            model: config.gemini.model,
            temperature,
            messageLength: userMessage.length,
        });

        const result = await model.generateContent({
            systemInstruction,
            contents: [
                {
                    role: "user",
                    parts: [{ text: userMessage }],
                },
            ],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema,
                temperature,
                // Limit output tokens — attribution responses are small
                maxOutputTokens: 1024,
            },
        });

        // Check for blocked content (safety filter triggered)
        const candidate = result.response.candidates?.[0];
        if (!candidate) {
            throw new ClassificationError("Gemini returned no candidates — response may have been blocked");
        }

        if (candidate.finishReason === "SAFETY") {
            throw new ClassificationError("Gemini response blocked by safety filters");
        }

        const rawText = result.response.text();

        if (!rawText || rawText.trim() === "") {
            throw new ClassificationError("Gemini returned an empty response");
        }

        logger.debug("[Gemini] Response received", {
            finishReason: candidate.finishReason,
            responseLength: rawText.length,
        });

        // Parse — with structured output the response should already be valid JSON
        let parsed;
        try {
            parsed = JSON.parse(rawText);
        } catch (parseError) {
            // Fallback: strip any accidental fences and retry parse
            const cleaned = rawText
                .replace(/```json\n?/gi, "")
                .replace(/```\n?/g, "")
                .trim();
            try {
                parsed = JSON.parse(cleaned);
            } catch {
                throw new ClassificationError(
                    `Gemini response is not valid JSON. Raw: ${rawText.slice(0, 200)}`
                );
            }
        }

        return parsed;
    }, maxRetries);
}

/**
 * Returns whether the service is running in mock mode.
 * Consumers can use this to skip the Gemini call entirely.
 * @returns {boolean}
 */
function isMockMode() {
    return config.gemini.apiKey === "mock_key";
}

module.exports = { callStructured, isMockMode, getModel };
