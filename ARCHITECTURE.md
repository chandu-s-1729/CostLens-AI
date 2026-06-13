# ARCHITECTURE.md — CostLens AI

> This document describes the system architecture, data flow, module boundaries, and key technical decisions for CostLens AI.

---

## System Overview

CostLens AI is a monorepo application with a clear separation between a React frontend, a Node.js/Express backend, and an AI classification layer powered by Gemini 2.5 Flash.

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser Client                       │
│                  React + Vite + TailwindCSS                 │
│               shadcn/ui Components + Recharts               │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTP/REST (JSON)
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                     Express.js API Server                   │
│                                                             │
│   ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│   │  Ingestion  │  │ Cost Engine  │  │  Classification  │  │
│   │   Module    │  │   Module     │  │     Module       │  │
│   └─────────────┘  └──────────────┘  └──────────────────┘  │
│                                                             │
│   ┌─────────────────────────────────────────────────────┐  │
│   │                  Data Store (In-Memory / JSON)      │  │
│   └─────────────────────────────────────────────────────┘  │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTPS
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                  Google Gemini 2.5 Flash API                │
│              (Meeting Classification + Rationale)           │
└─────────────────────────────────────────────────────────────┘
```

---

## Monorepo Structure

```
CostLens-AI/
├── frontend/                  # React application
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── ui/            # shadcn/ui base components (do not edit)
│   │   │   ├── charts/        # Recharts wrapper components
│   │   │   ├── layout/        # Shell, Sidebar, Header, PageWrapper
│   │   │   └── features/      # Feature-specific composite components
│   │   ├── pages/             # Route-level page components
│   │   ├── hooks/             # Custom React hooks
│   │   ├── services/          # API client functions (axios/fetch wrappers)
│   │   ├── store/             # Global state (Context or Zustand)
│   │   ├── utils/             # Pure utility functions
│   │   ├── types/             # TypeScript interfaces and types
│   │   ├── constants/         # App-wide constants
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   └── package.json
│
├── backend/                   # Express.js API
│   ├── src/
│   │   ├── controllers/       # Route handler functions
│   │   ├── services/          # Business logic layer
│   │   ├── routes/            # Express router definitions
│   │   ├── middleware/        # Auth, error handling, validation, logging
│   │   ├── models/            # Data shape definitions (TypeScript types/interfaces)
│   │   ├── utils/             # Shared utility functions
│   │   ├── config/            # Environment and app configuration
│   │   ├── constants/         # Enums and app-wide constants
│   │   └── index.ts           # App entry point
│   ├── .env.example
│   └── package.json
│
└── docs/                      # Project documentation
    ├── AGENT.md
    ├── ARCHITECTURE.md
    ├── ENGINEERING_STANDARDS.md
    └── api/                   # API reference (OpenAPI spec, future)
```

---

## Frontend Architecture

### Technology Decisions

| Technology | Rationale |
|---|---|
| **React 19 + Vite 8** | Fast HMR, minimal config, modern build tooling |
| **Tailwind CSS v4** | Zero-config setup via `@tailwindcss/vite` plugin. `@theme` block replaces `tailwind.config.js`. Single `@import "tailwindcss"` entry point. [Official docs](https://tailwindcss.com/docs/installation/using-vite) |
| **shadcn/ui primitives** | Accessible, unstyled primitives that integrate cleanly with Tailwind v4 |
| **Recharts 3** | Composable, React-native charting without heavy dependencies |

### Component Hierarchy

```
App
└── Layout (Shell + Sidebar + Header)
    ├── OverviewPage
    │   ├── CostSummaryCards
    │   ├── CostTrendChart
    │   └── ClassificationHealthWidget
    ├── ProjectsPage
    │   ├── ProjectCostTable
    │   └── ProjectCostBreakdownChart
    ├── MeetingsPage
    │   ├── MeetingLedgerTable
    │   └── MeetingCostDetail (slide-over)
    ├── TeamsPage
    │   └── TeamCostAllocationChart
    └── ReviewQueuePage
        └── ClassificationReviewCard
```

### State Management

- **Local state** (`useState`) for UI-only state (modals, form inputs, hover states).
- **Server state** (`React Query` / `SWR`) for all API data — handles caching, refetching, and loading states.
- **Global UI state** (Context API) for theme, active filters, and date range — shared across pages.
- No Redux. Complexity does not warrant it at this scale.

### Routing

- React Router v6 with file-based route organization under `src/pages/`.
- Active filters and date range are persisted in URL query params via `useSearchParams`.

---

## Backend Architecture

### Technology Decisions

| Technology | Rationale |
|---|---|
| **Node.js + Express** | Lightweight, familiar, fast to build REST APIs |
| **TypeScript** | Type safety across request/response shapes and cost models |
| **Gemini 2.5 Flash** | Fast inference, strong instruction-following, generous context window |

### Layer Responsibilities

```
Request
   │
   ▼
