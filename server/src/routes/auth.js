import express, { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool, query } from '../config/db.js';
import { config } from '../config/env.js';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  buildProfileUpdateQuery,
  fullNameLettersSchema,
  middleInitialSchema,
  parseAdminPasswordReset,
  parsePasswordChange,
  parseProfileUpdate,
  personNamePartSchema,
  studentIdSchema,
  suffixSchema,
} from '../services/profileService.js';
import {
  AVATAR_ALLOWED_TYPES,
  AVATAR_MAX_BYTES,
  COR_ALLOWED_TYPES,
  COR_MAX_BYTES,
  deleteLocalUploadIfOwned,
  saveUploadedFile,
  validateUploadedBuffer,
} from '../services/uploadService.js';
import {
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  forgotPasswordSchema,
  generateNumericOtp,
  hashOtp,
  resetPasswordWithOtpSchema,
  verifyOtpHash,
  verifyResetOtpSchema,
} from '../services/otpService.js';
import { sendPasswordResetOtpEmail } from '../services/emailService.js';

const router = Router();

const USER_PROFILE_FIELDS = `
  u.id, u.student_id, u.full_name, u.email, u.role, u.status, u.college_id,
  u.cor_url, u.cor_uploaded_at, u.cor_verified, u.requires_tryout_auth,
  u.course_program, u.year_level, u.contact_number, u.emergency_contact, u.avatar_url,
  u.created_at,
  c.code AS college_code, c.name AS college_name, c.moniker AS college_moniker
`;

async function fetchUserProfileById(userId) {
  const { rows } = await query(
    `SELECT ${USER_PROFILE_FIELDS}
     FROM users u
     LEFT JOIN colleges c ON c.id = u.college_id
     WHERE u.id = $1`,
    [userId]
  );
  return rows[0] || null;
}

