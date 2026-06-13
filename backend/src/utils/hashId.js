/**
 * utils/hashId.js
 *
 * One-way hashing for employee identifiers.
 * Ensures no PII (names, email addresses) is persisted in the data store.
 *
 * Uses Node's built-in crypto module — no external dependency needed.
 * SHA-256 is sufficient here because this is pseudonymization, not
 * a security-critical password hash (no need for bcrypt/argon2).
 */

const crypto = require("crypto");

/**
 * Returns a hex SHA-256 hash of the given identifier.
 *
 * @param {string} id   Raw employee identifier (email, ID, etc.)
 * @returns {string}    Hex digest — safe to store
 */
function hashId(id) {
    if (!id || typeof id !== "string") {
        throw new Error("hashId requires a non-empty string");
    }
    return crypto.createHash("sha256").update(id.trim().toLowerCase()).digest("hex");
}

module.exports = { hashId };
