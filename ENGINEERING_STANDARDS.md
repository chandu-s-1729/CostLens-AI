# ENGINEERING_STANDARDS.md — CostLens AI

> This document defines the engineering standards, coding conventions, and best practices that all contributors must follow. Consistency across the codebase is non-negotiable — it reduces cognitive load, speeds up reviews, and prevents entire categories of bugs.

---

## 1. Naming Conventions

### General Rules
- **Be explicit over clever.** Names should communicate intent without requiring the reader to look at the implementation.
- **Avoid abbreviations** unless they are universally understood (`id`, `url`, `api`, `csv`).
- **No single-letter variables** outside loop counters (`i`, `j`) and math functions.

### TypeScript / JavaScript

| Construct | Convention | Example |
|---|---|---|
| Variables | `camelCase` | `meetingCost`, `attendeeCount` |
| Constants | `SCREAMING_SNAKE_CASE` | `DEFAULT_COST_MULTIPLIER` |
| Functions | `camelCase`, verb-first | `calculateMeetingCost`, `fetchProjects` |
| Classes | `PascalCase` | `CostEngineService`, `MeetingRecord` |
| Interfaces | `PascalCase`, no `I` prefix | `MeetingRecord`, `CostSummary` |
| Type aliases | `PascalCase` | `ProjectCategory`, `ConfidenceScore` |
| Enums | `PascalCase` members | `Category.Engineering` |
| React components | `PascalCase` | `MeetingLedgerTable`, `CostTrendChart` |
| Custom hooks | `camelCase`, `use` prefix | `useMeetingCost`, `useProjectFilters` |
| Event handlers | `camelCase`, `handle` prefix | `handleRowClick`, `handleFileUpload` |
| Boolean variables | `is`, `has`, `can`, `should` prefix | `isLoading`, `hasError`, `canOverride` |

### Files and Folders

| Asset | Convention | Example |
|---|---|---|
| React component files | `PascalCase.tsx` | `MeetingLedgerTable.tsx` |
| Hook files | `camelCase.ts` | `useMeetingCost.ts` |
| Utility files | `camelCase.ts` | `formatCurrency.ts` |
| Service files (backend) | `camelCase.service.ts` | `classification.service.ts` |
| Controller files | `camelCase.controller.ts` | `meetings.controller.ts` |
| Route files | `camelCase.routes.ts` | `meetings.routes.ts` |
| Test files | `*.test.ts` / `*.spec.ts` | `costEngine.service.test.ts` |
| Config files | `camelCase.config.ts` | `gemini.config.ts` |
| Type definition files | `camelCase.types.ts` | `meeting.types.ts` |

