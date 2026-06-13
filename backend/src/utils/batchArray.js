/**
 * utils/batchArray.js
 *
 * Splits an array into chunks of a given size.
 * Used to batch meetings before sending to the Gemini API
 * to stay within token/rate limits.
 *
 * Example:
 *   batchArray([1,2,3,4,5], 2) → [[1,2], [3,4], [5]]
 *
 * @param {Array}  arr       Source array
 * @param {number} batchSize Max items per batch
 * @returns {Array[]}
 */
function batchArray(arr, batchSize) {
    if (!Array.isArray(arr)) return [];
    if (batchSize <= 0) throw new Error("batchSize must be greater than 0");

    const batches = [];
    for (let i = 0; i < arr.length; i += batchSize) {
        batches.push(arr.slice(i, i + batchSize));
    }
    return batches;
}

module.exports = { batchArray };
