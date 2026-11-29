import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool, query } from '../config/db.js';
import { config } from '../config/env.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  student_id: z.string().min(3).max(50),
  full_name: z.string().min(2).max(150),
  email: z.string().email().max(150),
  password: z.string().min(6).max(100),
  college_id: z.number().int().positive(),
});

const loginSchema = z
  .object({
    identifier: z.string().min(1).optional(),
    email: z.string().min(1).optional(),
    password: z.string().min(1),
  })
  .refine((d) => Boolean(d.identifier || d.email), {
    message: 'Email or Student ID is required',
  });

const createUserSchema = z.object({
  student_id: z.string().min(2).max(50),
  full_name: z.string().min(2).max(150),
  email: z.string().email().max(150),
  password: z.string().min(6).max(100),
  role: z.enum(['student', 'college_admin', 'super_admin']),
  college_id: z.number().int().positive().nullable().optional(),
});

function signUserToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      college_id: user.college_id,
    },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
}

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(data.password, 10);

    const { rows } = await query(
      `INSERT INTO users (student_id, full_name, email, password_hash, role, status, college_id)
       VALUES ($1, $2, $3, $4, 'student', 'pending', $5)
       RETURNING id, student_id, full_name, email, role, status, college_id, created_at`,
      [data.student_id.trim(), data.full_name.trim(), data.email.toLowerCase().trim(), passwordHash, data.college_id]
    );

    res.status(201).json({
      message: 'Registration submitted. Please wait for your College Admin or Super Admin to approve your account.',
      user: rows[0],
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const identifier = (data.identifier || data.email).trim();

    const { rows } = await query(
      `SELECT u.id, u.student_id, u.full_name, u.email, u.password_hash, u.role, u.status, u.college_id,
              c.code AS college_code, c.name AS college_name
       FROM users u
       LEFT JOIN colleges c ON c.id = u.college_id
       WHERE LOWER(u.email) = LOWER($1) OR u.student_id = $1`,
      [identifier]
    );

    const user = rows[0];
    if (!user || !(await bcrypt.compare(data.password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (user.status === 'pending') {
      return res.status(403).json({ error: 'Your account is pending approval by your College Admin or Super Admin.' });
    }
    if (user.status === 'rejected') {
      return res.status(403).json({ error: 'Your registration was rejected. Contact your College Admin.' });
    }
    if (user.status === 'inactive') {
      return res.status(403).json({ error: 'Your account has been deactivated. Contact the Super Admin.' });
    }

    const { password_hash: _, ...safeUser } = user;
    const token = signUserToken(safeUser);
    res.json({ token, user: safeUser });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.student_id, u.full_name, u.email, u.role, u.status, u.college_id,
              u.cor_url, u.cor_uploaded_at, u.cor_verified, u.requires_tryout_auth,
              c.code AS college_code, c.name AS college_name
       FROM users u
       LEFT JOIN colleges c ON c.id = u.college_id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (!rows[0]) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (rows[0].status !== 'active') {
      return res.status(403).json({ error: 'Account is not active' });
    }
    res.json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Super admin & College admin: list users (college_admin scoped to own college)
router.get('/users', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.user.role === 'college_admin') {
      params.push(req.user.college_id);
      conditions.push(`u.college_id = $${params.length}`);
    } else if (req.query.college_id) {
      params.push(Number(req.query.college_id));
      conditions.push(`u.college_id = $${params.length}`);
    }

    if (req.query.status) {
      params.push(req.query.status);
      conditions.push(`u.status = $${params.length}`);
    }
    if (req.query.role) {
      params.push(req.query.role);
      conditions.push(`u.role = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT u.id, u.student_id, u.full_name, u.email, u.role, u.status, u.college_id,
              u.cor_url, u.cor_verified, u.requires_tryout_auth,
              c.code AS college_code, u.created_at
       FROM users u
       LEFT JOIN colleges c ON c.id = u.college_id
       ${whereClause}
       ORDER BY
         CASE u.status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END,
         u.created_at DESC`,
      params
    );
    res.json({ users: rows });
  } catch (err) {
    next(err);
  }
});

// Super admin: create College Admin / Student / Super Admin directly (active)
router.post('/users', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = createUserSchema.parse(req.body);
    if (data.role === 'college_admin' && !data.college_id) {
      return res.status(400).json({ error: 'college_id is required for a College Admin account' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const { rows } = await query(
      `INSERT INTO users (student_id, full_name, email, password_hash, role, status, college_id)
       VALUES ($1, $2, $3, $4, $5, 'active', $6)
       RETURNING id, student_id, full_name, email, role, status, college_id, created_at`,
      [
        data.student_id.trim(),
        data.full_name.trim(),
        data.email.toLowerCase().trim(),
        passwordHash,
        data.role,
        data.college_id ?? null,
      ]
    );
    res.status(201).json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
});

// College admin (own college students) & Super admin (any user): update account status
router.patch('/users/:id/status', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['pending', 'active', 'rejected', 'inactive']) }).parse(req.body);
    const { rows: existing } = await query('SELECT id, role, college_id FROM users WHERE id = $1', [req.params.id]);
    const target = existing[0];
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (target.id === req.user.id && status !== 'active') {
      return res.status(400).json({ error: 'You cannot deactivate your own account' });
    }

    if (req.user.role === 'college_admin') {
      if (target.college_id !== req.user.college_id || target.role !== 'student') {
        return res.status(403).json({ error: 'College admins can only manage student accounts in their own college' });
      }
    }

    const { rows } = await query(
      `UPDATE users SET status = $1 WHERE id = $2
       RETURNING id, student_id, full_name, email, role, status, college_id`,
      [status, req.params.id]
    );
    res.json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
});

const roleUpdateSchema = z.object({
  role: z.enum(['student', 'college_admin', 'super_admin']),
  college_id: z.number().int().positive().nullable().optional(),
});

router.patch('/users/:id/role', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = roleUpdateSchema.parse(req.body);
    const { rows } = await query(
      `UPDATE users
       SET role = $1, college_id = COALESCE($2, college_id)
       WHERE id = $3
       RETURNING id, student_id, full_name, email, role, status, college_id`,
      [data.role, data.college_id === undefined ? null : data.college_id, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Student: upload/update COR (Certificate of Registration) URL or reference
router.post('/cor', authenticate, authorize('student'), async (req, res, next) => {
  try {
    const { cor_url } = z.object({ cor_url: z.string().min(3).max(500) }).parse(req.body);
    const { rows } = await query(
      `UPDATE users
       SET cor_url = $1, cor_uploaded_at = NOW(), cor_verified = FALSE
       WHERE id = $2
       RETURNING id, cor_url, cor_uploaded_at, cor_verified`,
      [cor_url.trim(), req.user.id]
    );
    res.json({ cor: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Admin: verify student COR
router.patch('/users/:id/cor-verify', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { cor_verified } = z.object({ cor_verified: z.boolean() }).parse(req.body);
    const { rows: existing } = await query('SELECT id, college_id FROM users WHERE id = $1', [req.params.id]);
    if (!existing[0]) return res.status(404).json({ error: 'User not found' });
    if (req.user.role === 'college_admin' && existing[0].college_id !== req.user.college_id) {
      return res.status(403).json({ error: 'College admins can only verify students in their own college' });
    }
    const { rows } = await query(
      'UPDATE users SET cor_verified = $1 WHERE id = $2 RETURNING id, cor_verified',
      [cor_verified, req.params.id]
    );
    res.json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Admin: transfer student to another college (releases active sport assignment & requires new tryout auth)
router.patch('/users/:id/transfer-college', authenticate, authorize('super_admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { college_id, reason } = z
      .object({
        college_id: z.number().int().positive(),
        reason: z.string().max(300).optional(),
      })
      .parse(req.body);

    await client.query('BEGIN');
    const { rows: userRows } = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [req.params.id]);
    const student = userRows[0];
    if (!student) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'User not found' });
    }

    const { rows: activeRows } = await client.query(
      `SELECT tm.*, t.sport_id, t.college_id
       FROM team_members tm
       JOIN teams t ON t.id = tm.team_id
       WHERE tm.user_id = $1 AND tm.status = 'active'
       FOR UPDATE`,
      [student.id]
    );

    let releasedAssignment = null;
    if (activeRows[0]) {
      const active = activeRows[0];
      await client.query("UPDATE team_members SET status = 'released', released_at = NOW() WHERE id = $1", [active.id]);
      await client.query(
        `INSERT INTO sport_assignment_history (student_id, team_id, sport_id, college_id, action, reason, performed_by)
         VALUES ($1, $2, $3, $4, 'released_transfer', $5, $6)`,
        [student.id, active.team_id, active.sport_id, active.college_id, reason || 'College transfer', req.user.id]
      );
      releasedAssignment = active.id;
    }

    const { rows: updated } = await client.query(
      `UPDATE users
       SET college_id = $1, requires_tryout_auth = $2
       WHERE id = $3
       RETURNING id, full_name, college_id, requires_tryout_auth`,
      [college_id, Boolean(releasedAssignment) || student.requires_tryout_auth, student.id]
    );

    await client.query('COMMIT');
    res.json({ user: updated[0], released_assignment_id: releasedAssignment });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// College Admin / Super Admin: authorize a released student to apply for another sport tryout
router.patch('/users/:id/tryout-auth', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { authorized, reason } = z
      .object({ authorized: z.boolean(), reason: z.string().max(300).optional() })
      .parse(req.body);

    const { rows: existing } = await query('SELECT id, college_id FROM users WHERE id = $1', [req.params.id]);
    if (!existing[0]) return res.status(404).json({ error: 'User not found' });
    if (req.user.role === 'college_admin' && existing[0].college_id !== req.user.college_id) {
      return res.status(403).json({ error: 'College admins can only authorize students in their own college' });
    }

    const { rows } = await query(
      'UPDATE users SET requires_tryout_auth = $1 WHERE id = $2 RETURNING id, requires_tryout_auth',
      [!authorized, req.params.id]
    );

    if (authorized) {
      await query(
        `INSERT INTO sport_assignment_history (student_id, college_id, action, reason, performed_by)
         VALUES ($1, $2, 'tryout_authorized', $3, $4)`,
        [req.params.id, existing[0].college_id, reason || 'Authorized by admin to apply for new sport tryout', req.user.id]
      );
    }

    res.json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
});

// User notifications
router.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30',
      [req.user.id]
    );
    res.json({ notifications: rows });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', authenticate, async (req, res, next) => {
  try {
    await query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    res.json({ read: true });
  } catch (err) {
    next(err);
  }
});

export default router;
