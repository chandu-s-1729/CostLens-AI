# ENTERPRISE_ARCHITECTURE.md — CostLens AI

> Enterprise-grade architecture specification covering folder structure, all system flows, and scalability design. This document is the single source of truth for how CostLens AI is structured and how data moves through every layer of the system.

---

## Table of Contents

1. [System Context Diagram](#1-system-context-diagram)
2. [Folder Structure — Frontend (Feature-Based)](#2-folder-structure--frontend-feature-based)
3. [Folder Structure — Backend (Layered)](#3-folder-structure--backend-layered)
4. [Data Flow](#4-data-flow)
5. [API Flow](#5-api-flow)
6. [AI Attribution Flow](#6-ai-attribution-flow)
7. [Cost Calculation Flow](#7-cost-calculation-flow)
8. [Dashboard Flow](#8-dashboard-flow)
9. [Future Scalability Flow](#9-future-scalability-flow)

---

## 1. System Context Diagram

The highest-level view of CostLens AI and its interactions with users and external systems.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                             CostLens AI System                              │
│                                                                             │
│   ┌──────────────────────────────────────────────────────────────────────┐  │
│   │                        FRONTEND                                      │  │
│   │              React + Vite + TailwindCSS + shadcn/ui                  │  │
│   │                   Feature-Based Architecture                         │  │
│   └─────────────────────────────┬────────────────────────────────────────┘  │
│                                 │  REST/JSON over HTTP                       │
│   ┌─────────────────────────────▼────────────────────────────────────────┐  │
│   │                         BACKEND                                      │  │
│   │                  Node.js + Express + TypeScript                      │  │
│   │                     Layered Architecture                             │  │
│   └──────────────┬──────────────────────────────┬───────────────────────┘  │
│                  │                              │                            │
└──────────────────┼──────────────────────────────┼────────────────────────────┘
                   │ HTTPS                        │ In-Process
                   ▼                              ▼
   ┌───────────────────────────┐    ┌─────────────────────────────┐
   │  Google Gemini 2.5 Flash  │    │     Data Store              │
   │   AI Classification API   │    │  (In-Memory → PostgreSQL)   │
   └───────────────────────────┘    └─────────────────────────────┘

External Actors:
  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐
  │   HR Admin   │  │  Eng Manager │  │  Finance / Exec  │
  │ (data upload)│  │  (dashboard) │  │  (cost reports)  │
  └──────────────┘  └──────────────┘  └──────────────────┘
```

---

## 2. Folder Structure — Frontend (Feature-Based)

### Architecture Pattern: Feature-Based (Vertical Slices)

Each feature is a self-contained vertical slice that owns its own components, hooks, services, and types. Features do not import from each other — they communicate through shared state or the API layer only.

```
frontend/
├── public/
│   └── favicon.ico
│
├── src/
│   │
│   ├── main.tsx                        # App entry point, provider wrapping
│   ├── App.tsx                         # Router setup, layout mounting
│   │
│   ├── ── SHARED FOUNDATIONS ──────────────────────────────────────────────
│   │
│   ├── components/
│   │   ├── ui/                         # shadcn/ui primitives — DO NOT EDIT
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── input.tsx
│   │   │   ├── select.tsx
│   │   │   ├── sheet.tsx              # Slide-over drawer
│   │   │   ├── table.tsx
│   │   │   ├── toast.tsx
│   │   │   └── badge.tsx
│   │   │
│   │   ├── layout/                     # App shell — no business logic
│   │   │   ├── AppShell.tsx           # Root layout wrapper
│   │   │   ├── Sidebar.tsx            # Navigation sidebar
│   │   │   ├── Header.tsx             # Top bar, date range picker, user menu
│   │   │   └── PageWrapper.tsx        # Consistent page padding + title slot
│   │   │
│   │   └── charts/                    # Recharts wrappers — data-agnostic
│   │       ├── AreaChart.tsx
│   │       ├── BarChart.tsx
│   │       ├── DonutChart.tsx
│   │       ├── LineChart.tsx
│   │       └── StatCard.tsx           # KPI metric tile
│   │
│   ├── hooks/                          # Shared reusable hooks
│   │   ├── useDebounce.ts
│   │   ├── usePagination.ts
│   │   ├── useUrlFilters.ts           # Syncs filter state with URL params
│   │   └── useToast.ts
│   │
│   ├── store/                          # Global app state
│   │   ├── FilterContext.tsx          # Date range, project, team filters
│   │   ├── ThemeContext.tsx
│   │   └── index.ts                   # Re-exports all providers
│   │
│   ├── services/                       # Shared API client layer
│   │   ├── apiClient.ts               # Base axios instance, interceptors
│   │   └── queryClient.ts             # React Query client configuration
│   │
│   ├── utils/                          # Pure shared utility functions
│   │   ├── formatCurrency.ts
│   │   ├── formatDate.ts
│   │   ├── formatDuration.ts
│   │   ├── hashId.ts
│   │   └── confidence.ts              # Confidence → label/color mapping
│   │
│   ├── types/                          # Shared TypeScript types
│   │   ├── api.types.ts               # Response envelope types
│   │   ├── meeting.types.ts
│   │   ├── project.types.ts
│   │   ├── salary.types.ts
│   │   └── classification.types.ts
│   │
│   ├── constants/                      # App-wide constants
│   │   ├── routes.ts                  # Route path constants
│   │   ├── queryKeys.ts               # React Query cache key constants
│   │   └── thresholds.ts             # Confidence thresholds, color codes
│   │
│   ├── ── FEATURES (VERTICAL SLICES) ───────────────────────────────────────
│   │
│   ├── features/
│   │   │
│   │   ├── overview/                  # ── FEATURE: Overview Dashboard
│   │   │   ├── components/
│   │   │   │   ├── CostSummaryCards.tsx
│   │   │   │   ├── CostTrendChart.tsx
│   │   │   │   ├── TopProjectsList.tsx
│   │   │   │   └── ClassificationHealthWidget.tsx
│   │   │   ├── hooks/
│   │   │   │   └── useOverviewData.ts
│   │   │   ├── services/
│   │   │   │   └── overview.service.ts
│   │   │   └── types/
│   │   │       └── overview.types.ts
│   │   │
│   │   ├── meetings/                  # ── FEATURE: Meeting Ledger
│   │   │   ├── components/
│   │   │   │   ├── MeetingLedgerTable.tsx
│   │   │   │   ├── MeetingCostDetail.tsx   # Slide-over panel
│   │   │   │   ├── MeetingFilters.tsx
│   │   │   │   └── ConfidenceBadge.tsx
│   │   │   ├── hooks/
│   │   │   │   ├── useMeetings.ts
│   │   │   │   └── useMeetingOverride.ts
│   │   │   ├── services/
│   │   │   │   └── meetings.service.ts
│   │   │   └── types/
│   │   │       └── meeting.types.ts   # Feature-local extension
│   │   │
│   │   ├── projects/                  # ── FEATURE: Project Cost View
│   │   │   ├── components/
│   │   │   │   ├── ProjectCostTable.tsx
│   │   │   │   ├── ProjectCostTrendChart.tsx
│   │   │   │   ├── ProjectBudgetBar.tsx
│   │   │   │   └── ProjectCostDetail.tsx
│   │   │   ├── hooks/
│   │   │   │   └── useProjects.ts
│   │   │   ├── services/
│   │   │   │   └── projects.service.ts
│   │   │   └── types/
│   │   │       └── project.types.ts
│   │   │
│   │   ├── teams/                     # ── FEATURE: Team Cost View
│   │   │   ├── components/
│   │   │   │   ├── TeamCostAllocationChart.tsx
│   │   │   │   ├── TeamMeetingLoadChart.tsx
│   │   │   │   └── TeamCostTable.tsx
│   │   │   ├── hooks/
│   │   │   │   └── useTeams.ts
│   │   │   ├── services/
│   │   │   │   └── teams.service.ts
│   │   │   └── types/
│   │   │       └── team.types.ts
│   │   │
│   │   ├── review-queue/              # ── FEATURE: Human Review Queue
│   │   │   ├── components/
│   │   │   │   ├── ReviewQueueList.tsx
│   │   │   │   ├── ClassificationReviewCard.tsx
│   │   │   │   └── OverrideProjectForm.tsx
│   │   │   ├── hooks/
│   │   │   │   └── useReviewQueue.ts
│   │   │   ├── services/
│   │   │   │   └── reviewQueue.service.ts
│   │   │   └── types/
│   │   │       └── review.types.ts
│   │   │
│   │   └── ingestion/                 # ── FEATURE: Data Upload
│   │       ├── components/
│   │       │   ├── CsvUploadZone.tsx
│   │       │   ├── UploadProgressBar.tsx
│   │       │   ├── IngestionSummary.tsx
│   │       │   └── ValidationErrorList.tsx
│   │       ├── hooks/
│   │       │   └── useIngestion.ts
│   │       ├── services/
│   │       │   └── ingestion.service.ts
│   │       └── types/
│   │           └── ingestion.types.ts
│   │
│   └── ── PAGES (ROUTE ENTRY POINTS) ────────────────────────────────────────
│
│       pages/
│           ├── OverviewPage.tsx       # Thin — renders features/overview
│           ├── MeetingsPage.tsx       # Thin — renders features/meetings
│           ├── ProjectsPage.tsx       # Thin — renders features/projects
│           ├── TeamsPage.tsx          # Thin — renders features/teams
│           ├── ReviewQueuePage.tsx    # Thin — renders features/review-queue
│           └── IngestionPage.tsx      # Thin — renders features/ingestion
│
├── index.html
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

### Feature Module Rules

```
┌─────────────────────────────────────────────────────────────┐
│                    Feature Module Contract                   │
├─────────────────────────────────────────────────────────────┤
│  ✓ A feature owns its own components, hooks, services,      │
│    and local types                                           │
│  ✓ A feature imports from shared: components/ui,            │
│    components/charts, components/layout, hooks,             │
│    store, utils, types, constants                            │
│  ✗ A feature NEVER imports from another feature's folder    │
│  ✗ A page NEVER imports directly from another page          │
│  ✗ A service NEVER imports from a component or hook         │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Folder Structure — Backend (Layered)

### Architecture Pattern: Layered Architecture (N-Tier)

Each request flows strictly downward through layers. No layer skips another. No layer imports upward.

```
backend/
├── src/
│   │
│   ├── index.ts                       # App entry: bootstrap, graceful shutdown
│   │
│   ├── ── LAYER 1: ROUTING ─────────────────────────────────────────────────
│   │
│   ├── routes/                        # Express routers — path + method only
│   │   ├── index.ts                   # Mounts all routers under /api/v1
│   │   ├── ingestion.routes.ts
│   │   ├── meetings.routes.ts
│   │   ├── projects.routes.ts
│   │   ├── teams.routes.ts
│   │   ├── overview.routes.ts
│   │   └── reviewQueue.routes.ts
│   │
│   ├── ── LAYER 2: MIDDLEWARE ──────────────────────────────────────────────
│   │
│   ├── middleware/
│   │   ├── requestLogger.ts           # Logs method, path, status, duration
│   │   ├── errorHandler.ts            # Centralized error → response mapping
│   │   ├── asyncHandler.ts            # Wraps async controllers with try/catch
│   │   ├── validateBody.ts            # Zod schema validation factory
│   │   ├── rateLimiter.ts             # Per-route rate limiting
│   │   └── helmet.ts                  # Security headers configuration
│   │
│   ├── ── LAYER 3: CONTROLLERS ─────────────────────────────────────────────
│   │
│   ├── controllers/                   # HTTP in/out — no business logic
│   │   ├── ingestion.controller.ts
│   │   ├── meetings.controller.ts
│   │   ├── projects.controller.ts
│   │   ├── teams.controller.ts
│   │   ├── overview.controller.ts
│   │   └── reviewQueue.controller.ts
│   │
│   ├── ── LAYER 4: SERVICES (BUSINESS LOGIC) ──────────────────────────────
│   │
│   ├── services/
│   │   ├── ingestion/
│   │   │   ├── ingestion.service.ts   # Orchestrates CSV parse → store
│   │   │   └── csvParser.service.ts   # CSV row → typed record
│   │   │
│   │   ├── classification/
│   │   │   ├── classification.service.ts   # Orchestrates batching + AI
│   │   │   ├── promptBuilder.service.ts    # Builds Gemini prompts
│   │   │   ├── responseParser.service.ts   # Parses + validates AI JSON
│   │   │   └── confidenceGate.service.ts   # Routes by confidence threshold
│   │   │
│   │   ├── costEngine/
│   │   │   ├── costEngine.service.ts  # Orchestrates cost computation
│   │   │   ├── rateCalculator.ts      # Computes loaded hourly rate
│   │   │   ├── meetingCost.ts         # Per-meeting cost formula
│   │   │   └── aggregator.ts          # Rolls up to project/team level
│   │   │
│   │   ├── overview.service.ts
│   │   ├── meetings.service.ts
│   │   ├── projects.service.ts
│   │   ├── teams.service.ts
│   │   └── reviewQueue.service.ts
│   │
│   ├── ── LAYER 5: DATA ACCESS (REPOSITORY) ───────────────────────────────
│   │
│   ├── repositories/
│   │   ├── interfaces/                # Repository contracts (for DI)
│   │   │   ├── IMeetingRepository.ts
│   │   │   ├── ISalaryRepository.ts
│   │   │   └── IProjectRepository.ts
│   │   │
│   │   ├── inMemory/                  # MVP implementation
│   │   │   ├── MeetingRepository.ts
│   │   │   ├── SalaryRepository.ts
│   │   │   └── ProjectRepository.ts
│   │   │
│   │   └── postgres/                  # Future swap-in (Phase 2)
│   │       ├── MeetingRepository.ts
│   │       ├── SalaryRepository.ts
│   │       └── ProjectRepository.ts
│   │
│   ├── ── CROSS-CUTTING ────────────────────────────────────────────────────
│   │
│   ├── models/                        # TypeScript data shapes (no logic)
│   │   ├── MeetingRecord.ts
│   │   ├── SalaryRecord.ts
│   │   ├── ProjectRecord.ts
│   │   ├── ClassificationResult.ts
│   │   └── CostRecord.ts
│   │
│   ├── validators/                    # Zod schemas for request validation
│   │   ├── ingestion.schema.ts
│   │   ├── meetings.schema.ts
│   │   └── projects.schema.ts
│   │
│   ├── errors/                        # Typed custom error classes
│   │   ├── AppError.ts                # Base error
│   │   ├── ValidationError.ts
│   │   ├── NotFoundError.ts
│   │   ├── ClassificationError.ts
│   │   └── IngestionError.ts
│   │
│   ├── utils/                         # Pure backend utility functions
│   │   ├── hashId.ts
│   │   ├── retry.ts                   # Exponential backoff retry utility
│   │   ├── batchArray.ts              # Array → batches of N
│   │   └── logger.ts                  # Structured logger
│   │
│   └── config/                        # Single source of truth for env vars
│       ├── index.ts                   # Loads + validates all env vars
│       └── gemini.config.ts           # Gemini client setup
│
├── .env.example
├── tsconfig.json
└── package.json
```

### Layer Dependency Rules

```
┌───────────────────────────────────────────────────────────────┐
│                   Layer Dependency Direction                   │
│                                                               │
│   Routes        (Layer 1)  →  imports  →  Controllers         │
│   Controllers   (Layer 3)  →  imports  →  Services            │
│   Services      (Layer 4)  →  imports  →  Repositories        │
│   Repositories  (Layer 5)  →  imports  →  Models              │
│                                                               │
│   Middleware is applied at Layer 1 (router) and               │
│   cross-cuts into Layer 3 (error handler receives errors      │
│   propagated from Layer 4 via asyncHandler)                   │
│                                                               │
│   ✗ A service NEVER imports from a controller                 │
│   ✗ A controller NEVER imports from a repository directly     │
│   ✗ A model NEVER contains business logic                     │
│   ✗ A repository NEVER calls external APIs                    │
└───────────────────────────────────────────────────────────────┘
```

---

## 4. Data Flow

### Overview: End-to-End Data Pipeline

```
┌─────────────┐     ┌─────────────┐     ┌──────────────────┐
│  Raw Input  │     │  Validated  │     │   Anonymized &   │
│  (CSV File) │────▶│   Records   │────▶│  Normalized Data │
└─────────────┘     └─────────────┘     └────────┬─────────┘
                                                  │
                    ┌─────────────────────────────▼─────────────┐
                    │              Classification                │
                    │   Unclassified ──▶ Gemini ──▶ Classified  │
                    └─────────────────────────────┬─────────────┘
                                                  │
                    ┌─────────────────────────────▼─────────────┐
                    │              Cost Engine                   │
                    │  Classified + Salary ──▶ Cost Records      │
                    └─────────────────────────────┬─────────────┘
                                                  │
                    ┌─────────────────────────────▼─────────────┐
                    │             Aggregation Layer              │
                    │  Cost Records ──▶ Project/Team Summaries   │
                    └─────────────────────────────┬─────────────┘
                                                  │
                    ┌─────────────────────────────▼─────────────┐
                    │               Dashboard API                │
                    │  Summaries ──▶ REST Endpoints ──▶ Frontend │
                    └────────────────────────────────────────────┘
```

### Detailed Data State Transitions

```
MEETING RECORD LIFECYCLE
─────────────────────────────────────────────────────────────────

State 1: RAW
  Source: CSV row
  Shape:  { meeting_id, title, description, date,
            duration_minutes, attendee_ids[] }

         │
         ▼  [Ingestion Service: parse + anonymize]

State 2: NORMALIZED
  Shape:  { id, title, description, date: ISO8601,
            durationHours: number, attendeeHashIds: string[] }

         │
         ▼  [Classification Service: Gemini API call]

State 3: CLASSIFIED
  Shape:  { ...NORMALIZED,
            project: string,
            category: Category,
            confidence: 0.0–1.0,
            rationale: string,
            classifiedAt: ISO8601,
            classifiedBy: "AI" | "HUMAN" }

         │
         ├─ confidence >= 0.75 ──▶  State 4: COSTED (auto-pipeline)
         └─ confidence < 0.75  ──▶  State 4a: REVIEW_PENDING (human queue)

State 4: COSTED
  Shape:  { ...CLASSIFIED,
            costCents: number,          // integer, never float
            loadedHourlyRateCents: number,
            costByAttendee: AttendeeContribution[] }

State 4a: REVIEW_PENDING (branch)
  Shape:  { ...CLASSIFIED,
            reviewStatus: "PENDING" | "APPROVED" | "OVERRIDDEN",
            overriddenProject?: string,
            reviewedBy?: string,
            reviewedAt?: ISO8601 }
          After human review → merges back into State 4: COSTED

State 5: AGGREGATED
  Derived. Not stored as records.
  Computed on read from State 4 COSTED records.
  Shapes: ProjectCostSummary, TeamCostSummary, OrgCostSummary
```

### Salary Record Lifecycle

```
State 1: RAW CSV
  { employee_id, role, annual_salary }

         │
         ▼  [Ingestion Service: hash + validate]

State 2: STORED
  { hashId: sha256(employee_id), role, annualSalaryCents,
    loadedHourlyRateCents: computed once on ingest }
  
  employee_id is DISCARDED after hashing. Never persisted.
```

---

## 5. API Flow

### Request Lifecycle

```
Client Request
     │
     ▼
┌─────────────────────────────────────────────────────────┐
│  EXPRESS MIDDLEWARE STACK (applied in order)            │
│                                                         │
│  1. helmet()              Security headers              │
│  2. cors()                Origin allowlist              │
│  3. express.json()        Body parsing                  │
│  4. requestLogger()       Log: method + path + time     │
│  5. rateLimiter()         Per-route request throttle    │
└───────────────────────────┬─────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│  ROUTER                                                 │
│  Matches HTTP method + path → forwards to controller    │
│  Applies route-specific validateBody(schema) middleware  │
└───────────────────────────┬─────────────────────────────┘
                            │
                   ┌────────▼────────┐
                   │  Validation     │
                   │  Middleware     │
                   │  (Zod schema)   │
                   └────────┬────────┘
                            │
               ─────────────┴──────────────
              │  pass                      │  fail
              ▼                            ▼
     ┌──────────────┐            HTTP 400 Bad Request
     │  CONTROLLER  │            { error: VALIDATION_ERROR }
     │              │
     │  Extracts:   │
     │  - req.body  │
     │  - req.params│
     │  - req.query │
     └──────┬───────┘
            │
            ▼
     ┌──────────────┐
     │   SERVICE    │
     │              │
     │  Business    │
     │  Logic       │
     └──────┬───────┘
            │
       ──────┴──────
      │  success    │  throws AppError
      ▼             ▼
┌──────────┐  ┌─────────────────┐
│ Response │  │  asyncHandler   │
│ 200/201  │  │  catches error  │
└──────────┘  └────────┬────────┘
                       │
                       ▼
              ┌────────────────┐
              │  errorHandler  │
              │  Middleware    │
              │                │
              │  Maps error    │
              │  type →        │
              │  HTTP status   │
              └────────┬───────┘
                       │
                       ▼
              HTTP Error Response
              { success: false, error: { code, message } }
```

### Full API Contract

#### Ingestion Endpoints

```
POST /api/v1/ingestion/meetings
  Content-Type: multipart/form-data
  Body:         meetings CSV file
  Triggers:     → Classification pipeline
  Response 201: { success: true, data: { ingested: 84, queued: 84 } }

POST /api/v1/ingestion/salaries
  Content-Type: multipart/form-data
  Body:         salaries CSV file
  Response 201: { success: true, data: { ingested: 32 } }
```

#### Meeting Endpoints

```
GET /api/v1/meetings
  Query:        page, limit, projectId, teamId, dateFrom, dateTo,
                confidenceMin, sortBy, sortOrder
  Response 200: { success: true, data: Meeting[], meta: Pagination }

PATCH /api/v1/meetings/:id/classify
  Body:         { project: string, rationale?: string }
  Triggers:     → Re-run cost calculation for meeting
  Response 200: { success: true, data: Meeting }
```

#### Project Endpoints

```
GET /api/v1/projects
  Query:        dateFrom, dateTo
  Response 200: { success: true, data: ProjectCostSummary[] }

GET /api/v1/projects/:id/cost
  Query:        dateFrom, dateTo, granularity (daily|weekly|monthly)
  Response 200: { success: true, data: ProjectCostTimeSeries }
```

#### Aggregation Endpoints

```
GET /api/v1/teams
  Query:        dateFrom, dateTo
  Response 200: { success: true, data: TeamCostSummary[] }

GET /api/v1/overview
  Query:        dateFrom, dateTo
  Response 200: { success: true, data: OrgCostSummary }

GET /api/v1/review-queue
  Query:        page, limit, sortBy
  Response 200: { success: true, data: PendingReview[], meta: Pagination }

GET /api/v1/health
  Response 200: { status: "ok", uptime: 3600, timestamp: ISO8601 }
```

#### Standard Response Envelope

```json
Success:
{
  "success": true,
  "data": { },
  "meta": {
    "page": 1,
    "limit": 50,
    "total": 240,
    "timestamp": "2026-06-13T10:00:00Z"
  }
}

Error:
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "duration_minutes must be a positive integer",
    "field": "duration_minutes"
  }
}
```

---

## 6. AI Attribution Flow

### Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     AI Attribution Pipeline                     │
│                                                                 │
│  Ingested Meetings                                              │
│       │                                                         │
│       ▼                                                         │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Batch Builder                                          │   │
│  │  Groups meetings into batches of ≤ 20                   │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│                    [for each batch]                             │
│                           │                                     │
│  ┌────────────────────────▼────────────────────────────────┐   │
│  │  Prompt Builder                                         │   │
│  │  Injects: org context, project list, meeting data       │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│  ┌────────────────────────▼────────────────────────────────┐   │
│  │  Gemini 2.5 Flash API                                   │   │
│  │  with retry + exponential backoff (max 3 attempts)      │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│  ┌────────────────────────▼────────────────────────────────┐   │
│  │  Response Parser                                        │   │
│  │  Validates JSON structure, handles parse failures       │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│  ┌────────────────────────▼────────────────────────────────┐   │
│  │  Confidence Gate                                        │   │
│  │  confidence >= 0.75  →  Auto-assign                     │   │
│  │  confidence <  0.75  →  Review Queue                    │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│               ────────────┴──────────────                       │
│              │                           │                      │
│              ▼                           ▼                      │
│       Auto-Assigned               Review Queue                  │
│       → Cost Engine               → Human Review                │
│                                   → Override                    │
│                                   → Cost Engine                 │
└─────────────────────────────────────────────────────────────────┘
```

### Prompt Architecture

```
SYSTEM PROMPT (static, set once)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
You are a meeting classification engine for an HR cost
intelligence system. Your task is to assign each meeting
to the most relevant project from the provided list.

Known projects: [Platform Reliability, Hiring Process,
                 Customer Onboarding, Q3 Planning,
                 Engineering Infrastructure, ...]

Known categories: Engineering | Product | Operations |
                  Admin | Recruiting | Unknown

Rules:
- Respond ONLY with valid JSON. No prose, no markdown.
- If confidence is below 0.5, set project to "Unknown".
- Base classification on title, description, and attendee roles.
- Do not infer from attendee count alone.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

USER PROMPT (dynamic, per batch)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Classify the following meetings. Return a JSON array with
one object per meeting.

[
  {
    "id": "mtg_01",
    "title": "Platform SLA Review",
    "description": "Weekly review of SLO breach metrics.",
    "durationHours": 1.0,
    "attendeeRoles": ["Staff Engineer", "SRE", "Eng Manager"]
  },
  ...
]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

EXPECTED RESPONSE SCHEMA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[
  {
    "id": "mtg_01",
    "project": "Platform Reliability",
    "category": "Engineering",
    "confidence": 0.94,
    "rationale": "Title and description reference SLA/SLO
                  metrics; attendees include SRE and Eng Manager
                  typical of platform reliability reviews."
  },
  ...
]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### Confidence Gate Decision Tree

```
AI Response Received
         │
         ▼
   Parse valid JSON?
   ─────────────────
   NO  ──▶  Retry (up to 3x)
            │
            After 3 failures:
            Set confidence = 0
            Set project = "Unknown"
            Route to Review Queue
            Log: CLASSIFICATION_FAILED
   YES ─┐
        │
        ▼
   confidence >= 0.75?
   ───────────────────
   YES ─▶  classifiedBy = "AI"
           Auto-assign project
           Trigger Cost Engine
           │
           ▼
           DONE

   NO  ─▶  reviewStatus = "PENDING"
           Add to Review Queue
           │
           ▼
   Human reviews in dashboard
           │
     ──────┴──────────────────
    │  APPROVE              │  OVERRIDE
    │  (keep AI project)    │  (pick different project)
    │                       │
    ▼                       ▼
classifiedBy = "AI"     classifiedBy = "HUMAN"
reviewStatus =          project = human choice
"APPROVED"              reviewStatus = "OVERRIDDEN"
    │                       │
    └──────────┬────────────┘
               ▼
        Trigger Cost Engine
```

---

## 7. Cost Calculation Flow

### Formula Reference

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
LOADED HOURLY RATE

  LoadedHourlyRate = (AnnualSalaryCents × 1.4) / 2080

  Where:
    1.4   = loaded cost multiplier (benefits + taxes + overhead)
    2080  = standard annual working hours (40hrs × 52 weeks)

  Example:
    Annual Salary: $120,000 → 12,000,000 cents
    Loaded Annual: 12,000,000 × 1.4 = 16,800,000 cents
    Hourly Rate:   16,800,000 / 2080 = 8,077 cents/hour ($80.77)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

MEETING COST

  MeetingCostCents = Σ (AttendeeLoadedHourlyRate × DurationHours)

  Example: 1-hour meeting, 3 attendees with hourly rates of
           $80, $95, $60
  Cost = (8000 + 9500 + 6000) × 1.0 = 23,500 cents ($235.00)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### Calculation Pipeline

```
Classified Meeting Record
         │
         ▼
┌─────────────────────────────────────────────────────────┐
│  STEP 1: Attendee Rate Resolution                       │
│                                                         │
│  For each attendeeHashId in meeting.attendeeHashIds:    │
│    Look up SalaryRepository.findByHashId(id)            │
│                                                         │
│  ─────────────────────────────────                      │
│  Attendee found?                                        │
│   YES → use loadedHourlyRateCents from salary record    │
│   NO  → flag meeting with UNKNOWN_ATTENDEE warning      │
│         exclude that attendee from cost total           │
│         do NOT discard the whole meeting                │
└────────────────────────┬────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│  STEP 2: Overlap Detection                              │
│                                                         │
│  Query: Does this attendee have another meeting that    │
│         overlaps this time window?                      │
│                                                         │
│  If overlap detected:                                   │
│    Apply proportional allocation:                       │
│    effectiveDuration = duration × (1 / overlapCount)    │
│                                                         │
│  No overlap: effectiveDuration = full duration          │
└────────────────────────┬────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│  STEP 3: Per-Meeting Cost Computation                   │
│                                                         │
│  meetingCostCents = 0                                   │
│  for each attendee:                                     │
│    contribution = loadedHourlyRateCents                 │
│                   × effectiveDurationHours              │
│    meetingCostCents += contribution                     │
│                                                         │
│  Persist CostRecord {                                   │
│    meetingId, project, costCents,                       │
│    attendeeContributions[], computedAt                  │
│  }                                                      │
└────────────────────────┬────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│  STEP 4: Aggregation                                    │
│                                                         │
│  Aggregated on READ (not stored as records)             │
│                                                         │
│  ProjectCostSummary:                                    │
│    totalCostCents  = Σ costCents WHERE project = X      │
│    meetingCount    = COUNT meetings WHERE project = X   │
│    avgCostPerMeeting                                    │
│    costByPeriod[]  = GROUP BY week/month                │
│                                                         │
│  TeamCostSummary:                                       │
│    totalCostCents  = Σ attendeeContributions            │
│                      WHERE attendee.teamId = T          │
│    meetingHours    = Σ effectiveDurationHours           │
│                                                         │
│  OrgCostSummary:                                        │
│    totalCostCents  = Σ all CostRecords                  │
│    topProjects[]   = top 5 by totalCostCents            │
│    classificationHealth = % auto-classified             │
└─────────────────────────────────────────────────────────┘
```

### Edge Case Handling

```
Edge Case                  Handling
─────────────────────────────────────────────────────────
Unknown attendee ID        Exclude from cost; flag meeting
Overlapping meetings       Proportional time allocation
Zero-duration meeting      Validation error at ingestion
Missing salary record      Cost computation skipped;
                           meeting flagged as UNCOSTED
Recurring meeting          Each instance is independent;
                           grouping is a display concern
Classification = Unknown   Cost computed; project = null;
                           excluded from project summaries
```

---

## 8. Dashboard Flow

### Data Request Lifecycle (Frontend)

```
User navigates to page / changes filter
            │
            ▼
┌─────────────────────────────────────────────────────────┐
│  URL Filter Sync                                        │
│  useUrlFilters() reads dateFrom, dateTo, projectId,     │
│  teamId from URL query params                           │
│  FilterContext updated with parsed values               │
└────────────────────────┬────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│  Feature Hook  (e.g., useOverviewData)                  │
│  Reads filter values from FilterContext                 │
│  Calls React Query: useQuery(queryKey, fetchFn)         │
│                                                         │
│  Query key includes all active filters so cache is      │
│  filter-scoped:                                         │
│  ['overview', { dateFrom, dateTo }]                     │
└────────────────────────┬────────────────────────────────┘
                         │
              ─────────────────────────────
             │  Cache HIT                  │  Cache MISS
             ▼                             ▼
      Return cached data          Feature Service
      (instant render)            API call to backend
                                  with filter params as
                                  query string
                                       │
                                       ▼
                                  Response received
                                  Stored in React Query cache
                                       │
                                       ▼
                                  Component re-renders
                                  with new data
```

### Component Rendering States

```
Every data-fetching component handles 4 states:

┌──────────────┬────────────────────────────────────────────┐
│  State       │  Render                                    │
├──────────────┼────────────────────────────────────────────┤
│  isLoading   │  Skeleton placeholder (matches final shape)│
│  isError     │  Error card with retry button + toast      │
│  isEmpty     │  Empty state illustration + upload CTA     │
│  hasData     │  Full component render                     │
└──────────────┴────────────────────────────────────────────┘
```

### Dashboard Page Data Flow Diagram

```
FilterContext { dateFrom, dateTo, projectId, teamId }
         │
         ├──────────────────────────────────────────────┐
         │                                              │
         ▼  Overview Page                               ▼  Meetings Page
┌─────────────────────┐                    ┌──────────────────────────┐
│  useOverviewData()  │                    │  useMeetings()           │
│  GET /overview      │                    │  GET /meetings?page=1    │
│                     │                    │  &dateFrom=...           │
│  ┌───────────────┐  │                    │                          │
│  │ CostSummary   │  │                    │  ┌────────────────────┐  │
│  │ Cards         │  │                    │  │ MeetingLedger      │  │
│  └───────────────┘  │                    │  │ Table (paginated)  │  │
│  ┌───────────────┐  │                    │  └────────────────────┘  │
│  │ CostTrend     │  │                    │  ┌────────────────────┐  │
│  │ Chart         │  │                    │  │ MeetingCost        │  │
│  └───────────────┘  │                    │  │ Detail (slide-over)│  │
│  ┌───────────────┐  │                    │  └────────────────────┘  │
│  │ Classification│  │                    └──────────────────────────┘
│  │ Health        │  │
│  └───────────────┘  │
└─────────────────────┘

         │
         ▼  Projects Page
┌──────────────────────────┐
│  useProjects()           │
│  GET /projects           │
│  GET /projects/:id/cost  │
│                          │
│  ┌─────────────────────┐ │
│  │ ProjectCostTable    │ │
│  └─────────────────────┘ │
│  ┌─────────────────────┐ │
│  │ ProjectCostTrend    │ │
│  │ Chart               │ │
│  └─────────────────────┘ │
│  ┌─────────────────────┐ │
│  │ ProjectBudget Bar   │ │
│  └─────────────────────┘ │
└──────────────────────────┘
```

### Override Action Flow (Optimistic Update)

```
User selects new project in OverrideProjectForm
         │
         ▼
useMeetingOverride() hook called
         │
         ▼
Optimistic update:
  React Query cache updated immediately
  UI reflects new project label instantly
  ConfidenceBadge changes to "Human Override"
         │
         ▼
PATCH /api/v1/meetings/:id/classify
  Body: { project: "Platform Reliability" }
         │
    ──────┴──────────────────
   │  success               │  failure
   ▼                        ▼
Server confirms         Rollback cache to
cache validated         previous value
                        Toast: "Override failed, try again"
```

---

## 9. Future Scalability Flow

### Phase Transition Architecture

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PHASE 1: HACKATHON MVP
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  [Browser]
      │ HTTP
      ▼
  [Express + In-Memory Store]
      │ HTTPS
      ▼
  [Gemini API]

  Single process. Single tenant. No auth.
  All data lost on server restart.
  Supports: Demo, hackathon judging.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PHASE 2: PRODUCTION BASELINE  (0–3 months)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  [Browser]
      │ HTTPS
      ▼
  [Auth Layer: Clerk / Auth0]
      │ JWT
      ▼
  [Express + Auth Middleware]
      │
      ├──────────────────────────────┐
      ▼                              ▼
  [PostgreSQL]               [Gemini API]
  (Meetings, Salaries,       (unchanged)
   Projects, CostRecords)

  Repository swap: InMemory → Postgres
  No service layer changes required.
  Adds: RBAC (Admin / Manager / Viewer)
  Adds: Calendar CSV adapters (Google, Outlook format)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PHASE 3: GROWTH  (3–9 months)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  [Browser]
      │ HTTPS
      ▼
  [Auth Layer]
      │
      ▼
  [API Gateway / Load Balancer]
      │
      ├──────────────┬───────────────┐
      ▼              ▼               ▼
  [API Server]   [Worker Process] [Webhook Handler]
       │          (Async Jobs)     (Calendar OAuth events)
       │               │
       ▼               ▼
  [PostgreSQL]   [Job Queue: Bull/BullMQ]
                       │
                       ▼
                 [Gemini API]
                 (now async, not request-blocking)

  Key architectural change:
    Classification moves OFF the request path.
    POST /ingestion returns 202 Accepted immediately.
    A background worker processes the classification queue.
    Frontend polls GET /ingestion/:jobId/status.

  Adds: Slack/Teams webhook notifications
  Adds: Budget threshold alert system
  Adds: Multi-tenant org isolation (org_id on all records)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PHASE 4: SCALE  (9–18 months)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  [CDN: Static Frontend Assets]
      │
  [Browser]
      │ HTTPS
      ▼
  [API Gateway]
      │
      ├─────────────────────────┬──────────────────────┐
      ▼                         ▼                      ▼
  [Core API]             [AI Service]           [Analytics API]
  (CRUD, Ingestion)      (Classification,        (Aggregation,
                          Prediction)             Reporting)
      │                         │                      │
      ▼                         ▼                      ▼
  [Primary DB]           [Job Queue]            [Read Replica /
  (PostgreSQL)           (BullMQ + Redis)        Data Warehouse]
  Write path                   │
                               ▼
                         [Gemini API]
                         (fine-tuned model using
                          accumulated override data)

  Adds: Predictive cost modeling
  Adds: Jira / Linear project sync
  Adds: Embedded white-label reporting API
  Adds: Industry benchmark comparison data
```

### Scalability Decision Points

```
┌─────────────────────────────────────────────────────────────────┐
│  Decision              When to Act           Trigger Signal     │
├─────────────────────────────────────────────────────────────────┤
│  In-Memory → Postgres  Phase 2 start         Any production use │
│  Sync → Async AI       Phase 3               >500 meetings/day  │
│  Single → Multi-tenant Phase 3               Second org onboard │
│  Monolith → Services   Phase 4               Team > 8 engineers │
│  DB → Read Replica     Phase 4               Report query > 2s  │
│  Custom → Fine-tuned   Phase 3/4             >10k override       │
│  model                                        corrections logged │
└─────────────────────────────────────────────────────────────────┘
```

### Repository Interface Contract (Enables Painless DB Swap)

```
The data access layer is abstracted behind interfaces.
Swapping the database requires implementing the interface only.
No service or controller code changes.

IMeetingRepository:
  findAll(filters)        → Promise<MeetingRecord[]>
  findById(id)            → Promise<MeetingRecord | null>
  save(meeting)           → Promise<MeetingRecord>
  update(id, patch)       → Promise<MeetingRecord>
  findByProject(project)  → Promise<MeetingRecord[]>
  findPendingReview()     → Promise<MeetingRecord[]>

ISalaryRepository:
  findByHashId(hashId)    → Promise<SalaryRecord | null>
  saveAll(records)        → Promise<void>

IProjectRepository:
  findAll()               → Promise<ProjectRecord[]>
  findById(id)            → Promise<ProjectRecord | null>
  save(project)           → Promise<ProjectRecord>

Phase 1: InMemory implementations  → src/repositories/inMemory/
Phase 2: Postgres implementations  → src/repositories/postgres/
Switch:  Change one line in dependency injection config.
```

---

## Architecture Decision Record (ADR) Summary

| Decision | Choice | Rationale |
|---|---|---|
| Frontend pattern | Feature-Based | Scales with team; features are isolated vertical slices |
| Backend pattern | Layered N-Tier | Clear separation of concerns; predictable request lifecycle |
| AI model | Gemini 2.5 Flash | Low latency, sufficient for categorization tasks, cost-effective |
| State management | React Query + Context | Server state and UI state are different problems; avoid Redux overhead |
| Cost storage | Integer cents | Eliminates floating-point arithmetic errors in financial data |
| Data store | Repository interface | Decouples business logic from storage; swap DB without rewrites |
| Classification threshold | 0.75 confidence | Balances auto-assignment coverage with classification accuracy |
| Async classification | Phase 3+ | Keeps MVP simple; justified once volume exceeds request timeout limits |
| Monorepo | Yes | Shared types, single CI config, aligned versioning |
