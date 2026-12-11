# DriftGuard

DriftGuard is a full-stack MERN application for managing environment variables across `development`, `staging`, and `production`, validating them against a typed schema contract, catching configuration drift before deployment, and rolling back misconfigured changes.

## Problem It Solves

Deployments frequently break when a key exists locally in `.env` but is missing in staging or production, has the wrong type (for example, a string where a port number or URL is expected), contains a typo, or reuses a development secret in production. DriftGuard makes configuration contracts explicit and flags drift early.

## Core Features

- **JWT Authentication:** Account registration, login, bcrypt password hashing, and per-user project isolation.
- **Typed Schema Contract:** Declare expected keys with types (`string`, `number`, `boolean`, `url`, `json`), `required` flags, and `isSecret` masking rules.
- **Multi-Environment Matrix:** Inspect all environments side by side, search/filter by issues or secrets, mask/reveal secrets, and edit an environment with a revision note.
- **Drift & Readiness Engine:**
  - `MISSING_REQUIRED` — required contract key absent or empty.
  - `TYPE_MISMATCH` — value fails strict type validation.
  - `UNDECLARED_KEY` — key present in an environment but not declared in the schema (catches typos and stale variables).
  - `SHARED_SECRET_WARNING` — flags keys marked `isSecret` that have the exact same value across multiple environments (e.g., dev secret copied into prod).
  - `ENV_KEY_DRIFT` — optional key present in the baseline environment (`development`) but absent in downstream environments.
  - Calculates a 0–100% readiness score per environment.
- **Bulk `.env` Import & Export:** Paste raw `.env` files to merge or replace an environment, and export formatted `.env` files with optional `<REDACTED>` masking for secrets.
- **Revision Snapshots & One-Click Rollback:** Every environment edit or import records a versioned snapshot (`ConfigRevision`) with key-by-key diffs (`+ added`, `~ updated`, `- removed`) and supports rolling back to any earlier version.

## Tech Stack

- **Database:** MongoDB + Mongoose 8
- **Backend:** Node.js (ESM), Express.js, Zod validation, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `morgan`
- **Frontend:** React 18, Vite, `lucide-react`, custom CSS design tokens
- **Testing:** Jest + Supertest

## Architecture

```text
React (Vite) Client  ──(REST + Bearer JWT)──►  Express API (/api/v1)
                                                  ├── middlewares/ (auth, Zod validate, errorHandler)
                                                  ├── routes/      (authRoutes, projectRoutes)
                                                  ├── controllers/ (HTTP handling)
                                                  ├── services/    (auth, project, config, driftEngine, envParser)
                                                  └── models/      (User, Project, EnvConfig, ConfigRevision)
                                                                        │
                                                                        ▼
                                                                     MongoDB
```

### Repository Layout

```text
driftguard/
├── server/
│   ├── src/
│   │   ├── config/          # Environment loader and Mongoose connection
│   │   ├── models/          # User, Project, EnvConfig, ConfigRevision schemas
│   │   ├── validators/      # Zod request payload schemas
│   │   ├── middlewares/     # JWT guard, Zod validation, centralized error handler
│   │   ├── services/        # Business logic, driftEngine, envParser
│   │   ├── controllers/     # Route controllers
│   │   ├── routes/          # Express routers
│   │   ├── app.js           # Express app factory (imported by server & Supertest)
│   │   ├── server.js        # Server bootstrap
│   │   └── seed.js          # Demo dataset seeder
│   └── tests/               # Unit, HTTP contract, and MongoDB integration tests
├── client/
│   └── src/
│       ├── api/             # Fetch wrapper with Bearer token & structured error parsing
│       ├── context/         # AuthContext
│       ├── components/      # MatrixTab, DriftReportTab, SchemaContractTab, RevisionsTab, Layout
│       ├── pages/           # AuthPage, DashboardPage, ProjectPage
│       └── styles/          # CSS variables and layout rules
└── CODE0_TASKS.md           # Guided checklist for Code0 tasks to complete and verify in VS Code
```

