/**
 * utils/retry.js
 *
 * Generic exponential backoff retry utility.
 * Used by the classification service when Gemini API calls fail.
 *
 * Strategy: wait 2^attempt * baseDelayMs before each retry.
 * Example with baseDelayMs=500, maxAttempts=3:
 *   Attempt 1: immediate
 *   Attempt 2: wait 500ms
 *   Attempt 3: wait 1000ms
 */

const logger = require("./logger");

/**
 * Retries an async function with exponential backoff.
 *
 * @param {Function} fn            Async function to call
 * @param {number}   maxAttempts   Max number of total attempts (default 3)
 * @param {number}   baseDelayMs   Base delay in ms before doubling (default 500)
 * @returns {Promise<*>}
 * @throws The last error after all attempts are exhausted
 */
async function withRetry(fn, maxAttempts = 3, baseDelayMs = 500) {
    let lastError;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;

            if (attempt < maxAttempts) {
                const delayMs = Math.pow(2, attempt - 1) * baseDelayMs;
                logger.warn(`[Retry] Attempt ${attempt} failed. Retrying in ${delayMs}ms...`, {
                    error: error.message,
                    attempt,
                    maxAttempts,
                });
                await new Promise((resolve) => setTimeout(resolve, delayMs));
            }
        }
    }

    logger.error(`[Retry] All ${maxAttempts} attempts failed.`, {
        error: lastError.message,
    });

    throw lastError;
}

module.exports = { withRetry };
