/**
 * data/demoData.js
 *
 * Pre-built demo dataset for judges and evaluators.
 * Loads instantly — no file upload or API key required.
 *
 * Records match the exact shape produced by csvParserService.js:
 *   employees → parseEmployeesCSV()
 *   meetings  → parseMeetingsCSV()
 *   projects  → parseProjectsCSV()
 *
 * A demo Gemini key placeholder is injected so the Generate button
 * is immediately enabled. The backend is in mock mode when
 * GEMINI_API_KEY=mock_key so no real key is consumed.
 */

// ── Demo API key ─────────────────────────────────────────────────────────────
// The backend mock mode is triggered by this exact value.
export const DEMO_API_KEY = 'demo-mode-mock-key-costlens-ai-2026'

// ── Employees ────────────────────────────────────────────────────────────────
export const DEMO_EMPLOYEES = [
    { employeeId: 'EMP001', employeeName: 'Alex Rivera', designation: 'Staff Engineer', hourlyRate: 107 },
    { employeeId: 'EMP002', employeeName: 'Jordan Kim', designation: 'Senior Engineer', hourlyRate: 90 },
    { employeeId: 'EMP003', employeeName: 'Morgan Chen', designation: 'Engineering Manager', hourlyRate: 117 },
    { employeeId: 'EMP004', employeeName: 'Taylor Walsh', designation: 'Product Manager', hourlyRate: 97 },
    { employeeId: 'EMP005', employeeName: 'Casey Patel', designation: 'Senior Engineer', hourlyRate: 87 },
    { employeeId: 'EMP006', employeeName: 'Drew Santos', designation: 'SRE', hourlyRate: 94 },
    { employeeId: 'EMP007', employeeName: 'Quinn Adams', designation: 'UX Designer', hourlyRate: 77 },
    { employeeId: 'EMP008', employeeName: 'Reese Nguyen', designation: 'Data Analyst', hourlyRate: 74 },
    { employeeId: 'EMP009', employeeName: 'Blake Foster', designation: 'Engineering Director', hourlyRate: 147 },
    { employeeId: 'EMP010', employeeName: 'Avery Brooks', designation: 'Recruiter', hourlyRate: 60 },
    { employeeId: 'EMP011', employeeName: 'Riley Moore', designation: 'Finance Manager', hourlyRate: 87 },
    { employeeId: 'EMP012', employeeName: 'Parker Lane', designation: 'Backend Engineer', hourlyRate: 84 },
    { employeeId: 'EMP013', employeeName: 'Skyler Ross', designation: 'Frontend Engineer', hourlyRate: 80 },
    { employeeId: 'EMP014', employeeName: 'Dakota Hill', designation: 'QA Engineer', hourlyRate: 70 },
    { employeeId: 'EMP015', employeeName: 'Cameron Diaz', designation: 'Technical Writer', hourlyRate: 63 },
]

// ── Projects ─────────────────────────────────────────────────────────────────
export const DEMO_PROJECTS = [
    {
        projectId: 'PRJ001',
        projectName: 'Platform Reliability',
        projectDescription: 'SLA/SLO maintenance, incident response, and reliability improvements.',
    },
    {
        projectId: 'PRJ002',
        projectName: 'Customer Onboarding',
        projectDescription: 'End-to-end onboarding flow improvements for new enterprise customers.',
    },
    {
        projectId: 'PRJ003',
        projectName: 'Q3 Planning',
        projectDescription: 'Quarterly planning cycles, OKR setting, and roadmap alignment.',
    },
    {
        projectId: 'PRJ004',
        projectName: 'Engineering Infrastructure',
        projectDescription: 'CI/CD pipeline, developer tooling, and monorepo maintenance.',
    },
    {
        projectId: 'PRJ005',
        projectName: 'Hiring Process',
        projectDescription: 'Technical interviews, recruiter syncs, and offer calibrations.',
    },
    {
        projectId: 'PRJ006',
        projectName: 'Data Analytics Platform',
        projectDescription: 'Internal analytics tooling, dashboards, and data pipeline work.',
    },
    {
        projectId: 'PRJ007',
        projectName: 'General Admin',
        projectDescription: 'All-hands, company updates, and non-project administrative meetings.',
    },
]

