import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

const createTeamSchema = z.object({
  name: z.string().min(2).max(150),
  sport_id: z.number().int().positive(),
  college_id: z.number().int().positive().optional(),
  members: z
    .array(
      z.object({
        player_name: z.string().min(2).max(150),
        student_id: z.string().max(50).optional().nullable(),
        jersey_number: z.string().max(10).optional().nullable(),
        position: z.string().max(50).optional().nullable(),
      })
    )
    .optional(),
});

const memberSchema = z.object({
  user_id: z.number().int().positive().optional().nullable(),
  player_name: z.string().min(2).max(150),
  student_id: z.string().max(50).optional().nullable(),
  jersey_number: z.string().max(10).optional().nullable(),
  position: z.string().max(50).optional().nullable(),
});

router.get('/', async (req, res, next) => {
  try {
    const { sport_id, college_id, status, q, captain_id } = req.query;
    const conditions = [];
    const params = [];

    if (sport_id) {
      params.push(Number(sport_id));
      conditions.push(`t.sport_id = $${params.length}`);
    }
    if (college_id) {
      params.push(Number(college_id));
      conditions.push(`t.college_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }
    if (captain_id) {
      params.push(Number(captain_id));
      conditions.push(`t.captain_id = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(t.name ILIKE $${params.length} OR c.code ILIKE $${params.length} OR s.name ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT t.*,
              s.name AS sport_name, s.category AS sport_category, s.status AS sport_status,
              s.min_players, s.max_players,
              c.code AS college_code, c.name AS college_name, c.moniker AS college_moniker,
              u.full_name AS captain_name,
              COUNT(tm.id)::int AS member_count
       FROM teams t
       JOIN sports s ON s.id = t.sport_id
       JOIN colleges c ON c.id = t.college_id
       LEFT JOIN users u ON u.id = t.captain_id
       LEFT JOIN team_members tm ON tm.team_id = t.id AND tm.status = 'active'
       ${whereClause}
       GROUP BY t.id, s.id, c.id, u.id
       ORDER BY t.created_at DESC`,
      params
    );

    res.json({ teams: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { rows: teamRows } = await query(
      `SELECT t.*, s.name AS sport_name, s.status AS sport_status, s.max_players, s.min_players,
              c.code AS college_code, c.name AS college_name, c.moniker AS college_moniker,
              u.full_name AS captain_name
       FROM teams t
       JOIN sports s ON s.id = t.sport_id
       JOIN colleges c ON c.id = t.college_id
       LEFT JOIN users u ON u.id = t.captain_id
       WHERE t.id = $1`,
      [req.params.id]
    );
    if (!teamRows[0]) return res.status(404).json({ error: 'Team not found' });

    const { rows: members } = await query(
      "SELECT * FROM team_members WHERE team_id = $1 AND status = 'active' ORDER BY id ASC",
      [req.params.id]
    );

    res.json({ team: teamRows[0], members });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const data = createTeamSchema.parse(req.body);
    const collegeId =
      req.user.role === 'super_admin' && data.college_id ? data.college_id : req.user.college_id;

    if (!collegeId) {
      return res.status(400).json({ error: 'A college_id is required to register a team' });
    }

    const { rows: sportRows } = await query(
      'SELECT id, max_players, registration_open FROM sports WHERE id = $1',
      [data.sport_id]
    );
    if (!sportRows[0]) return res.status(404).json({ error: 'Sport not found' });
    if (!sportRows[0].registration_open) {
      return res.status(400).json({ error: 'Registration is currently closed for this sport' });
    }

    const { rows: existingCollegeTeam } = await query(
      "SELECT id FROM teams WHERE sport_id = $1 AND college_id = $2 AND status != 'rejected' LIMIT 1",
      [data.sport_id, collegeId]
    );
    if (existingCollegeTeam.length > 0) {
      return res.status(409).json({
        error: 'Only 1 official team per college is allowed for this sport.',
      });
    }

    if (data.members && data.members.length > sportRows[0].max_players) {
      return res.status(400).json({ error: `Roster exceeds max_players (${sportRows[0].max_players})` });
    }

    const initialStatus = req.user.role === 'super_admin' ? 'approved' : 'pending';
    const { rows: teamRows } = await query(
      `INSERT INTO teams (name, sport_id, college_id, captain_id, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [data.name.trim(), data.sport_id, collegeId, req.user.id, initialStatus]
    );

    const team = teamRows[0];
    if (data.members?.length) {
      for (const m of data.members) {
        await query(
          `INSERT INTO team_members (team_id, player_name, student_id, jersey_number, position)
           VALUES ($1, $2, $3, $4, $5)`,
          [team.id, m.player_name.trim(), m.student_id || null, m.jersey_number || null, m.position || null]
        );
      }
    }

    res.status(201).json({ team });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['pending', 'approved', 'rejected']) }).parse(req.body);
    const { rows: existing } = await query(
      `SELECT t.*, s.min_players
       FROM teams t
       JOIN sports s ON s.id = t.sport_id
       WHERE t.id = $1`,
      [req.params.id]
    );
    if (!existing[0]) return res.status(404).json({ error: 'Team not found' });

    if (status === 'approved') {
      const { rows: countRows } = await query(
        "SELECT COUNT(*)::int AS cnt FROM team_members WHERE team_id = $1 AND status = 'active'",
        [req.params.id]
      );
      if (countRows[0].cnt < existing[0].min_players) {
        return res.status(400).json({
          error: `Team needs at least ${existing[0].min_players} players before approval (currently ${countRows[0].cnt}).`,
        });
      }
    }

    const { rows } = await query('UPDATE teams SET status = $1 WHERE id = $2 RETURNING *', [status, req.params.id]);
    res.json({ team: rows[0] });
  } catch (err) {
    next(err);
  }
});

