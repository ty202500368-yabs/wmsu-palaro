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

INSERT INTO palaro_highlights (image_url, alt_text, object_position, sort_order, is_active)
SELECT v.image_url, v.alt_text, v.object_position, v.sort_order, TRUE
FROM (
  VALUES
    ('/highlights/palaro-01.jpg', 'WMSU Palaro Sepak Takraw match action', 'object-center', 1),
    ('/highlights/palaro-02.jpg', 'WMSU students cheering from the grandstand bleachers', 'object-center', 2),
    ('/highlights/palaro-03.jpg', 'WMSU Palaro football match on the turf field', 'object-center', 3),
    ('/highlights/palaro-04.jpg', 'WMSU Palaro billiards player lining up a shot', 'object-center', 4),
    ('/highlights/palaro-05.jpg', 'WMSU Palaro women’s basketball court action', 'object-center', 5),
    ('/highlights/palaro-06.jpg', 'WMSU Palaro ultimate frisbee matchup on the field', 'object-center', 6),
    ('/highlights/palaro-07.jpg', 'WMSU Palaro men’s volleyball double block at the net', 'object-center', 7),
    ('/highlights/palaro-08.jpg', 'WMSU Palaro softball batter stepping up to the plate', 'object-top', 8),
    ('/highlights/palaro-09.jpg', 'WMSU college Palaro banners displayed along the campus overpass', 'object-center', 9)
) AS v(image_url, alt_text, object_position, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM palaro_highlights LIMIT 1);
