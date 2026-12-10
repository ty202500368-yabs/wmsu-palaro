import { Router } from 'express';
import { z } from 'zod';
import { pool, query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  computeEvaluationTotal,
  DEFAULT_EVALUATION_CRITERIA,
  getTryoutVisibilityScope,
  validateTryoutEligibility,
} from '../services/tryoutService.js';

const router = Router();

const tryoutSchema = z.object({
  title: z.string().trim().max(200).optional(),
  sport_id: z.number().int().positive(),
  college_id: z.number().int().positive().optional(),
  venue_id: z.number().int().positive().nullable().optional(),
  venue: z.string().max(150).nullable().optional(),
  description: z.string().nullable().optional(),
  eligibility_requirements: z.string().nullable().optional(),
  instructions: z.string().nullable().optional(),
  application_open_at: z.string().datetime().nullable().optional(),
  application_deadline: z.string().datetime().nullable().optional(),
  tryout_date: z.string().nullable().optional(),
  tryout_time: z.string().max(50).nullable().optional(),
  slots: z.number().int().min(1).default(20),
  evaluation_criteria: z.array(z.string().min(1)).min(1).optional(),
  status: z
    .enum(['draft', 'published', 'open', 'closed', 'ongoing', 'completed', 'cancelled'])
    .default('draft'),
});

async function resolveVenueLabel(venueId, fallbackVenue) {
  if (!venueId) return fallbackVenue?.trim() || null;
  const { rows } = await query('SELECT name, court_name FROM venues WHERE id = $1', [venueId]);
  if (!rows[0]) return fallbackVenue?.trim() || null;
  return rows[0].court_name ? `${rows[0].name} · ${rows[0].court_name}` : rows[0].name;
}

// List tryout events (role-aware)
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { sport_id, college_id, status, q } = req.query;
    const conditions = [];
    const params = [];

    let userCollegeId = req.user.college_id;
    if (req.user.role === 'student' || req.user.role === 'college_admin') {
      const { rows: userRows } = await query('SELECT college_id FROM users WHERE id = $1', [req.user.id]);
      userCollegeId = userRows[0]?.college_id ?? null;
    }

    const scope = getTryoutVisibilityScope({
      role: req.user.role,
      userCollegeId,
      requestedCollegeId: college_id,
    });
    if (scope.empty) {
      return res.json({ tryouts: [] });
    }

    if (scope.allowedStatuses) {
      conditions.push(`te.status IN (${scope.allowedStatuses.map((s) => `'${s}'`).join(', ')})`);
    }
    if (scope.collegeId) {
      params.push(scope.collegeId);
      conditions.push(`te.college_id = $${params.length}`);
    }

    if (sport_id) {
      params.push(Number(sport_id));
      conditions.push(`te.sport_id = $${params.length}`);
    }
    if (status && !scope.ignoreStatusFilter) {
      params.push(status);
      conditions.push(`te.status = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(te.title ILIKE $${params.length} OR s.name ILIKE $${params.length} OR c.code ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT te.*,
              s.name AS sport_name, s.category AS sport_category,
              c.code AS college_code, c.name AS college_name,
              COUNT(ta.id) FILTER (WHERE ta.status != 'withdrawn')::int AS applicants_count,
              COUNT(ta.id) FILTER (WHERE ta.status = 'selected')::int AS selected_count
       FROM tryout_events te
       JOIN sports s ON s.id = te.sport_id
       JOIN colleges c ON c.id = te.college_id
       LEFT JOIN tryout_applications ta ON ta.tryout_id = te.id
       ${whereClause}
       GROUP BY te.id, s.id, c.id
       ORDER BY te.tryout_date ASC NULLS LAST, te.created_at DESC`,
      params
    );

    res.json({ tryouts: rows });
  } catch (err) {
    next(err);
  }
});

