/**
 * services/employees.service.js
 *
 * Business logic for employee reads.
 * Returns safe (PII-free) employee records to authorized callers.
 *
 * The raw employee IDs are never returned — only hashIds are exposed.
 */

const employeeRepository = require("../repositories/inMemory/employeeRepository");
const { aggregateByTeam } = require("./costEngine.service");

/**
 * Returns all employees (PII-safe: hashId, role, team, rate).
 * @returns {object[]}
 */
function getEmployees() {
    return employeeRepository.findAll();
}

/**
 * Returns employees grouped by team with cost contribution totals.
 * Merges employee list with team-level cost aggregations.
 * @returns {object[]} TeamSummary[]
 */
function getTeamSummaries() {
    const teamCosts = aggregateByTeam();
    const employees = employeeRepository.findAll();

    // Group employees by team
    const teamEmployees = {};
    for (const emp of employees) {
        if (!teamEmployees[emp.team]) teamEmployees[emp.team] = [];
        teamEmployees[emp.team].push(emp);
    }

    return teamCosts.map((tc) => ({
        ...tc,
        headcount: (teamEmployees[tc.team] || []).length,
        members: teamEmployees[tc.team] || [],
        avgContributionPerPersonCents:
            (teamEmployees[tc.team] || []).length > 0
                ? Math.round(
                    tc.totalContributionCents / (teamEmployees[tc.team] || []).length
                )
                : 0,
    }));
}

module.exports = { getEmployees, getTeamSummaries };