const registerSchema = z.object({
  student_id: studentIdSchema,
  first_name: personNamePartSchema('First name').optional(),
  last_name: personNamePartSchema('Last name').optional(),
  middle_initial: middleInitialSchema,
  suffix: suffixSchema,
  full_name: fullNameLettersSchema,
  email: z.string().email().max(150),
  password: z.string().min(6).max(100),
  college_id: z.number().int().positive(),
  accepted_terms: z.boolean().refine((v) => v === true, {
    message: 'You must accept the Terms and Agreement to register',
  }),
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
    const normalizedFullName =
      data.first_name && data.last_name
        ? [
            data.first_name.trim(),
            data.middle_initial ? `${data.middle_initial.toUpperCase()}.` : '',
            data.last_name.trim(),
            data.suffix || '',
          ]
            .filter(Boolean)
            .join(' ')
        : data.full_name.trim();

    const { rows } = await query(
      `INSERT INTO users (student_id, full_name, email, password_hash, role, status, college_id, terms_accepted_at)
       VALUES ($1, $2, $3, $4, 'student', 'pending', $5, NOW())
       RETURNING id, student_id, full_name, email, role, status, college_id, terms_accepted_at, created_at`,
      [data.student_id.trim(), normalizedFullName, data.email.toLowerCase().trim(), passwordHash, data.college_id]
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
      `SELECT u.password_hash, ${USER_PROFILE_FIELDS}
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

// Public: request a 6-digit password reset OTP sent to the user's registered email
router.post('/forgot-password', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const { rows: userRows } = await client.query(
      'SELECT id, full_name, email, status FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email]
    );
    const account = userRows[0];

    if (!account || account.status === 'rejected' || account.status === 'inactive') {
      return res.json({
        message: 'If an account with that email exists, a 6-digit verification code has been sent.',
      });
    }

    const { rows: recentRows } = await client.query(
      `SELECT id, created_at
       FROM password_reset_otps
       WHERE user_id = $1
         AND used_at IS NULL
         AND created_at > NOW() - ($2 * INTERVAL '1 second')
       ORDER BY created_at DESC
       LIMIT 1`,
      [account.id, OTP_RESEND_COOLDOWN_SECONDS]
    );
    if (recentRows[0]) {
      return res.status(429).json({
        error: `Please wait ${OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting another verification code.`,
      });
    }

    const otp = generateNumericOtp();
    const otpHash = hashOtp(account.id, otp, config.jwtSecret);

    await client.query('BEGIN');
    await client.query(
      'UPDATE password_reset_otps SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL',
      [account.id]
    );
    await client.query(
      `INSERT INTO password_reset_otps (user_id, email, otp_hash, max_attempts, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + ($5 * INTERVAL '1 minute'))`,
      [account.id, account.email, otpHash, OTP_MAX_ATTEMPTS, OTP_EXPIRY_MINUTES]
    );

    const delivery = await sendPasswordResetOtpEmail({
      to: account.email,
      fullName: account.full_name,
      otp,
      expiresMinutes: OTP_EXPIRY_MINUTES,
    });

    await client.query('COMMIT');
    res.json({
      message: 'If an account with that email exists, a 6-digit verification code has been sent.',
      ...(delivery.provider === 'dev_console' && !config.isProduction
        ? { dev_otp: otp, dev_mode: true }
        : {}),
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// Public: check whether a 6-digit reset OTP is valid before submitting new password
router.post('/verify-reset-otp', async (req, res, next) => {
  try {
    const { email, otp } = verifyResetOtpSchema.parse(req.body);
    const { rows: userRows } = await query(
      'SELECT id, status FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email]
    );
    const account = userRows[0];
    if (!account || account.status === 'rejected' || account.status === 'inactive') {
      return res.status(400).json({ error: 'Invalid or expired verification code.' });
    }

    const { rows: otpRows } = await query(
      `SELECT id, otp_hash, attempts, max_attempts, expires_at
       FROM password_reset_otps
       WHERE user_id = $1 AND used_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
      [account.id]
    );
    const otpRow = otpRows[0];
    if (!otpRow || new Date(otpRow.expires_at) <= new Date() || otpRow.attempts >= otpRow.max_attempts) {
      return res.status(400).json({ error: 'Invalid or expired verification code. Please request a new one.' });
    }

    const valid = verifyOtpHash(account.id, otp, otpRow.otp_hash, config.jwtSecret);
    if (!valid) {
      await query('UPDATE password_reset_otps SET attempts = attempts + 1 WHERE id = $1', [otpRow.id]);
      return res.status(400).json({ error: 'Invalid verification code.' });
    }

    res.json({ valid: true });
  } catch (err) {
    next(err);
  }
});

