/**
 * src/index.js — CostLens AI Backend Entry Point
 *
 * Bootstraps the Express app in the correct middleware order:
 *   Security → Parsing → Logging → Rate Limiting → Routes → Error Handling
 *
 * Also handles graceful shutdown on SIGTERM/SIGINT so in-flight
 * requests are not dropped when the process is stopped.
 */

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

const config = require("./config");
const requestLogger = require("./middleware/requestLogger");
const errorHandler = require("./middleware/errorHandler");
const { apiLimiter } = require("./middleware/rateLimiter");
const apiRouter = require("./routes");
const logger = require("./utils/logger");
const { computeAllMeetingCosts } = require("./services/costEngine.service");

// ---------------------------------------------------------------------------
// App Setup
// ---------------------------------------------------------------------------
const app = express();

// ── 1. Security headers (must be first) ─────────────────────────────────────
app.use(helmet());

// ── 2. CORS ──────────────────────────────────────────────────────────────────
app.use(
    cors({
        origin: config.cors.frontendUrl,
        methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: true,
    })
);

// ── 3. Body parsers ──────────────────────────────────────────────────────────
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// ── 4. Request logging ───────────────────────────────────────────────────────
app.use(requestLogger);

// ── 5. Global rate limiter ───────────────────────────────────────────────────
app.use(apiLimiter);

// ── 6. API routes ────────────────────────────────────────────────────────────
app.use("/api/v1", apiRouter);

// ── 7. 404 handler (must come before error handler) ──────────────────────────
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        error: {
            code: "NOT_FOUND",
            message: "The requested endpoint does not exist.",
        },
    });
});

// ── 8. Centralized error handler (must be last) ───────────────────────────────
app.use(errorHandler);

// ---------------------------------------------------------------------------
// Startup Initialization
// ---------------------------------------------------------------------------

/**
 * Runs on startup to pre-compute costs for all mock meetings.
 * In production this would be a scheduled job or triggered by ingestion.
 */
function initialize() {
    logger.info("[Init] Running startup cost computation...");
    try {
        computeAllMeetingCosts();
        logger.info("[Init] Startup cost computation complete.");
    } catch (err) {
        logger.error("[Init] Startup cost computation failed", { error: err.message });
    }
}

// ---------------------------------------------------------------------------
// Server Start
// ---------------------------------------------------------------------------

const server = app.listen(config.server.port, () => {
    logger.info(`[Server] CostLens AI backend running`, {
        port: config.server.port,
        env: config.server.nodeEnv,
        geminiMode: config.gemini.apiKey === "mock_key" ? "MOCK" : "LIVE",
        frontendUrl: config.cors.frontendUrl,
    });

    initialize();
});

// ---------------------------------------------------------------------------
// Graceful Shutdown
// ---------------------------------------------------------------------------

function shutdown(signal) {
    logger.info(`[Server] ${signal} received — graceful shutdown initiated`);
    server.close(() => {
        logger.info("[Server] HTTP server closed. Exiting.");
        process.exit(0);
    });

    // Force exit if shutdown takes more than 10 seconds
    setTimeout(() => {
        logger.error("[Server] Forced exit after shutdown timeout");
        process.exit(1);
    }, 10_000);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

// Catch unhandled promise rejections (safety net — not a substitute for
// proper async error handling in each service)
process.on("unhandledRejection", (reason) => {
    logger.error("[Process] Unhandled promise rejection", {
        reason: reason?.message || reason,
    });
});

module.exports = app; // For testing
