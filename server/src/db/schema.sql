-- WMSU Palaro PostgreSQL Schema

CREATE TABLE IF NOT EXISTS colleges (
  id SERIAL PRIMARY KEY,
  code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  moniker VARCHAR(100),
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE colleges ADD COLUMN IF NOT EXISTS moniker VARCHAR(100);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  student_id VARCHAR(50) UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(30) NOT NULL CHECK (role IN ('student', 'college_admin', 'super_admin')),
  status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'rejected', 'inactive')),
  college_id INTEGER REFERENCES colleges(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN IF NOT EXISTS cor_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS cor_uploaded_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS cor_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS requires_tryout_auth BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS course_program VARCHAR(150);
ALTER TABLE users ADD COLUMN IF NOT EXISTS year_level VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS contact_number VARCHAR(30);
ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact VARCHAR(150);
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_year_level_check;
ALTER TABLE users ADD CONSTRAINT users_year_level_check
  CHECK (year_level IS NULL OR year_level IN ('1st Year', '2nd Year', '3rd Year', '4th Year'));

CREATE TABLE IF NOT EXISTS sports (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(100) NOT NULL,
  format VARCHAR(30) NOT NULL DEFAULT 'single_elimination' CHECK (format IN ('single_elimination', 'double_elimination', 'round_robin', 'group_stage')),
  min_players INTEGER NOT NULL DEFAULT 1 CHECK (min_players >= 1),
  max_players INTEGER NOT NULL DEFAULT 15 CHECK (max_players >= min_players),
  status VARCHAR(30) NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'ongoing', 'completed')),
  registration_open BOOLEAN NOT NULL DEFAULT TRUE,
  tryout_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  registration_deadline TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE sports ADD COLUMN IF NOT EXISTS registration_open BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE sports ADD COLUMN IF NOT EXISTS tryout_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE sports DROP CONSTRAINT IF EXISTS sports_format_check;
ALTER TABLE sports ADD CONSTRAINT sports_format_check CHECK (format IN ('single_elimination', 'double_elimination', 'round_robin', 'group_stage'));

CREATE TABLE IF NOT EXISTS teams (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  sport_id INTEGER NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  captain_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  lineup_submitted BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (name, sport_id)
);

ALTER TABLE teams ADD COLUMN IF NOT EXISTS lineup_submitted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE teams ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS team_members (
  id SERIAL PRIMARY KEY,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  player_name VARCHAR(150) NOT NULL,
  student_id VARCHAR(50),
  jersey_number VARCHAR(10),
  position VARCHAR(50),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'released')),
  assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE team_members ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active';
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS released_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_student_assignment
  ON team_members(user_id) WHERE user_id IS NOT NULL AND status = 'active';

CREATE TABLE IF NOT EXISTS venues (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  court_name VARCHAR(100),
  location VARCHAR(150),
  supported_sports TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'maintenance')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_venue_court
  ON venues(LOWER(name), LOWER(COALESCE(court_name, '')));