### CSS / Tailwind v4
- **Setup:** `@tailwindcss/vite` plugin in `vite.config.js`. No `tailwind.config.js`. No PostCSS. One `@import "tailwindcss"` in `index.css`. See [official docs](https://tailwindcss.com/docs/installation/using-vite).
- **Design tokens:** Defined in `@theme {}` block in `index.css` — generates utility classes automatically (e.g. `bg-background`, `text-primary`).
- **Raw CSS variables:** `:root` block in `index.css` powers `hsl(var(--xxx))` composition in component class strings.
- Use Tailwind utility classes directly; no custom CSS unless Tailwind cannot achieve the result.
- Class order: layout → sizing → spacing → typography → color → state → responsive → dark mode.
- Extract repeated class combinations into a component, not a custom CSS class.

---

## 2. Folder Structure Rules

### Frontend (`frontend/src/`)

```
components/
  ui/           → shadcn/ui primitives only. Never modify these files.
  charts/       → Recharts wrappers. One file per chart type.
  layout/       → Shell, Sidebar, Header, PageWrapper. No business logic here.
  features/     → Composite components tied to a specific feature domain.
                  Organized by feature: features/meetings/, features/projects/

pages/          → One file per route. Thin components — delegate to features/.
hooks/          → Reusable hooks only. No inline business logic.
services/       → One file per API resource. Returns typed promises.
store/          → Context providers and global state. No API calls here.
utils/          → Pure functions. No side effects. No React imports.
types/          → Shared TypeScript types. No runtime logic.
constants/      → Immutable values. No functions.
```

Rules:
- A `pages/` component must not contain more than 50 lines of JSX logic. Extract to `features/`.
- A `features/` component must not import from another feature's folder (no cross-feature imports).
- `utils/` functions must be pure (same input → same output, no external dependencies).
- `services/` functions must not contain UI logic or state mutations.

### Backend (`backend/src/`)

```
controllers/    → One controller per resource. Handles HTTP in/out only.
services/       → Business logic. One service per domain concern.
routes/         → Router setup only. No logic.
middleware/     → Reusable Express middleware functions.
models/         → TypeScript types and interfaces for data shapes.
utils/          → Shared pure helper functions.
config/         → App configuration loaded from environment variables.
constants/      → Enums and static values.
```

Rules:
- Controllers must not contain business logic — delegate to services.
- Services must not import from controllers or routes.
- `config/` must be the single source of truth for all environment variables.

---

## 3. Component Design Rules

### Single Responsibility
Each component does one thing. If a component needs a comment to explain what a block does, that block is a candidate for extraction.

### Props
- Define an explicit `Props` interface for every component — no inline prop types.
- Required props first, optional props last.
- Do not pass entire objects when only one field is needed: prefer `projectName: string` over `project: Project`.
- Limit props to 6 or fewer. More than 6 is a signal the component is doing too much.

### Component Structure Order
```tsx
// 1. Imports
// 2. Types / Interfaces
// 3. Constants (component-scoped)
// 4. Component function
//   a. Hooks
//   b. Derived state / computed values
//   c. Event handlers
//   d. Return (JSX)
// 5. Default export
```

### Composition over Configuration
Prefer composing small components over passing `variant`, `mode`, or `type` props that dramatically change a component's structure. When a prop changes more than 30% of the rendered output, make it a separate component.

### Avoid
- Logic inside JSX (ternary chains beyond one level — extract to a variable or component).
- Inline styles (use Tailwind or a CSS variable).
- `any` type — use `unknown` and narrow, or define the proper type.
- `useEffect` for derived state — compute it inline or use `useMemo`.

---

## 4. API Design Rules

### RESTful Conventions
- Use nouns for resource paths, not verbs: `/meetings`, not `/getMeetings`.
- Use HTTP methods semantically: `GET` (read), `POST` (create), `PATCH` (partial update), `PUT` (full replace), `DELETE` (remove).
- Nest resources only one level deep: `/projects/:id/cost`, not `/teams/:id/projects/:id/meetings`.
- Use plural nouns for collections: `/meetings`, not `/meeting`.

### Versioning
- All routes are prefixed with `/api/v1/`.
- Breaking changes require a version bump to `/api/v2/`.

### Request / Response
- All request bodies and responses use `camelCase` JSON.
- All responses follow the standard envelope (see ARCHITECTURE.md).
- Date fields use ISO 8601 format: `"2026-06-13T10:00:00Z"`.
- Cost values are integers in cents (not floats in dollars) to avoid floating-point errors.
- Return `201 Created` for successful `POST`, `200 OK` for `GET`/`PATCH`, `204 No Content` for `DELETE`.

### Validation
- All incoming request data is validated with Zod schemas before reaching the controller.
- Validation errors return `400 Bad Request` with an explicit `field` reference in the error body.
- Never trust client-provided IDs without verifying they exist in the data store.

---

## 5. Error Handling Rules

### Backend
- All errors are caught in a centralized Express error-handling middleware — do not send error responses from controllers.
- Use typed custom error classes: `ValidationError`, `NotFoundError`, `ClassificationError`, `ExternalServiceError`.
- Every `try/catch` block must either re-throw a typed error or log and handle explicitly — empty `catch` blocks are forbidden.
- External API calls (Gemini) must have retry logic with exponential backoff and a max retry count of 3.
- Log the full error stack internally; return only a sanitized message to the client.

### Frontend
- Use React error boundaries at the page level to catch rendering errors.
- API errors are surfaced via toast notifications (shadcn/ui `Toast`), not console logs.
- Loading, error, and empty states must all be handled for every data-fetching component — a component that shows nothing on error is a bug.
- Never display raw API error messages to the user — map error codes to user-friendly strings.

### Error Code Vocabulary

| Code | Meaning |
|---|---|
| `VALIDATION_ERROR` | Request schema violation |
| `NOT_FOUND` | Resource does not exist |
| `CLASSIFICATION_FAILED` | Gemini API returned an unparseable response |
| `INGESTION_ERROR` | CSV parsing failure |
| `RATE_LIMITED` | External API rate limit hit |
| `INTERNAL_ERROR` | Unhandled server error |

---

## 6. Security Rules

- **No secrets in code.** All API keys, credentials, and environment-specific values live in `.env` files. `.env` is always in `.gitignore`.
- **No PII persistence.** Employee names and email addresses are never stored. Use anonymized/hashed IDs only.
- **Validate on the server.** Frontend validation is UX — backend validation is security. Never rely only on frontend checks.
- **Sanitize all inputs.** CSV-imported strings are sanitized before being used in prompts or stored. Prevent prompt injection by escaping special characters in AI prompt construction.
- **CORS.** Restrict allowed origins to the known frontend URL via environment variable.
- **HTTP headers.** Use `helmet` to set `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, and other security headers.
- **Dependency hygiene.** Pin exact versions in `package.json`. Run `npm audit` before committing new dependencies.
- **No `eval()`, `Function()`, or dynamic `require()`.** These are forbidden without an explicit documented justification.

---

## 7. Clean Code Principles

### Functions
- A function does one thing. If its name contains "and", it does too much.
- Maximum function length: **30 lines**. Beyond that, extract.
- Parameters: prefer 3 or fewer. Beyond 3, pass an options object.
- Functions should have no side effects unless their name makes that explicit (`saveRecord`, `sendNotification`).

### Comments
- Code should be self-documenting. A comment that explains *what* the code does is a sign the code should be rewritten.
- Comments explain *why*, not *what*.
- Outdated comments are worse than no comments — delete them.
- JSDoc comments are required on all exported functions and services.

### Duplication
- Do not repeat logic more than twice. On the third occurrence, extract it.
- Shared types and utility functions live in `utils/` or `types/` — not duplicated across files.

### Magic Numbers and Strings
- All numeric literals and hardcoded strings with semantic meaning must be named constants.
  ```ts
  // Bad
  const rate = salary / 2080 * 1.4;

  // Good
  const ANNUAL_WORKING_HOURS = 2080;
  const LOADED_COST_MULTIPLIER = 1.4;
  const rate = salary / ANNUAL_WORKING_HOURS * LOADED_COST_MULTIPLIER;
  ```

---

## 8. SOLID Principles

### Single Responsibility
Each module, class, or function has one reason to change.
- `ClassificationService` handles only Gemini communication and response parsing.
- `CostEngineService` handles only cost computation logic.
- They do not cross into each other's domain.

### Open/Closed
Code is open for extension, closed for modification.
- The ingestion pipeline accepts new source adapters (CSV, API, webhook) without modifying existing adapter code.
- New chart types in the frontend are added as new components, not modifications to existing ones.

### Liskov Substitution
Subtypes must be substitutable for their base types without breaking the program.
- Any data source adapter must implement the same `DataSourceAdapter` interface, allowing them to be swapped transparently.

### Interface Segregation
Do not force consumers to depend on interfaces they do not use.
- Split large interfaces into focused ones: `Classifiable`, `Costable`, `Reportable` rather than one monolithic `Meeting` interface with all optional fields.

### Dependency Inversion
High-level modules depend on abstractions, not concrete implementations.
- The cost engine depends on a `SalaryRepository` interface, not a specific in-memory or database implementation.
- This makes the swap to PostgreSQL a configuration change, not a rewrite.

---

## 9. React Best Practices

- **Prefer functional components.** Class components are not used in this codebase.
- **Keep components pure.** Given the same props, a component renders the same output.
- **Co-locate related logic.** A hook used only by one component lives in the same folder as that component until it needs to be shared.
- **Memoize deliberately.** Use `useMemo` and `useCallback` only when there is a measured performance issue, not preemptively.
- **Keys in lists.** Always use stable, unique, domain-meaningful keys (IDs) — never array indexes.
- **Avoid prop drilling beyond 2 levels.** Use Context, a store, or component composition instead.
- **One effect, one purpose.** Each `useEffect` handles one concern. Split multiple concerns into multiple effects.
- **Cleanup effects.** Every `useEffect` that sets up a subscription, timer, or event listener returns a cleanup function.
- **Accessibility.** All interactive elements are keyboard-navigable. All images have `alt` text. All form inputs have associated `label` elements.
- **No business logic in JSX.** Complex expressions are extracted to variables or functions before the return statement.

---

## 10. Express Best Practices

- **Separate routing from logic.** Routers contain only `router.get(...)` calls. All logic is in controllers or services.
- **Async error handling.** All async route handlers are wrapped with an `asyncHandler` utility that passes errors to `next(error)`.
  ```ts
  // Every async controller uses this pattern
  router.get('/meetings', asyncHandler(meetingsController.list));
  ```
- **Middleware order matters.** Apply middleware in this order: security (helmet, cors) → parsing (json, urlencoded) → logging → routing → error handling.
- **No res.send() in services.** Services return data or throw errors. They never touch the `res` object.
- **Environment configuration.** All config is read once at startup from `config/`. Controllers and services import from `config/`, never from `process.env` directly.
- **Graceful shutdown.** The server handles `SIGTERM` and `SIGINT` to close connections cleanly before exiting.
- **Request logging.** Every inbound request is logged with method, path, status code, and duration.
- **Health check endpoint.** `GET /health` returns `200 OK` with server status. No business logic, no auth required.
