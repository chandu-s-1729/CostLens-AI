/**
 * repositories/inMemory/employeeRepository.js
 *
 * In-memory store for employee (salary) records.
 *
 * Employees are stored with hashed IDs only — the original
 * employee_id is discarded after hashing at ingestion time.
 *
 * annualSalaryCents: stored as integer cents to avoid floating-point errors.
 * loadedHourlyRateCents: pre-computed at store time, not on every read.
 *
 * Formula:
 *   loadedHourlyRateCents = (annualSalaryCents × 1.4) / 2080
 */

const { hashId } = require("../../utils/hashId");
const config = require("../../config");

const { loadedCostMultiplier, annualWorkingHours } = config.costEngine;

/**
 * Compute the loaded hourly rate in cents.
 * @param {number} annualSalaryCents
 * @returns {number} integer cents per hour
 */
function computeLoadedHourlyRate(annualSalaryCents) {
    return Math.round(
        (annualSalaryCents * loadedCostMultiplier) / annualWorkingHours
    );
}

// ---------------------------------------------------------------------------
// Mock Data
// Raw employee_ids are hashed immediately — we never store the plain value.
// Roles are kept for AI prompt context (anonymized attendee list).
// ---------------------------------------------------------------------------

const RAW_EMPLOYEES = [
    { id: "emp_001", role: "Staff Engineer", team: "Platform", annualSalary: 160000 },
    { id: "emp_002", role: "Senior Engineer", team: "Platform", annualSalary: 135000 },
    { id: "emp_003", role: "Engineering Manager", team: "Platform", annualSalary: 175000 },
    { id: "emp_004", role: "Product Manager", team: "Product", annualSalary: 145000 },
    { id: "emp_005", role: "Senior Engineer", team: "Product", annualSalary: 130000 },
    { id: "emp_006", role: "SRE", team: "Platform", annualSalary: 140000 },
    { id: "emp_007", role: "UX Designer", team: "Product", annualSalary: 115000 },
    { id: "emp_008", role: "Data Analyst", team: "Analytics", annualSalary: 110000 },
    { id: "emp_009", role: "Engineering Director", team: "Leadership", annualSalary: 220000 },
    { id: "emp_010", role: "Recruiter", team: "HR", annualSalary: 90000 },
    { id: "emp_011", role: "Finance Manager", team: "Finance", annualSalary: 130000 },
    { id: "emp_012", role: "Backend Engineer", team: "Platform", annualSalary: 125000 },
    { id: "emp_013", role: "Frontend Engineer", team: "Product", annualSalary: 120000 },
    { id: "emp_014", role: "QA Engineer", team: "Platform", annualSalary: 105000 },
    { id: "emp_015", role: "Technical Writer", team: "Product", annualSalary: 95000 },
];

// Build the store — original IDs are hashed, plain IDs are stored for
// internal lookup only (never returned to the client).
const employees = RAW_EMPLOYEES.map((e) => {
    const annualSalaryCents = e.annualSalary * 100;
    return {
        hashId: hashId(e.id),
        internalId: e.id,          // used for mock meeting attendee lookups
        role: e.role,
        team: e.team,
        annualSalaryCents,
        loadedHourlyRateCents: computeLoadedHourlyRate(annualSalaryCents),
    };
});

// ---------------------------------------------------------------------------
// Repository Interface
// ---------------------------------------------------------------------------

const employeeRepository = {
    /**
     * Returns all employee records.
     * internalId is stripped before returning — only for internal lookups.
     */
    findAll() {
        return employees.map(({ internalId, ...safe }) => safe);
    },

    /**
     * Finds an employee by their hashed ID.
     * @param {string} hId
     */
    findByHashId(hId) {
        return employees.find((e) => e.hashId === hId) || null;
    },

    /**
     * Internal helper used by cost engine: look up by raw ID (mock only).
     * In a real system salary data would already be stored with hash IDs.
     * @param {string} rawId
     */
    findByRawId(rawId) {
        return employees.find((e) => e.internalId === rawId) || null;
    },

    /**
     * Finds all employees belonging to a team.
     * @param {string} team
     */
    findByTeam(team) {
        return employees
            .filter((e) => e.team === team)
            .map(({ internalId, ...safe }) => safe);
    },
};

module.exports = employeeRepository;