Router          — maps HTTP method + path to controller
   │
   ▼
Middleware       — validates input, checks auth, logs request
   │
   ▼
Controller       — extracts request data, calls service, returns response
   │
   ▼
Service          — business logic, orchestrates data and AI calls
   │
   ▼
Data Store       — reads/writes meeting, salary, and project data
```

### Core Modules

#### Ingestion Module
- Accepts CSV uploads for meeting data and salary data.
- Parses, validates, and normalizes records.
- Anonymizes employee identifiers before storage.
- Triggers classification pipeline upon successful ingestion.

#### Classification Module
- Receives a batch of unclassified meetings.
- Constructs structured prompts with organizational context.
- Calls Gemini 2.5 Flash API with retry and backoff logic.
- Parses JSON response, validates structure, and persists results.
- Routes low-confidence results to the review queue.

#### Cost Engine Module
- Accepts classified meetings and salary data.
- Applies the cost formula: `Σ (Loaded Hourly Rate × Duration)`.
- Aggregates costs by project, team, and time period.
- Exposes aggregated cost data to the API layer.

---

## Data Flow

### Meeting Ingestion Flow

```
User uploads CSV
      │
      ▼
POST /api/ingestion/meetings
      │
      ▼
Validation Middleware (schema check)
      │
      ▼
Ingestion Service
  ├── Parse CSV rows into MeetingRecord[]
  ├── Anonymize attendee identifiers
  ├── Persist raw records
  └── Enqueue for classification
      │
      ▼
Classification Service
  ├── Batch meetings (max 20 per call)
  ├── Build Gemini prompt
  ├── Call Gemini API
  ├── Parse + validate response
  ├── Set project label + confidence + rationale
  └── Persist classified records
      │
      ▼
Cost Engine Service
  ├── Look up attendee salary records
  ├── Compute per-meeting cost
  └── Aggregate to project/team level
      │
      ▼
Dashboard API endpoints return enriched data
```

---

## API Design

### Base URL
```
/api/v1
```

### Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/ingestion/meetings` | Upload meeting CSV |
| `POST` | `/ingestion/salaries` | Upload salary CSV |
| `GET` | `/meetings` | List meetings with cost + classification |
| `PATCH` | `/meetings/:id/classify` | Manual project override |
| `GET` | `/projects` | List projects with aggregated cost |
| `GET` | `/projects/:id/cost` | Project cost detail by time range |
| `GET` | `/teams` | List teams with cost breakdown |
| `GET` | `/overview` | Org-level cost summary |
| `GET` | `/review-queue` | Meetings pending human classification |

### Response Envelope

All responses follow a consistent envelope:

```json
{
  "success": true,
  "data": { },
  "meta": {
    "page": 1,
    "total": 120,
    "timestamp": "2026-06-13T10:00:00Z"
  }
}
```

Error responses:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Meeting duration must be a positive number",
    "field": "duration"
  }
}
```

---

## Security Architecture

- **API keys** (Gemini) are stored in `.env`, never committed, never exposed to the client.
- **Employee salary data** is stored with hashed IDs only — no real names persist server-side.
- **CORS** is configured to allow only the frontend origin.
- **Input validation** on all ingestion endpoints using a schema validation library (Zod).
- **Rate limiting** on classification endpoints to prevent API cost runaway.
- **Helmet.js** sets secure HTTP headers on all Express responses.

---

## Key Technical Decisions

### Why Tailwind CSS v4 (not v3)?
v4 introduces the `@tailwindcss/vite` plugin that integrates directly into Vite's pipeline with zero PostCSS config. Design tokens are defined in `@theme` inside CSS, eliminating `tailwind.config.js` entirely. This aligns with the [official Vite installation guide](https://tailwindcss.com/docs/installation/using-vite) and reduces configuration surface area.

### Why Gemini 2.5 Flash (not Pro)?
Flash offers lower latency and cost per token at the throughput needed for batch meeting classification. The task (categorization + short rationale) does not require Pro's extended reasoning.

### Why In-Memory Store for MVP?
A persistent database adds setup complexity that doesn't serve the hackathon demo goal. The data layer is abstracted behind a repository interface, making a PostgreSQL swap a single-file change post-hackathon.

### Why No Auth in MVP?
The hackathon scope prioritizes demonstrating the core value proposition (cost intelligence) over access control. Auth is the first post-hackathon addition and is architected for via middleware stubs.

### Why Monorepo?
Shared types between frontend and backend reduce duplication and keep the data contracts in sync. A single repo also simplifies CI/CD configuration.
