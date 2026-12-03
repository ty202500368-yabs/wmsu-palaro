-- Seed WMSU Colleges (17 Colleges + 1 External Studies Unit) and Sample Sports

INSERT INTO colleges (code, name, moniker) VALUES
  ('CoE', 'College of Engineering', 'Hawks'),
  ('CN', 'College of Nursing', 'Mavens'),
  ('CLA', 'College of Liberal Arts', 'Warriors'),
  ('CTE', 'College of Teacher Education', 'Dolphins'),
  ('CHE', 'College of Home Economics', 'Connoisseurs'),
  ('CPESS', 'College of Physical Education, Sports and Science', 'Kinetix'),
  ('CSM', 'College of Science and Mathematics', 'Wizards'),
  ('CCS', 'College of Computing Studies', 'Pythons'),
  ('CCJE', 'College of Criminal Justice Education', 'Scorpions'),
  ('CArch', 'College of Architecture', 'Titans'),
  ('CMed', 'College of Medicine', NULL),
  ('CSWCD', 'College of Social Work and Community Development', 'Catalyst'),
  ('CAIS', 'College of Asian and Islamic Studies', 'Knights'),
  ('CFES', 'College of Forestry and Environmental Studies', 'Trekkers'),
  ('CAgri', 'College of Agriculture', 'Carabao'),
  ('CLaw', 'College of Law', 'Wolves'),
  ('CPADS', 'College of Public Administration and Development Studies', 'Sentinels'),
  ('ESU', 'External Studies Unit', 'Tamaraw')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, moniker = EXCLUDED.moniker;

INSERT INTO sports (name, category, format, min_players, max_players, status)
SELECT * FROM (VALUES
  ('Basketball Men', 'Ball Games', 'single_elimination', 5, 15, 'upcoming'),
  ('Basketball Women', 'Ball Games', 'single_elimination', 5, 15, 'upcoming'),
  ('Volleyball Men', 'Ball Games', 'round_robin', 6, 14, 'upcoming'),
  ('Volleyball Women', 'Ball Games', 'round_robin', 6, 14, 'upcoming'),
  ('Football Men', 'Field Sports', 'single_elimination', 11, 22, 'upcoming'),
  ('Badminton Singles', 'Racket Sports', 'single_elimination', 1, 2, 'upcoming'),
  ('Chess', 'Board Games', 'round_robin', 1, 4, 'upcoming')
) AS v(name, category, format, min_players, max_players, status)
WHERE NOT EXISTS (SELECT 1 FROM sports LIMIT 1);

INSERT INTO venues (name, court_name, location, supported_sports, status)
SELECT * FROM (VALUES
  ('WMSU Gymnasium', 'Main Court', 'Main Campus', 'Basketball, Volleyball, Badminton', 'active'),
  ('WMSU Covered Court', 'Court A', 'Main Campus', 'Basketball, Volleyball, Sepak Takraw', 'active'),
  ('WMSU Covered Court', 'Court B', 'Main Campus', 'Volleyball, Badminton, Table Tennis', 'active'),
  ('WMSU Track & Field Oval', 'Main Field', 'Main Campus', 'Football, Athletics', 'active'),
  ('WMSU Swimming Pool', 'Main Pool', 'Main Campus', 'Swimming', 'active'),
  ('CTE Social Hall', 'Main Hall', 'CTE Building', 'Chess, Darts', 'active'),
  ('CCS AVR', 'Room 1', 'CCS Building', 'Esports, Chess', 'active')
) AS v(name, court_name, location, supported_sports, status)
WHERE NOT EXISTS (SELECT 1 FROM venues LIMIT 1);

INSERT INTO announcements (title, category, content, is_pinned)
SELECT * FROM (VALUES
  (
    'Welcome to WMSU Palaro 2026!',
    'general_news',
    'Welcome Crimson athletes and supporters! All 17 colleges and the External Studies Unit are gearing up for this year''s WMSU Palaro. Check this feed regularly for schedule advisories, venue updates, and match recaps.',
    TRUE
  ),
  (
    'Team Registration & Roster Guidelines',
    'advisory',
    'Each college may register one (1) official team per sport. Captains must complete their roster up to the minimum player requirement before College Department Admin or Super Admin approval. Once approved, rosters are locked.',
    FALSE
  )
) AS v(title, category, content, is_pinned)
WHERE NOT EXISTS (SELECT 1 FROM announcements LIMIT 1);
