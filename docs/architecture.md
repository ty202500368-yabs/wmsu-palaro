# WMSU Palaro — System Architecture

## 1. High-Level Architecture

WMSU Palaro uses a 3-tier client-server architecture: a **React (Vite)** single-page application communicating over REST/JSON with an **Express.js** API server backed by **PostgreSQL**.

```mermaid
flowchart LR
    User["Browser (Student / College Admin / Super Admin)"]
    Client["React + Vite + Tailwind CSS (client/)"]
    API["Express.js REST API (server/)"]
    Auth["JWT & RBAC Middleware"]
    Services["Tournament Services (Brackets & Standings)"]
    DB[("PostgreSQL Database")]

    User --> Client
    Client -->|"/api/* (REST + Bearer JWT)"| API
    API --> Auth
    Auth --> Services
    API --> DB
    Services --> DB
```

---

## 2. Application Layers

### Frontend (`client/`)
- **Routing & Guards** (`client/src/App.jsx`): Public routes (`/`, `/schedules`, `/brackets`, `/teams`, `/login`, `/register`) and role-protected routes (`/my-teams`, `/admin`).
- **State & Auth** (`client/src/context/AuthContext.jsx`): Persists JWT in `localStorage` (`wmsu_palaro_token`) and hydrates the authenticated user via `GET /api/auth/me`.
- **API Client** (`client/src/api/client.js`): Central `fetch` wrapper attaching `Authorization: Bearer <token>` and normalizing error responses.
- **UI Components** (`client/src/components/`): `Navbar`, `StatusBadge`, `BracketView` (round-by-round tournament tree), and `StandingsTable`.

### Backend (`server/`)
- **Entry & Middleware** (`server/src/index.js`): CORS, JSON body parsing, `/api/health`, modular route mounting, and centralized `errorHandler` (`ZodError` -> `400`, PostgreSQL unique violation `23505` -> `409`, FK violation `23503` -> `400`).
- **Authentication & RBAC** (`server/src/middleware/auth.js`):
  - `authenticate`: Verifies JWT signature and attaches `req.user`.
  - `authorize(...roles)`: Enforces role access for `student`, `college_admin`, and `super_admin`.
- **Route Modules** (`server/src/routes/`):
  - `/api/auth` — Registration, login, current user, Super Admin role management.
  - `/api/colleges` — List, create, and update WMSU colleges (17 colleges + `ESU`) and monikers.
  - `/api/sports` — CRUD and filtering for sports/events.
  - `/api/teams` — Team registration, College/Super Admin approval workflow, and roster management.
  - `/api/matches` — Match filtering, bracket/fixture generation, scheduling, status transitions, and result recording.
  - `/api/standings` — Dynamic sport standings and overall college wins leaderboard.
  - `/api/venues` — Venue & court management with ±90-minute scheduling conflict detection.
  - `/api/announcements` — News & sports event announcements with category filtering and pinning.
  - `/api/tryouts` — Sports tryout events, student applications, attendance, configurable evaluations, selection decisions, transactional official lineup assignment, and audit history.

---

## 3. Core Workflows

### A. Role-Based Access Control (RBAC)

| Role | Scope & Permissions |
| :--- | :--- |
| **Student** | Browse schedules/brackets/standings, register teams for their college, manage rosters on teams they captain. |
| **College Admin** | Approve or reject `pending` teams and manage rosters **only** for their assigned `college_id`. |
| **Super Admin** | Full access: manage colleges, sports, user roles, all teams, generate brackets, schedule matches, and record results. |

### B. Bracket Generation & Winner Advancement
1. **Single Elimination** (`buildSingleEliminationBracket` in `server/src/services/bracketService.js`):
   - Pads approved teams to the next power of 2 with `NULL` BYE slots.
   - Round 1 BYE matches automatically mark `status = 'completed'` and advance the non-BYE team to Round 2.
   - Matches are inserted in reverse round order inside a PostgreSQL transaction so `next_match_id` and `next_match_slot` (`'A'` or `'B'`) link each match to its parent.
   - When `PATCH /api/matches/:id/result` records a winner, the winner is automatically placed into `next_match_id` in the same transaction.
2. **Round Robin** (`buildRoundRobinMatches` in `server/src/services/bracketService.js`):
   - Uses the circle method so every approved team plays every other team once.
3. **Standings Calculation** (`computeStandings` in `server/src/services/standingsService.js`):
   - Computed dynamically from `approved` teams and `completed` matches (Win = 3 pts, Draw = 1 pt, Loss = 0 pts), sorted by Points -> Wins -> Point Differential -> Points For.

### C. Sports Tryout & Official Lineup Assignment Workflow
1. **Tryout Creation**: College Department Admins create tryouts for their own college (`draft` -> `published`/`open`) with configurable `evaluation_criteria`.
2. **Student Application**: Active students upload their COR (`/api/auth/cor`) and apply to open tryouts in their college (`POST /api/tryouts/:id/apply`). Duplicate applications are blocked by `UNIQUE (tryout_id, student_id)`.
3. **Attendance, Evaluation & Selection**: College Admins record attendance, score applicants across configured criteria, and record `selected` / `not_selected` decisions.
4. **Transactional Lineup Assignment**: `POST /api/tryouts/applications/:appId/assign-lineup` locks the student row (`FOR UPDATE`), verifies no active `team_members` row exists (`idx_unique_active_student_assignment`), inserts into `team_members` (`status = 'active'`), and logs `assigned` in `sport_assignment_history`.
5. **College Transfers & Releases**: Transferring a student (`PATCH /api/auth/users/:id/transfer-college`) automatically releases any active `team_members` row (`status = 'released'`), sets `requires_tryout_auth = TRUE`, and logs `released_transfer`.
