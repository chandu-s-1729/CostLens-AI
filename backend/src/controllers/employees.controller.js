/**
 * controllers/employees.controller.js
 *
 * Handles HTTP for:
 *   GET /api/v1/employees
 *
 * Returns PII-safe employee records (hash IDs, roles, teams, rates).
 */

const { getEmployees, getTeamSummaries } = require("../services/employees.service");
const { successResponse } = require("../utils/formatResponse");
const { HTTP_STATUS } = require("../constants");

const employeesController = {
    /**
     * GET /employees
     * Returns all employees with anonymized identifiers and loaded rates.
     */
    list(req, res) {
        const employees = getEmployees();
        res.status(HTTP_STATUS.OK).json(
            successResponse(employees, {
                total: employees.length,
                note: "All employee identifiers are hashed. No PII is returned.",
            })
        );
    },

    /**
     * GET /employees/teams
     * Returns team-level summaries with cost contributions.
     */
    teamSummaries(req, res) {
        const teams = getTeamSummaries();
        res.status(HTTP_STATUS.OK).json(
            successResponse(teams, { total: teams.length })
        );
    },
};

module.exports = employeesController;