## Setup & Installation

### Prerequisites

- Node.js 18+ and npm
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas connection string)

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Configure Environment Variables

Copy the example env files if `.env` is not already present:

```bash
# Backend
cp server/.env.example server/.env

# Frontend (optional; Vite proxies /api to http://localhost:5000 by default)
cp client/.env.example client/.env
```

Update `MONGODB_URI` and `JWT_SECRET` in `server/.env` as needed.

### 3. Seed Sample Data (Optional)

Loads a demo user and two projects (`Billing API` with intentional drift/shared-secret issues and `Notification Worker` as a healthy baseline):

```bash
npm run seed
```

Demo credentials: `demo@driftguard.dev` / `DemoPass123!`

## Running the Application

### Option A: With Local MongoDB or MongoDB Atlas

Start backend and frontend in separate terminals:

```bash
# Terminal 1 — Express API (http://localhost:5000)
npm run dev:server

# Terminal 2 — React client (http://localhost:5173)
npm run dev:client
```

### Option B: Zero-Setup Demo Mode (Embedded MongoDB + Auto-Seed)

If MongoDB is not installed locally, start the backend with an embedded MongoDB instance and pre-loaded demo data:

```bash
# Terminal 1 — Express API with embedded MongoDB (http://localhost:5000)
npm run dev:demo

# Terminal 2 — React client (http://localhost:5173)
npm run dev:client
```

Demo login: `demo@driftguard.dev` / `DemoPass123!`

### Running Tests

```bash
npm test
```

- Runs unit tests for `driftEngine` and `envParser`, plus Supertest HTTP contract tests (`400` validation errors, `401` auth checks, `404` unknown routes, `/api/v1/health`).
- If MongoDB is running at `MONGODB_TEST_URI`, the end-to-end integration test (`server/tests/integration.test.js`) also verifies registration, project creation, `.env` import/export, drift detection, and revision rollback against MongoDB.

## Known Limitations

- Secrets are stored as plaintext in MongoDB and masked at the API/UI layer; a production deployment should encrypt secret values at rest using envelope encryption (e.g., KMS or AES-256-GCM).
- Projects are scoped to a single owner account; team invitations and role-based access control (Admin / Editor / Viewer) are not implemented in this version.
- Concurrent edits to the same environment use last-write-wins rather than optimistic locking (`If-Match` / version check).
- The React client uses in-app state navigation rather than deep-linked URL routes per project/tab.

## Screenshots

### Overview Dashboard
![Environment Readiness Overview](docs/screenshots/01-overview-dashboard.png)

### Side-by-Side Environment Matrix
![Multi-Environment Matrix](docs/screenshots/02-env-matrix.png)

### Drift & Validation Report
![Drift and Validation Diagnostics](docs/screenshots/03-drift-report.png)

### `.env` Import / Export & Revision Rollback
![Import Export and Revision History](docs/screenshots/04-revisions-export.png)

## AI Development Experience (Code0)

> Complete 3–5 development activities in VS Code using the [Code0 Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) (see `CODE0_TASKS.md` for concrete tasks) and replace the table below with your actual experience, what you independently verified, and the final outcome.

| # | Development Activity | How Code0 Helped | What I Independently Verified | Final Outcome |
| :-: | :--- | :--- | :--- | :--- |
| 1 | *(e.g. Environment-to-Environment Diff Endpoint)* | *(Describe how Code0 mapped context & assisted)* | *(How you tested responses, edge cases, and DB behavior)* | *(Summary of working change)* |
| 2 | *(e.g. Optimistic Locking on Config Save)* | *(...)* | *(...)* | *(...)* |
| 3 | *(e.g. Copy-to-Environment / Clone Flow)* | *(...)* | *(...)* | *(...)* |
| 4 | *(e.g. Additional Edge-Case Tests & Refactor)* | *(...)* | *(...)* | *(...)* |
