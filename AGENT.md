# AGENT.md — CostLens AI

> This document defines the product vision, goals, constraints, and strategic decisions for the CostLens AI agent. It serves as the north star for all development decisions made during and after the hackathon.

---

## Product Vision

CostLens AI is an HR Cost Intelligence Engine that transforms raw meeting activity into actionable, project-level cost visibility. By connecting people, time, and money, it gives engineering managers, finance teams, and executives a clear answer to the question: **"Where is our people cost actually going?"**

The product converts opaque calendar data into a real-time cost ledger — surfacing hidden inefficiencies, meeting-heavy cost centers, and budget drift before they become problems.

---

## Business Goals

1. **Project Cost Transparency** — Enable organizations to attribute HR costs (salaries × time) to specific projects and initiatives automatically.
2. **Meeting ROI Awareness** — Surface the true dollar cost of meetings so stakeholders can make informed decisions about recurring events.
3. **Budget Drift Detection** — Alert teams when a project's people cost is trending above its planned allocation.
4. **Executive Reporting** — Provide roll-up dashboards for leadership that show cost-per-project, cost-per-team, and time allocation trends.
5. **Behavioral Change** — Encourage leaner meeting culture by making the cost of attendance visible and immediate.

---

## Technical Goals

1. **AI-Powered Classification** — Use Gemini 2.5 Flash to classify meeting titles and descriptions into project categories without manual tagging.
2. **Real-Time Cost Calculation** — Compute HR cost from meeting duration, attendee count, and loaded salary data on every ingestion event.
3. **Modular Ingestion Pipeline** — Design the backend to accept meeting data from multiple sources (CSV upload, API, calendar webhook) without rearchitecting.
4. **Interactive Dashboard** — Deliver a React-based visualization layer that makes cost data explorable by project, team, time range, and individual.
5. **Explainable AI** — Every AI classification must carry a confidence score and a human-readable rationale so users can audit and correct assignments.
6. **Low Latency UX** — Dashboard interactions (filters, date ranges, drilldowns) must feel instant via client-side state management and optimistic updates.

---

## Constraints

| Constraint | Detail |
|---|---|
| Hackathon Timeline | MVP must be completable within a single hackathon sprint |
| No PII Storage | Employee names must be pseudonymized or hashed before persistence |
| Gemini API Rate Limits | Batch classification requests; avoid per-attendee API calls |
| No Calendar OAuth (MVP) | MVP uses CSV upload; OAuth integration is a post-hackathon milestone |
| Single-Tenant MVP | Multi-tenancy is a roadmap item; MVP assumes one organization per deployment |
| Frontend-Only Env Vars | API keys must never appear in client-side bundles |

---

## AI Attribution Strategy

The AI layer uses **Gemini 2.5 Flash** to solve the core attribution problem: mapping an unstructured meeting title to a named project or cost center.

### Classification Flow

```
Meeting Record (title, description, attendees, duration)
        │
        ▼
Prompt Construction (system prompt + meeting context)
        │
        ▼
Gemini 2.5 Flash API Call
        │
        ▼
Structured JSON Response:
  {
    "project": "string",
    "category": "Engineering | Product | Operations | Admin | Unknown",
    "confidence": 0.0–1.0,
    "rationale": "string"
  }
        │
        ▼
Confidence Gate (threshold: 0.75)
    ├── Above threshold → Auto-assign project label
    └── Below threshold → Flag for human review queue
```

### Prompt Strategy

- System prompt establishes the organizational context (known project names, team names, cost center codes).
- Each meeting is sent with title, description, and anonymized attendee roles (not names).
- Responses are requested in strict JSON format to enable reliable parsing.
- Batch up to 20 meetings per API call to stay within rate limits and reduce latency.

### Human Override

- Users can manually reassign a meeting's project classification via the dashboard.
- Manual overrides are stored and used to build a fine-tuning dataset for future model improvement.

---

## Cost Calculation Strategy

### Formula

```
Meeting HR Cost = Σ (Attendee Loaded Hourly Rate × Meeting Duration in Hours)
```

### Loaded Hourly Rate

```
Loaded Hourly Rate = (Annual Salary × Loaded Cost Multiplier) / Annual Working Hours

Default Multiplier: 1.4  (accounts for benefits, taxes, overhead)
Default Annual Working Hours: 2080
```

### Data Sources

| Input | Source (MVP) | Source (Future) |
|---|---|---|
| Salary data | CSV upload (hashed employee ID) | HRIS integration (Workday, BambooHR) |
| Meeting data | CSV export from Google Calendar / Outlook | Calendar API OAuth |
| Project codes | Manual input in settings | Jira / Linear integration |

### Aggregation Levels

- **Per Meeting** — Cost of a single meeting instance.
- **Per Project (Weekly/Monthly)** — Rolled-up cost of all meetings attributed to a project.
- **Per Team** — Sum of meeting costs for all members of a team.
- **Per Employee** — Individual time-cost contribution (displayed only to authorized roles).

### Edge Cases

- Recurring meetings are treated as independent instances; recurrence is a display-layer grouping.
- Meetings with unknown attendees are flagged and excluded from cost totals until resolved.
- Overlapping meetings use proportional time allocation (attendee time is never double-counted).

---

## Dashboard Strategy

### Core Views

| View | Purpose |
|---|---|
| **Overview** | Total org cost by period, top cost centers, AI classification health |
| **Projects** | Cost breakdown per project with trend line and budget vs. actual |
| **Meetings** | Sortable meeting ledger with cost, project, confidence score, and override action |
| **Teams** | Per-team cost allocation and meeting load |
| **Review Queue** | Low-confidence classifications awaiting human assignment |

### Visualization Principles

- Use **Recharts** for all chart components; no mixing of charting libraries.
- Every chart must have a text summary for accessibility (WCAG 2.1 AA target).
- Drilldowns are in-page (slide-over or expand), not new pages — minimize context switching.
- Color coding follows a consistent semantic system: red = over budget, amber = approaching limit, green = within budget.

### Filtering

- Global date range picker applies to all views simultaneously.
- Project, team, and cost category filters persist in URL query params for shareability.

---

## Scalability Roadmap

### Phase 1 — Hackathon MVP
- CSV upload for meetings and salary data
- Gemini-powered classification with confidence scoring
- Single-org dashboard with project cost breakdown
- Manual override and review queue

### Phase 2 — Post-Hackathon (0–3 months)
- Google Calendar and Outlook OAuth integration
- HRIS CSV adapter (Workday, BambooHR export formats)
- User authentication (Auth0 / Clerk)
- Persistent database (PostgreSQL)
- Role-based access control (Admin, Manager, Viewer)

### Phase 3 — Growth (3–9 months)
- Multi-tenant architecture with org isolation
- Budget planning module (set project cost targets, receive alerts)
- Slack / Teams notifications for budget threshold breaches
- Fine-tuned classification model using accumulated override data
- API-first design to support third-party integrations

### Phase 4 — Scale (9–18 months)
- Jira / Linear project sync for automatic code-to-cost mapping
- Predictive cost modeling (forecast next quarter's meeting cost by project)
- Benchmark comparison (industry-standard meeting cost norms)
- White-label / embedded reporting for HR SaaS platforms
