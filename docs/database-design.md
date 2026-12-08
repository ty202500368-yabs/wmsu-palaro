# WMSU Palaro — ERD & Database Design

The database is hosted on **PostgreSQL** and defined in [schema.sql](file:///c:/Users/CHRITOPHER/Desktop/wmsu-palaro/server/src/db/schema.sql) with initial reference data in [seed.sql](file:///c:/Users/CHRITOPHER/Desktop/wmsu-palaro/server/src/db/seed.sql).

---

## 1. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    COLLEGES ||--o{ USERS : "has"
    COLLEGES ||--o{ TEAMS : "represented by"
    USERS ||--o{ TEAMS : "captains"
    SPORTS ||--o{ TEAMS : "includes"
    TEAMS ||--o{ TEAM_MEMBERS : "has"
    USERS ||--o{ TEAM_MEMBERS : "linked to"
    SPORTS ||--o{ MATCHES : "schedules"
    TEAMS ||--o{ MATCHES : "plays as team_a"
    TEAMS ||--o{ MATCHES : "plays as team_b"
    TEAMS ||--o{ MATCHES : "wins"
    MATCHES ||--o{ MATCHES : "advances to (next_match_id)"

    COLLEGES {
        serial id PK
        varchar code UK "e.g. CCS, CoE, CArch, ESU"
        varchar name
        varchar moniker "nullable e.g. Pythons, Hawks"
        text logo_url
        timestamptz created_at
    }

    USERS {
        serial id PK
        varchar student_id UK
        varchar full_name
        varchar email UK
        text password_hash
        varchar role "student | college_admin | super_admin"
        varchar status "pending | active | rejected | inactive"
        int college_id FK
        text cor_url
        timestamptz cor_uploaded_at
        boolean cor_verified
        boolean requires_tryout_auth
        varchar course_program
        varchar year_level "1st Year | 2nd Year | 3rd Year | 4th Year"
        varchar contact_number
        varchar emergency_contact
        text avatar_url
        timestamptz created_at
    }

    SPORTS {
        serial id PK
        varchar name
        varchar category
        varchar format "single_elimination | round_robin"
        int min_players
        int max_players
        varchar status "upcoming | ongoing | completed"
        timestamptz registration_deadline
        timestamptz created_at
    }

    TEAMS {
        serial id PK
        varchar name
        int sport_id FK
        int college_id FK
        int captain_id FK
        varchar status "pending | approved | rejected"
        timestamptz created_at
    }

    TEAM_MEMBERS {
        serial id PK
        int team_id FK
        int user_id FK
        varchar player_name
        varchar student_id
        varchar jersey_number
        varchar position
        timestamptz created_at
    }

    MATCHES {
        serial id PK
        int sport_id FK
        int round
        int match_number
        int team_a_id FK
        int team_b_id FK
        int next_match_id FK
        varchar next_match_slot "A | B"
        timestamptz scheduled_at
        varchar venue
        varchar status "scheduled | ongoing | completed"
        int score_a
        int score_b
        int winner_id FK
        timestamptz created_at
    }
```

---

## 2. Table Specifications

### `colleges`
Stores the 17 WMSU colleges and 1 External Studies Unit (`ESU`), along with their optional team trademark/moniker.
- **Unique**: `code` (mixed-case preserved: `CoE`, `CN`, `CLA`, `CTE`, `CHE`, `CPESS`, `CSM`, `CCS`, `CCJE`, `CArch`, `CMed`, `CSWCD`, `CAIS`, `CFES`, `CAgri`, `CLaw`, `CPADS`, `ESU`).

### `users`
Stores student, college admin, and super admin accounts, including student athlete profile details.
- **Constraints**: `role IN ('student', 'college_admin', 'super_admin')`, `status IN ('pending', 'active', 'rejected', 'inactive')`, `year_level IN ('1st Year', '2nd Year', '3rd Year', '4th Year')` (nullable), `email` unique, `student_id` unique.
- **Profile Fields**: `course_program`, `year_level`, `contact_number`, `emergency_contact`, `avatar_url`, plus COR verification fields (`cor_url`, `cor_uploaded_at`, `cor_verified`, `requires_tryout_auth`).
- **Foreign Keys**: `college_id REFERENCES colleges(id) ON DELETE SET NULL`.

### `sports`
Stores intramural sports/events and tournament configuration.
- **Constraints**: `format IN ('single_elimination', 'round_robin')`, `min_players >= 1`, `max_players >= min_players`, `status IN ('upcoming', 'ongoing', 'completed')`.

### `teams`
Stores registered teams per sport and college.
- **Constraints**: `UNIQUE (name, sport_id)`, `status IN ('pending', 'approved', 'rejected')`.
- **Foreign Keys**:
  - `sport_id REFERENCES sports(id) ON DELETE CASCADE`
  - `college_id REFERENCES colleges(id) ON DELETE CASCADE`
  - `captain_id REFERENCES users(id) ON DELETE SET NULL`

### `team_members`
Stores player rosters for each team.
- **Foreign Keys**:
  - `team_id REFERENCES teams(id) ON DELETE CASCADE`
  - `user_id REFERENCES users(id) ON DELETE SET NULL` (nullable so captains can add players who have not registered an account yet).

### `matches`
Stores scheduled fixtures, live scores, and bracket tree links.
- **Constraints**: `next_match_slot IN ('A', 'B')`, `status IN ('scheduled', 'ongoing', 'completed')`.
- **Foreign Keys**:
  - `sport_id REFERENCES sports(id) ON DELETE CASCADE`
  - `team_a_id`, `team_b_id`, `winner_id REFERENCES teams(id) ON DELETE SET NULL`
  - `next_match_id REFERENCES matches(id) ON DELETE SET NULL`

---

## 3. Indexes & Design Decisions

- **Indexes**:
  - `idx_teams_sport_college` on `teams(sport_id, college_id)` for fast team filtering.
  - `idx_matches_sport_status` on `matches(sport_id, status)` for schedule/bracket queries.
  - `idx_matches_scheduled_at` on `matches(scheduled_at)` for chronological schedule sorting.
- **Dynamic Standings**: Standings are not stored in a separate table; they are computed on read from `teams` (`status = 'approved'`) and `matches` (`status = 'completed'`) via `computeStandings()` so score corrections never leave stale standings.

---

## 4. Sports Tryout Management & Official Assignment Tables

- **`tryout_events`**: Stores tryout title, `sport_id`, `college_id`, `venue_id`, schedule (`tryout_date`, `tryout_time`), `slots`, configurable `evaluation_criteria` (`JSONB`), and `status` (`draft`, `published`, `open`, `closed`, `ongoing`, `completed`, `cancelled`).
- **`tryout_applications`**: Tracks student applications (`UNIQUE (tryout_id, student_id)`) through `pending`, `approved_for_tryout`, `rejected`, `withdrawn`, `attended`, `absent`, `selected`, and `not_selected`.
- **`tryout_attendance`**: 1-to-1 attendance record per application (`present`, `absent`, `excused`).
- **`tryout_evaluations`**: Stores evaluator `scores` (`JSONB`), computed `total_score`, and `remarks`.
- **`team_members` (Extended)**: Added `status` (`active` | `released`), `assigned_by`, `released_at`, and partial unique index `idx_unique_active_student_assignment` on `team_members(user_id) WHERE user_id IS NOT NULL AND status = 'active'` to enforce **one active official sport assignment per student**.
- **`sport_assignment_history`**: Audit log for `assigned`, `retained`, `released_transfer`, `released_admin`, and `tryout_authorized` actions.
- **`notifications`**: In-app notifications for tryout decisions and official lineup assignments.