CREATE TABLE IF NOT EXISTS matches (
  id SERIAL PRIMARY KEY,
  sport_id INTEGER NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
  round INTEGER NOT NULL DEFAULT 1,
  match_number INTEGER NOT NULL DEFAULT 1,
  team_a_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  team_b_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  next_match_id INTEGER REFERENCES matches(id) ON DELETE SET NULL,
  next_match_slot VARCHAR(1) CHECK (next_match_slot IN ('A', 'B')),
  scheduled_at TIMESTAMPTZ,
  venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL,
  venue VARCHAR(150),
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'ongoing', 'completed')),
  score_a INTEGER NOT NULL DEFAULT 0,
  score_b INTEGER NOT NULL DEFAULT 0,
  winner_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  stage VARCHAR(30) NOT NULL DEFAULT 'knockout' CHECK (stage IN ('group', 'knockout')),
  group_name VARCHAR(30),
  slot_a_label VARCHAR(40),
  slot_b_label VARCHAR(40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE matches ADD COLUMN IF NOT EXISTS venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS stage VARCHAR(30) NOT NULL DEFAULT 'knockout';
ALTER TABLE matches ADD COLUMN IF NOT EXISTS group_name VARCHAR(30);
ALTER TABLE matches ADD COLUMN IF NOT EXISTS slot_a_label VARCHAR(40);
ALTER TABLE matches ADD COLUMN IF NOT EXISTS slot_b_label VARCHAR(40);
ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_stage_check;
ALTER TABLE matches ADD CONSTRAINT matches_stage_check CHECK (stage IN ('group', 'knockout'));

CREATE TABLE IF NOT EXISTS announcements (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'general_news' CHECK (category IN ('general_news', 'schedule_update', 'result_recap', 'advisory')),
  content TEXT NOT NULL,
  sport_id INTEGER REFERENCES sports(id) ON DELETE SET NULL,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_announcements_pinned_created ON announcements(is_pinned DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS password_reset_otps (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email VARCHAR(150) NOT NULL,
  otp_hash VARCHAR(128) NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_otps_email_created
  ON password_reset_otps(LOWER(email), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_teams_sport_college ON teams(sport_id, college_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_team_per_college_sport
  ON teams(sport_id, college_id) WHERE status != 'rejected';
CREATE INDEX IF NOT EXISTS idx_matches_sport_status ON matches(sport_id, status);
CREATE INDEX IF NOT EXISTS idx_matches_scheduled_at ON matches(scheduled_at);

-- Sports Tryout Management System Tables

CREATE TABLE IF NOT EXISTS tryout_events (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  sport_id INTEGER NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL,
  venue VARCHAR(150),
  description TEXT,
  eligibility_requirements TEXT,
  instructions TEXT,
  application_open_at TIMESTAMPTZ,
  application_deadline TIMESTAMPTZ,
  tryout_date DATE,
  tryout_time VARCHAR(50),
  slots INTEGER NOT NULL DEFAULT 20 CHECK (slots >= 1),
  evaluation_criteria JSONB NOT NULL DEFAULT '["Physical Fitness","Technical Skills","Tactical Awareness","Teamwork","Discipline","Overall Performance"]'::jsonb,
  status VARCHAR(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'open', 'closed', 'ongoing', 'completed', 'cancelled')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tryout_applications (
  id SERIAL PRIMARY KEY,
  tryout_id INTEGER NOT NULL REFERENCES tryout_events(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved_for_tryout', 'rejected', 'withdrawn', 'attended', 'absent', 'selected', 'not_selected')),
  eligibility_notes TEXT,
  admin_authorized BOOLEAN NOT NULL DEFAULT FALSE,
  authorized_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decision_notes TEXT,
  decided_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tryout_id, student_id)
);

CREATE TABLE IF NOT EXISTS tryout_attendance (
  id SERIAL PRIMARY KEY,
  application_id INTEGER UNIQUE NOT NULL REFERENCES tryout_applications(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'excused')),
  remarks TEXT,
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tryout_evaluations (
  id SERIAL PRIMARY KEY,
  application_id INTEGER UNIQUE NOT NULL REFERENCES tryout_applications(id) ON DELETE CASCADE,
  evaluator_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sport_assignment_history (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  sport_id INTEGER REFERENCES sports(id) ON DELETE SET NULL,
  college_id INTEGER REFERENCES colleges(id) ON DELETE SET NULL,
  action VARCHAR(30) NOT NULL CHECK (action IN ('assigned', 'retained', 'released_transfer', 'released_admin', 'tryout_authorized')),
  reason TEXT,
  performed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(30) NOT NULL DEFAULT 'general' CHECK (type IN ('tryout', 'assignment', 'general')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tryout_events_college_status ON tryout_events(college_id, status);
CREATE INDEX IF NOT EXISTS idx_tryout_apps_tryout_status ON tryout_applications(tryout_id, status);
CREATE INDEX IF NOT EXISTS idx_tryout_apps_student ON tryout_applications(student_id);
CREATE INDEX IF NOT EXISTS idx_assignment_history_student ON sport_assignment_history(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS sport_medals (
  id SERIAL PRIMARY KEY,
  sport_id INTEGER NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  medal VARCHAR(10) NOT NULL CHECK (medal IN ('gold', 'silver', 'bronze')),
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  notes VARCHAR(200),
  awarded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (sport_id, college_id, medal)
);

CREATE INDEX IF NOT EXISTS idx_sport_medals_college ON sport_medals(college_id, medal);

CREATE TABLE IF NOT EXISTS palaro_highlights (
  id SERIAL PRIMARY KEY,
  image_url TEXT NOT NULL,
  alt_text VARCHAR(255) NOT NULL DEFAULT 'WMSU Palaro highlight photo',
  object_position VARCHAR(30) NOT NULL DEFAULT 'object-center' CHECK (object_position IN ('object-center', 'object-top', 'object-bottom')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_palaro_highlights_active_order ON palaro_highlights(is_active, sort_order, created_at);