// College Admin: finalize and submit official team lineup to Super Admin
router.post('/:id/submit-lineup', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { rows: existing } = await query(
      `SELECT t.*, s.min_players, s.name AS sport_name, c.code AS college_code
       FROM teams t
       JOIN sports s ON s.id = t.sport_id
       JOIN colleges c ON c.id = t.college_id
       WHERE t.id = $1`,
      [req.params.id]
    );
    const team = existing[0];
    if (!team) return res.status(404).json({ error: 'Team not found' });

    if (req.user.role === 'college_admin' && team.college_id !== req.user.college_id) {
      return res.status(403).json({ error: 'College admins can only submit lineups for their own college' });
    }

    const { rows: countRows } = await query(
      "SELECT COUNT(*)::int AS cnt FROM team_members WHERE team_id = $1 AND status = 'active'",
      [team.id]
    );
    if (countRows[0].cnt < team.min_players) {
      return res.status(400).json({
        error: `Lineup needs at least ${team.min_players} active players before submitting to Super Admin (currently ${countRows[0].cnt}).`,
      });
    }

    const { rows } = await query(
      `UPDATE teams
       SET lineup_submitted = TRUE, submitted_at = NOW(), status = 'pending'
       WHERE id = $1
       RETURNING *`,
      [team.id]
    );

    res.json({ team: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/members', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const data = memberSchema.parse(req.body);
    const { rows: teamRows } = await query(
      `SELECT t.*, s.max_players, s.status AS sport_status
       FROM teams t
       JOIN sports s ON s.id = t.sport_id
       WHERE t.id = $1`,
      [req.params.id]
    );
    const team = teamRows[0];
    if (!team) return res.status(404).json({ error: 'Team not found' });

    if (req.user.role === 'college_admin' && req.user.college_id !== team.college_id) {
      return res.status(403).json({ error: 'College admins can only edit rosters in their own college' });
    }

    if (req.user.role === 'college_admin' && team.status === 'approved') {
      return res.status(403).json({ error: 'Approved lineups are locked. Contact Super Admin to make changes.' });
    }

    const { rows: countRows } = await query(
      "SELECT COUNT(*)::int AS cnt FROM team_members WHERE team_id = $1 AND status = 'active'",
      [team.id]
    );
    if (countRows[0].cnt >= team.max_players) {
      return res.status(400).json({ error: `Roster is full (max ${team.max_players} players)` });
    }

    let resolvedUserId = data.user_id || null;
    let resolvedName = data.player_name.trim();
    let resolvedStudentId = data.student_id?.trim() || null;

    if (resolvedUserId) {
      const { rows: studentRows } = await query(
        "SELECT id, full_name, student_id, college_id, status FROM users WHERE id = $1 AND role = 'student'",
        [resolvedUserId]
      );
      const student = studentRows[0];
      if (!student) {
        return res.status(404).json({ error: 'Selected student account not found' });
      }
      if (student.college_id !== team.college_id) {
        return res.status(403).json({ error: 'Selected student belongs to a different college' });
      }
      const { rows: activeRows } = await query(
        `SELECT t.name AS team_name, s.name AS sport_name
         FROM team_members tm
         JOIN teams t ON t.id = tm.team_id
         JOIN sports s ON s.id = t.sport_id
         WHERE tm.user_id = $1 AND tm.status = 'active'
         LIMIT 1`,
        [student.id]
      );
      if (activeRows[0]) {
        return res.status(409).json({
          error: `${student.full_name} is already assigned to ${activeRows[0].sport_name} (${activeRows[0].team_name}).`,
        });
      }
      resolvedName = student.full_name;
      resolvedStudentId = student.student_id;
    }

    const { rows } = await query(
      `INSERT INTO team_members (team_id, user_id, player_name, student_id, jersey_number, position, assigned_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        team.id,
        resolvedUserId,
        resolvedName,
        resolvedStudentId,
        data.jersey_number?.trim() || null,
        data.position?.trim() || null,
        req.user.id,
      ]
    );
    res.status(201).json({ member: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/members/:memberId', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { rows: teamRows } = await query(
      `SELECT t.*, s.status AS sport_status
       FROM teams t
       JOIN sports s ON s.id = t.sport_id
       WHERE t.id = $1`,
      [req.params.id]
    );
    const team = teamRows[0];
    if (!team) return res.status(404).json({ error: 'Team not found' });

    if (req.user.role === 'college_admin' && req.user.college_id !== team.college_id) {
      return res.status(403).json({ error: 'College admins can only edit rosters in their own college' });
    }

    if (req.user.role === 'college_admin' && team.status === 'approved') {
      return res.status(403).json({ error: 'Approved lineups are locked. Contact Super Admin to make changes.' });
    }

    const { rowCount } = await query('DELETE FROM team_members WHERE id = $1 AND team_id = $2', [
      req.params.memberId,
      req.params.id,
    ]);
    if (rowCount === 0) return res.status(404).json({ error: 'Member not found' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
