# CostLens AI

**Know Where Your People Cost Is Going**

CostLens AI is an AI-powered HR Cost Intelligence Engine that converts meeting activity into project-level HR cost visibility. It uses Google Gemini 2.5 Flash to automatically classify meetings into projects, then applies loaded salary data to surface the true cost of how your team spends its time.

---

## The Problem

Engineering, product, and finance teams have no clear answer to a simple question: *how much of our people budget is actually going to Project X?* Salaries are tracked. Headcount is tracked. But the connection between **time spent in meetings** and **project cost** is invisible.

CostLens AI makes that connection explicit.

---

## What It Does

- **Ingests** meeting data (CSV export from Google Calendar or Outlook) and salary data
- **Classifies** each meeting to a project using Gemini 2.5 Flash — with confidence scores and human-readable rationale
- **Calculates** the HR cost of every meeting using loaded hourly rates
- **Aggregates** costs by project, team, and time period
- **Surfaces** a review queue for low-confidence classifications that need human oversight
- **Visualizes** all of this in an interactive dashboard

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, **Tailwind CSS v4** (`@tailwindcss/vite` plugin), shadcn/ui primitives, Recharts 3 |
| Backend | Node.js, Express.js (JavaScript) |
| AI | Google Gemini 2.5 Flash |
| Monorepo | Single repository, separate `frontend/` and `backend/` packages |

> **Tailwind CSS v4** — zero config file setup. The `@tailwindcss/vite` plugin is added directly to `vite.config.js`. All tokens are defined via `@theme` in `src/index.css`. No `tailwind.config.js` or PostCSS config is needed. See the [official docs](https://tailwindcss.com/docs/installation/using-vite).

---

## Project Structure

```
CostLens-AI/
├── frontend/          # React + Vite application
├── backend/           # Express.js API server
└── docs/              # Architecture and engineering documentation
```

---

## Getting Started

### Prerequisites

- Node.js v20 or higher
- npm v9 or higher
- A Google Gemini API key ([get one here](https://aistudio.google.com/app/apikey))

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/costlens-ai.git
cd costlens-ai
```

### 2. Configure the Backend

```bash
cd backend
cp .env.example .env
```

Open `.env` and set your Gemini API key:

```env
GEMINI_API_KEY=your_api_key_here
PORT=3001
FRONTEND_URL=http://localhost:5173
```

Install dependencies and start the server:

```bash
npm install
npm run dev
```

The API server will be running at `http://localhost:3001`.

### 3. Configure the Frontend

```bash
cd ../frontend
cp .env.example .env
```

The default `.env` uses the Vite proxy (`/api/v1`) so no URL change is needed.

Install dependencies and start the dev server:

```bash
npm install
npm run dev
```

The frontend will be available at `http://localhost:5173`.

> **Tailwind CSS v4** is set up per the [official Vite guide](https://tailwindcss.com/docs/installation/using-vite):
> - Install: `npm install tailwindcss @tailwindcss/vite`
> - Plugin added to `vite.config.js` — no `tailwind.config.js` needed
> - Single `@import "tailwindcss"` in `src/index.css`
> - Design tokens defined via `@theme` block in CSS

---

## How to Use It

### Step 1 — Upload Salary Data
Navigate to **Settings → Data Upload** and upload a CSV with the following columns:

```
employee_id, role, annual_salary
```

Employee names are not required and should not be included. Identifiers are hashed before storage.

### Step 2 — Upload Meeting Data
Upload a CSV export from your calendar with the following columns:

```
meeting_id, title, description, date, duration_minutes, attendee_ids
```

Where `attendee_ids` is a comma-separated list of `employee_id` values from your salary data.

### Step 3 — Review AI Classifications
The AI will automatically classify each meeting to a project. Navigate to the **Review Queue** to inspect and correct any low-confidence classifications (below 75% confidence).

### Step 4 — Explore the Dashboard
Use the **Overview**, **Projects**, **Meetings**, and **Teams** views to explore your cost data. Use the global date range picker and filters to focus on the time periods and teams that matter.

---

## Dashboard Views

| View | Description |
|---|---|
| **Overview** | Total org meeting cost, top cost centers, AI health summary |
| **Projects** | Cost breakdown per project with trend line and budget tracking |
| **Meetings** | Full meeting ledger with per-meeting cost, project, and confidence score |
| **Teams** | Per-team meeting cost and time allocation |
| **Review Queue** | Meetings with low-confidence AI classifications awaiting human review |

---

## Cost Calculation

CostLens AI uses a loaded hourly rate model:

```
Meeting HR Cost = Σ (Attendee Loaded Hourly Rate × Meeting Duration in Hours)

Loaded Hourly Rate = (Annual Salary × 1.4) / 2080
```

The `1.4` multiplier accounts for benefits, taxes, and overhead. The `2080` figure represents standard annual working hours (40 hrs/week × 52 weeks). Both values are configurable.

---

## AI Classification

Each meeting is sent to Gemini 2.5 Flash with:
- Meeting title and description
- Anonymized attendee roles
- Known project names from your organization

The model returns a structured JSON response:

```json
{
  "project": "Platform Reliability",
  "category": "Engineering",
  "confidence": 0.91,
  "rationale": "Title references incident review and attendees include SRE and backend roles."
}
```

Meetings above 75% confidence are auto-assigned. Meetings below that threshold go to the Review Queue for human validation.

---

## API Reference

Base URL: `http://localhost:3001/api/v1`

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/ingestion/meetings` | Upload meeting CSV |
| `POST` | `/ingestion/salaries` | Upload salary CSV |
| `GET` | `/meetings` | List meetings with cost and classification |
| `PATCH` | `/meetings/:id/classify` | Override project classification |
| `GET` | `/projects` | List projects with aggregated cost |
| `GET` | `/projects/:id/cost` | Project cost detail by time range |
| `GET` | `/teams` | List teams with cost breakdown |
| `GET` | `/overview` | Org-level cost summary |
| `GET` | `/review-queue` | Meetings pending classification review |
| `GET` | `/health` | Server health check |

---

## Documentation

| Document | Description |
|---|---|
| [`AGENT.md`](AGENT.md) | Product vision, business goals, AI strategy, cost calculation, scalability roadmap |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | System design, data flow, module structure, technical decisions |
| [`ENGINEERING_STANDARDS.md`](ENGINEERING_STANDARDS.md) | Coding conventions, component design, API rules, security standards |
| [`docs/ENTERPRISE_ARCHITECTURE.md`](docs/ENTERPRISE_ARCHITECTURE.md) | Enterprise-grade architecture diagrams, all system flows, scalability design |

---

## Roadmap

- [ ] Google Calendar and Outlook OAuth integration
- [ ] HRIS adapter (Workday, BambooHR CSV formats)
- [ ] User authentication and role-based access control
- [ ] PostgreSQL persistent storage
- [ ] Budget planning and threshold alerts
- [ ] Slack / Teams notifications
- [ ] Multi-tenant support

---

## Contributing

This project was built for a hackathon. If you're extending it:

1. Read [`ENGINEERING_STANDARDS.md`](ENGINEERING_STANDARDS.md) before writing any code.
2. Read [`ARCHITECTURE.md`](ARCHITECTURE.md) to understand module boundaries before adding new features.
3. Follow the folder structure rules — file placement is not optional.
4. All new API endpoints must follow the response envelope format.

---

## License

MIT
