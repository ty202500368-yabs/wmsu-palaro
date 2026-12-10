import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

const sportSchema = z.object({
  name: z.string().min(2).max(150),
  category: z.string().min(2).max(100),
  format: z.enum(['single_elimination', 'double_elimination', 'round_robin', 'group_stage']).default('single_elimination'),
  min_players: z.number().int().min(1).default(1),
  max_players: z.number().int().min(1).default(15),
  status: z.enum(['upcoming', 'ongoing', 'completed']).default('upcoming'),
  registration_open: z.boolean().default(true),
  tryout_enabled: z.boolean().default(true),
  registration_deadline: z.string().datetime().nullable().optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const { status, category, q, registration_open } = req.query;
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`s.status = $${params.length}`);
    }
    if (category) {
      params.push(category);
      conditions.push(`s.category = $${params.length}`);
    }
    if (registration_open !== undefined && registration_open !== '') {
      params.push(registration_open === 'true');
      conditions.push(`s.registration_open = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(s.name ILIKE $${params.length} OR s.category ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT s.*,
              COUNT(DISTINCT t.id) FILTER (WHERE t.status = 'approved')::int AS approved_teams_count,
              COUNT(DISTINCT t.id)::int AS total_teams_count,
              COUNT(DISTINCT m.id)::int AS matches_count
       FROM sports s
       LEFT JOIN teams t ON t.sport_id = s.id
       LEFT JOIN matches m ON m.sport_id = s.id
       ${whereClause}
       GROUP BY s.id
       ORDER BY s.name ASC`,
      params
    );

    res.json({ sports: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = sportSchema.parse(req.body);
    if (data.max_players < data.min_players) {
      return res.status(400).json({ error: 'max_players must be >= min_players' });
    }
    const { rows } = await query(
      `INSERT INTO sports (name, category, format, min_players, max_players, status, registration_open, tryout_enabled, registration_deadline)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        data.name.trim(),
        data.category.trim(),
        data.format,
        data.min_players,
        data.max_players,
        data.status,
        data.registration_open,
        data.tryout_enabled,
        data.registration_deadline || null,
      ]
    );
    res.status(201).json({ sport: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = sportSchema.partial().parse(req.body);
    if (data.min_players !== undefined && data.max_players !== undefined && data.max_players < data.min_players) {
      return res.status(400).json({ error: 'max_players must be >= min_players' });
    }

    const { rows } = await query(
      `UPDATE sports
       SET name = COALESCE($1, name),
           category = COALESCE($2, category),
           format = COALESCE($3, format),
           min_players = COALESCE($4, min_players),
           max_players = COALESCE($5, max_players),
           status = COALESCE($6, status),
           registration_open = COALESCE($7, registration_open),
           tryout_enabled = COALESCE($8, tryout_enabled),
           registration_deadline = COALESCE($9, registration_deadline)
       WHERE id = $10
       RETURNING *`,
      [
        data.name?.trim(),
        data.category?.trim(),
        data.format,
        data.min_players,
        data.max_players,
        data.status,
        data.registration_open,
        data.tryout_enabled,
        data.registration_deadline,
        req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Sport not found' });
    res.json({ sport: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const { rows: deps } = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM teams WHERE sport_id = $1) AS teams_count,
         (SELECT COUNT(*)::int FROM matches WHERE sport_id = $1) AS matches_count`,
      [req.params.id]
    );
    if (deps[0].teams_count > 0 || deps[0].matches_count > 0) {
      return res.status(409).json({
        error: 'Cannot delete sport with existing teams or matches. Close registration or mark it completed instead.',
      });
    }

    const { rowCount } = await query('DELETE FROM sports WHERE id = $1', [req.params.id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Sport not found' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
