/**
 * repositories/inMemory/projectRepository.js
 *
 * In-memory store for project records.
 *
 * Projects are the top-level cost attribution targets.
 * Every classified meeting is assigned to one project.
 *
 * budgetCents: optional planned people-cost budget for the project.
 * totalCostCents: aggregated from CostRecords — computed on read,
 *                 not stored here (avoids sync issues).
 */

const projects = [
    {
        id: "proj_001",
        name: "Platform Reliability",
        category: "Engineering",
        description: "SLA/SLO maintenance, incident response, and reliability improvements.",
        team: "Platform",
        budgetCents: 5000000, // $50,000
        active: true,
        createdAt: "2026-01-01T00:00:00Z",
    },
    {
        id: "proj_002",
        name: "Customer Onboarding",
        category: "Product",
        description: "End-to-end onboarding flow improvements for new enterprise customers.",
        team: "Product",
        budgetCents: 3500000, // $35,000
        active: true,
        createdAt: "2026-01-15T00:00:00Z",
    },
    {
        id: "proj_003",
        name: "Q3 Planning",
        category: "Operations",
        description: "Quarterly planning cycles, OKR setting, and roadmap alignment.",
        team: "Leadership",
        budgetCents: 2000000, // $20,000
        active: true,
        createdAt: "2026-03-01T00:00:00Z",
    },
    {
        id: "proj_004",
        name: "Engineering Infrastructure",
        category: "Engineering",
        description: "CI/CD pipeline, developer tooling, and monorepo maintenance.",
        team: "Platform",
        budgetCents: 4000000, // $40,000
        active: true,
        createdAt: "2026-01-01T00:00:00Z",
    },
    {
        id: "proj_005",
        name: "Hiring Process",
        category: "Recruiting",
        description: "Technical interviews, recruiter syncs, and offer calibrations.",
        team: "HR",
        budgetCents: 1500000, // $15,000
        active: true,
        createdAt: "2026-02-01T00:00:00Z",
    },
    {
        id: "proj_006",
        name: "Data Analytics Platform",
        category: "Engineering",
        description: "Internal analytics tooling, dashboards, and data pipeline work.",
        team: "Analytics",
        budgetCents: 3000000, // $30,000
        active: true,
        createdAt: "2026-02-15T00:00:00Z",
    },
    {
        id: "proj_007",
        name: "General Admin",
        category: "Admin",
        description: "All-hands, company updates, and non-project administrative meetings.",
        team: null,
        budgetCents: null,
        active: true,
        createdAt: "2026-01-01T00:00:00Z",
    },
];

// ---------------------------------------------------------------------------
// Repository Interface
// ---------------------------------------------------------------------------

const projectRepository = {
    /** Returns all projects. */
    findAll() {
        return [...projects];
    },

    /**
     * Finds a project by ID.
     * @param {string} id
     */
    findById(id) {
        return projects.find((p) => p.id === id) || null;
    },

    /**
     * Finds a project by exact name (used by AI response parser).
     * @param {string} name
     */
    findByName(name) {
        return (
            projects.find(
                (p) => p.name.toLowerCase() === name.toLowerCase()
            ) || null
        );
    },

    /** Returns all project names — used to build AI system prompts. */
    getAllNames() {
        return projects.filter((p) => p.active).map((p) => p.name);
    },
};

module.exports = projectRepository;
