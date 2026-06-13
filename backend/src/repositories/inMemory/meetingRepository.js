/**
 * repositories/inMemory/meetingRepository.js
 *
 * In-memory store for meeting records.
 *
 * Meetings start UNCLASSIFIED and progress through states:
 *   UNCLASSIFIED → CLASSIFIED (auto, confidence >= 0.75)
 *                → REVIEW_PENDING (low confidence)
 *                → COSTED (after cost engine runs)
 *
 * durationHours: stored as a float (e.g. 1.5 for 90 minutes)
 * attendeeIds: array of raw employee IDs (mock only — in production these
 *              would be stored as hash IDs)
 * costCents: set after cost engine runs; null until then
 */

const { MEETING_CATEGORIES, CLASSIFICATION_SOURCE, REVIEW_STATUS } = require("../../constants");

// ---------------------------------------------------------------------------
// Mock Data — 20 pre-seeded meetings across projects and teams
// ---------------------------------------------------------------------------

let meetings = [
    // ── Platform Reliability ────────────────────────────────────────────────
    {
        id: "mtg_001",
        title: "Weekly SLA Review",
        description: "Review SLO breach metrics from the past week. Assign action items for infra improvements.",
        date: "2026-06-02T10:00:00Z",
        durationHours: 1.0,
        attendeeIds: ["emp_001", "emp_003", "emp_006"],
        project: "Platform Reliability",
        category: MEETING_CATEGORIES.ENGINEERING,
        confidence: 0.95,
        rationale: "Title explicitly references SLA. Attendees include SRE and Staff Engineer on Platform team.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },
    {
        id: "mtg_002",
        title: "Incident Post-Mortem — DB Outage",
        description: "Root cause analysis and corrective action review for the June 1st database outage.",
        date: "2026-06-03T14:00:00Z",
        durationHours: 1.5,
        attendeeIds: ["emp_001", "emp_002", "emp_003", "emp_006", "emp_009"],
        project: "Platform Reliability",
        category: MEETING_CATEGORIES.ENGINEERING,
        confidence: 0.98,
        rationale: "Post-mortem for an outage is a core platform reliability activity.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },
    {
        id: "mtg_003",
        title: "On-Call Rotation Planning",
        description: "Assign on-call responsibilities for July. Review alert fatigue metrics.",
        date: "2026-06-04T11:00:00Z",
        durationHours: 0.5,
        attendeeIds: ["emp_001", "emp_006", "emp_012"],
        project: "Platform Reliability",
        category: MEETING_CATEGORIES.ENGINEERING,
        confidence: 0.88,
        rationale: "On-call planning is directly tied to reliability operations.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },

    // ── Engineering Infrastructure ────────────────────────────────────────
    {
        id: "mtg_004",
        title: "CI/CD Pipeline Refactor — Kickoff",
        description: "Plan the migration from Jenkins to GitHub Actions. Define milestones and owners.",
        date: "2026-06-02T13:00:00Z",
        durationHours: 2.0,
        attendeeIds: ["emp_001", "emp_002", "emp_003", "emp_012", "emp_014"],
        project: "Engineering Infrastructure",
        category: MEETING_CATEGORIES.ENGINEERING,
        confidence: 0.93,
        rationale: "CI/CD migration is a core engineering infrastructure initiative.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },
    {
        id: "mtg_005",
        title: "Developer Experience Survey Results",
        description: "Review results of Q2 DevEx survey. Prioritize top 3 tooling pain points.",
        date: "2026-06-05T15:00:00Z",
        durationHours: 1.0,
        attendeeIds: ["emp_003", "emp_009", "emp_012", "emp_013"],
        project: "Engineering Infrastructure",
        category: MEETING_CATEGORIES.ENGINEERING,
        confidence: 0.82,
        rationale: "DevEx improvements fall under infrastructure investment.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },

    // ── Customer Onboarding ───────────────────────────────────────────────
    {
        id: "mtg_006",
        title: "Onboarding Flow UX Review",
        description: "Review new customer onboarding wireframes. Gather eng feedback on feasibility.",
        date: "2026-06-03T10:00:00Z",
        durationHours: 1.5,
        attendeeIds: ["emp_004", "emp_007", "emp_005", "emp_013"],
        project: "Customer Onboarding",
        category: MEETING_CATEGORIES.PRODUCT,
        confidence: 0.91,
        rationale: "UX review of onboarding flow directly attributed to onboarding project.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },
    {
        id: "mtg_007",
        title: "Customer Onboarding Sprint Planning",
        description: "Sprint 14 planning for onboarding squad. Story estimation and acceptance criteria.",
        date: "2026-06-06T09:00:00Z",
        durationHours: 2.0,
        attendeeIds: ["emp_004", "emp_005", "emp_007", "emp_013", "emp_015"],
        project: "Customer Onboarding",
        category: MEETING_CATEGORIES.PRODUCT,
        confidence: 0.89,
        rationale: "Sprint planning explicitly for the onboarding project.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },

    // ── Q3 Planning ───────────────────────────────────────────────────────
    {
        id: "mtg_008",
        title: "Q3 OKR Alignment — Leadership",
        description: "Finalize Q3 OKRs across eng, product, and ops. Resolve conflicts and dependencies.",
        date: "2026-06-04T09:00:00Z",
        durationHours: 3.0,
        attendeeIds: ["emp_003", "emp_004", "emp_009", "emp_011"],
        project: "Q3 Planning",
        category: MEETING_CATEGORIES.OPERATIONS,
        confidence: 0.96,
        rationale: "OKR alignment meeting is the definition of quarterly planning.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },
    {
        id: "mtg_009",
        title: "Roadmap Review — H2 2026",
        description: "Review H2 roadmap draft. Reprioritize based on Q2 actuals and market feedback.",
        date: "2026-06-09T13:00:00Z",
        durationHours: 2.5,
        attendeeIds: ["emp_004", "emp_009", "emp_003", "emp_011"],
        project: "Q3 Planning",
        category: MEETING_CATEGORIES.OPERATIONS,
        confidence: 0.87,
        rationale: "H2 roadmap review feeds directly into Q3 planning priorities.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },

    // ── Hiring Process ────────────────────────────────────────────────────
    {
        id: "mtg_010",
        title: "Senior Engineer Interview Loop",
        description: "System design and behavioral interviews for senior SWE candidate #14.",
        date: "2026-06-05T10:00:00Z",
        durationHours: 3.0,
        attendeeIds: ["emp_001", "emp_002", "emp_003", "emp_010"],
        project: "Hiring Process",
        category: MEETING_CATEGORIES.RECRUITING,
        confidence: 0.94,
        rationale: "Interview loop is a core hiring activity.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },
    {
        id: "mtg_011",
        title: "Offer Calibration — Engineering Roles",
        description: "Calibrate compensation offers for 3 eng candidates. Align with market bands.",
        date: "2026-06-06T14:00:00Z",
        durationHours: 1.0,
        attendeeIds: ["emp_003", "emp_009", "emp_010", "emp_011"],
        project: "Hiring Process",
        category: MEETING_CATEGORIES.RECRUITING,
        confidence: 0.91,
        rationale: "Compensation calibration is part of the hiring process.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },

    // ── Data Analytics Platform ───────────────────────────────────────────
    {
        id: "mtg_012",
        title: "Analytics Pipeline Architecture Review",
        description: "Review proposed architecture for the new real-time event streaming pipeline.",
        date: "2026-06-03T15:00:00Z",
        durationHours: 2.0,
        attendeeIds: ["emp_001", "emp_008", "emp_003", "emp_012"],
        project: "Data Analytics Platform",
        category: MEETING_CATEGORIES.ENGINEERING,
        confidence: 0.90,
        rationale: "Architecture review for analytics pipeline is a core analytics platform activity.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },
    {
        id: "mtg_013",
        title: "Dashboard Metrics Alignment",
        description: "Align on which KPIs to surface in the executive analytics dashboard.",
        date: "2026-06-10T11:00:00Z",
        durationHours: 1.0,
        attendeeIds: ["emp_008", "emp_004", "emp_011", "emp_009"],
        project: "Data Analytics Platform",
        category: MEETING_CATEGORIES.ENGINEERING,
        confidence: 0.77,
        rationale: "Dashboard KPI alignment is likely analytics platform work but could be general product.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },

    // ── General Admin ─────────────────────────────────────────────────────
    {
        id: "mtg_014",
        title: "All-Hands — June",
        description: "Monthly company all-hands. Product updates, financial review, team news.",
        date: "2026-06-06T16:00:00Z",
        durationHours: 1.5,
        attendeeIds: ["emp_001", "emp_002", "emp_003", "emp_004", "emp_005", "emp_006",
            "emp_007", "emp_008", "emp_009", "emp_010", "emp_011", "emp_012",
            "emp_013", "emp_014", "emp_015"],
        project: "General Admin",
        category: MEETING_CATEGORIES.ADMIN,
        confidence: 0.99,
        rationale: "All-hands is clearly an administrative company-wide meeting.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },
    {
        id: "mtg_015",
        title: "1:1 — EM / Staff Engineer",
        description: "Weekly manager 1:1. Career growth, project blockers, feedback.",
        date: "2026-06-09T09:00:00Z",
        durationHours: 0.5,
        attendeeIds: ["emp_001", "emp_003"],
        project: "General Admin",
        category: MEETING_CATEGORIES.ADMIN,
        confidence: 0.85,
        rationale: "Regular 1:1 is a general management activity, not tied to a specific project.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: null,
        costCents: null,
    },

    // ── Low Confidence → Review Queue ────────────────────────────────────
    {
        id: "mtg_016",
        title: "Cross-Team Sync",
        description: "Sync between platform and product teams. Agenda TBD.",
        date: "2026-06-10T14:00:00Z",
        durationHours: 1.0,
        attendeeIds: ["emp_001", "emp_004", "emp_008"],
        project: null,
        category: MEETING_CATEGORIES.UNKNOWN,
        confidence: 0.45,
        rationale: "Insufficient context to determine project. Title is generic.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: REVIEW_STATUS.PENDING,
        costCents: null,
    },
    {
        id: "mtg_017",
        title: "Strategy Session",
        description: "",
        date: "2026-06-11T10:00:00Z",
        durationHours: 2.0,
        attendeeIds: ["emp_003", "emp_004", "emp_009"],
        project: null,
        category: MEETING_CATEGORIES.UNKNOWN,
        confidence: 0.38,
        rationale: "No description provided. Title too vague to classify confidently.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: REVIEW_STATUS.PENDING,
        costCents: null,
    },
    {
        id: "mtg_018",
        title: "Architecture Discussion",
        description: "Discuss upcoming changes.",
        date: "2026-06-11T13:00:00Z",
        durationHours: 1.5,
        attendeeIds: ["emp_001", "emp_002", "emp_012"],
        project: null,
        category: MEETING_CATEGORIES.UNKNOWN,
        confidence: 0.52,
        rationale: "Could be infrastructure or analytics. Insufficient context.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: REVIEW_STATUS.PENDING,
        costCents: null,
    },
    {
        id: "mtg_019",
        title: "Budget Review",
        description: "Review current spending.",
        date: "2026-06-12T15:00:00Z",
        durationHours: 1.0,
        attendeeIds: ["emp_009", "emp_011", "emp_003"],
        project: null,
        category: MEETING_CATEGORIES.UNKNOWN,
        confidence: 0.61,
        rationale: "Budget review could relate to Q3 Planning or General Admin. Below threshold.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: REVIEW_STATUS.PENDING,
        costCents: null,
    },
    {
        id: "mtg_020",
        title: "Vendor Evaluation",
        description: "Evaluate three vendors for the new observability stack.",
        date: "2026-06-13T11:00:00Z",
        durationHours: 2.0,
        attendeeIds: ["emp_001", "emp_003", "emp_006", "emp_009"],
        project: null,
        category: MEETING_CATEGORIES.UNKNOWN,
        confidence: 0.68,
        rationale: "Observability tooling suggests Engineering Infrastructure, but not confirmed.",
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus: REVIEW_STATUS.PENDING,
        costCents: null,
    },
];

// ---------------------------------------------------------------------------
// Repository Interface
// ---------------------------------------------------------------------------

const meetingRepository = {
    /** Returns all meeting records. */
    findAll() {
        return [...meetings];
    },

    /**
     * Finds a meeting by ID.
     * @param {string} id
     */
    findById(id) {
        return meetings.find((m) => m.id === id) || null;
    },

    /**
     * Returns all meetings assigned to a project.
     * @param {string} projectName
     */
    findByProject(projectName) {
        return meetings.filter((m) => m.project === projectName);
    },

    /**
     * Returns all meetings with reviewStatus = PENDING.
     */
    findPendingReview() {
        const { REVIEW_STATUS } = require("../../constants");
        return meetings.filter((m) => m.reviewStatus === REVIEW_STATUS.PENDING);
    },

    /**
     * Persists one or more new meeting records.
     * @param {object[]} newMeetings
     */
    saveAll(newMeetings) {
        meetings = [...meetings, ...newMeetings];
        return newMeetings;
    },

    /**
     * Updates a meeting record by ID (partial update / patch).
     * @param {string} id
     * @param {object} patch
     */
    update(id, patch) {
        const index = meetings.findIndex((m) => m.id === id);
        if (index === -1) return null;
        meetings[index] = { ...meetings[index], ...patch };
        return meetings[index];
    },

    /**
     * Filters meetings by date range.
     * @param {string} dateFrom  ISO 8601
     * @param {string} dateTo    ISO 8601
     */
    findByDateRange(dateFrom, dateTo) {
        const from = dateFrom ? new Date(dateFrom) : null;
        const to = dateTo ? new Date(dateTo) : null;
        return meetings.filter((m) => {
            const d = new Date(m.date);
            if (from && d < from) return false;
            if (to && d > to) return false;
            return true;
        });
    },
};

module.exports = meetingRepository;
