/**
 * utils/logger.js
 *
 * Lightweight structured logger.
 * In production this would be replaced with winston or pino,
 * but this keeps the MVP dependency list lean.
 *
 * Outputs JSON lines so log aggregators (Datadog, CloudWatch) can parse them.
 */

const config = require("../config");

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const MIN_LEVEL = config.server.isDev ? LEVELS.debug : LEVELS.info;

function log(level, message, context = {}) {
    if (LEVELS[level] < MIN_LEVEL) return;

    const entry = {
        ts: new Date().toISOString(),
        level,
        message,
        ...context,
    };

    if (level === "error") {
        console.error(JSON.stringify(entry));
    } else {
        console.log(JSON.stringify(entry));
    }
}

const logger = {
    debug: (msg, ctx) => log("debug", msg, ctx),
    info: (msg, ctx) => log("info", msg, ctx),
    warn: (msg, ctx) => log("warn", msg, ctx),
    error: (msg, ctx) => log("error", msg, ctx),
};

module.exports = logger;