// Create tryout event (College Admin for own college, or Super Admin)
router.post('/', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const data = tryoutSchema.parse(req.body);
    const collegeId =
      req.user.role === 'super_admin' && data.college_id ? data.college_id : req.user.college_id;
    if (!collegeId) return res.status(400).json({ error: 'college_id is required' });

    const [{ rows: sportRows }, { rows: collegeRows }] = await Promise.all([
      query('SELECT id, name, tryout_enabled FROM sports WHERE id = $1', [data.sport_id]),
      query('SELECT id, code FROM colleges WHERE id = $1', [collegeId]),
    ]);
    if (!sportRows[0]) return res.status(404).json({ error: 'Sport not found' });
    if (!collegeRows[0]) return res.status(404).json({ error: 'College not found' });
    if (!sportRows[0].tryout_enabled) {
      return res.status(400).json({
        error: `Tryouts are currently disabled for ${sportRows[0].name} by the Super Admin.`,
      });
    }

    const venueLabel = await resolveVenueLabel(data.venue_id, data.venue);
    const criteria = data.evaluation_criteria?.length ? data.evaluation_criteria : DEFAULT_EVALUATION_CRITERIA;
    const generatedTitle = `${collegeRows[0].code} ${sportRows[0].name} Tryouts`;
    const effectiveTitle = data.title?.trim() || generatedTitle;

    const { rows } = await query(
      `INSERT INTO tryout_events
         (title, sport_id, college_id, venue_id, venue, description, eligibility_requirements,
          instructions, application_open_at, application_deadline, tryout_date, tryout_time,
          slots, evaluation_criteria, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING *`,
      [
        effectiveTitle,
        data.sport_id,
        collegeId,
        data.venue_id || null,
        venueLabel,
        data.description || null,
        data.eligibility_requirements || null,
        data.instructions || null,
        data.application_open_at || null,
        data.application_deadline || null,
        data.tryout_date || null,
        data.tryout_time || null,
        data.slots,
        JSON.stringify(criteria),
        data.status,
        req.user.id,
      ]
    );
    res.status(201).json({ tryout: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Update tryout event
router.patch('/:id', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const data = tryoutSchema.partial().parse(req.body);
    const { rows: existing } = await query('SELECT * FROM tryout_events WHERE id = $1', [req.params.id]);
    if (!existing[0]) return res.status(404).json({ error: 'Tryout event not found' });

    if (req.user.role === 'college_admin' && existing[0].college_id !== req.user.college_id) {
      return res.status(403).json({ error: 'College admins can only manage tryouts in their own college' });
    }

    const effectiveSportId = data.sport_id || existing[0].sport_id;
    const { rows: sportRows } = await query('SELECT id, name, tryout_enabled FROM sports WHERE id = $1', [effectiveSportId]);
    if (!sportRows[0]) return res.status(404).json({ error: 'Sport not found' });
    if (!sportRows[0].tryout_enabled && ['published', 'open', 'ongoing'].includes(data.status || existing[0].status)) {
      return res.status(400).json({
        error: `Tryouts are currently disabled for ${sportRows[0].name} by the Super Admin.`,
      });
    }

    const effectiveCollegeId =
      req.user.role === 'super_admin' && data.college_id ? data.college_id : existing[0].college_id;

    const { rows: collegeRows } = await query('SELECT code FROM colleges WHERE id = $1', [effectiveCollegeId]);
    const generatedTitle = collegeRows[0]
      ? `${collegeRows[0].code} ${sportRows[0].name} Tryouts`
      : existing[0].title;
    const effectiveTitle =
      data.title !== undefined
        ? data.title.trim() || generatedTitle
        : data.sport_id || data.college_id
          ? generatedTitle
          : existing[0].title;

    const effectiveVenueId = data.venue_id !== undefined ? data.venue_id : existing[0].venue_id;
    const venueLabel = await resolveVenueLabel(
      effectiveVenueId,
      data.venue !== undefined ? data.venue : existing[0].venue
    );

    const { rows } = await query(
      `UPDATE tryout_events
       SET title = COALESCE($1, title),
           sport_id = COALESCE($2, sport_id),
           college_id = $3,
           venue_id = $4,
           venue = $5,
           description = COALESCE($6, description),
           eligibility_requirements = COALESCE($7, eligibility_requirements),
           instructions = COALESCE($8, instructions),
           application_open_at = COALESCE($9, application_open_at),
           application_deadline = COALESCE($10, application_deadline),
           tryout_date = COALESCE($11, tryout_date),
           tryout_time = COALESCE($12, tryout_time),
           slots = COALESCE($13, slots),
           evaluation_criteria = COALESCE($14, evaluation_criteria),
           status = COALESCE($15, status),
           updated_at = NOW()
       WHERE id = $16
       RETURNING *`,
      [
        effectiveTitle,
        data.sport_id,
        effectiveCollegeId,
        effectiveVenueId,
        venueLabel,
        data.description,
        data.eligibility_requirements,
        data.instructions,
        data.application_open_at,
        data.application_deadline,
        data.tryout_date,
        data.tryout_time,
        data.slots,
        data.evaluation_criteria ? JSON.stringify(data.evaluation_criteria) : null,
        data.status,
        req.params.id,
      ]
    );
    res.json({ tryout: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Delete tryout event (only if no non-withdrawn applications exist)
router.delete('/:id', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { rows: existing } = await query('SELECT * FROM tryout_events WHERE id = $1', [req.params.id]);
    if (!existing[0]) return res.status(404).json({ error: 'Tryout event not found' });

    if (req.user.role === 'college_admin' && existing[0].college_id !== req.user.college_id) {
      return res.status(403).json({ error: 'College admins can only delete tryouts in their own college' });
    }

    const { rows: apps } = await query(
      "SELECT COUNT(*)::int AS cnt FROM tryout_applications WHERE tryout_id = $1 AND status != 'withdrawn'",
      [req.params.id]
    );
    if (apps[0].cnt > 0) {
      return res.status(409).json({
        error: 'Cannot delete a tryout that already has applicants. Cancel or close it instead.',
      });
    }

    await query('DELETE FROM tryout_events WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Student: view own applications + official sport assignment + assignment history
router.get('/my/applications', authenticate, async (req, res, next) => {
  try {
    const { rows: applications } = await query(
      `SELECT ta.*,
              te.title AS tryout_title, te.tryout_date, te.tryout_time, te.venue,
              te.status AS tryout_status, te.evaluation_criteria,
              s.id AS sport_id, s.name AS sport_name,
              c.code AS college_code,
              att.status AS attendance_status, att.remarks AS attendance_remarks,
              ev.scores AS evaluation_scores, ev.total_score, ev.remarks AS evaluation_remarks
       FROM tryout_applications ta
       JOIN tryout_events te ON te.id = ta.tryout_id
       JOIN sports s ON s.id = te.sport_id
       JOIN colleges c ON c.id = te.college_id
       LEFT JOIN tryout_attendance att ON att.application_id = ta.id
       LEFT JOIN tryout_evaluations ev ON ev.application_id = ta.id
       WHERE ta.student_id = $1
       ORDER BY ta.created_at DESC`,
      [req.user.id]
    );

    const { rows: activeAssignmentRows } = await query(
      `SELECT tm.id AS member_id, tm.team_id, tm.jersey_number, tm.position, tm.created_at AS assigned_at,
              t.name AS team_name, s.id AS sport_id, s.name AS sport_name, c.code AS college_code
       FROM team_members tm
       JOIN teams t ON t.id = tm.team_id
       JOIN sports s ON s.id = t.sport_id
       JOIN colleges c ON c.id = t.college_id
       WHERE tm.user_id = $1 AND tm.status = 'active'
       LIMIT 1`,
      [req.user.id]
    );

    const { rows: history } = await query(
      `SELECT h.*, s.name AS sport_name, t.name AS team_name, c.code AS college_code
       FROM sport_assignment_history h
       LEFT JOIN sports s ON s.id = h.sport_id
       LEFT JOIN teams t ON t.id = h.team_id
       LEFT JOIN colleges c ON c.id = h.college_id
       WHERE h.student_id = $1
       ORDER BY h.created_at DESC`,
      [req.user.id]
    );

    res.json({
      applications,
      active_assignment: activeAssignmentRows[0] || null,
      history,
    });
  } catch (err) {
    next(err);
  }
});

// Student: apply for a tryout
router.post('/:id/apply', authenticate, authorize('student'), async (req, res, next) => {
  try {
    const { eligibility_notes } = z
      .object({ eligibility_notes: z.string().max(500).optional().nullable() })
      .parse(req.body || {});

    const { rows: tryoutRows } = await query('SELECT * FROM tryout_events WHERE id = $1', [req.params.id]);
    const tryout = tryoutRows[0];
    if (!tryout) return res.status(404).json({ error: 'Tryout event not found' });

    const { rows: studentRows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    const student = studentRows[0];

    const { rows: activeRows } = await query(
      `SELECT tm.id, t.sport_id, s.name AS sport_name
       FROM team_members tm
       JOIN teams t ON t.id = tm.team_id
       JOIN sports s ON s.id = t.sport_id
       WHERE tm.user_id = $1 AND tm.status = 'active'
       LIMIT 1`,
      [req.user.id]
    );

    const { rows: countRows } = await query(
      "SELECT COUNT(*)::int AS cnt FROM tryout_applications WHERE tryout_id = $1 AND status != 'withdrawn'",
      [tryout.id]
    );

    const check = validateTryoutEligibility({
      student,
      tryout,
      activeAssignment: activeRows[0] || null,
      currentApplicationsCount: countRows[0].cnt,
    });

    if (!check.eligible) {
      return res.status(400).json({ error: check.reason });
    }

    const { rows } = await query(
      `INSERT INTO tryout_applications (tryout_id, student_id, status, eligibility_notes)
       VALUES ($1, $2, 'pending', $3)
       RETURNING *`,
      [tryout.id, req.user.id, eligibility_notes?.trim() || null]
    );

    res.status(201).json({ application: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Student: withdraw own application
router.patch('/applications/:appId/withdraw', authenticate, authorize('student'), async (req, res, next) => {
  try {
    const { rows: existing } = await query('SELECT * FROM tryout_applications WHERE id = $1', [req.params.appId]);
    const app = existing[0];
    if (!app) return res.status(404).json({ error: 'Application not found' });
    if (app.student_id !== req.user.id) return res.status(403).json({ error: 'Not your application' });
    if (!['pending', 'approved_for_tryout'].includes(app.status)) {
      return res.status(400).json({ error: 'Cannot withdraw an application that has already been evaluated or decided' });
    }

    const { rows } = await query(
      "UPDATE tryout_applications SET status = 'withdrawn', updated_at = NOW() WHERE id = $1 RETURNING *",
      [app.id]
    );
    res.json({ application: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Admin: view applicants for a tryout (College Admin scoped to own college)
router.get('/:id/applicants', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { rows: tryoutRows } = await query('SELECT * FROM tryout_events WHERE id = $1', [req.params.id]);
    const tryout = tryoutRows[0];
    if (!tryout) return res.status(404).json({ error: 'Tryout event not found' });

    if (req.user.role === 'college_admin' && tryout.college_id !== req.user.college_id) {
      return res.status(403).json({ error: 'College admins can only view applicants for their own college' });
    }

    const { status, q } = req.query;
    const conditions = ['ta.tryout_id = $1'];
    const params = [req.params.id];

    if (status) {
      params.push(status);
      conditions.push(`ta.status = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(u.full_name ILIKE $${params.length} OR u.student_id ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }

    const { rows } = await query(
      `SELECT ta.*,
              u.full_name, u.student_id AS school_student_id, u.email,
              u.cor_url, u.cor_verified, u.requires_tryout_auth,
              att.status AS attendance_status, att.remarks AS attendance_remarks,
              ev.scores AS evaluation_scores, ev.total_score, ev.remarks AS evaluation_remarks,
              active_tm.team_id AS active_team_id,
              active_t.name AS active_team_name,
              active_s.id AS active_sport_id,
              active_s.name AS active_sport_name
       FROM tryout_applications ta
       JOIN users u ON u.id = ta.student_id
       LEFT JOIN tryout_attendance att ON att.application_id = ta.id
       LEFT JOIN tryout_evaluations ev ON ev.application_id = ta.id
       LEFT JOIN team_members active_tm ON active_tm.user_id = u.id AND active_tm.status = 'active'
       LEFT JOIN teams active_t ON active_t.id = active_tm.team_id
       LEFT JOIN sports active_s ON active_s.id = active_t.sport_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY ev.total_score DESC NULLS LAST, ta.created_at ASC`,
      params
    );

    res.json({ tryout, applicants: rows });
  } catch (err) {
    next(err);
  }
});

// Helper to verify college_admin owns the tryout application
async function loadManagedApplication(appId, user) {
  const { rows } = await query(
    `SELECT ta.*, te.college_id, te.sport_id, te.title AS tryout_title, s.name AS sport_name
     FROM tryout_applications ta
     JOIN tryout_events te ON te.id = ta.tryout_id
     JOIN sports s ON s.id = te.sport_id
     WHERE ta.id = $1`,
    [appId]
  );
  const app = rows[0];
  if (!app) {
    const err = new Error('Application not found');
    err.status = 404;
    throw err;
  }
  if (user.role === 'college_admin' && app.college_id !== user.college_id) {
    const err = new Error('College admins can only manage applicants in their own college');
    err.status = 403;
    throw err;
  }
  return app;
}

// Admin: approve/reject application for tryout
router.patch('/applications/:appId/status', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['approved_for_tryout', 'rejected']) }).parse(req.body);
    const app = await loadManagedApplication(req.params.appId, req.user);

    const { rows } = await query(
      'UPDATE tryout_applications SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status, app.id]
    );

    await query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, $2, $3, 'tryout')`,
      [
        app.student_id,
        status === 'approved_for_tryout' ? 'Tryout Application Approved' : 'Tryout Application Rejected',
        status === 'approved_for_tryout'
          ? `You are approved to attend the tryout for ${app.tryout_title} (${app.sport_name}).`
          : `Your tryout application for ${app.tryout_title} (${app.sport_name}) was not approved.`,
      ]
    );

    res.json({ application: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Admin: record tryout attendance
router.post('/applications/:appId/attendance', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { status, remarks } = z
      .object({
        status: z.enum(['present', 'absent', 'excused']),
        remarks: z.string().max(300).optional().nullable(),
      })
      .parse(req.body);

    const app = await loadManagedApplication(req.params.appId, req.user);

    await client.query('BEGIN');
    const { rows: attRows } = await client.query(
      `INSERT INTO tryout_attendance (application_id, status, remarks, recorded_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (application_id) DO UPDATE
       SET status = EXCLUDED.status, remarks = EXCLUDED.remarks, recorded_by = EXCLUDED.recorded_by, recorded_at = NOW()
       RETURNING *`,
      [app.id, status, remarks?.trim() || null, req.user.id]
    );

    const nextAppStatus = status === 'present' ? 'attended' : status === 'absent' ? 'absent' : app.status;
    await client.query(
      'UPDATE tryout_applications SET status = $1, updated_at = NOW() WHERE id = $2',
      [nextAppStatus, app.id]
    );
    await client.query('COMMIT');

    res.json({ attendance: attRows[0], application_status: nextAppStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// Admin: evaluate applicant with configurable criteria
router.post('/applications/:appId/evaluate', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { scores, remarks } = z
      .object({
        scores: z.record(z.string(), z.number().min(0).max(100)),
        remarks: z.string().max(1000).optional().nullable(),
      })
      .parse(req.body);

    const app = await loadManagedApplication(req.params.appId, req.user);
    const totalScore = computeEvaluationTotal(scores);

    const { rows } = await query(
      `INSERT INTO tryout_evaluations (application_id, evaluator_id, scores, total_score, remarks)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (application_id) DO UPDATE
       SET evaluator_id = EXCLUDED.evaluator_id,
           scores = EXCLUDED.scores,
           total_score = EXCLUDED.total_score,
           remarks = EXCLUDED.remarks,
           updated_at = NOW()
       RETURNING *`,
      [app.id, req.user.id, JSON.stringify(scores), totalScore, remarks?.trim() || null]
    );

    res.json({ evaluation: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Admin: final selection decision (selected | not_selected) + retain/release existing assignment
router.post('/applications/:appId/decision', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { status, decision_notes, existing_assignment_action } = z
      .object({
        status: z.enum(['selected', 'not_selected']),
        decision_notes: z.string().max(500).optional().nullable(),
        existing_assignment_action: z.enum(['retain', 'release']).optional(),
      })
      .parse(req.body);

    const app = await loadManagedApplication(req.params.appId, req.user);

    await client.query('BEGIN');
    const { rows: updated } = await client.query(
      `UPDATE tryout_applications
       SET status = $1, decision_notes = $2, decided_by = $3, decided_at = NOW(), updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [status, decision_notes?.trim() || null, req.user.id, app.id]
    );

    if (status === 'not_selected' && existing_assignment_action) {
      const { rows: activeRows } = await client.query(
        `SELECT tm.*, t.sport_id, t.college_id
         FROM team_members tm
         JOIN teams t ON t.id = tm.team_id
         WHERE tm.user_id = $1 AND tm.status = 'active'
         FOR UPDATE`,
        [app.student_id]
      );
      if (activeRows[0]) {
        const active = activeRows[0];
        if (existing_assignment_action === 'release') {
          await client.query(
            "UPDATE team_members SET status = 'released', released_at = NOW() WHERE id = $1",
            [active.id]
          );
          await client.query('UPDATE users SET requires_tryout_auth = TRUE WHERE id = $1', [app.student_id]);
          await client.query(
            `INSERT INTO sport_assignment_history (student_id, team_id, sport_id, college_id, action, reason, performed_by)
             VALUES ($1, $2, $3, $4, 'released_admin', $5, $6)`,
            [
              app.student_id,
              active.team_id,
              active.sport_id,
              active.college_id,
              decision_notes?.trim() || 'Released by College Admin after cross-sport tryout decision',
              req.user.id,
            ]
          );
        } else if (existing_assignment_action === 'retain') {
          await client.query(
            `INSERT INTO sport_assignment_history (student_id, team_id, sport_id, college_id, action, reason, performed_by)
             VALUES ($1, $2, $3, $4, 'retained', $5, $6)`,
            [
              app.student_id,
              active.team_id,
              active.sport_id,
              active.college_id,
              decision_notes?.trim() || 'Retained original sport assignment after tryout',
              req.user.id,
            ]
          );
        }
      }
    }

    await client.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, $2, $3, 'tryout')`,
      [
        app.student_id,
        status === 'selected' ? 'Congratulations! Selected in Tryout' : 'Tryout Selection Result',
        status === 'selected'
          ? `You have been selected in the tryout for ${app.tryout_title} (${app.sport_name}).`
          : `You were not selected in the tryout for ${app.tryout_title} (${app.sport_name}).`,
      ]
    );

    await client.query('COMMIT');
    res.json({ application: updated[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// Admin: officially assign a SELECTED student to the college's sport team lineup (transactional + locked)
router.post('/applications/:appId/assign-lineup', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { jersey_number, position } = z
      .object({
        jersey_number: z.string().max(10).optional().nullable(),
        position: z.string().max(50).optional().nullable(),
      })
      .parse(req.body || {});

    const app = await loadManagedApplication(req.params.appId, req.user);
    if (app.status !== 'selected') {
      return res.status(400).json({ error: 'Only selected applicants can be assigned to the official lineup' });
    }

    await client.query('BEGIN');

    // Lock the student row to serialize concurrent assignment attempts
    const { rows: studentRows } = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [app.student_id]);
    const student = studentRows[0];
    if (!student || student.college_id !== app.college_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Student does not belong to this college contingent' });
    }

    // Verify no active official sport assignment exists
    const { rows: activeRows } = await client.query(
      `SELECT tm.id, t.name AS team_name, s.name AS sport_name
       FROM team_members tm
       JOIN teams t ON t.id = tm.team_id
       JOIN sports s ON s.id = t.sport_id
       WHERE tm.user_id = $1 AND tm.status = 'active'
       FOR UPDATE`,
      [student.id]
    );
    if (activeRows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: `Student already has an active official assignment in ${activeRows[0].sport_name} (${activeRows[0].team_name}).`,
      });
    }

    // Find or create official team for (sport_id, college_id)
    let { rows: teamRows } = await client.query(
      "SELECT * FROM teams WHERE sport_id = $1 AND college_id = $2 AND status != 'rejected' LIMIT 1",
      [app.sport_id, app.college_id]
    );
    let team = teamRows[0];

    if (!team) {
      const { rows: colRows } = await client.query('SELECT code, moniker FROM colleges WHERE id = $1', [app.college_id]);
      const col = colRows[0];
      const defaultTeamName = `${col.code}${col.moniker ? ` ${col.moniker}` : ''} (${app.sport_name})`;
      const { rows: createdTeam } = await client.query(
        `INSERT INTO teams (name, sport_id, college_id, status, lineup_submitted)
         VALUES ($1, $2, $3, 'pending', FALSE)
         RETURNING *`,
        [defaultTeamName, app.sport_id, app.college_id]
      );
      team = createdTeam[0];
    }

    // Check max_players
    const { rows: sportRows } = await client.query('SELECT max_players FROM sports WHERE id = $1', [app.sport_id]);
    const { rows: memberCount } = await client.query(
      "SELECT COUNT(*)::int AS cnt FROM team_members WHERE team_id = $1 AND status = 'active'",
      [team.id]
    );
    if (memberCount[0].cnt >= sportRows[0].max_players) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `Official team roster is full (max ${sportRows[0].max_players} players).` });
    }

    const { rows: memberRows } = await client.query(
      `INSERT INTO team_members (team_id, user_id, player_name, student_id, jersey_number, position, status, assigned_by)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', $7)
       RETURNING *`,
      [
        team.id,
        student.id,
        student.full_name,
        student.student_id,
        jersey_number?.trim() || null,
        position?.trim() || null,
        req.user.id,
      ]
    );

    await client.query('UPDATE users SET requires_tryout_auth = FALSE WHERE id = $1', [student.id]);

    await client.query(
      `INSERT INTO sport_assignment_history (student_id, team_id, sport_id, college_id, action, reason, performed_by)
       VALUES ($1, $2, $3, $4, 'assigned', $5, $6)`,
      [student.id, team.id, app.sport_id, app.college_id, `Selected from tryout: ${app.tryout_title}`, req.user.id]
    );

    await client.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, 'Official Lineup Assignment', $2, 'assignment')`,
      [student.id, `You have been officially added to ${team.name} for ${app.sport_name}!`]
    );

    await client.query('COMMIT');
    res.status(201).json({ member: memberRows[0], team });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// Admin / Super Admin overview & audit trail
router.get('/admin/overview', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const isCollegeAdmin = req.user.role === 'college_admin';
    const params = isCollegeAdmin ? [req.user.college_id] : [];
    const collegeFilter = isCollegeAdmin ? 'WHERE c.id = $1' : '';
    const historyFilter = isCollegeAdmin ? 'WHERE h.college_id = $1' : '';

    const { rows: collegeStats } = await query(
      `SELECT c.id, c.code, c.name, c.moniker,
              COUNT(DISTINCT te.id)::int AS tryouts_count,
              COUNT(DISTINCT ta.id) FILTER (WHERE ta.status != 'withdrawn')::int AS applications_count,
              COUNT(DISTINCT ta.id) FILTER (WHERE ta.status = 'selected')::int AS selected_count,
              COUNT(DISTINCT tm.id) FILTER (WHERE tm.status = 'active')::int AS active_athletes_count
       FROM colleges c
       LEFT JOIN tryout_events te ON te.college_id = c.id
       LEFT JOIN tryout_applications ta ON ta.tryout_id = te.id
       LEFT JOIN teams t ON t.college_id = c.id
       LEFT JOIN team_members tm ON tm.team_id = t.id
       ${collegeFilter}
       GROUP BY c.id
       ORDER BY active_athletes_count DESC, tryouts_count DESC, c.code ASC`,
      params
    );

    const { rows: auditHistory } = await query(
      `SELECT h.*,
              u.full_name AS student_name, u.student_id AS school_student_id,
              p.full_name AS performed_by_name,
              s.name AS sport_name, t.name AS team_name, c.code AS college_code
       FROM sport_assignment_history h
       JOIN users u ON u.id = h.student_id
       LEFT JOIN users p ON p.id = h.performed_by
       LEFT JOIN sports s ON s.id = h.sport_id
       LEFT JOIN teams t ON t.id = h.team_id
       LEFT JOIN colleges c ON c.id = h.college_id
       ${historyFilter}
       ORDER BY h.created_at DESC
       LIMIT 50`,
      params
    );

    res.json({ college_stats: collegeStats, audit_history: auditHistory });
  } catch (err) {
    next(err);
  }
});

export default router;
