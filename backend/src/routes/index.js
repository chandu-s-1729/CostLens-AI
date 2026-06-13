/**
 * routes/index.js
 *
 * Root router. Mounts all feature routers under /api/v1.
 * This is the only file that knows the full URL prefix structure.
 */

const { Router } = require("express");

const projectsRouter = require("./projects.routes");
const meetingsRouter = require("./meetings.routes");
const employeesRouter = require("./employees.routes");
const aiRouter = require("./ai.routes");
const attributionRouter = require("./attribution.routes");
const costRouter = require("./costEngine.routes");
const cfoRouter = require("./cfo.routes");

const router = Router();

// ── Resource routes ─────────────────────────────────────────────────────────
router.use("/projects", projectsRouter);
router.use("/meetings", meetingsRouter);
router.use("/employees", employeesRouter);

// ── Cost Calculation Engine ──────────────────────────────────────────────────
router.use("/cost", costRouter);

// ── AI CFO Insights ──────────────────────────────────────────────────────────
router.use("/", cfoRouter);

// ── AI Attribution Engine ────────────────────────────────────────────────────
router.use("/", attributionRouter);

// ── AI-powered routes (rate-limited) ────────────────────────────────────────
router.use("/", aiRouter);

// ── Health check ─────────────────────────────────────────────────────────────
router.get("/health", (_req, res) => {
    res.json({
        status: "ok",
        service: "costlens-ai-backend",
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
    });
});

module.exports = router;
