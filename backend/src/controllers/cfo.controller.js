/**
 * controllers/cfo.controller.js
 *
 * GET /api/v1/cfo-insights
 *
 * Returns the full structured CFO insights report covering:
 *   - Executive summary
 *   - Cost overrun risks (per project)
 *   - Team utilisation patterns
 *   - Project cost trends
 *   - Resource allocation risks
 *   - Budget recommendations
 */

const { generateCFOInsights } = require("../services/cfoInsights.service");
const { successResponse } = require("../utils/formatResponse");
const { HTTP_STATUS } = require("../constants");

const cfoController = {
    async getInsights(req, res) {
        const { report, payload } = await generateCFOInsights();

        res.status(HTTP_STATUS.OK).json(
            successResponse(
                { report, analysisContext: payload.orgSummary },
                {
                    sections: [
                        "executiveSummary",
                        "costOverrunRisks",
                        "teamUtilizationPatterns",
                        "projectCostTrends",
                        "resourceAllocationRisks",
                        "budgetRecommendations",
                    ],
                    generatedAt: new Date().toISOString(),
                }
            )
        );
    },
};

module.exports = cfoController;