// ── Meetings ─────────────────────────────────────────────────────────────────
export const DEMO_MEETINGS = [
    // Platform Reliability
    {
        meetingId: 'MT001',
        title: 'Weekly SLA Review',
        description: 'Review SLO breach metrics from the past week. Assign action items for infra improvements.',
        durationHours: 1.0,
        attendees: ['EMP001', 'EMP003', 'EMP006'],
    },
    {
        meetingId: 'MT002',
        title: 'Incident Post-Mortem — DB Outage',
        description: 'Root cause analysis and corrective actions for the June database outage.',
        durationHours: 1.5,
        attendees: ['EMP001', 'EMP002', 'EMP003', 'EMP006', 'EMP009'],
    },
    {
        meetingId: 'MT003',
        title: 'On-Call Rotation Planning',
        description: 'Assign on-call responsibilities for next month. Review alert fatigue metrics.',
        durationHours: 0.5,
        attendees: ['EMP001', 'EMP006', 'EMP012'],
    },

    // Engineering Infrastructure
    {
        meetingId: 'MT004',
        title: 'CI/CD Pipeline Refactor Kickoff',
        description: 'Plan the migration from Jenkins to GitHub Actions. Define milestones and owners.',
        durationHours: 2.0,
        attendees: ['EMP001', 'EMP002', 'EMP003', 'EMP012', 'EMP014'],
    },
    {
        meetingId: 'MT005',
        title: 'Developer Experience Survey Results',
        description: 'Review results of Q2 DevEx survey. Prioritise top 3 tooling pain points.',
        durationHours: 1.0,
        attendees: ['EMP003', 'EMP009', 'EMP012', 'EMP013'],
    },

    // Customer Onboarding
    {
        meetingId: 'MT006',
        title: 'Onboarding Flow UX Review',
        description: 'Review new customer onboarding wireframes. Gather engineering feasibility feedback.',
        durationHours: 1.5,
        attendees: ['EMP004', 'EMP007', 'EMP005', 'EMP013'],
    },
    {
        meetingId: 'MT007',
        title: 'Customer Onboarding Sprint Planning',
        description: 'Sprint 14 planning for onboarding squad. Story estimation and acceptance criteria.',
        durationHours: 2.0,
        attendees: ['EMP004', 'EMP005', 'EMP007', 'EMP013', 'EMP015'],
    },

    // Q3 Planning
    {
        meetingId: 'MT008',
        title: 'Q3 OKR Alignment — Leadership',
        description: 'Finalise Q3 OKRs across eng, product, and ops. Resolve conflicts and dependencies.',
        durationHours: 3.0,
        attendees: ['EMP003', 'EMP004', 'EMP009', 'EMP011'],
    },
    {
        meetingId: 'MT009',
        title: 'Roadmap Review — H2 2026',
        description: 'Review H2 roadmap draft. Re-prioritise based on Q2 actuals and market feedback.',
        durationHours: 2.5,
        attendees: ['EMP004', 'EMP009', 'EMP003', 'EMP011'],
    },

    // Hiring Process
    {
        meetingId: 'MT010',
        title: 'Senior Engineer Interview Loop',
        description: 'System design and behavioural interviews for senior SWE candidate #14.',
        durationHours: 3.0,
        attendees: ['EMP001', 'EMP002', 'EMP003', 'EMP010'],
    },
    {
        meetingId: 'MT011',
        title: 'Offer Calibration — Engineering Roles',
        description: 'Calibrate compensation offers for 3 engineering candidates. Align with market bands.',
        durationHours: 1.0,
        attendees: ['EMP003', 'EMP009', 'EMP010', 'EMP011'],
    },

    // Data Analytics Platform
    {
        meetingId: 'MT012',
        title: 'Analytics Pipeline Architecture Review',
        description: 'Review proposed architecture for the new real-time event streaming pipeline.',
        durationHours: 2.0,
        attendees: ['EMP001', 'EMP008', 'EMP003', 'EMP012'],
    },
    {
        meetingId: 'MT013',
        title: 'Dashboard Metrics Alignment',
        description: 'Align on which KPIs to surface in the executive analytics dashboard.',
        durationHours: 1.0,
        attendees: ['EMP008', 'EMP004', 'EMP011', 'EMP009'],
    },

    // General Admin
    {
        meetingId: 'MT014',
        title: 'All-Hands — June',
        description: 'Monthly company all-hands. Product updates, financial review, team news.',
        durationHours: 1.5,
        attendees: ['EMP001', 'EMP002', 'EMP003', 'EMP004', 'EMP005', 'EMP006',
            'EMP007', 'EMP008', 'EMP009', 'EMP010', 'EMP011', 'EMP012',
            'EMP013', 'EMP014', 'EMP015'],
    },

    // Low-confidence / unclassified — shows the review queue in action
    {
        meetingId: 'MT015',
        title: 'Cross-Team Sync',
        description: 'Sync between platform and product teams. Agenda TBD.',
        durationHours: 1.0,
        attendees: ['EMP001', 'EMP004', 'EMP008'],
    },
    {
        meetingId: 'MT016',
        title: 'Strategy Session',
        description: '',
        durationHours: 2.0,
        attendees: ['EMP003', 'EMP004', 'EMP009'],
    },
    {
        meetingId: 'MT017',
        title: 'Architecture Discussion',
        description: 'Discuss upcoming technical changes.',
        durationHours: 1.5,
        attendees: ['EMP001', 'EMP002', 'EMP012'],
    },
    {
        meetingId: 'MT018',
        title: 'Budget Review',
        description: 'Review current spending levels.',
        durationHours: 1.0,
        attendees: ['EMP009', 'EMP011', 'EMP003'],
    },
    {
        meetingId: 'MT019',
        title: 'Vendor Evaluation',
        description: 'Evaluate three vendors for the new observability stack.',
        durationHours: 2.0,
        attendees: ['EMP001', 'EMP003', 'EMP006', 'EMP009'],
    },
    {
        meetingId: 'MT020',
        title: '1:1 — EM and Staff Engineer',
        description: 'Weekly manager 1:1. Career growth, project blockers, feedback.',
        durationHours: 0.5,
        attendees: ['EMP001', 'EMP003'],
    },
]
