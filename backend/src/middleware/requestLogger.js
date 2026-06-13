/**
 * middleware/requestLogger.js
 *
 * Logs every inbound HTTP request with method, path, status, and duration.
 * Runs via morgan with a custom token for structured JSON output.
 *
 * Development: concise dev format (colored, readable)
 * Production:  JSON format (for log aggregators)
 */

const morgan = require("morgan");
const config = require("../config");

const requestLogger = config.server.isDev
    ? morgan("dev")
    : morgan((tokens, req, res) => {
        return JSON.stringify({
            ts: tokens.date(req, res, "iso"),
            method: tokens.method(req, res),
            url: tokens.url(req, res),
            status: parseInt(tokens.status(req, res), 10),
            durationMs: parseFloat(tokens["response-time"](req, res)),
            contentLength: tokens.res(req, res, "content-length"),
        });
    });

module.exports = requestLogger;