// Public: verify OTP and reset password atomically
router.post('/reset-password-otp', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { email, otp, new_password } = resetPasswordWithOtpSchema.parse(req.body);
    await client.query('BEGIN');

    const { rows: userRows } = await client.query(
      'SELECT id, status FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE',
      [email]
    );
    const account = userRows[0];
    if (!account || account.status === 'rejected' || account.status === 'inactive') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid or expired verification code.' });
    }

    const { rows: otpRows } = await client.query(
      `SELECT id, otp_hash, attempts, max_attempts, expires_at
       FROM password_reset_otps
       WHERE user_id = $1 AND used_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [account.id]
    );
    const otpRow = otpRows[0];
    if (!otpRow || new Date(otpRow.expires_at) <= new Date() || otpRow.attempts >= otpRow.max_attempts) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid or expired verification code. Please request a new one.' });
    }

    const valid = verifyOtpHash(account.id, otp, otpRow.otp_hash, config.jwtSecret);
    if (!valid) {
      await client.query('UPDATE password_reset_otps SET attempts = attempts + 1 WHERE id = $1', [otpRow.id]);
      await client.query('COMMIT');
      return res.status(400).json({ error: 'Invalid verification code.' });
    }

    const nextHash = await bcrypt.hash(new_password, 10);
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [nextHash, account.id]);
    await client.query('UPDATE password_reset_otps SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [
      account.id,
    ]);

    await client.query('COMMIT');
    res.json({ message: 'Password reset successful. You can now sign in with your new password.' });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await fetchUserProfileById(req.user.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ error: 'Account is not active' });
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// Student: update own editable profile fields (keeps student_id, email, college_id, role, status locked)
router.patch('/profile', authenticate, authorize('student'), async (req, res, next) => {
  try {
    const updates = parseProfileUpdate(req.body);
    const { text, values } = buildProfileUpdateQuery(updates, req.user.id);
    const { rows: updated } = await query(text, values);
    if (!updated[0]) {
      return res.status(404).json({ error: 'User not found' });
    }
    const user = await fetchUserProfileById(req.user.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// Student: change own password after verifying current password
router.patch('/password', authenticate, authorize('student'), async (req, res, next) => {
  try {
    const { current_password, new_password } = parsePasswordChange(req.body);
    const { rows } = await query('SELECT id, password_hash FROM users WHERE id = $1', [req.user.id]);
    const account = rows[0];
    if (!account) {
      return res.status(404).json({ error: 'User not found' });
    }

    const matches = await bcrypt.compare(current_password, account.password_hash);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const nextHash = await bcrypt.hash(new_password, 10);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [nextHash, req.user.id]);
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// Student: consolidated athlete summary (active assignment, teams, tryout applications, history)
router.get('/profile/summary', authenticate, authorize('student'), async (req, res, next) => {
  try {
    const [activeRes, teamsRes, appsRes, historyRes] = await Promise.all([
      query(
        `SELECT tm.id AS member_id, tm.team_id, tm.jersey_number, tm.position, tm.created_at AS assigned_at,
                t.name AS team_name, t.status AS team_status,
                s.id AS sport_id, s.name AS sport_name, s.category AS sport_category,
                c.code AS college_code, c.name AS college_name, c.moniker AS college_moniker
         FROM team_members tm
         JOIN teams t ON t.id = tm.team_id
         JOIN sports s ON s.id = t.sport_id
         JOIN colleges c ON c.id = t.college_id
         WHERE tm.user_id = $1 AND tm.status = 'active'
         LIMIT 1`,
        [req.user.id]
      ),
      query(
        `SELECT t.id, t.name, t.status, t.created_at,
                s.id AS sport_id, s.name AS sport_name, s.category AS sport_category,
                c.code AS college_code, c.name AS college_name,
                (t.captain_id = $1) AS is_captain,
                BOOL_OR(tm.id IS NOT NULL) AS is_member,
                MAX(tm.jersey_number) AS jersey_number,
                MAX(tm.position) AS position
         FROM teams t
         JOIN sports s ON s.id = t.sport_id
         JOIN colleges c ON c.id = t.college_id
         LEFT JOIN team_members tm ON tm.team_id = t.id AND tm.user_id = $1 AND tm.status = 'active'
         WHERE t.captain_id = $1 OR tm.id IS NOT NULL
         GROUP BY t.id, s.id, c.id
         ORDER BY t.created_at DESC`,
        [req.user.id]
      ),
      query(
        `SELECT ta.id, ta.tryout_id, ta.status, ta.decision_notes, ta.created_at, ta.updated_at,
                te.title AS tryout_title, te.tryout_date, te.tryout_time, te.venue, te.status AS tryout_status,
                s.id AS sport_id, s.name AS sport_name,
                c.code AS college_code,
                ev.total_score
         FROM tryout_applications ta
         JOIN tryout_events te ON te.id = ta.tryout_id
         JOIN sports s ON s.id = te.sport_id
         JOIN colleges c ON c.id = te.college_id
         LEFT JOIN tryout_evaluations ev ON ev.application_id = ta.id
         WHERE ta.student_id = $1
         ORDER BY ta.created_at DESC
         LIMIT 10`,
        [req.user.id]
      ),
      query(
        `SELECT h.id, h.action, h.reason, h.created_at,
                s.name AS sport_name, t.name AS team_name, c.code AS college_code
         FROM sport_assignment_history h
         LEFT JOIN sports s ON s.id = h.sport_id
         LEFT JOIN teams t ON t.id = h.team_id
         LEFT JOIN colleges c ON c.id = h.college_id
         WHERE h.student_id = $1
         ORDER BY h.created_at DESC
         LIMIT 10`,
        [req.user.id]
      ),
    ]);

    res.json({
      active_assignment: activeRes.rows[0] || null,
      teams: teamsRes.rows,
      tryout_applications: appsRes.rows,
      assignment_history: historyRes.rows,
    });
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

// College admin (own college students) & Super admin (any user): reset a forgotten password
router.patch('/users/:id/password', authenticate, authorize('college_admin', 'super_admin'), async (req, res, next) => {
  try {
    const { new_password } = parseAdminPasswordReset(req.body);
    const { rows: existing } = await query('SELECT id, full_name, role, college_id FROM users WHERE id = $1', [
      req.params.id,
    ]);
    const target = existing[0];
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (req.user.role === 'college_admin') {
      if (target.college_id !== req.user.college_id || target.role !== 'student') {
        return res.status(403).json({
          error: 'College admins can only reset passwords for student accounts in their own college',
        });
      }
    }

    const nextHash = await bcrypt.hash(new_password, 10);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [nextHash, target.id]);
    res.json({ message: `Password reset successfully for ${target.full_name}.` });
  } catch (err) {
    next(err);
  }
});

// Student: upload profile avatar image (PNG, JPEG, WebP up to 2 MB)
router.post(
  '/avatar',
  authenticate,
  authorize('student'),
  express.raw({ type: '*/*', limit: AVATAR_MAX_BYTES }),
  async (req, res, next) => {
    try {
      const { ext } = validateUploadedBuffer(
        req.body,
        req.headers['content-type'],
        AVATAR_ALLOWED_TYPES,
        AVATAR_MAX_BYTES
      );
      const { rows: existing } = await query('SELECT avatar_url FROM users WHERE id = $1', [req.user.id]);
      if (!existing[0]) {
        return res.status(404).json({ error: 'User not found' });
      }

      const avatarPath = await saveUploadedFile({
        category: 'avatars',
        userId: req.user.id,
        buffer: req.body,
        ext,
      });

      await query('UPDATE users SET avatar_url = $1 WHERE id = $2', [avatarPath, req.user.id]);
      await deleteLocalUploadIfOwned(existing[0].avatar_url);

      const user = await fetchUserProfileById(req.user.id);
      res.json({ user });
    } catch (err) {
      next(err);
    }
  }
);

// Student: remove own uploaded avatar image
router.delete('/avatar', authenticate, authorize('student'), async (req, res, next) => {
  try {
    const { rows: existing } = await query('SELECT avatar_url FROM users WHERE id = $1', [req.user.id]);
    if (!existing[0]) {
      return res.status(404).json({ error: 'User not found' });
    }

    await query('UPDATE users SET avatar_url = NULL WHERE id = $1', [req.user.id]);
    await deleteLocalUploadIfOwned(existing[0].avatar_url);

    const user = await fetchUserProfileById(req.user.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// Student: upload COR (Certificate of Registration) file (PDF, PNG, JPEG, WebP up to 5 MB)
router.post(
  '/cor',
  authenticate,
  authorize('student'),
  express.raw({ type: '*/*', limit: COR_MAX_BYTES }),
  async (req, res, next) => {
    try {
      const { ext } = validateUploadedBuffer(
        req.body,
        req.headers['content-type'],
        COR_ALLOWED_TYPES,
        COR_MAX_BYTES
      );
      const { rows: existing } = await query('SELECT cor_url FROM users WHERE id = $1', [req.user.id]);
      if (!existing[0]) {
        return res.status(404).json({ error: 'User not found' });
      }

      const corPath = await saveUploadedFile({
        category: 'cor',
        userId: req.user.id,
        buffer: req.body,
        ext,
      });

      const { rows } = await query(
        `UPDATE users
         SET cor_url = $1, cor_uploaded_at = NOW(), cor_verified = FALSE
         WHERE id = $2
         RETURNING id, cor_url, cor_uploaded_at, cor_verified`,
        [corPath, req.user.id]
      );
      await deleteLocalUploadIfOwned(existing[0].cor_url);

      res.json({ cor: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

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
